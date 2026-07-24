import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

async function read(relativePath) {
  return readFile(new URL(relativePath, root), "utf8");
}

test("local viewer binds only to loopback", async () => {
  const packageJson = await read("package.json");
  const launcher = await read("启动微信数据浏览器.cmd");

  assert.match(packageJson, /next dev -H 127\.0\.0\.1/);
  assert.match(packageJson, /next start -H 127\.0\.0\.1/);
  assert.match(launcher, /http:\/\/127\.0\.0\.1:43127/);
  assert.doesNotMatch(launcher, /0\.0\.0\.0/);
  assert.doesNotMatch(
    launcher,
    /PowerShell|ExecutionPolicy|Bypass|WindowStyle|Hidden/i,
  );
});

test("file access and mutations are restricted to indexed local files", async () => {
  const indexer = await read("lib/storage-index.ts");
  const routes = [
    await read("app/api/summary/route.ts"),
    await read("app/api/files/route.ts"),
    await read("app/api/file/[id]/route.ts"),
    await read("app/api/reveal/route.ts"),
    await read("app/api/delete/route.ts"),
    await read("app/api/media/[id]/route.ts"),
  ].join("\n");
  const localRequest = await read("lib/local-request.ts");
  const trash = await read("lib/viewer-trash.ts");

  assert.match(indexer, /assertSafeIndexedPath/);
  assert.match(indexer, /outside the configured storage root/);
  assert.match(routes, /assertSafeIndexedPath|moveToViewerTrash/);
  assert.match(localRequest, /originUrl\.host !== host/);
  assert.match(trash, /file\.category === "database"/);
  assert.match(trash, /\.wechat-data-viewer-trash/);
  assert.match(trash, /renameSync\(originalPath, targetPath\)/);
  assert.doesNotMatch(
    `${indexer}\n${routes}\n${trash}`,
    /\b(unlink|unlinkSync|rmdirSync)\b/,
  );
});

test("browser UI exposes recoverable delete and format-only media recognition", async () => {
  const page = await read("app/page.tsx");
  const media = await read("lib/media-format.ts");
  const mediaRoute = await read("app/api/media/[id]/route.ts");

  assert.match(page, /微信 \/ QQ 数据柜/);
  assert.match(page, /在资源管理器中定位/);
  assert.match(page, /媒体格式识别/);
  assert.match(page, /确认删除/);
  assert.match(page, /此操作不会立即释放磁盘空间/);
  assert.match(page, /selected\.category === "database"/);
  assert.match(media, /probeMediaFormat/);
  assert.match(media, /createOriginalMediaStream/);
  assert.match(media, /逐字节读取原文件，不做转换/);
  assert.doesNotMatch(page, /媒体解密|api\/decrypt/);
  assert.doesNotMatch(
    `${media}\n${mediaRoute}`,
    /node:crypto|node:child_process|node:process|node:vm|Transform/,
  );
});

test("migration labels stay host-specific and the WeChat DMCA inventory is complete", async () => {
  const page = await read("app/page.tsx");
  const sources = [
    await read("lib/storage-sources/index.ts"),
    await read("lib/storage-sources/wechat.ts"),
    await read("lib/storage-sources/qq.ts"),
  ].join("\n");
  const readme = await read("README.md");
  const risk = await read("docs/DMCA-RISK.md");

  assert.match(page, /本机迁移后目录/);
  assert.match(page, /本机迁移前目录/);
  assert.match(page, /不执行迁移、复制或同步/);
  assert.match(sources, /微信 · 本机迁移后目录/);
  assert.match(sources, /"本机当前目录"/);
  assert.match(sources, /label: `QQ · \$\{stageLabel\}/);
  assert.match(sources, /账号/);
  assert.match(readme, /不是微信或 QQ 的迁移、同步产品/);
  assert.match(readme, /不会触发迁移、复制或同步/);

  for (const notice of [
    "2026-01-08-tencent.md",
    "2026-06-29-wechat.md",
    "2026-07-07-wechat.md",
    "2026-07-13-wechat.md",
    "2026-07-13-wechat-2.md",
    "2026-07-13-wechat-3.md",
    "2026-07-13-wechat-4.md",
  ]) {
    assert.match(risk, new RegExp(notice.replaceAll(".", String.raw`\.`)));
  }

  assert.match(risk, /网络规模不能直接相加/);
  assert.match(risk, /名称命中但不应泛化/);
  assert.doesNotMatch(`${page}\n${sources}`, /fetch\(["']https?:\/\//);
});

test("dark mode follows the operating system and stores only a browser preference", async () => {
  const layout = await read("app/layout.tsx");
  const page = await read("app/page.tsx");
  const css = await read("app/globals.css");

  assert.match(layout, /prefers-color-scheme: dark/);
  assert.match(layout, /local-storage-viewer-theme/);
  assert.match(layout, /document\.documentElement\.dataset\.theme/);
  assert.match(page, /window\.localStorage\.setItem\(THEME_STORAGE_KEY/);
  assert.match(page, /切换到.*暗夜.*模式/);
  assert.match(page, /切换到.*亮色.*模式/);
  assert.match(css, /html\[data-theme="dark"\]/);
  assert.match(css, /\[data-theme="dark"\] \.confirm-dialog/);
  assert.match(css, /\[data-theme="dark"\] \.initial-loader/);
});

test("WeChat and QQ use separate root adapters with independent product filters", async () => {
  const qq = await read("lib/storage-sources/qq.ts");
  const wechat = await read("lib/storage-sources/wechat.ts");
  const indexer = await read("lib/storage-index.ts");
  const filesRoute = await read("app/api/files/route.ts");
  const summaryRoute = await read("app/api/summary/route.ts");
  const page = await read("app/page.tsx");

  assert.match(qq, /QQ_ACTIVE_ROOTS/);
  assert.match(qq, /QQ_LEGACY_ROOTS/);
  assert.match(qq, /\.split\(";"\)/);
  assert.match(wechat, /WECHAT_ACTIVE_ROOT/);
  assert.match(wechat, /WECHAT_LEGACY_ROOT/);
  assert.match(indexer, /options\.product !== "all"/);
  assert.match(filesRoute, /searchParams\.get\("product"\)/);
  assert.match(summaryRoute, /searchParams\.get\("product"\)/);
  assert.match(page, /aria-label="产品"/);
  assert.match(page, /微信 \+ QQ/);
  assert.doesNotMatch(
    `${qq}\n${wechat}\n${indexer}`,
    /node:child_process|process memory|decrypt|解密|密钥提取/i,
  );
});
