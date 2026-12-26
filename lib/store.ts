"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  ChatMessage,
  ChatSession,
  FavoriteQuestion,
  Flashcard,
  KnowledgeDoc,
  WrongQuestion,
} from "@/lib/types";
import { schedule, type RecallQuality } from "@/lib/srs/sm2";

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function createSession(subjectId = "basic"): ChatSession {
  return {
    id: uid(),
    title: "新的对话",
    subjectId,
    messages: [],
    updatedAt: Date.now(),
  };
}

interface AppState {
  sessions: ChatSession[];
  activeSessionId: string;
  docs: KnowledgeDoc[];
  cards: Flashcard[];
  wrongQuestions: WrongQuestion[];
  favoriteQuestions: FavoriteQuestion[];
  hydrated: boolean;

  createNewSession: (subjectId?: string) => string;
  deleteSession: (id: string) => void;
  setActiveSession: (id: string) => void;
  setSessionSubject: (sessionId: string, subjectId: string) => void;
  appendMessages: (sessionId: string, messages: ChatMessage[]) => void;
  patchMessage: (sessionId: string, messageId: string, patch: Partial<ChatMessage>) => void;
  patchSession: (sessionId: string, patch: Partial<ChatSession>) => void;

  addDoc: (doc: KnowledgeDoc) => void;
  removeDoc: (id: string) => void;

  addCards: (cards: Omit<Flashcard, "id" | "createdAt" | "due" | "interval" | "ease" | "reps" | "lapses">[]) => void;
  reviewCard: (id: string, quality: RecallQuality) => void;
  removeCard: (id: string) => void;

  addWrongQuestion: (
    item: Omit<
      WrongQuestion,
      "id" | "createdAt" | "wrongCount" | "mastered" | "lastRedoAt" | "lastRedoCorrect"
    >,
  ) => void;
  redoWrongQuestion: (id: string, picked: string, correct: boolean) => void;
  setWrongMastered: (id: string, mastered: boolean) => void;
  removeWrongQuestion: (id: string) => void;
  toggleFavoriteQuestion: (
    item: Omit<FavoriteQuestion, "id" | "createdAt">,
  ) => void;
  removeFavoriteQuestion: (id: string) => void;

  markHydrated: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionId: "",
      docs: [],
      cards: [],
      wrongQuestions: [],
      favoriteQuestions: [],
      hydrated: false,

      createNewSession: (subjectId = "basic") => {
        const session = createSession(subjectId);
        set((state) => ({
          sessions: [session, ...state.sessions],
          activeSessionId: session.id,
        }));
        return session.id;
      },

      deleteSession: (id) =>
        set((state) => {
          const sessions = state.sessions.filter((session) => session.id !== id);
          if (!sessions.length) {
            const fresh = createSession();
            return { sessions: [fresh], activeSessionId: fresh.id };
          }
          return {
            sessions,
            activeSessionId:
              state.activeSessionId === id ? sessions[0].id : state.activeSessionId,
          };
        }),

      setActiveSession: (id) => set({ activeSessionId: id }),

