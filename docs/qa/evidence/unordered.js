const E=require('/dev/shm/qa-new/lib/prayerEngine.js'), O=require('/dev/shm/qa-old/lib/prayerEngine.js');
const places={Tromso:[69.6492,18.9553],Murmansk:[68.9585,33.0827],Longyearbyen:[78.2232,15.6267],Reykjavik:[64.1466,-21.9426],Fairbanks:[64.8378,-147.7164],Oslo:[59.9139,10.7522],Ushuaia:[-54.8019,-68.303],Hammerfest:[70.6634,23.6821]};
for(const [n,[lat,lng]] of Object.entries(places)){
  const c={lat,lng}; const row={};
  for(const rule of ['auto','middle_of_night','seventh_of_night','nearest_latitude']){
    let bad=0,badDays=[]; const s=E.resolveSettings(c,{highLatRule:rule});
    for(let d=0;d<365;d++){const day=new Date(2027,0,1+d);const t=E.computeDay(c,day,s); if(!E.isDayOrdered(t)){bad++; if(badDays.length<3)badDays.push(day.toISOString().slice(5,10));}}
    row[rule]=bad+(bad?' ('+badDays.join(',')+')':'');
  }
  // old main engine: same check for the default path
  let badOld=0;const so=O.resolveSettings(c);for(let d=0;d<365;d++){const day=new Date(2027,0,1+d);const t=O.computeDay(c,day,so);const ts=['fajr','sunrise','dhuhr','asr','maghrib','isha'].map(k=>t[k].getTime());for(let i=1;i<6;i++)if(!(ts[i]>ts[i-1])){badOld++;break;}}
  console.log(n.padEnd(13),'unordered days of 365 — main(default):',badOld,'| branch',JSON.stringify(row));
}
