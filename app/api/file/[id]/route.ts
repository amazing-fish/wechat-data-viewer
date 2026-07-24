import { createReadStream, statSync } from "node:fs";
import { Readable } from "node:stream";
import path from "node:path";
import {
  assertSafeIndexedPath,
  getFileById,
} from "@/lib/storage-index";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
};

function contentDisposition(name: string, inline: boolean) {
  return `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const file = getFileById(id);
    if (!file) return new Response("File not found", { status: 404 });

    const fullPath = assertSafeIndexedPath(file);
    const stat = statSync(fullPath);
    const extension = path.extname(file.name).toLowerCase();
    const contentType = MIME_TYPES[extension] ?? "application/octet-stream";
    const inline = file.previewKind !== null;
    const range = request.headers.get("range");

    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Content-Type": contentType,
      "Content-Disposition": contentDisposition(file.name, inline),
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    });

    let start = 0;
    let end = stat.size - 1;
    let status = 200;

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        return new Response("Invalid range", {
          status: 416,
          headers: { "Content-Range": `bytes */${stat.size}` },
        });
      }
      start = match[1] ? Number.parseInt(match[1], 10) : 0;
      end = match[2] ? Number.parseInt(match[2], 10) : stat.size - 1;
      if (start > end || start >= stat.size) {
        return new Response("Range not satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${stat.size}` },
        });
      }
      end = Math.min(end, stat.size - 1);
      status = 206;
      headers.set("Content-Range", `bytes ${start}-${end}/${stat.size}`);
    }

    headers.set("Content-Length", String(end - start + 1));
    const nodeStream = createReadStream(fullPath, { start, end });
    const body = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
    return new Response(body, { status, headers });
  } catch (error) {
    return new Response(
      error instanceof Error ? error.message : "Unable to open file",
      { status: 404 },
    );
  }
}
