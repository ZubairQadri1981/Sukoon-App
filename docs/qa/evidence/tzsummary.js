const fs=require('fs');
const label=process.argv[2];
for(const tz of ['UTC','Asia_Karachi','America_Los_Angeles','Pacific_Auckland']){
  const f=`/dev/shm/qa-out/tz-${label}-${tz}.json`;
  if(!fs.existsSync(f)){console.log(label,tz,'(not finished)');continue;}
  const j=JSON.parse(fs.readFileSync(f,'utf8'));
  const fails=[];
  for(const s of j.testResults){for(const a of s.assertionResults){if(a.status==='failed')fails.push(s.name.split('/__tests__/')[1]+' :: '+a.fullName);}
    if(s.status==='failed'&&s.assertionResults.length===0)fails.push(s.name.split('/__tests__/')[1]+' :: SUITE FAILED TO RUN '+(s.message||'').slice(0,200));}
  console.log(`${label} ${tz}: suites ${j.numPassedTestSuites}/${j.numTotalTestSuites} pass; tests ${j.numPassedTests}/${j.numTotalTests} pass, ${j.numFailedTests} fail`);
  for(const x of fails)console.log('   FAIL',x);
}
