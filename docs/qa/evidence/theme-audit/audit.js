// Theme audit screenshot batch (see README.md). Static server on 127.0.0.1 only; all non-local requests are blocked via CDP Fetch.
const http=require('http'),fs=require('fs'),path=require('path'),cp=require('child_process');
const WS=require('ws');
const ROOT=process.env.AUDIT_ROOT||'/dev/shm/theme-audit-web', PORT=+(process.env.AUDIT_PORT||8761), DBG=+(process.env.AUDIT_DBG||9461);
const CHROME_DIR=process.env.AUDIT_CHROME_DIR||'/dev/shm/theme-audit-chrome';
const OUT=process.env.AUDIT_OUT||'/dev/shm/theme-audit-shots'; fs.mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.ttf':'font/ttf','.otf':'font/otf','.woff':'font/woff','.woff2':'font/woff2','.svg':'image/svg+xml','.wav':'audio/wav','.mp3':'audio/mpeg','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{
  let p=decodeURIComponent(req.url.split('?')[0]);
  if(p==='/__blank'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<!doctype html><title>b</title>');}
  let f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)){res.writeHead(403);return res.end();}
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()) f=path.join(ROOT,'index.html');
  res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(res);
}).listen(PORT,'127.0.0.1');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function getJSON(url,method='GET'){return new Promise((res,rej)=>{const u=new URL(url);const r=http.request({host:u.hostname,port:u.port,path:u.pathname+u.search,method},resp=>{let d='';resp.on('data',c=>d+=c);resp.on('end',()=>{try{res(JSON.parse(d))}catch(e){res(d)}})});r.on('error',rej);r.end();});}
class CDP{constructor(url){this.id=0;this.cb=new Map();this.ev=[];this.h=[];this.ws=new WS(url);this.ready=new Promise(r=>this.ws.on('open',r));
  this.ws.on('message',m=>{const j=JSON.parse(m);if(j.id&&this.cb.has(j.id)){const{res,rej}=this.cb.get(j.id);this.cb.delete(j.id);j.error?rej(new Error(JSON.stringify(j.error))):res(j.result);}else if(j.method){this.ev.push(j);this.h.forEach(f=>f(j));}});}
  send(method,params={}){const id=++this.id;return new Promise((res,rej)=>{this.cb.set(id,{res,rej});this.ws.send(JSON.stringify({id,method,params}));});}
  close(){this.ws.close();}}

const FIX=require('./fixtures.js');

