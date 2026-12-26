"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";

import { Workspace } from "@/components/Workspace";

/** 读取 URL 里的学科参数，必须在 Suspense 内，否则 Next 16 会报 blocking route */
function SubjectWorkspace() {
  const params = useParams<{ subject: string }>();
  return <Workspace subjectId={String(params.subject ?? "math")} />;
}

/** 每个学科一个独立页面：/chat/math、/chat/english、/chat/code… */
export default function SubjectChatPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f6f7fb]" />}>
      <SubjectWorkspace />
    </Suspense>
  );
}
