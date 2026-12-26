import type { TeacherId } from "@/lib/teacher";

export type Role = "user" | "assistant";

/** Agent 执行轨迹中的一步，用于前端"看得见的思考过程"可视化 */
export interface AgentStep {
  id: string;
  kind: "plan" | "tool" | "result" | "answer";
  title: string;
  detail?: string;
  status: "running" | "done" | "error";
  durationMs?: number;
}

/** RAG 检索命中的引用片段 */
export interface Citation {
  docId: string;
  docTitle: string;
  chunkIndex: number;
  score: number;
  snippet: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  /** 这条回答来自哪位学科老师（用于头像与配色） */
  teacherId?: TeacherId;
  steps?: AgentStep[];
  citations?: Citation[];
  stopped?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  subjectId: string;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface DocChunk {
  id: string;
  index: number;
  text: string;
}

export interface KnowledgeDoc {
  id: string;
  title: string;
  source: string;
  createdAt: number;
  charCount: number;
  chunks: DocChunk[];
}

/** 错题本记忆卡片，字段与 SM-2 算法对齐 */
export interface Flashcard {
  id: string;
  front: string;
  back: string;
  subjectId: string;
  createdAt: number;
  due: number;
  interval: number;
  ease: number;
  reps: number;
  lapses: number;
  lastReviewed?: number;
  /** 来源：哪一轮对话生成的 */
  sessionTitle?: string;
}

/** 智能出题中做错、收集到错题本的题目 */
export interface WrongQuestion {
  id: string;
  /** 题干 */
  stem: string;
  options?: string[];
  /** 正确答案原文（选择题通常为 A/B/C/D） */
  answer: string;
  explanation: string;
  type: string;
  knowledge?: string;
  gradeId: string;
  gradeLabel: string;
  stage: string;
  subject: string;
  difficulty: string;
  /** 第一次做错时选的答案；手动加入时为“手动加入” */
  wrongAnswer: string;
  /** 做错次数（含重做再次答错） */
  wrongCount: number;
  mastered: boolean;
  createdAt: number;
  lastRedoAt?: number;
  lastRedoCorrect?: boolean;
}

/** 学生在智能出题中收藏的题目 */
export interface FavoriteQuestion {
  id: string;
  stem: string;
  options?: string[];
  answer: string;
  explanation: string;
  type: string;
  knowledge?: string;
  gradeId: string;
  gradeLabel: string;
  stage: string;
  subject: string;
  difficulty: string;
  createdAt: number;
}
