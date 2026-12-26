const http=require('http'),fs=require('fs'),path=require('path'),cp=require('child_process');
const WS=require('/home/muhammad-waleed-hassan/Sukoon/Sukoon-App/node_modules/ws');
const ROOT='/dev/shm/qa-web', PORT=8099, DBG=9333, OUT='/tmp/claude-1000/s/675968089878/scratchpad/qa-shots';
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.ttf':'font/ttf','.otf':'font/otf','.woff':'font/woff','.woff2':'font/woff2','.svg':'image/svg+xml','.wav':'audio/wav','.mp3':'audio/mpeg','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{
  let p=decodeURIComponent(req.url.split('?')[0]); let f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)){res.writeHead(403);return res.end();}
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()) f=path.join(ROOT,'index.html');
  res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(res);
}).listen(PORT);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function getJSON(url,method='GET'){return new Promise((res,rej)=>{const u=new URL(url);const r=http.request({host:u.hostname,port:u.port,path:u.pathname+u.search,method},resp=>{let d='';resp.on('data',c=>d+=c);resp.on('end',()=>{try{res(JSON.parse(d))}catch(e){res(d)}})});r.on('error',rej);r.end();});}
class CDP{constructor(url){this.id=0;this.cb=new Map();this.ev=[];this.ws=new WS(url);this.ready=new Promise(r=>this.ws.on('open',r));
  this.ws.on('message',m=>{const j=JSON.parse(m);if(j.id&&this.cb.has(j.id)){const{res,rej}=this.cb.get(j.id);this.cb.delete(j.id);j.error?rej(new Error(JSON.stringify(j.error))):res(j.result);}else if(j.method){this.ev.push(j);}});}
  send(method,params={}){const id=++this.id;return new Promise((res,rej)=>{this.cb.set(id,{res,rej});this.ws.send(JSON.stringify({id,method,params}));});}
  close(){this.ws.close();}}
