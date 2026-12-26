/** 服务端调用日志：只记录模型名与 token 用量，不涉及密钥内容 */
export function logAiCall(
  scene: string,
  model: string,
  startedAt: number,
  usage?: unknown,
  extra?: string,
) {
  const cost =
    usage && typeof usage === "object" ? (usage as Record<string, number>) : null;

  const tokenInfo = cost
    ? `tokens(提示=${cost.prompt_tokens ?? "?"} 生成=${cost.completion_tokens ?? "?"} 合计=${cost.total_tokens ?? "?"})`
    : "tokens=未返回";

  const suffix = extra ? ` ${extra}` : "";
  console.log(
    `[AI] 场景=${scene} 模型=${model} ${tokenInfo} 耗时=${Date.now() - startedAt}ms${suffix}`,
  );
}
