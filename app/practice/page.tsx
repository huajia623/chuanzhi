"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AppNav } from "@/components/AppNav";
import { Markdown } from "@/components/Markdown";
import { useAppStore } from "@/lib/store";
import { usePracticeJobStore } from "@/lib/practiceJobStore";
import {
  DEFAULT_ELECTIVES,
  DEFAULT_GRADE_ID,
  DIFFICULTIES,
  FIRST_ELECTIVES,
  GRADES,
  QUESTION_TYPES,
  SECOND_ELECTIVES,
  getGrade,
  getGradeName,
  getSubjectsForGrade,
  normalizeElectives,
  type ElectiveChoice,
  type PracticeParams,
  type PracticeQuestion,
  type SecondElective,
  type Stage,
} from "@/lib/practice";

const STAGES: Stage[] = ["小学", "初中", "高中"];
const STAGE_DEFAULT_GRADE: Record<Stage, string> = { 小学: "p1", 初中: "j1", 高中: "s1" };
const COUNTS = [1, 2, 3, 4, 5, 6, 8, 10];

interface PaperMeta {
  gradeId: string;
  gradeLabel: string;
  stage: Stage;
  subject: string;
  difficulty: string;
}

function optionLetter(option: string, index: number) {
  const matched = option.trim().match(/^([A-Da-d])(?:[\s.、．:：)）]|$)/);
  return matched ? matched[1].toUpperCase() : String.fromCharCode(65 + index);
}

