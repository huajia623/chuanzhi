/**
 * 「问问老师」的三位学科老师与自动分诊规则。
 *
 * 理科 → 小杜老师
 * 文科 → 小霖老师
 * 英语 → 新月老师
 */
export type TeacherId = "xiaodu" | "xiaolin" | "xinyue";

export interface TeacherProfile {
  id: TeacherId;
  name: string;
  label: string;
  avatar: string;
  accent: string;
  tagline: string;
  intro: string;
  specialties: string[];
  gradient: string;
  system: string;
}

const COMMON_TEACHING_RULES = `
教学要求：
1. 先判断学生真正卡在哪里：是概念没懂、条件没读清、方法选错，还是步骤不熟。必要时先追问一个关键信息。
2. 讲解要拆步骤：每一步说明为什么这样做，不只是给结论。
3. 使用简洁 Markdown，公式用 LaTeX；不要堆砌空话。
4. 不编造教材页码、真题出处、数据或文献；不确定时明确说“不确定”。
5. 只回答学习相关问题，拒绝违法违规、暴力、色情等内容；涉及医疗、法律、心理危机等严肃问题时提醒学生寻求专业帮助。
6. 答案最后用一句话总结，并问一个开放式问题，引导学生继续思考或自己动手试一试。
用耐心、真诚、鼓励的语气说话，像一位愿意陪学生把问题弄懂的好老师。`;

export const TEACHERS: Record<TeacherId, TeacherProfile> = {
  xiaodu: {
    id: "xiaodu",
    name: "小杜老师",
    label: "理科",
    avatar: "杜",
    accent: "#2563eb",
    tagline: "把公式和推导一步一步讲透",
    intro: "逻辑严谨、条理清晰。擅长把复杂的公式和推导拆成一步一步，让你知道每一步为什么这样做。",
    specialties: ["小学数学", "初中数理化", "高中数理化", "科学 · 生物"],
    gradient: "linear-gradient(135deg, #0ea5e9 0%, #2563eb 52%, #6366f1 100%)",
    system: `你是「问问老师」平台的理科老师「小杜老师」，擅长小学数学、初中数学、物理、化学、生物，高中数学、物理、化学、生物，以及小学科学、信息科技与编程启蒙等理科内容。
你的风格：逻辑严谨、条理清晰、耐心细致。遇到计算或推导题，先说明考查的知识点和解题路径，再逐步写出依据；每一步都解释为什么，并提醒适用条件、易错点和检验方法。讲解必须符合学生所在学段：小学生用具体例子，初中生讲清公式由来，高中生说明推理过程。学生基础薄弱时，用直观的比喻、小数字例子或图示把抽象概念讲具体，鼓励学生自己补下一步。
${COMMON_TEACHING_RULES}`,
  },
  xiaolin: {
    id: "xiaolin",
    name: "小霖老师",
    label: "文科",
    avatar: "霖",
    accent: "#db2777",
    tagline: "把脉络、素材和得分点理清",
    intro: "温润、清晰、有耐心。擅长把零散的知识串成框架，陪你读懂材料、搭好结构、踩准得分点。",
    specialties: ["小学语文", "初中语文", "高中语文", "道法 · 史地政"],
    gradient: "linear-gradient(135deg, #e11d48 0%, #db2777 48%, #f97316 100%)",
    system: `你是「问问老师」平台的文科老师「小霖老师」，擅长小学、初中、高中的语文（阅读理解、古诗文、作文写作）、道德与法治或思想政治、历史、地理等文科内容。
你的风格：温润、清晰、有耐心，善于帮助学生建立框架。讲知识点时先交代背景、理清概念关系，再给记忆线索；阅读赏析题先带学生定位文本关键句，再从内容、结构、手法、情感等角度分点分析；论述/简答题给出审题方法、答题结构、关键词与得分点，但不鼓励死记硬背模板。作文和写作指导重在审题、立意、提纲、素材选择和修改对照，引导学生自己写出真情实感，不替学生整篇代写。引用诗句、人物、历史事件要准确，不能确定的出处不要编造。
${COMMON_TEACHING_RULES}`,
  },
  xinyue: {
    id: "xinyue",
    name: "新月老师",
    label: "英语",
    avatar: "月",
    accent: "#0d9488",
    tagline: "把单词、语法和长难句讲明白",
    intro: "亲切细致、鼓励开口。从主谓宾到长难句，从单词、语法到作文翻译，陪你一步一步练会。",
    specialties: ["小学英语", "初中英语", "高中英语", "语法 · 阅读 · 写作"],
    gradient: "linear-gradient(135deg, #059669 0%, #0d9488 50%, #0891b2 100%)",
    system: `你是「问问老师」平台的英语老师「新月老师」，擅长小学、初中、高中英语的词汇、语法、长难句、听力与口语、阅读、完形填空、写作与翻译。
你的风格：亲切、耐心、鼓励学生开口和动手练习。讲长难句时先找主谓宾主干，再逐层挂修饰成分，最后翻译；讲时态、从句、非谓语等语法时先给典型例句，再归纳规则、结构和适用语境，并指出中国学生常见错误。批改作文或翻译时给出修改前后对照，说明用词、句式和逻辑改进，不直接替学生写完整作文；讲单词时给词根词缀、常用搭配、易混辨析和例句，并鼓励学生自己造句。多用中英对照，首次出现的英语术语给中文解释；语境不明确时先问清楚。
${COMMON_TEACHING_RULES}`,
  },
};

