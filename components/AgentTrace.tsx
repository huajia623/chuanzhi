"use client";

import type { AgentStep } from "@/lib/types";

const KIND_LABEL: Record<AgentStep["kind"], string> = {
  plan: "规划",
  tool: "工具",
  result: "结果",
  answer: "生成",
};

export function AgentTrace({ steps }: { steps?: AgentStep[] }) {
  if (!steps?.length) return null;

  return (
    <div className="mb-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
      <p className="mb-2 text-[10.5px] tracking-[0.16em] text-slate-500">
        AGENT 执行轨迹
      </p>
      <ol className="space-y-1.5">
        {steps.map((step, index) => (
          <li
            key={step.id}
            className="anim-fade-up flex items-start gap-2 text-[12px] leading-relaxed"
            style={{ animationDelay: `${Math.min(index, 5) * 60}ms` }}
          >
            <span
              className={`mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full border text-[9px] ${
                step.status === "running"
                  ? "border-violet-400/60 text-violet-600"
                  : step.status === "error"
                    ? "border-rose-400/50 text-rose-400"
                    : "border-emerald-400/40 text-emerald-700"
              }`}
            >
              {step.status === "running" ? "…" : step.status === "error" ? "✕" : "✓"}
            </span>
            <div className="min-w-0">
              <span className="text-slate-400">
                <span className="mr-1.5 rounded bg-slate-100 px-1 py-0.5 text-[10px] text-slate-500">
                  {KIND_LABEL[step.kind]}
                </span>
                {step.title}
              </span>
              {step.detail && (
                <span className="ml-1.5 text-slate-500">— {step.detail}</span>
              )}
              {typeof step.durationMs === "number" && (
                <span className="ml-1.5 text-[10.5px] text-slate-400">
                  {step.durationMs}ms
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
