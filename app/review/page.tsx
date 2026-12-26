"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppNav } from "@/components/AppNav";
import { Markdown } from "@/components/Markdown";
import { useAppStore } from "@/lib/store";
import type { WrongQuestion } from "@/lib/types";

type StatusFilter = "all" | "pending" | "mastered";

const STAGE_BADGE: Record<string, string> = {
  小学: "from-emerald-400 to-cyan-500",
  初中: "from-violet-500 to-indigo-500",
  高中: "from-orange-400 to-rose-500",
};

function optionLetter(option: string, index: number) {
  const matched = option.trim().match(/^([A-Da-d])(?:[\s.、．:：)）]|$)/);
  return matched ? matched[1].toUpperCase() : String.fromCharCode(65 + index);
}

function answerLetter(answer: string) {
  return answer.trim().charAt(0).toUpperCase();
}

export default function ReviewPage() {
  const wrongQuestions = useAppStore((state) => state.wrongQuestions);
  const hydrated = useAppStore((state) => state.hydrated);
  const redoWrongQuestion = useAppStore((state) => state.redoWrongQuestion);
  const setWrongMastered = useAppStore((state) => state.setWrongMastered);
  const removeWrongQuestion = useAppStore((state) => state.removeWrongQuestion);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [query, setQuery] = useState("");
  /** 本次进入页面后的重做选择；不提前显示答案 */
  const [picked, setPicked] = useState<Record<string, number>>({});
  /** 是否展开了答案与解析（选择题作答后自动展开） */
  const [revealed, setRevealed] = useState<string[]>([]);

  useEffect(() => {
    Promise.resolve(useAppStore.persist.rehydrate()).then(() =>
      useAppStore.getState().markHydrated(),
    );
  }, []);

  const total = wrongQuestions.length;
  const mastered = wrongQuestions.filter((item) => item.mastered).length;
  const pending = total - mastered;

  const subjectOptions = useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of wrongQuestions) {
      if (!seen.has(item.subject)) {
        seen.add(item.subject);
        result.push(item.subject);
      }
    }
    return result;
  }, [wrongQuestions]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return wrongQuestions
      .filter((item) => {
        if (statusFilter === "pending" && item.mastered) return false;
        if (statusFilter === "mastered" && !item.mastered) return false;
        if (subjectFilter !== "all" && item.subject !== subjectFilter) return false;
        if (!keyword) return true;
        return `${item.stem} ${item.answer} ${item.explanation} ${item.knowledge ?? ""}`
          .toLowerCase()
          .includes(keyword);
      })
      .sort(
        (a, b) =>
          Number(a.mastered) - Number(b.mastered) || b.createdAt - a.createdAt,
      );
  }, [wrongQuestions, statusFilter, subjectFilter, query]);

  const pickOption = (question: WrongQuestion, index: number) => {
    if (picked[question.id] !== undefined || !question.options) return;
    const correctLetter = answerLetter(question.answer);
    const pickedLetter = optionLetter(question.options[index] ?? "", index);
    const correct = pickedLetter === correctLetter;
    setPicked((prev) => ({ ...prev, [question.id]: index }));
    setRevealed((prev) => (prev.includes(question.id) ? prev : [...prev, question.id]));
    redoWrongQuestion(question.id, pickedLetter, correct);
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

  const statusTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: "全部", count: total },
    { key: "pending", label: "待重做", count: pending },
    { key: "mastered", label: "已掌握", count: mastered },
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
          <div className="mx-auto w-full max-w-5xl">
            <header className="anim-fade-up flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="打开侧栏"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/80 bg-white/80 text-slate-500 shadow-sm backdrop-blur transition hover:border-violet-300 hover:text-violet-700 md:hidden"
              >
                ☰
              </button>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-rose-500 via-orange-400 to-amber-400 text-xl font-bold text-white shadow-lg shadow-orange-500/25">
                错
              </span>
              <div className="min-w-0">
                <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">
                  错题本
                </h1>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  做错的题自动收进来，重新做对了才算真正掌握
                </p>
              </div>
              <Link
                href="/practice"
                className="ml-auto rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-500 px-4 py-2.5 text-xs font-medium text-white shadow-lg shadow-violet-500/20 transition hover:brightness-110"
              >
                去智能出题 →
              </Link>
            </header>

            <section className="anim-fade-up mt-6 grid grid-cols-3 gap-3" style={{ animationDelay: "80ms" }}>
              <div className="rounded-2xl border border-white/90 bg-white/90 px-4 py-4 shadow-[0_18px_40px_-28px_rgba(76,29,149,0.35)]">
                <p className="text-[11px] text-slate-500">待重做</p>
                <p className="mt-1 text-2xl font-semibold text-amber-600">{pending}</p>
                <p className="mt-1 text-[10.5px] text-slate-400">还没掌握</p>
              </div>
              <div className="rounded-2xl border border-white/90 bg-white/90 px-4 py-4 shadow-[0_18px_40px_-28px_rgba(76,29,149,0.35)]">
                <p className="text-[11px] text-slate-500">已掌握</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-600">{mastered}</p>
                <p className="mt-1 text-[10.5px] text-slate-400">重做已答对</p>
              </div>
              <div className="rounded-2xl border border-white/90 bg-white/90 px-4 py-4 shadow-[0_18px_40px_-28px_rgba(76,29,149,0.35)]">
                <p className="text-[11px] text-slate-500">累计错题</p>
                <p className="mt-1 text-2xl font-semibold text-violet-700">{total}</p>
                <p className="mt-1 text-[10.5px] text-slate-400">都在这里了</p>
              </div>
            </section>

            {total > 0 && pending === 0 && (
              <div className="anim-fade-up mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs text-emerald-700">
                <span className="text-base">🎉</span>
                太棒了，当前所有错题都已重做正确！可以再去智能出题练一练，或重新挑战下面的题目。
              </div>
            )}

            <div className="anim-fade-up mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur" style={{ animationDelay: "140ms" }}>
              <div className="flex rounded-xl bg-slate-100 p-1">
                {statusTabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      statusFilter === tab.key
                        ? "bg-white text-violet-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab.label}
                    <span className="ml-1 text-[10px] opacity-65">{tab.count}</span>
                  </button>
                ))}
              </div>

              <select
                value={subjectFilter}
                onChange={(event) => setSubjectFilter(event.target.value)}
                aria-label="按学科筛选"
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 outline-none focus:border-violet-300"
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
                className="min-w-[160px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 outline-none placeholder:text-slate-400 focus:border-violet-300"
              />
            </div>

            {!hydrated ? (
              <p className="mt-8 rounded-3xl border border-dashed border-white/80 bg-white/60 px-4 py-16 text-center text-xs text-slate-400">
                正在读取本机错题…
              </p>
            ) : total === 0 ? (
              <div className="anim-fade-up mt-8 rounded-[28px] border border-dashed border-white/90 bg-white/80 px-6 py-16 text-center shadow-sm backdrop-blur">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-400 text-2xl font-bold text-white shadow-lg shadow-violet-500/20">
                  记
                </span>
                <h2 className="mt-5 text-lg font-semibold text-slate-800">错题本还是空的</h2>
                <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-slate-500">
                  去「智能出题」做一组练习题。答错的题会自动收进来，之后可以在这里重新作答，直到真正掌握。
                </p>
                <Link
                  href="/practice"
                  className="mt-5 inline-block rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-500 px-5 py-2.5 text-xs font-medium text-white shadow-lg shadow-violet-500/20 transition hover:brightness-110"
                >
                  去智能出题练一练 →
                </Link>
              </div>
            ) : filtered.length === 0 ? (
              <div className="mt-8 rounded-[28px] border border-dashed border-white/90 bg-white/70 px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-600">
                  {statusFilter === "pending"
                    ? "待重做的题目已经全部攻克啦"
                    : "没有符合条件的错题"}
                </p>
                <p className="mt-2 text-xs text-slate-400">
                  可以切换筛选条件，或去智能出题再练几道新题。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setSubjectFilter("all");
                    setQuery("");
                  }}
                  className="mt-4 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs text-slate-500 transition hover:border-violet-300 hover:text-violet-700"
                >
                  查看全部错题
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
                  const badgeGradient = STAGE_BADGE[question.stage] ?? "from-violet-500 to-indigo-500";

                  return (
                    <article
                      key={question.id}
                      className={`anim-fade-up overflow-hidden rounded-[26px] border bg-white/95 shadow-[0_24px_54px_-34px_rgba(76,29,149,0.38)] transition ${
                        question.mastered
                          ? "border-emerald-200/80"
                          : "border-white/90"
                      }`}
                      style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
                    >
                      <div className="flex flex-wrap items-center gap-2 px-5 pt-5">
                        <span
                          className={`rounded-lg bg-gradient-to-r ${badgeGradient} px-2.5 py-1 text-[11px] font-medium text-white`}
                        >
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
                        <span
                          className={`ml-auto rounded-full px-2.5 py-1 text-[11px] font-medium ${
                            question.mastered
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {question.mastered ? "✓ 已掌握" : "待重做"}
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
                                          : "border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:bg-violet-50/50"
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
                                  : "bg-violet-50 text-violet-600"
                              }`}
                            >
                              {submitted
                                ? isRight
                                  ? "回答正确，已标记为掌握"
                                  : `回答错误（选 ${pickedText}）。别灰心，看看解析再试一次`
                                : "重新选一个答案，答对即可掌握"}
                            </span>
                            {submitted && (
                              <button
                                type="button"
                                onClick={() => retry(question.id)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-500 transition hover:border-violet-300 hover:text-violet-700"
                              >
                                再做一次
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-medium text-violet-600">
                              先自己写一写，再对照参考答案
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleReveal(question.id)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-500 transition hover:border-violet-300 hover:text-violet-700"
                            >
                              {isRevealed ? "收起答案与解析" : "查看答案与解析"}
                            </button>
                            {isRevealed &&
                              (question.mastered ? (
                                <button
                                  type="button"
                                  onClick={() => setWrongMastered(question.id, false)}
                                  className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] text-amber-700"
                                >
                                  还需巩固
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setWrongMastered(question.id, true)}
                                  className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-emerald-600"
                                >
                                  看懂了，标记已掌握
                                </button>
                              ))}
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
                              <p className="mb-1.5 text-[10px] font-medium tracking-wide text-slate-500">
                                解析
                              </p>
                              <div className="text-[12.5px] leading-relaxed text-slate-500">
                                <Markdown content={question.explanation} />
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                          <span>
                            做错 <b className="font-semibold text-slate-500">{question.wrongCount}</b> 次
                          </span>
                          {question.wrongAnswer && question.wrongAnswer !== "手动加入" && (
                            <span>之前选过：{question.wrongAnswer}</span>
                          )}
                          {question.wrongAnswer === "手动加入" && <span>手动加入</span>}
                          <button
                            type="button"
                            onClick={() => removeWrongQuestion(question.id)}
                            className="ml-auto rounded-lg px-2 py-1 text-[11px] text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                          >
                            移出错题本
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
