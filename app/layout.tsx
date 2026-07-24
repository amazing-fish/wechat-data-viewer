import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "微信数据柜｜本机文件浏览器",
  description:
    "查看这台电脑已配置的微信文件目录；不迁移、不联网同步，删除只进入本机工具回收区。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
