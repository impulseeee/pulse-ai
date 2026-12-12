import {readFile,writeFile,mkdir} from "node:fs/promises";
import {collect, feeds} from "../src/feeds.ts";
import {day, distinct} from "../src/news.ts";

const start=Date.now();
const previous=JSON.parse(await readFile("seed.json","utf8"));
const site=process.env.PAGES_URL || "https://impulseeee.github.io/pulse-ai/";
async function lastPublished(){
  try{
    const res=await fetch(new URL("news.json?t="+start,site),{signal:AbortSignal.timeout(12000)});
    if(!res.ok) throw Error(String(res.status));
    const {stories,updated}=await res.json();
    if(Array.isArray(stories)&&Number.isFinite(updated)){
      previous.stories.unshift(...stories);
      previous.updated=Math.max(previous.updated,updated);
    }
  }catch(err){console.warn("No prior deployment available:",err.message)}
}
const active=[];
const [_,...batches]=await Promise.all([lastPublished(),...Object.keys(feeds).map(async source=>{
  try{
    const items=await collect(source);
    if(items.length)active.push(source);
    console.log(source,items.length);
    return items;
  }catch(err){
    console.warn(source,err.message);
    return [];
  }
})]);
const valid=s=>s&&typeof s.title==="string"&&typeof s.summary==="string"&&typeof s.url==="string"
  &&Object.hasOwn(feeds,s.source)&&/^https?:\/\//.test(s.url)&&Number.isFinite(s.time)
  &&s.time>start-7*day&&s.time<=Date.now()+30000;
const stories=distinct([...batches.flat(),...previous.stories].filter(valid).sort((a,b)=>b.time-a.time)).slice(0,650);
if(!stories.length || (!active.length&&process.env.GITHUB_EVENT_NAME==="schedule"))throw Error("No feed available, retaining current site");
const data={updated:active.length?Date.now():previous.updated,active:active.sort(),stories};
await mkdir("dist",{recursive:true});
await writeFile("dist/news.json",JSON.stringify(data));
console.log(stories.length,"unique stories",stories[0].title);
