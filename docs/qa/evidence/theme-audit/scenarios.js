const SCREENS=[
 ['tab-home','/',1],['tab-books','/quran',1],['tab-saved','/saved',1],['tab-more','/others',1],['tab-settings','/settings',1],
 ['prayer','/tools/prayer',1],['salah-tracker','/tools/salah-tracker',1],['salah-settings','/tools/salah-settings',1],
 ['qiblah','/tools/qiblah',0],['tasbeeh','/tools/tasbeeh',0],['salah-friends','/tools/salah-friends',0],['salah-invites','/tools/salah-invites',0],
 ['quran-surahs','/quran/surahs',0],['quran-parahs','/quran/parahs',0],['quran-reader','/quran/109',1],['quran-reader-112','/quran/112',0],['mushaf','/quran/mushaf',0],
 ['hadith-index','/quran/hadith',0],['hadith-book','/quran/hadith/bukhari?name=Sahih%20al%20Bukhari',0],
 ['hadith-reader','/quran/hadith/reader?book=bukhari&bookname=Sahih%20al%20Bukhari&sname=Revelation&num=1&first=1&last=7',1],
 ['listen','/listen',1],['listen-search','/listen/search',0],['listen-book','/listen/book/recitation-alafasy',1],['listen-category','/listen/category/quran',0],['listen-category-kids','/listen/category/kids',0],['listen-player','/listen/player',0],
 ['insights','/insights',1],['notifications','/notifications',0],['emotion-static','/emotion-result?text=I%27m%20feeling%20peaceful&staticEmotion=Peaceful',1],
 ['emotion-offline','/emotion-result?text=I%20feel%20anxious%20about%20tomorrow',0],
 ['invite','/invite/ABC123',0],['friend','/friends/someuid',0],
];
const out=[];
for(const th of ['light','dark']) for(const [id,path,full] of SCREENS) out.push({name:`${id}-${th}`,path,theme:th,full:!!full});
// five tabs in Urdu RTL, both themes
for(const th of ['light','dark']) for(const [id,path] of SCREENS.slice(0,5)) out.push({name:`${id}-${th}-ur`,path,theme:th,locale:'ur',rtl:true,full:true});
// five tabs at 320 wide, light
for(const [id,path] of SCREENS.slice(0,5)) out.push({name:`${id}-light-w320`,path,theme:'light',w:320,h:640,full:true});
module.exports=out;
