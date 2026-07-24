import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "微信 / QQ 数据柜｜本机文件浏览器",
  description:
    "查看这台电脑已配置的微信与 QQ 文件目录；不迁移、不联网同步，删除只进入本机工具回收区。",
};

const themeScript = `
(() => {
  const key = "local-storage-viewer-theme";
  const saved = localStorage.getItem(key);
  const theme =
    saved === "light" || saved === "dark"
      ? saved
      : matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
