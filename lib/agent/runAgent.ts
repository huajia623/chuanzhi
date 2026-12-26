import type { AgentStep, Citation, Flashcard, KnowledgeDoc } from "@/lib/types";
import type { TeacherId } from "@/lib/teacher";
import { buildContext, retrieve } from "@/lib/rag/retrieve";
import { TOOL_LABELS, type ToolCall } from "./tools";

export interface RunAgentOptions {
  question: string;
  subjectId: string;
  /** 自动识别出的学科老师；未识别时由服务端回退到通用学科人设 */
  teacherId?: TeacherId | null;
  history: { role: "user" | "assistant"; content: string }[];
  docs: KnowledgeDoc[];
  signal?: AbortSignal;
  onStep: (step: AgentStep) => void;
  onCitations: (citations: Citation[]) => void;
  onToken: (text: string) => void;
}

export interface RunAgentResult {
  citations: Citation[];
  flashcards: Pick<Flashcard, "front" | "back">[];
}

interface ToolOutcome {
  summary: string;
}

function describeArgs(call: ToolCall) {
  const args = call.arguments ?? {};
  if (typeof args.query === "string") return `检索关键词：${args.query}`;
  if (Array.isArray(args.cards)) return `准备生成 ${args.cards.length} 张卡片`;
  if (typeof args.count === "number") return `${args.difficulty ?? "进阶"} · ${args.count} 题`;
  if (typeof args.days === "number") return `覆盖 ${args.days} 天`;
  return "";
}

async function executeTool(
  call: ToolCall,
  docs: KnowledgeDoc[],
  citations: Citation[],
  flashcards: Pick<Flashcard, "front" | "back">[],
): Promise<ToolOutcome> {
  switch (call.name) {
    case "search_knowledge": {
      const query = String(call.arguments?.query ?? "");
      const hits = retrieve(docs, query, 4);
      if (!hits.length) {
        return { summary: "知识库中没有命中相关片段，将基于通用知识回答" };
      }
      citations.push(...hits);
      return {
        summary: `命中 ${hits.length} 个片段：${hits
          .map((hit) => `${hit.docTitle}·第${hit.chunkIndex + 1}段`)
          .join("，")}`,
      };
    }
    case "create_flashcards": {
      const cards = Array.isArray(call.arguments?.cards) ? call.arguments.cards : [];
      const items = cards
        .map((card) => {
          const item = card as { front?: unknown; back?: unknown };
          return {
            front: typeof item.front === "string" ? item.front : "",
            back: typeof item.back === "string" ? item.back : "",
          };
        })
        .filter((card) => card.front);
      flashcards.push(...items);
      return { summary: `已写入 ${items.length} 张记忆卡片到错题本` };
    }
    case "create_quiz": {
      const count = Number(call.arguments?.count ?? 3);
      const difficulty = String(call.arguments?.difficulty ?? "进阶");
      return { summary: `出题要求：${difficulty}难度 ${count} 题` };
    }
    case "plan_review": {
      const days = Number(call.arguments?.days ?? 7);
      return { summary: `复习计划要求：覆盖 ${days} 天` };
    }
    default:
      return { summary: "未知工具，已跳过" };
  }
}

/**
 * 三阶段 Agent 工作流：
 * 规划（Function Calling，非流式） → 工具执行（前端本地，数据不出浏览器） → 流式生成讲解
 */
export async function runAgent(options: RunAgentOptions): Promise<RunAgentResult> {
  const { question, subjectId, teacherId, history, docs, signal, onStep, onCitations, onToken } =
    options;

  const conversation = [...history, { role: "user" as const, content: question }];
  const citations: Citation[] = [];
  const flashcards: Pick<Flashcard, "front" | "back">[] = [];
  const contextParts: string[] = [];

  // 阶段一：规划
  onStep({
    id: "step_plan",
    kind: "plan",
    title: "理解问题并规划步骤",
    status: "running",
  });

  const planResponse = await fetch("/api/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "plan",
      subjectId,
      teacherId,
      messages: conversation,
      hasKnowledge: docs.length > 0,
    }),
    signal,
  });

  const planData = await planResponse.json().catch(() => ({}));

  if (!planResponse.ok) {
    onStep({
      id: "step_plan",
      kind: "plan",
      title: "理解问题并规划步骤",
      status: "error",
      detail: planData?.error ?? "规划失败",
    });
    throw new Error(planData?.error ?? "请求被拦截或服务不可用");
  }

  const toolCalls: ToolCall[] = Array.isArray(planData?.toolCalls) ? planData.toolCalls : [];

  onStep({
    id: "step_plan",
    kind: "plan",
    title: "理解问题并规划步骤",
    status: "done",
    detail: toolCalls.length
      ? `决定调用 ${toolCalls.length} 个工具：${toolCalls
          .map((call) => TOOL_LABELS[call.name] ?? call.name)
          .join("、")}`
      : "无需工具，直接作答",
  });

  // 阶段二：工具执行
  for (const [index, call] of toolCalls.entries()) {
    const stepId = `step_tool_${index}`;
    const label = TOOL_LABELS[call.name] ?? call.name;
    const startedAt = Date.now();

    onStep({
      id: stepId,
      kind: "tool",
      title: label,
      detail: describeArgs(call),
      status: "running",
    });

    try {
      const outcome = await executeTool(call, docs, citations, flashcards);
      contextParts.push(`【${label}】${outcome.summary}`);
      onStep({
        id: stepId,
        kind: "tool",
        title: label,
        detail: outcome.summary,
        status: "done",
        durationMs: Date.now() - startedAt,
      });
    } catch {
      onStep({
        id: stepId,
        kind: "tool",
        title: label,
        detail: "执行失败，已跳过该工具",
        status: "error",
        durationMs: Date.now() - startedAt,
      });
    }
  }

  if (citations.length) onCitations(citations);

  // 阶段三：流式生成
  const answerStartedAt = Date.now();
  onStep({
    id: "step_answer",
    kind: "answer",
    title: "组织讲解并生成答案",
    status: "running",
  });

  const answerResponse = await fetch("/api/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "answer",
      subjectId,
      teacherId,
      messages: conversation,
      context: [
        citations.length ? buildContext(citations) : "",
        ...contextParts,
      ]
        .filter(Boolean)
        .join("\n\n"),
    }),
    signal,
  });

  if (!answerResponse.ok || !answerResponse.body) {
    const detail = await answerResponse.text().catch(() => "");
    onStep({
      id: "step_answer",
      kind: "answer",
      title: "组织讲解并生成答案",
      status: "error",
      detail: detail.slice(0, 120),
    });
    throw new Error(detail || "生成失败");
  }

  const reader = answerResponse.body.getReader();
  const decoder = new TextDecoder();
  let acc = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    acc += decoder.decode(value, { stream: true });
    onToken(acc);
  }

  onStep({
    id: "step_answer",
    kind: "answer",
    title: "组织讲解并生成答案",
    status: "done",
    durationMs: Date.now() - answerStartedAt,
  });

  return { citations, flashcards };
}
