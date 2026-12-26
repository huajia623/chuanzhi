"use client";

const TEXTS = ["学了吗？", "会了吗？", "记牢了吗？", "复习了吗？"];
const LINE = TEXTS.join("　").repeat(4);

/** 全站通用的斜向滚动文字背景，放在页面根节点里当底层 */
export function TextBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="anim-bg-drift absolute inset-0 flex items-center justify-center">
        <div className="-rotate-12 w-[220%] shrink-0 space-y-1 text-center whitespace-nowrap font-black tracking-tight text-slate-200/70"
          style={{ fontSize: "clamp(44px, 6.5vw, 92px)", lineHeight: 1.35 }}
        >
          {Array.from({ length: 18 }).map((_, row) => (
            <p key={row}>{LINE}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
