import type {
  SourceKey,
  StorageRootDefinition,
} from "@/lib/storage-sources/types";

function parseRoots(value: string | undefined, fallback: string) {
  return (value ?? fallback)
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toDefinitions(
  source: SourceKey,
  paths: string[],
): StorageRootDefinition[] {
  const stageLabel = source === "active" ? "本机当前目录" : "本机迁移前目录";
  return paths.map((rootPath, index) => ({
    id: `qq-${source}-${index + 1}`,
    product: "qq",
    source,
    label: `QQ · ${stageLabel}${paths.length > 1 ? ` ${index + 1}` : ""}`,
    path: rootPath,
  }));
}

export function getQQStorageRoots(): StorageRootDefinition[] {
  const active = parseRoots(
    process.env.QQ_ACTIVE_ROOTS,
    String.raw`C:\Users\Administrator\Documents\Tencent Files`,
  );
  const legacy = parseRoots(process.env.QQ_LEGACY_ROOTS, "");
  return [
    ...toDefinitions("active", active),
    ...toDefinitions("legacy", legacy),
  ];
}
