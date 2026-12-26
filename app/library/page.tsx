"use client";

import { useEffect, useRef, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { chunkText } from "@/lib/rag/chunk";
import { retrieve } from "@/lib/rag/retrieve";
import { useAppStore } from "@/lib/store";
import type { Citation } from "@/lib/types";

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/** 把检索命中的关键词包成高亮 */
function highlight(text: string, keyword: string) {
  const key = keyword.trim();
  if (!key) return text;
  const pattern = new RegExp(`(${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
  return text.split(pattern).map((part, index) =>
    part.toLowerCase() === key.toLowerCase() ? (
      <mark key={index} className="rounded bg-violet-100 px-0.5 text-violet-700">
        {part}
      </mark>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

export default function LibraryPage() {
  const docs = useAppStore((state) => state.docs);
  const hydrated = useAppStore((state) => state.hydrated);
  const addDoc = useAppStore((state) => state.addDoc);
  const removeDoc = useAppStore((state) => state.removeDoc);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [source, setSource] = useState("手动粘贴");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Citation[]>([]);
  const [searched, setSearched] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.resolve(useAppStore.persist.rehydrate()).then(() =>
      useAppStore.getState().markHydrated(),
    );
  }, []);

  const chunks = chunkText(content);
  const totalChunks = docs.reduce((sum, doc) => sum + doc.chunks.length, 0);
  const totalChars = docs.reduce((sum, doc) => sum + doc.charCount, 0);

  const readSingleFile = async (file: File) => {
    setError("");
    try {
      const text = await file.text();
      if (!text.trim()) {
        setError("这个文件里没有可读取的文字，请换一个 .txt 或 .md 文件。");
        return;
      }
      setContent(text);
      setSource(file.name);
      setTitle((prev) => prev || file.name.replace(/\.[^.]+$/, ""));
    } catch {
      setError("文件读取失败，请确认它是文本文件。");
    }
  };

  /** 多选文件直接批量切分入库；单选文件载入编辑区预览 */
  const handleFiles = async (files: FileList) => {
    const list = Array.from(files);
    if (!list.length) return;
    if (list.length === 1) {
      await readSingleFile(list[0]);
      return;
    }

    setError("");
    let imported = 0;
    let skipped = 0;
    for (const file of list) {
      try {
        const text = await file.text();
        const parts = chunkText(text);
        if (!parts.length) {
          skipped += 1;
          continue;
        }
        addDoc({
          id: uid(),
          title: file.name.replace(/\.[^.]+$/, "") || "未命名资料",
          source: file.name,
          createdAt: Date.now(),
          charCount: text.length,
          chunks: parts.map((text2, index) => ({ id: `chunk_${index}`, index, text: text2 })),
        });
        imported += 1;
      } catch {
        skipped += 1;
      }
    }
    setNotice(
      imported
        ? `已批量导入 ${imported} 份资料${skipped ? `，另有 ${skipped} 个文件没有可切分的文字` : ""}`
        : "这些文件没有可切分的文字内容",
    );
  };

  const save = () => {
    if (!chunks.length) return;
    setError("");
    addDoc({
      id: uid(),
      title: title.trim() || "未命名资料",
      source,
      createdAt: Date.now(),
      charCount: content.length,
      chunks: chunks.map((text, index) => ({ id: `chunk_${index}`, index, text })),
    });
    setNotice(`已把「${title.trim() || "未命名资料"}」切分为 ${chunks.length} 段并入库`);
    setTitle("");
    setContent("");
    setSource("手动粘贴");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const search = () => {
    const key = query.trim();
    if (!key) {
      setHits([]);
      setSearched(false);
      return;
    }
    setHits(retrieve(docs, key, 6));
    setSearched(true);
  };

  const remove = (id: string, docTitle: string) => {
    removeDoc(id);
    setHits((prev) => prev.filter((hit) => hit.docId !== id));
    setNotice(`已移除资料「${docTitle}」`);
  };

  return (
    <div className="ai-teacher-bg relative flex h-dvh overflow-hidden">
      <div className="relative z-20 hidden shrink-0 md:block">
        <AppNav />
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-50 h-full">
            <AppNav onClose={() => setSidebarOpen(false)} />
          </div>
        </div>
      )}

      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-8 sm:py-8">
          <div className="mx-auto w-full max-w-6xl">
            <header className="anim-fade-up flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="打开侧栏"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/80 bg-white/80 text-slate-500 shadow-sm backdrop-blur transition hover:border-violet-300 hover:text-violet-700 md:hidden"
              >
                ☰
              </button>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-cyan-500 via-blue-500 to-indigo-500 text-xl font-bold text-white shadow-lg shadow-cyan-500/25">
                库
              </span>
              <div className="min-w-0">
                <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">知识库</h1>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  上传课本、笔记和课件文字，让问问老师回答时有据可依
                </p>
              </div>
            </header>

            <section className="anim-fade-up mt-6 grid grid-cols-3 gap-3" style={{ animationDelay: "70ms" }}>
              <div className="rounded-2xl border border-white/90 bg-white/90 px-4 py-4 shadow-[0_18px_40px_-28px_rgba(8,145,178,0.4)]">
                <p className="text-[11px] text-slate-500">我的资料</p>
                <p className="mt-1 text-2xl font-semibold text-cyan-700">{docs.length}</p>
                <p className="mt-1 text-[10.5px] text-slate-400">份</p>
              </div>
              <div className="rounded-2xl border border-white/90 bg-white/90 px-4 py-4 shadow-[0_18px_40px_-28px_rgba(8,145,178,0.4)]">
                <p className="text-[11px] text-slate-500">知识片段</p>
                <p className="mt-1 text-2xl font-semibold text-blue-700">{totalChunks}</p>
                <p className="mt-1 text-[10.5px] text-slate-400">段 · 已在本机建立检索索引</p>
              </div>
              <div className="rounded-2xl border border-white/90 bg-white/90 px-4 py-4 shadow-[0_18px_40px_-28px_rgba(8,145,178,0.4)]">
                <p className="text-[11px] text-slate-500">资料总字数</p>
                <p className="mt-1 text-2xl font-semibold text-violet-700">{totalChars}</p>
                <p className="mt-1 text-[10.5px] text-slate-400">字</p>
              </div>
            </section>

            <div className="mt-5 grid gap-5 lg:grid-cols-[1.02fr_0.98fr]">
              <section className="anim-fade-up rounded-[26px] border border-white/90 bg-white/95 p-5 shadow-[0_28px_64px_-36px_rgba(8,145,178,0.42)]" style={{ animationDelay: "120ms" }}>
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-cyan-50 text-sm font-bold text-cyan-700">＋</span>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-800">添加资料</h2>
                    <p className="mt-0.5 text-[11px] text-slate-400">支持 .txt / .md 文件，也可以直接粘贴文字</p>
                  </div>
                </div>

                <label
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    if (event.dataTransfer.files.length) void handleFiles(event.dataTransfer.files);
                  }}
                  className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
                    dragging
                      ? "border-cyan-400 bg-cyan-50/80"
                      : "border-slate-200 bg-slate-50/60 hover:border-cyan-300 hover:bg-cyan-50/40"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".txt,.md,.markdown,text/plain,text/markdown"
                    className="hidden"
                    onChange={(event) => {
                      if (event.target.files?.length) void handleFiles(event.target.files);
                      event.target.value = "";
                    }}
                  />
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 text-lg font-bold text-white shadow-md shadow-cyan-500/20">⇧</span>
                  <p className="mt-2.5 text-[13px] font-medium text-slate-700">
                    {dragging ? "松开鼠标，把资料放进来" : "点击选择文件，或把文件拖到这里"}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    选择 1 个文件会载入下方编辑区；一次多选会直接批量切分入库
                  </p>
                </label>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="资料标题，例如：初中数学 八年级上册 第三章"
                    className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-cyan-400"
                  />
                  <span className="rounded-lg bg-cyan-50 px-2.5 py-1.5 text-[11px] text-cyan-700">
                    {content.length} 字 · {chunks.length} 段
                  </span>
                </div>

                <textarea
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={9}
                  placeholder="在这里粘贴课本段落、课堂笔记或课件里的文字内容…"
                  className="mt-3 w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-[13px] leading-7 text-slate-700 outline-none placeholder:text-slate-400 focus:border-cyan-400 focus:bg-white"
                />

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={save}
                    disabled={!chunks.length}
                    className="rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 px-4 py-2 text-xs font-medium text-white shadow-md shadow-cyan-500/20 transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    切分并入库
                  </button>
                  <span className="text-[11px] text-slate-400">
                    按段落聚合 · 单段约 420 字 · 相邻片段保留 80 字重叠
                  </span>
                  <span className="ml-auto text-[11px] text-slate-400">来源：{source}</span>
                </div>
              </section>

              <div className="space-y-5">
                <section className="anim-fade-up rounded-[26px] border border-white/90 bg-white/95 p-5 shadow-[0_28px_64px_-36px_rgba(76,29,149,0.34)]" style={{ animationDelay: "180ms" }}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-800">在资料里搜一搜</h2>
                      <p className="mt-0.5 text-[11px] text-slate-400">BM25 中文检索 · 检验你的资料能不能被找到</p>
                    </div>
                    <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10.5px] text-violet-600">本地检索</span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setSearched(false);
                        setHits([]);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") search();
                      }}
                      placeholder="输入一个知识点，例如「三角形内角和」"
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-violet-300"
                    />
                    <button
                      type="button"
                      onClick={search}
                      disabled={!docs.length}
                      className="rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 px-4 py-2 text-xs font-medium text-white transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      检索
                    </button>
                  </div>

                  {!docs.length ? (
                    <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-5 text-center text-[11px] text-slate-400">
                      先把一份资料加入知识库，再来试试检索吧
                    </p>
                  ) : searched && hits.length > 0 ? (
                    <ul className="mt-3 space-y-2">
                      {hits.map((hit, index) => (
                        <li key={`${hit.docId}-${hit.chunkIndex}`} className="rounded-2xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-cyan-700">
                            <span className="grid h-5 w-5 place-items-center rounded-md bg-cyan-500/15 text-[10px] font-semibold">[{index + 1}]</span>
                            <span>《{hit.docTitle}》第 {hit.chunkIndex + 1} 段</span>
                            <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] text-slate-400">得分 {hit.score}</span>
                          </div>
                          <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">
                            {highlight(hit.snippet, query)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : searched ? (
                    <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-5 text-center text-[11px] text-slate-400">
                      没有找到相关片段，换个更具体的关键词试试
                    </p>
                  ) : (
                    <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                      讲师回答时会先从你的资料里找出相关片段并标注出处；也可以在这里先看看检索能不能命中。
                    </p>
                  )}
                </section>

                <section className="anim-fade-up rounded-[26px] border border-white/90 bg-white/95 p-5 shadow-[0_28px_64px_-36px_rgba(76,29,149,0.34)]" style={{ animationDelay: "240ms" }}>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-800">我的资料</h2>
                    <span className="ml-auto text-[11px] text-slate-400">{docs.length} 份 · 只保存在本机浏览器</span>
                  </div>

                  {!hydrated ? (
                    <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-[11px] text-slate-400">
                      正在读取资料…
                    </p>
                  ) : docs.length === 0 ? (
                    <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-3 py-7 text-center text-[11px] leading-6 text-slate-400">
                      还没有资料。上传或粘贴一份课本、笔记后，
                      <br />
                      回答时就能带上出自你资料的引用啦。
                    </p>
                  ) : (
                    <ul className="mt-3 max-h-[360px] space-y-2 overflow-y-auto pr-1">
                      {docs.map((doc) => (
                        <li key={doc.id} className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 transition hover:border-cyan-200 hover:bg-cyan-50/20">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 text-[11px] font-bold text-white">
                            文
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium text-slate-700">{doc.title}</p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-400">
                              {doc.source} · {doc.charCount} 字 · {doc.chunks.length} 段 ·{" "}
                              {new Date(doc.createdAt).toLocaleDateString("zh-CN")}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => remove(doc.id, doc.title)}
                            className="shrink-0 rounded-lg px-2 py-1 text-[11px] text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                          >
                            删除
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>

            {notice && (
              <p className="anim-fade-up mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs text-emerald-700">
                {notice}
              </p>
            )}
            {error && (
              <p className="anim-fade-up mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600">
                {error}
              </p>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
