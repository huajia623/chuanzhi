import type { Citation, KnowledgeDoc } from "@/lib/types";
import { BM25Index } from "./bm25";

interface FlatChunk {
  docId: string;
  docTitle: string;
  chunkIndex: number;
  text: string;
}

function flatten(docs: KnowledgeDoc[]): FlatChunk[] {
  return docs.flatMap((doc) =>
    doc.chunks.map((chunk) => ({
      docId: doc.id,
      docTitle: doc.title,
      chunkIndex: chunk.index,
      text: chunk.text,
    })),
  );
}

/**
 * 检索入口：BM25 打分 + 标题命中加权 + 相邻片段去重，
 * 让引用更集中、更可解释。
 */
export function retrieve(
  docs: KnowledgeDoc[],
  query: string,
  topK = 4,
): Citation[] {
  const flat = flatten(docs);
  if (!flat.length || !query.trim()) return [];

  const index = new BM25Index(flat.map((item) => item.text));
  const hits = index.search(query, Math.min(topK * 3, flat.length));
  if (!hits.length) return [];

  const titleHits = new Set(
    docs
      .filter((doc) => query.includes(doc.title) || doc.title.includes(query.slice(0, 4)))
      .map((doc) => doc.id),
  );

  const used = new Set<string>();
  const results: Citation[] = [];

  for (const hit of hits) {
    const item = flat[hit.index];
    const key = `${item.docId}::${item.chunkIndex}`;
    if (used.has(key)) continue;
    used.add(key);

    results.push({
      docId: item.docId,
      docTitle: item.docTitle,
      chunkIndex: item.chunkIndex,
      score: Number((hit.score + (titleHits.has(item.docId) ? 0.15 : 0)).toFixed(3)),
      snippet: item.text.slice(0, 220),
    });

    if (results.length >= topK) break;
  }

  return results;
}

/** 把检索结果拼成注入给模型的上下文（带编号，便于模型写引用角标） */
export function buildContext(citations: Citation[]): string {
  if (!citations.length) return "";
  return citations
    .map(
      (citation, i) =>
        `[${i + 1}] 《${citation.docTitle}》第 ${citation.chunkIndex + 1} 段：\n${citation.snippet}`,
    )
    .join("\n\n");
}
