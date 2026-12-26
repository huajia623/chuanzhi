export type Stage = "小学" | "初中" | "高中";

export interface Grade {
  id: string;
  label: string;
  stage: Stage;
}

/** 只保留基础教育阶段：小学、初中、高中 */
export const GRADES: Grade[] = [
  { id: "p1", label: "一年级", stage: "小学" },
  { id: "p2", label: "二年级", stage: "小学" },
  { id: "p3", label: "三年级", stage: "小学" },
  { id: "p4", label: "四年级", stage: "小学" },
  { id: "p5", label: "五年级", stage: "小学" },
  { id: "p6", label: "六年级", stage: "小学" },
  { id: "j1", label: "七年级", stage: "初中" },
  { id: "j2", label: "八年级", stage: "初中" },
  { id: "j3", label: "九年级", stage: "初中" },
  { id: "s1", label: "高一", stage: "高中" },
  { id: "s2", label: "高二", stage: "高中" },
  { id: "s3", label: "高三", stage: "高中" },
];

export const DEFAULT_GRADE_ID = "s1";

export const FIRST_ELECTIVES = ["物理", "历史"] as const;
export const SECOND_ELECTIVES = ["化学", "生物", "政治", "地理"] as const;
export type FirstElective = (typeof FIRST_ELECTIVES)[number];
export type SecondElective = (typeof SECOND_ELECTIVES)[number];
export interface ElectiveChoice {
  /** 首选科目：物理 / 历史 二选一 */
  primary: FirstElective;
  /** 再选科目：从化学、生物、政治、地理里选两科 */
  secondary: SecondElective[];
}
export const DEFAULT_ELECTIVES: ElectiveChoice = { primary: "物理", secondary: ["化学", "生物"] };

export function normalizeElectives(input?: Partial<ElectiveChoice> | null): ElectiveChoice {
  const primary: FirstElective = input?.primary === "历史" ? "历史" : "物理";
  const picked = Array.isArray(input?.secondary)
    ? Array.from(
        new Set(
          input.secondary.filter((item): item is SecondElective =>
            (SECOND_ELECTIVES as readonly string[]).includes(item),
          ),
        ),
      )
    : [];
  const secondary = [...picked];
  for (const fallback of SECOND_ELECTIVES) {
    if (secondary.length >= 2) break;
    if (!secondary.includes(fallback)) secondary.push(fallback);
  }
  return { primary, secondary: secondary.slice(0, 2) as SecondElective[] };
}

/** 各年级可选科目：严格按小学/初中/高中主科与高二、高三选科组合 */
export function getSubjectsForGrade(gradeId: string, electives?: Partial<ElectiveChoice> | null): string[] {
  const grade = getGrade(gradeId);
  if (grade.stage === "小学") {
    if (grade.id === "p1" || grade.id === "p2") return ["语文", "数学"];
    return ["语文", "数学", "英语"];
  }
  if (grade.stage === "初中") {
    const common = ["语文", "数学", "英语", "道德与法治（政治）", "历史"];
    if (grade.id === "j1") return [...common, "地理", "生物"];
    if (grade.id === "j2") return [...common, "地理", "生物", "物理"];
    // 九年级：语文、数学、英语、道德与法治（政治）、历史、物理、化学
    return [...common, "物理", "化学"];
  }
  const core = ["语文", "数学", "英语"];
  if (grade.id === "s1") {
    return [...core, "物理", "化学", "生物", "政治", "历史", "地理"];
  }
  const choice = normalizeElectives(electives);
  return [...core, choice.primary, ...choice.secondary];
}

export const DIFFICULTIES = ["基础", "进阶", "挑战"];
export const QUESTION_TYPES = ["选择题", "填空题", "解答题"];

export interface PracticeQuestion {
  id: string;
  type: string;
  stem: string;
  options?: string[];
  answer: string;
  explanation: string;
  knowledge?: string;
}

export interface PracticeParams {
  gradeId: string;
  subject: string;
  difficulty: string;
  type: string;
  count: number;
  electives?: ElectiveChoice;
}

export function getGrade(id: string): Grade {
  return GRADES.find((grade) => grade.id === id) ?? GRADES.find((grade) => grade.id === DEFAULT_GRADE_ID)!;
}

