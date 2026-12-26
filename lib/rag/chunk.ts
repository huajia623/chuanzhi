export interface ChunkOptions {
  size?: number;
  overlap?: number;
}

/**
 * 把长文本切成适合检索的片段：先按空行分段，再按长度聚合，
 * 相邻片段之间保留 overlap 字符，避免答案被切断。
 */
export function chunkText(input: string, options: ChunkOptions = {}): string[] {
  const size = options.size ?? 420;
  const overlap = options.overlap ?? 80;

  const text = input.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
  if (!text) return [];

  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = "";

  const flush = () => {
    const value = buffer.trim();
    if (value) chunks.push(value);
    buffer = "";
  };

  for (const paragraph of paragraphs) {
    if (paragraph.length > size) {
      flush();
      for (let start = 0; start < paragraph.length; start += size - overlap) {
        const piece = paragraph.slice(start, start + size).trim();
        if (piece) chunks.push(piece);
      }
      continue;
    }

    if (`${buffer}\n\n${paragraph}`.length > size && buffer) {
      const tail = buffer.slice(-overlap);
      flush();
      buffer = `${tail}\n\n${paragraph}`;
    } else {
      buffer = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
    }
  }

  flush();
  return chunks;
}