async function shoot(sc){
  const tgt=await getJSON(`http://127.0.0.1:${DBG}/json/new?about:blank`,'PUT');
  const c=new CDP(tgt.webSocketDebuggerUrl); await c.ready;
  let blocked=0;
  c.h.push(async j=>{ if(j.method==='Fetch.requestPaused'){ const u=j.params.request.url; const ok=/^(http:\/\/127\.0\.0\.1:|data:|blob:|about:)/.test(u);
      try{ if(ok) await c.send('Fetch.continueRequest',{requestId:j.params.requestId}); else {blocked++; await c.send('Fetch.failRequest',{requestId:j.params.requestId,errorReason:'BlockedByClient'});} }catch(e){} } });
  await c.send('Page.enable');await c.send('Runtime.enable');
  await c.send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
  const w=sc.w||390, h=sc.h||844;
  await c.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:true});
  await c.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Karachi'});
  const ls=Object.assign({},FIX.base(sc.fix||{}));
  ls['@sukoon_theme']=sc.theme||'light';
  if(sc.locale)ls['sukoon_locale']=sc.locale;
  Object.assign(ls,sc.ls||{});
  const [Y,M,D,hh,mi]=sc.now||[2026,12,27,14,10];
  const script=`(function(){
    try{ if(!sessionStorage.getItem('__seeded')){ const ls=${JSON.stringify(ls)}; for(const k in ls) localStorage.setItem(k,ls[k]); sessionStorage.setItem('__seeded','1'); } }catch(e){}
    const R=Date; const target=new R(${Y},${M-1},${D},${hh},${mi},0).getTime(); const off=target-R.now();
    class FD extends R{constructor(...a){ if(a.length===0) super(R.now()+off); else super(...a);} static now(){return R.now()+off;} }
    window.Date=FD;
    ${sc.rtl?`document.addEventListener('DOMContentLoaded',()=>{document.documentElement.dir='rtl';document.documentElement.lang='ur';});`:''}
  })();`;
  await c.send('Page.addScriptToEvaluateOnNewDocument',{source:script});
  await c.send('Page.navigate',{url:`http://127.0.0.1:${PORT}/__blank`});await sleep(500);
  await c.send('Runtime.evaluate',{expression:'localStorage.clear();sessionStorage.clear();true'});
  await c.send('Page.navigate',{url:`http://127.0.0.1:${PORT}${sc.path}`});
  await sleep(sc.wait||6500);
  if(sc.after){ try{ await c.send('Runtime.evaluate',{expression:sc.after,awaitPromise:true}); }catch(e){} await sleep(sc.afterWait||1200); }
  const info=await c.send('Runtime.evaluate',{returnByValue:true,expression:`(()=>{const b=document.body.innerText||'';const sw=document.documentElement.scrollWidth,cw=document.documentElement.clientWidth;
    // tallest scrollable content height
    let maxH=0;for(const e of document.querySelectorAll('*')){const r=e.getBoundingClientRect();if(r.bottom>maxH&&r.width>0)maxH=r.bottom;}
    return {len:b.length,nan:(b.match(/NaN|Invalid Date|undefined|\\[object/g)||[]).length,hscroll:sw>cw?sw+'>'+cw:'',maxBottom:Math.round(maxH),head:b.slice(0,90).replace(/\\n/g,' | ')};})()`});
  const shot=await c.send('Page.captureScreenshot',{format:'png',fromSurface:true});
  fs.writeFileSync(path.join(OUT,sc.name+'.png'),Buffer.from(shot.data,'base64'));
  if(sc.full && info.result.value.maxBottom>900){
    const H=Math.min(info.result.value.maxBottom+4,3200);
    await c.send('Emulation.setDeviceMetricsOverride',{width:w,height:H,deviceScaleFactor:2,mobile:true}); await sleep(1800);
    const s3=await c.send('Page.captureScreenshot',{format:'png',fromSurface:true}); fs.writeFileSync(path.join(OUT,sc.name+'-full.png'),Buffer.from(s3.data,'base64'));
  }
  if(sc.extra){ for(const ex of sc.extra){ try{ await c.send('Runtime.evaluate',{expression:ex.js,awaitPromise:true}); }catch(e){} await sleep(ex.wait||1000); const s2=await c.send('Page.captureScreenshot',{format:'png',fromSurface:true}); fs.writeFileSync(path.join(OUT,ex.name+'.png'),Buffer.from(s2.data,'base64')); } }
  const errs=c.ev.filter(e=>(e.method==='Runtime.exceptionThrown')).map(e=>'EXC '+((e.params.exceptionDetails.exception&&e.params.exceptionDetails.exception.description)||e.params.exceptionDetails.text).slice(0,160));
  await getJSON(`http://127.0.0.1:${DBG}/json/close/${tgt.id}`);c.close();
  return {name:sc.name,blocked,info:info.result.value,errs:[...new Set(errs)].slice(0,3)};
}
(async()=>{
  const scenarios=require(process.argv[2]);
  const only=process.argv[3]?new RegExp(process.argv[3]):null;
  const chrome=cp.spawn('/usr/bin/google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--user-data-dir='+CHROME_DIR,'--remote-debugging-port='+DBG,'--remote-debugging-address=127.0.0.1','--no-first-run','--disable-extensions','--proxy-server=127.0.0.1:9','about:blank'],{stdio:'ignore'});
  fs.writeFileSync(CHROME_DIR+'-pids.txt',String(chrome.pid)+'\n'+process.pid+'\n');
  for(let i=0;i<40;i++){try{await getJSON(`http://127.0.0.1:${DBG}/json/version`);break;}catch(e){await sleep(250);}}
  const results=[];
  for(const sc of scenarios){ if(only&&!only.test(sc.name))continue; try{const r=await shoot(sc);results.push(r);console.log(JSON.stringify(r));}catch(e){console.log('FAILED',sc.name,e.message);} }
  fs.writeFileSync(OUT+'/_results-'+Date.now()+'.json',JSON.stringify(results,null,1));
  chrome.kill();server.close();process.exit(0);
})();