/** 用于题目、提示语的完整年级称呼 */
export function getGradeName(gradeId: string): string {
  const grade = getGrade(gradeId);
  return grade.stage === "小学" ? `小学${grade.label}` : grade.label;
}

export function buildPracticeMessages(params: PracticeParams) {
  const grade = getGrade(params.gradeId);
  const gradeName = getGradeName(grade.id);
  const stageHint =
    grade.stage === "小学"
      ? "语言浅显、贴近生活，不出超纲的知识点，不涉及小学阶段尚未学习的运算或概念"
      : grade.stage === "初中"
        ? "紧扣义务教育课程标准，不出高中或大学内容"
        : "紧扣普通高中课程标准与高考要求，不出大学课程内容";

  const system = `你是一位熟悉中国新课标的资深命题老师，负责为${grade.stage}${params.subject}生成练习题。
要求：
1. 题目必须符合「${gradeName}」的${params.subject}学科内容与认知水平，${stageHint}。
2. 题目可以有情境、有层次，但不能出现大学课程（如高等数学、线性代数、大学物理、四六级、考研英语等）内容。
3. 公式统一用 $...$ 包裹（例如 $x^2+2x+1$），不要使用 \\( \\) 或 \\[ \\] 这类定界符。
4. 只输出 JSON 数组，第一个字符必须是 [，最后一个字符必须是 ]；不要输出任何解释文字，不要使用代码块围栏。
5. JSON 字符串中的 LaTeX 反斜杠必须写成双反斜杠，例如 "\\\\frac{1}{2}"。`;

  const user = `请生成 ${params.count} 道「${gradeName}」「${params.subject}」的${params.difficulty}难度${params.type}。

输出格式（严格 JSON 数组）：
[
  {
    "type": "${params.type}",
    "stem": "题干，选择题不要包含选项",
    "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
    "answer": "正确答案，选择题写选项字母",
    "explanation": "解析：为什么这样解，指出关键步骤与易错点",
    "knowledge": "考查的知识点名称"
  }
]

注意：填空题与解答题不需要 options 字段；${params.type === "选择题" ? "选择题必须给全 4 个选项。" : ""}`;

  return { system, user };
}

interface MockItem {
  stem: string;
  options: string[];
  answer: string;
  explanation: string;
  knowledge: string;
}

