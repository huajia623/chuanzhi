"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppNav } from "@/components/AppNav";
import { useAppStore } from "@/lib/store";

const DAY = 24 * 60 * 60 * 1000;
const STAGES = ["小学", "初中", "高中"] as const;
const STAGE_COLORS: Record<string, { bar: string; badge: string; soft: string }> = {
  小学: {
    bar: "bg-gradient-to-r from-emerald-400 to-cyan-500",
    badge: "from-emerald-400 to-cyan-500",
    soft: "bg-emerald-50 text-emerald-700",
  },
  初中: {
    bar: "bg-gradient-to-r from-violet-500 to-indigo-500",
    badge: "from-violet-500 to-indigo-500",
    soft: "bg-violet-50 text-violet-700",
  },
  高中: {
    bar: "bg-gradient-to-r from-orange-400 to-rose-500",
    badge: "from-orange-400 to-rose-500",
    soft: "bg-orange-50 text-orange-700",
  },
};

function startOfDay(time: number) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export default function StatsPage() {
  const sessions = useAppStore((state) => state.sessions);
  const docs = useAppStore((state) => state.docs);
  const wrongQuestions = useAppStore((state) => state.wrongQuestions);
  const hydrated = useAppStore((state) => state.hydrated);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [clock, setClock] = useState<number | null>(null);

  useEffect(() => {
    Promise.resolve(useAppStore.persist.rehydrate()).then(() => {
      setClock(Date.now());
      useAppStore.getState().markHydrated();
    });
  }, []);

  const stats = useMemo(() => {
    // 在 effect 里取时间，避免 Client Component 预渲染时读取不稳定的 Date.now()
    const now = clock ?? 0;
    const today = startOfDay(now);
    const weekStart = today - 6 * DAY;
    const questions = sessions.flatMap((session) =>
      session.messages
        .filter((message) => message.role === "user" && message.content.trim())
        .map((message) => ({ createdAt: message.createdAt, sessionId: session.id })),
    );
    const totalQuestions = questions.length;
    const weekQuestions = questions.filter((item) => item.createdAt >= weekStart).length;
    const activeSessions = new Set(questions.map((item) => item.sessionId)).size;

    const totalWrong = wrongQuestions.length;
    const mastered = wrongQuestions.filter((item) => item.mastered).length;
    const pending = totalWrong - mastered;
    const masteryRate = totalWrong ? Math.round((mastered / totalWrong) * 100) : 0;
    const weekNewWrong = wrongQuestions.filter((item) => item.createdAt >= weekStart).length;
    const totalWrongTries = wrongQuestions.reduce((sum, item) => sum + item.wrongCount, 0);

    const activeDays = new Set<number>();
    questions.forEach((item) => activeDays.add(startOfDay(item.createdAt)));
    wrongQuestions.forEach((item) => {
      activeDays.add(startOfDay(item.createdAt));
      if (item.lastRedoAt) activeDays.add(startOfDay(item.lastRedoAt));
    });
    docs.forEach((doc) => activeDays.add(startOfDay(doc.createdAt)));
    let streak = 0;
    let cursor = activeDays.has(today) ? today : today - DAY;
    while (activeDays.has(cursor)) {
      streak += 1;
      cursor -= DAY;
    }

    const subjectMap = new Map<string, { subject: string; total: number; mastered: number }>();
    for (const item of wrongQuestions) {
      const current = subjectMap.get(item.subject) ?? {
        subject: item.subject,
        total: 0,
        mastered: 0,
      };
      current.total += 1;
      if (item.mastered) current.mastered += 1;
      subjectMap.set(item.subject, current);
    }
    const subjects = [...subjectMap.values()].sort(
      (a, b) => b.total - a.total || b.mastered - a.mastered || a.subject.localeCompare(b.subject, "zh-CN"),
    );

    const stages = STAGES.map((stage) => {
      const owned = wrongQuestions.filter((item) => item.stage === stage);
      return {
        stage,
        total: owned.length,
        mastered: owned.filter((item) => item.mastered).length,
      };
    });
    const stageMax = Math.max(1, ...stages.map((item) => item.total));

    const recentWrong = [...wrongQuestions]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 4);
    const docChars = docs.reduce((sum, doc) => sum + doc.charCount, 0);
    const lastActive =
      Math.max(
        ...questions.map((item) => item.createdAt),
        ...wrongQuestions.map((item) => Math.max(item.createdAt, item.lastRedoAt ?? 0)),
        ...docs.map((doc) => doc.createdAt),
        0,
      ) || null;

    return {
      totalQuestions,
      weekQuestions,
      activeSessions,
      totalWrong,
      mastered,
      pending,
      masteryRate,
      weekNewWrong,
      totalWrongTries,
      streak,
      subjects,
      stages,
      stageMax,
      recentWrong,
      docCount: docs.length,
      docChars,
      lastActive,
    };
  }, [sessions, docs, wrongQuestions, clock]);

  const summary = [
    {
      label: "累计提问",
      value: stats.totalQuestions,
      hint: `本周 ${stats.weekQuestions} 次 · ${stats.activeSessions} 个对话`,
      tint: "text-violet-700",
    },
    {
      label: "错题掌握率",
      value: `${stats.masteryRate}%`,
      hint: `已掌握 ${stats.mastered} / ${stats.totalWrong} 道`,
      tint: "text-emerald-700",
    },
    {
      label: "待重做错题",
      value: stats.pending,
      hint: stats.pending ? "去错题本把它们攻克吧" : "目前没有待重做错题",
      tint: "text-amber-600",
    },
    {
      label: "知识库资料",
      value: stats.docCount,
      hint: `${stats.docChars} 字 · 可被问问老师引用`,
      tint: "text-cyan-700",
    },
  ];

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

      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-8 sm:py-8">
          <div className="mx-auto w-full max-w-6xl">
            <header className="anim-fade-up flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="打开侧栏"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/80 bg-white/80 text-slate-500 shadow-sm backdrop-blur transition hover:border-violet-300 hover:text-violet-700 md:hidden"
              >
                ☰
              </button>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500 text-xl font-bold text-white shadow-lg shadow-indigo-500/25">
                析
              </span>
              <div className="min-w-0">
                <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">学习看板</h1>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  提问、错题掌握与资料积累，一眼看清学习进度
                </p>
              </div>
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {stats.streak > 0 && (
                  <span className="rounded-full border border-orange-200/80 bg-orange-50 px-3 py-1.5 text-[11px] font-medium text-orange-600">
                    🔥 连续学习 {stats.streak} 天
                  </span>
                )}
                <Link
                  href="/review"
                  className="rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-500 px-4 py-2.5 text-xs font-medium text-white shadow-lg shadow-violet-500/20 transition hover:brightness-110"
                >
                  去错题本 →
                </Link>
              </div>
            </header>

            {!hydrated || clock === null ? (
              <p className="mt-8 rounded-[26px] border border-dashed border-white/90 bg-white/70 px-4 py-20 text-center text-xs text-slate-400">
                正在读取本机学习数据…
              </p>
            ) : (
              <>
                <section className="anim-fade-up mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4" style={{ animationDelay: "70ms" }}>
                  {summary.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-white/90 bg-white/90 px-4 py-4 shadow-[0_18px_40px_-28px_rgba(76,29,149,0.35)]"
                    >
                      <p className="text-[11px] text-slate-500">{item.label}</p>
                      <p className={`mt-1 text-[26px] font-semibold leading-tight ${item.tint}`}>
                        {item.value}
                      </p>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">{item.hint}</p>
                    </div>
                  ))}
                </section>

                <div className="mt-5 grid gap-5 lg:grid-cols-[0.78fr_1.22fr]">
                  <section className="anim-fade-up rounded-[26px] border border-white/90 bg-white/95 p-5 shadow-[0_28px_64px_-36px_rgba(76,29,149,0.4)]" style={{ animationDelay: "120ms" }}>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-slate-800">错题掌握度</h2>
                      <span className="text-[11px] text-slate-400">共 {stats.totalWrong} 道错题</span>
                    </div>

                    <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row">
                      <div
                        className="relative grid h-40 w-40 shrink-0 place-items-center rounded-full"
                        style={{
                          background:
                            stats.totalWrong > 0
                              ? `conic-gradient(#10b981 0 ${stats.masteryRate * 3.6}deg, #fbbf24 ${stats.masteryRate * 3.6}deg 360deg)`
                              : "conic-gradient(#e2e8f0 0 360deg)",
                        }}
                      >
                        <div className="flex h-[120px] w-[120px] flex-col items-center justify-center rounded-full bg-white shadow-inner">
                          <span className="text-[30px] font-semibold leading-none text-slate-900">
                            {stats.totalWrong ? `${stats.masteryRate}%` : "—"}
                          </span>
                          <span className="mt-1.5 text-[10.5px] text-slate-400">掌握率</span>
                        </div>
                      </div>

                      <div className="w-full flex-1 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between rounded-xl bg-amber-50/80 px-3 py-2">
                          <span className="flex items-center gap-2 text-slate-600">
                            <i className="h-2 w-2 rounded-full bg-amber-400" />
                            待重做
                          </span>
                          <b className="text-sm font-semibold text-amber-600">{stats.pending}</b>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-emerald-50/80 px-3 py-2">
                          <span className="flex items-center gap-2 text-slate-600">
                            <i className="h-2 w-2 rounded-full bg-emerald-500" />
                            已掌握
                          </span>
                          <b className="text-sm font-semibold text-emerald-600">{stats.mastered}</b>
                        </div>
                        <p className="pt-1 text-[11px] leading-relaxed text-slate-400">
                          {stats.totalWrong === 0
                            ? "还没有错题记录，去智能出题做几道题试试吧。"
                            : stats.pending === 0
                              ? "全部错题都已重做正确，太棒啦！"
                              : `累计做错 ${stats.totalWrongTries} 次，错题重做答对才会变绿哦。`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                      <span>{stats.weekNewWrong > 0 ? `本周新增 ${stats.weekNewWrong} 道错题` : "本周暂无新增错题"}</span>
                      <Link href="/review" className="font-medium text-violet-600 hover:underline">
                        {stats.pending > 0 ? "去重做 →" : "查看错题本 →"}
                      </Link>
                    </div>
                  </section>

                  <section className="anim-fade-up rounded-[26px] border border-white/90 bg-white/95 p-5 shadow-[0_28px_64px_-36px_rgba(76,29,149,0.4)]" style={{ animationDelay: "180ms" }}>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-slate-800">学科错题分布</h2>
                      <span className="text-[11px] text-slate-400">按错题数量排序</span>
                    </div>

                    {stats.subjects.length === 0 ? (
                      <div className="mt-4 flex min-h-[200px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center">
                        <span className="text-2xl">📘</span>
                        <p className="mt-3 text-xs font-medium text-slate-600">还没有学科错题数据</p>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                          去「智能出题」选一个年级和科目练一练，答错的题会自动归类到这里。
                        </p>
                        <Link
                          href="/practice"
                          className="mt-4 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 px-4 py-2 text-[11px] font-medium text-white shadow-md shadow-violet-500/20 transition hover:brightness-110"
                        >
                          去智能出题 →
                        </Link>
                      </div>
                    ) : (
                      <div className="mt-4 max-h-[260px] space-y-3 overflow-y-auto pr-1">
                        {stats.subjects.map((item) => {
                          const rate = item.total ? (item.mastered / item.total) * 100 : 0;
                          return (
                            <div key={item.subject}>
                              <div className="mb-1.5 flex items-center justify-between text-xs">
                                <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 font-medium text-slate-600">
                                  {item.subject}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  共 {item.total} 道 · 已掌握 {item.mastered} 道
                                </span>
                              </div>
                              <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-l-full bg-gradient-to-r from-emerald-400 to-green-500 transition-all duration-500"
                                  style={{ width: `${rate}%` }}
                                />
                                <div
                                  className="h-full bg-gradient-to-r from-amber-300 to-orange-300 transition-all duration-500"
                                  style={{ width: `${100 - rate}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>

                <div className="mt-5 grid gap-5 lg:grid-cols-[0.78fr_1.22fr]">
                  <section className="anim-fade-up rounded-[26px] border border-white/90 bg-white/95 p-5 shadow-[0_28px_64px_-36px_rgba(76,29,149,0.4)]" style={{ animationDelay: "220ms" }}>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-slate-800">学段错题</h2>
                      <span className="text-[11px] text-slate-400">小学 · 初中 · 高中</span>
                    </div>
                    <div className="mt-4 space-y-4">
                      {stats.stages.map((item) => {
                        const color = STAGE_COLORS[item.stage];
                        const width = item.total ? Math.max(8, (item.total / stats.stageMax) * 100) : 0;
                        return (
                          <div key={item.stage}>
                            <div className="mb-1.5 flex items-center justify-between text-xs">
                              <span className={`rounded-lg bg-gradient-to-r ${color.badge} px-2.5 py-0.5 font-medium text-white`}>
                                {item.stage}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {item.total} 道 · 已掌握 {item.mastered}
                              </span>
                            </div>
                            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${color.bar} transition-all duration-500`}
                                style={{ width: `${width}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-5 grid grid-cols-3 gap-2">
                      {stats.stages.map((item) => (
                        <div key={item.stage} className={`rounded-xl px-2 py-2.5 text-center ${STAGE_COLORS[item.stage].soft}`}>
                          <p className="text-lg font-semibold leading-none">{item.total}</p>
                          <p className="mt-1 text-[10px] opacity-70">{item.stage}错题</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="anim-fade-up rounded-[26px] border border-white/90 bg-white/95 p-5 shadow-[0_28px_64px_-36px_rgba(76,29,149,0.4)]" style={{ animationDelay: "280ms" }}>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-slate-800">最近错题</h2>
                      <Link href="/review" className="text-[11px] font-medium text-violet-600 hover:underline">
                        查看全部 →
                      </Link>
                    </div>

                    {stats.recentWrong.length === 0 ? (
                      <div className="mt-4 flex min-h-[170px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-6 text-center">
                        <span className="text-2xl">✏️</span>
                        <p className="mt-2.5 text-xs font-medium text-slate-600">还没有错题记录</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                          答错的题会自动收进错题本，重做答对后就会标记为已掌握。
                        </p>
                      </div>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {stats.recentWrong.map((item) => {
                          const color = STAGE_COLORS[item.stage] ?? STAGE_COLORS.初中;
                          return (
                            <li key={item.id} className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 px-3.5 py-3">
                              <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${color.badge} text-[11px] font-bold text-white`}>
                                {item.subject.slice(0, 1)}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 text-[12.5px] leading-relaxed text-slate-700">
                                  {item.stem}
                                </p>
                                <p className="mt-1 text-[10.5px] text-slate-400">
                                  {item.gradeLabel} · {item.subject} · 做错 {item.wrongCount} 次
                                </p>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  item.mastered
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-700"
                                }`}
                              >
                                {item.mastered ? "已掌握" : "待重做"}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                </div>

                <p className="mt-6 text-center text-[11px] text-slate-400">
                  {stats.lastActive
                    ? `最近活动：${new Date(stats.lastActive).toLocaleString("zh-CN")} · `
                    : "还没有学习记录 · "}
                  数据仅保存在本机浏览器
                </p>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
