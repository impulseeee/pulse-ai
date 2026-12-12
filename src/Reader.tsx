"use client";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellRing,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  Flame,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  categories,
  category,
  contains,
  day,
  distinct,
  hm,
  label,
  rank,
  ymd,
} from "./news";
import type { Story } from "./feeds";

type Data = { stories: Story[]; updated: number; active: string[] };
const tabs = ["实时资讯", "每日简报", "我的收藏"];
const badges: Record<string, string> = {
  IT之家: "IT",
  爱范儿: "爱",
  AIbase: "A",
  TechCrunch: "TC",
  OpenAI: "O",
  DeepMind: "D",
};
const all = "全部";
function get<T>(key: string, def: T): T {
  try {
    return JSON.parse(localStorage.getItem("pulse-ai:"+key) || "null") ?? def;
  } catch {
    return def;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem("pulse-ai:"+key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
function Sidebar({
  list,
  search,
  refresh,
  busy,
}: {
  list: Story[];
  search: (q: string) => void;
  refresh: () => void;
  busy: boolean;
}) {
  const { rows, topics } = rank(list);
  return (
    <aside>
      <section className="box">
        <h2 title="综合近期话题报道次数、来源数量和发布时间，优先展示不同话题">
          <Flame className="flame" strokeWidth={1.4} fill="currentColor" />
          24 小时热榜
          <button className="icon push" aria-label="刷新热榜" onClick={refresh}>
            <RefreshCw className={busy ? "spin" : ""} />
          </button>
        </h2>
        <ol>
          {rows.slice(0, 5).map((s, i) => (
            <li key={s.url}>
              <b>{i + 1}</b>
              <a href={s.url} target="_blank" rel="noreferrer" title={s.title}>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
        {!rows.length && <p>近 24 小时暂无新报道</p>}
      </section>
      {!!topics.length && (
        <section className="box topics">
          <h2>热门话题</h2>
          <div>
            {topics.map((t) => (
              <button key={t} onClick={() => search(t)}>
                # {t}
              </button>
            ))}
          </div>
        </section>
      )}
    </aside>
  );
}
function Entry({
  s,
  marked,
  onSave,
  share,
  now,
}: {
  s: Story;
  marked: boolean;
  onSave: () => void;
  share: () => void;
  now: number;
}) {
  const stamp = ymd(s.time);
  return (
    <article>
      <time title={stamp + " " + hm(s.time) + " 北京时间"}>
        {hm(s.time)}
        {ymd(now) !== stamp && (
          <small>{ymd(now - day) === stamp ? "昨天" : stamp.slice(5)}</small>
        )}
      </time>
      <div className="copy">
        <a href={s.url} target="_blank" rel="noreferrer">
          <h3>{s.title}</h3>
          {s.summary && <p>{s.summary}</p>}
        </a>
        <div className="meta">
          <i data-source={s.source}>{badges[s.source]}</i>
          {s.source}
          <span>{category(s)}</span>
          <button
            className={"icon push " + (marked ? "selected" : "")}
            aria-label={marked ? "取消收藏" : "收藏"}
            title={marked ? "取消收藏" : "收藏"}
            onClick={onSave}
          >
            <Bookmark fill={marked ? "currentColor" : "none"} />
          </button>
          <button
            className="icon"
            title="分享原文"
            aria-label="分享原文"
            onClick={share}
          >
            <Share2 />
          </button>
        </div>
      </div>
    </article>
  );
}
export default function Reader({ initial, at }: { initial: Data; at: number }) {
  const [data, setData] = useState<Data>(initial);
  const [tab, setTab] = useState(location.hash==="#daily" ? 1 : 0),
    [cat, setCat] = useState(all),
    [query, setQuery] = useState(""),
    [source, setSource] = useState(all),
    [hours, setHours] = useState(0);
  const [marks, setMarks] = useState<Story[]>([]),
    [limit, setLimit] = useState(15),
    [busy, setBusy] = useState(true),
    [now, setNow] = useState(at);
  const [pickedDay, setPickedDay] = useState(""),
    [note, setNote] = useState(""),
    [chosen, setChosen] = useState<string[]>([]),
    [draft, setDraft] = useState<string[]>([]),
    [error, setError] = useState("");
  const search = useRef<HTMLInputElement>(null),
    filter = useRef<HTMLDialogElement>(null),
    subscribe = useRef<HTMLDialogElement>(null);
  const pending = useRef(false),
    timer = useRef(0),
    last = useRef(0);
  function message(v: string) {
    setNote(v);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNote(""), 2900);
  }
  async function refresh(manual = false) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const res = await fetch("./news.json?t="+Math.floor(Date.now()/60000), { cache: "no-store" });
      if (!res.ok) throw Error();
      const next: Data = await res.json();
      if (!next.stories?.length) throw Error();
      const seen = get<string[]>("seenUrls", []),
        prev = get<number>("seen", 0),
        selected = get<string[]>("subscriptions", []);
      next.stories = distinct(next.stories);
      setData((d) => (next.updated < d.updated ? { ...d, active: [] } : next));
      setNow(Date.now());
      last.current = Date.now();
      const latest = next.stories[0].time;
      const fresh = next.stories.filter(
        (s) =>
          (seen.length
            ? !seen.includes(s.url) && s.time > Date.now() - day
            : s.time > prev) && selected.includes(category(s)),
      );
      if (next.active.length) {
        save("seen", Math.max(prev, latest));
        save(
          "seenUrls",
          next.stories.map((s) => s.url),
        );
      }
      if (!next.active.length) {
        if (manual) message("暂时无法同步，正在显示缓存");
        return;
      }
      if (manual)
        message(
          latest > prev && prev ? "已获取新资讯" : "已检查，暂无更多新资讯",
        );
      if (
        prev &&
        fresh.length &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          const n = new Notification(
            "脉冲 AI · " + fresh.length + " 条新资讯",
            {
              body: fresh[0].title,
              tag: "pulse-updates",
              icon: "./favicon.svg",
            },
          );
          n.onclick = () => {
            window.focus();
            reset(0);
            n.close();
          };
        } catch {
          message("有新资讯，当前浏览器未能发送通知");
        }
      }
    } catch {
      setData((d) => ({ ...d, active: [] }));
      if (manual) message("网络异常，保留上一次的资讯");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    setMarks(get("marks", []));
    setNow(Date.now());
    if ("Notification" in window && Notification.permission === "granted")
      setChosen(get("subscriptions", []));
    void refresh();
    const task = setInterval(() => void refresh(), 300000);
    const tick = setInterval(() => setNow(Date.now()), 30000);
    function resume() {
      if (
        document.visibilityState === "visible" &&
        Date.now() - last.current >= 300000
      )
        void refresh();
    }
    function key(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement !== search.current &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        search.current?.focus();
      }
    }
    document.addEventListener("visibilitychange", resume);
    document.addEventListener("keydown", key);
    return () => {
      clearInterval(task);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", resume);
      document.removeEventListener("keydown", key);
    };
  }, []);
  function clear() {
    setCat(all);
    setSource(all);
    setHours(0);
    setQuery("");
    setLimit(15);
  }
  function reset(t: number, q = "") {
    clear();
    setPickedDay("");
    setTab(t);
    history.replaceState(null,"",t===1?"#daily":location.pathname+location.search);
    setQuery(q);
    window.scrollTo(0, 0);
  }
  function mark(s: Story, yes: boolean) {
    const updated = yes
      ? marks.filter((item) => item.url !== s.url)
      : [s, ...marks];
    if (save("marks", updated)) {
      setMarks(updated);
      message(yes ? "已取消收藏" : "已保存到我的收藏");
    } else message("无法保存，请检查浏览器的存储权限");
  }
  async function share(s: Story) {
    try {
      if (navigator.share) {
        await navigator.share({ title: s.title, url: s.url });
        return;
      }
      await navigator.clipboard.writeText(s.url);
      message("原文链接已复制");
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        window.prompt("复制原文链接", s.url);
    }
  }
  async function enable() {
    if (!draft.length) {
      setError("请至少选择一个分类");
      return;
    }
    if (!("Notification" in window)) {
      setError("此浏览器不支持桌面通知，请用电脑版 Chrome 或 Edge 访问。");
      return;
    }
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setError("通知权限未开启。请在浏览器的网站设置中允许通知后重试。");
        return;
      }
      const test = new Notification("脉冲 AI · 已开启推送", {
        body: "有新资讯时将在这里提醒你。",
        tag: "pulse-confirm",
      });
      setTimeout(() => test.close(), 5000);
      if (!save("subscriptions", draft)) throw Error();
      save("seen", data.stories[0]?.time || Date.now());
      save(
        "seenUrls",
        data.stories.map((s) => s.url),
      );
      setChosen(draft);
      subscribe.current?.close();
      message("已订阅所选分类");
    } catch {
      setError("无法使用桌面通知，请检查系统设置或更换桌面浏览器。");
    }
  }
  const live = data.active.length > 0 && now - data.updated < 900000;
  const daily = tab === 1,
    saved = tab === 2;
  const dayChoices = Array.from(
    new Set(data.stories.map((s) => ymd(s.time))),
  ).slice(0, 7);
  const date = dayChoices.includes(pickedDay) ? pickedDay : dayChoices[0];
  const brief = rank(
    data.stories.filter((s) => ymd(s.time) === date),
  ).rows.slice(0, 8);
  const base = saved ? marks : daily ? brief : data.stories;
  const filtered = base.filter(
    (s) =>
      (cat === all || category(s) === cat) &&
      (source === all || s.source === source) &&
      (!hours || s.time >= now - hours * 3600000) &&
      contains(s, query),
  );
  const filteredOn = source !== all || hours > 0;
  const recent = data.stories.filter((s) => s.time > now - day);
  return (
    <>
      <header>
        <div className="wrap head">
          <button className="brand" onClick={() => reset(0)}>
            <img src="./favicon.svg" alt="" />
            脉冲 AI
          </button>
          <nav>
            {tabs.map((t, i) => (
              <button
                key={t}
                aria-current={i === tab ? "page" : undefined}
                onClick={() => reset(i)}
              >
                {t}
              </button>
            ))}
          </nav>
          <div className="search">
            <Search />
            <input
              type="search"
              placeholder="搜索资讯"
              aria-label="搜索资讯"
              ref={search}
              value={query}
              onChange={(e) => {
                setLimit(15);
                setQuery(e.target.value);
              }}
            />
            {!query && <kbd>/</kbd>}
          </div>
          <button
            className="primary subscribe"
            onClick={() => {
              setDraft(chosen.length ? chosen : categories.slice(1));
              setError("");
              subscribe.current?.showModal();
            }}
          >
            {chosen.length ? <BellRing /> : <Bell />}
            {chosen.length ? "推送设置" : "订阅推送"}
          </button>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <div>
            <h1>{tab ? tabs[tab] : "AI 热点雷达"}</h1>
            {!tab && (
              <span
                className={live ? "live" : "offline"}
                title={live ? data.active.join("、") : "上次同步的内容"}
              >
                {live ? "LIVE" : busy ? "同步中" : "缓存"}
              </span>
            )}
          </div>
          <div className="when">
            <CalendarDays />
            {label(now)}
            <em />
            <button
              onClick={() => void refresh(true)}
              title="每 5 分钟自动检查，点击立即刷新"
            >
              <RefreshCw className={busy ? "spin" : ""} />
              {ymd(data.updated) !== ymd(now)
                ? ymd(data.updated).slice(5) + " "
                : ""}
              {hm(data.updated)} 更新
            </button>
          </div>
        </section>
        <div className="layout">
          <section className="feed">
            {daily ? (
              <div className="brief">
                <strong>当日要闻精选</strong>
                <label>
                  <select
                    aria-label="简报日期"
                    value={date}
                    onChange={(e) => {
                      setPickedDay(e.target.value);
                      clear();
                    }}
                  >
                    {dayChoices.map((day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </label>
              </div>
            ) : (
              <div className="toolbar">
                <div className="cats">
                  {categories.map((c) => (
                    <button
                      key={c}
                      aria-pressed={c === cat}
                      onClick={() => {
                        setCat(c);
                        setLimit(15);
                      }}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <button
                  className={"filter " + (filteredOn ? "selected" : "")}
                  onClick={() => filter.current?.showModal()}
                >
                  <SlidersHorizontal />
                  筛选
                </button>
              </div>
            )}
            {(query || filteredOn) && (
              <div className="result">
                {filtered.length} 条结果 {source !== all && " · " + source}{" "}
                {hours > 0 && " · 近 " + hours + " 小时"}
                <button onClick={clear}>清除条件</button>
              </div>
            )}
            {filtered.slice(0, limit).map((s) => {
              const yes = marks.some((item) => s.url === item.url);
              return (
                <Entry
                  key={s.url}
                  s={s}
                  marked={yes}
                  onSave={() => mark(s, yes)}
                  share={() => void share(s)}
                  now={now}
                />
              );
            })}
            {!filtered.length && (
              <div className="empty">
                {saved && !marks.length
                  ? "还没有收藏，点击资讯下方的书签即可保存在本机。"
                  : "没有符合条件的资讯"}
                <button
                  onClick={() => (saved && !marks.length ? reset(0) : clear())}
                >
                  {saved && !marks.length ? "浏览实时资讯" : "清除条件"}
                </button>
              </div>
            )}
            {filtered.length > limit && (
              <button className="more" onClick={() => setLimit(limit + 15)}>
                加载更多
                <ChevronDown />
              </button>
            )}
          </section>
          <Sidebar
            list={recent}
            search={(t) => reset(0, t)}
            refresh={() => void refresh(true)}
            busy={busy}
          />
        </div>
        <footer>
          北京时间 · 每 5 分钟检查更新 ·{" "}
          {live
            ? data.active.length + " 个来源同步成功"
            : "正在显示上次同步的资讯"}
          <br />
          热榜综合话题报道数、来源数和发布时间排序，点击标题查看原文。
          <br/><a href="./feed.xml">资讯 RSS</a> · <a href="./daily.xml">简报 RSS</a> · <a href="https://github.com/impulseeee/pulse-ai" target="_blank" rel="noreferrer">GitHub</a>
        </footer>
      </main>
      <dialog ref={filter} aria-label="筛选资讯">
        <form
          key={source + hours + tab}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setSource(String(f.get("source")));
            setHours(Number(f.get("hours")));
            setLimit(15);
            filter.current?.close();
          }}
        >
          <h2>
            筛选资讯
            <button
              type="button"
              aria-label="关闭"
              className="icon push"
              onClick={() => filter.current?.close()}
            >
              <X />
            </button>
          </h2>
          <label>
            资讯来源
            <select name="source" defaultValue={source}>
              {Array.from(
                new Set([all, ...base.map((s) => s.source), source]),
              ).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            发布时间
            <select name="hours" defaultValue={hours}>
              <option value="0">全部时间</option>
              {[1, 6, 24, 72].map((n) => (
                <option value={n} key={n}>
                  近 {n} 小时
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.form
                  ?.querySelectorAll("select")
                  .forEach((el) => (el.selectedIndex = 0));
              }}
            >
              重置
            </button>
            <button className="primary">应用筛选</button>
          </div>
        </form>
      </dialog>
      <dialog ref={subscribe} aria-label="订阅推送">
        <h2>
          订阅推送
          <button
            aria-label="关闭"
            className="icon push"
            onClick={() => subscribe.current?.close()}
          >
            <X />
          </button>
        </h2>
        <p>
          在此浏览器保持网页打开，每 5
          分钟检查一次更新。有新资讯时合并为一条桌面通知。
        </p>
        <p>关闭网页后可用 RSS 阅读器订阅 <a className="selected" href="./feed.xml" target="_blank">实时资讯</a> 或 <a className="selected" href="./daily.xml" target="_blank">每日简报</a>。</p>
        <strong>关注的分类</strong>
        <div className="options">
          {categories.slice(1).map((c) => (
            <button
              key={c}
              aria-pressed={draft.includes(c)}
              onClick={() =>
                setDraft(
                  draft.includes(c)
                    ? draft.filter((i) => i !== c)
                    : draft.concat(c),
                )
              }
            >
              {draft.includes(c) && <Check />}
              {c}
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {!!chosen.length && (
            <button
              onClick={() => {
                save("subscriptions", []);
                setChosen([]);
                subscribe.current?.close();
                message("已关闭推送");
              }}
            >
              关闭推送
            </button>
          )}
          <button className="primary" onClick={() => void enable()}>
            {chosen.length ? "保存设置" : "开启桌面通知"}
          </button>
        </div>
      </dialog>
      {note && (
        <div className="toast" role="status">
          {note}
        </div>
      )}
    </>
  );
}
