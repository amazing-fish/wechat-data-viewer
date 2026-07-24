import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "微信数据柜｜本地只读浏览器",
  description: "在本机分类、搜索和预览微信文件，不上传、不删除。",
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
