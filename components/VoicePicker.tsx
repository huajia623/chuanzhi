"use client";

import { useEffect, useState } from "react";
import {
  getSelectedVoiceName,
  isSpeechSupported,
  listChineseVoices,
  onlyLegacyVoices,
  setSelectedVoiceName,
} from "@/lib/tts";

/** 朗读音色选择器：优先自然语音，并提示当前浏览器是否只有机械音 */
export function VoicePicker() {
  const [voices, setVoices] = useState<{ name: string; lang: string }[]>([]);
  const [selected, setSelected] = useState("");
  const [legacyOnly, setLegacyOnly] = useState(false);

  useEffect(() => {
    if (!isSpeechSupported()) return;

    const sync = () => {
      const list = listChineseVoices();
      setVoices(list.map((voice) => ({ name: voice.name, lang: voice.lang })));
      setLegacyOnly(onlyLegacyVoices(list));
      const saved = getSelectedVoiceName();
      setSelected(saved && list.some((voice) => voice.name === saved) ? saved : "");
    };

    sync();
    window.speechSynthesis.addEventListener("voiceschanged", sync);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", sync);
  }, []);

  if (!voices.length) {
    return (
      <span className="hidden rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-400 lg:inline">
        浏览器不支持朗读
      </span>
    );
  }

  return (
    <div className="hidden items-center gap-1.5 lg:flex">
      <span className="text-[11px] text-slate-400">音色</span>
      <select
        value={selected || voices[0].name}
        onChange={(event) => {
          setSelected(event.target.value);
          setSelectedVoiceName(event.target.value);
        }}
        className="max-w-[190px] rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 outline-none focus:border-violet-300"
        title={legacyOnly ? "当前浏览器只提供系统机械音，建议用 Edge 打开获得自然语音" : undefined}
      >
        {voices.map((voice) => (
          <option key={voice.name} value={voice.name}>
            {voice.name}
          </option>
        ))}
      </select>
      {legacyOnly && (
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] text-amber-700">
          建议用 Edge 取自然音
        </span>
      )}
    </div>
  );
}
