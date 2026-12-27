#!/bin/bash
# usage: tzmatrix.sh <label> <dir>
label=$1; dir=$2
for tz in UTC Asia/Karachi America/Los_Angeles Pacific/Auckland; do
  safe=$(echo $tz | tr '/' '_')
  (cd $dir && TZ=$tz TMPDIR=/dev/shm npx jest --silent --json --outputFile=/dev/shm/qa-out/tz-$label-$safe.json > /dev/shm/qa-out/tz-$label-$safe.log 2>&1)
  echo "$label $tz done" >> /dev/shm/qa-out/tz-progress.txt
done
