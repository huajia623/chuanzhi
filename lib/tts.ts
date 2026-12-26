"use client";

const STORAGE_KEY = "xiaolin.tts.voice";

/** 给系统语音打分：自然/神经语音优先，旧版 SAPI 机械音降权 */
function scoreVoice(voice: SpeechSynthesisVoice) {
  const name = voice.name.toLowerCase();
  let score = 0;
  if (/natural|neural/.test(name)) score += 100;
  if (/online/.test(name)) score += 40;
  if (/xiaoxiao|yunxi|yunyang|xiaoyi|yunxia/.test(name)) score += 30;
  if (/google/.test(name)) score += 60;
  if (/ting-?ting|mei-?jia|sinji/.test(name)) score += 10;
  if (/huihui|yaoyao|kangkang|lili|danny|tracy/.test(name)) score -= 50;
  if (!voice.localService) score += 10;
  if (/zh-cn|cmn-hans/i.test(voice.lang)) score += 15;
  return score;
}

export function isSpeechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** 中文语音按自然度排序 */
export function listChineseVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((voice) => /zh|cmn|chinese/i.test(`${voice.lang} ${voice.name}`))
    .sort((a, b) => scoreVoice(b) - scoreVoice(a));
}

/** 是否只有旧版机械音可用（例如 Chrome 在 Windows 上只暴露 SAPI 语音） */
export function onlyLegacyVoices(voices: SpeechSynthesisVoice[]) {
  if (!voices.length) return false;
  return voices.every((voice) => scoreVoice(voice) < 20);
}

export function getSelectedVoiceName() {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setSelectedVoiceName(name: string) {
  if (typeof window === "undefined") return;
  try {
    if (name) window.localStorage.setItem(STORAGE_KEY, name);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* 隐私模式下忽略 */
  }
}

/** 取用户选择的语音，没有选择时返回自然度最高的一个 */
export function pickVoice() {
  const voices = listChineseVoices();
  if (!voices.length) return null;

  const selected = getSelectedVoiceName();
  if (selected) {
    const hit = voices.find((voice) => voice.name === selected);
    if (hit) return hit;
  }
  return voices[0];
}
