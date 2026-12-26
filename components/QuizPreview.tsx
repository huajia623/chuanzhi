"use client";

import { useEffect, useState } from "react";

const slides = [
  {
    chips: ["高二", "数学", "进阶", "解答题"],
    type: "解答题",
    knowledge: "导数与单调性",
    stem: "已知函数 f(x) = x³ − 3x + 1，求 f′(x)，并判断 f(x) 在区间 [0, 2] 上的单调性。",
    answer: "f′(x) = 3x² − 3；在 [0, 1] 上递减，在 [1, 2] 上递增。",
    explanation:
      "令 f′(x) = 3(x−1)(x+1) = 0，区间内驻点只有 x = 1，由导数符号判断单调性。易错点：漏掉只讨论区间内驻点。",
  },
  {
    chips: ["高一", "物理", "基础", "解答题"],
    type: "解答题",
    knowledge: "匀变速直线运动",
    stem: "物体从静止开始做匀加速直线运动，加速度 a = 2 m/s²，求第 3 秒末的速度和 3 秒内的位移。",
    answer: "v = at = 6 m/s；s = ½at² = 9 m。",
    explanation:
      "速度用 v = v₀ + at，位移用 s = v₀t + ½at²；初速度为零时分别简化为 at 和 ½at²。易错点：两个公式混用。",
  },
  {
    chips: ["大一", "英语", "进阶", "填空题"],
    type: "填空题",
    knowledge: "现在完成时",
    stem: "He ____ (study) English for three years and still enjoys it.",
    answer: "has studied",
    explanation:
      "时间状语 for three years 表示持续到现在，用现在完成时；主语是第三人称单数，助动词用 has。",
  },
  {
    chips: ["高三", "化学", "进阶", "简答题"],
    type: "简答题",
    knowledge: "电解质判断",
    stem: "为什么 NaCl 属于电解质，而蔗糖不是？请结合电离过程说明理由。",
    answer: "NaCl 溶于水或熔融时能自身电离出自由移动的离子；蔗糖不能电离。",
    explanation:
      "电解质判据是「自身能否电离」，与导电强弱无关；蔗糖、酒精溶于水不电离，属于非电解质。",
  },
];

type Phase = "stem" | "pauseStem" | "answer" | "explanation" | "hold" | "delete";

/**
 * 首页右侧的出题预览：先逐字打出题目，停顿后再逐字打出答案与解析，
 * 停留一会儿后逐字删除题目，切换到下一学科。
 */
