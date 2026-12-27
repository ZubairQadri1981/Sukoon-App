const NOW=Date.now();
const S=`1|Al-Fatihah|الفاتحة|The Opening|7|Meccan
2|Al-Baqarah|البقرة|The Cow|286|Medinan
3|Aal-Imran|آل عمران|Family of Imran|200|Medinan
4|An-Nisa|النساء|The Women|176|Medinan
5|Al-Ma'idah|المائدة|The Table Spread|120|Medinan
6|Al-An'am|الأنعام|The Cattle|165|Meccan
7|Al-A'raf|الأعراف|The Heights|206|Meccan
8|Al-Anfal|الأنفال|The Spoils of War|75|Medinan
9|At-Tawbah|التوبة|The Repentance|129|Medinan
10|Yunus|يونس|Jonah|109|Meccan
11|Hud|هود|Hud|123|Meccan
12|Yusuf|يوسف|Joseph|111|Meccan
13|Ar-Ra'd|الرعد|The Thunder|43|Medinan
14|Ibrahim|إبراهيم|Abraham|52|Meccan
15|Al-Hijr|الحجر|The Rocky Tract|99|Meccan
16|An-Nahl|النحل|The Bee|128|Meccan
17|Al-Isra|الإسراء|The Night Journey|111|Meccan
18|Al-Kahf|الكهف|The Cave|110|Meccan
19|Maryam|مريم|Mary|98|Meccan
20|Ta-Ha|طه|Ta-Ha|135|Meccan
21|Al-Anbiya|الأنبياء|The Prophets|112|Meccan
22|Al-Hajj|الحج|The Pilgrimage|78|Medinan
23|Al-Mu'minun|المؤمنون|The Believers|118|Meccan
24|An-Nur|النور|The Light|64|Medinan
25|Al-Furqan|الفرقان|The Criterion|77|Meccan
26|Ash-Shu'ara|الشعراء|The Poets|227|Meccan
27|An-Naml|النمل|The Ant|93|Meccan
28|Al-Qasas|القصص|The Stories|88|Meccan
29|Al-Ankabut|العنكبوت|The Spider|69|Meccan
30|Ar-Rum|الروم|The Romans|60|Meccan
31|Luqman|لقمان|Luqman|34|Meccan
32|As-Sajdah|السجدة|The Prostration|30|Meccan
33|Al-Ahzab|الأحزاب|The Combined Forces|73|Medinan
34|Saba|سبأ|Sheba|54|Meccan
35|Fatir|فاطر|Originator|45|Meccan
36|Ya-Sin|يس|Ya Sin|83|Meccan
37|As-Saffat|الصافات|Those who set the ranks|182|Meccan
38|Sad|ص|The Letter Sad|88|Meccan
39|Az-Zumar|الزمر|The Troops|75|Meccan
40|Ghafir|غافر|The Forgiver|85|Meccan`.split('\n').map(l=>{const [n,en,ar,tr,a,t]=l.split('|');return {number:+n,name:ar,englishName:en,englishNameTranslation:tr,numberOfAyahs:+a,revelationType:t};});
// short surahs near the end so the list also shows them (fixture: 40 + 14 short ones)
const TAIL=[[103,'Al-Asr','العصر','The Declining Day',3],[105,'Al-Fil','الفيل','The Elephant',5],[106,'Quraysh','قريش','Quraysh',4],[108,'Al-Kawthar','الكوثر','The Abundance',3],[109,'Al-Kafirun','الكافرون','The Disbelievers',6],[110,'An-Nasr','النصر','The Divine Support',3],[112,'Al-Ikhlas','الإخلاص','The Sincerity',4],[113,'Al-Falaq','الفلق','The Daybreak',5],[114,'An-Nas','الناس','Mankind',6]];
TAIL.forEach(([n,en,ar,tr,a])=>S.push({number:n,name:ar,englishName:en,englishNameTranslation:tr,numberOfAyahs:a,revelationType:'Meccan'}));
const entry=d=>JSON.stringify({data:d,timestamp:NOW});
function surah(num,ayahs,bis){const m=S.find(s=>s.number===num);return {meta:m,bismillahText:'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',ayahs:ayahs.map((a,i)=>({number:i+1,numberInSurah:i+1,text:a[0],translation:a[1],urduTranslation:a[2],juz:30,page:604,hizbQuarter:240}))};}
const S112=surah(112,[
 ['قُلْ هُوَ ٱللَّهُ أَحَدٌ','Say, "He is Allah, [who is] One,','آپ کہہ دیجئے کہ وه اللہ تعالیٰ ایک ہی ہے'],
 ['ٱللَّهُ ٱلصَّمَدُ','Allah, the Eternal Refuge.','اللہ تعالیٰ بے نیاز ہے'],
 ['لَمْ يَلِدْ وَلَمْ يُولَدْ','He neither begets nor is born,','نہ اس سے کوئی پیدا ہوا نہ وه کسی سے پیدا ہوا'],
 ['وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ','Nor is there to Him any equivalent."','اور نہ کوئی اس کے برابر کا ہے']]);
