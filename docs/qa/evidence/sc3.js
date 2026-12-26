const KHI={lat:24.8607,lng:67.0011,name:'Karachi, Pakistan',country:'PK',tz:'Asia/Karachi'};
const LON={lat:51.5072,lng:-0.1276,name:'London, United Kingdom',country:'GB',tz:'Europe/London'};
const TRO={lat:69.6492,lng:18.9553,name:'Tromsø, Norway',country:'NO',tz:'Europe/Oslo'};
const out=[];
out.push({name:'R-khi-1730-maghrib-next',path:'/tools/prayer',loc:KHI,now:[2027,2,10,17,30],browserTz:'Asia/Karachi',h:1000});
out.push({name:'R-khi-1730-maghrib-next-dark',path:'/tools/prayer',loc:KHI,now:[2027,2,10,17,30],browserTz:'Asia/Karachi',h:1000,theme:'dark'});
out.push({name:'R-khi-1730-maghrib-next-urdu',path:'/tools/prayer',loc:KHI,now:[2027,2,10,17,30],browserTz:'Asia/Karachi',h:1000,locale:'ur',rtl:true});
// narrow phone / ~1.3x text emulation (width 300 css px)
out.push({name:'N300-tro-pill-nearest-en',path:'/tools/prayer',loc:TRO,now:[2027,6,21,12,0],browserTz:'Europe/Oslo',h:1000,w:300,rule:'nearest_latitude'});
out.push({name:'N300-tro-pill-nearest-urdu',path:'/tools/prayer',loc:TRO,now:[2027,6,21,12,0],browserTz:'Europe/Oslo',h:1000,w:300,rule:'nearest_latitude',locale:'ur',rtl:true});
out.push({name:'N300-khi-ramadan-0200-en',path:'/tools/prayer',loc:KHI,now:[2027,2,10,2,0],browserTz:'Asia/Karachi',h:1000,w:300});
out.push({name:'N300-khi-ramadan-0200-urdu',path:'/tools/prayer',loc:KHI,now:[2027,2,10,2,0],browserTz:'Asia/Karachi',h:1000,w:300,locale:'ur',rtl:true});
out.push({name:'N300-tro-settings-urdu',path:'/tools/salah-settings',loc:TRO,now:[2027,6,21,12,0],browserTz:'Europe/Oslo',h:2900,w:300,locale:'ur',rtl:true});
out.push({name:'N300-tro-settings-en',path:'/tools/salah-settings',loc:TRO,now:[2027,6,21,12,0],browserTz:'Europe/Oslo',h:2700,w:300});
module.exports=out;
