"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import QuizPreview from "@/components/QuizPreview";

const capabilities = [
  {
    tag: "ASK TEACHER",
    title: "像老师一样一步步讲",
    desc: "理科小杜老师、文科小霖老师、英语新月老师——根据你的问题自动匹配，分步骤讲到你懂。",
  },
  {
    tag: "RAG",
    title: "回答带出处",
    desc: "上传课件与笔记，Agent 检索后作答并标注引用段落，不确定的地方会明确说明。",
  },
  {
    tag: "错题本",
    title: "错题自动收，重做才掌握",
    desc: "做错的题自动收进错题本，可以重新作答；答对了才标记已掌握，随时按学科筛选重练。",
  },
  {
    tag: "QUIZ",
    title: "按年级智能出题",
    desc: "小学、初中、高中全学科，按年级、学科、难度和题型生成题目与解析，答错自动进错题本。",
  },
];

/** 学习闭环的四个环节，点击可切换查看能力，并直达对应页面 */
const loopStages = [
  {
    key: "讲",
    title: "讲清楚",
    desc: "问问老师先规划解题路径，再检索资料作答",
    points: ["问问老师分步讲解", "BM25 中文检索", "回答标注引用出处"],
    href: "/chat",
    cta: "去问问老师",
    enterTitle: "正在请出问问老师…",
    enterSub: "翻开学习手记，准备为你答疑",
  },
  {
    key: "练",
    title: "练到位",
    desc: "按小学、初中、高中的年级与学科生成题目和解析",
    points: ["小学到高中全覆盖", "年级 / 学科 / 难度可调", "答错自动进错题本"],
    href: "/practice",
    cta: "去智能出题",
    enterTitle: "正在打开智能出题…",
    enterSub: "载入年级、学科与题型维度",
  },
  {
    key: "记",
    title: "记下来",
    desc: "课件与笔记入库建索引，随时被检索",
    points: ["粘贴或上传即入库", "按段落分块建索引", "自动生成记忆卡片"],
    href: "/library",
    cta: "打开知识库",
    enterTitle: "正在打开知识库…",
    enterSub: "载入已上传的课程资料",
  },
  {
    key: "复习",
    title: "复习到会",
    desc: "做错的题自动收录，重做答对才算真正掌握",
    points: ["做错自动收录", "重做答对即掌握", "按学科筛选重练"],
    href: "/review",
    cta: "打开错题本",
    enterTitle: "正在打开错题本…",
    enterSub: "计算今日到期复习卡片",
  },
];