export default function QuizPreview() {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("stem");
  const [stemChars, setStemChars] = useState(0);
  const [answerChars, setAnswerChars] = useState(0);
  const [expChars, setExpChars] = useState(0);

  const active = slides[index];
  const waitingAnswer = phase === "stem" || phase === "pauseStem";
  const showExplanation =
    phase === "explanation" || phase === "hold" || (phase === "delete" && expChars > 0);

  useEffect(() => {
    const { stem, answer, explanation } = active;
    let timer = 0;

    switch (phase) {
      case "stem":
        timer =
          stemChars < stem.length
            ? window.setTimeout(() => setStemChars((count) => count + 1), 46)
            : window.setTimeout(() => setPhase("pauseStem"), 0);
        break;

      // 题目打完后多停留一会儿，让用户读完题
      case "pauseStem":
        timer = window.setTimeout(() => setPhase("answer"), 1600);
        break;

      case "answer":
        timer =
          answerChars < answer.length
            ? window.setTimeout(() => setAnswerChars((count) => count + 1), 26)
            : window.setTimeout(() => setPhase("explanation"), 320);
        break;

      case "explanation":
        timer =
          expChars < explanation.length
            ? window.setTimeout(() => setExpChars((count) => count + 1), 18)
            : window.setTimeout(() => setPhase("hold"), 0);
        break;

      // 答案与解析停留，最后统一切到下一题
      case "hold":
        timer = window.setTimeout(() => setPhase("delete"), 3400);
        break;

      case "delete": {
        // 题目与答案、解析同步逐字删除，按各自长度换算步长，保证同时删完
        const base = Math.max(1, stem.length);
        const answerStep = Math.max(1, Math.ceil(answer.length / base));
        const expStep = Math.max(1, Math.ceil(explanation.length / base));

        timer =
          stemChars > 0
            ? window.setTimeout(() => {
                setStemChars((count) => Math.max(0, count - 1));
                setAnswerChars((count) => Math.max(0, count - answerStep));
                setExpChars((count) => Math.max(0, count - expStep));
              }, 18)
            : window.setTimeout(() => {
                setIndex((current) => (current + 1) % slides.length);
                setAnswerChars(0);
                setExpChars(0);
                setPhase("stem");
              }, 260);
        break;
      }
    }

    return () => window.clearTimeout(timer);
  }, [phase, stemChars, answerChars, expChars, active]);

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap gap-1.5">
        {active.chips.map((option) => (
          <span
            key={option}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[12px] font-medium text-slate-700 transition-colors duration-300"
          >
            {option} ▾
          </span>
        ))}
        <span className="anim-step ml-auto rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 px-3 py-1 text-[12px] font-medium text-white">
          生成题目
        </span>
      </div>

      <div className="min-h-[132px] rounded-xl border border-slate-200 p-3.5">
        <div className="flex items-center gap-2">
          <span className="rounded bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700">
            第 1 题
          </span>
          <span className="text-[11.5px] font-medium text-slate-600">{active.type}</span>
          <span className="text-[11.5px] text-slate-500">· {active.knowledge}</span>
        </div>

        <p className="mt-2.5 text-[13px] leading-[1.75] text-slate-800">
          {active.stem.slice(0, stemChars)}
          {phase === "stem" && (
            <span className="anim-caret ml-0.5 inline-block h-3.5 w-[2px] translate-y-[2px] bg-violet-500" />
          )}
        </p>

        <div className="mt-3 flex gap-2">
          <span className="rounded-md border border-slate-300 px-2.5 py-0.5 text-[11.5px] text-slate-600">
            查看答案
          </span>
          <span className="rounded-md border border-slate-300 px-2.5 py-0.5 text-[11.5px] text-slate-600">
            加入错题本
          </span>
        </div>
      </div>

      <div className="min-h-[112px] overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/70">
        {waitingAnswer ? (
          <div className="flex h-full min-h-[112px] items-center gap-2 px-3.5">
            <span className="anim-step h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <p className="text-[12px] text-emerald-700/80">题目输出中，答案随后生成…</p>
          </div>
        ) : (
          <>
            <div className="border-b border-emerald-200/70 px-3.5 py-2.5">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  答案
                </span>
                <p className="text-[12.5px] leading-[1.7] font-medium text-emerald-900">
                  {active.answer.slice(0, answerChars)}
                  {phase === "answer" && (
                    <span className="anim-caret ml-0.5 inline-block h-3.5 w-[2px] translate-y-[2px] bg-emerald-500" />
                  )}
                </p>
              </div>
            </div>

            <div className="min-h-[52px] px-3.5 py-2.5">
              {showExplanation ? (
                <>
                  <p className="text-[11px] font-medium text-slate-500">解析</p>
                  <p className="mt-1 text-[12.5px] leading-[1.7] text-slate-700">
                    {active.explanation.slice(0, expChars)}
                    {phase === "explanation" && (
                      <span className="anim-caret ml-0.5 inline-block h-3.5 w-[2px] translate-y-[2px] bg-slate-400" />
                    )}
                  </p>
                </>
              ) : (
                phase !== "delete" && (
                  <div className="flex items-center gap-2">
                    <span className="anim-step h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <p className="text-[11.5px] text-slate-500">解析生成中…</p>
                  </div>
                )
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
