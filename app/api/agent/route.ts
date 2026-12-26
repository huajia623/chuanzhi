import { NextRequest } from "next/server";
import { logAiCall } from "@/lib/ai/log";
import {
  AI_API_KEY as API_KEY,
  AI_BASE_URL as BASE_URL,
  AI_MODEL as MODEL,
  AI_PROVIDER,
} from "@/lib/ai/config";
import { getSubject } from "@/lib/subjects";
import { getTeacherProfile } from "@/lib/teacher";
import { AGENT_TOOLS, type ToolCall } from "@/lib/agent/tools";
import { SAFETY_SYSTEM_RULE, guardInput } from "@/lib/safety/guard";

const TEXT_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8" };

interface ChatPayloadMessage {
  role: "user" | "assistant";
  content: string;
}

interface AgentPayload {
  action: "plan" | "answer";
  subjectId?: string;
  teacherId?: string;
  messages?: ChatPayloadMessage[];
  hasKnowledge?: boolean;
  context?: string;
}

const PLANNER_PROMPT = `你是学习 Agent 的「规划器」。你的任务不是回答问题，而是判断在正式回答前需要先调用哪些工具，最多 2 个。

判定规则：
1. 问题涉及具体教材、课件、笔记内容，或学生明确提到"资料里"、"课本上"，调用 search_knowledge。
2. 学生要求记住、整理公式或易错点，调用 create_flashcards。
3. 学生要求出题、检测、自测，调用 create_quiz。
4. 学生询问复习安排、时间规划，调用 plan_review。
5. 纯概念解释、闲聊、写作润色类问题不需要任何工具，直接返回空调用。

宁可少调用，也不要做无意义的工具调用。`;

export async function GET() {
  return Response.json(
    { mode: API_KEY ? "live" : "mock", model: MODEL, provider: AI_PROVIDER },
    { headers: JSON_HEADERS },
  );
}

export async function POST(req: NextRequest) {
  let payload: AgentPayload | null = null;
  try {
    payload = await req.json();
  } catch {
    return Response.json({ error: "请求格式错误" }, { status: 400, headers: JSON_HEADERS });
  }

  const messages = Array.isArray(payload?.messages) ? payload.messages : [];
  const subject = getSubject(payload?.subjectId ?? "basic");
  const teacher = getTeacherProfile(payload?.teacherId);
  const lastUser = [...messages].reverse().find((message) => message.role === "user");

  if (!lastUser?.content?.trim()) {
    return Response.json({ error: "缺少提问内容" }, { status: 400, headers: JSON_HEADERS });
  }

  const guard = guardInput(lastUser.content);
  if (!guard.ok) {
    return Response.json(
      { error: guard.reason, flags: guard.flags },
      { status: 400, headers: JSON_HEADERS },
    );
  }

  if (payload?.action === "plan") {
    return runPlanner(guard.text, Boolean(payload?.hasKnowledge), req.signal);
  }

  return runAnswer({
    question: guard.text,
    subject: teacher ? { name: teacher.label, system: teacher.system } : subject,
    teacherName: teacher?.name,
    messages,
    context: payload?.context ?? "",
    signal: req.signal,
  });
}

async function runPlanner(question: string, hasKnowledge: boolean, signal: AbortSignal) {
  if (!API_KEY) {
    return Response.json(
      { toolCalls: mockPlan(question, hasKnowledge), mode: "mock" },
      { headers: JSON_HEADERS },
    );
  }

  const constraint = hasKnowledge
    ? "当前学生已上传课程资料，可以调用 search_knowledge。"
    : "当前学生没有上传课程资料，禁止调用 search_knowledge。";

  const startedAt = Date.now();

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        temperature: 0.1,
        tools: AGENT_TOOLS,
        tool_choice: "auto",
        messages: [
          { role: "system", content: `${PLANNER_PROMPT}\n\n${constraint}\n\n${SAFETY_SYSTEM_RULE}` },
          { role: "user", content: question },
        ],
      }),
      signal,
    });

    if (!response.ok) {
      return Response.json({ toolCalls: [] }, { headers: JSON_HEADERS });
    }

    const data = await response.json();
    const rawCalls = data?.choices?.[0]?.message?.tool_calls ?? [];

    const toolCalls: ToolCall[] = rawCalls
      .map((call: { id?: string; function?: { name?: string; arguments?: string } }) => ({
        id: call.id ?? `call_${Math.random().toString(36).slice(2, 8)}`,
        name: call.function?.name ?? "",
        arguments: safeParse(call.function?.arguments),
      }))
      .filter((call: ToolCall) => Boolean(call.name))
      .slice(0, 2);

    logAiCall("规划", MODEL, startedAt, data?.usage, `工具数=${toolCalls.length}`);

    return Response.json({ toolCalls }, { headers: JSON_HEADERS });
  } catch {
    return Response.json({ toolCalls: [] }, { headers: JSON_HEADERS });
  }
}

interface AnswerOptions {
  question: string;
  subject: { name: string; system: string };
  teacherName?: string;
  messages: ChatPayloadMessage[];
  context: string;
  signal: AbortSignal;
}

