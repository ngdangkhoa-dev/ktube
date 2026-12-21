"use strict";
/* Ktube — familiar video-app UX, local-first data.
   Playback = official YouTube embed + IFrame API. Feed metadata =
   official channel RSS / oEmbed / optional YouTube Data API with the
   user's own key. No ad-blocking, no InnerTube, no yt-dlp, no cookies,
   no downloading, no fake views/durations. All user data is local JSON. */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const MINI = params.has("mini");

/* Own-drawn simple icons (not YouTube assets). */
const P = {
  menu:'<path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/>',
  home:'<path d="M12 3l9 8h-3v9h-4v-6H10v6H6v-9H3z"/>',
  shorts:'<path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5z"/>',
  subs:'<path d="M10 8l6 4-6 4zM4 5h16v2H4zm-2 4h20v11H2z" fill-rule="evenodd"/>',
  library:'<path d="M4 5h2v14H4zm4 0h2v14H8zm3.2.4l2-.6 4.4 13.4-2 .6zM17 5h3v14h-3z"/>',
  history:'<path d="M12 5a7 7 0 1 1-6.3 4H3.5A9 9 0 1 0 12 3v2zm-1 4h2v5l4 2-1 1.7-5-2.7zM3 12l2.5-3L8 12H5.6a5 5 0 1 0 1.4-3.6L5.5 7A7 7 0 1 1 3 12z"/>',
  queue:'<path d="M3 6h13v2H3zm0 5h13v2H3zm0 5h8v2H3zm14-6l7 4-7 4z"/>',
  like:'<path d="M2 21h3V9H2zM22 10c0-1.1-.9-2-2-2h-6.3l1-4.6c.1-.5-.1-1-.4-1.4L13.2 1 6.6 7.6C6.2 8 6 8.5 6 9v10c0 1.1.9 2 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7z"/>',
  dislike:'<path d="M22 3h-3v12h3zM2 14c0 1.1.9 2 2 2h6.3l-1 4.6c-.1.5.1 1 .4 1.4l1.1 1L17.4 16.4c.4-.4.6-.9.6-1.4V5c0-1.1-.9-2-2-2H7c-.8 0-1.5.5-1.8 1.2l-3 7.1c-.1.2-.2.5-.2.7z"/>',
  note:'<path d="M3 17.2V21h3.8L17.9 9.9l-3.8-3.8zM20.7 7.1a1 1 0 0 0 0-1.4l-2.4-2.4a1 1 0 0 0-1.4 0l-1.8 1.8 3.8 3.8z"/>',
  search:'<path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8L20 21.5 21.5 20zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"/>',
  mic:'<path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11z"/>',
  bell:'<path d="M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22zm7-6v-5c0-3.1-1.6-5.6-4.5-6.3V4a2.5 2.5 0 1 0-5 0v.7C6.6 5.4 5 7.9 5 11v5l-2 2v1h18v-1z"/>',
  plus:'<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>',
  x:'<path d="M18.3 5.7L12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z" transform="scale(.92) translate(1,1)"/>',
  dotsV:'<path d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>',
  dotsH:'<path d="M6 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0zm8 0a2 2 0 1 0-4 0 2 2 0 0 0 4 0zm8 0a2 2 0 1 0-4 0 2 2 0 0 0 4 0z"/>',
  share:'<path d="M14 9V5l7 7-7 7v-4.1C7 15 4.5 16.5 3 20c0-7 4-10 11-11z"/>',
  save:'<path d="M17 3H7a2 2 0 0 0-2 2v16l7-3 7 3V5a2 2 0 0 0-2-2zm0 15l-5-2.2L7 18V5h10z"/>',
  clock:'<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 11h-5v-2h3V6h2z" transform="rotate(180 12 12)"/>',
  play:'<path d="M8 5v14l11-7z"/>',
  chevR:'<path d="M9 5l7 7-7 7-1.4-1.4L13.2 12 7.6 6.4z"/>',
  chevL:'<path d="M15 5l-7 7 7 7 1.4-1.4L10.8 12l5.6-5.6z"/>',
  import:'<path d="M11 3h2v9l3.5-3.5L18 10l-6 6-6-6 1.5-1.5L11 12zm-7 14h16v4H4z"/>',
  refresh:'<path d="M17.6 6.4A8 8 0 1 0 20 12h-2a6 6 0 1 1-1.8-4.2L13 11h7V4z"/>',
  moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  gear:'<path d="M19.1 12.9a7.5 7.5 0 0 0 0-1.8l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.6-.9L14.7 3h-4l-.4 2.6a7.6 7.6 0 0 0-1.6.9l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 1.8l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 1.6.9l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 1.6-.9l2.4 1 2-3.4zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>',
  trash:'<path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z"/>',
  external:'<path d="M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2zM14 3v2h3.6l-9.8 9.8 1.4 1.4L19 6.4V10h2V3z"/>',
  theatre:'<path d="M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm1 2v8h16V8z"/>',
  expand:'<path d="M7 14H5v5h5v-2H7zm-2-4h2V7h3V5H5zm12 7h-3v2h5v-5h-2zM14 5v2h3v3h2V5z"/>',
  comment:'<path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2zm0 2v11.6L7.2 16H20V5z"/>',
  shuffle:'<path d="M10.6 9.2L6.4 5H3v2h2.6l3.2 3.2zm3.7 1.6l-1.4 1.4 2.5 2.5H13v2h4.4l1.6 1.6V21h2v-5h-5v2.1l-1.7-1.7zM18.4 5H13v2h2.4l-4.8 4.8 1.4 1.4L17.4 7.8V10h2V5zM6.4 17H3v2h4.4l4.2-4.2-1.4-1.4z"/>',
  check:'<path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/>',
  pauseHist:'<path d="M6 19h4V5H6zm8-14v14h4V5z"/>',
};
const ico = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]||""}</svg>`;

let state = { library:[], queue:[], history:[], notes:{}, subscriptions:[], feedCache:[],
  playlists:[], liked:[], disliked:[], progress:{}, searchHistory:[], metadata:{},
  settings:{ autoplayNext:true, apiKey:"", theme:"dark", pauseHistory:false,
             subsLayout:"grid", guide:"auto", cacheQuotaMb:256, smartRecommend:true } };
let player=null, current=null, saveTimer=null, view="home", chip="all";
let searchResults=null, searchQuery="", searchFilter="all", upFilter="all";
let activePlaylist=null, saveTarget=null, shortPlayerId=null, descOpen=false;
let suggestSel=-1;

const isId=(v)=>/^[A-Za-z0-9_-]{11}$/.test(v||"");
const isChannelId=(v)=>/^UC[A-Za-z0-9_-]{22}$/.test(v||"");
function parseId(input){
  const s=(input||"").trim(); if(isId(s)) return s;
  try{ const u=new URL(s.startsWith("http")?s:"https://"+s);
    if(isId(u.searchParams.get("v"))) return u.searchParams.get("v");
    const p=u.pathname.split("/").filter(Boolean);
    for(let i=0;i<p.length;i++)
      if(["shorts","live","embed","v"].includes(p[i])&&isId(p[i+1])) return p[i+1];
    if(u.hostname.includes("youtu.be")&&isId(p[0])) return p[0];
  }catch(_){}
  return null;
}
function parseChannel(input){
  const s=(input||"").trim();
  if(isChannelId(s)) return {channelId:s,name:s};
  const m=s.match(/channel\/(UC[A-Za-z0-9_-]{22})/);
  if(m) return {channelId:m[1],name:m[1]};
  const h=s.match(/@([A-Za-z0-9._-]+)/);
  if(h) return {handle:"@"+h[1],name:"@"+h[1]};
  return null;
}
const thumb=(id,q="mq")=>`/api/thumb?id=${id}&q=${q}`;
const thumbImg=(id,q="mq")=>`<img alt="" decoding="async" loading="lazy" data-src="${thumb(id,q)}">`;
/* Lazy thumbnails: src is only set near the viewport (rootMargin pre-loads
   a screen ahead so scrolling still feels instant). */
const lazyIO=("IntersectionObserver" in window)?new IntersectionObserver((es)=>{
  for(const e of es) if(e.isIntersecting){
    const img=e.target; lazyIO.unobserve(img);
    if(img.dataset.src){img.src=img.dataset.src;delete img.dataset.src;}
  }},{rootMargin:"900px 0px"}):null;
function observeLazy(root=document){
  root.querySelectorAll("img[data-src]").forEach(img=>{
    if(lazyIO) lazyIO.observe(img);
    else{img.src=img.dataset.src;delete img.dataset.src;}
  });
}
/* Virtual lists: render one batch, append more as the sentinel nears.
   Keeps initial DOM/images small on a 300-video feed. */
function mountVirtual(host,items,makeEl,batch=24){
  host._virtIO?.disconnect(); host.innerHTML="";
  let i=0;
  const sentinel=document.createElement("div");
  sentinel.className="virt-sentinel"; sentinel.setAttribute("aria-hidden","true");
  const more=()=>{
    const frag=document.createDocumentFragment();
    const end=Math.min(items.length,i+batch);
    for(;i<end;i++) frag.append(makeEl(items[i],i));
    host.insertBefore(frag,sentinel);
    observeLazy(host);
    if(i>=items.length){host._virtIO?.disconnect();sentinel.remove();}
  };
  host.append(sentinel); more();
  if(i<items.length&&"IntersectionObserver" in window){
    host._virtIO=new IntersectionObserver((es)=>{
      if(es.some(e=>e.isIntersecting)) more();
    },{rootMargin:"1200px 0px"});
    host._virtIO.observe(sentinel);
  }else if(i<items.length){ while(i<items.length) more(); }
}
/* Hover/focus prefetch (350 ms dwell, respects Save-Data / 2G):
   preconnect + official player API + oEmbed + hq thumb into local cache.
   Never preloads the embed/video itself. */
let playerApiLoading=false;
function loadPlayerApi(){
  if(window.YT?.Player||playerApiLoading) return;
  playerApiLoading=true;
  const sc=document.createElement("script");
  sc.src="https://www.youtube.com/iframe_api"; sc.async=true;
  document.head.append(sc);
}
const prefetched=new Set();
function prefetchWatch(v){
  if(!v||!isId(v.id)||prefetched.has(v.id)) return;
  const conn=navigator.connection;
  if(conn?.saveData||/2g/.test(conn?.effectiveType||"")) return;
  prefetched.add(v.id);
  for(const href of ["https://www.youtube-nocookie.com","https://www.youtube.com"]){
    if(!document.querySelector(`link[rel="preconnect"][href="${href}"]`)){
      const l=document.createElement("link");l.rel="preconnect";l.href=href;
      document.head.append(l);
    }
  }
  loadPlayerApi();
  fetch("/api/oembed?id="+encodeURIComponent(v.id)).catch(()=>{});
  const img=new Image(); img.src=thumb(v.id,"hq");
}
function attachPrefetch(el,v){
  let timer=null;
  const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>prefetchWatch(v),350);};
  const disarm=()=>clearTimeout(timer);
  el.addEventListener("pointerenter",arm);
  el.addEventListener("pointerleave",disarm);
  el.addEventListener("focusin",arm);
  el.addEventListener("focusout",disarm);
}
const fmt=(sec)=>{sec=Math.max(0,Math.floor(sec||0));
  const h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=sec%60;
  return (h?h+":"+String(m).padStart(2,"0"):m)+":"+String(s).padStart(2,"0");};
const ago=(ts)=>{if(!ts)return"";
  const d=(Date.now()-ts)/864e5;
  if(d<1/24) return Math.max(1,Math.floor(d*24*60))+" phút trước";
  if(d<1) return Math.floor(d*24)+" giờ trước";
  if(d<30) return Math.floor(d)+" ngày trước";
  if(d<365) return Math.floor(d/30)+" tháng trước";
  return Math.floor(d/365)+" năm trước";};
const esc=(s)=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const AV_COLORS=["#7b1fa2","#1565c0","#00838f","#2e7d32","#ad1457","#6a1b9a","#4527a0","#00695c","#c62828","#ef6c00"];
const avColor=(name)=>{let h=0;for(const c of String(name||"K"))h=(h*31+c.charCodeAt(0))>>>0;
  return AV_COLORS[h%AV_COLORS.length];};
const avatarHtml=(name,cls="avatar")=>
  `<div class="${cls}" style="background:${avColor(name)}">${esc((name||"K").trim()[0]?.toUpperCase()||"K")}</div>`;
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");
  clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove("show"),2600);}

async function loadState(){
  try{ const j=await (await fetch("/api/state")).json();
    state=Object.assign(state,j);
    state.settings=Object.assign({autoplayNext:true,apiKey:"",theme:"dark",
      pauseHistory:false,subsLayout:"grid",guide:"auto",cacheQuotaMb:256,
      smartRecommend:true},j.settings||{});
    for(const k of ["library","queue","history","subscriptions","feedCache",
                    "playlists","liked","disliked","searchHistory"])
      if(!Array.isArray(state[k])) state[k]=[];
    if(!state.notes||typeof state.notes!=="object") state.notes={};
    if(!state.progress||typeof state.progress!=="object") state.progress={};
    if(!state.metadata||typeof state.metadata!=="object") state.metadata={};
    // Offline metadata: every known video gets a durable local record, so
    // title/channel/description/search survive feed rotation and offline use.
    for(const list of [state.feedCache,state.library,state.history,state.liked,state.queue])
      for(const v of list) rememberMeta(v,false);
    for(const pl of state.playlists) for(const v of pl.items) rememberMeta(v,false);
  }catch(_){ toast("Không đọc được dữ liệu local"); }
  document.body.classList.toggle("light",state.settings.theme==="light");
  $("#themeLbl").textContent=state.settings.theme==="light"?"Sáng":"Tối";
  if(state.settings.guide==="mini") document.body.classList.add("mini-guide");
  if(!state.subscriptions.length&&!state.library.length&&!state.history.length)
    state.subscriptions=[{name:"TED",channelId:"UCsT0YIqwnpJCM-mx7-gSA4Q"},
                         {name:"NASA",channelId:"UCLA_DiR1FfKNvjuUpBHmylQ"}];
  paintIcons(); renderAll(); routeFromHash(true);
}
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(async()=>{
  try{await fetch("/api/state",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(state)});}
  catch(_){toast("Lưu local thất bại — app Rust còn chạy không?");}},250);}
function paintIcons(){
  $$("[data-ico]").forEach(el=>el.innerHTML=ico(el.dataset.ico));
  $("#menuBtn").innerHTML=ico("menu");
  $("#searchLead").innerHTML=ico("search");
  $("#searchClear").innerHTML=ico("x");
  $(".search-go").innerHTML=ico("search");
  $("#voiceBtn").innerHTML=ico("mic");
  $("#mobileSearchBtn").innerHTML=ico("search");
  $(".create-ico").innerHTML=ico("plus");
  $(".bell-ico").innerHTML=ico("bell");
  $("#chipsLeft").innerHTML=ico("chevL"); $("#chipsRight").innerHTML=ico("chevR");
  $("#likeBtn").innerHTML=ico("like"); $("#dislikeBtn").innerHTML=ico("dislike");
  $("#shareBtn").innerHTML=ico("share")+"<span>Chia sẻ</span>";
  $("#saveBtn").innerHTML=ico("save")+"<span>Lưu</span>";
  $("#theatreBtn").innerHTML=ico("theatre");
  $("#watchMenuBtn").innerHTML=ico("dotsH");
  $(".hs-ico").innerHTML=ico("search");
  $("#saveDlgClose").innerHTML=ico("x");
  $("#settingsClose").innerHTML=ico("x");
  $("#importDlgClose").innerHTML=ico("x");
  $("#miniExpand").innerHTML=ico("expand"); $("#miniClose").innerHTML=ico("x");
}


/* ---------- offline metadata + local search/recommendation ---------- */
const META_FIELDS=["id","title","channel","channelId","channelUrl","description","publishedAt","duration"];
function rememberMeta(v,stamp=true){
  if(!v||!isId(v.id)) return null;
  const old=state.metadata[v.id]||{};
  const rec={...old};
  for(const k of META_FIELDS) if(v[k]!=null&&v[k]!=="") rec[k]=v[k];
  rec.id=v.id;
  if(stamp||!rec.cachedAt) rec.cachedAt=Date.now();
  state.metadata[v.id]=rec;
  return rec;
}
function withMeta(v){
  if(!v||!isId(v.id)) return v;
  return {...(state.metadata[v.id]||{}),...v};
}
const fold=(v)=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .replace(/đ/g,"d").replace(/Đ/g,"D").toLowerCase();
const tokens=(v)=>fold(v).split(/[^a-z0-9]+/).filter(t=>t.length>1);
function isSubsequence(needle,hay){
  let i=0; for(const c of hay) if(c===needle[i]) i++;
  return i===needle.length;
}
function localSearchScore(v,q){
  const query=fold(q).trim(); if(!query) return 0;
  const title=fold(v.title), channel=fold(v.channel), desc=fold(v.description);
  const noteText=fold((state.notes[v.id]||[]).map(n=>n.text+" "+(n.tag||"")).join(" "));
  let score=0;
  if(title===query) score+=120;
  if(title.startsWith(query)) score+=70;
  if(title.includes(query)) score+=55;
  if(channel===query) score+=65;
  if(channel.includes(query)) score+=38;
  if(noteText.includes(query)) score+=34;
  if(desc.includes(query)) score+=14;
  for(const t of tokens(query)){
    if(title.split(/[^a-z0-9]+/).includes(t)) score+=18;
    else if(title.includes(t)) score+=11;
    else if(t.length>=4&&isSubsequence(t,title.replace(/[^a-z0-9]/g,""))) score+=4;
    if(channel.includes(t)) score+=9;
    if(noteText.includes(t)) score+=8;
    if(desc.includes(t)) score+=3;
  }
  if(state.liked.some(x=>x.id===v.id)) score+=3;
  if(state.library.some(x=>x.id===v.id)) score+=2;
  return score;
}
function localSearch(q,limit=80){
  return allKnown().map(v=>({...v,_score:localSearchScore(v,q)}))
    .filter(v=>v._score>0)
    .sort((a,b)=>b._score-a._score||(b.publishedAt||0)-(a.publishedAt||0))
    .slice(0,limit);
}
const STOP=new Set("the and for with from this that video official youtube kênh đăng ký mới nhất".split(" "));
function smartRecommend(limit=60,excludeId=null){
  const items=allKnown().filter(v=>v.id!==excludeId);
  if(!state.settings.smartRecommend)
    return items.sort((a,b)=>(b.publishedAt||b.at||0)-(a.publishedAt||a.at||0)).slice(0,limit);
  const channelW=new Map(), tokenW=new Map();
  const learn=(v,w)=>{
    if(v.channel) channelW.set(v.channel,(channelW.get(v.channel)||0)+w);
    for(const t of new Set(tokens((v.title||"")+" "+(v.channel||""))))
      if(!STOP.has(t)) tokenW.set(t,(tokenW.get(t)||0)+w);
  };
  state.history.slice(0,80).forEach((v,i)=>learn(v,Math.max(1,8-i/10)));
  state.liked.forEach(v=>learn(v,14));
  state.library.forEach(v=>learn(v,8));
  Object.keys(state.notes).forEach(id=>{
    const v=state.metadata[id]; if(v) learn(v,12+(state.notes[id]?.length||0)*2);});
  state.searchHistory.slice(0,12).forEach((q,i)=>{
    for(const t of tokens(q)) tokenW.set(t,(tokenW.get(t)||0)+Math.max(1,7-i/2));});
  const seen=new Set(state.history.map(v=>v.id));
  const disliked=new Set(state.disliked.map(v=>v.id));
  const now=Date.now();
  const scored=items.map(v=>{
    let score=0; const reasons=[];
    const cw=channelW.get(v.channel)||0;
    if(cw){score+=Math.min(42,cw); if(cw>=8) reasons.push("Kênh bạn hay xem");}
    let topic=0;
    for(const t of new Set(tokens(v.title))) topic+=tokenW.get(t)||0;
    if(topic){score+=Math.min(38,topic); if(topic>=10) reasons.push("Hợp chủ đề bạn quan tâm");}
    const ageDays=v.publishedAt?(now-v.publishedAt)/864e5:999;
    if(ageDays<1){score+=16;reasons.push("Mới đăng");}
    else if(ageDays<7) score+=10;
    else if(ageDays<30) score+=5;
    if(!seen.has(v.id)){score+=9; if(!reasons.length) reasons.push("Chưa xem");}
    else score-=18;
    if(state.notes[v.id]?.length){score+=8;reasons.push("Có ghi chú của bạn");}
    if(state.progress[v.id]?.t>10){score+=12;reasons.push("Đang xem dở");}
    if(disliked.has(v.id)) score-=80;
    return {...v,_score:score,_reason:reasons[0]||"Đề xuất local"};
  }).sort((a,b)=>b._score-a._score||(b.publishedAt||0)-(a.publishedAt||0));
  // Diversity: at most 3 from one channel in the first pass.
  const picked=[], perChannel=new Map();
  for(const v of scored){
    const n=perChannel.get(v.channel)||0;
    if(n>=3) continue;
    picked.push(v); perChannel.set(v.channel,n+1);
    if(picked.length>=limit) return picked;
  }
  for(const v of scored) if(!picked.includes(v)){
    picked.push(v); if(picked.length>=limit) break;
  }
  return picked;
}

/* ---------- metadata: official oEmbed via Rust allowlist proxy ---------- */
const enrichInflight=new Map();
async function enrich(v){
  if(!v||(v.title&&v.channel)) return v;
  if(enrichInflight.has(v.id)) return enrichInflight.get(v.id);
  const job=(async()=>{
  try{const r=await fetch("/api/oembed?id="+encodeURIComponent(v.id));
    if(r.ok){const j=await r.json();
      if(j.title)v.title=j.title; if(j.author_name)v.channel=j.author_name;
      if(j.author_url)v.channelUrl=j.author_url; rememberMeta(v);}}catch(_){}
  return v;})();
  enrichInflight.set(v.id,job);
  try{return await job;}finally{enrichInflight.delete(v.id);}
}
function syncMeta(e){
  rememberMeta(e);
  for(const list of [state.library,state.queue,state.history,state.feedCache,state.liked])
    for(const x of list) if(x.id===e.id)
      Object.assign(x,{title:e.title,channel:e.channel,channelUrl:e.channelUrl});
  for(const pl of state.playlists) for(const x of pl.items)
    if(x.id===e.id) Object.assign(x,{title:e.title,channel:e.channel});
}

/* ---------- player / watch ---------- */
window.onYouTubeIframeAPIReady=()=>{};
function ensurePlayer(id,startAt){
  if(player&&player.loadVideoById){
    player.loadVideoById(startAt?{videoId:id,startSeconds:startAt}:id); return; }
  const build=()=>{player=new YT.Player("player",{
    host:"https://www.youtube-nocookie.com",videoId:id,
    playerVars:{autoplay:1,rel:0,playsinline:1,start:startAt||0},
    events:{onReady:updateNow,
      onStateChange:(e)=>{updateNow();
        if(e.data===YT.PlayerState.ENDED){
          delete state.progress[id]; save();
          if(state.settings.autoplayNext&&!MINI) playNext();}}}});};
  loadPlayerApi();
  if(window.YT&&YT.Player) build();
  else{const iv=setInterval(()=>{if(window.YT&&YT.Player){clearInterval(iv);build();}},150);}
}
function restorePlayerWrap(){
  const wrap=$("#playerWrap");
  if(wrap.parentElement!==$("#watchMain")) $("#watchMain").prepend(wrap);
  $("#miniplayer").hidden=true;
}
async function play(v,opts={}){
  if(!v||!isId(v.id)) return;
  restorePlayerWrap();
  current={...v}; descOpen=false; upFilter="all"; syncUpChips();
  showView("watch");
  const resume=opts.startAt??((state.progress[v.id]?.t>10)?Math.floor(state.progress[v.id].t):0);
  ensurePlayer(v.id,resume);
  if(resume>10) toast("Tiếp tục từ "+fmt(resume));
  paintWatch(v);
  if(!state.settings.pauseHistory)
    state.history=[{...v,at:Date.now()},...state.history.filter(x=>x.id!==v.id)].slice(0,300);
  save(); renderAll();
  if(location.hash!=="#/watch/"+v.id) history.replaceState(null,"","#/watch/"+v.id);
  const e=await enrich({...v});
  if(current&&current.id===v.id){current=e;paintWatch(e);syncMeta(e);save();renderAll();}
  setTimeout(updateNow,1200);
}
function paintWatch(v){
  $("#nowTitle").textContent=v.title||v.id;
  $("#nowChannel").textContent=v.channel||"YouTube";
  const av=$("#nowAvatar"); av.textContent=(v.channel||"K").trim()[0]?.toUpperCase()||"K";
  av.style.background=avColor(v.channel);
  $("#nowSub").textContent=v.publishedAt?ago(v.publishedAt):"Kênh trên YouTube";
  document.title=(v.title||v.id)+" - Ktube";
  paintDesc(); syncSubscribe(); syncLike();
}
function paintDesc(){
  const v=current; if(!v) return;
  const head=[v.publishedAt?new Date(v.publishedAt).toLocaleDateString("vi-VN"):"",
    v.channel||"",state.notes[v.id]?.length?state.notes[v.id].length+" ghi chú local":""]
    .filter(Boolean).join("  ·  ");
  const body=v.description||"Phát qua trình phát chính thức của YouTube. Quảng cáo/Premium theo tài khoản của bạn; ghi chú, thư viện và lịch sử nằm trên máy này.";
  $("#descCard").innerHTML=`<div class="desc-head">${esc(head)}</div>`+
    (descOpen?esc(body)+`\n<span class="more">Ẩn bớt</span>`
             :esc(body.slice(0,150))+(body.length>150?' …<span class="more">hiện thêm</span>':""));
}
function updateNow(){
  if(!player?.getVideoData||!current) return;
  try{const d=player.getVideoData();
    if(d?.title&&d.title!==current.title){current.title=d.title;
      $("#nowTitle").textContent=d.title;document.title=d.title+" - Ktube";
      syncMeta(current);save();}}catch(_){}
}
function playNext(){
  const n=state.queue.shift();
  if(!n){ // fall through to first up-next like autoplay
    const up=smartRecommend(12,current?.id)[0];
    if(up){play(up);return;} toast("Hàng đợi trống"); return; }
  save(); play(n);
}
setInterval(()=>{
  if(player?.getCurrentTime&&current){
    const t=player.getCurrentTime();
    if(view==="watch") $("#clock").textContent=fmt(t);
    if(t>5&&player.getPlayerState?.()===1){
      const dur=player.getDuration?.()||0;
      state.progress[current.id]={t:Math.floor(t),dur:Math.floor(dur),at:Date.now()};
      save();
    }
  }
},10000);
setInterval(()=>{if(player?.getCurrentTime&&view==="watch")
  $("#clock").textContent=fmt(player.getCurrentTime());},500);

/* ---------- feed model ---------- */
function allKnown(){
  const seen=new Map();
  for(const list of [state.feedCache,state.library,state.history,state.liked,state.queue])
    for(const v of list) if(v&&isId(v.id)&&!seen.has(v.id)) seen.set(v.id,withMeta(v));
  for(const v of Object.values(state.metadata))
    if(v&&isId(v.id)&&!seen.has(v.id)) seen.set(v.id,{...v});
  for(const pl of state.playlists) for(const v of pl.items)
    if(v&&isId(v.id)&&!seen.has(v.id)) seen.set(v.id,withMeta(v));
  return [...seen.values()];
}
function feedItems(){
  const seen=new Map();
  const add=(v)=>{if(v&&isId(v.id)&&!seen.has(v.id))seen.set(v.id,v);};
  if(chip==="smart") return smartRecommend(80);
  if(chip==="all"||chip==="subs"||chip==="recent"||chip==="new")
    state.feedCache.forEach(add);
  if(chip==="all"||chip==="library") state.library.forEach(add);
  if(chip==="all"||chip==="history") state.history.forEach(add);
  if(chip==="notes") Object.keys(state.notes).forEach(id=>
    add(allKnown().find(x=>x.id===id)||{id,title:id}));
  const kw={game:/game|gaming|roblox|minecraft|fc mobile/i,
    music:/music|nhạc|song|official audio|mv\b/i,mix:/mix|playlist/i,
    live:/\blive\b|trực tiếp/i,sport:/sport|football|bóng đá|chess/i,
    roblox:/roblox/i,football:/football|bóng đá|fc mobile/i,anime:/anime|hoạt hình/i};
  if(kw[chip]) allKnown().filter(v=>kw[chip].test((v.title||"")+" "+(v.channel||""))).forEach(add);
  let items=[...seen.values()];
  if(chip==="new") items=items.filter(v=>!state.history.some(h=>h.id===v.id));
  return items.sort((a,b)=>(b.publishedAt||b.at||0)-(a.publishedAt||a.at||0));
}
function shortItems(){
  const tagged=allKnown().filter(v=>/#shorts?\b/i.test(v.title||""));
  const rest=allKnown().filter(v=>!tagged.includes(v));
  return [...tagged,...rest].slice(0,24);
}
function progressBar(v){
  const p=state.progress[v.id];
  if(!p||!p.dur||p.t<5) return "";
  return `<span class="progress" style="width:${Math.min(100,p.t/p.dur*100)}%"></span>`;
}
function cardEl(v){
  const el=document.createElement("article"); el.className="card"; el.tabIndex=0;
  el.setAttribute("role","button"); el.title=v.title||v.id;
  el.innerHTML=`<div class="thumb">${thumbImg(v.id)}
    ${v.duration?`<span class="duration">${fmt(v.duration)}</span>`:""}${progressBar(v)}
    <div class="hover-acts">
      <button data-a="queue" title="Thêm vào hàng đợi">${ico("queue")}</button>
      <button data-a="save" title="Lưu vào danh sách phát">${ico("save")}</button>
    </div></div>
    <div class="card-meta">${avatarHtml(v.channel)}
    <div class="card-text"><div class="card-title">${esc(v.title||v.id)}</div>
    <div class="card-sub"><span class="chan">${esc(v.channel||"YouTube")}</span>${
      v.publishedAt?`<br>${ago(v.publishedAt)}`:""}${
      state.notes[v.id]?.length?` · ✎ ${state.notes[v.id].length} ghi chú`:""}${
      v._reason?`<br><span class="reason">${esc(v._reason)}</span>`:""}</div></div>
    <button class="card-menu-btn" data-a="menu" aria-label="Tuỳ chọn">${ico("dotsV")}</button></div>`;
  el.onclick=()=>play(v); attachPrefetch(el,v);
  el.onkeydown=(e)=>{if(e.key==="Enter")play(v);};
  el.querySelector('[data-a="queue"]').onclick=(e)=>{e.stopPropagation();addQueue(v);};
  el.querySelector('[data-a="save"]').onclick=(e)=>{e.stopPropagation();openSave(v);};
  el.querySelector('[data-a="menu"]').onclick=(e)=>{
    e.stopPropagation(); openVideoMenu(v,e.currentTarget);};
  return el;
}
function rowEl(v,opts={}){
  const el=document.createElement("div"); el.className="row";
  el.innerHTML=`${opts.index!=null?`<div class="index">${opts.index}</div>`:""}
    <div class="rthumb">${thumbImg(v.id)}
    ${v.duration?`<span class="duration" style="position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,.8);color:#fff;font-size:12px;font-weight:500;border-radius:4px;padding:1px 4px">${fmt(v.duration)}</span>`:""}
    ${progressBar(v)}</div>
    <div class="meta"><div class="name">${esc(v.title||v.id)}</div>
    <div class="sub">${esc(v.channel||"YouTube")}${v.publishedAt?" · "+ago(v.publishedAt):""}${
      opts.extra?" · "+esc(opts.extra):""}${v._reason?` · <span class="reason">${esc(v._reason)}</span>`:""}</div>
    ${opts.desc?`<div class="desc">${esc(opts.desc)}</div>`:""}</div>
    <div class="acts"><button data-a="menu" aria-label="Tuỳ chọn">${ico("dotsV")}</button></div>`;
  el.onclick=()=>play(v); attachPrefetch(el,v);
  el.querySelector('[data-a="menu"]').onclick=(e)=>{
    e.stopPropagation(); openVideoMenu(v,e.currentTarget,opts.menuExtra);};
  return el;
}
function shortCardEl(v){
  const d=document.createElement("article"); d.className="short-card";
  d.innerHTML=`<div class="sthumb">${thumbImg(v.id)}</div>
    <div class="stitle">${esc(v.title||v.id)}</div>
    <div class="ssub">${esc(v.channel||"YouTube")}</div>`;
  d.onclick=()=>{showView("shorts");renderShorts(v.id);};
  attachPrefetch(d,v);
  return d;
}
function skeletonGrid(n=8){
  const g=$("#feedGrid"); g.innerHTML="";
  for(let i=0;i<n;i++){const d=document.createElement("div");
    d.className="card skeleton";
    d.innerHTML='<div class="thumb"></div><div class="sk-line" style="width:88%"></div><div class="sk-line" style="width:55%"></div>';
    g.append(d);}
}

/* ---------- dropdown menus ---------- */
function closeMenu(){$("#menuPop").hidden=true;}
function openMenu(anchor,build){
  const pop=$("#menuPop"); pop.innerHTML=""; build(pop);
  pop.hidden=false;
  const r=anchor.getBoundingClientRect();
  pop.style.top=Math.min(innerHeight-pop.offsetHeight-8,r.bottom+6)+"px";
  pop.style.left=Math.max(8,Math.min(innerWidth-pop.offsetWidth-8,
    r.right-pop.offsetWidth))+"px";
}
function menuBtn(pop,icon,label,fn){
  const b=document.createElement("button");
  b.innerHTML=ico(icon)+"<span>"+esc(label)+"</span>";
  b.onclick=()=>{closeMenu();fn();}; pop.append(b); return b;
}
function openVideoMenu(v,anchor,extra){
  openMenu(anchor,(pop)=>{
    menuBtn(pop,"queue","Thêm vào hàng đợi",()=>addQueue(v));
    menuBtn(pop,"save","Lưu vào danh sách phát",()=>openSave(v));
    menuBtn(pop,"note","Ghi chú theo mốc",()=>{play(v);
      setTimeout(()=>$("#noteInput").focus(),450);});
    menuBtn(pop,"share","Chia sẻ",()=>shareVideo(v));
    const sep=document.createElement("div");sep.className="menu-sep";pop.append(sep);
    menuBtn(pop,"external","Mở trên YouTube",()=>
      window.open("https://www.youtube.com/watch?v="+v.id,"_blank","noopener"));
    if(extra) extra(pop,menuBtn);
  });
}
async function shareVideo(v){
  const url="https://www.youtube.com/watch?v="+v.id;
  try{ if(navigator.share){await navigator.share({title:v.title||"Ktube",url});return;}
    throw 0; }
  catch(_){ try{await navigator.clipboard.writeText(url);toast("Đã sao chép liên kết");}
    catch(_){toast(url);} }
}

/* ---------- views ---------- */
const VIEWS=["home","shorts","search","subs","library","history","playlist","research","watch"];
function showView(name){
  const leavingWatch=view==="watch"&&name!=="watch"&&current&&player;
  view=name;
  for(const v of VIEWS) $("#view-"+v).hidden=v!==name;
  $$("#mainNav button[data-view]").forEach(b=>
    b.classList.toggle("active",b.dataset.view===name));
  $$("#mobileNav button[data-view]").forEach(b=>
    b.classList.toggle("active",b.dataset.view===name));
  $("#chipsBar").style.display=name==="home"?"":"none";
  document.body.classList.toggle("in-watch",name==="watch");
  if(name!=="watch") document.title="Ktube";
  if(leavingWatch&&!MINI) showMiniplayer();
  closeGuideOverlay();
  window.scrollTo({top:0});
}
function showMiniplayer(){
  const wrap=$("#playerWrap");
  $("#miniBody").append(wrap);
  $("#miniTitle").textContent=current?.title||"Ktube";
  $("#miniplayer").hidden=false;
}
function closeGuideOverlay(){
  document.body.classList.remove("guide-overlay");
  $("#scrim").hidden=true;
}
function renderAll(){
  $("#queueCount").textContent=state.queue.length||"";
  // guide subscriptions + playlists
  const ss=$("#sideSubs"); ss.innerHTML="";
  state.subscriptions.slice(0,30).forEach(c=>{
    const b=document.createElement("button"); b.className="side-sub";
    b.innerHTML=avatarHtml(c.name)+`<span>${esc(c.name)}</span>`;
    b.onclick=()=>{chip="subs";syncChips();showView("home");renderAll();};
    ss.append(b);});
  $("#guideSubsSection").style.display=state.subscriptions.length?"":"none";
  const gp=$("#guidePlaylists"); gp.innerHTML="";
  if(state.playlists.length){
    const sep=document.createElement("div");sep.className="guide-sep";gp.append(sep);
    state.playlists.slice(0,10).forEach(pl=>{
      const b=document.createElement("button");
      b.innerHTML=`<span class="ico">${ico("queue")}</span><span class="lbl">${esc(pl.name)}</span>`;
      b.onclick=()=>openPlaylist(pl.id); gp.append(b);});
  }
  const bb=$("#bellBadge");
  const fresh=state.feedCache.filter(v=>Date.now()-(v.publishedAt||0)<864e5).length;
  bb.hidden=!fresh; bb.textContent=fresh>9?"9+":String(fresh);
  // Perf: only render the visible view (nav re-renders its target).
  if(view==="home") renderHome();
  else if(view==="subs") renderSubs();
  else if(view==="library") renderYou();
  else if(view==="history") renderHistory();
  else if(view==="research") renderResearch();
  else if(view==="watch"){renderUpNext();renderNotes();}
  else if(view==="search") renderSearch();
  else if(view==="playlist"&&activePlaylist) renderPlaylist();
  syncSubscribe(); syncLike(); observeLazy();
}
function renderHome(){
  const items=feedItems();
  const grid=$("#feedGrid");
  const entries=[];
  const shelfAt=Math.min(8,items.length);
  items.forEach((v,i)=>{
    if(i===shelfAt&&chip==="all") entries.push(null); // Shorts shelf
    entries.push(v);});
  if(items.length&&chip==="all"&&items.length<=shelfAt) entries.push(null);
  mountVirtual(grid,entries,(v)=>v===null?shortsShelfEl():cardEl(v),18);
  $("#feedEmpty").hidden=items.length>0;
}
function shortsShelfEl(){
  const sec=document.createElement("section"); sec.className="shorts-shelf";
  sec.innerHTML=`<div class="shorts-head"><span class="shorts-mark">${ico("shorts")}</span>
    <h2>Shorts</h2></div><div class="shorts-row"></div>`;
  const row=sec.querySelector(".shorts-row");
  shortItems().slice(0,12).forEach(v=>row.append(shortCardEl(v)));
  return sec;
}
function renderSubs(){
  const strip=$("#subsStrip"); strip.innerHTML="";
  state.subscriptions.forEach(c=>{
    const b=document.createElement("button");
    b.innerHTML=avatarHtml(c.name)+`<span>${esc(c.name)}</span>`;
    b.title=c.name;
    b.onclick=()=>{searchQuery=c.name;
      searchResults=state.feedCache.filter(v=>v.channel===c.name||v.channelId===c.channelId);
      showView("search");renderSearch();};
    strip.append(b);});
  const grid=$("#subsGrid");
  const list=state.settings.subsLayout==="list";
  $("#subsLayoutBtn").textContent=list?"Dạng lưới":"Dạng danh sách";
  grid.className=list?"rows":"feed-grid";
  mountVirtual(grid,state.feedCache,(v)=>list?rowEl(v):cardEl(v),24);
  const cg=$("#channelGrid"); cg.innerHTML="";
  state.subscriptions.forEach((c,i)=>{
    const el=document.createElement("div"); el.className="channel-card";
    el.innerHTML=avatarHtml(c.name)+`<div class="grow"><div class="name">${esc(c.name)}</div>
      <div class="muted small">${esc(c.handle||c.channelId||"")}</div></div>
      <button class="btn-tonal small">Huỷ đăng ký</button>`;
    el.querySelector("button").onclick=()=>{
      state.subscriptions.splice(i,1);save();renderAll();toast("Đã huỷ đăng ký local");};
    cg.append(el);});
}
function shelfEl(title,items,seeAll){
  if(!items.length) return null;
  const sec=document.createElement("section"); sec.className="shelf";
  sec.innerHTML=`<div class="shelf-head"><h2>${esc(title)}</h2><div class="spacer"></div>
    ${seeAll?'<button class="btn-tonal small">Xem tất cả</button>':""}</div>
    <div class="shelf-row"></div>`;
  if(seeAll) sec.querySelector("button").onclick=seeAll;
  const row=sec.querySelector(".shelf-row");
  items.slice(0,14).forEach(v=>row.append(cardEl(v)));
  return sec;
}
function playlistCardEl(pl){
  const d=document.createElement("article"); d.className="playlist-card";
  const first=pl.items[0];
  d.innerHTML=`<div class="pthumb">${first?`${thumbImg(first.id)}`:""}
    <span class="pcount">${ico("queue")}${pl.items.length} video</span></div>
    <div class="ptitle">${esc(pl.name)}</div>
    <div class="psub">Danh sách phát local · Xem toàn bộ</div>`;
  d.onclick=()=>openPlaylist(pl.id);
  return d;
}
function renderYou(){
  const host=$("#youShelves"); host.innerHTML="";
  const cont=state.history.filter(v=>state.progress[v.id]?.t>10);
  const shelves=[
    shelfEl("Tiếp tục xem",cont,null),
    shelfEl("Video đã xem",state.history,()=>showView("history")),
    shelfEl("Hàng đợi",state.queue,()=>openPlaylist("__queue")),
    shelfEl("Video đã thích",state.liked,()=>openPlaylist("__liked")),
    shelfEl("Thư viện",state.library,null),
  ];
  shelves.forEach(s=>s&&host.append(s));
  if(state.playlists.length){
    const sec=document.createElement("section"); sec.className="shelf";
    sec.innerHTML='<div class="shelf-head"><h2>Danh sách phát</h2></div><div class="shelf-row"></div>';
    const row=sec.querySelector(".shelf-row");
    state.playlists.forEach(pl=>row.append(playlistCardEl(pl)));
    host.append(sec);
  }
  if(!host.children.length)
    host.innerHTML='<p class="muted" style="margin-top:32px">Chưa có gì ở đây. Xem một video, lưu vào thư viện hoặc tạo danh sách phát — tất cả nằm trên máy này.</p>';
}
function renderHistory(){
  const q=($("#historySearch").value||"").toLowerCase();
  const list=state.history.filter(v=>!q||(v.title||"").toLowerCase().includes(q)||
    (v.channel||"").toLowerCase().includes(q));
  const host=$("#historyList"); host.innerHTML="";
  $("#pauseHistory").innerHTML=ico(state.settings.pauseHistory?"play":"pauseHist")+
    (state.settings.pauseHistory?"Bật lại lưu nhật ký xem":"Tạm dừng lưu nhật ký xem");
  $("#clearHistory").innerHTML=ico("trash")+"Xoá toàn bộ nhật ký xem";
  if(!list.length){host.innerHTML='<p class="muted">Chưa có video nào trong nhật ký xem.</p>';return;}
  const day=(ts)=>{const d=new Date(ts),t=new Date();
    if(d.toDateString()===t.toDateString())return"Hôm nay";
    t.setDate(t.getDate()-1);
    if(d.toDateString()===t.toDateString())return"Hôm qua";
    return d.toLocaleDateString("vi-VN",{day:"numeric",month:"long",year:"numeric"});};
  const entries=[]; let last="";
  list.forEach(v=>{
    const g=day(v.at||Date.now());
    if(g!==last){last=g;entries.push({group:g});}
    entries.push({video:v});});
  mountVirtual(host,entries,(e)=>{
    if(e.group){const h=document.createElement("div");
      h.className="hist-group";h.textContent=e.group;return h;}
    const v=e.video;
    return rowEl(v,{menuExtra:(pop,mb)=>{
      mb(pop,"x","Xoá khỏi nhật ký xem",()=>{
        state.history=state.history.filter(x=>x.id!==v.id);save();renderAll();});}});
  },40);
}
function renderResearch(){
  const rl=$("#researchList"); rl.innerHTML="";
  const rids=new Set([...Object.keys(state.notes),
    ...state.library.filter(v=>v.project||v.tags?.length).map(v=>v.id)]);
  rids.forEach(id=>{
    const v=allKnown().find(x=>x.id===id)||{id,title:id};
    rl.append(rowEl(v,{extra:(state.notes[id]?.length||0)+" ghi chú"}));});
  if(!rids.size) rl.innerHTML='<p class="muted">Chưa có research. Phát video, ghi chú theo mốc thời gian kèm tag/project.</p>';
}
function renderUpNext(){
  const un=$("#upNextList"); if(!un) return; un.innerHTML="";
  let up;
  if(upFilter==="queue") up=[...state.queue];
  else if(upFilter==="channel")
    up=allKnown().filter(v=>v.channel&&v.channel===current?.channel&&v.id!==current?.id);
  else if(upFilter==="notes")
    up=Object.keys(state.notes).map(id=>allKnown().find(x=>x.id===id)||{id,title:id});
  else up=[...state.queue,...smartRecommend(36,current?.id)
    .filter(v=>!state.queue.some(q=>q.id===v.id))];
  up=up.filter(v=>v.id!==current?.id).slice(0,24);
  if(!up.length){un.innerHTML='<p class="muted small">Chưa có video nào ở mục này.</p>';return;}
  mountVirtual(un,up,(v)=>rowEl(v),12);
}
function syncUpChips(){$$("#upNextChips button").forEach(b=>
  b.classList.toggle("active",b.dataset.uf===upFilter));}
function renderNotes(){
  const list=$("#noteList"); if(!list) return; list.innerHTML="";
  const notes=(current&&state.notes[current.id])||[];
  [...notes].sort((a,b)=>a.t-b.t).forEach(n=>{
    const li=document.createElement("li");
    li.innerHTML=`${avatarHtml("K","avatar")}<div><button class="t">${fmt(n.t)}</button>
      <span>${esc(n.text)}</span> ${n.tag?`<span class="tag">#${esc(n.tag)}</span>`:""}</div>
      <button class="x" aria-label="Xoá ghi chú">${ico("x")}</button>`;
    li.querySelector(".avatar").style.cssText="width:32px;height:32px;font-size:13px";
    li.querySelector(".t").onclick=()=>{if(player?.seekTo){player.seekTo(n.t,true);player.playVideo();}};
    li.querySelector(".x").onclick=()=>{
      state.notes[current.id]=state.notes[current.id].filter(m=>m!==n);save();renderAll();};
    list.append(li);});
  $("#noteEmpty").style.display=notes.length?"none":"";
}
function syncSubscribe(){
  const b=$("#subscribeBtn"); if(!b) return;
  const name=current?.channel;
  const on=name&&state.subscriptions.some(c=>c.name===name);
  b.textContent=on?"Đã đăng ký":"Đăng ký"; b.classList.toggle("on",!!on);
}
function syncLike(){
  const liked=current&&state.liked.some(v=>v.id===current.id);
  const dis=current&&state.disliked.some(v=>v.id===current.id);
  $("#likeBtn").classList.toggle("on",!!liked);
  $("#dislikeBtn").classList.toggle("on",!!dis);
  $("#likeBtn").style.color=liked?"var(--link)":"";
  $("#dislikeBtn").style.color=dis?"var(--link)":"";
}
function syncChips(){$$("#chips button").forEach(b=>
  b.classList.toggle("active",b.dataset.chip===chip));}

/* ---------- shorts vertical feed ---------- */
function renderShorts(focusId){
  const host=$("#shortsFeed"); host.innerHTML=""; shortPlayerId=null;
  const items=shortItems();
  if(!items.length){
    host.innerHTML='<div class="empty"><h2>Chưa có Shorts trong feed local</h2><p>Nhập kênh đăng ký để feed có video, hoặc dán link Shorts vào ô tìm kiếm.</p></div>';
    return; }
  items.forEach(v=>{
    const item=document.createElement("div"); item.className="short-item"; item.dataset.id=v.id;
    const liked=state.liked.some(x=>x.id===v.id);
    item.innerHTML=`<div class="short-stage">
        ${thumbImg(v.id)}
        <div class="short-play">${ico("play")}</div>
        <div class="short-info"><div class="chan">${avatarHtml(v.channel)}
          <span>${esc(v.channel||"YouTube")}</span></div>
          <div class="title">${esc(v.title||v.id)}</div></div>
      </div>
      <div class="short-actions">
        <button data-a="like" class="${liked?"on":""}"><span class="sa-ico">${ico("like")}</span>Thích</button>
        <button data-a="note"><span class="sa-ico">${ico("note")}</span>Ghi chú</button>
        <button data-a="share"><span class="sa-ico">${ico("share")}</span>Chia sẻ</button>
        <button data-a="save"><span class="sa-ico">${ico("save")}</span>Lưu</button>
        <button data-a="watch"><span class="sa-ico">${ico("expand")}</span>Xem</button>
      </div>`;
    item.querySelector(".short-stage").onclick=()=>activateShort(item,v);
    item.querySelector('[data-a="like"]').onclick=(e)=>{toggleLike(v);e.currentTarget.classList.toggle("on");};
    item.querySelector('[data-a="note"]').onclick=()=>{play(v);setTimeout(()=>$("#noteInput").focus(),450);};
    item.querySelector('[data-a="share"]').onclick=()=>shareVideo(v);
    item.querySelector('[data-a="save"]').onclick=()=>openSave(v);
    item.querySelector('[data-a="watch"]').onclick=()=>play(v);
    host.append(item);
  });
  observeLazy(host);
  const target=focusId?host.querySelector(`[data-id="${focusId}"]`):host.firstElementChild;
  if(target){target.scrollIntoView();const v=items.find(x=>x.id===target.dataset.id);
    if(v) activateShort(target,v);}
}
function activateShort(item,v){
  if(shortPlayerId===v.id) return;
  $$(".short-stage iframe").forEach(f=>f.remove());
  $$(".short-play").forEach(p=>p.style.display="");
  shortPlayerId=v.id;
  const stage=item.querySelector(".short-stage");
  const f=document.createElement("iframe");
  f.src=`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&playsinline=1&loop=1&playlist=${v.id}`;
  f.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.title=v.title||v.id;
  stage.append(f);
  item.querySelector(".short-play").style.display="none";
  if(!state.settings.pauseHistory){
    state.history=[{...v,at:Date.now()},...state.history.filter(x=>x.id!==v.id)].slice(0,300);
    save(); }
}

/* ---------- search ---------- */
function renderSearch(){
  $$("#searchFilters button").forEach(b=>
    b.classList.toggle("active",b.dataset.sf===searchFilter));
  const host=$("#searchList"); host.innerHTML="";
  let items=searchResults||[];
  if(searchFilter==="recent")
    items=[...items].sort((a,b)=>(b.publishedAt||0)-(a.publishedAt||0));
  if(searchFilter==="notes") items=items.filter(v=>state.notes[v.id]?.length);
  if(searchFilter==="shorts")
    items=items.filter(v=>/#shorts?\b/i.test(v.title||""));
  if(searchFilter==="channel"){
    const chans=state.subscriptions.filter(c=>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()));
    chans.forEach(c=>{
      const el=document.createElement("div"); el.className="chan-row";
      el.innerHTML=avatarHtml(c.name)+`<div><div class="name">${esc(c.name)}</div>
        <div class="muted">${esc(c.handle||c.channelId||"")} · kênh đăng ký local</div></div>`;
      el.onclick=()=>{searchResults=state.feedCache.filter(v=>v.channelId===c.channelId||v.channel===c.name);
        searchFilter="all";renderSearch();};
      host.append(el);});
    $("#searchEmpty").hidden=chans.length>0; return;
  }
  mountVirtual(host,items,(v)=>rowEl(v,{desc:v.description||""}),30);
  $("#searchEmpty").hidden=items.length>0;
}
async function search(q){
  q=q.trim(); if(!q) return;
  const id=parseId(q);
  if(id){play({id});return;}
  state.searchHistory=[q,...state.searchHistory.filter(x=>x!==q)].slice(0,20); save();
  searchQuery=q; searchFilter="all";
  const key=state.settings.apiKey?.trim();
  if(key){
    try{const u="https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=24&q="+
        encodeURIComponent(q)+"&key="+encodeURIComponent(key);
      const j=await (await fetch(u)).json();
      if(j.items){searchResults=j.items.map(it=>({id:it.id.videoId,
          title:it.snippet.title,channel:it.snippet.channelTitle,
          channelId:it.snippet.channelId,description:it.snippet.description,
          publishedAt:Date.parse(it.snippet.publishedAt)||0})).filter(v=>isId(v.id));
        searchResults.forEach(v=>rememberMeta(v));
        const local=localSearch(q,12).filter(v=>!searchResults.some(x=>x.id===v.id));
        searchResults=[...local,...searchResults];
        save();showView("search");renderSearch();return;}
      toast("API lỗi: "+(j.error?.message||"không rõ"));return;
    }catch(_){toast("Không gọi được YouTube Data API");return;}
  }
  searchResults=localSearch(q);
  showView("search"); renderSearch();
  if(!searchResults.length)
    toast("Chưa có trong dữ liệu local — thêm API key để tìm toàn YouTube trong app");
}
function renderSuggest(){
  const box=$("#suggest"); const q=$("#searchInput").value.trim().toLowerCase();
  let rows=[];
  if(!q) rows=state.searchHistory.slice(0,8).map(s=>({label:s,icon:"history",sub:""}));
  else{
    const titles=localSearch(q,6)
      .map(v=>({label:v.title,icon:"search",sub:v.channel||"",video:v}));
    const hist=state.searchHistory.filter(s=>s.toLowerCase().includes(q)&&s.toLowerCase()!==q)
      .slice(0,3).map(s=>({label:s,icon:"history",sub:""}));
    rows=[...hist,...titles];
  }
  if(!rows.length){box.hidden=true;return;}
  box.innerHTML=""; suggestSel=-1;
  rows.forEach(r=>{
    const b=document.createElement("button");
    b.innerHTML=ico(r.icon)+`<span>${esc(r.label)}</span>`+
      (r.sub?`<span class="sg-sub">${esc(r.sub)}</span>`:"");
    b.onmousedown=(e)=>{e.preventDefault();
      box.hidden=true;
      if(r.video) play(r.video);
      else{$("#searchInput").value=r.label;search(r.label);}};
    box.append(b);});
  box.hidden=false;
}

/* ---------- playlists / library actions ---------- */
function getPlaylist(id){
  if(id==="__queue") return {id,name:"Hàng đợi",items:state.queue,builtin:true};
  if(id==="__liked") return {id,name:"Video đã thích",items:state.liked,builtin:true};
  return state.playlists.find(p=>p.id===id);
}
function openPlaylist(id){
  activePlaylist=id; showView("playlist"); renderPlaylist();
  history.replaceState(null,"","#/playlist/"+id);
}
function renderPlaylist(){
  const pl=getPlaylist(activePlaylist); if(!pl) return;
  const hero=$("#playlistHero"); const first=pl.items[0];
  hero.innerHTML=`${first?`${thumbImg(first.id,"hq")}`:""}
    <h1>${esc(pl.name)}</h1>
    <div class="muted">Ktube local · ${pl.items.length} video</div>
    <div class="hero-actions">
      <button class="hero-play" id="plPlayAll">${ico("play")}Phát tất cả</button>
      <button class="hero-shuffle" id="plShuffle">Trộn bài</button>
    </div>`;
  $("#plPlayAll").onclick=()=>playPlaylist(pl,false);
  $("#plShuffle").onclick=()=>playPlaylist(pl,true);
  const host=$("#playlistRows"); host.innerHTML="";
  if(!pl.items.length) host.innerHTML='<p class="muted" style="padding:16px">Danh sách trống. Bấm “Lưu” trên video để thêm vào đây.</p>';
  mountVirtual(host,pl.items,(v,i)=>rowEl(v,{index:i+1,menuExtra:(pop,mb)=>{
    mb(pop,"x","Xoá khỏi danh sách",()=>{
      pl.items.splice(i,1);save();renderAll();renderPlaylist();});}}),40);
}
function playPlaylist(pl,shuffle){
  if(!pl.items.length){toast("Danh sách trống");return;}
  const items=shuffle?[...pl.items].sort(()=>Math.random()-.5):[...pl.items];
  state.queue=items.slice(1); save();
  play(items[0]);
}
function openSave(v){
  if(!v||!isId(v.id)){toast("Chưa có video");return;}
  saveTarget=v;
  const list=$("#saveList"); list.innerHTML="";
  const mkRow=(label,checked,onChange)=>{
    const lab=document.createElement("label");
    lab.innerHTML=`<input type="checkbox" ${checked?"checked":""}><span>${esc(label)}</span>`;
    lab.querySelector("input").onchange=(e)=>onChange(e.target.checked);
    list.append(lab);};
  mkRow("Thư viện",state.library.some(x=>x.id===v.id),(on)=>{
    if(on) addLibrary(v,true);
    else{state.library=state.library.filter(x=>x.id!==v.id);save();renderAll();}});
  mkRow("Hàng đợi",state.queue.some(x=>x.id===v.id),(on)=>{
    if(on) addQueue(v,true);
    else{state.queue=state.queue.filter(x=>x.id!==v.id);save();renderAll();}});
  mkRow("Video đã thích",state.liked.some(x=>x.id===v.id),(on)=>{
    if(on&&!state.liked.some(x=>x.id===v.id))state.liked.unshift({...v,at:Date.now()});
    if(!on)state.liked=state.liked.filter(x=>x.id!==v.id);
    save();renderAll();});
  state.playlists.forEach(pl=>{
    mkRow(pl.name,pl.items.some(x=>x.id===v.id),(on)=>{
      if(on&&!pl.items.some(x=>x.id===v.id))pl.items.push({...v,at:Date.now()});
      if(!on)pl.items=pl.items.filter(x=>x.id!==v.id);
      save();renderAll();toast(on?"Đã lưu vào "+pl.name:"Đã bỏ khỏi "+pl.name);});});
  $("#saveDlg").showModal();
}
function addLibrary(v,quiet){
  if(!v||!isId(v.id)){toast("Chưa có video");return;}
  if(!state.library.some(x=>x.id===v.id)) state.library.unshift({...v,at:Date.now()});
  save();renderAll(); if(!quiet)toast("Đã lưu vào thư viện");
}
function addQueue(v,quiet){
  if(!v||!isId(v.id)){toast("Chưa có video");return;}
  state.queue.push({...v,at:Date.now()}); save();renderAll();
  if(!quiet)toast("Đã thêm vào hàng đợi");
}
function toggleLike(v){
  if(!v) return;
  if(state.liked.some(x=>x.id===v.id))
    state.liked=state.liked.filter(x=>x.id!==v.id);
  else{state.liked.unshift({...v,at:Date.now()});
    state.disliked=state.disliked.filter(x=>x.id!==v.id);}
  save();renderAll();
}
function subscribe(c){
  if(!c) return;
  if(state.subscriptions.some(x=>(c.channelId&&x.channelId===c.channelId)||x.name===c.name)){
    toast("Kênh đã có trong đăng ký local");return;}
  state.subscriptions.push(c);save();renderAll();
  toast("Đã đăng ký "+c.name); refreshFeed();
}

/* ---------- feed: official channel RSS via Rust proxy ---------- */
async function refreshFeed(){
  const chans=state.subscriptions.filter(c=>c.channelId);
  if(!chans.length){
    if(state.subscriptions.length)
      toast("Kênh dạng @handle cần channel ID để lấy RSS — nhập Takeout/OPML để có ID");
    return;}
  if(view==="home") skeletonGrid();
  const out=[];
  const queue=chans.slice(0,40);
  const worker=async()=>{
    while(queue.length){
      const c=queue.shift();
      try{const r=await fetch("/api/feed?channel_id="+encodeURIComponent(c.channelId));
        if(!r.ok) continue;
        const xml=new DOMParser().parseFromString(await r.text(),"text/xml");
        xml.querySelectorAll("entry").forEach(en=>{
          const id=en.querySelector("videoId")?.textContent?.trim()||
            parseId(en.querySelector("link")?.getAttribute("href")||"");
          if(!isId(id)) return;
          out.push({id,title:en.querySelector("title")?.textContent||id,
            channel:en.querySelector("author > name")?.textContent||c.name,
            channelId:c.channelId,
            description:(en.getElementsByTagName("media:description")[0]?.textContent||"").slice(0,600),
            publishedAt:Date.parse(en.querySelector("published")?.textContent||"")||0,
            fetchedAt:Date.now()});});
      }catch(_){}
    }
  };
  await Promise.all(Array.from({length:Math.min(6,queue.length)},worker));
  if(out.length){
    state.feedCache=out.sort((a,b)=>b.publishedAt-a.publishedAt).slice(0,300);
    state.feedCache.forEach(v=>rememberMeta(v));
    save(); toast("Feed đã cập nhật: "+out.length+" video");
  }else toast("Chưa lấy được feed — giữ feed cũ");
  renderAll();
}

/* ---------- import: one-touch file / paste / clipboard / drag-drop ---------- */
function parseImportText(text){
  const channels=[],videos=[];
  const addChan=(c)=>{if(c&&(c.channelId||c.handle))channels.push(c);};
  const addVid=(v)=>{if(v&&isId(v.id))videos.push(v);};
  const walk=(node)=>{
    if(!node||typeof node!=="object") return;
    if(Array.isArray(node)){node.forEach(walk);return;}
    const url=node.url||node.channelUrl||node.href||"";
    const c=parseChannel(node.channelId||node.channel_id||url||"");
    if(c&&(node.name||node.title||url)) addChan({...c,name:node.name||node.title||c.name});
    const id=node.videoId||node.video_id||parseId(url)||(isId(node.id)?node.id:null);
    if(id) addVid({id,title:node.title||node.name||id,
      channel:node.channel||node.uploader||node.author,
      channelId:node.channelId,description:node.description,
      publishedAt:Date.parse(node.publishedAt||node.published||"")||0});
    Object.values(node).forEach(walk);
  };
  const trimmed=text.trim();
  if(trimmed.startsWith("{")||trimmed.startsWith("[")){
    try{walk(JSON.parse(trimmed));}catch(_){}
  }
  if(/<opml|<outline/i.test(text)){
    const xml=new DOMParser().parseFromString(text,"text/xml");
    xml.querySelectorAll("outline").forEach(o=>{
      const raw=o.getAttribute("xmlUrl")||o.getAttribute("htmlUrl")||"";
      const m=raw.match(/channel_id=(UC[A-Za-z0-9_-]{22})/);
      const c=m?{channelId:m[1],name:o.getAttribute("title")||o.getAttribute("text")||m[1]}:parseChannel(raw);
      if(c)addChan({...c,name:o.getAttribute("title")||o.getAttribute("text")||c.name});});
  }
  if(/<a\s/i.test(text)){
    const doc=new DOMParser().parseFromString(text,"text/html");
    doc.querySelectorAll("a[href]").forEach(a=>{
      const href=a.getAttribute("href")||"",label=a.textContent.trim();
      const vid=parseId(href); if(vid){addVid({id:vid,title:label||vid});return;}
      const c=parseChannel(href); if(c)addChan({...c,name:label||c.name});});
  }
  // CSV / TSV / plain lists / pasted URLs. Quoted commas in Takeout titles
  // are handled by a small CSV splitter instead of naive split(",").
  const splitCsv=(line)=>{
    const out=[];let cur="",quoted=false;
    for(let i=0;i<line.length;i++){
      const ch=line[i];
      if(ch==='"'&&line[i+1]==='"'){cur+='"';i++;}
      else if(ch==='"') quoted=!quoted;
      else if((ch===","||ch==="\t"||ch===";")&&!quoted){out.push(cur.trim());cur="";}
      else cur+=ch;
    }
    out.push(cur.trim());return out;
  };
  text.split(/\r?\n/).forEach(line=>{
    if(!line.trim())return;
    const cells=splitCsv(line);
    const cid=cells.find(c=>isChannelId(c));
    if(cid){addChan({channelId:cid,
      name:cells.find(c=>c&&c!==cid&&!c.includes("http")&&c.length>1)||cid});}
    for(const cell of cells){
      const vid=parseId(cell);
      if(vid)addVid({id:vid,title:cells.find(c=>c.length>12&&!c.includes("http"))||vid});
      const c=parseChannel(cell);
      if(c&&(cell.includes("@")||cell.includes("/channel/")))addChan(c);
    }
    // Bare handles / IDs anywhere in a pasted blob.
    for(const m of line.matchAll(/@[A-Za-z0-9._-]{2,}/g)) addChan({handle:m[0],name:m[0]});
    for(const m of line.matchAll(/\bUC[A-Za-z0-9_-]{22}\b/g)) addChan({channelId:m[0],name:m[0]});
  });
  const uniqChan=[...new Map(channels.map(c=>[c.channelId||c.handle,c])).values()];
  const uniqVid=[...new Map(videos.map(v=>[v.id,v])).values()];
  return {channels:uniqChan,videos:uniqVid};
}
function applyImport(parsed){
  let chans=0,vids=0;
  for(const c of parsed.channels){
    if(!state.subscriptions.some(x=>(c.channelId&&x.channelId===c.channelId)||
        (c.handle&&x.handle===c.handle)||x.name===c.name)){
      state.subscriptions.push(c);chans++;}}
  for(const v of parsed.videos){
    rememberMeta(v);
    if(!state.library.some(x=>x.id===v.id)){state.library.unshift(v);vids++;}}
  save();renderAll();
  toast(`Đã nhập ${chans} kênh mới, ${vids} video mới vào local`);
  if(chans)refreshFeed();
  return {chans,vids};
}
async function importFiles(files){
  const list=[...files]; if(!list.length)return;
  let all={channels:[],videos:[]};
  for(const file of list){
    const parsed=parseImportText(await file.text());
    all.channels.push(...parsed.channels);all.videos.push(...parsed.videos);
  }
  all.channels=[...new Map(all.channels.map(c=>[c.channelId||c.handle,c])).values()];
  all.videos=[...new Map(all.videos.map(v=>[v.id,v])).values()];
  applyImport(all);
}
async function importFile(file){return importFiles([file]);}
function openImport(){
  $("#importPreview").textContent="";
  $("#importDlg").showModal();
  setTimeout(()=>$("#importPaste").focus(),80);
}
function previewImport(){
  const text=$("#importPaste").value;
  if(!text.trim()){$("#importPreview").textContent="";return;}
  const p=parseImportText(text);
  $("#importPreview").textContent=
    `Nhận diện được ${p.channels.length} kênh và ${p.videos.length} video. Bấm “Nhập ngay” để lưu local.`;
}

/* ---------- routing ---------- */
function routeFromHash(first){
  const h=location.hash.replace(/^#\/?/,"");
  const [page,arg]=h.split("/");
  if(page==="watch"&&isId(arg)){
    if(current?.id!==arg) play(allKnown().find(v=>v.id===arg)||{id:arg});
    return; }
  if(page==="shorts"){showView("shorts");renderShorts(arg);return;}
  if(page==="playlist"&&arg){openPlaylist(arg);return;}
  if(["home","subs","library","history","research"].includes(page)){
    showView(page);renderAll();return; }
  if(first){showView("home");}
}
addEventListener("hashchange",()=>routeFromHash(false));
function navTo(name){
  searchResults=null;
  if(name==="queue"){openPlaylist("__queue");return;}
  if(name==="liked"){openPlaylist("__liked");return;}
  history.replaceState(null,"","#/"+name);
  showView(name);
  if(name==="shorts") renderShorts();
  renderAll();
}

/* ---------- wiring ---------- */
$$("#mainNav button[data-view]").forEach(b=>b.onclick=()=>navTo(b.dataset.view));
$$("#mobileNav button[data-view]").forEach(b=>b.onclick=()=>navTo(b.dataset.view));
$$("#chips button").forEach(b=>b.onclick=()=>{
  chip=b.dataset.chip;syncChips();showView("home");renderAll();});
$$("#searchFilters button").forEach(b=>b.onclick=()=>{
  searchFilter=b.dataset.sf;renderSearch();});
$$("#upNextChips button").forEach(b=>b.onclick=()=>{
  upFilter=b.dataset.uf;syncUpChips();renderUpNext();});
$("#menuBtn").onclick=()=>{
  if(view==="watch"||innerWidth<=1312){
    const open=document.body.classList.toggle("guide-overlay");
    $("#scrim").hidden=!open;
  }else{
    const mini=document.body.classList.toggle("mini-guide");
    state.settings.guide=mini?"mini":"auto";save();
  }};
$("#scrim").onclick=closeGuideOverlay;
$("#brandHome").onclick=(e)=>{e.preventDefault();navTo("home");};
const chipsEl=$("#chips");
function chipsArrows(){
  $("#chipsLeft").hidden=chipsEl.scrollLeft<10;
  $("#chipsRight").hidden=chipsEl.scrollLeft+chipsEl.clientWidth>=chipsEl.scrollWidth-10;
}
chipsEl.addEventListener("scroll",chipsArrows);
$("#chipsLeft").onclick=()=>chipsEl.scrollBy({left:-320,behavior:"smooth"});
$("#chipsRight").onclick=()=>chipsEl.scrollBy({left:320,behavior:"smooth"});
addEventListener("resize",chipsArrows);

const searchInput=$("#searchInput");
$("#searchForm").onsubmit=(e)=>{e.preventDefault();$("#suggest").hidden=true;
  document.body.classList.remove("mobile-search");search(searchInput.value);};
searchInput.addEventListener("input",()=>{
  $("#searchClear").hidden=!searchInput.value;renderSuggest();});
searchInput.addEventListener("focus",renderSuggest);
searchInput.addEventListener("blur",()=>setTimeout(()=>$("#suggest").hidden=true,150));
searchInput.addEventListener("keydown",(e)=>{
  const rows=$$("#suggest button");
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
    e.preventDefault(); if(!rows.length)return;
    suggestSel=(suggestSel+(e.key==="ArrowDown"?1:-1)+rows.length)%rows.length;
    rows.forEach((r,i)=>r.classList.toggle("sel",i===suggestSel));
  }else if(e.key==="Enter"&&suggestSel>=0&&rows[suggestSel]){
    e.preventDefault();rows[suggestSel].dispatchEvent(new MouseEvent("mousedown"));
  }else if(e.key==="Escape"){$("#suggest").hidden=true;searchInput.blur();}
});
$("#searchClear").onclick=()=>{searchInput.value="";$("#searchClear").hidden=true;
  searchInput.focus();renderSuggest();};
$("#mobileSearchBtn").onclick=()=>{
  document.body.classList.add("mobile-search");searchInput.focus();};
$("#voiceBtn").onclick=()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){toast("Trình duyệt chưa hỗ trợ tìm bằng giọng nói");return;}
  const r=new SR();r.lang="vi-VN";
  r.onresult=(e)=>{const q=e.results[0][0].transcript;searchInput.value=q;search(q);};
  r.onerror=()=>toast("Chưa nghe rõ, thử lại nhé");
  r.start();toast("Đang nghe…");};

function createMenu(anchor){
  openMenu(anchor,(pop)=>{
    menuBtn(pop,"play","Dán link video để phát",()=>{
      searchInput.focus();toast("Dán link YouTube rồi Enter");});
    menuBtn(pop,"queue","Tạo danh sách phát",()=>{
      const name=prompt("Tên danh sách phát mới");
      if(name?.trim()){
        const pl={id:"pl"+Date.now(),name:name.trim(),items:[]};
        state.playlists.push(pl);save();renderAll();openPlaylist(pl.id);}});
    menuBtn(pop,"import","Nhập đăng ký / playlist",openImport);
    menuBtn(pop,"note","Ghi chú video đang xem",()=>{
      if(current){showView("watch");setTimeout(()=>$("#noteInput").focus(),300);}
      else toast("Phát một video trước đã");});
  });
}
$("#createBtn").onclick=(e)=>createMenu(e.currentTarget);
$("#mobileCreate").onclick=(e)=>createMenu(e.currentTarget);
$("#bellBtn").onclick=(e)=>{
  openMenu(e.currentTarget,(pop)=>{
    const head=document.createElement("div");head.className="menu-head";
    head.innerHTML="<strong>Thông báo</strong><div class='muted small'>Video mới từ kênh đăng ký local</div>";
    pop.append(head);
    const fresh=state.feedCache.slice(0,10);
    if(!fresh.length) pop.innerHTML+='<div class="notif">Chưa có video mới. Nhập kênh đăng ký để nhận feed.</div>';
    fresh.forEach(v=>{
      const d=document.createElement("div");d.className="notif";
      d.innerHTML=`${avatarHtml(v.channel)}<div style="flex:1;min-width:0">
        <div class="nt"><strong>${esc(v.channel||"")}</strong> đã tải lên: ${esc(v.title||v.id)}</div>
        <div class="ns">${ago(v.publishedAt)}</div></div>
        ${thumbImg(v.id)}`;
      d.onclick=()=>{closeMenu();play(v);};pop.append(d);});
  });};
$("#avatarBtn").onclick=(e)=>{
  openMenu(e.currentTarget,(pop)=>{
    const head=document.createElement("div");head.className="menu-head";
    head.innerHTML=`<div style="display:flex;gap:14px;align-items:center">${avatarHtml("K")}
      <div><strong>Ktube local</strong><div class="muted small">@ktube-local</div></div></div>`;
    pop.append(head);
    menuBtn(pop,"library","Bạn / thư viện",()=>navTo("library"));
    menuBtn(pop,"history","Nhật ký xem",()=>navTo("history"));
    menuBtn(pop,"moon","Giao diện: "+(state.settings.theme==="light"?"Sáng":"Tối"),
      ()=>$("#themeBtn").click());
    menuBtn(pop,"gear","Cài đặt / API key",()=>$("#settingsBtn").click());
    const sep=document.createElement("div");sep.className="menu-sep";pop.append(sep);
    const foot=document.createElement("div");
    foot.className="muted small";foot.style.padding="6px 16px 10px";
    foot.textContent="Dữ liệu local trên máy này · phát bằng trình phát chính thức của YouTube";
    pop.append(foot);
  });};
document.addEventListener("click",(e)=>{
  if(!e.target.closest("#menuPop")&&!e.target.closest("[data-a='menu']")&&
     !["createBtn","bellBtn","avatarBtn","mobileCreate","watchMenuBtn"]
       .includes(e.target.closest("button")?.id)) closeMenu();
});
addEventListener("scroll",closeMenu,{passive:true});

$("#importBtn").onclick=openImport;
$("#emptyImport").onclick=openImport;
$("#youImport").onclick=openImport;
$("#emptyPaste").onclick=()=>searchInput.focus();
$("#importFile").onchange=(e)=>{
  if(e.target.files.length)importFiles(e.target.files);e.target.value="";};
$("#importDlgClose").onclick=()=>$("#importDlg").close();
$("#importCancel").onclick=()=>$("#importDlg").close();
$("#importPaste").addEventListener("input",previewImport);
$("#importRun").onclick=()=>{
  const text=$("#importPaste").value;
  if(!text.trim()){toast("Dán link hoặc chọn file trước");return;}
  applyImport(parseImportText(text));
  $("#importPaste").value="";previewImport();$("#importDlg").close();};
$("#importClipboard").onclick=async()=>{
  try{$("#importPaste").value=await navigator.clipboard.readText();previewImport();}
  catch(_){toast("Trình duyệt chưa cho đọc clipboard — bấm Ctrl+V vào ô dán");$("#importPaste").focus();}};
const importDrop=$("#importDrop");
importDrop.onclick=()=>$("#importDlgFile").click();
importDrop.onkeydown=(e)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("#importDlgFile").click();}};
$("#importDlgFile").onchange=(e)=>{
  if(e.target.files.length){importFiles(e.target.files);$("#importDlg").close();}
  e.target.value="";};
for(const ev of ["dragenter","dragover"]) importDrop.addEventListener(ev,(e)=>{
  e.preventDefault();importDrop.classList.add("drag");});
for(const ev of ["dragleave","drop"]) importDrop.addEventListener(ev,(e)=>{
  e.preventDefault();importDrop.classList.remove("drag");});
importDrop.addEventListener("drop",(e)=>{
  if(e.dataTransfer.files.length){importFiles(e.dataTransfer.files);$("#importDlg").close();}});
$("#refreshBtn").onclick=refreshFeed;
$("#refreshFeed2").onclick=refreshFeed;
$("#subsLayoutBtn").onclick=()=>{
  state.settings.subsLayout=state.settings.subsLayout==="list"?"grid":"list";
  save();renderSubs();};
$("#addChannelForm").onsubmit=(e)=>{e.preventDefault();
  const c=parseChannel($("#channelInput").value);
  if(c){subscribe(c);$("#channelInput").value="";}
  else toast("Link kênh chưa hợp lệ (cần @handle hoặc channel ID)");};
$("#historySearch").addEventListener("input",renderHistory);
$("#clearHistory").onclick=()=>{state.history=[];save();renderAll();toast("Đã xoá nhật ký xem");};
$("#pauseHistory").onclick=()=>{
  state.settings.pauseHistory=!state.settings.pauseHistory;save();renderHistory();
  toast(state.settings.pauseHistory?"Đã tạm dừng lưu nhật ký xem":"Đã bật lại lưu nhật ký xem");};
$("#youSettings").onclick=()=>$("#settingsBtn").click();
$("#themeBtn").onclick=()=>{
  const light=document.body.classList.toggle("light");
  state.settings.theme=light?"light":"dark";
  $("#themeLbl").textContent=light?"Sáng":"Tối";save();};
const fmtBytes=(n)=>{
  if(n<1024)return n+" B";
  if(n<1048576)return (n/1024).toFixed(1)+" KB";
  if(n<1073741824)return (n/1048576).toFixed(1)+" MB";
  return (n/1073741824).toFixed(2)+" GB";};
async function refreshCacheStats(){
  const el=$("#cacheStats");
  try{const j=await (await fetch("/api/cache")).json();
    el.textContent=`Đang dùng ${fmtBytes(j.totalBytes)} / ${fmtBytes(j.quotaBytes)} · `+
      `${j.files} file (thumbnail ${fmtBytes(j.thumbnails.bytes)}, RSS ${fmtBytes(j.feeds.bytes)}, `+
      `oEmbed ${fmtBytes(j.oembed.bytes)}). Cache cũ nhất tự bị dọn khi vượt hạn mức.`;
  }catch(_){el.textContent="Không đọc được thống kê cache local.";}
}
function refreshMetadataStats(){
  const n=Object.keys(state.metadata).length;
  $("#metadataStats").textContent=
    `${n} video đã có metadata offline (tiêu đề/kênh/mô tả) để tìm kiếm và xem thư viện khi mất mạng. `+
    `Video vẫn phát qua trình phát chính thức nên cần mạng để xem.`;
}
async function testApiKey(key){
  const status=$("#apiKeyStatus");
  if(!key){status.textContent="Chưa nhập key.";return false;}
  status.textContent="Đang kiểm tra…";
  try{
    const u="https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key="+
      encodeURIComponent(key);
    const j=await (await fetch(u)).json();
    if(j.items){status.textContent="Key dùng được. Tìm kiếm toàn YouTube đã sẵn sàng.";return true;}
    status.textContent="Key chưa dùng được: "+(j.error?.message||"API trả lỗi");
    return false;
  }catch(_){status.textContent="Không gọi được YouTube Data API (mạng/API).";return false;}
}
$("#settingsBtn").onclick=()=>{
  $("#apiKeyInput").value=state.settings.apiKey||"";
  $("#apiKeyStatus").textContent=state.settings.apiKey?
    "Đã có key local. Bấm Kiểm tra để xác minh lại.":"Chưa có key — vẫn tìm kiếm local + feed RSS.";
  $("#cacheQuotaInput").value=state.settings.cacheQuotaMb||256;
  $("#smartRecommendSet").checked=state.settings.smartRecommend!==false;
  $("#autoNextSet").checked=!!state.settings.autoplayNext;
  $("#pauseHistorySet").checked=!!state.settings.pauseHistory;
  refreshCacheStats();refreshMetadataStats();
  $("#settingsDlg").showModal();};
$("#settingsClose").onclick=()=>$("#settingsDlg").close();
$("#cancelSettings").onclick=()=>$("#settingsDlg").close();
$("#testApiKey").onclick=()=>testApiKey($("#apiKeyInput").value.trim());
$("#removeApiKey").onclick=()=>{
  $("#apiKeyInput").value="";state.settings.apiKey="";save();
  $("#apiKeyStatus").textContent="Đã xoá key khỏi dữ liệu local.";};
$("#pruneCache").onclick=async()=>{
  const quota=Math.max(16,Math.min(8192,Number($("#cacheQuotaInput").value)||256));
  state.settings.cacheQuotaMb=quota;save();
  try{const j=await (await fetch("/api/cache/prune?quota_mb="+quota,{method:"POST"})).json();
    toast(`Đã dọn ${j.removed} file cache cũ`);refreshCacheStats();}
  catch(_){toast("Dọn cache thất bại");}};
$("#clearCache").onclick=async()=>{
  if(!confirm("Xoá toàn bộ cache thumbnail/RSS/oEmbed? Thư viện và ghi chú vẫn giữ."))return;
  try{const j=await (await fetch("/api/cache/clear",{method:"POST"})).json();
    toast(`Đã xoá ${j.removed} file cache`);refreshCacheStats();}
  catch(_){toast("Xoá cache thất bại");}};
$("#exportMetadata").onclick=()=>{
  const blob=new Blob([JSON.stringify({app:"ktube",kind:"offline-metadata",
    exportedAt:new Date().toISOString(),metadata:state.metadata},null,2)],
    {type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="ktube-metadata.json";a.click();URL.revokeObjectURL(a.href);};
$("#importMetadataBtn").onclick=()=>$("#importMetadataFile").click();
$("#importMetadataFile").onchange=async(e)=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  try{const j=JSON.parse(await file.text());
    const meta=j.metadata||j;let n=0;
    for(const v of Object.values(meta)) if(rememberMeta(v))n++;
    save();renderAll();refreshMetadataStats();toast(`Đã nhập metadata cho ${n} video`);}
  catch(_){toast("File metadata chưa hợp lệ");}};
$("#saveSettings").onclick=()=>{
  state.settings.apiKey=$("#apiKeyInput").value.trim();
  state.settings.cacheQuotaMb=Math.max(16,Math.min(8192,
    Number($("#cacheQuotaInput").value)||256));
  state.settings.smartRecommend=$("#smartRecommendSet").checked;
  state.settings.autoplayNext=$("#autoNextSet").checked;
  state.settings.pauseHistory=$("#pauseHistorySet").checked;
  save();renderAll();$("#settingsDlg").close();toast("Đã lưu cài đặt local");
  fetch("/api/cache/prune?quota_mb="+state.settings.cacheQuotaMb,{method:"POST"}).catch(()=>{});};

/* watch actions */
$("#likeBtn").onclick=()=>toggleLike(current);
$("#dislikeBtn").onclick=()=>{
  if(!current)return;
  if(state.disliked.some(v=>v.id===current.id))
    state.disliked=state.disliked.filter(v=>v.id!==current.id);
  else{state.disliked.unshift({...current,at:Date.now()});
    state.liked=state.liked.filter(v=>v.id!==current.id);}
  save();renderAll();};
$("#shareBtn").onclick=()=>current&&shareVideo(current);
$("#saveBtn").onclick=()=>openSave(current);
$("#theatreBtn").onclick=()=>document.body.classList.toggle("theatre");
$("#watchMenuBtn").onclick=(e)=>{
  if(!current)return;
  openMenu(e.currentTarget,(pop)=>{
    menuBtn(pop,"queue","Thêm vào hàng đợi",()=>addQueue(current));
    menuBtn(pop,"note","Ghi chú theo mốc",()=>$("#noteInput").focus());
    menuBtn(pop,"external","Mở trên YouTube",()=>
      window.open("https://www.youtube.com/watch?v="+current.id,"_blank","noopener"));
    menuBtn(pop,"x","Đóng trình phát (miniplayer)",()=>navTo("home"));
  });};
$("#subscribeBtn").onclick=()=>{
  if(!current?.channel){toast("Chưa rõ kênh");return;}
  const on=state.subscriptions.some(c=>c.name===current.channel);
  if(on){state.subscriptions=state.subscriptions.filter(c=>c.name!==current.channel);
    save();renderAll();toast("Đã huỷ đăng ký "+current.channel);return;}
  subscribe({name:current.channel,channelId:current.channelId,
    handle:current.channelUrl?.match(/@[\w.-]+/)?.[0]});};
$("#descCard").onclick=()=>{descOpen=!descOpen;paintDesc();};
$("#openComments").onclick=()=>current&&
  window.open("https://www.youtube.com/watch?v="+current.id,"_blank","noopener");
$("#noteForm").onsubmit=(e)=>{e.preventDefault();
  const text=$("#noteInput").value.trim(); if(!current||!text)return;
  const t=Math.floor(player?.getCurrentTime?player.getCurrentTime():0);
  const tag=$("#noteTag").value.trim();
  (state.notes[current.id]=state.notes[current.id]||[]).push({t,text,tag,at:Date.now()});
  if(tag&&!state.library.some(v=>v.id===current.id))
    state.library.unshift({...current,project:tag,at:Date.now()});
  $("#noteInput").value="";save();renderAll();toast("Đã ghi chú tại "+fmt(t));};
$("#exportNotes").onclick=()=>{
  let md="# Ktube research notes\n\n";
  for(const [id,notes] of Object.entries(state.notes)){
    const v=allKnown().find(x=>x.id===id);
    md+=`## ${v?.title||id}\nhttps://www.youtube.com/watch?v=${id}\n\n`;
    [...notes].sort((a,b)=>a.t-b.t).forEach(n=>
      md+=`- [${fmt(n.t)}](https://www.youtube.com/watch?v=${id}&t=${n.t}s) ${n.text}${n.tag?" #"+n.tag:""}\n`);
    md+="\n";}
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([md],{type:"text/markdown"}));
  a.download="ktube-notes.md";a.click();URL.revokeObjectURL(a.href);};
