"use client";

import { useState } from "react";
import type { Citation } from "@/lib/types";

export function CitationList({ citations }: { citations?: Citation[] }) {
  const [open, setOpen] = useState(false);
  if (!citations?.length) return null;

  return (
    <div className="mt-3 border-t border-slate-200 pt-3">
      <button
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-1.5 text-[11px] text-cyan-700/90 transition hover:text-cyan-900"
      >
        <span className="grid h-4 w-4 place-items-center rounded bg-cyan-500/15 text-[9px]">
          {citations.length}
        </span>
        引用自你的课程资料 {open ? "▲" : "▼"}
      </button>

      {open && (
        <ul className="mt-2 space-y-2">
          {citations.map((citation, index) => (
            <li
              key={`${citation.docId}-${citation.chunkIndex}`}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2"
            >
              <p className="text-[11px] text-slate-500">
                [{index + 1}] 《{citation.docTitle}》第 {citation.chunkIndex + 1} 段 ·
                相关度 {citation.score}
              </p>
              <p className="mt-1 line-clamp-3 text-[12px] leading-relaxed text-slate-500">
                {citation.snippet}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
