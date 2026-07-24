import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  readdirSync,
  type Dirent,
} from "node:fs";
import path from "node:path";

export type SourceKey = "active" | "legacy";
export type CategoryKey =
  | "video"
  | "document"
  | "installer"
  | "image"
  | "audio"
  | "database"
  | "encrypted"
  | "archive"
  | "cache"
  | "other";

export type PreviewKind = "video" | "image" | "audio" | "pdf" | null;

export interface IndexedFile {
  id: string;
  source: SourceKey;
  root: string;
  fullPath: string;
  relativePath: string;
  displayPath: string;
  name: string;
  extension: string;
  category: CategoryKey;
  month: string | null;
  bytes: number;
  modifiedAt: string;
  previewKind: PreviewKind;
}

export interface RootSummary {
  source: SourceKey;
  label: string;
  path: string;
  exists: boolean;
  fileCount: number;
  bytes: number;
}

interface IndexCache {
  builtAt: number;
  files: IndexedFile[];
  byId: Map<string, IndexedFile>;
  roots: RootSummary[];
}

interface IndexGlobal {
  __wechatViewerIndex?: IndexCache;
}

const globalIndex = globalThis as typeof globalThis & IndexGlobal;

const ROOTS: Array<{
  source: SourceKey;
  label: string;
  path: string;
}> = [
  {
    source: "active",
    label: "本机迁移后目录",
    path:
      process.env.WECHAT_ACTIVE_ROOT ??
      String.raw`D:\WeChatData\xwechat_files`,
  },
  {
    source: "legacy",
    label: "本机迁移前目录",
    path:
      process.env.WECHAT_LEGACY_ROOT ??
      String.raw`C:\Users\Administrator\Documents\WeChat Files`,
  },
];

const VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".mkv", ".avi", ".webm"]);
const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".bmp",
]);
const AUDIO_EXTENSIONS = new Set([".mp3", ".m4a", ".wav", ".ogg", ".aac"]);
const DOCUMENT_EXTENSIONS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".md",
  ".markdown",
  ".html",
  ".htm",
  ".numbers",
]);
const INSTALLER_EXTENSIONS = new Set([".apk", ".exe", ".msi"]);
const DATABASE_EXTENSIONS = new Set([
  ".db",
  ".db-wal",
  ".db-shm",
  ".sqlite",
  ".kvdb",
  ".kvdb-wal",
  ".mmkv",
]);
const ARCHIVE_EXTENSIONS = new Set([".zip", ".rar", ".7z", ".gz", ".tar"]);

function stableId(fullPath: string) {
  return createHash("sha256").update(fullPath).digest("hex").slice(0, 24);
}

function detectMonth(parts: string[]) {
  return (
    parts.find((part) => /^20\d{2}-(0[1-9]|1[0-2])$/.test(part)) ?? null
  );
}

function classify(relativePath: string, extension: string): CategoryKey {
  const normalized = relativePath.toLowerCase();

  if (
    normalized.includes(`${path.sep}msg${path.sep}attach${path.sep}`) ||
    extension === ".dat"
  ) {
    return "encrypted";
  }
  if (
    normalized.includes(`${path.sep}db_storage${path.sep}`) ||
    normalized.includes(`${path.sep}msg${path.sep}`) &&
      DATABASE_EXTENSIONS.has(extension) ||
    DATABASE_EXTENSIONS.has(extension)
  ) {
    return "database";
  }
  if (VIDEO_EXTENSIONS.has(extension)) return "video";
  if (IMAGE_EXTENSIONS.has(extension)) return "image";
  if (AUDIO_EXTENSIONS.has(extension)) return "audio";
  if (INSTALLER_EXTENSIONS.has(extension)) return "installer";
  if (DOCUMENT_EXTENSIONS.has(extension)) return "document";
  if (ARCHIVE_EXTENSIONS.has(extension)) return "archive";
  if (normalized.includes(`${path.sep}cache${path.sep}`)) return "cache";
  return "other";
}

function getPreviewKind(extension: string): PreviewKind {
  if (VIDEO_EXTENSIONS.has(extension)) return "video";
  if (IMAGE_EXTENSIONS.has(extension)) return "image";
  if (AUDIO_EXTENSIONS.has(extension)) return "audio";
  if (extension === ".pdf") return "pdf";
  return null;
}

function safeDisplayPath(relativePath: string, source: SourceKey) {
  const parts = relativePath.split(path.sep);
  if (parts[0]?.toLowerCase().startsWith("wxid_")) {
    parts[0] = source === "active" ? "迁移后账号" : "迁移前账号";
  }
  return parts.join(path.sep);
}

function safeEntries(directory: string): Dirent[] {
  try {
    return readdirSync(directory, { withFileTypes: true });
  } catch {
    return [];
  }
}