const pad=n=>String(n).padStart(2,'0');
async function shoot(sc){
  const tgt=await getJSON(`http://127.0.0.1:${DBG}/json/new?about:blank`,'PUT');
  const c=new CDP(tgt.webSocketDebuggerUrl); await c.ready;
  await c.send('Page.enable');await c.send('Runtime.enable');await c.send('Log.enable');
  await c.send('Emulation.setDeviceMetricsOverride',{width:sc.w||390,height:sc.h||1500,deviceScaleFactor:2,mobile:true});
  await c.send('Emulation.setTimezoneOverride',{timezoneId:sc.browserTz||'Asia/Karachi'});
  const ls={};
  if(sc.loc){ls['sukoon_saved_location']=JSON.stringify(sc.loc);ls['sukoon_sched_coords']=JSON.stringify({lat:sc.loc.lat,lng:sc.loc.lng});}
  ls['@sukoon_theme']=sc.theme||'light';
  if(sc.locale)ls['sukoon_locale']=sc.locale;
  if(sc.rule)ls['sukoon_prayer_prefs']=JSON.stringify({v:1,highLatRule:sc.rule});
  Object.assign(ls,sc.ls||{});
  const [Y,M,D,h,mi]=sc.now||[0,0,0,0,0];
  const script=`(function(){
    try{ if(!sessionStorage.getItem('__seeded')){ const ls=${JSON.stringify(ls)}; for(const k in ls) localStorage.setItem(k,ls[k]); sessionStorage.setItem('__seeded','1'); } }catch(e){}
    ${sc.now?`const R=Date; const target=new R(${Y},${M-1},${D},${h},${mi},0).getTime(); const off=target-R.now();
    class FD extends R{constructor(...a){ if(a.length===0) super(R.now()+off); else super(...a);} static now(){return R.now()+off;} }
    window.Date=FD;`:''}
    ${sc.rtl?`document.addEventListener('DOMContentLoaded',()=>{document.documentElement.dir='rtl';document.documentElement.lang='ur';});`:''}
  })();`;
  await c.send('Page.addScriptToEvaluateOnNewDocument',{source:script});
  // clear storage from earlier scenarios on this origin
  await c.send('Page.navigate',{url:`http://127.0.0.1:${PORT}/__blank`});await sleep(600);
  await c.send('Runtime.evaluate',{expression:'localStorage.clear();sessionStorage.clear();true'});
  await c.send('Page.navigate',{url:`http://127.0.0.1:${PORT}${sc.path}`});
  await sleep(sc.wait||5500);
  if(sc.after){await c.send('Runtime.evaluate',{expression:sc.after,awaitPromise:true});await sleep(900);}
  const probe=await c.send('Runtime.evaluate',{returnByValue:true,expression:`(()=>{
    const q=(id)=>{const e=document.querySelector('[data-testid="'+id+'"]');if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),text:(e.innerText||'').slice(0,160),role:e.getAttribute('role'),attrs:Array.from(e.attributes).map(a=>a.name+'='+a.value).filter(x=>/^aria-(selected|checked)|^role/.test(x)).join(' ; '),aria:e.getAttribute('aria-label'),checked:e.getAttribute('aria-checked')};};
    const ids=['authority-line','authority-pill','highlat-section','highlat-opt-auto','highlat-opt-middle_of_night','highlat-opt-seventh_of_night','highlat-opt-nearest_latitude','highlat-hint','ramadan-caption-fajr','ramadan-caption-maghrib'];
    const o={};for(const i of ids)o[i]=q(i);
    const body=document.body.innerText;
    o.__nan=(body.match(/NaN|Invalid Date|undefined|\\[object/g)||[]);
    o.__rawKeys=(body.match(/\\bprayer\\.[a-zA-Z_.]+/g)||[]);
    o.__len=body.length; o.__scroll=Array.from(document.querySelectorAll('*')).filter(e=>e.scrollHeight>e.clientHeight+50&&getComputedStyle(e).overflowY!=='visible').map(e=>e.scrollTop+'/'+e.scrollHeight).slice(0,3);
    return o;})()`});
  const shot=await c.send('Page.captureScreenshot',{format:'png',fromSurface:true});
  fs.writeFileSync(path.join(OUT,sc.name+'.png'),Buffer.from(shot.data,'base64'));
  const errs=c.ev.filter(e=>(e.method==='Runtime.exceptionThrown')||(e.method==='Runtime.consoleAPICalled'&&['error'].includes(e.params.type))).map(e=>e.method==='Runtime.exceptionThrown'?('EXC '+(e.params.exceptionDetails.exception&&e.params.exceptionDetails.exception.description||e.params.exceptionDetails.text).slice(0,200)):('ERR '+e.params.args.map(a=>a.value||a.description||'').join(' ').slice(0,200)));
  await getJSON(`http://127.0.0.1:${DBG}/json/close/${tgt.id}`);c.close();
  return {name:sc.name,probe:probe.result.value,errs:[...new Set(errs)].slice(0,6)};
}
(async()=>{
  const scenarios=require(process.argv[2]);
  const chrome=cp.spawn('/usr/bin/google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--user-data-dir=/dev/shm/qa-chrome','--remote-debugging-port='+DBG,'--no-first-run','--disable-extensions','--allow-file-access-from-files','about:blank'],{stdio:'ignore'});
  for(let i=0;i<40;i++){try{await getJSON(`http://127.0.0.1:${DBG}/json/version`);break;}catch(e){await sleep(250);}}
  const only=process.argv[3]?new RegExp(process.argv[3]):null;
  const results=[];
  for(const sc of scenarios){ if(only&&!only.test(sc.name))continue; try{const r=await shoot(sc);results.push(r);console.log(JSON.stringify(r));}catch(e){console.log('FAILED',sc.name,e.message);} }
  fs.writeFileSync('/dev/shm/qa-out/shots-result.json',JSON.stringify(results,null,1));
  chrome.kill();server.close();process.exit(0);
})();