export default function PracticePage() {
  const addWrongQuestion = useAppStore((state) => state.addWrongQuestion);
  const toggleFavoriteQuestion = useAppStore((state) => state.toggleFavoriteQuestion);
  const favoriteQuestions = useAppStore((state) => state.favoriteQuestions);
  const startJob = usePracticeJobStore((state) => state.startJob);
  const jobs = usePracticeJobStore((state) => state.jobs);
  const jobsHydrated = usePracticeJobStore((state) => state.hydrated);

  const [gradeId, setGradeId] = useState(DEFAULT_GRADE_ID);
  const [electives, setElectives] = useState<ElectiveChoice>(DEFAULT_ELECTIVES);
  const [subject, setSubject] = useState("数学");
  const [difficulty, setDifficulty] = useState("基础");
  const [type, setType] = useState("选择题");
  const [count, setCount] = useState(3);

  const [revealed, setRevealed] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [checked, setChecked] = useState<string[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const restoredRef = useRef(false);

  // 直接刷新 /practice 时也要读取本机收藏与错题记录，避免页头收藏数显示成 0
  useEffect(() => {
    void useAppStore.persist.rehydrate();
  }, []);

  // 从后台任务恢复：回到页面时，表单恢复为上次生成时选的年级/科目等
  useEffect(() => {
    if (!jobsHydrated || restoredRef.current) return;
    restoredRef.current = true;
    const last = jobs[0];
    if (!last) return;
    const params = last.params;
    setGradeId(params.gradeId);
    setSubject(params.subject);
    setDifficulty(params.difficulty);
    setType(params.type);
    setCount(params.count);
    setElectives(normalizeElectives(params.electives));
  }, [jobsHydrated, jobs]);

  const activeJob =
    jobs.find((job) => job.status === "queued" || job.status === "running") ?? null;
  const latestJob = activeJob ?? jobs[0] ?? null;
  const loading = activeJob !== null;
  const questions =
    latestJob?.status === "done" ? latestJob.result?.questions ?? [] : [];
  const paperMeta: PaperMeta | null = latestJob
    ? (() => {
        const jobGrade = getGrade(latestJob.params.gradeId);
        return {
          gradeId: jobGrade.id,
          gradeLabel: getGradeName(jobGrade.id),
          stage: jobGrade.stage,
          subject: latestJob.params.subject,
          difficulty: latestJob.params.difficulty,
        };
      })()
    : null;
  const error =
    latestJob?.status === "error" ? latestJob.error ?? "生成失败，请稍后重试" : "";
  const notice =
    latestJob?.status === "done" && latestJob.result
      ? latestJob.result.mode === "mock"
        ? "当前为本地示例题库（未配置 API Key），题量有限；配置 Key 后即可按所选题量由 AI 实时命题。"
        : latestJob.result.mode === "fallback"
          ? latestJob.result.warning ?? "模型输出解析失败，已使用本地示例题库兜底。"
          : ""
      : "";

  const grade = getGrade(gradeId);
  const needsElectives = grade.stage === "高中" && (grade.id === "s2" || grade.id === "s3");
  const subjectOptions = getSubjectsForGrade(gradeId, electives);

  const changeGrade = (nextGradeId: string) => {
    setGradeId(nextGradeId);
    const nextOptions = getSubjectsForGrade(nextGradeId, electives);
    if (!nextOptions.includes(subject)) setSubject("数学");
  };

  const updateElectives = (next: ElectiveChoice) => {
    setElectives(next);
    const nextOptions = getSubjectsForGrade(gradeId, next);
    if (!nextOptions.includes(subject)) setSubject("数学");
  };

  const chooseSecondary = (slot: 0 | 1, value: SecondElective) => {
    const next: [SecondElective, SecondElective] = [...electives.secondary] as [
      SecondElective,
      SecondElective,
    ];
    const other = slot === 0 ? 1 : 0;
    const old = next[slot];
    if (next[other] === value) next[other] = old;
    next[slot] = value;
    updateElectives({ ...electives, secondary: next });
  };

  const generate = () => {
    if (loading) return;
    setRevealed([]);
    setSaved([]);
    setPicked({});
    setChecked([]);
    const params: PracticeParams = {
      gradeId,
      subject,
      difficulty,
      type,
      count,
      electives: needsElectives ? electives : undefined,
    };
    startJob(params);
  };

  const saveWrongQuestion = (question: PracticeQuestion, wrongAnswer = "手动加入") => {
    if (saved.includes(question.id)) return;
    const meta: PaperMeta =
      paperMeta ?? {
        gradeId: grade.id,
        gradeLabel: getGradeName(grade.id),
        stage: grade.stage,
        subject,
        difficulty,
      };
    addWrongQuestion({
      stem: question.stem,
      options: question.options,
      answer: question.answer,
      explanation: question.explanation,
      type: question.type,
      knowledge: question.knowledge,
      gradeId: meta.gradeId,
      gradeLabel: meta.gradeLabel,
      stage: meta.stage,
      subject: meta.subject,
      difficulty: meta.difficulty,
      wrongAnswer,
    });
    setSaved((prev) => (prev.includes(question.id) ? prev : [...prev, question.id]));
  };

  /** 点选即判定：答错自动进入错题本；答对可以继续做下一题 */
  const pickOption = (question: PracticeQuestion, index: number) => {
    if (checked.includes(question.id)) return;
    setPicked((prev) => ({ ...prev, [question.id]: index }));
    setChecked((prev) => (prev.includes(question.id) ? prev : [...prev, question.id]));
    setRevealed((prev) => (prev.includes(question.id) ? prev : [...prev, question.id]));

    const correctLetter = question.answer.trim().charAt(0).toUpperCase();
    const pickedLetter = optionLetter(question.options?.[index] ?? "", index);
    if (pickedLetter !== correctLetter) saveWrongQuestion(question, pickedLetter || "未作答");
  };

  const isFavorite = (question: PracticeQuestion) => {
    const meta = paperMeta ?? {
      gradeId: grade.id,
      subject,
    };
    return favoriteQuestions.some(
      (item) =>
        item.stem.trim() === question.stem.trim() &&
        item.gradeId === meta.gradeId &&
        item.subject === meta.subject,
    );
  };

  const toggleFavorite = (question: PracticeQuestion) => {
    const meta: PaperMeta =
      paperMeta ?? {
        gradeId: grade.id,
        gradeLabel: getGradeName(grade.id),
        stage: grade.stage,
        subject,
        difficulty,
      };
    toggleFavoriteQuestion({
      stem: question.stem,
      options: question.options,
      answer: question.answer,
      explanation: question.explanation,
      type: question.type,
      knowledge: question.knowledge,
      gradeId: meta.gradeId,
      gradeLabel: meta.gradeLabel,
      stage: meta.stage,
      subject: meta.subject,
      difficulty: meta.difficulty,
    });
  };

  const toggleReveal = (id: string) => {
    setRevealed((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const optionButtonClass = (active: boolean) =>
    `rounded-xl border px-3 py-2 text-xs font-medium transition ${
      active
        ? "border-violet-500 bg-violet-600 text-white shadow-md shadow-violet-500/25"
        : "border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:text-violet-700"
    }`;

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
          <div className="mx-auto w-full max-w-4xl">
            <header className="anim-fade-up flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="打开侧栏"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/80 bg-white/80 text-slate-500 shadow-sm backdrop-blur transition hover:border-violet-300 hover:text-violet-700 md:hidden"
              >
                ☰
              </button>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-500 to-cyan-400 text-xl font-bold text-white shadow-lg shadow-violet-500/25">
                题
              </span>
              <div className="min-w-0">
                <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">智能出题</h1>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  小学、初中、高中主科 · 按年级与选科自动匹配科目 · 答错自动进错题本
                </p>
              </div>
              <Link
                href="/favorites"
                className="ml-auto flex shrink-0 items-center gap-1.5 rounded-2xl border border-amber-200/80 bg-amber-50/90 px-3.5 py-2 text-xs font-medium text-amber-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-100"
              >
                <span>★</span> 我的收藏
                <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] text-amber-600">
                  {favoriteQuestions.length}
                </span>
              </Link>
            </header>

            <section className="anim-fade-up mt-5 w-full rounded-[26px] border border-white/90 bg-white/95 p-5 shadow-[0_28px_64px_-36px_rgba(76,29,149,0.4)] sm:p-7" style={{ animationDelay: "80ms" }}>
              <div>
                <div className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-violet-100 text-[11px] font-semibold text-violet-700">1</span>
                  <p className="text-sm font-semibold text-slate-800">选择学段与年级</p>
                </div>

                <p className="mt-4 text-[11px] font-medium text-slate-500">学段</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {STAGES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => changeGrade(STAGE_DEFAULT_GRADE[item])}
                      className={`w-full rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                        grade.stage === item
                          ? "bg-gradient-to-r from-violet-600 to-indigo-500 text-white shadow-md shadow-violet-500/25"
                          : "border border-slate-200 bg-white text-slate-500 hover:border-violet-300 hover:text-violet-700"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>

                <p className="mt-4 text-[11px] font-medium text-slate-500">年级</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {GRADES.filter((item) => item.stage === grade.stage).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => changeGrade(item.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-xs transition ${
                        gradeId === item.id
                          ? "border-violet-300 bg-violet-50 font-semibold text-violet-700 ring-1 ring-violet-300"
                          : "border-slate-200 bg-white text-slate-500 hover:border-violet-300 hover:text-violet-700"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {needsElectives && (
                <div className="mt-5 rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/80 to-cyan-50/50 p-4 sm:p-5">
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-semibold text-violet-700">
                      {grade.label}选科组合
                    </p>
                    <span className="text-[10.5px] leading-relaxed text-slate-500">
                      语文、数学、英语必考，另外选择 3 门选考科目
                    </span>
                  </div>
                  <div className="mt-4">
                    <p className="mb-2 text-[11px] font-medium text-slate-500">首选科目 · 物理 / 历史二选一</p>
                    <div className="grid grid-cols-2 gap-2">
                      {FIRST_ELECTIVES.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => updateElectives({ ...electives, primary: item })}
                          className={`w-full ${optionButtonClass(electives.primary === item)}`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-medium text-slate-500">再选科目 ① · 从化学 / 生物 / 政治 / 地理中选一科</span>
                      <select
                        value={electives.secondary[0]}
                        onChange={(event) => chooseSecondary(0, event.target.value as SecondElective)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700 outline-none focus:border-violet-400"
                      >
                        {SECOND_ELECTIVES.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="mt-3">
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-medium text-slate-500">再选科目 ② · 从化学 / 生物 / 政治 / 地理中选一科</span>
                      <select
                        value={electives.secondary[1]}
                        onChange={(event) => chooseSecondary(1, event.target.value as SecondElective)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700 outline-none focus:border-violet-400"
                      >
                        {SECOND_ELECTIVES.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="mt-4 rounded-xl bg-white/75 px-3 py-2 text-[11px] text-violet-600/80">
                    当前选科：{electives.primary} + {electives.secondary.join(" + ")}；下方可选科目已按你的组合更新
                  </p>
                </div>
              )}

              <div className="mt-6 border-t border-slate-100 pt-5">
                <div className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-violet-100 text-[11px] font-semibold text-violet-700">2</span>
                  <p className="text-sm font-semibold text-slate-800">选择科目</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {subjectOptions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setSubject(item)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                        subject === item
                          ? "border-transparent bg-gradient-to-r from-violet-600 to-indigo-500 text-white shadow-md shadow-violet-500/20"
                          : "border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:text-violet-700"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                  {grade.stage === "小学"
                    ? grade.id === "p1" || grade.id === "p2"
                      ? "一、二年级主科只开设语文、数学"
                      : "三至六年级主科为语文、数学、英语"
                    : grade.stage === "初中"
                      ? "按七、八、九年级主科设置：初二开始学物理，初三开始学化学"
                      : grade.id === "s1"
                        ? "高一全科：语文、数学、英语、物理、化学、生物、政治、历史、地理"
                        : "高二、高三：语数英 + 你选择的 3 门选考科目"}
                </p>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <div className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-violet-100 text-[11px] font-semibold text-violet-700">3</span>
                  <p className="text-sm font-semibold text-slate-800">出题设置</p>
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-[11px] font-medium text-slate-500">难度</p>
                  <div className="grid grid-cols-3 gap-2">
                    {DIFFICULTIES.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setDifficulty(item)}
                        className={`w-full ${optionButtonClass(difficulty === item)}`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-[11px] font-medium text-slate-500">题型</p>
                  <div className="grid grid-cols-3 gap-2">
                    {QUESTION_TYPES.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setType(item)}
                        className={`w-full ${optionButtonClass(type === item)}`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4">
                  <label className="block">
                    <span className="mb-2 block text-[11px] font-medium text-slate-500">题量</span>
                    <select
                      value={count}
                      onChange={(event) => setCount(Number(event.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700 outline-none focus:border-violet-400"
                    >
                      {COUNTS.map((item) => (
                        <option key={item} value={item}>{item} 题</option>
                      ))}
                    </select>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => void generate()}
                  disabled={loading}
                  className="mt-5 w-full rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-500 px-4 py-3 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "后台生成中…" : "生成题目"}
                </button>

                <p className="mt-3 text-center text-[11px] text-slate-400">
                  当前：{grade.stage} · {grade.label} · {subject} · {difficulty} · {type} · {count} 题
                </p>
              </div>
            </section>

            {error && (
              <p className="anim-fade-up mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600">
                {error}
              </p>
            )}
            {notice && (
              <p className="anim-fade-up mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">
                {notice}
              </p>
            )}

            {loading && (
              <div className="mt-5 space-y-3">
                <div className="rounded-[26px] border border-violet-100 bg-white/85 px-5 py-5 text-center shadow-[0_24px_54px_-38px_rgba(76,29,149,0.45)] backdrop-blur">
                  <div className="flex items-center justify-center gap-2">
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" />
                    <p className="text-sm font-semibold text-slate-700">正在后台生成题目…</p>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    {paperMeta?.gradeLabel} · {paperMeta?.subject} · {paperMeta?.difficulty} ·{" "}
                    {latestJob?.params.type} · {latestJob?.params.count} 题
                  </p>
                  <p className="mx-auto mt-3 inline-block rounded-xl bg-violet-50 px-3 py-1.5 text-[11px] text-violet-600">
                    可以离开这一页去别处逛逛，生成不会中断；完成后会保留结果并弹出提示
                  </p>
                </div>
                {[0, 1, 2].map((index) => (
                  <div
                    key={index}
                    className="h-28 animate-pulse rounded-[26px] border border-white/90 bg-white/70"
                  />
                ))}
              </div>
            )}

            {!loading && questions.length > 0 && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2 px-1">
                  <h2 className="text-sm font-semibold text-slate-700">本次练习</h2>
                  <span className="rounded-full border border-white/80 bg-white/80 px-2.5 py-1 text-[11px] text-slate-500">
                    {paperMeta?.gradeLabel} · {paperMeta?.subject}
                  </span>
                  <span className="rounded-full border border-white/80 bg-white/80 px-2.5 py-1 text-[11px] text-slate-500">
                    {paperMeta?.difficulty} · {latestJob?.params.type ?? type}
                  </span>
                </div>

                {questions.map((question, index) => {
                  const isRevealed = revealed.includes(question.id);
                  const isSaved = saved.includes(question.id);
                  const answerLetter = question.answer.trim().charAt(0).toUpperCase();
                  const submitted = checked.includes(question.id);
                  const pickedIndex = picked[question.id];
                  const pickedLetter =
                    pickedIndex === undefined
                      ? ""
                      : optionLetter(question.options?.[pickedIndex] ?? "", pickedIndex);
                  const isRight = submitted && pickedLetter === answerLetter;
                  return (
                    <article
                      key={question.id}
                      className="anim-fade-up overflow-hidden rounded-[26px] border border-white/90 bg-white/95 p-5 shadow-[0_24px_54px_-34px_rgba(76,29,149,0.38)]"
                      style={{ animationDelay: `${index * 60}ms` }}
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="rounded-lg bg-gradient-to-r from-violet-600 to-indigo-500 px-2.5 py-1 font-semibold text-white">
                          第 {index + 1} 题
                        </span>
                        <span className="rounded-lg border border-slate-200 bg-white px-2 py-0.5">{question.type}</span>
                        <span className="rounded-lg border border-slate-200 bg-white px-2 py-0.5">{paperMeta?.difficulty ?? difficulty}</span>
                        {question.knowledge && <span className="text-slate-400">· {question.knowledge}</span>}
                      </div>

                      <div className="mt-3 text-[14px] leading-relaxed text-slate-800">
                        <Markdown content={question.stem} />
                      </div>

                      {question.options?.length ? (
                        <ul className="mt-4 space-y-2">
                          {question.options.map((option, optionIndex) => {
                            const isPicked = pickedIndex === optionIndex;
                            const isCorrectOption =
                              submitted && optionLetter(option, optionIndex) === answerLetter;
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

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {question.options?.length ? (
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
                                ? "回答正确！"
                                : "回答错误，已自动收进错题本，看解析后去重做吧"
                              : "点击选项作答，答错会自动收进错题本"}
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => toggleReveal(question.id)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-500 transition hover:border-violet-300 hover:text-violet-700"
                        >
                          {isRevealed ? "收起答案与解析" : "查看答案与解析"}
                        </button>
                        <button
                          type="button"
                          onClick={() => saveWrongQuestion(question)}
                          disabled={isSaved}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-500 transition hover:border-violet-300 hover:text-violet-700 disabled:opacity-40"
                        >
                          {isSaved ? "已在错题本" : "加入错题本"}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(question)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                            isFavorite(question)
                              ? "border-amber-300 bg-amber-50 text-amber-700"
                              : "border-slate-200 bg-white text-slate-500 hover:border-amber-300 hover:text-amber-700"
                          }`}
                        >
                          {isFavorite(question) ? "★ 已收藏" : "☆ 收藏题目"}
                        </button>
                      </div>

                      {isRevealed && (
                        <div className="mt-4 overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/80">
                          <div className="flex items-start gap-2 border-b border-emerald-200 px-3.5 py-2.5">
                            <span className="mt-0.5 shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-emerald-700">
                              答案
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
                    </article>
                  );
                })}
              </div>
            )}

            {!loading && !questions.length && !error && (
              <div className="anim-fade-up mt-5 rounded-[26px] border border-dashed border-white/90 bg-white/70 px-6 py-12 text-center backdrop-blur">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-400 text-xl font-bold text-white shadow-lg shadow-violet-500/20">
                  题
                </span>
                <p className="mt-4 text-sm font-medium text-slate-700">选好年级和科目，开始今天的练习</p>
                <p className="mt-2 text-xs leading-6 text-slate-400">
                  题目会严格匹配你选择的学段与年级；做错的题会自动进入错题本，答对后可继续挑战下一题。
                </p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
