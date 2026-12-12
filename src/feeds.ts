export type Story = {
  url: string;
  time: number;
  title: string;
  summary: string;
  source: string;
};
export const feeds: Record<string, string> = {
  IT之家: "https://www.ithome.com/rss/",
  爱范儿: "https://www.ifanr.com/feed",
  AIbase: "https://www.aibase.com/zh/news",
  OpenAI: "https://openai.com/news/rss.xml",
  DeepMind: "https://deepmind.google/blog/rss.xml",
  TechCrunch: "https://techcrunch.com/category/artificial-intelligence/feed/",
};
const ai =
  /(?:^|[^a-z])ai(?:[^a-z]|$)|智能体|人工智能|大模型|智谱|生成式|推理模型|算力|神经网络|深度学习|机器学习|具身智能|文生图|机器人|大语言模型|千问|豆包|多模态|通义|混元|文心|智能助手|智驾大模型|人形机器人|deepseek|chatgpt|openai|gpt[-‑\d ]|gemini|anthropic|claude|grok\b|copilot|codex|cursor|agent\b|kimi\b|llama\b|qwen|minimax|mistral|deepmind|midjourney|hugging face|llm\b|openclaw/i;
function plain(str: string) {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, n: string) => {
      const v = n.startsWith("x") ? parseInt(n.slice(1), 16) : Number(n);
      return v > 0 && v < 1114112 ? String.fromCodePoint(v) : " ";
    })
    .replace(/&nbsp;|<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function parse(source: string, xml: string, now = Date.now()) {
  const data: Story[] = [];
  function add(title: string, summary: string, url: string, date: string) {
    const time = Date.parse(date);
    title = plain(title);
    if (
      !time ||
      time > now + 30000 ||
      time < now - 7 * 86400000 ||
      !title ||
      title.length > 240
    )
      return;
    if ((source === "IT之家" || source === "爱范儿") && !ai.test(title)) return;
    let link: URL;
    try {
      link = new URL(plain(url));
    } catch {
      return;
    }
    if (!/^https?:$/.test(link.protocol)) return;
    for (const param of Array.from(link.searchParams.keys()))
      if (param.startsWith("utm_")) link.searchParams.delete(param);
    summary = plain(summary)
      .split("#欢迎关注")[0]
      .replace(/^IT之家\s*\d+\s*月\s*\d+\s*日消息[，,]\s*/, "")
      .trim();
    const max = /[\u4e00-\u9fff]/.test(summary) ? 105 : 220;
    if (summary.length > max) {
      const cut = summary.slice(0, max).replace(/[\s，、,;；]+$/, "");
      const stop = Math.max(
        cut.lastIndexOf("。"),
        cut.lastIndexOf("！"),
        cut.lastIndexOf("？"),
      );
      summary = stop >= 46 ? cut.slice(0, stop + 1) : cut + "…";
    }
    data.push({
      url: link.href,
      title,
      time,
      summary: summary === title ? "" : summary,
      source,
    });
  }
  if (source === "AIbase") {
    for (const [, escaped] of xml.matchAll(
      /self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g,
    )) {
      if (!escaped.includes("initialArticles")) continue;
      try {
        const parts = JSON.parse(escaped).split('"initialArticles":[');
        if (parts.length < 2) continue;
        for (const entry of parts[1].split(/\},(?=\{"Id":)/).slice(0, 30)) {
          const obj = JSON.parse(
            entry.slice(0, entry.indexOf(',"tags":')) + "}",
          );
          const date = entry.match(/"addtime":"([^"]+)"/)?.[1];
          if (date && obj.Id)
            add(
              obj.title,
              obj.description || "",
              "https://www.aibase.com/zh/news/" + obj.Id,
              date.replace(" ", "T") + "+08:00",
            );
        }
      } catch {
        continue;
      }
    }
  } else {
    for (const item of xml.split(/<item(?:\s[^>]*)?>/).slice(1, 101)) {
      const get = (name: string) =>
        item.split("<" + name + ">")[1]?.split("</" + name + ">")[0] || "";
      add(get("title"), get("description"), get("link"), get("pubDate"));
    }
  }
  return data;
}
export async function collect(source: string) {
  const response = await fetch(feeds[source], {
    signal: AbortSignal.timeout(6500),
    headers: { Accept: "application/rss+xml, application/xml, text/html, */*" },
  });
  if (!response.ok) throw Error(String(response.status));
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > 4000000) throw Error("Oversized feed");
  const raw =
    bytes[0] === 31 && bytes[1] === 139
      ? await new Response(
          new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream("gzip")),
        ).text()
      : new TextDecoder().decode(bytes);
  return parse(source, raw);
}
