const E = require('/dev/shm/qa-new/lib/prayerEngine.js');
const rows = [
 ['Lahore',31.5204,74.3587,'Asia/Karachi','PK','05:28','17:43'],
 ['Karachi',24.8607,67.0011,'Asia/Karachi','PK','05:53','18:22'],
 ['Islamabad',33.6844,73.0479,'Asia/Karachi','PK','05:35','17:45'],
 ['Multan',30.1575,71.5249,'Asia/Karachi','PK','05:39','17:56'],
 ['Peshawar',34.0151,71.5249,'Asia/Karachi','PK','05:41','17:51'],
 ['London',51.5074,-0.1278,'Europe/London','GB','05:34','17:02'],
 ['Dubai',25.2048,55.2708,'Asia/Dubai','AE','05:40','18:11'],
 ['New York',40.7128,-74.006,'America/New_York','US','05:42','17:22'],
];
const mz=(ms,tz)=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms));return (+p.find(x=>x.type==='hour').value%24)*60+ +p.find(x=>x.type==='minute').value};
const tm=s=>{const [h,m]=s.split(':').map(Number);return h*60+m};
const fmt=(m)=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
console.log('city | ref sehri | engine sehri | delta | ref iftar | engine iftar | delta | method/asr (region) | (country)');
for (const [c,lat,lng,tz,cc,s,i] of rows){
  const co={lat,lng};
  const t=E.computeDay(co,new Date(2027,1,8),E.resolveSettings(co));
  const t2=E.computeDay(co,new Date(2027,1,8),E.resolveSettings(co,undefined,cc));
  const a=mz(t.fajr.getTime(),tz), b=mz(t.maghrib.getTime(),tz);
  const a2=mz(t2.fajr.getTime(),tz), b2=mz(t2.maghrib.getTime(),tz);
  const r=E.resolveSettings(co), r2=E.resolveSettings(co,undefined,cc);
  console.log([c,s,fmt(a),a-tm(s),i,fmt(b),b-tm(i),r.method+'/'+r.asr,'country:',fmt(a2),a2-tm(s),fmt(b2),b2-tm(i),r2.method+'/'+r2.asr].join(' | '));
}
