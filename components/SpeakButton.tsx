"use client";

import { useEffect, useRef, useState } from "react";
import { isSpeechSupported, pickVoice } from "@/lib/tts";

/** 去掉 Markdown 与公式符号，避免朗读时把 # 和 LaTeX 念出来 */
function toPlainSpeech(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, "，这里有一段代码，略过。")
    .replace(/\$\$[\s\S]*?\$\$/g, "，公式，略过。")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[#*`>|_~^]/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** 按句子切分，短句合并，避免一口气念 300 字听起来很平 */
function splitBySentence(text: string) {
  const pieces = text
    .split(/(?<=[。！？；!?;\n])/)
    .map((piece) => piece.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = "";
  for (const piece of pieces) {
    buffer += piece;
    if (buffer.length >= 48) {
      chunks.push(buffer);
      buffer = "";
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());
  return chunks.length ? chunks : [text];
}

export function SpeakButton({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false);
  const [voiceName, setVoiceName] = useState("");
  const remainingRef = useRef(0);

  useEffect(() => {
    if (!isSpeechSupported()) return;

    const syncVoice = () => {
      const voice = pickVoice();
      if (voice) setVoiceName(voice.name);
    };

    syncVoice();
    window.speechSynthesis.addEventListener("voiceschanged", syncVoice);

    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", syncVoice);
      window.speechSynthesis.cancel();
    };
  }, []);

  const stop = () => {
    window.speechSynthesis.cancel();
    remainingRef.current = 0;
    setSpeaking(false);
  };

  const start = () => {
    if (!isSpeechSupported()) return;

    const plain = toPlainSpeech(text).slice(0, 2000);
    if (!plain) return;

    const voice = pickVoice();
    if (voice) setVoiceName(voice.name);

    window.speechSynthesis.cancel();

    const chunks = splitBySentence(plain);
    remainingRef.current = chunks.length;

    chunks.forEach((chunk) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang || "zh-CN";
      // 略慢于默认、音高微抬，听感更接近真人讲解
      utterance.rate = 0.96;
      utterance.pitch = 1.04;
      utterance.volume = 1;
      utterance.onend = () => {
        remainingRef.current -= 1;
        if (remainingRef.current <= 0) setSpeaking(false);
      };
      utterance.onerror = () => {
        remainingRef.current = 0;
        setSpeaking(false);
      };
      window.speechSynthesis.speak(utterance);
    });

    setSpeaking(true);
  };

  return (
    <button
      onClick={() => (speaking ? stop() : start())}
      className={`rounded-lg border px-2 py-1 text-[11px] transition ${
        speaking
          ? "border-cyan-400/50 bg-cyan-500/10 text-cyan-700"
          : "border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
      }`}
      title={
        speaking
          ? "停止朗读"
          : voiceName
            ? `朗读这段讲解（音色：${voiceName}）`
            : "朗读这段讲解"
      }
    >
      {speaking ? "■ 停止朗读" : "▶ 朗读"}
    </button>
  );
}
