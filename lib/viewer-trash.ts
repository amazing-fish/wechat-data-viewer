import {
  mkdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import {
  assertSafeIndexedPath,
  invalidateIndex,
  type IndexedFile,
} from "@/lib/storage-index";

export function moveToViewerTrash(file: IndexedFile) {
  if (file.category === "database") {
    throw new Error("为避免损坏客户端账号，数据库及其日志文件不允许删除");
  }

  const originalPath = assertSafeIndexedPath(file);
  const trashRoot = path.join(path.dirname(file.root), ".wechat-data-viewer-trash");
  const itemRoot = path.join(
    trashRoot,
    file.product,
    file.rootId,
    `${new Date().toISOString().replaceAll(":", "-")}-${file.id}`,
  );
  const targetPath = path.join(itemRoot, file.name);
  mkdirSync(itemRoot, { recursive: true });

  try {
    renameSync(originalPath, targetPath);
    writeFileSync(
      path.join(itemRoot, "restore.json"),
      JSON.stringify(
        {
          originalPath,
          movedAt: new Date().toISOString(),
          product: file.product,
          source: file.source,
          rootId: file.rootId,
          size: file.bytes,
        },
        null,
        2,
      ),
      { encoding: "utf8", flag: "wx" },
    );
  } catch (error) {
    let rolledBack = false;
    try {
      renameSync(targetPath, originalPath);
      rolledBack = true;
    } catch {
      // If rollback is not possible, keep the recoverable file in the trash.
    }
    if (rolledBack) {
      try {
        rmSync(itemRoot, { recursive: true, force: true });
      } catch {
        // A partial manifest directory is harmless and remains outside the index.
      }
    }
    throw error;
  }

  invalidateIndex();
  return {
    moved: true,
    trashRoot,
  };
}
