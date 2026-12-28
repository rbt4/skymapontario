// Fails when a forecast-learning collector goes quiet or gets stuck retrying,
// so a stall is noticed in days instead of months.
import assert from 'node:assert/strict';
import {TRUTH_CLOCK} from './lib/station-truth.mjs';
const DAY=86400000,now=Date.now(),problems=[];
const RAW=`https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY||'rbt4/skymapontario'}`;
const load=async(branch,path)=>{const r=await fetch(`${RAW}/${branch}/${path}`,{cache:'no-store',signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(`HTTP ${r.status}`);return r.json();};
const age=value=>(now-Date.parse(value||0))/DAY;
const FEEDS=[
  ['forecast-data','verification-data/public.json',true],
  ['forecast-data','verification-data/weather-next-public.json',true],
  ['forecast-court-data','verification-court/public.json',true],
  ['forecast-reliability-data','verification-reliability/public.json',true],
  ['forecast-timing-data','verification-timing/public.json',true],
  ['forecast-history-data','verification-history/public.json',false],
  ['forecast-capa-data','verification-capa/public.json',false]
];
await Promise.all(FEEDS.map(async([branch,path,clocked])=>{
  try{
    const data=await load(branch,path);
    if(!(age(data.generatedAt)<2))problems.push(`${path}: last updated ${data.generatedAt}`);
    if(clocked&&data.truthClock?.id!==TRUTH_CLOCK)problems.push(`${path}: scores do not use the corrected observation clock`);
  }catch(error){problems.push(`${path}: ${error.message}`);}
}));
try{
  const history=await load('forecast-history-data','verification-history/state.json');
  for(const [id,item]of Object.entries(history.coverage||{}))if(item.lastError&&!(age(item.lastSuccess)<4))problems.push(`history ${id}: no success since ${item.lastSuccess||'ever'} (${item.lastError})`);
  const capa=await load('forecast-capa-data','verification-capa/state.json');
  for(const [id,cursor]of Object.entries(capa.sourceCursors||{}))if(capa.coverage?.[id]?.lastError&&age(`${cursor}T00:00:00Z`)>15)problems.push(`rain amounts ${id}: stuck at ${cursor} (${capa.coverage[id].lastError})`);
}catch(error){problems.push(`collector state: ${error.message}`);}
assert.deepEqual(problems,[],`forecast collectors need attention:\n- ${problems.join('\n- ')}`);
console.log(`✓ ${FEEDS.length} forecast collectors are current and moving`);
