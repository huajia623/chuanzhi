"use client";

import { useEffect, useRef, useState } from "react";

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type RecognitionConstructor = new () => SpeechRecognitionLike;

export function VoiceInput({
  onTranscript,
  disabled,
}: {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}) {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => recognitionRef.current?.abort();
  }, []);

  const toggle = () => {
    if (disabled) return;

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const globalWindow = window as unknown as {
      SpeechRecognition?: RecognitionConstructor;
      webkitSpeechRecognition?: RecognitionConstructor;
    };
    const Constructor =
      globalWindow.SpeechRecognition ?? globalWindow.webkitSpeechRecognition;
    if (!Constructor) {
      setSupported(false);
      return;
    }

    const recognition = new Constructor();
    recognition.lang = "zh-CN";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let text = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        text += event.results[i][0].transcript;
      }
      if (text.trim()) onTranscript(text.trim());
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  if (!supported) {
    return (
      <span
        className="shrink-0 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-400"
        title="当前浏览器不支持 Web Speech API，建议使用 Chrome 或 Edge"
      >
        语音不可用
      </span>
    );
  }

  return (
    <button
      onClick={toggle}
      disabled={disabled}
      className={`shrink-0 rounded-xl border px-3 py-2 text-xs transition ${
        listening
          ? "border-rose-400/50 bg-rose-500/15 text-rose-600"
          : "border-slate-200 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
      }`}
      title={listening ? "点击结束语音输入" : "点击开始语音输入（普通话）"}
    >
      {listening ? "● 聆听中" : "🎙 语音"}
    </button>
  );
}
