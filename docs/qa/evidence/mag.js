const OLD=require('/dev/shm/qa-old/lib/prayerEngine.js'); const NEW=require('/dev/shm/qa-new/lib/prayerEngine.js');
const KEYS=['fajr','sunrise','dhuhr','asr','maghrib','isha'];
const list=[['ID','Banda Aceh',5.5483,95.3238],['PS','Hebron',31.5326,35.0998],['IQ','Erbil',36.1901,44.0092],['IQ','Kirkuk',35.4681,44.3922],['ET','Mekelle',13.4967,39.4753],
['IQ','Basra',30.5081,47.7835],['IQ','Najaf',32.0,44.33],['IQ','Mosul',36.335,43.1189],['JO','Aqaba',29.5319,35.0061],['DZ','Tamanrasset',22.785,5.5228],['MA','Dakhla',23.6848,-15.9579],['LY','Ghadames',30.1337,9.5007]];
const dates=[new Date(2027,1,8),new Date(2027,5,21),new Date(2027,11,21)];
for(const [cc,n,lat,lng] of list){const co={lat,lng};const so=OLD.resolveSettings(co),sn=NEW.resolveSettings(co,undefined,cc);
 const mx={};for(const k of KEYS)mx[k]=0;
 for(const d of dates){const o=OLD.computeDay(co,d,so),m=NEW.computeDay(co,d,sn);for(const k of KEYS){const dm=(m[k]-o[k])/60000;if(Math.abs(dm)>Math.abs(mx[k]))mx[k]=Math.round(dm);}}
 console.log(n.padEnd(12),cc,so.method+'/'+so.asr,'->',sn.method+'/'+sn.asr,JSON.stringify(mx));}