async function runAnswer({ question, subject, teacherName, messages, context, signal }: AnswerOptions) {
  const systemPrompt = buildAnswerSystem(subject.system, context);

  if (!API_KEY) {
    return mockAnswerStream(question, teacherName ?? subject.name, context);
  }

  let upstream: Response;
  const startedAt = Date.now();
  try {
    upstream = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        stream: true,
        temperature: 0.7,
        max_tokens: 8192,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages.slice(-12),
        ],
      }),
      signal,
    });
  } catch {
    return new Response("无法连接模型服务，请检查网络或 AI_BASE_URL 配置。", {
      status: 502,
      headers: TEXT_HEADERS,
    });
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    return new Response(`模型服务返回错误（${upstream.status}）：${detail.slice(0, 300)}`, {
      status: 502,
      headers: TEXT_HEADERS,
    });
  }

  const encoder = new TextEncoder();
  const bodyStream = upstream.body;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = bodyStream.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let usage: unknown;
      let chars = 0;
      let logged = false;

      const logOnce = () => {
        if (logged) return;
        logged = true;
        logAiCall("讲解", MODEL, startedAt, usage, `输出字数=${chars}`);
      };

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;

            const data = trimmed.slice(5).trim();
            if (data === "[DONE]") {
              logOnce();
              controller.close();
              return;
            }

            try {
              const chunk = JSON.parse(data);
              if (chunk?.usage) usage = chunk.usage;
              const delta: string | undefined = chunk?.choices?.[0]?.delta?.content;
              if (delta) {
                chars += delta.length;
                controller.enqueue(encoder.encode(delta));
              }
            } catch {
              // 心跳或注释行
            }
          }
        }
        logOnce();
        controller.close();
      } catch (error) {
        logOnce();
        controller.error(error);
      }
    },
    cancel() {
      bodyStream.cancel().catch(() => {});
    },
  });

  return new Response(stream, { headers: TEXT_HEADERS });
}

function buildAnswerSystem(subjectSystem: string, context: string) {
  const contextBlock = context
    ? `以下是本次从学生课程资料中检索到的片段，请优先依据它们回答，并在引用处标注角标如 [1][2]：\n\n${context}`
    : "本次没有检索到课程资料，请基于通用学科知识回答，并在开头提醒学生这是通用知识、建议对照教材核对。";

  return `${subjectSystem}

${SAFETY_SYSTEM_RULE}

${contextBlock}

输出结构要求：
1. 先用一句话给出结论或方向。
2. 再分步骤讲解，每一步说明"为什么"。
3. 单独列出「易错点」。
4. 最后给出「一句话总结」，并用一个开放式问题引导学生继续。
使用简洁的 Markdown，不要堆砌无关内容。`;
}

function safeParse(raw?: string): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function mockPlan(question: string, hasKnowledge: boolean): ToolCall[] {
  const calls: ToolCall[] = [];
  const push = (name: string, args: Record<string, unknown>) => {
    calls.push({
      id: `mock_${Math.random().toString(36).slice(2, 8)}`,
      name,
      arguments: args,
    });
  };

  if (hasKnowledge && /(教材|课件|笔记|资料|课本|定义|定理|公式)/.test(question)) {
    push("search_knowledge", { query: question.slice(0, 30) });
  }
  if (/(记住|整理|总结|易错|公式)/.test(question)) {
    push("create_flashcards", {
      cards: [
        { front: `${question.slice(0, 24)} 的核心结论是什么？`, back: "见上方讲解中的「一句话总结」。" },
      ],
    });
  }
  if (/(出题|练习|自测|考我|检测)/.test(question)) {
    push("create_quiz", { count: 3, difficulty: "进阶", topic: question.slice(0, 20) });
  }
  if (/(复习|计划|安排|规划)/.test(question)) {
    push("plan_review", { days: 7 });
  }

  return calls.slice(0, 2);
}

function mockAnswerStream(question: string, subjectName: string, context: string) {
  const text = buildMockAnswer(question, subjectName, context);
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const step = 3;
      for (let i = 0; i < text.length; i += step) {
        controller.enqueue(encoder.encode(text.slice(i, i + step)));
        await new Promise((resolve) => setTimeout(resolve, 12));
      }
      controller.close();
    },
  });

  return new Response(stream, { headers: TEXT_HEADERS });
}

function buildMockAnswer(question: string, subjectName: string, context: string) {
  const q = question.length > 40 ? `${question.slice(0, 40)}…` : question;
  const contextBlock = context
    ? `\n### 资料引用\n\n${context
        .split("\n\n")
        .slice(0, 2)
        .map((line) => `> ${line.replace(/\n/g, " ")}`)
        .join("\n>\n")}\n`
    : "";

  return `> 当前为本地演示模式：未检测到 \`AI_API_KEY\`，以下内容由内置模板生成；配置 Key 后即为真实模型的输出。

### 结论

你问的是「${q}」，属于 **${subjectName}** 场景。这类问题通常不是"不会做"，而是卡在两个环节：概念没有翻译成模型、步骤顺序乱了。

### 分步讲解

1. **翻译条件**：把题干里的每个条件标注成"已知量 / 约束 / 目标"，漏读隐含条件是第一大失分点。
2. **选择工具**：先判断考察的是哪一类知识点，再挑方法；不要因为看到熟悉的词就直接套公式。
3. **分步执行**：一步只做一件事，每步回头检查量纲与符号，避免多步心算。
4. **回代验证**：用特殊值或极端情况验证结果是否合理。

### 易错点

| 易错点 | 表现 | 修正方式 |
| --- | --- | --- |
| 跳步 | 中间过程全在脑子里 | 每步写一行，标清依据 |
| 条件漏读 | 用错公式的适用前提 | 先圈出所有条件再动笔 |
| 不验证 | 算完直接交卷 | 强制回代一次 |

${contextBlock}
### 一句话总结

先把条件翻译成模型，再按"一步一件事"的顺序推进，最后一定回代验证。

要不要我按这个框架，把你手里这道题完整走一遍？`;
}
