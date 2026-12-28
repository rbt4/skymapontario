// Guards the observation clock: every forecast must be scored against its own hour.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {utcMs,stationRange,inUtcWindow,alignTruthClock,TRUTH_CLOCK} from './lib/station-truth.mjs';

const HOUR=3600000,noon=Date.UTC(2026,0,10,12);
assert.equal(utcMs('2026-01-10T12:00:00'),noon,'UTC_DATE without a zone must be read as UTC');
assert.equal(utcMs('2026-01-10 12:00:00'),noon);
assert.equal(utcMs(''),null);assert.equal(utcMs(null),null);
assert.ok(inUtcWindow({UTC_DATE:'2026-01-10T12:00:00'},noon-45*60000,noon+45*60000));
assert.ok(!inUtcWindow({UTC_DATE:'2026-01-10T17:00:00'},noon-45*60000,noon+45*60000),'an hour five hours late must be rejected');
const [from,to]=stationRange(noon-45*60000,noon+45*60000).split('/').map(Date.parse);
for(const offset of [0,5,6])assert.ok(noon-offset*HOUR>=from&&noon-offset*HOUR<=to,`range must cover UTC-${offset} local time`);

const old={runs:9,pending:[{id:'sealed'}],metrics:{a:{samples:3}}};
alignTruthClock(old,{});
assert.deepEqual(old.metrics,{});assert.equal(old.retiredEvidence.metrics.a.samples,3,'old scores are archived, not deleted');
assert.equal(old.pending.length,1,'sealed forecasts survive');assert.equal(old.truthClock.id,TRUTH_CLOCK);
old.metrics.b={samples:1};alignTruthClock(old,{});
assert.equal(old.metrics.b.samples,1,'aligned scores are kept on later runs');assert.equal(old.retiredEvidence.metrics.a.samples,3);

for(const file of (await fs.readdir('scripts')).filter(name=>name.endsWith('.mjs')&&name!=='check-station-truth.mjs')){
  const source=await fs.readFile(`scripts/${file}`,'utf8');
  if(!source.includes('collections/climate-hourly/items'))continue;
  assert.ok(source.includes('datetime:stationRange('),`${file} must request observations through stationRange()`);
  assert.ok(source.includes('inUtcWindow(')||file==='forecast-event-timing.mjs',`${file} must filter observations by UTC_DATE`);
}
console.log('✓ station observation clock contract passed');

if(process.argv.includes('--live')){
  const day=new Date(Date.now()-4*24*HOUR);day.setUTCHours(12,0,0,0);
  const start=day.getTime()-45*60000,end=day.getTime()+45*60000;
  const url=`https://api.weather.gc.ca/collections/climate-hourly/items?${new URLSearchParams({f:'json',bbox:'-80.08,42.95,-78.68,44.35',datetime:stationRange(start,end),limit:'2000'})}`;
  const response=await fetch(url,{signal:AbortSignal.timeout(40000)});assert.ok(response.ok,`station service HTTP ${response.status}`);
  const rows=(await response.json()).features.map(f=>f.properties),kept=rows.filter(p=>inUtcWindow(p,start,end));
  assert.ok(kept.length>0,'the live station service returned no rows for the requested UTC hour');
  assert.ok(kept.every(p=>utcMs(p.UTC_DATE)===day.getTime()),'live rows are not for the requested UTC hour');
  console.log(`✓ live station clock: ${kept.length} stations at ${day.toISOString()} (from ${rows.length} rows)`);
}
