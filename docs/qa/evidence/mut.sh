#!/bin/bash
# usage: mut.sh <name> <file> <python-old> <python-new>
SRC=/home/muhammad-waleed-hassan/Sukoon/Sukoon-App
name=$1; file=$2; old=$3; new=$4
D=/dev/shm/qa-mut-$name
rm -rf $D; mkdir -p $D
rsync -a --exclude node_modules --exclude android --exclude ios --exclude .git --exclude dist --exclude '*.apk' --exclude functions --exclude tests --exclude .expo $SRC/ $D/
ln -s $SRC/node_modules $D/node_modules
OLD="$old" NEW="$new" FILE="$D/$file" python3 -I - <<'PY'
import os,sys
p=os.environ['FILE']; s=open(p,encoding='utf8').read(); o=os.environ['OLD']; n=os.environ['NEW']
if s.count(o)!=1: print('MUTATION NOT APPLIED (count=%d)'%s.count(o)); sys.exit(3)
open(p,'w',encoding='utf8').write(s.replace(o,n)); print('mutation applied in',p)
PY
[ $? -ne 0 ] && exit 3
cd $D && TMPDIR=/dev/shm npx jest --silent --json --outputFile=/dev/shm/qa-out/mut-$name.json > /dev/shm/qa-out/mut-$name.log 2>&1
node -e "
const j=JSON.parse(require('fs').readFileSync('/dev/shm/qa-out/mut-$name.json','utf8'));
const fails=[];for(const s of j.testResults){for(const a of s.assertionResults)if(a.status==='failed')fails.push(s.name.split('/__tests__/')[1]+' :: '+a.fullName);if(s.status==='failed'&&!s.assertionResults.length)fails.push(s.name.split('/__tests__/')[1]+' :: SUITE ERROR');}
console.log('MUTANT $name: '+(fails.length?'KILLED':'SURVIVED')+' — '+fails.length+' failing tests of '+j.numTotalTests);
for(const f of fails.slice(0,8))console.log('   RED',f.slice(0,200));
if(fails.length>8)console.log('   ... +'+(fails.length-8)+' more');
"
rm -rf $D
