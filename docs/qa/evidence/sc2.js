const KHI={lat:24.8607,lng:67.0011,name:'Karachi, Pakistan',country:'PK',tz:'Asia/Karachi'};
const LON={lat:51.5072,lng:-0.1276,name:'London, United Kingdom',country:'GB',tz:'Europe/London'};
const TRO={lat:69.6492,lng:18.9553,name:'Tromsø, Norway',country:'NO',tz:'Europe/Oslo'};
const T={KHI:'Asia/Karachi',LON:'Europe/London',TRO:'Europe/Oslo'};
const out=[];
const NOW_REG={KHI:[2026,12,26,12,0],LON:[2026,12,26,12,0],TRO:[2027,6,21,12,0]};
const L={KHI,LON,TRO};
for(const city of ['KHI','LON','TRO']){
  for(const v of [['light',{}],['dark',{theme:'dark'}],['urdu',{locale:'ur',rtl:true}]]){
    out.push({name:`P-${city.toLowerCase()}-${v[0]}`,path:'/tools/prayer',loc:L[city],now:NOW_REG[city],browserTz:T[city],h:1000,...v[1]});
  }
}
out.push({name:'P-tro-light-rule-middle',path:'/tools/prayer',loc:TRO,now:NOW_REG.TRO,browserTz:T.TRO,h:1000,rule:'middle_of_night'});
out.push({name:'P-tro-urdu-rule-nearest',path:'/tools/prayer',loc:TRO,now:NOW_REG.TRO,browserTz:T.TRO,h:1000,rule:'nearest_latitude',locale:'ur',rtl:true});
out.push({name:'P-lon-light-rule-seventh',path:'/tools/prayer',loc:LON,now:NOW_REG.LON,browserTz:T.LON,h:1000,rule:'seventh_of_night'});
// Ramadan 1448 (1 Ramadan = 8 Feb 2027)
out.push({name:'R-khi-0200-fajr-next',path:'/tools/prayer',loc:KHI,now:[2027,2,10,2,0],browserTz:T.KHI,h:1000});
out.push({name:'R-khi-1200-no-pill',path:'/tools/prayer',loc:KHI,now:[2027,2,10,12,0],browserTz:T.KHI,h:1000});
out.push({name:'R-khi-1630-maghrib-next',path:'/tools/prayer',loc:KHI,now:[2027,2,10,16,30],browserTz:T.KHI,h:1000});
out.push({name:'R-khi-1630-dark',path:'/tools/prayer',loc:KHI,now:[2027,2,10,16,30],browserTz:T.KHI,h:1000,theme:'dark'});
out.push({name:'R-khi-0200-urdu',path:'/tools/prayer',loc:KHI,now:[2027,2,10,2,0],browserTz:T.KHI,h:1000,locale:'ur',rtl:true});
out.push({name:'R-khi-1630-urdu',path:'/tools/prayer',loc:KHI,now:[2027,2,10,16,30],browserTz:T.KHI,h:1000,locale:'ur',rtl:true});
out.push({name:'R-lon-1200-pill',path:'/tools/prayer',loc:LON,now:[2027,2,10,12,0],browserTz:T.LON,h:1000});
out.push({name:'R-tro-1200-pill',path:'/tools/prayer',loc:TRO,now:[2027,2,10,12,0],browserTz:T.TRO,h:1000});
// non-Ramadan control: no captions
out.push({name:'R-control-khi-shaban-1630',path:'/tools/prayer',loc:KHI,now:[2027,2,5,16,30],browserTz:T.KHI,h:1000});
// Settings
out.push({name:'S-tro-light-midsummer',path:'/tools/salah-settings',loc:TRO,now:[2027,6,21,12,0],browserTz:T.TRO,h:2600});
out.push({name:'S-tro-dark-midsummer',path:'/tools/salah-settings',loc:TRO,now:[2027,6,21,12,0],browserTz:T.TRO,h:2600,theme:'dark'});
out.push({name:'S-tro-urdu-midsummer',path:'/tools/salah-settings',loc:TRO,now:[2027,6,21,12,0],browserTz:T.TRO,h:2600,locale:'ur',rtl:true});
out.push({name:'S-tro-nearest-selected',path:'/tools/salah-settings',loc:TRO,now:[2027,6,21,12,0],browserTz:T.TRO,h:2600,rule:'nearest_latitude'});
out.push({name:'S-tro-winter-no-hint',path:'/tools/salah-settings',loc:TRO,now:[2027,2,10,12,0],browserTz:T.TRO,h:2600});
out.push({name:'S-lon-midsummer',path:'/tools/salah-settings',loc:LON,now:[2027,6,21,12,0],browserTz:T.LON,h:2600});
out.push({name:'S-khi-absent',path:'/tools/salah-settings',loc:KHI,now:[2027,2,10,12,0],browserTz:T.KHI,h:2600});
out.push({name:'S-tro-deeplink-focus-highlat',path:'/tools/salah-settings?focus=highlat',loc:TRO,now:[2027,6,21,12,0],browserTz:T.TRO,w:390,h:844,wait:7000});
out.push({name:'S-tro-no-focus-viewport',path:'/tools/salah-settings',loc:TRO,now:[2027,6,21,12,0],browserTz:T.TRO,w:390,h:844});
module.exports=out;
