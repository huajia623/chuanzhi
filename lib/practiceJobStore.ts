"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PracticeParams, PracticeQuestion } from "@/lib/practice";
import { uid } from "@/lib/utils/id";

export type PracticeJobStatus = "queued" | "running" | "done" | "error";

export interface PracticeJobResult {
  questions: PracticeQuestion[];
  mode: "live" | "mock" | "fallback";
  grade?: string;
  warning?: string;
}

/** 一条在后台生成题目的任务：参数、状态与结果都保存在本机 */
export interface PracticeJob {
  id: string;
  params: PracticeParams;
  status: PracticeJobStatus;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  result?: PracticeJobResult;
  error?: string;
}

interface PracticeJobState {
  jobs: PracticeJob[];
  hydrated: boolean;
  startJob: (params: PracticeParams) => string;
  patchJob: (id: string, patch: Partial<PracticeJob>) => void;
  removeJob: (id: string) => void;
  markHydrated: () => void;
}

export const usePracticeJobStore = create<PracticeJobState>()(
  persist(
    (set) => ({
      jobs: [],
      hydrated: false,

      startJob: (params) => {
        const job: PracticeJob = {
          id: `job_${uid()}`,
          params: JSON.parse(JSON.stringify(params)) as PracticeParams,
          status: "queued",
          createdAt: Date.now(),
        };
        set((state) => ({ jobs: [job, ...state.jobs].slice(0, 20) }));
        return job.id;
      },

      patchJob: (id, patch) =>
        set((state) => ({
          jobs: state.jobs.map((job) => (job.id === id ? { ...job, ...patch } : job)),
        })),

      removeJob: (id) =>
        set((state) => ({ jobs: state.jobs.filter((job) => job.id !== id) })),

      markHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "xlm.practice.jobs.v1",
      partialize: (state) => ({ jobs: state.jobs }),
      skipHydration: true,
      version: 1,
    },
  ),
);
