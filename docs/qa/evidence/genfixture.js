const fs=require('fs'),crypto=require('crypto');
const OLD=require('/dev/shm/qa-old/lib/prayerEngine.js');
const cities=require('./cities.js');
const KEYS=['fajr','sunrise','dhuhr','asr','maghrib','isha'];
const DATES=[[0,15],[1,8],[2,20],[3,15],[4,15],[5,21],[6,15],[7,15],[8,23],[9,15],[10,15],[11,21]];
const h=(arr)=>crypto.createHash('sha1').update(arr.join(',')).digest('hex').slice(0,10);
const out={ meta:{ source:'lib/prayerEngine.ts of git commit bfae82d (main), resolveSettings(coords) with NO country and NO prefs, computeDay on local civil dates 2027-[m]-[d]', dates:DATES.map(([m,d])=>`2027-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`), hash:'sha1(epochMs of [fajr,sunrise,dhuhr,asr,maghrib,isha].join(","))[0:10]; partial = same without fajr and isha' }, cities:{} };
const list=[];
for(const [cc,name,lat,lng] of cities){
  const c={lat,lng}; const s=OLD.resolveSettings(c);
  const all=[],partial=[];
  for(const [m,d] of DATES){const t=OLD.computeDay(c,new Date(2027,m,d),s); const ms=KEYS.map(k=>String(t[k].getTime())); all.push(h(ms)); partial.push(h([ms[1],ms[2],ms[3],ms[4]]));}
  out.cities[`${cc}|${name}`]={all,partial};
  list.push({cc,name,lat,lng});
}
fs.writeFileSync('/home/muhammad-waleed-hassan/Sukoon/Sukoon-App/__tests__/fixtures/mainBaselineGrid.json',JSON.stringify(out));
fs.writeFileSync('/home/muhammad-waleed-hassan/Sukoon/Sukoon-App/__tests__/fixtures/qaCities.json',JSON.stringify(list));
console.log('cities',list.length,'bytes',fs.statSync('/home/muhammad-waleed-hassan/Sukoon/Sukoon-App/__tests__/fixtures/mainBaselineGrid.json').size);
