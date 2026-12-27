const fs=require('fs');
const OLD=require('/dev/shm/qa-old/lib/prayerEngine.js');
const NEW=require('/dev/shm/qa-new/lib/prayerEngine.js');
const cities=require('./cities.js');
const KEYS=['fajr','sunrise','dhuhr','asr','maghrib','isha'];
const DATES=[[0,15],[1,8],[2,20],[3,15],[4,15],[5,21],[6,15],[7,15],[8,23],[9,15],[10,15],[11,21]].map(([m,d])=>new Date(2027,m,d));
// declared intentional differences, parsed from the developers' own test file
const src=fs.readFileSync('/home/muhammad-waleed-hassan/Sukoon/Sukoon-App/__tests__/prayerProfiles.test.ts','utf8');
const decl=[...src.matchAll(/\{ country: '(\w+)', name: '([^']+)', lat: ([-\d.]+), lng: ([-\d.]+), was: '(\w+)', now: '(\w+)'/g)].map(m=>({country:m[1],name:m[2],lat:+m[3],lng:+m[4],was:m[5],now:m[6]}));
const isDeclared=(cc,c)=>decl.some(d=>d.country===cc&&Math.abs(d.lat-c.lat)<1e-9&&Math.abs(d.lng-c.lng)<1e-9);
const eq=(a,b)=>{const x=a.getTime(),y=b.getTime();return (Number.isNaN(x)&&Number.isNaN(y))||x===y;};
function diffKeys(a,b){return KEYS.filter(k=>!eq(a[k],b[k]));}
const out={declared:decl.length, cities:cities.length, dates:DATES.length, cells:cities.length*DATES.length*KEYS.length};
const stats={ a:{northLE48:{cells:0,diff:0,days:0},northGT48:{cells:0,diff:0,days:0},southLE48:{cells:0,diff:0,days:0},southGT48:{cells:0,diff:0,days:0,onlyFajrIsha:0}},
              b:{LE48:{days:0,diffDays:0,declaredDays:0,undeclaredDays:0},GT48N:{days:0,diffDays:0},GT48S:{days:0,diffDays:0}} };
const diffs={a_LE48:[],a_GT48N:[],a_GT48S:[],b_declared:[],b_undeclared:[],b_GT48N:[],b_GT48S:[]};
const settingsDiffA=[]; const nanCount={old:0,new:0};
const undeclaredCities=new Map(); const declaredCities=new Map();
for(const [cc,name,lat,lng] of cities){
  const co={lat,lng};
  const sOld=OLD.resolveSettings(co), sNew=NEW.resolveSettings(co), sNewC=NEW.resolveSettings(co,undefined,cc);
  if(JSON.stringify(sOld)!==JSON.stringify(sNew)) settingsDiffA.push({name,sOld,sNew});
  const abs=Math.abs(lat), hemi=lat<0?'south':'north', hi=abs>48;
  for(const date of DATES){
    const o=OLD.computeDay(co,date,sOld);
    const n=NEW.computeDay(co,date,sNew);
    const nc=NEW.computeDay(co,date,sNewC);
    for(const k of KEYS){ if(Number.isNaN(o[k].getTime()))nanCount.old++; if(Number.isNaN(nc[k].getTime())||Number.isNaN(n[k].getTime()))nanCount.new++; }
    // (a) no country
    const da=diffKeys(o,n);
    const bucket=hi?(hemi==='south'?'southGT48':'northGT48'):(hemi==='south'?'southLE48':'northLE48');
    const sa=stats.a[bucket]; sa.cells+=6; sa.diff+=da.length; sa.days++; 
    if(da.length){ const dk=hi?(hemi==='south'?'a_GT48S':'a_GT48N'):'a_LE48'; diffs[dk].push({city:name,cc,lat,date:date.toDateString(),keys:da,oldFajr:o.fajr.toISOString(),newFajr:n.fajr.toISOString()});
      if(bucket==='southGT48' && da.every(k=>k==='fajr'||k==='isha')) stats.a.southGT48.onlyFajrIsha++; }
    if(bucket!=='southGT48' && bucket!=='northGT48' && da.length){}
    // (b) correct country vs OLD
    const db=diffKeys(o,nc);
    const bb= hi?(hemi==='south'?'GT48S':'GT48N'):'LE48';
    const sb=stats.b[bb]; sb.days++;
    if(db.length){ sb.diffDays++;
      const rec={city:name,cc,lat,lng,date:date.toDateString(),keys:db,oldMethod:sOld.method+'/'+sOld.asr,newMethod:sNewC.method+'/'+sNewC.asr};
      if(bb==='LE48'){ if(isDeclared(cc,{lat,lng})){sb.declaredDays++;diffs.b_declared.push(rec);declaredCities.set(name,rec);} else {sb.undeclaredDays++;diffs.b_undeclared.push(rec);undeclaredCities.set(name,rec);} }
      else diffs[bb==='GT48N'?'b_GT48N':'b_GT48S'].push(rec);
    }
  }
}
// declared entries that never produced a diff in the grid (list honesty)
const declaredNoDiff=decl.filter(d=>!declaredCities.has(d.name));
console.log(JSON.stringify(out));
console.log('NaN cells old/new:',JSON.stringify(nanCount));
console.log('(a) NO COUNTRY — old vs new, resolveSettings() deep-equal differences:',settingsDiffA.length);
console.log('(a) stats:',JSON.stringify(stats.a,null,1));
console.log('(b) WITH CORRECT COUNTRY — city-days that differ from old:',JSON.stringify(stats.b));
console.log('(b) distinct undeclared cities:',[...undeclaredCities.keys()].length,'declared cities that differ:',[...declaredCities.keys()].join(', '));
console.log('declared but no diff seen in grid:',declaredNoDiff.map(d=>d.name).join(', ')||'none');
for(const k of Object.keys(diffs)){ console.log('\n== first 10 of',k,'(total',diffs[k].length,')'); for(const d of diffs[k].slice(0,10)) console.log(JSON.stringify(d)); }
console.log('\nUNDECLARED city list:'); for(const [n,r] of undeclaredCities) console.log(' ',n,r.cc,r.lat,r.lng,'old',r.oldMethod,'->',r.newMethod,'keys',r.keys.join(','));
fs.writeFileSync('/dev/shm/qa-out/grid-result.json',JSON.stringify({out,stats,diffCounts:Object.fromEntries(Object.entries(diffs).map(([k,v])=>[k,v.length])),undeclared:[...undeclaredCities.values()],declared:[...declaredCities.values()].length},null,1));
