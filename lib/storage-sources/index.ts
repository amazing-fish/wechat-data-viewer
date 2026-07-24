import path from "node:path";
import { getQQStorageRoots } from "@/lib/storage-sources/qq";
import type {
  ProductKey,
  SourceKey,
  StorageRootDefinition,
} from "@/lib/storage-sources/types";
import { getWeChatStorageRoots } from "@/lib/storage-sources/wechat";

export type {
  ProductKey,
  SourceKey,
  StorageRootDefinition,
} from "@/lib/storage-sources/types";

export const PRODUCT_LABELS: Record<ProductKey, string> = {
  wechat: "微信",
  qq: "QQ",
};

export function sourceLabel(product: ProductKey, source: SourceKey) {
  if (source === "legacy") return "本机迁移前目录";
  return product === "wechat" ? "本机迁移后目录" : "本机当前目录";
}

export function getStorageRoots() {
  const roots = [...getWeChatStorageRoots(), ...getQQStorageRoots()];
  const seen = new Set<string>();
  return roots.filter((root) => {
    const identity = path.resolve(root.path).toLocaleLowerCase("en-US");
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

export function anonymizeRelativePath(
  relativePath: string,
  root: StorageRootDefinition,
) {
  const parts = relativePath.split(path.sep);
  const first = parts[0] ?? "";
  const isAccount =
    root.product === "wechat"
      ? first.toLowerCase().startsWith("wxid_")
      : /^\d{5,12}$/.test(first);
  if (isAccount) {
    parts[0] = `${PRODUCT_LABELS[root.product]} · ${sourceLabel(root.product, root.source)}账号`;
  }
  return parts.join(path.sep);
}

export function anonymizeRootPath(
  rootPath: string,
  root: StorageRootDefinition,
) {
  if (root.product !== "qq") return rootPath;
  const base = path.basename(rootPath);
  if (!/^\d{5,12}$/.test(base)) return rootPath;
  return path.join(path.dirname(rootPath), "QQ账号");
}
