import { NextRequest } from "next/server";
import { AI_API_KEY as API_KEY, AI_BASE_URL as BASE_URL, PRACTICE_MODEL as MODEL } from "@/lib/ai/config";
import { logAiCall } from "@/lib/ai/log";
import {
  DIFFICULTIES,
  DEFAULT_GRADE_ID,
  QUESTION_TYPES,
  buildPracticeMessages,
  getGrade,
  getSubjectsForGrade,
  mockQuestions,
  normalizeElectives,
  parseQuestions,
  type PracticeParams,
} from "@/lib/practice";

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8" };
/**
 * 智谱 GLM-5.3-FlashX 是思考型模型，max_tokens 同时包含内部思考与最终 JSON。
 * 原先 8192 在「挑战」难度、3 题时会被思考过程耗尽，导致 content 被截断无法解析。
 * 提高上限防止截断；模型只生成实际需要的 token，并不会因为上限提高而多收费。
 */
const PRACTICE_MAX_TOKENS = 32768;

export async function POST(req: NextRequest) {
  let body: Partial<PracticeParams> | null = null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "请求格式错误" }, { status: 400, headers: JSON_HEADERS });
  }

  const gradeId = typeof body?.gradeId === "string" ? body.gradeId : DEFAULT_GRADE_ID;
  const grade = getGrade(gradeId);
  const electives = normalizeElectives(body?.electives);
  const allowedSubjects = getSubjectsForGrade(grade.id, electives);
  const rawSubject = typeof body?.subject === "string" ? body.subject.trim() : "";
  const subject = allowedSubjects.includes(rawSubject) ? rawSubject : allowedSubjects[0];
  const difficulty = DIFFICULTIES.includes(body?.difficulty ?? "") ? body!.difficulty! : "基础";
  const type = QUESTION_TYPES.includes(body?.type ?? "") ? body!.type! : "选择题";
  const count = Math.min(Math.max(Number(body?.count ?? 3) || 3, 1), 10);

  const params: PracticeParams = {
    gradeId: grade.id,
    subject,
    difficulty,
    type,
    count,
    electives,
  };

  if (!API_KEY) {
    return Response.json(
      { questions: mockQuestions(params), mode: "mock", grade: grade.label },
      { headers: JSON_HEADERS },
    );
  }

  const messages = buildPracticeMessages(params);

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
        temperature: 0.75,
        max_tokens: PRACTICE_MAX_TOKENS,
        messages: [
          { role: "system", content: messages.system },
          { role: "user", content: messages.user },
        ],
      }),
      signal: req.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return Response.json(
        { error: `模型服务返回错误（${response.status}）：${detail.slice(0, 200)}` },
        { status: 502, headers: JSON_HEADERS },
      );
    }

    const data = await response.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    const finishReason: string = data?.choices?.[0]?.finish_reason ?? "unknown";
    const questions = parseQuestions(content);

    logAiCall(
      "出题",
      MODEL,
      startedAt,
      data?.usage,
      `题量=${questions.length} 完成原因=${finishReason} 输出字符=${content.length} 要求=${grade.stage}${grade.label} ${subject} ${difficulty} ${type}×${count}`,
    );

    if (!questions.length) {
      const truncated = finishReason === "length";
      return Response.json(
        {
          questions: mockQuestions(params),
          mode: "fallback",
          warning: truncated
            ? "模型这次思考过长，没能在长度上限内输出完整题目；已先用本地示例题兜底。请把题量减少到 1–2 题或把难度调低后重试。"
            : "模型输出解析失败，已用本地示例题库兜底，请稍后重试。",
        },
        { headers: JSON_HEADERS },
      );
    }

    return Response.json(
      { questions, mode: "live", grade: grade.label },
      { headers: JSON_HEADERS },
    );
  } catch {
    return Response.json(
      { error: "无法连接模型服务，请检查网络或接口地址配置。" },
      { status: 502, headers: JSON_HEADERS },
    );
  }
}