export default function Home() {
  const router = useRouter();
  const [loopIndex, setLoopIndex] = useState(0);
  // 转场期间卸载首页内容，暂停下方的打字预览、光斑等动画，把帧预算全部留给转场
  const [leaving, setLeaving] = useState(false);
  const loop = loopStages[loopIndex];

  /**
   * 首页转场：一本合上的《学了吗》手记落到画面中央 → 翻开封面露出两页笔记
   * → 右页掀起、折成一架纸飞机 → 纸飞机带着手写的页面向右上角飞走。
   *
   * 遮罩直接用 DOM 创建并自行回收，不依赖 React 状态，
   * 这样浏览器后退恢复页面缓存时也不会残留遮罩卡住。
   */
  const showBookFlight = (title: string, subtitle: string) => {
    const existing = document.getElementById("page-book-flight");
    if (existing) return existing;

    const overlay = document.createElement("div");
    overlay.id = "page-book-flight";
    overlay.className = "bookflight";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = `
      <div class="bookflight__veil"></div>
      <div class="bookflight__halo"></div>

      <div class="bookflight__scene">
        <div class="bookflight__pages">
          <div class="bookflight__page bookflight__page--left">
            <div class="bookflight__page-top">
              <span class="bookflight__eyebrow">LEARN · NOTE 01</span>
              <span class="bookflight__mark">✦</span>
            </div>
            <p class="bookflight__page-kicker">今天想搞懂什么？</p>
            <div class="bookflight__page-rule"></div>
            <ul class="bookflight__notes">
              <li><span>01</span><p>先把问题翻译成已知、约束和目标</p></li>
              <li><span>02</span><p>一步只做一件事，每一步都写清为什么</p></li>
              <li><span>03</span><p>最后回代验证，把「不会」变成「会」</p></li>
            </ul>
            <div class="bookflight__formula">∫ f(x) dx = F(x) + C</div>
            <div class="bookflight__loop">
              <span>讲</span><i>→</i><span>练</span><i>→</i><span>记</span><i>→</i><span>复习</span>
            </div>
            <span class="bookflight__page-no">01</span>
          </div>

          <div class="bookflight__page bookflight__page--right">
            <div class="bookflight__page-top">
              <span class="bookflight__eyebrow">TAKE OFF · NEXT PAGE</span>
              <span class="bookflight__mark">✧</span>
            </div>
            <p class="bookflight__page-kicker">下一页，<em>起飞。</em></p>
            <svg class="bookflight__sketch" viewBox="0 0 600 420" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <polygon points="530,62 62,178 252,236" fill="rgba(124,92,255,.06)" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-dasharray="10 9"/>
              <polygon points="530,62 252,236 176,340" fill="rgba(124,92,255,.045)" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-dasharray="10 9"/>
              <polygon points="530,62 176,340 382,304" fill="rgba(34,211,238,.06)" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-dasharray="10 9"/>
              <path d="M530 62 L252 236 L176 340" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
            </svg>
            <p class="bookflight__page-foot">把「不会」折成「会」</p>
            <span class="bookflight__page-no">02</span>
          </div>
        </div>

        <div class="bookflight__gutter"></div>

        <div class="bookflight__cover">
          <div class="bookflight__cover-front">
            <p class="bookflight__cover-kicker">AI LEARNING AGENT</p>
            <div class="bookflight__cover-logo">学</div>
            <h3 class="bookflight__cover-title">学了吗</h3>
            <p class="bookflight__cover-sub">把“不会”<br/>变成一步一步会</p>
            <div class="bookflight__cover-foot">
              <span>讲</span><i></i><span>练</span><i></i><span>记</span><i></i><span>复习</span>
            </div>
          </div>
          <div class="bookflight__cover-back">
            <span class="bookflight__cover-star">✦</span>
            <p>每一页<br/>都是一次起飞</p>
            <small>学了吗 · 学习手记</small>
          </div>
        </div>
      </div>

      <div class="bookflight__plane">
        <div class="bookflight__plane-body">
          <span class="bookflight__plane-shadow"></span>
          <svg viewBox="0 0 600 420" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <linearGradient id="bf-wing-far" x1="530" y1="62" x2="62" y2="190" gradientUnits="userSpaceOnUse">
                <stop stop-color="#ffffff"/>
                <stop offset=".58" stop-color="#eef2ff"/>
                <stop offset="1" stop-color="#c7d2fe"/>
              </linearGradient>
              <linearGradient id="bf-wing-near" x1="530" y1="72" x2="176" y2="340" gradientUnits="userSpaceOnUse">
                <stop stop-color="#ffffff"/>
                <stop offset=".52" stop-color="#e0f2fe"/>
                <stop offset="1" stop-color="#67e8f9"/>
              </linearGradient>
              <linearGradient id="bf-keel" x1="480" y1="120" x2="176" y2="340" gradientUnits="userSpaceOnUse">
                <stop stop-color="#818cf8"/>
                <stop offset=".55" stop-color="#4f46e5"/>
                <stop offset="1" stop-color="#312e81"/>
              </linearGradient>
              <linearGradient id="bf-trail" x1="200" y1="300" x2="-310" y2="100" gradientUnits="userSpaceOnUse">
                <stop stop-color="#7c3aed"/>
                <stop offset=".55" stop-color="#6366f1"/>
                <stop offset="1" stop-color="#22d3ee"/>
              </linearGradient>
            </defs>
            <path class="bookflight__trail" d="M196 304 C 120 356, 10 362, -108 314 C -188 280, -256 212, -314 122" stroke="url(#bf-trail)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 15"/>
            <polygon points="530,62 62,178 252,236" fill="url(#bf-wing-far)"/>
            <polygon points="530,62 252,236 176,340" fill="url(#bf-keel)"/>
            <polygon points="530,62 176,340 382,304" fill="url(#bf-wing-near)"/>
            <path d="M530 62 L252 236 L176 340" stroke="rgba(255,255,255,.78)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
            <path d="M252 236 L382 304" stroke="rgba(255,255,255,.55)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
            <path d="M62 178 L252 236 L382 304" stroke="rgba(49,46,129,.22)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
            <path d="M530 62 L176 340" stroke="rgba(49,46,129,.28)" stroke-width="1.6" stroke-linecap="round"/>
          </svg>
        </div>
      </div>

      <div class="bookflight__caption">
        <p class="bookflight__title"></p>
        <p class="bookflight__subtitle"></p>
      </div>
    `;

    const titleEl = overlay.querySelector<HTMLElement>(".bookflight__title");
    const subtitleEl = overlay.querySelector<HTMLElement>(".bookflight__subtitle");
    if (titleEl) titleEl.textContent = title;
    if (subtitleEl) subtitleEl.textContent = subtitle;

    document.body.appendChild(overlay);
    return overlay;
  };

  const enter = (href: string, title: string, subtitle: string) => {
    if (leaving || document.getElementById("page-book-flight")) return;

    // 给选择「减少动态效果」的用户保留最轻量的直接跳转
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.push(href);
      return;
    }

    setLeaving(true);
    const overlay = showBookFlight(title, subtitle);

    // 纸飞机已经明显起飞时开始切换路由；整段飞行动画共 3.6 秒
    window.setTimeout(() => router.push(href), 2500);

    // 无论跳转成功与否，遮罩都会自行移除，不会残留
    window.setTimeout(() => {
      overlay?.remove();
      setLeaving(false);
    }, 3700);
  };

  if (leaving) return null;

  return (
    <main className="relative overflow-hidden">
      {/* 背景光斑：缓慢漂移 */}
      <div className="pointer-events-none absolute inset-0">
        <div className="anim-blob absolute -top-48 left-1/2 h-[620px] w-[620px] -translate-x-1/2 rounded-full bg-violet-600/25 blur-[140px]" />
        <div
          className="anim-blob absolute -bottom-40 right-0 h-[420px] w-[420px] rounded-full bg-cyan-500/20 blur-[140px]"
          style={{ animationDelay: "-6s" }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(148,163,184,0.07)_1px,transparent_1px)] bg-[size:26px_26px]" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-8 py-5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 text-sm font-bold text-slate-900">
            学
          </span>
          <div>
            <p className="text-sm font-semibold tracking-wide">学了吗</p>
            <p className="text-[11px] text-slate-500">AI 学习 Agent</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => enter("/chat", "正在请出问问老师…", "翻开学习手记，准备为你答疑")}
            className="rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:brightness-110 active:scale-95"
          >
            问问老师
          </button>
        </div>
      </header>

      <section className="relative z-10 mx-auto w-full max-w-7xl px-8 pt-6 pb-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
          <div className="text-center lg:text-left">
            <h1
              className="anim-fade-up text-4xl leading-[1.22] font-semibold tracking-tight text-slate-900 sm:text-5xl xl:text-6xl"
              style={{ animationDelay: "80ms" }}
            >
              把“不会”
              <br />
              <span className="bg-gradient-to-r from-violet-600 via-indigo-500 to-cyan-600 bg-clip-text text-transparent">
                变成一步一步会
              </span>
            </h1>

            <p
              className="anim-fade-up mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-slate-500 lg:mx-0"
              style={{ animationDelay: "150ms" }}
            >
              面向小学、初中、高中的 AI 学习助手：问问老师分步答疑、智能出题、错题重做，
              帮你把不会的题一步一步真正弄懂——形成「讲 → 练 → 记 → 重做」闭环。
            </p>

            <div
              className="anim-fade-up mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start"
              style={{ animationDelay: "220ms" }}
            >
              <button
                onClick={() => enter("/chat", "正在请出问问老师…", "翻开学习手记，准备为你答疑")}
                className="w-full rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 px-7 py-3 text-center text-sm font-medium text-white shadow-lg shadow-violet-900/25 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-900/30 hover:brightness-110 active:translate-y-0 active:scale-[0.98] sm:w-auto"
              >
                开始提问
              </button>
              <button
                onClick={() => enter("/practice", "正在打开智能出题…", "载入年级、学科与题型维度")}
                className="w-full rounded-xl border border-slate-200 bg-white px-7 py-3 text-center text-sm text-slate-600 transition hover:border-violet-300 hover:text-slate-900 active:scale-[0.97] sm:w-auto"
              >
                试试智能出题
              </button>
            </div>

            <div
              className="anim-fade-up mt-7 grid max-w-xl grid-cols-2 gap-x-6 gap-y-3 text-left sm:grid-cols-4 lg:mx-0"
              style={{ animationDelay: "290ms" }}
            >
              {[
                ["小初高", "全学段覆盖"],
                ["3 位", "学科老师"],
                ["BM25", "本地检索"],
                ["错题本", "重做掌握"],
              ].map(([value, label]) => (
                <div key={label} className="rounded-xl border border-slate-200 bg-white/70 px-3 py-2">
                  <p className="text-sm font-semibold text-slate-900">{value}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 右侧：出题界面预览（轻微浮动） */}
          <div className="anim-fade-up relative" style={{ animationDelay: "360ms" }}>
            <div className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-violet-500/10 via-transparent to-cyan-500/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
              <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
                <span className="ml-2 text-[11px] text-slate-400">学了吗 · 智能出题</span>
                <span className="ml-auto rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700">
                  AI 在线
                </span>
              </div>

              <QuizPreview />
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((item, index) => (
            <div
              key={item.title}
              className="anim-fade-up rounded-2xl border border-slate-200 bg-white/80 p-5 backdrop-blur transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lg hover:shadow-violet-900/5"
              style={{ animationDelay: `${420 + index * 70}ms` }}
            >
              <span className="text-[10px] tracking-[0.16em] text-violet-600/80">{item.tag}</span>
              <h3 className="mt-2 text-sm font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">{item.desc}</p>
            </div>
          ))}
        </div>

        {/* 学习闭环：可交互的功能导览，同时补齐首屏下方内容 */}
        <div
          className="anim-fade-up mt-10 rounded-2xl border border-slate-200 bg-white/80 p-5 backdrop-blur"
          style={{ animationDelay: "700ms" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[10px] tracking-[0.18em] text-violet-600/80">LEARNING LOOP</span>
              <h2 className="text-sm font-semibold text-slate-900">讲 → 练 → 记 → 复习，形成学习闭环</h2>
            </div>
            <p className="text-[11px] text-slate-400">点击环节查看能力，可直达对应页面</p>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {loopStages.map((stage, index) => {
              const isActive = index === loopIndex;
              return (
                <button
                  key={stage.key}
                  onClick={() => setLoopIndex(index)}
                  className={`rounded-xl border px-3.5 py-3 text-left transition duration-300 ${
                    isActive
                      ? "border-violet-300 bg-violet-50 shadow-sm shadow-violet-900/5"
                      : "border-slate-200 bg-white hover:border-violet-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-md text-[11px] font-semibold ${
                        isActive ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="text-[13px] font-semibold text-slate-900">{stage.title}</span>
                    <span
                      className={`ml-auto text-[10px] ${isActive ? "text-violet-600" : "text-slate-400"}`}
                    >
                      {stage.key}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">{stage.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-col gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5">
              {loop.points.map((point) => (
                <span
                  key={point}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600"
                >
                  {point}
                </span>
              ))}
            </div>
            <button
              onClick={() => enter(loop.href, loop.enterTitle, loop.enterSub)}
              className="shrink-0 rounded-lg bg-slate-900 px-3.5 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-slate-800 active:scale-95 sm:ml-auto"
            >
              {loop.cta}
            </button>
          </div>
        </div>

        <p className="mt-7 text-center text-[11px] leading-relaxed text-slate-400">
          资料与会话仅保存在本机浏览器 · AI 生成内容仅供参考
        </p>
      </section>

      <footer className="relative z-10 border-t border-slate-200 px-8 py-4 text-center text-[11px] text-slate-400">
        学了吗 · Next.js + 大模型构建
      </footer>

    </main>
  );
}
