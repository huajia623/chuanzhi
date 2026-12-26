/**
 * AI 服务配置（OpenAI 兼容的 /chat/completions 接口）。
 *
 * 默认接入智谱 GLM 开放平台；若项目里完全没写 AI_* 变量，
 * 则兼容旧版的 DEEPSEEK_* 配置，方便之前部署过的版本直接迁移。
 */
const hasAiConfig = Boolean(
  process.env.AI_API_KEY?.trim() ||
    process.env.AI_BASE_URL?.trim() ||
    process.env.AI_MODEL?.trim(),
);

export const AI_API_KEY = (
  (hasAiConfig ? process.env.AI_API_KEY : process.env.DEEPSEEK_API_KEY) ?? ""
).trim();

export const AI_BASE_URL = (
  (hasAiConfig ? process.env.AI_BASE_URL : process.env.DEEPSEEK_BASE_URL)?.trim() ||
  "https://open.bigmodel.cn/api/paas/v4"
).replace(/\/+$/, "");

export const AI_MODEL = (
  (hasAiConfig ? process.env.AI_MODEL : process.env.DEEPSEEK_MODEL)?.trim() ||
  "glm-5.3-flash"
);

/**
 * 智能出题单独使用的模型：FlashX 生成速度更快，不影响「问问老师」的 AI_MODEL。
 * 仅在智谱 GLM 下默认启用；其他兼容服务继续沿用 AI_MODEL，也可用 PRACTICE_MODEL 覆盖。
 */
export const PRACTICE_MODEL = (
  process.env.PRACTICE_MODEL?.trim() ||
  (/bigmodel\.cn/i.test(AI_BASE_URL) ? "glm-5.3-flashx" : AI_MODEL)
);

export const AI_PROVIDER = /bigmodel\.cn/i.test(AI_BASE_URL)
  ? "智谱 GLM"
  : /deepseek\.com/i.test(AI_BASE_URL)
    ? "DeepSeek"
    : "AI";
