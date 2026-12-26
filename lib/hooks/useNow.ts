"use client";

import { useEffect, useState } from "react";

/**
 * 提供一个"当前时间"快照，避免在渲染期间直接调用 Date.now()。
 * 首次通过 requestAnimationFrame 赋值，之后按 intervalMs 刷新。
 */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(0);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const frame = requestAnimationFrame(tick);
    const timer = window.setInterval(tick, intervalMs);

    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, [intervalMs]);

  return now;
}