const S109=surah(109,[
 ['قُلْ يَٰٓأَيُّهَا ٱلْكَٰفِرُونَ','Say, "O disbelievers,','آپ کہہ دیجئے کہ اے کافرو!'],
 ['لَآ أَعْبُدُ مَا تَعْبُدُونَ','I do not worship what you worship.','نہ میں تمہارے معبودوں کی عبادت کرتا ہوں'],
 ['وَلَآ أَنتُمْ عَٰبِدُونَ مَآ أَعْبُدُ','Nor are you worshippers of what I worship.','اور نہ تم اس کی عبادت کرنے والے ہو جس کی میں عبادت کرتا ہوں'],
 ['وَلَآ أَنَا۠ عَابِدٌ مَّا عَبَدتُّمْ','Nor will I be a worshipper of what you worship.','اور نہ میں عبادت کروں گا جس کی تم نے عبادت کی'],
 ['وَلَآ أَنتُمْ عَٰبِدُونَ مَآ أَعْبُدُ','Nor will you be worshippers of what I worship.','اور نہ تم اس کی عبادت کرنے والے ہو جس کی میں عبادت کرتا ہوں'],
 ['لَكُمْ دِينُكُمْ وَلِىَ دِينِ','For you is your religion, and for me is my religion."','تمہارے لئے تمہارا دین ہے اور میرے لئے میرا دین']]);
