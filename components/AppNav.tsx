"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getSubject } from "@/lib/subjects";
import { getTeacherProfile } from "@/lib/teacher";
import { usePracticeJobStore } from "@/lib/practiceJobStore";
import type { ChatSession } from "@/lib/types";

interface AppNavProps {
  sessions?: ChatSession[];
  activeSessionId?: string;
  onSelectSession?: (id: string) => void;
  onCreateSession?: () => void;
  onDeleteSession?: (id: string) => void;
  onClose?: () => void;
}

const NAV_ITEMS = [
  { href: "/chat", label: "问问老师", icon: "✦" },
  { href: "/practice", label: "智能出题", icon: "✎" },
  { href: "/favorites", label: "题目收藏", icon: "★" },
  { href: "/library", label: "知识库", icon: "▤" },
  { href: "/review", label: "错题本", icon: "◇" },
  { href: "/stats", label: "学习看板", icon: "◔" },
];

export function AppNav({
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  onClose,
}: AppNavProps) {
  const pathname = usePathname();
  const ordered = sessions ? [...sessions].sort((a, b) => b.updatedAt - a.updatedAt) : [];
  const activeJobCount = usePracticeJobStore((state) =>
    state.jobs.reduce(
      (count, job) =>
        count + (job.status === "queued" || job.status === "running" ? 1 : 0),
      0,
    ),
  );

  return (
    <div className="anim-nav-in flex h-full w-72 flex-col border-r border-slate-200 bg-white">
      <div className="flex items-center gap-2 px-4 py-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-cyan-400 text-sm font-bold text-slate-900">
            学
          </span>
          <span className="text-sm font-semibold tracking-wide">学了吗</span>
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            className="ml-auto text-slate-500 hover:text-slate-900 md:hidden"
            aria-label="关闭侧栏"
          >
            ✕
          </button>
        )}
      </div>

      <nav className="space-y-1 px-2">
        {NAV_ITEMS.map((item) => {
          const isChat = item.href === "/chat";
          const active =
            isChat ? pathname.startsWith("/chat") : pathname === item.href;
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={onClose}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] transition ${
                active
                  ? "bg-violet-100 text-slate-900"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              }`}
            >
              <span className={`text-xs ${active ? "text-violet-600" : "text-slate-500"}`}>
                {item.icon}
              </span>
              {item.label}
              {item.href === "/practice" && activeJobCount > 0 && (
                <span className="ml-auto rounded-full bg-violet-600 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  {activeJobCount} 生成中
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {sessions && (
        <>
          <div className="mt-5 flex items-center justify-between px-4 pb-2">
            <span className="text-[11px] tracking-wider text-slate-500">会话记录</span>
            <button
              onClick={onCreateSession}
              className="rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-400 transition hover:border-violet-400/40 hover:text-slate-900"
            >
              + 新建
            </button>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
            {ordered.map((session) => {
              const teacher = getTeacherProfile(session.subjectId);
              const subject = getSubject(session.subjectId);
              const isActive = session.id === activeSessionId;
              return (
                <div
                  key={session.id}
                  className={`group flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 transition ${
                    isActive
                      ? "bg-violet-100 text-slate-900"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  }`}
                  onClick={() => onSelectSession?.(session.id)}
                >
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-[10px] font-bold ${
                      teacher ? "text-white" : "bg-slate-100 text-cyan-700"
                    }`}
                    style={teacher ? { backgroundImage: teacher.gradient } : undefined}
                  >
                    {teacher?.avatar ?? subject.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px]">{session.title}</p>
                    <p className="truncate text-[10.5px] text-slate-500">
                      {teacher?.name ?? subject.name} ·{" "}
                      {new Date(session.updatedAt).toLocaleTimeString("zh-CN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <button
                    onClick={(event) => {
                      event.stopPropagation();
                      onDeleteSession?.(session.id);
                    }}
                    className="shrink-0 rounded px-1 text-[11px] text-slate-400 opacity-0 transition group-hover:opacity-100 hover:text-rose-400"
                    aria-label="删除会话"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {!sessions && <div className="flex-1" />}

      <div className="border-t border-slate-200 px-4 py-3 text-[11px] leading-relaxed text-slate-500">
        资料与会话仅保存在本机浏览器
      </div>
    </div>
  );
}