function scanRoot(
  root: (typeof ROOTS)[number],
): { files: IndexedFile[]; summary: RootSummary } {
  const rootPath = path.resolve(root.path);
  const files: IndexedFile[] = [];

  if (!existsSync(rootPath)) {
    return {
      files,
      summary: {
        source: root.source,
        label: root.label,
        path: root.path,
        exists: false,
        fileCount: 0,
        bytes: 0,
      },
    };
  }

  const stack = [rootPath];
  while (stack.length) {
    const current = stack.pop();
    if (!current) continue;

    for (const entry of safeEntries(current)) {
      if (entry.isSymbolicLink()) continue;
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;

      try {
        const stat = lstatSync(fullPath);
        const relativePath = path.relative(rootPath, fullPath);
        const parts = relativePath.split(path.sep);
        const extension = path.extname(entry.name).toLowerCase();
        files.push({
          id: stableId(fullPath),
          source: root.source,
          root: rootPath,
          fullPath,
          relativePath,
          displayPath: safeDisplayPath(relativePath, root.source),
          name: entry.name,
          extension: extension || "(无扩展名)",
          category: classify(path.sep + relativePath, extension),
          month: detectMonth(parts),
          bytes: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          previewKind: getPreviewKind(extension),
        });
      } catch {
        // Locked or transient files are omitted from this read-only index.
      }
    }
  }

  return {
    files,
    summary: {
      source: root.source,
      label: root.label,
      path: rootPath,
      exists: true,
      fileCount: files.length,
      bytes: files.reduce((sum, file) => sum + file.bytes, 0),
    },
  };
}

function buildIndex(): IndexCache {
  const results = ROOTS.map(scanRoot);
  const files = results.flatMap((result) => result.files);
  return {
    builtAt: Date.now(),
    files,
    byId: new Map(files.map((file) => [file.id, file])),
    roots: results.map((result) => result.summary),
  };
}

export function getIndex(forceRefresh = false) {
  const cache = globalIndex.__wechatViewerIndex;
  if (!forceRefresh && cache) return cache;
  const next = buildIndex();
  globalIndex.__wechatViewerIndex = next;
  return next;
}

export function getFileById(id: string) {
  return getIndex().byId.get(id) ?? null;
}

export function invalidateIndex() {
  delete globalIndex.__wechatViewerIndex;
}

export function assertSafeIndexedPath(file: IndexedFile) {
  const resolved = path.resolve(file.fullPath);
  const root = path.resolve(file.root);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error("File path is outside the configured WeChat root");
  }
  if (!existsSync(resolved)) {
    throw new Error("File no longer exists");
  }
  return resolved;
}

export function getSummary(forceRefresh = false) {
  const index = getIndex(forceRefresh);
  const totalBytes = index.files.reduce((sum, file) => sum + file.bytes, 0);

  const aggregate = <T extends string | null>(
    getter: (file: IndexedFile) => T,
  ) => {
    const groups = new Map<string, { name: string; fileCount: number; bytes: number }>();
    for (const file of index.files) {
      const name = getter(file) ?? "未知";
      const item = groups.get(name) ?? { name, fileCount: 0, bytes: 0 };
      item.fileCount += 1;
      item.bytes += file.bytes;
      groups.set(name, item);
    }
    return Array.from(groups.values()).sort((a, b) => b.bytes - a.bytes);
  };

  return {
    builtAt: new Date(index.builtAt).toISOString(),
    totalFiles: index.files.length,
    totalBytes,
    roots: index.roots,
    categories: aggregate((file) => file.category),
    extensions: aggregate((file) => file.extension).slice(0, 16),
    months: aggregate((file) => file.month)
      .filter((item) => item.name !== "未知")
      .sort((a, b) => b.name.localeCompare(a.name)),
  };
}

export function queryFiles(options: {
  source: string;
  category: string;
  month: string;
  query: string;
  sort: string;
  page: number;
  pageSize: number;
}) {
  const index = getIndex();
  const search = options.query.trim().toLocaleLowerCase("zh-CN");
  let files = index.files.filter((file) => {
    if (options.source !== "all" && file.source !== options.source) return false;
    if (options.category !== "all" && file.category !== options.category)
      return false;
    if (options.month !== "all" && file.month !== options.month) return false;
    if (
      search &&
      !`${file.name}\n${file.displayPath}\n${file.extension}`
        .toLocaleLowerCase("zh-CN")
        .includes(search)
    ) {
      return false;
    }
    return true;
  });

  files = files.sort((a, b) => {
    switch (options.sort) {
      case "sizeAsc":
        return a.bytes - b.bytes;
      case "nameAsc":
        return a.name.localeCompare(b.name, "zh-CN");
      case "monthDesc":
        return (b.month ?? "").localeCompare(a.month ?? "");
      default:
        return b.bytes - a.bytes;
    }
  });

  const total = files.length;
  const pages = Math.max(1, Math.ceil(total / options.pageSize));
  const page = Math.min(Math.max(options.page, 1), pages);
  const offset = (page - 1) * options.pageSize;

  return {
    items: files.slice(offset, offset + options.pageSize).map(
      ({
        id,
        source,
        displayPath,
        name,
        extension,
        category,
        month,
        bytes,
        modifiedAt,
        previewKind,
      }) => ({
        id,
        source,
        displayPath,
        name,
        extension,
        category,
        month,
        bytes,
        modifiedAt,
        previewKind,
      }),
    ),
    page,
    pageSize: options.pageSize,
    total,
    pages,
  };
}