const KHI={lat:24.8607,lng:67.0011,name:'Karachi, Pakistan',country:'PK',tz:'Asia/Karachi'};
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
const STAT=['prayed','jamaah','prayed','prayed','missed','prayed','jamaah','prayed'];
exports.base=(fix)=>{
  const ls={};
  ls['sukoon_saved_location']=JSON.stringify(KHI);
  ls['sukoon_sched_coords']=JSON.stringify({lat:KHI.lat,lng:KHI.lng});
  ls['@quran_cache_version']='3.4';
  ls['@quran_surahs_meta']=entry(S);
  ls['@quran_surah_112']=entry(S112);
  ls['@quran_surah_109']=entry(S109);
  ls['sukoon_last_seen']=JSON.stringify({surah:109,surahName:'Al-Kafirun',ayah:3,timestamp:NOW-3600e3});
  ls['sukoon_streak']=JSON.stringify({count:6,lastDate:'2026-12-27'});
  ls['sukoon_total_ayahs_read']='482';
  ls['sukoon_days_active']=JSON.stringify(['2026-12-20','2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25','2026-12-26','2026-12-27']);
  ls['sukoon_daily_read_2026-12-27']=JSON.stringify(['109:1','109:2','109:3']);
  // salah history: last 14 days
  const base=new Date(2026,11,27);
  for(let i=1;i<=14;i++){const d=new Date(base);d.setDate(d.getDate()-i);const day={};['fajr','zuhr','asr','maghrib','isha'].forEach((p,j)=>{day[p]=STAT[(i+j)%STAT.length];});ls['sukoon_salah_'+ymd(d)]=JSON.stringify(day);}
  ls['sukoon_salah_2026-12-27']=JSON.stringify({fajr:'jamaah',zuhr:'prayed',asr:'none',maghrib:'none',isha:'none'});
  ls['sukoon_saved_verses']=JSON.stringify([
    {surah:112,surahName:'Al-Ikhlas',ayah:1,arabic:S112.ayahs[0].text,english:'Say, "He is Allah, [who is] One,',urdu:S112.ayahs[0].urduTranslation,emotions:['peace'],savedAt:NOW-86400e3},
    {surah:109,surahName:'Al-Kafirun',ayah:6,arabic:S109.ayahs[5].text,english:S109.ayahs[5].translation,urdu:S109.ayahs[5].urduTranslation,emotions:['faith'],savedAt:NOW-3*86400e3}]);
  ls['sukoon_saved_hadiths']=JSON.stringify([{book:'bukhari',bookName:'Sahih al-Bukhari',hadithNumber:1,arabic:'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ',english:'Actions are judged by intentions, so each man will have what he intended.',urdu:'اعمال کا دارومدار نیتوں پر ہے',grade:'Sahih',savedAt:NOW-2*86400e3}]);
  const nt=(i,title,message,type,ageMin,read)=>({id:'n'+i,title,message,type,time:new Date(NOW-ageMin*60e3).toISOString(),read});
  ls['@notifications']=JSON.stringify([
    nt(1,'Asr time','It is time for Asr prayer in Karachi.','azan',20,false),
    nt(2,'Reminder','Complete your Dhuhr entry in the Salah Tracker.','reminder',200,false),
    nt(3,'Daily verse','Open Sukoon to read today\'s verse.','general',1500,true),
    nt(4,'Fajr time','It is time for Fajr prayer in Karachi.','azan',2200,true)]);
  // hadith: editions list, a TOC for bukhari, one merged section
  const books=[
    {id:'bukhari',name:'Sahih al Bukhari',edition:'eng-bukhari',language:'English',hasSections:true,editions:{arabic:'ara-bukhari',urdu:'urd-bukhari',english:'eng-bukhari'}},
    {id:'muslim',name:'Sahih Muslim',edition:'eng-muslim',language:'English',hasSections:true,editions:{arabic:'ara-muslim',urdu:'urd-muslim',english:'eng-muslim'}},
    {id:'abudawud',name:'Sunan Abu Dawud',edition:'eng-abudawud',language:'English',hasSections:true,editions:{arabic:'ara-abudawud',urdu:'urd-abudawud',english:'eng-abudawud'}},
    {id:'tirmidhi',name:'Jami at-Tirmidhi',edition:'eng-tirmidhi',language:'English',hasSections:true,editions:{arabic:'ara-tirmidhi',urdu:null,english:'eng-tirmidhi'}}];
  ls['sukoon_hadith_editions_v2']=JSON.stringify({fetchedAt:NOW,data:books});
  ls['sukoon_hadith_toc_eng-bukhari']=JSON.stringify([
    {number:1,name:'Revelation',first:1,last:7,count:7},{number:2,name:'Belief',first:8,last:58,count:51},{number:3,name:'Knowledge',first:59,last:134,count:76},{number:4,name:'Ablutions (Wudu)',first:135,last:247,count:113}]);
  ls['sukoon_hadith_mrg_bukhari_1']=JSON.stringify([
    {hadithnumber:1,arabic:'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',urdu:'اعمال کا دارومدار نیتوں پر ہے اور ہر شخص کو وہی ملے گا جس کی اس نے نیت کی',english:'Actions are judged by intentions, so each man will have what he intended.',grades:[{name:'Al-Albani',grade:'Sahih'}],reference:{book:1,hadith:1}},
    {hadithnumber:2,arabic:'أَوَّلُ مَا بُدِئَ بِهِ رَسُولُ اللَّهِ مِنَ الْوَحْيِ الرُّؤْيَا الصَّادِقَةُ',urdu:'رسول اللہ ﷺ پر وحی کی ابتدا سچے خوابوں سے ہوئی',english:'The commencement of the Divine Inspiration to Allah\'s Messenger was in the form of good dreams.',grades:[{name:'Al-Albani',grade:'Sahih'}],reference:{book:1,hadith:2}}]);
  return ls;
};