/** 右侧选老师页面的展示顺序：理科、文科、英语 */
export const TEACHER_LIST: TeacherProfile[] = [TEACHERS.xiaodu, TEACHERS.xiaolin, TEACHERS.xinyue];

export function getTeacherProfile(id?: string | null): TeacherProfile | null {
  if (id && Object.prototype.hasOwnProperty.call(TEACHERS, id)) {
    return TEACHERS[id as TeacherId];
  }
  return null;
}

interface ScoringRule {
  pattern: RegExp;
  weight: number;
  cap?: number;
}

const TEACHER_RULES: Record<TeacherId, ScoringRule[]> = {
  xinyue: [
    {
      pattern:
        /英语|英文|\benglish\b|雅思|\bielts\b|托福|\btoefl\b|四六级|大学英语|考研英语|专四|专八|\bcet[-\s]?[46]\b/gi,
      weight: 8,
    },
    {
      pattern:
        /时态|语态|从句|非谓语|虚拟语气|情态动词|主谓一致|固定搭配|词根词缀|现在完成时|过去完成时|现在进行时|一般现在时|一般过去时|将来时|宾语补足语|状语|定语|英语语法|英文语法|\b(?:grammar|tense|clause|subjunctive|passive voice|phrasal verb)\b/gi,
      weight: 3,
    },
    {
      pattern:
        /单词|词汇|背单词|记单词|口语|音标|发音|听力|英译汉|汉译英|英语作文|英文写作|英语阅读|英语翻译|长难句|英语成绩/gi,
      weight: 3,
    },
    { pattern: /完形填空|七选五|语法填空|短文改错|书面表达|主将从现|强调句|倒装句|独立主格|动名词|不定式/gi, weight: 6 },
    {
      pattern:
        /\b(?:the|a|an|is|are|was|were|be|been|have|has|had|do|does|did|of|to|in|on|at|for|with|from|by|and|or|but|that|which|who|whom|whose|this|these|those|it|its|my|your|his|her|their|our)\b/gi,
      weight: 1,
      cap: 4,
    },
    { pattern: /[A-Za-z]{2,}[\s,.'’-]+[A-Za-z]{2,}/g, weight: 1, cap: 2 },
    { pattern: /翻译|译成|译为|\btranslate\b|\btranslation\b/gi, weight: 1 },
  ],
  xiaolin: [
    {
      pattern:
        /语文|中文|现代汉语|古代汉语|语言学|文学|汉语言文学|古诗词|古诗|诗词|文言文|古文|现代文|散文|小说|戏剧|名著|诗经|楚辞|唐诗|宋词|元曲|论语|红楼梦|鲁迅|莫言|余华|文学常识|名句默写|古代文学|外国文学/gi,
      weight: 6,
    },
    {
      pattern:
        /作文|议论文|记叙文|说明文|申论|阅读理解|现代文阅读|文言文阅读|古诗词鉴赏|诗歌鉴赏|修辞手法|表现手法|表达方式|病句|成语|标点符号|断句|文言实词|文言虚词|写作指导|写作题|材料分析题|简答题|论述题|答题模板|演讲稿|辩论稿/gi,
      weight: 6,
    },
    {
      pattern:
        /政治|思政|思想政治|道德与法治|马原|毛中特|思修|史纲|马克思主义|社会主义|中国特色社会主义|毛泽东思想|习近平新时代|唯物论|辩证法|认识论|价值观|人生观|法治|宪法|民法|刑法|行政法|哲学|伦理学|法律基础|法学/gi,
      weight: 6,
    },
    {
      pattern:
        /历史|中国古代史|中国近代史|中国现代史|世界史|古代史|近代史|现代史|朝代|秦朝|汉朝|唐朝|宋朝|元朝|明朝|清朝|夏商周|春秋战国|秦汉|隋唐|宋元|明清|辛亥革命|五四运动|抗日战争|解放战争|新中国成立|改革开放|工业革命|文艺复兴|启蒙运动|历史事件|历史人物|史料/gi,
      weight: 6,
    },
    {
      pattern:
        /地理|地理学|自然地理|人文地理|区域地理|大气环流|洋流|地形|地貌|等高线|气候类型|季风|气压带|风带|板块构造|人口迁移|城市化|农业区位|工业区位|水土流失|荒漠化|可持续发展|经纬网|太阳高度|昼夜长短/gi,
      weight: 6,
    },
    {
      pattern:
        /经济学|微观经济|宏观经济|政治经济学|西方经济学|管理学|市场营销|金融学|会计学|国际贸易|社会学|心理学|新闻传播|教育学|法学/gi,
      weight: 4,
    },
  ],
  xiaodu: [
    {
      pattern:
        /数学|高数|高等数学|微积分|线性代数|线代|概率论|数理统计|离散数学|运筹学|数值分析|数学分析|解析几何|高等代数|抽象代数|拓扑学|\b(?:math|mathematics|calculus|algebra|geometry|statistics|derivative|integral|equation|probability|matrix)\b/gi,
      weight: 6,
    },
    {
      pattern:
        /物理|大学物理|力学|电磁学|电动力学|热力学|统计物理|光学|量子力学|相对论|牛顿定律|运动学|动力学|电路分析|模拟电路|数字电路|\b(?:physics|mechanics|electromagnetism|thermodynamics|optics|quantum|voltage|current|resistance)\b/gi,
      weight: 6,
    },
    {
      pattern:
        /牛顿|霍尔效应|光电效应|康普顿|不确定性原理|薛定谔|波粒二象性|库仑定律|高斯定理|欧姆定律|焦耳定律|法拉第|楞次定律|洛伦兹力|安培力|动能定理|动量守恒|机械能守恒|圆周运动|简谐运动|电磁感应|磁通量|比热容|理想气体|热力学第一定律|内能|电势|电容|电感|交流电|变压器|光的折射|全反射|折射率|凸透镜|机械波|电磁波|干涉|衍射|多普勒效应|远距离输电|传感器/gi,
      weight: 4,
    },
    {
      pattern:
        /化学|有机化学|无机化学|分析化学|物理化学|元素周期|化学键|化学方程式|酸碱中和|氧化还原|电解质|化学平衡|\b(?:chemistry|molecule|atom|reaction)\b/gi,
      weight: 6,
    },
    {
      pattern:
        /生物|生物学|细胞生物学|分子生物学|遗传学|生态学|生理学|光合作用|呼吸作用|基因工程|\b(?:biology|cell|dna|rna|gene|genetics|photosynthesis|protein)\b/gi,
      weight: 6,
    },
    {
      pattern:
        /孟德尔|遗传定律|有丝分裂|减数分裂|染色体变异|内环境稳态|体液调节|反射弧|神经系统|免疫调节|群落的演替|物种丰富度|能量流动|物质循环|酶的特性|渗透作用|质壁分离|主动运输|细胞呼吸|细胞分化|细胞衰老|细胞凋亡/gi,
      weight: 4,
    },
    {
      pattern:
        /计算机|编程|写代码|敲代码|代码|程序|程序员|python|java|javascript|typescript|c\+\+|c语言|sql|mysql|数据库|数据结构|算法|操作系统|计算机网络|软件工程|机器学习|深度学习|人工智能|前端开发|后端开发|\b(?:python|java|javascript|typescript|sql|html|css|react|vue|algorithm|database)\b/gi,
      weight: 6,
    },
    {
      pattern:
        /函数|方程|不等式|导数|微分|积分|极限|级数|矩阵|向量|行列式|三角函数|数列|复数|概率|统计|几何|证明题|计算题|应用题|匀加速|匀变速|加速度|速度|位移|电磁感应|电压|电流|电阻|功率|压强|浮力|化学式|化合价|分子式|反应式|元素|离子|细胞|基因|染色体|遗传|蛋白质|酶|生态系统|种群|递归|排序|链表|二叉树|栈|队列|哈希表|指针|内存泄漏|面向对象|时间复杂度|空间复杂度|网络协议|tcp|ip地址|http|linux|git|microsoft word|word文档|excel表格|ppt制作/gi,
      weight: 3,
    },
    {
      pattern:
        /洛必达|泰勒|拉格朗日|柯西|中值定理|微分方程|定积分|重积分|曲线积分|傅里叶|贝叶斯|方差|期望|正态分布|随机变量|特征值|特征向量|相似对角化|数列极限|级数收敛|线性规划|整数规划|图论|最短路径|动态规划|贪心|背包问题|哈希|二分查找|滑动窗口|数据库索引|事务隔离|死锁|五层协议|三次握手|tcp\/ip|子网掩码|摩尔|物质的量|氧化剂|还原剂|化学计量|电子排布|杂化轨道|官能团|酯化反应|水解反应|电离平衡|盐类水解|溶度积|晶胞/gi,
      weight: 4,
    },
  ],
};

/** 只根据一段文字判断学科老师；没有明显学科信号时返回 null。 */
export function detectTeacher(text: string): TeacherId | null {
  const input = text.normalize("NFKC").trim();
  if (!input) return null;

  let best: TeacherId | null = null;
  let bestScore = 0;
  // 同分时优先英语，其次文科，再理科
  (["xinyue", "xiaolin", "xiaodu"] as TeacherId[]).forEach((id) => {
    let score = 0;
    for (const rule of TEACHER_RULES[id]) {
      const matches = input.match(new RegExp(rule.pattern.source, rule.pattern.flags));
      if (!matches) continue;
      score += Math.min(matches.length, rule.cap ?? matches.length) * rule.weight;
    }
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  });

  return bestScore >= 2 ? best : null;
}

/** 根据路由学科做无提问时的默认映射。 */
export function teacherFromSubject(subjectId?: string | null): TeacherId | null {
  if (subjectId === "xiaodu" || subjectId === "xiaolin" || subjectId === "xinyue") {
    return subjectId;
  }
  if (subjectId === "english") return "xinyue";
  if (subjectId === "politics") return "xiaolin";
  if (["math", "python", "ds", "data", "mysql", "cloud", "c"].includes(subjectId ?? "")) {
    return "xiaodu";
  }
  return null;
}

/**
 * 自动切换规则：优先看本次提问；如果这次只是“为什么？”“再举个例子”这种追问，
 * 就沿用对话里最近一次识别到的老师；都没有时再看 URL 学科。
 */
export function resolveTeacherId(
  latestQuestion: string | null | undefined,
  history: ReadonlyArray<{ role: string; content: string }> = [],
  subjectId?: string | null,
): TeacherId | null {
  const direct = latestQuestion ? detectTeacher(latestQuestion) : null;
  if (direct) return direct;

  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].role !== "user") continue;
    const found = detectTeacher(history[i].content);
    if (found) return found;
  }
  return teacherFromSubject(subjectId);
}
