import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { PracticeJobRunner } from "@/components/PracticeJobRunner";

export const metadata: Metadata = {
  title: "学了吗 · 校园 AI 学习空间",
  description:
    "面向小学、初中、高中的 AI 学习助手：问问老师分步答疑、智能出题、错题重做，一步一步把不会变成会。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className="h-full">
      <body className="min-h-full antialiased">
        {children}
        <PracticeJobRunner />
      </body>
    </html>
  );
}
