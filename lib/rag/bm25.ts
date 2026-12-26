/**
 * 中文友好的轻量检索：中文按「单字 + 二元组」切分，英文/数字按单词切分。
 * 选型说明：DeepSeek 未提供 embedding 接口，为保证零额外依赖、零额外费用
 * 且检索过程完全发生在浏览器端（资料不出本机），这里用 BM25 作为默认检索器，
 * 并保留 EmbeddingProvider 接口，接入向量检索时可直接替换。
 */
export function tokenize(text: string): string[] {
  const lower = text.toLowerCase();
  const tokens: string[] = [];

  const latin = lower.match(/[a-z0-9]+/g) ?? [];
  tokens.push(...latin);

  const cjkRuns = lower.match(/[\u4e00-\u9fa5]+/g) ?? [];
  for (const run of cjkRuns) {
    for (let i = 0; i < run.length; i += 1) {
      tokens.push(run[i]);
      if (i < run.length - 1) tokens.push(run.slice(i, i + 2));
    }
  }

  return tokens;
}

interface IndexedDoc {
  tf: Map<string, number>;
  length: number;
}

export interface SearchHit {
  index: number;
  score: number;
}

export class BM25Index {
  private readonly docs: IndexedDoc[] = [];
  private readonly documentFrequency = new Map<string, number>();
  private averageLength = 0;

  private readonly k1 = 1.5;
  private readonly b = 0.75;

  constructor(corpus: string[]) {
    let totalLength = 0;

    for (const text of corpus) {
      const tokens = tokenize(text);
      const tf = new Map<string, number>();

      for (const token of tokens) {
        tf.set(token, (tf.get(token) ?? 0) + 1);
      }

      for (const term of tf.keys()) {
        this.documentFrequency.set(term, (this.documentFrequency.get(term) ?? 0) + 1);
      }

      this.docs.push({ tf, length: tokens.length });
      totalLength += tokens.length;
    }

    this.averageLength = this.docs.length ? totalLength / this.docs.length : 0;
  }

  get size() {
    return this.docs.length;
  }

  search(query: string, topK = 5): SearchHit[] {
    const terms = Array.from(new Set(tokenize(query)));
    const total = this.docs.length;
    if (!total || !terms.length) return [];

    const hits: SearchHit[] = [];

    this.docs.forEach((doc, index) => {
      let score = 0;

      for (const term of terms) {
        const frequency = doc.tf.get(term);
        if (!frequency) continue;

        const df = this.documentFrequency.get(term) ?? 0;
        const idf = Math.log(1 + (total - df + 0.5) / (df + 0.5));
        const normalizer =
          frequency +
          this.k1 * (1 - this.b + this.b * (doc.length / (this.averageLength || 1)));

        score += (idf * frequency * (this.k1 + 1)) / normalizer;
      }

      if (score > 0) hits.push({ index, score });
    });

    return hits.sort((a, b) => b.score - a.score).slice(0, topK);
  }
}