/** 没有 API Key 时的 K-12 本地示例题库：每个学段、每个学科至少一道对应水平的示例题 */
const MOCK_BANK: Record<string, MockItem[]> = {
  // ---------- 小学 ----------
  "小学:语文": [
    {
      stem: "下列词语中，书写完全正确的一项是？",
      options: ["A. 迫不急待", "B. 再接再厉", "C. 谈笑风声", "D. 变本加利"],
      answer: "B",
      explanation: "正确写法是「迫不及待」「谈笑风生」「变本加厉」，「再接再厉」书写正确。",
      knowledge: "词语字形",
    },
  ],
  "小学:数学": [
    {
      stem: "小明有 12 颗糖，吃了 3 颗，还剩多少颗？",
      options: ["A. 8 颗", "B. 9 颗", "C. 10 颗", "D. 11 颗"],
      answer: "B",
      explanation: "求还剩多少用减法：12 − 3 = 9（颗）。",
      knowledge: "20 以内的减法",
    },
  ],
  "小学:英语": [
    {
      stem: "—How old are you? —____",
      options: ["A. I'm ten years old.", "B. I'm fine, thank you.", "C. It's Monday.", "D. I'm from China."],
      answer: "A",
      explanation: "How old are you? 用来询问年龄，应回答 I'm ten years old.",
      knowledge: "日常交际 · 询问年龄",
    },
  ],
  // ---------- 初中 ----------
  "初中:语文": [
    {
      stem: "「先天下之忧而忧，后天下之乐而乐」出自下列哪篇古文？",
      options: ["A. 《岳阳楼记》", "B. 《醉翁亭记》", "C. 《滕王阁序》", "D. 《出师表》"],
      answer: "A",
      explanation: "这句话出自北宋范仲淹的《岳阳楼记》，表达了以天下为己任的政治抱负。",
      knowledge: "名句默写 · 古代散文",
    },
  ],
  "初中:数学": [
    {
      stem: "解方程 $2x+5=17$，得 $x=$？",
      options: ["A. 4", "B. 5", "C. 6", "D. 7"],
      answer: "C",
      explanation: "移项得 $2x=17-5=12$，两边同除以 2，得 $x=6$。",
      knowledge: "一元一次方程",
    },
  ],
  "初中:英语": [
    {
      stem: "She ____ to school by bike every day.",
      options: ["A. go", "B. goes", "C. going", "D. went"],
      answer: "B",
      explanation: "every day 表示经常性动作，用一般现在时；主语 She 是第三人称单数，谓语用 goes。",
      knowledge: "一般现在时 · 主谓一致",
    },
  ],
  "初中:物理": [
    {
      stem: "下列现象中，属于光的折射的是？",
      options: ["A. 小孔成像", "B. 平面镜成像", "C. 筷子在水面处看起来弯折", "D. 影子的形成"],
      answer: "C",
      explanation: "光从水斜射入空气时传播方向发生偏折，所以水中的筷子看起来向上弯折；A、D 是光的直线传播，B 是光的反射。",
      knowledge: "光现象 · 折射",
    },
  ],
  "初中:化学": [
    {
      stem: "下列变化中，属于化学变化的是？",
      options: ["A. 冰雪融化", "B. 酒精挥发", "C. 铁生锈", "D. 玻璃破碎"],
      answer: "C",
      explanation: "铁生锈生成了新的物质，属于化学变化；其余三项只是状态或形状改变，属于物理变化。",
      knowledge: "物理变化与化学变化",
    },
  ],
  "初中:生物": [
    {
      stem: "植物吸收水分和无机盐的主要器官是？",
      options: ["A. 根", "B. 茎", "C. 叶", "D. 花"],
      answer: "A",
      explanation: "根尖的成熟区有大量根毛，是植物吸收水分和无机盐的主要部位。",
      knowledge: "植物体的水分吸收",
    },
  ],
  "初中:历史": [
    {
      stem: "五四运动爆发于哪一年？",
      options: ["A. 1911 年", "B. 1919 年", "C. 1921 年", "D. 1949 年"],
      answer: "B",
      explanation: "1919 年 5 月 4 日，北京学生因巴黎和会外交失败而上街游行，五四运动爆发。",
      knowledge: "中国近代史 · 五四运动",
    },
  ],
  "初中:地理": [
    {
      stem: "地球自转产生的地理现象是？",
      options: ["A. 四季变化", "B. 昼夜更替", "C. 五带的划分", "D. 极昼极夜"],
      answer: "B",
      explanation: "地球自转使同一地点不断在昼半球和夜半球之间转换，产生昼夜更替；A、C、D 与地球公转有关。",
      knowledge: "地球的运动",
    },
  ],
  "初中:道德与法治（政治）": [
    {
      stem: "在我国，未成年人是指未满多少周岁的公民？",
      options: ["A. 16 周岁", "B. 18 周岁", "C. 20 周岁", "D. 22 周岁"],
      answer: "B",
      explanation: "我国法律规定，未满 18 周岁的公民为未成年人，受到未成年人保护法等法律的特殊保护。",
      knowledge: "未成年人保护",
    },
  ],

  // ---------- 高中 ----------
  "高中:语文": [
    {
      stem: "「无边落木萧萧下，不尽长江滚滚来」主要运用了哪种修辞手法？",
      options: ["A. 比喻", "B. 对偶", "C. 夸张", "D. 拟人"],
      answer: "B",
      explanation: "「无边落木萧萧下」与「不尽长江滚滚来」字数相等、结构相同、词性相对，构成对偶。",
      knowledge: "古代诗歌鉴赏 · 修辞手法",
    },
  ],
  "高中:数学": [
    {
      stem: "二次函数 $f(x)=x^2-4x+3$ 的图象的对称轴是直线？",
      options: ["A. $x=-2$", "B. $x=2$", "C. $x=4$", "D. $x=-4$"],
      answer: "B",
      explanation: "对于 $f(x)=ax^2+bx+c$，对称轴为 $x=-\\frac{b}{2a}=-\\frac{-4}{2}=2$。",
      knowledge: "二次函数的图象与性质",
    },
  ],
  "高中:英语": [
    {
      stem: "Only in this way ____ solve the problem.",
      options: ["A. we can", "B. can we", "C. we could", "D. could we"],
      answer: "B",
      explanation: "「Only + 方式状语」位于句首时，句子要用部分倒装，将情态动词 can 提到主语前；由句意和时态可知用 can。",
      knowledge: "倒装句",
    },
  ],
  "高中:物理": [
    {
      stem: "关于牛顿第一定律，下列说法正确的是？",
      options: ["A. 物体不受力时一定保持静止", "B. 物体运动需要力来维持", "C. 一切物体都有保持原有运动状态不变的性质", "D. 物体速度越大，惯性越大"],
      answer: "C",
      explanation: "牛顿第一定律说明一切物体都有惯性，即保持原有运动状态不变的性质；质量是惯性大小的唯一量度，与速度无关。",
      knowledge: "牛顿运动定律 · 惯性",
    },
  ],
  "高中:化学": [
    {
      stem: "下列物质中，属于电解质的是？",
      options: ["A. 蔗糖", "B. 酒精", "C. 氯化钠", "D. 铜"],
      answer: "C",
      explanation: "氯化钠是盐，在水溶液里或熔融状态下能导电，属于电解质；蔗糖、酒精是非电解质，铜是单质，既不是电解质也不是非电解质。",
      knowledge: "电解质与非电解质",
    },
  ],
  "高中:生物": [
    {
      stem: "光合作用光反应中产生氧气的场所是？",
      options: ["A. 叶绿体类囊体薄膜", "B. 叶绿体基质", "C. 线粒体基质", "D. 细胞质基质"],
      answer: "A",
      explanation: "光反应发生在叶绿体类囊体薄膜上，水的光解产生氧气；暗反应发生在叶绿体基质。",
      knowledge: "光合作用的过程",
    },
  ],
  "高中:历史": [
    {
      stem: "标志着中国新民主主义革命开端的历史事件是？",
      options: ["A. 辛亥革命", "B. 五四运动", "C. 中国共产党成立", "D. 国民革命"],
      answer: "B",
      explanation: "1919 年五四运动中工人阶级开始登上政治舞台，展现了伟大力量，是中国新民主主义革命的开端。",
      knowledge: "五四运动与中国共产党的诞生",
    },
  ],
  "高中:地理": [
    {
      stem: "形成我国东部季风气候的主要原因是？",
      options: ["A. 海陆热力性质差异", "B. 地形起伏", "C. 洋流影响", "D. 人类活动"],
      answer: "A",
      explanation: "我国东部位于世界最大大陆与最大大洋之间，海陆热力性质差异显著，冬夏季风交替控制，形成季风气候。",
      knowledge: "季风环流与气候",
    },
  ],
  "高中:政治": [
    {
      stem: "进入新时代，我国社会的主要矛盾已经转化为？",
      options: [
        "A. 人民日益增长的物质文化需要同落后的社会生产之间的矛盾",
        "B. 人民日益增长的美好生活需要和不平衡不充分的发展之间的矛盾",
        "C. 人民日益增长的美好生活需要同落后的社会生产之间的矛盾",
        "D. 经济发展与生态环境保护之间的矛盾",
      ],
      answer: "B",
      explanation: "党的十九大指出，我国社会主要矛盾已经转化为人民日益增长的美好生活需要和不平衡不充分的发展之间的矛盾。",
      knowledge: "新时代我国社会主要矛盾",
    },
  ],
};