      setSessionSubject: (sessionId, subjectId) =>
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === sessionId ? { ...session, subjectId } : session,
          ),
        })),

      appendMessages: (sessionId, messages) =>
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  messages: [...session.messages, ...messages],
                  updatedAt: Date.now(),
                }
              : session,
          ),
        })),

      patchMessage: (sessionId, messageId, patch) =>
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id !== sessionId
              ? session
              : {
                  ...session,
                  updatedAt: Date.now(),
                  messages: session.messages.map((message) =>
                    message.id === messageId ? { ...message, ...patch } : message,
                  ),
                },
          ),
        })),

      patchSession: (sessionId, patch) =>
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === sessionId ? { ...session, ...patch } : session,
          ),
        })),

      addDoc: (doc) => set((state) => ({ docs: [doc, ...state.docs] })),

      removeDoc: (id) =>
        set((state) => ({ docs: state.docs.filter((doc) => doc.id !== id) })),

      addCards: (items) => {
        const existing = new Set(get().cards.map((card) => card.front.trim()));
        const now = Date.now();
        const fresh = items
          .filter((item) => item.front?.trim() && !existing.has(item.front.trim()))
          .map<Flashcard>((item) => ({
            id: uid(),
            front: item.front.trim(),
            back: item.back?.trim() ?? "",
            subjectId: item.subjectId,
            sessionTitle: item.sessionTitle,
            createdAt: now,
            due: now,
            interval: 0,
            ease: 2.5,
            reps: 0,
            lapses: 0,
          }));
        if (!fresh.length) return;
        set((state) => ({ cards: [...fresh, ...state.cards] }));
      },

      reviewCard: (id, quality) =>
        set((state) => ({
          cards: state.cards.map((card) =>
            card.id === id ? schedule(card, quality) : card,
          ),
        })),

      removeCard: (id) =>
        set((state) => ({ cards: state.cards.filter((card) => card.id !== id) })),

      addWrongQuestion: (item) => {
        const now = Date.now();
        const stem = item.stem.trim();
        if (!stem) return;
        const existing = get().wrongQuestions.find(
          (question) =>
            question.stem.trim() === stem &&
            question.gradeId === item.gradeId &&
            question.subject === item.subject,
        );
        if (existing) {
          set((state) => ({
            wrongQuestions: state.wrongQuestions.map((question) =>
              question.id === existing.id
                ? {
                    ...question,
                    ...item,
                    wrongCount: question.wrongCount + 1,
                    mastered: false,
                    createdAt: now,
                    lastRedoAt: undefined,
                    lastRedoCorrect: undefined,
                  }
                : question,
            ),
          }));
          return;
        }
        const fresh: WrongQuestion = {
          ...item,
          id: `wrong_${uid()}`,
          createdAt: now,
          wrongCount: 1,
          mastered: false,
        };
        set((state) => ({ wrongQuestions: [fresh, ...state.wrongQuestions] }));
      },

      redoWrongQuestion: (id, picked, correct) =>
        set((state) => ({
          wrongQuestions: state.wrongQuestions.map((question) => {
            if (question.id !== id) return question;
            if (correct) {
              return {
                ...question,
                mastered: true,
                lastRedoAt: Date.now(),
                lastRedoCorrect: true,
              };
            }
            return {
              ...question,
              mastered: false,
              wrongCount: question.wrongCount + 1,
              wrongAnswer: picked,
              lastRedoAt: Date.now(),
              lastRedoCorrect: false,
            };
          }),
        })),

      setWrongMastered: (id, mastered) =>
        set((state) => ({
          wrongQuestions: state.wrongQuestions.map((question) =>
            question.id === id
              ? {
                  ...question,
                  mastered,
                  lastRedoAt: Date.now(),
                  lastRedoCorrect: mastered,
                }
              : question,
          ),
        })),

      removeWrongQuestion: (id) =>
        set((state) => ({
          wrongQuestions: state.wrongQuestions.filter((question) => question.id !== id),
        })),

      toggleFavoriteQuestion: (item) => {
        const stem = item.stem.trim();
        if (!stem) return;
        const existing = get().favoriteQuestions.find(
          (question) =>
            question.stem.trim() === stem &&
            question.gradeId === item.gradeId &&
            question.subject === item.subject,
        );
        if (existing) {
          set((state) => ({
            favoriteQuestions: state.favoriteQuestions.filter(
              (question) => question.id !== existing.id,
            ),
          }));
          return;
        }
        const fresh: FavoriteQuestion = {
          ...item,
          stem,
          id: `fav_${uid()}`,
          createdAt: Date.now(),
        };
        set((state) => ({ favoriteQuestions: [fresh, ...state.favoriteQuestions] }));
      },

      removeFavoriteQuestion: (id) =>
        set((state) => ({
          favoriteQuestions: state.favoriteQuestions.filter((question) => question.id !== id),
        })),

      markHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "zhixueban.state.v2",
      partialize: (state) => ({
        sessions: state.sessions,
        activeSessionId: state.activeSessionId,
        docs: state.docs,
        cards: state.cards,
        wrongQuestions: state.wrongQuestions,
        favoriteQuestions: state.favoriteQuestions,
      }),
      skipHydration: true,
      version: 5,
      // 保留旧会话/记忆卡片/错题本；新增收藏题目数据
      migrate: (persisted) => {
        const state = persisted as {
          sessions?: ChatSession[];
          cards?: Flashcard[];
          wrongQuestions?: WrongQuestion[];
          favoriteQuestions?: FavoriteQuestion[];
        };
        const map: Record<string, string> = {
          math: "basic",
          english: "basic",
          plan: "basic",
          exam: "basic",
          code: "major",
        };
        return {
          ...state,
          sessions: (state.sessions ?? []).map((session) => ({
            ...session,
            subjectId: map[session.subjectId] ?? session.subjectId,
          })),
          cards: (state.cards ?? []).map((card) => ({
            ...card,
            subjectId: map[card.subjectId] ?? card.subjectId,
          })),
          wrongQuestions: state.wrongQuestions ?? [],
          favoriteQuestions: state.favoriteQuestions ?? [],
        };
      },
    },
  ),
);
