// The learned blend must reproduce its training results, refuse incomplete inputs and
// stay inside its 24-78 hour window. --live also checks today's eleven-model feeds.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {loadLearned,fetchLearned} from './lib/learned-node.mjs';
const HOUR=3600000,learned=loadLearned(),{contract:C,model}=learned;

for(const day of [1,2,3]){const m=model.days[day];assert(m.cut>=.2&&m.cut<=.5,`day ${day}: rain cutoff out of range`);assert.equal(m.trees.length,150);assert.equal(m.w.length,m.mu.length+1);}
const samples=JSON.parse(fs.readFileSync(new URL('./learned-blend-samples.json',import.meta.url)));let worst=0;
for(const [day,rows] of Object.entries(samples))for(const [x,expected] of rows)worst=Math.max(worst,Math.abs(C.predict(model.days[day],x)-expected));
assert(worst<5e-4,`app and training disagree by ${worst}`);

// A made-up wet and a made-up dry atmosphere
const make=(rain,pop,cloud)=>{const h={time:Array.from({length:120},(_,i)=>1.8e9-1.8e9%86400+i*3600)},set=(id,name,v)=>{h[`${name}_${id}`]=Array(120).fill(v);};
  for(const id of [...C.MAIN,...C.EXTRA])set(id,'precipitation',rain);
  for(const id of ['gem_seamless','gfs_seamless','ecmwf_ifs025']){for(const [n,v] of Object.entries({dew_point_2m:rain?14:4,temperature_2m:15,cloud_cover:cloud,cape:0,lifted_index:5,pressure_msl:1008,wind_speed_10m:15,wind_direction_10m:180,weather_code:rain?63:0}))set(id,n,v);}
  set('ncep_nbm_conus','precipitation_probability',pop);return C.reader([{hourly:h}]);};
const wet=make(2,90,100),dry=make(0,1,5),now=wet.times[0]*1000,at=(d,lead,m=model)=>C.lookup(d,now+lead*HOUR,now,m);
for(const lead of [24,36,48,60,72,78]){assert(at(wet,lead).probability>70,`wet case too low at ${lead} h`);assert(at(dry,lead).probability<5,`dry case too high at ${lead} h`);}
assert.equal(at(wet,23),null);assert.equal(at(wet,79),null);assert.equal(at(null,48),null);assert.equal(at(wet,48,undefined)===null||at(wet,48,null)===null,true);
// Every needed input, taken away in turn, must hand over to the standard blend
const strip=(...keys)=>({times:wet.times,get:(id,name)=>keys.includes(`${id}|${name}`)?wet.times.map(()=>null):wet.get(id,name)});
const needed=[...C.MAIN.map(id=>`${id}|precipitation`),...C.CODED.map(id=>`${id}|weather_code`),...C.GFS.map(n=>`gfs_seamless|${n}`),...C.IFS.map(n=>`ecmwf_ifs025|${n}`),'ncep_nbm_conus|precipitation_probability','gem_seamless|cloud_cover'];
for(const key of needed)assert.equal(at(strip(key),48),null,`missing ${key} was not noticed`);
assert(at(strip('icon_seamless|precipitation'),48),'one missing extra model should be tolerated');
assert.equal(at(strip('icon_seamless|precipitation','jma_seamless|precipitation'),48),null);

// The router uses it only when it answers, and keeps the standard value beside it
const window={};vm.runInNewContext(fs.readFileSync(new URL('../app/evidence-router.js',import.meta.url),'utf8'),{window,Date,Math,Number,Object,Array,Map,Set,String});
const route=(lead,l)=>window.SkyMapEvidenceRouter.route({time:new Date(),wet:81,precip:.3,snow:0,code:61,rows:[]},{target:Date.now()+lead*HOUR,evidence:null,weatherNext:null,learned:l});
const chance={probability:22.4,cut:32};
assert.deepEqual([route(48,chance).wet,route(48,chance).learned,route(48,chance).cut,route(48,chance).routing.standardProbability],[22,true,32,81]);
for(const r of [route(48,null),route(6,chance),route(100,chance)]){assert.equal(r.wet,81);assert.equal(r.learned,undefined);}
console.log(`✓ learned blend matches training within ${worst.toExponential(1)}, checks ${needed.length} inputs and falls back safely`);

if(process.argv.includes('--live')){
  const places=[{name:'Toronto',lat:43.6532,lon:-79.3832},{name:'Thunder Bay',lat:48.3809,lon:-89.2477},{name:'Moosonee',lat:51.2794,lon:-80.6463}];
  const data=await fetchLearned(learned,places,async url=>{for(let i=1;;i++){try{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error(`HTTP ${r.status}`);return await r.json();}catch(e){if(i===3)throw e;await new Promise(r=>setTimeout(r,900*i));}}});
  const t=Math.floor(Date.now()/HOUR)*HOUR;places.forEach((p,i)=>{const out=[];for(let lead=24;lead<=78;lead++)out.push(C.lookup(data[i],t+lead*HOUR,t,model)?.probability??null);const known=out.filter(v=>v!=null);
    if(known.length<out.length*.8)throw new Error(`${p.name}: learned blend only answers ${known.length} of ${out.length} hours; a model feed has changed`);console.log(`✓ ${p.name}: ${known.length}/${out.length} hours, ${Math.min(...known).toFixed(0)}-${Math.max(...known).toFixed(0)}%`);});
}