/** 无 Key 时的本地示例题库；返回数量不超过本地该学科题量 */
export function mockQuestions(params: PracticeParams): PracticeQuestion[] {
  const grade = getGrade(params.gradeId);
  const bank = MOCK_BANK[`${grade.stage}:${params.subject}`] ?? [];
  const count = Math.min(params.count, bank.length);
  const wantsOptions = params.type === "选择题";

  return bank.slice(0, count).map((item, index) => {
    const correctOption = item.options.find(
      (option) => option.trim().charAt(0).toUpperCase() === item.answer.toUpperCase(),
    );
    return {
      id: `mock_${index}_${Math.random().toString(36).slice(2, 6)}`,
      type: params.type,
      stem: item.stem,
      options: wantsOptions ? item.options : undefined,
      answer: wantsOptions ? item.answer : (correctOption?.replace(/^[A-DＡ-Ｄ][\.、．:：\s]+/, "") ?? item.answer),
      explanation: item.explanation,
      knowledge: item.knowledge,
    };
  });
}

/** 常见 LaTeX 命令（用于判断反斜杠是公式而不是 JSON 的换行/制表等转义） */
const LATEX_COMMANDS = new Set(
  (
    "frac dfrac tfrac sqrt sum prod int iint iiint oint lim limsup liminf infty alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi omicron pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega " +
    "Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega " +
    "sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln lg exp max min sup inf det dim ker deg gcd " +
    "left right big bigg Big Bigg langle rangle lfloor rfloor lceil rceil " +
    "cdot cdots ldots dots times div pm mp ast star circ bullet oplus otimes " +
    "leq le geq ge neq ne approx equiv sim simeq cong propto parallel perp in notin ni subset subseteq supset supseteq cup cap emptyset varnothing forall exists nexists " +
    "to rightarrow leftarrow leftrightarrow Rightarrow Leftarrow Leftrightarrow mapsto longrightarrow longleftarrow uparrow downarrow " +
    "therefore because angle triangle triangleq square Box " +
    "overline underline overbrace underbrace hat widehat bar overline vec tilde widetilde dot ddot overrightarrow " +
    "mathbb mathbf mathrm mathit mathcal mathscr mathfrak mathsf mathtt text textbf textit textrm texttt operatorname " +
    "begin end matrix pmatrix bmatrix vmatrix Vmatrix cases aligned array " +
    "quad qquad hspace vspace phantom hfill newline " +
    "displaystyle textstyle scriptstyle limits nolimits stackrel overset underset binom choose "
  ).split(/\s+/).filter(Boolean),
);