$("#saveDlgClose").onclick=()=>$("#saveDlg").close();
$("#newPlaylistForm").onsubmit=(e)=>{e.preventDefault();
  const name=$("#newPlaylistName").value.trim(); if(!name)return;
  const pl={id:"pl"+Date.now(),name,items:saveTarget?[{...saveTarget,at:Date.now()}]:[]};
  state.playlists.push(pl);$("#newPlaylistName").value="";
  save();renderAll();$("#saveDlg").close();toast("Đã tạo danh sách "+name);};
$("#miniExpand").onclick=()=>{restorePlayerWrap();showView("watch");};
$("#miniClose").onclick=()=>{
  player?.stopVideo?.();restorePlayerWrap();current=null;};

/* keyboard: familiar video-app shortcuts */
document.addEventListener("keydown",(e)=>{
  const tag=(e.target.tagName||"").toLowerCase();
  if(e.key==="Escape"){closeMenu();closeGuideOverlay();
    document.body.classList.remove("mobile-search");return;}
  if(tag==="input"||tag==="textarea"||e.target.isContentEditable)return;
  const k=e.key.toLowerCase();
  if(k==="/"){e.preventDefault();searchInput.focus();searchInput.select();return;}
  if(view==="shorts"&&(e.key==="ArrowDown"||e.key==="ArrowUp")){
    e.preventDefault();
    const items=$$(".short-item");
    const cur=items.findIndex(i=>i.dataset.id===shortPlayerId);
    const next=items[Math.max(0,Math.min(items.length-1,
      cur+(e.key==="ArrowDown"?1:-1)))];
    if(next){next.scrollIntoView({behavior:"smooth"});
      const v=shortItems().find(x=>x.id===next.dataset.id);
      if(v)setTimeout(()=>activateShort(next,v),350);}
    return;}
  if(!player||view!=="watch")return;
  const seek=(d)=>player.seekTo(Math.max(0,player.getCurrentTime()+d),true);
  if(k===" "||k==="k"){e.preventDefault();
    player.getPlayerState()===1?player.pauseVideo():player.playVideo();}
  else if(e.key==="ArrowRight"||k==="l")seek(10);
  else if(e.key==="ArrowLeft"||k==="j")seek(-10);
  else if(e.key==="ArrowUp"){e.preventDefault();
    player.setVolume(Math.min(100,player.getVolume()+10));}
  else if(e.key==="ArrowDown"){e.preventDefault();
    player.setVolume(Math.max(0,player.getVolume()-10));}
  else if(k==="m")player.isMuted()?player.unMute():player.mute();
  else if(k==="f"){const w=$("#playerWrap");
    document.fullscreenElement?document.exitFullscreen():w.requestFullscreen();}
  else if(k==="t")document.body.classList.toggle("theatre");
  else if(k==="i")navTo("home");
  else if(k==="n"&&e.shiftKey)playNext();
  else if(/^[0-9]$/.test(k)&&player.getDuration)
    player.seekTo(player.getDuration()*Number(k)/10,true);
});

loadState().then(()=>{
  chipsArrows();
  if(params.get("chip")==="smart"){chip="smart";syncChips();renderAll();}
  if(params.get("open")==="settings") $("#settingsBtn").click();
  if(params.get("open")==="import") openImport();
  const v=params.get("v");
  if(v&&isId(v)) play({id:v});
  else if(state.subscriptions.some(c=>c.channelId)&&
      (!state.feedCache.length||Date.now()-(state.feedCache[0]?.fetchedAt||0)>36e5))
    refreshFeed();
});
