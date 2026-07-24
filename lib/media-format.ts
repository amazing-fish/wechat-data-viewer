import { closeSync, createReadStream, openSync, readSync } from "node:fs";
import path from "node:path";
import {
  assertSafeIndexedPath,
  type IndexedFile,
} from "@/lib/storage-index";

type ImageFormat = "jpeg" | "png" | "gif" | "webp";

export interface MediaFormatProbe {
  recognized: boolean;
  format: ImageFormat | null;
  mimeType: string | null;
  extension: string | null;
  reason: string;
}

const FORMATS: Array<{
  format: ImageFormat;
  mimeType: string;
  extension: string;
  matches: (header: Buffer) => boolean;
}> = [
  {
    format: "jpeg",
    mimeType: "image/jpeg",
    extension: "jpg",
    matches: (header) =>
      header.length >= 4 &&
      header[0] === 0xff &&
      header[1] === 0xd8 &&
      header[2] === 0xff &&
      ((header[3] >= 0xe0 && header[3] <= 0xef) ||
        header[3] === 0xdb ||
        header[3] === 0xee),
  },
  {
    format: "png",
    mimeType: "image/png",
    extension: "png",
    matches: (header) =>
      header.length >= 8 &&
      header
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    format: "gif",
    mimeType: "image/gif",
    extension: "gif",
    matches: (header) =>
      header.length >= 6 &&
      (header.subarray(0, 6).toString("ascii") === "GIF87a" ||
        header.subarray(0, 6).toString("ascii") === "GIF89a"),
  },
  {
    format: "webp",
    mimeType: "image/webp",
    extension: "webp",
    matches: (header) =>
      header.length >= 12 &&
      header.subarray(0, 4).toString("ascii") === "RIFF" &&
      header.subarray(8, 12).toString("ascii") === "WEBP",
  },
];

function readHeader(fullPath: string) {
  const handle = openSync(fullPath, "r");
  try {
    const header = Buffer.alloc(16);
    const bytesRead = readSync(handle, header, 0, header.length, 0);
    return header.subarray(0, bytesRead);
  } finally {
    closeSync(handle);
  }
}

export function probeMediaFormat(file: IndexedFile): MediaFormatProbe {
  if (
    file.category !== "encrypted" ||
    path.extname(file.name).toLowerCase() !== ".dat"
  ) {
    return {
      recognized: false,
      format: null,
      mimeType: null,
      extension: null,
      reason: "当前文件不是可识别的 .dat 媒体",
    };
  }

  const fullPath = assertSafeIndexedPath(file);
  const header = readHeader(fullPath);
  const match = FORMATS.find((candidate) => candidate.matches(header));

  if (!match) {
    return {
      recognized: false,
      format: null,
      mimeType: null,
      extension: null,
      reason:
        "内容不是可直接读取的标准图片；工具不会解密、转换或尝试获取密钥。",
    };
  }

  return {
    recognized: true,
    format: match.format,
    mimeType: match.mimeType,
    extension: match.extension,
    reason: "文件内容本身是标准图片；预览将逐字节读取原文件，不做转换。",
  };
}

export function createOriginalMediaStream(file: IndexedFile) {
  return createReadStream(assertSafeIndexedPath(file));
}

export function recognizedFileName(
  file: IndexedFile,
  probe: MediaFormatProbe,
) {
  const base = path.basename(file.name, path.extname(file.name));
  return `${base}.${probe.extension ?? "bin"}`;
}
