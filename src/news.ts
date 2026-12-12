import type { Story } from "./feeds";
export const categories = [
  "全部",
  "大模型",
  "AI 应用",
  "研究前沿",
  "产业动态",
  "开源",
];
export const day = 86400000;
export function ymd(time: number) {
  return new Date(time + 28800000).toISOString().slice(0, 10);
}
export function hm(time: number) {
  return new Date(time + 28800000).toISOString().slice(11, 16);
}
export function label(t: number) {
  const d = new Date(t + 28800000);
  return (
    d.getUTCMonth() +
    1 +
    "月" +
    d.getUTCDate() +
    "日 星期" +
    "日一二三四五六"[d.getUTCDay()]
  );
}
export function category(s: Story) {
  const t = s.title;
  if (/开源|开放权重|open.source|open.weight|github/i.test(t))
    return categories[5];
  if (
    /研究|论文|科学家|数学|评测|跑分|训练方法|research|benchmark|dataset|算法|神经|大学|学术/i.test(
      t,
    ) ||
    s.source === "DeepMind"
  )
    return categories[3];
  if (
    /融资|上市|营收|亿美|裁员|公司|成本|离职|收购|投资|合伙|芯片|英伟达|就业|监管|政策|nvidia|funding|raises|ipo\b|billion|startup|acquire|court/i.test(
      t,
    )
  )
    return categories[4];
  if (
    /模型|多模态|gpt[-‑ ]?\d|llm|qwen|deepseek|claude [\dsoh]|gemini \d|model|推理能力|大语言/i.test(
      t,
    )
  )
    return categories[1];
  if (
    /工具|上线|功能|手机|助手|应用|智能体|app\b|智能眼镜|机器人|编程|chatgpt|codex|agent|copilot|robot|cursor|可用|耳机|插件|浏览器/i.test(
      t,
    )
  )
    return categories[2];
  return categories[4];
}
export function distinct(stories: Story[]) {
  const keys = new Set<string>();
  return stories.filter((s) => {
    const key = s.title.toLowerCase().replace(/[\s\p{P}]/gu, "");
    if (keys.has(key) || keys.has(s.url)) return false;
    keys.add(key);
    keys.add(s.url);
    return true;
  });
}
const subjects = [
  "GPT",
  "OpenAI",
  "Gemini",
  "DeepSeek",
  "Claude",
  "ChatGPT",
  "Anthropic",
  "智能体",
  "机器人",
  "多模态",
  "大模型",
  "芯片",
  "编程",
  "英伟达",
  "开源",
  "豆包",
  "谷歌",
  "融资",
  "推理",
  "阿里",
  "千问",
  "苹果",
  "Codex",
  "百度",
  "算力",
  "训练",
  "生成式",
  "腾讯",
  "字节",
  "Kimi",
  "AI 安全",
  "AI 视频",
  "Agent",
  "Meta",
  "Google",
  "Nvidia",
  "Grok",
  "微软",
  "研究",
  "模型",
  "AI 硬件",
  "DeepMind",
];
export function contains(s: Story, q: string) {
  return [s.title, s.summary, s.source, category(s)]
    .join(" ")
    .toLowerCase()
    .replace(/\s/g, "")
    .includes(q.toLowerCase().replace(/\s/g, ""));
}
export function rank(list: Story[]) {
  const groups = subjects
    .map((tag) => {
      const rows = list.filter((s) =>
        s.title.toLowerCase().includes(tag.toLowerCase()),
      );
      return {
        tag,
        rows,
        weight: rows.length + new Set(rows.map((r) => r.source)).size * 2,
      };
    })
    .filter((g) => g.rows.length)
    .sort((a, b) => b.weight - a.weight);
  const rows = list
    .map((s, i) => {
      const matches = groups.filter((g) => g.rows.includes(s));
      const weight = matches[0]?.weight || 0;
      return {
        s,
        main: matches[0]?.tag || category(s),
        score:
          Math.log2(1 + weight) +
          3 * (1 - i / list.length) +
          Number(/发布|推出|开源|首款|突破|上线|introducing/i.test(s.title)),
      };
    })
    .sort((a, b) => b.score - a.score);
  const ordered: Story[] = [];
  const seen = new Set<string>();
  for (const row of rows)
    if (!seen.has(row.main)) {
      seen.add(row.main);
      ordered.push(row.s);
    }
  return {
    rows: ordered.concat(
      rows.map((r) => r.s).filter((s) => !ordered.includes(s)),
    ),
    topics: groups.map((g) => g.tag).slice(0, 8),
  };
}
