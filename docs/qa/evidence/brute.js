const E=require('/dev/shm/qa-new/lib/prayerEngine.js');
const lats=[48.5,50,52,54,56,58,60,62,64,66,68,70,75,80];
const lngs=[-150,-22,0,19,90];
let worst={fast:0}, over19=0, n=0, unordered=0, nonfinite=0, maxEarlierMin=0, maxEarlier=null, mismatchAutoNormalDay=0, normalDays=0;
const t0=Date.now();
for(const sgn of [1,-1]) for(const la of lats) for(const lo of lngs){
  const c={lat:sgn*la,lng:lo};
  const sAuto=E.resolveSettings(c,{highLatRule:'auto'},null), sNear=E.resolveSettings(c,{highLatRule:'nearest_latitude'},null);
  for(let d=0;d<365;d+=1){
    const day=new Date(2027,0,1+d);
    const t=E.computeDay(c,day,sNear), a=E.computeDay(c,day,sAuto);
    n++;
    const f=E.fastLengthMinutes(t);
    if(!Number.isFinite(f)){nonfinite++;continue;}
    if(!E.isDayOrdered(t))unordered++;
    if(f>=19*60){over19++; if(f>worst.fast)worst={fast:f,lat:c.lat,lng:lo,date:day.toDateString()};}
    // iftar earlier than the local (auto) sunset: how much
    const early=(a.maghrib-t.maghrib)/60000;
    if(early>maxEarlierMin){maxEarlierMin=early;maxEarlier={lat:c.lat,lng:lo,date:day.toDateString()};}
    // on a "normal" day nearest must equal auto
    if(!E.isTwilightAbsent(c,day,sNear)&&E.isDayOrdered(a)){normalDays++; if(t.fajr.getTime()!==a.fajr.getTime()||t.maghrib.getTime()!==a.maghrib.getTime())mismatchAutoNormalDay++;}
  }
}
console.log({cases:n,nonfinite,unordered,over19Count:over19,worstOver19:worst,maxIftarEarlierThanLocalSunsetMin:Math.round(maxEarlierMin),at:maxEarlier,normalDays,nearestNeqAutoOnNormalDays:mismatchAutoNormalDay,secs:((Date.now()-t0)/1000).toFixed(1)});
