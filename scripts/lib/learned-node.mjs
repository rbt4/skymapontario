// Runs the app's own learned blend in Node, for scoring and checks.
import fs from 'node:fs';
import vm from 'node:vm';
export function loadLearned(){
  const window={},context={window,Math,Number,Array,Set,Map,Object,Date,URLSearchParams};
  for(const file of ['learned-model.js','learned-blend.js'])vm.runInNewContext(fs.readFileSync(new URL(`../../app/${file}`,import.meta.url),'utf8'),context,{filename:file});
  return {contract:window.SkyMapLearnedBlend.contract,model:window.SkyMapLearnedModel,at:window.SkyMapLearnedBlend.at};
}
// One reader per place, in order. Requests run one at a time.
export async function fetchLearned(learned,places,fetchJson){
  const parts=[];
  for(const url of learned.contract.urls(places.map(p=>p.lat).join(','),places.map(p=>p.lon).join(','))){const data=await fetchJson(url,2);parts.push(Array.isArray(data)?data:[data]);}
  return places.map((_,i)=>learned.contract.reader(parts.map(part=>part[i])));
}
