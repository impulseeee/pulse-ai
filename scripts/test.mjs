import {test} from "node:test";
import assert from "node:assert/strict";
import {parse} from "../src/feeds.ts";
import {distinct,rank,ymd} from "../src/news.ts";
const now=Date.parse("2026-12-12T04:00:00+08:00");
function story(title,url="https://example.org/news"){
 return "<item><title>"+title+"</title><link>"+url+"</link><pubDate>"+new Date(now-1000).toUTCString()+"</pubDate><description>&lt;p&gt;AI &amp; ML&lt;/p&gt;</description></item>";
}
test("RSS is sanitized, time-filtered and restricted to relevant headlines",()=>{
 const entries=parse("IT之家",story("AI 新品")+story("体育动态")+story("AI","javascript:alert(1)"),now);
 assert.equal(entries.length,1);
 assert.equal(entries[0].summary,"AI & ML");
 assert.equal(ymd(entries[0].time),"2026-12-12");
 assert.equal(parse("IT之家",story("AI"),now+8*86400000).length,0);
});
test("Deduplicate by headline or URL before ranking",()=>{
 const entries=parse("IT之家",story("AI 新品")+story("AI 新品！","https://example.org/2")+story("AI 计划"),now);
 assert.equal(distinct(entries).length,1);
 assert.equal(rank(distinct(entries)).rows[0].title,"AI 新品");
});
