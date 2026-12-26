"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="grid min-h-dvh place-items-center bg-[#f6f7fb] px-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
        <p className="text-[11px] tracking-[0.16em] text-rose-600/80">ERROR</p>
        <h1 className="mt-2 text-lg font-semibold text-slate-900">页面出了点问题</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
          {error.message || "未知错误"}。你的资料和会话都保存在本地，不会丢失。
        </p>
        <button
          onClick={reset}
          className="mt-5 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 px-5 py-2 text-sm text-white transition hover:brightness-110"
        >
          重试
        </button>
      </div>
    </div>
  );
}