/**
 * 修复模型输出里未转义的 LaTeX 反斜杠。
 * 例如 "\frac" 在 JSON 中会被误解为换页符 + "rac"，这里把它还原成字面量 "\frac"。
 * 已经正确转义成 "\\frac" 的内容不会重复处理；\n、\t 等正常 JSON 转义也会保留。
 */
function repairEscapes(text: string) {
  return (
    text
      .replace(/(?<!\\)\\([A-Za-z]+)/g, (match, word: string) => {
        const first = word[0].toLowerCase();
        const couldBeJsonEscape = ["b", "f", "n", "r", "t"].includes(first);
        if (!couldBeJsonEscape) return `\\${match}`;
        if (LATEX_COMMANDS.has(word)) return `\\${match}`;
        // 例如 "\nnext" 是正常的换行转义，不是 LaTeX 命令，保持原样
        return match;
      })
      .replace(/(?<!\\)\\(?!["\\/bfnrtu])/g, "\\\\")
  );
}

function tryParse(text: string): unknown {
  try {
    return JSON.parse(repairEscapes(text));
  } catch {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }
}

export function parseQuestions(raw: string): PracticeQuestion[] {
  const cleaned = raw
    .replace(/^\uFEFF/, "")
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim();

  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  const candidate = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  let parsed = tryParse(candidate);

  if (parsed === null) parsed = tryParse(cleaned);

  if (parsed && !Array.isArray(parsed) && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const inner = record.questions ?? record.data ?? record.items;
    if (Array.isArray(inner)) parsed = inner;
  }

  // 兜底：逐个对象抽取，应对整体 JSON 仍被截断的情况
  if (!Array.isArray(parsed)) {
    const objects: unknown[] = [];
    const matches = candidate.match(/\{[\s\S]*?\}(?=\s*[,\]])/g);
    if (matches) {
      for (const chunk of matches) {
        const item = tryParse(chunk);
        if (item && typeof item === "object") objects.push(item);
      }
    }
    parsed = objects;
  }

  if (!Array.isArray(parsed)) return [];

  const results: PracticeQuestion[] = [];

  parsed.forEach((item, index) => {
    const record = item as Record<string, unknown>;
    const stem = typeof record.stem === "string" ? record.stem.trim() : "";
    if (!stem) return;

    const options = Array.isArray(record.options)
      ? record.options.filter((option): option is string => typeof option === "string")
      : [];

    results.push({
      id: `q_${index}_${Math.random().toString(36).slice(2, 6)}`,
      type: typeof record.type === "string" ? record.type : "题目",
      stem,
      options: options.length ? options : undefined,
      answer: typeof record.answer === "string" ? record.answer : "（未提供）",
      explanation:
        typeof record.explanation === "string" ? record.explanation : "（未提供解析）",
      knowledge: typeof record.knowledge === "string" ? record.knowledge : undefined,
    });
  });

  return results;
}
