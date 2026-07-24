export type ProductKey = "wechat" | "qq";
export type SourceKey = "active" | "legacy";

export interface StorageRootDefinition {
  id: string;
  product: ProductKey;
  source: SourceKey;
  label: string;
  path: string;
}
