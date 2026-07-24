import type { StorageRootDefinition } from "@/lib/storage-sources/types";

export function getWeChatStorageRoots(): StorageRootDefinition[] {
  return [
    {
      id: "wechat-active",
      product: "wechat",
      source: "active",
      label: "微信 · 本机迁移后目录",
      path:
        process.env.WECHAT_ACTIVE_ROOT ??
        String.raw`D:\WeChatData\xwechat_files`,
    },
    {
      id: "wechat-legacy",
      product: "wechat",
      source: "legacy",
      label: "微信 · 本机迁移前目录",
      path:
        process.env.WECHAT_LEGACY_ROOT ??
        String.raw`C:\Users\Administrator\Documents\WeChat Files`,
    },
  ];
}
