"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getGradeName, type PracticeQuestion } from "@/lib/practice";
import {
  usePracticeJobStore,
  type PracticeJobStatus,
} from "@/lib/practiceJobStore";

/** 同一时间只跑一个生成请求，避免多个难题同时发给模型导致限流/卡顿 */
const inFlight = new Set<string>();
/** 刷新/关闭页面时，浏览器会中断 fetch；不要让中断被误判成真正的生成失败 */
let unloading = false;

async function processJob(id: string) {
  inFlight.add(id);
  const getState = usePracticeJobStore.getState;
  const job = getState().jobs.find((item) => item.id === id);
  if (!job) {
    inFlight.delete(id);
    return;
  }

  getState().patchJob(id, { status: "running", startedAt: Date.now(), error: undefined });

  try {
    const response = await fetch("/api/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(job.params),
    });

    let data: {
      questions?: PracticeQuestion[];
      mode?: string;
      grade?: string;
      warning?: string;
      error?: string;
    } | null = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      throw new Error(
        data?.error ?? `生成失败（${response.status}），请检查服务或稍后重试`,
      );
    }

    const questions = Array.isArray(data?.questions) ? data.questions : [];
    if (!questions.length) throw new Error("这次没有生成出题目，请稍后重试");

    getState().patchJob(id, {
      status: "done",
      finishedAt: Date.now(),
      error: undefined,
      result: {
        questions,
        mode:
          data?.mode === "mock" || data?.mode === "fallback" ? data.mode : "live",
        grade: data?.grade,
        warning: data?.warning,
      },
    });
  } catch (caught) {
    if (unloading) {
      getState().patchJob(id, { status: "queued", startedAt: undefined, error: undefined });
      return;
    }
    const message =
      caught instanceof Error && caught.message
        ? caught.message
        : "网络异常，请检查服务是否在运行";
    getState().patchJob(id, { status: "error", finishedAt: Date.now(), error: message });
  } finally {
    inFlight.delete(id);
  }
}

/**
 * 挂在根布局里的后台出题执行器：离开智能出题页后任务仍会继续跑；
 * 刷新页面后，会把上次中断的 running 任务重新排队继续生成。
 */
export function PracticeJobRunner() {
  const hydrated = usePracticeJobStore((state) => state.hydrated);
  const jobs = usePracticeJobStore((state) => state.jobs);
  const [toast, setToast] = useState<{ id: string; kind: "done" | "error" } | null>(null);
  const previousStatuses = useRef<Map<string, PracticeJobStatus>>(new Map());

  useEffect(() => {
    Promise.resolve(usePracticeJobStore.persist.rehydrate()).then(() =>
      usePracticeJobStore.getState().markHydrated(),
    );
  }, []);

  // 刷新/关闭前把正在跑的任务放回队列，重新打开页面后自动继续生成
  useEffect(() => {
    const onLeaving = () => {
      unloading = true;
      const state = usePracticeJobStore.getState();
      for (const job of state.jobs) {
        if (job.status === "running") {
          state.patchJob(job.id, { status: "queued", startedAt: undefined, error: undefined });
        }
      }
    };
    const onReturn = () => {
      unloading = false;
    };
    window.addEventListener("pagehide", onLeaving);
    window.addEventListener("beforeunload", onLeaving);
    window.addEventListener("pageshow", onReturn);
    return () => {
      window.removeEventListener("pagehide", onLeaving);
      window.removeEventListener("beforeunload", onLeaving);
      window.removeEventListener("pageshow", onReturn);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const state = usePracticeJobStore.getState();

    // 页面被刷新/关闭会中断浏览器里的 fetch；重新打开后把悬挂任务放回队列
    for (const job of jobs) {
      if (job.status === "running" && !inFlight.has(job.id)) {
        state.patchJob(job.id, { status: "queued" });
      }
    }

    const next = jobs
      .filter((job) => job.status === "queued" && !inFlight.has(job.id))
      .sort((a, b) => a.createdAt - b.createdAt)[0];
    if (next) void processJob(next.id);
  }, [jobs, hydrated]);

  // 监听后台任务状态变化：在其他页面完成时弹出可点击的提示条
  useEffect(() => {
    if (!hydrated) return;
    let popup: { id: string; kind: "done" | "error" } | null = null;

    for (const job of jobs) {
      const previous = previousStatuses.current.get(job.id);
      if (
        previous &&
        previous !== "done" &&
        previous !== "error" &&
        window.location.pathname !== "/practice"
      ) {
        if (job.status === "done") popup = { id: job.id, kind: "done" };
        else if (job.status === "error") popup = { id: job.id, kind: "error" };
      }
      previousStatuses.current.set(job.id, job.status);
    }

    if (popup) setToast(popup);
  }, [jobs, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 9000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  const job = jobs.find((item) => item.id === toast.id);
  if (!job) return null;

  const done = toast.kind === "done";
  const params = job.params;
  const gradeLabel = getGradeName(params.gradeId);
  const count = job.result?.questions.length ?? 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className="anim-fade-up fixed bottom-5 right-5 z-[100] w-[min(370px,calc(100vw-2.5rem))] rounded-2xl border border-white/90 bg-white/95 p-4 shadow-[0_24px_60px_-18px_rgba(49,46,129,0.5)] backdrop-blur"
    >
      <div className="flex items-start gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-lg font-bold text-white shadow-md ${
            done
              ? "from-emerald-400 to-cyan-500 shadow-emerald-500/20"
              : "from-rose-400 to-orange-400 shadow-orange-500/20"
          }`}
        >
          {done ? "✓" : "!"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-800">
            {done ? "题目生成完成" : "后台出题失败"}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            {done
              ? `${gradeLabel} · ${params.subject} · ${params.difficulty} · ${params.type}，共 ${count} 道题已保存在「智能出题」`
              : job.error ?? "请到智能出题页重新生成"}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Link
              href="/practice"
              onClick={() => setToast(null)}
              className="rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 px-3.5 py-1.5 text-[11px] font-medium text-white shadow-md shadow-violet-500/20 transition hover:brightness-110"
            >
              {done ? "查看题目 →" : "去重新生成 →"}
            </Link>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-xl px-2.5 py-1.5 text-[11px] text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              关闭
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setToast(null)}
          aria-label="关闭提示"
          className="shrink-0 rounded-lg px-1.5 text-sm text-slate-300 transition hover:bg-slate-100 hover:text-slate-500"
        >
          ×
        </button>
      </div>
    </div>
  );
}
