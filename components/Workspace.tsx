"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAppStore } from "@/lib/store";
import { getTeacherProfile, resolveTeacherId } from "@/lib/teacher";
import { nowTs, uid } from "@/lib/utils/id";
import type { AgentStep, ChatMessage } from "@/lib/types";
import { guardInput } from "@/lib/safety/guard";
import { runAgent } from "@/lib/agent/runAgent";
import { AppNav } from "@/components/AppNav";
import { CitationList } from "@/components/CitationList";
import { Markdown } from "@/components/Markdown";

const EMPTY_MESSAGES: ChatMessage[] = [];
const DEFAULT_TEACHER_GRADIENT =
  "linear-gradient(135deg, #7c3aed 0%, #6366f1 50%, #22d3ee 100%)";

/**
 * 问问老师：只保留一个对话框。
 * /chat/xiaodu、/chat/xiaolin、/chat/xinyue 使用学生选定的老师；
 * 旧链接 /chat/:subject 仍兼容按提问自动匹配。
 */
export function Workspace({ subjectId }: { subjectId?: string }) {
  const fixedTeacher = getTeacherProfile(subjectId);
  const allSessions = useAppStore((state) => state.sessions);
  const sessions = subjectId
    ? allSessions.filter((item) => item.subjectId === subjectId)
    : allSessions;
  const activeSessionId = useAppStore((state) => state.activeSessionId);
  const hydrated = useAppStore((state) => state.hydrated);

  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [mode, setMode] = useState<"live" | "mock" | "unknown">("unknown");
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    Promise.resolve(useAppStore.persist.rehydrate()).then(() =>
      useAppStore.getState().markHydrated(),
    );
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (subjectId) {
      if (!sessions.length) {
        useAppStore.getState().createNewSession(subjectId);
        return;
      }
      if (!sessions.some((item) => item.id === activeSessionId)) {
        useAppStore.getState().setActiveSession(sessions[0].id);
      }
      return;
    }
    if (!allSessions.length) useAppStore.getState().createNewSession();
  }, [hydrated, subjectId, sessions, allSessions.length, activeSessionId]);

  useEffect(() => {
    fetch("/api/agent")
      .then((res) => res.json())
      .then((data) => setMode(data?.mode === "live" ? "live" : "mock"))
      .catch(() => setMode("mock"));
  }, []);

  const session =
    sessions.find((item) => item.id === activeSessionId) ?? sessions[0];
  const messages = session?.messages ?? EMPTY_MESSAGES;
  const lastAssistantId = [...messages]
    .reverse()
    .find((item) => item.role === "assistant")?.id;
  // 从选老师页进入时固定使用学生选择的老师；旧链接仍支持根据提问自动匹配
  const currentTeacher =
    fixedTeacher ??
    getTeacherProfile(resolveTeacherId(null, messages, subjectId ?? session?.subjectId));
  const headerName = currentTeacher?.name ?? "问问老师";
  const headerAvatar = currentTeacher?.avatar ?? "师";
  const headerGradient = currentTeacher?.gradient ?? DEFAULT_TEACHER_GRADIENT;
  const headerTagline = currentTeacher
    ? `${currentTeacher.label}老师 · ${currentTeacher.tagline}`
    : "有问必答 · 让最合适的老师来帮你";

  useEffect(() => {
    if (!messages.length) return;
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const startNewChat = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setInput("");
    setError("");
    useAppStore
      .getState()
      .createNewSession(subjectId ?? session?.subjectId ?? "basic");
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const send = async (raw?: string) => {
    const content = (raw ?? input).trim();
    if (!content || streaming) return;

    const guard = guardInput(content);
    if (!guard.ok) {
      setError(guard.reason ?? "输入不合法");
      return;
    }
    setError("");

    const current = useAppStore
      .getState()
      .sessions.find((item) => item.id === session?.id);
    if (!current) return;

    const userMessage: ChatMessage = {
      id: uid(),
      role: "user",
      content: guard.text,
      createdAt: nowTs(),
    };
    const assistantId = uid();
    const teacherId =
      fixedTeacher?.id ?? resolveTeacherId(guard.text, current.messages, current.subjectId);
    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: nowTs(),
      teacherId: teacherId ?? undefined,
      steps: [],
      citations: [],
    };

    const history = current.messages.map((message) => ({
      role: message.role,
      content: message.content,
    }));
    const title =
      current.messages.length === 0 ? guard.text.slice(0, 18) : current.title;

    useAppStore.getState().appendMessages(current.id, [userMessage, assistantMessage]);
    useAppStore.getState().patchSession(current.id, { title });
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    const steps: AgentStep[] = [];

    try {
      const result = await runAgent({
        question: guard.text,
        subjectId: current.subjectId,
        teacherId,
        history,
        docs: useAppStore.getState().docs,
        signal: controller.signal,
        onStep: (step) => {
          const index = steps.findIndex((item) => item.id === step.id);
          if (index >= 0) steps[index] = step;
          else steps.push(step);
          useAppStore
            .getState()
            .patchMessage(current.id, assistantId, { steps: [...steps] });
        },
        onCitations: (citations) =>
          useAppStore.getState().patchMessage(current.id, assistantId, { citations }),
        onToken: (text) =>
          useAppStore.getState().patchMessage(current.id, assistantId, { content: text }),
      });

      if (result.flashcards.length) {
        useAppStore.getState().addCards(
          result.flashcards.map((card) => ({
            ...card,
            subjectId: current.subjectId,
            sessionTitle: title,
          })),
        );
      }
    } catch (caught) {
      const caughtError = caught as Error;
      if (caughtError.name === "AbortError") {
        useAppStore.getState().patchMessage(current.id, assistantId, { stopped: true });
      } else {
        useAppStore.getState().patchMessage(current.id, assistantId, {
          content: `**生成失败**：${caughtError.message || "请稍后重试"}`,
        });
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const stop = () => {
    abortRef.current?.abort();
    setStreaming(false);
  };

  const selectSession = (id: string) => {
    useAppStore.getState().setActiveSession(id);
    setSidebarOpen(false);
  };

  const newSessionFromNav = () => {
    startNewChat();
    setSidebarOpen(false);
  };

  return (
    <div className="ai-teacher-bg relative flex h-dvh overflow-hidden">
      <div className="relative z-20 hidden shrink-0 md:block">
        <AppNav
          sessions={sessions}
          activeSessionId={session?.id ?? activeSessionId}
          onSelectSession={selectSession}
          onCreateSession={newSessionFromNav}
          onDeleteSession={(id) => useAppStore.getState().deleteSession(id)}
        />
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-50 h-full">
            <AppNav
              sessions={sessions}
              activeSessionId={session?.id ?? activeSessionId}
              onSelectSession={selectSession}
              onCreateSession={newSessionFromNav}
              onDeleteSession={(id) => useAppStore.getState().deleteSession(id)}
              onClose={() => setSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="relative z-10 flex min-w-0 flex-1 items-center justify-center p-3 sm:p-5 lg:p-6">
        <section className="anim-fade-up relative flex h-full max-h-[900px] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border border-white/90 bg-white/95 shadow-[0_36px_90px_-32px_rgba(76,29,149,0.36)] backdrop-blur-sm">
        <header className="flex shrink-0 items-center gap-3 border-b border-slate-100 bg-white/90 px-4 py-3.5 sm:px-7 sm:py-4">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="打开侧栏"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-violet-300 hover:text-violet-700 md:hidden"
          >
            ☰
          </button>
          <Link
            href="/"
            title="返回首页"
            className="group flex min-w-0 items-center gap-3 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
          >
            <span className="relative shrink-0">
              <span
                key={currentTeacher?.id ?? "generic"}
                className="anim-fade-in grid h-11 w-11 place-items-center rounded-2xl text-lg font-bold text-white shadow-lg shadow-violet-500/25"
                style={{ backgroundImage: headerGradient }}
              >
                {headerAvatar}
              </span>
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
                  mode === "live"
                    ? "bg-emerald-400"
                    : mode === "mock"
                      ? "bg-amber-400"
                      : "bg-slate-300"
                }`}
              />
            </span>
            <span className="text-left">
              <span
                key={`${currentTeacher?.id ?? "generic"}-name`}
                className="anim-fade-in block text-[15px] font-semibold tracking-wide text-slate-900 transition group-hover:text-violet-700"
              >
                {headerName}
              </span>
              <span
                key={`${currentTeacher?.id ?? "generic"}-tagline`}
                className="anim-fade-in mt-0.5 block text-[11px] text-slate-500"
              >
                {headerTagline}
              </span>
            </span>
          </Link>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] sm:flex ${
                mode === "live"
                  ? "border-emerald-400/30 bg-emerald-50 text-emerald-700"
                  : "border-amber-400/30 bg-amber-50 text-amber-700"
              }`}
              title={
                mode === "live"
                  ? "已连接智谱 GLM 真实模型"
                  : "未配置 API Key，当前为本地演示模式"
              }
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {mode === "live" ? "AI 在线" : mode === "mock" ? "演示模式" : "检测中"}
            </span>
            <button
              type="button"
              onClick={startNewChat}
              title="和问问老师开始一段新对话"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500 transition hover:border-violet-300 hover:text-violet-700"
            >
              ＋ 新对话
            </button>
          </div>
        </header>

        <div className="relative flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
          {messages.length === 0 ? (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
              <span
                className="grid h-20 w-20 place-items-center rounded-[26px] text-3xl font-bold text-white shadow-[0_18px_40px_-12px_rgba(124,58,237,0.6)]"
                style={{ backgroundImage: headerGradient }}
              >
                {headerAvatar}
              </span>
              <h2 className="mt-6 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">
                你好，我是
                <span
                  className="bg-clip-text text-transparent"
                  style={{ backgroundImage: headerGradient }}
                >
                  {headerName}
                </span>
              </h2>
              <p className="mt-3 max-w-md text-sm leading-7 text-slate-500">
                {currentTeacher
                  ? currentTeacher.intro
                  : "把不会的问题交给我，我会一步一步讲清楚，直到你真的学会。"}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                {currentTeacher
                  ? currentTeacher.specialties.join(" · ")
                  : "理科找小杜老师，文科找小霖老师，英语找新月老师"}
              </p>
              {mode === "mock" && (
                <p className="mt-5 rounded-full border border-amber-200/70 bg-amber-50 px-4 py-1.5 text-[11px] text-amber-700">
                  当前为本地演示模式，配置 API Key 后将由真实模型为你讲解
                </p>
              )}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {messages.map((message) =>
                message.role === "user" ? (
                  <div key={message.id} className="anim-fade-up flex justify-end">
                    <div className="max-w-[85%] whitespace-pre-wrap rounded-[20px] rounded-br-md bg-gradient-to-br from-violet-600 to-indigo-500 px-4 py-3 text-sm leading-relaxed text-white shadow-lg shadow-violet-900/15">
                      {message.content}
                    </div>
                  </div>
                ) : (
                  <div key={message.id} className="rise flex items-start gap-3">
                    <span
                      className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-bold text-white shadow-md shadow-violet-500/20"
                      style={{
                        backgroundImage:
                          getTeacherProfile(message.teacherId)?.gradient ??
                          DEFAULT_TEACHER_GRADIENT,
                      }}
                    >
                      {getTeacherProfile(message.teacherId)?.avatar ?? "师"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="rounded-[20px] rounded-tl-md border border-slate-100 bg-white px-4 py-3 shadow-[0_14px_34px_-24px_rgba(76,29,149,0.35)] sm:px-5 sm:py-4">
                        {message.content ? (
                          <div className="relative">
                            <Markdown content={message.content} />
                            {streaming && message.id === lastAssistantId && (
                              <span className="anim-caret ml-1 inline-block h-3.5 w-[2px] translate-y-[2px] bg-violet-500" />
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 py-1 text-slate-500">
                            {[0, 1, 2].map((index) => (
                              <span
                                key={index}
                                className="dot h-1.5 w-1.5 rounded-full bg-violet-400"
                                style={{ animationDelay: `${index * 0.15}s` }}
                              />
                            ))}
                            <span className="ml-2 text-xs">问问老师正在思考…</span>
                          </div>
                        )}

                        <CitationList citations={message.citations} />

                        {message.stopped && (
                          <p className="mt-2 text-[11px] text-amber-500">已停止生成</p>
                        )}
                      </div>
                    </div>
                  </div>
                ),
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <footer className="shrink-0 border-t border-slate-100 bg-white/95 px-4 pb-4 pt-3 sm:px-7">
          {error && (
            <p className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-600">
              {error}
            </p>
          )}

          <div className="flex items-end gap-2 rounded-[22px] border border-slate-200 bg-[#f8f7ff] p-2 transition focus-within:border-violet-300 focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(124,92,255,0.08)]">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                const el = event.currentTarget;
                el.style.height = "auto";
                el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  if (event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder="向问问老师提问，Enter 发送 / Shift + Enter 换行"
              className="max-h-40 flex-1 resize-none bg-transparent px-3 py-2 text-sm leading-relaxed text-slate-800 outline-none placeholder:text-slate-400"
            />

            {streaming ? (
              <button
                type="button"
                onClick={stop}
                className="shrink-0 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 transition hover:bg-slate-50"
              >
                停止
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void send()}
                disabled={!input.trim()}
                className="shrink-0 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-500 px-5 py-2 text-sm font-medium text-white shadow-md shadow-violet-500/20 transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                发送
              </button>
            )}
          </div>

          <p className="mt-2 text-center text-[11px] text-slate-400">
            AI 生成内容仅供参考，关键结论请自行核对
          </p>
          </footer>
        </section>
      </div>
    </div>
  );
}
