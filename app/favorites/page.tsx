"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppNav } from "@/components/AppNav";
import { Markdown } from "@/components/Markdown";
import { useAppStore } from "@/lib/store";
import type { FavoriteQuestion } from "@/lib/types";

function optionLetter(option: string, index: number) {
  const matched = option.trim().match(/^([A-Da-d])(?:[\s.、．:：)）]|$)/);
  return matched ? matched[1].toUpperCase() : String.fromCharCode(65 + index);
}

function answerLetter(answer: string) {
  return answer.trim().charAt(0).toUpperCase();
}

export default function FavoritesPage() {
  const favoriteQuestions = useAppStore((state) => state.favoriteQuestions);
  const hydrated = useAppStore((state) => state.hydrated);
  const removeFavoriteQuestion = useAppStore((state) => state.removeFavoriteQuestion);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<string[]>([]);

  useEffect(() => {
    Promise.resolve(useAppStore.persist.rehydrate()).then(() =>
      useAppStore.getState().markHydrated(),
    );
  }, []);

  const subjectOptions = useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of favoriteQuestions) {
      if (!seen.has(item.subject)) {
        seen.add(item.subject);
        result.push(item.subject);
      }
    }
    return result;
  }, [favoriteQuestions]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return [...favoriteQuestions]
      .filter((item) => {
        if (subjectFilter !== "all" && item.subject !== subjectFilter) return false;
        if (!keyword) return true;
        return `${item.stem} ${item.answer} ${item.explanation} ${item.knowledge ?? ""}`
          .toLowerCase()
          .includes(keyword);
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [favoriteQuestions, subjectFilter, query]);

  const pickOption = (question: FavoriteQuestion, index: number) => {
    if (picked[question.id] !== undefined || !question.options) return;
    setPicked((prev) => ({ ...prev, [question.id]: index }));
    setRevealed((prev) => (prev.includes(question.id) ? prev : [...prev, question.id]));
  };

  const retry = (id: string) => {
    setPicked((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setRevealed((prev) => prev.filter((item) => item !== id));
  };

  const toggleReveal = (id: string) => {
    setRevealed((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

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
          <div className="mx-auto w-full max-w-5xl">
            <header className="anim-fade-up flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="打开侧栏"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/80 bg-white/80 text-slate-500 shadow-sm backdrop-blur transition hover:border-amber-300 hover:text-amber-700 md:hidden"
              >
                ☰
              </button>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-rose-400 text-xl font-bold text-white shadow-lg shadow-orange-500/25">
                ★
              </span>
              <div className="min-w-0">
                <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">题目收藏</h1>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  把值得反复看的题目存起来，随时回来练一练
                </p>
              </div>
              <Link
                href="/practice"
                className="ml-auto rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-500 px-4 py-2.5 text-xs font-medium text-white shadow-lg shadow-violet-500/20 transition hover:brightness-110"
              >
                去智能出题 →
              </Link>
            </header>

            {!hydrated ? (
              <p className="mt-8 rounded-[26px] border border-dashed border-white/90 bg-white/70 px-4 py-16 text-center text-xs text-slate-400">
                正在读取收藏的题目…
              </p>
            ) : favoriteQuestions.length === 0 ? (
              <div className="anim-fade-up mt-8 rounded-[28px] border border-dashed border-white/90 bg-white/80 px-6 py-16 text-center shadow-sm backdrop-blur">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-400 text-2xl text-white shadow-lg shadow-orange-400/25">
                  ☆
                </span>
                <h2 className="mt-5 text-lg font-semibold text-slate-800">还没有收藏题目</h2>
                <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-slate-500">
                  在「智能出题」里遇到值得反复看的好题，点一下题目下方的「☆ 收藏题目」，就能存到这里随时练习。
                </p>
                <Link
                  href="/practice"
                  className="mt-5 inline-block rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-500 px-5 py-2.5 text-xs font-medium text-white shadow-lg shadow-violet-500/20 transition hover:brightness-110"
                >
                  去智能出题看看 →
                </Link>
              </div>
            ) : (
              <>
                <div className="anim-fade-up mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur" style={{ animationDelay: "80ms" }}>
                  <span className="rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
                    ★ 已收藏 {favoriteQuestions.length} 道题
                  </span>
                  <select
                    value={subjectFilter}
                    onChange={(event) => setSubjectFilter(event.target.value)}
                    aria-label="按学科筛选收藏"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 outline-none focus:border-amber-300"
                  >
                    <option value="all">全部学科</option>
                    {subjectOptions.map((subject) => (
                      <option key={subject} value={subject}>
                        {subject}
                      </option>
                    ))}
                  </select>
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="搜索题干、知识点或答案"
                    className="min-w-[160px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 outline-none placeholder:text-slate-400 focus:border-amber-300"
                  />
                </div>

                {filtered.length === 0 ? (
                  <div className="mt-6 rounded-[26px] border border-dashed border-white/90 bg-white/70 px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-600">没有符合条件的收藏题</p>
                    <p className="mt-2 text-xs text-slate-400">可以换个关键词，或查看全部收藏。</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSubjectFilter("all");
                        setQuery("");
                      }}
                      className="mt-4 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs text-slate-500 transition hover:border-amber-300 hover:text-amber-700"
                    >
                      查看全部收藏
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 space-y-4">
                    {filtered.map((question, index) => {
                      const pickedIndex = picked[question.id];
                      const submitted = pickedIndex !== undefined;
                      const isRevealed = revealed.includes(question.id);
                      const correctLetter = answerLetter(question.answer);
                      const pickedText = submitted
                        ? optionLetter(question.options?.[pickedIndex] ?? "", pickedIndex)
                        : "";
                      const isRight = submitted && pickedText === correctLetter;

                      return (
                        <article
                          key={question.id}
                          className="anim-fade-up overflow-hidden rounded-[26px] border border-white/90 bg-white/95 shadow-[0_24px_54px_-34px_rgba(180,83,9,0.35)]"
                          style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
                        >
                          <div className="flex flex-wrap items-center gap-2 px-5 pt-5">
                            <span className="rounded-lg bg-gradient-to-r from-amber-400 to-orange-400 px-2.5 py-1 text-[11px] font-medium text-white">
                              {question.gradeLabel} · {question.subject}
                            </span>
                            <span className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-500">
                              {question.type}
                            </span>
                            <span className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-500">
                              {question.difficulty}
                            </span>
                            {question.knowledge && (
                              <span className="text-[11px] text-slate-400">· {question.knowledge}</span>
                            )}
                            <span className="ml-auto rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">
                              ★ 已收藏
                            </span>
                          </div>

                          <div className="px-5 pb-5 pt-4">
                            <div className="text-[14px] leading-relaxed text-slate-800">
                              <Markdown content={question.stem} />
                            </div>

                            {question.options?.length ? (
                              <ul className="mt-4 space-y-2">
                                {question.options.map((option, optionIndex) => {
                                  const isPicked = pickedIndex === optionIndex;
                                  const isCorrectOption =
                                    submitted && optionLetter(option, optionIndex) === correctLetter;
                                  const isWrongPick = submitted && isPicked && !isCorrectOption;
                                  return (
                                    <li key={optionIndex}>
                                      <button
                                        type="button"
                                        disabled={submitted}
                                        onClick={() => pickOption(question, optionIndex)}
                                        className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-[13px] transition ${
                                          isCorrectOption
                                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                            : isWrongPick
                                              ? "border-rose-300 bg-rose-50 text-rose-700"
                                              : "border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50/40"
                                        } ${submitted ? "cursor-default" : ""}`}
                                      >
                                        <Markdown content={option} />
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : null}

                            {question.options?.length ? (
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                                    submitted
                                      ? isRight
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-rose-50 text-rose-600"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {submitted
                                    ? isRight
                                      ? "回答正确！"
                                      : `这次选 ${pickedText}，再对照解析想一想`
                                    : "自己先做一遍，点一个答案试试"}
                                </span>
                                {submitted && (
                                  <button
                                    type="button"
                                    onClick={() => retry(question.id)}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-500 transition hover:border-amber-300 hover:text-amber-700"
                                  >
                                    再做一次
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">
                                  先自己动笔写一写，再对照参考答案
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleReveal(question.id)}
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-500 transition hover:border-amber-300 hover:text-amber-700"
                                >
                                  {isRevealed ? "收起答案与解析" : "查看答案与解析"}
                                </button>
                              </div>
                            )}

                            {isRevealed && (
                              <div className="mt-4 overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/80">
                                <div className="flex items-start gap-2 border-b border-emerald-200 px-3.5 py-2.5">
                                  <span className="mt-0.5 shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-emerald-700">
                                    {question.options?.length ? "正确答案" : "参考答案"}
                                  </span>
                                  <div className="min-w-0 flex-1 text-[13px] font-medium leading-relaxed text-emerald-700">
                                    <Markdown content={question.answer} />
                                  </div>
                                </div>
                                <div className="px-3.5 py-3">
                                  <p className="mb-1.5 text-[10px] font-medium tracking-wide text-slate-500">解析</p>
                                  <div className="text-[12.5px] leading-relaxed text-slate-500">
                                    <Markdown content={question.explanation} />
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                              <span>收藏于 {new Date(question.createdAt).toLocaleDateString("zh-CN")}</span>
                              <button
                                type="button"
                                onClick={() => removeFavoriteQuestion(question.id)}
                                className="ml-auto rounded-lg px-2 py-1 text-[11px] text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                              >
                                取消收藏
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
