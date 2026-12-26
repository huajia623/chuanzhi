export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

/** 供 DeepSeek Function Calling 使用的工具定义（OpenAI 兼容格式） */
export const AGENT_TOOLS = [
  {
    type: "function" as const,
    function: {
      name: "search_knowledge",
      description:
        "在用户上传的课程资料知识库中检索相关片段。当问题涉及具体教材、课件、笔记内容，或需要给出有出处的回答时，必须先调用。",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "检索用的中文关键词，尽量具体，例如「洛必达法则 使用条件」",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "create_flashcards",
      description:
        "当学生需要记忆核心结论、公式、易错点时，生成 1-3 张记忆卡片写入错题本，用于后续间隔重复复习。",
      parameters: {
        type: "object",
        properties: {
          cards: {
            type: "array",
            description: "记忆卡片列表",
            items: {
              type: "object",
              properties: {
                front: { type: "string", description: "正面：一个问题或提示" },
                back: { type: "string", description: "背面：答案或结论" },
              },
              required: ["front", "back"],
            },
          },
        },
        required: ["cards"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "create_quiz",
      description: "为学生生成练习题以检验掌握程度，适合讲解结束后使用。",
      parameters: {
        type: "object",
        properties: {
          count: { type: "number", description: "题目数量，2-5 题" },
          difficulty: {
            type: "string",
            enum: ["基础", "进阶", "挑战"],
            description: "难度",
          },
          topic: { type: "string", description: "考查的知识点" },
        },
        required: ["count"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "plan_review",
      description: "为学生安排接下来的复习节奏（间隔重复），适合制定计划时使用。",
      parameters: {
        type: "object",
        properties: {
          days: { type: "number", description: "计划覆盖的天数，1-30" },
        },
        required: ["days"],
      },
    },
  },
];

export interface QuizSpec {
  count: number;
  difficulty: string;
  topic?: string;
}

export interface ReviewSpec {
  days: number;
}

export const TOOL_LABELS: Record<string, string> = {
  search_knowledge: "检索课程资料",
  create_flashcards: "生成记忆卡片",
  create_quiz: "生成练习题",
  plan_review: "安排复习节奏",
};
