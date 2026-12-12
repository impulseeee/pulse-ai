import {readFile,writeFile,copyFile} from "node:fs/promises";
import {build} from "esbuild";
import {rank,day,ymd} from "../src/news.ts";

const site=process.env.PAGES_URL||"https://impulseeee.github.io/pulse-ai/";
const data=JSON.parse(await readFile("dist/news.json","utf8"));
const {stories,updated}=data;
await build({entryPoints:["src/main.tsx"],outfile:"dist/app.js",bundle:true,jsx:"automatic",minify:true,target:"es2021",define:{"process.env.NODE_ENV":'"production"'}});
for(const name of ["favicon.svg","wave.png"])await copyFile("public/"+name,"dist/"+name);
await copyFile("src/globals.css","dist/style.css");
const init=JSON.stringify({...data,stories:stories.slice(0,100)}).replaceAll("<","\\u003c");
await writeFile("dist/index.html",`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>脉冲 AI · AI 热点雷达</title>
<meta name="description" content="实时追踪 AI 资讯，发现热门话题，订阅每日简报。">
<link rel="icon" href="./favicon.svg">
<link rel="alternate" type="application/rss+xml" title="脉冲 AI 实时资讯" href="./feed.xml">
<link rel="alternate" type="application/rss+xml" title="脉冲 AI 每日简报" href="./daily.xml">
<link rel="stylesheet" href="./style.css"><script defer src="./app.js"></script>
</head><body><div id="root"><noscript>请启用 JavaScript 或订阅 <a href="./feed.xml">资讯 RSS</a>。</noscript></div>
<script id="initial" type="application/json">${init}</script></body></html>`);
const escape=str=>str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const format=t=>new Date(t).toUTCString();
async function rss(filename,name,list){
  const body=list.map(item=>`<item><title>${escape(item.title)}</title>
    <link>${escape(item.url)}</link><guid isPermaLink="false">${escape(item.id||item.url)}</guid>
    <pubDate>${format(item.time)}</pubDate><description>${escape(item.description)}</description></item>`).join("\n");
  await writeFile("dist/"+filename,`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>脉冲 AI · ${name}</title><link>${escape(site)}</link>
<atom:link href="${escape(site+filename)}" rel="self" type="application/rss+xml"/>
<description>AI 热点雷达 · ${name}</description><language>zh-CN</language>
<lastBuildDate>${format(updated)}</lastBuildDate>${body}</channel></rss>`);
}
await rss("feed.xml","实时资讯",stories.slice(0,80).map(s=>({...s,description:escape(s.source+" · "+s.summary)})));
const daily=[];
for(let i=0;i<7;i++){
  const date=ymd(Date.now()-i*day), time=Date.parse(date+"T09:00:00+08:00");
  if(time>Date.now())continue;
  const top=rank(stories.filter(s=>s.time<=time&&s.time>time-day)).rows.slice(0,5);
  if(top.length)daily.push({title:date+" AI 热点简报",time,url:site+"#daily",id:site+"daily/"+date,description:"<ol>"+top.map(s=>`<li><a href="${escape(s.url)}">${escape(s.title)}</a> · ${escape(s.source)}</li>`).join("")+"</ol>"});
}
await rss("daily.xml","每日简报",daily);
