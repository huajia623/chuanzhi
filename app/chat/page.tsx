"use client";

import { useState } from "react";
import Link from "next/link";
import { AppNav } from "@/components/AppNav";
import { TEACHER_LIST } from "@/lib/teacher";

/** 问问老师：先选一位老师，再进入专属对话 */
export default function ChatIndex() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="ai-teacher-bg relative flex h-dvh overflow-hidden">
      <div className="relative z-20 hidden shrink-0 md:block">
        <AppNav />
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-50 h-full">
            <AppNav onClose={() => setSidebarOpen(false)} />
          </div>
        </div>
      )}

      <main className="relative z-10 min-w-0 flex-1 overflow-y-auto">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="打开侧栏"
          className="absolute left-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-xl border border-white/80 bg-white/80 text-slate-500 shadow-sm backdrop-blur transition hover:border-violet-300 hover:text-violet-700 md:hidden"
        >
          ☰
        </button>

        <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col justify-center px-4 py-10 sm:px-8 lg:px-10">
          <header className="anim-fade-up text-center">
            <p className="text-xs font-semibold tracking-[0.24em] text-violet-600/85">
              问问老师 · 选择学科导师
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-[38px]">
              今天想找哪位老师？
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-500">
              三位老师各有专长和讲题风格，选一位适合你的老师，开始今天的提问吧。
            </p>
          </header>

          <div className="mt-8 grid grid-cols-1 gap-5 xl:grid-cols-3">
            {TEACHER_LIST.map((teacher, index) => (
              <Link
                key={teacher.id}
                href={`/chat/${teacher.id}`}
                className="anim-fade-up group relative flex flex-col overflow-hidden rounded-[28px] border border-white/90 bg-white/90 p-6 text-left shadow-[0_24px_60px_-32px_rgba(76,29,149,0.32)] transition duration-300 hover:-translate-y-1.5 hover:border-white hover:shadow-[0_34px_70px_-30px_rgba(76,29,149,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
                style={{ animationDelay: `${120 + index * 90}ms` }}
              >
                <span
                  className="pointer-events-none absolute inset-x-0 top-0 h-1"
                  style={{ backgroundImage: teacher.gradient }}
                />
                <span
                  className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-[0.12] transition duration-500 group-hover:scale-125 group-hover:opacity-20"
                  style={{ backgroundImage: teacher.gradient }}
                />

                <div className="relative flex flex-1 flex-col">
                  <div className="flex items-center justify-between">
                    <span
                      className="rounded-full px-3 py-1 text-[11px] font-semibold text-white shadow-sm"
                      style={{ backgroundImage: teacher.gradient }}
                    >
                      {teacher.label}老师
                    </span>
                    <span className="font-serif text-[13px] tracking-[0.18em] text-slate-300">
                      0{index + 1}
                    </span>
                  </div>

                  <div
                    className="mt-7 grid h-24 w-24 place-items-center rounded-[28px] text-3xl font-bold text-white"
                    style={{
                      backgroundImage: teacher.gradient,
                      boxShadow: `0 18px 36px -14px ${teacher.accent}`,
                    }}
                  >
                    {teacher.avatar}
                  </div>

                  <h2 className="mt-6 text-[26px] font-semibold tracking-tight text-slate-900">
                    {teacher.name}
                  </h2>
                  <p className="mt-1.5 text-sm font-medium" style={{ color: teacher.accent }}>
                    {teacher.tagline}
                  </p>
                  <p className="mt-4 text-[13.5px] leading-7 text-slate-500">{teacher.intro}</p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {teacher.specialties.map((item) => (
                      <span
                        key={item}
                        className="rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-[11px] text-slate-500"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                <span
                  className="relative mt-7 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg transition duration-300 group-hover:brightness-110"
                  style={{ backgroundImage: teacher.gradient }}
                >
                  向{teacher.name}提问
                  <span className="text-base leading-none transition-transform duration-300 group-hover:translate-x-1">
                    →
                  </span>
                </span>
              </Link>
            ))}
          </div>

          <p className="mt-7 text-center text-[11px] leading-relaxed text-slate-400">
            选一位老师开始提问；之后也可以随时点左侧「问问老师」回来换一位老师
          </p>
        </div>
      </main>
    </div>
  );
}
