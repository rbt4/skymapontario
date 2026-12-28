// Trains and grades app/learned-model.js from archived forecasts and station reports.
//   node scripts/train-learned-blend.mjs DATA grade DAY MONTHINDEX CITYFOLD OUTDIR   one graded piece
//   node scripts/train-learned-blend.mjs DATA score OUTDIR                          results and cutoffs
//   node scripts/train-learned-blend.mjs DATA fit DAY OUTDIR                        final model for one day
//   node scripts/train-learned-blend.mjs DATA pack OUTDIR                           writes app/learned-model.js
// DATA holds <city>-truth.json plus parts/ and parts2/ with Open-Meteo "previous runs"
// files named <model>_<month>.json. Grading only ever trains on earlier months.
import fs from 'node:fs';
import vm from 'node:vm';
const [DATA,MODE,...ARGS]=process.argv.slice(2);
const window={};vm.runInNewContext(fs.readFileSync(new URL('../app/learned-blend.js',import.meta.url),'utf8'),{window,Math,Number,Array,Set,Map,Object,Date,URLSearchParams});
const C=window.SkyMapLearnedBlend.contract,L=['toronto','ottawa','hamilton','london','windsor','kingston','sudbury','thunder-bay'];
const LIVE=[.38,.27,.19,.16],ok=v=>v!=null&&v===v,sig=z=>1/(1+Math.exp(-z));
const months=[...new Set(fs.readdirSync(`${DATA}/parts`).map(f=>f.slice(-15,-5)))].sort(),t0=Date.parse(months[0]+'T00:00Z')/1000;

function load(day){
  const N=Math.round((Date.parse(months.at(-1)+'T00:00Z')/1000-t0)/3600)+31*24,cache=new Map();
  const series=(id,name)=>{const k=id+name;if(cache.has(k))return cache.get(k);const out=L.map(()=>new Float32Array(N).fill(NaN));let found=false;
    for(const m of months)for(const dir of ['parts','parts2']){const f=`${DATA}/${dir}/${id}_${m}.json`;if(!fs.existsSync(f))continue;JSON.parse(fs.readFileSync(f)).forEach((h,l)=>{const x=h[`${name}_previous_day${day}`];if(!x)return;found=true;h.time.forEach((t,i)=>{const q=(t-t0)/3600;if(q>=0&&q<N&&x[i]!=null)out[l][q]=x[i];});});}
    cache.set(k,found?out:null);return cache.get(k);};
  const rows=[],X=[];
  L.forEach((id,l)=>{const truth=new Map(JSON.parse(fs.readFileSync(`${DATA}/${id}-truth.json`)).rows.map(r=>[Date.parse(r[0].replace(' ','T')+(r[0].endsWith('Z')?'':'Z')),(r[2]!=null&&r[2]>=.2)||/(rain|drizzle|shower|snow|sleet|freezing|thunder|precip)/i.test(r[3]||'')?1:(r[2]==null?null:0)]));
    const get=(m,n)=>series(m,n)?.[l];
    for(let i=0;i<N;i++){const t=(t0+i*3600)*1000,y=truth.get(t);if(y==null)continue;const x=C.features(get,i,day,i%24);if(!x)continue;
      const live=C.MAIN.reduce((s,m,k)=>s+x[8+k]*LIVE[k],0),pop=get('ncep_nbm_conus','precipitation_probability')?.[i],w=day<3?.27:.18;
      rows.push({m:new Date(t).toISOString().slice(0,7)+'-01',day:Math.floor(i/24),l,y,old:ok(pop)?live*(1-w)+pop/100*w:live});X.push(...[Float32Array.from(x)]);}});
  return {rows,X,F:X[0].length};
}
function solve(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];for(let r=i+1;r<n;r++){const f=A[r][i]/A[i][i];if(f)for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i];}}const x=Array(n);for(let i=n-1;i>=0;i--){let s=b[i];for(let c=i+1;c<n;c++)s-=A[i][c]*x[c];x[i]=s/A[i][i];}return x;}
function logistic({rows,X,F},tr){const mu=[],sd=[];for(let f=0;f<F;f++){let s=0,c=0,q=0;for(const i of tr)if(ok(X[i][f])){s+=X[i][f];c++;}const a=c?s/c:0;for(const i of tr)if(ok(X[i][f]))q+=(X[i][f]-a)**2;mu.push(a);sd.push(Math.sqrt(q/(c||1))||1);}
  const x=new Float64Array(F+1);let w=new Float64Array(F+1);x[0]=1;
  for(let it=0;it<7;it++){const H=Array.from({length:F+1},(_,i)=>{const a=new Float64Array(F+1);a[i]=i?10:1e-6;return a;}),g=Array.from(w,(v,i)=>i?-10*v:0);
    for(const i of tr){let z=w[0];for(let j=0;j<F;j++){const v=X[i][j];x[j+1]=ok(v)?Math.max(-6,Math.min(6,(v-mu[j])/sd[j])):0;z+=w[j+1]*x[j+1];}const p=sig(z),e=rows[i].y-p,q=p*(1-p);for(let a=0;a<=F;a++){g[a]+=e*x[a];const v=q*x[a],h=H[a];for(let b=0;b<=a;b++)h[b]+=v*x[b];}}
    for(let a=0;a<=F;a++)for(let b=0;b<a;b++)H[b][a]=H[a][b];const s=solve(H,g);w=w.map((v,i)=>v+s[i]);}
  return {mu,sd,w:[...w]};}
// 150 boosted trees, depth 4, rate .07, 32 bins, at least 150 rows a side; missing goes left.
function boosted({rows,X,F},tr){const B=32,m=tr.length,cuts=Array.from({length:F},(_,f)=>{const s=[];for(let q=0;q<m;q+=7){const v=X[tr[q]][f];if(ok(v))s.push(v);}s.sort((a,b)=>a-b);return s.length?[...new Set(Array.from({length:B-2},(_,j)=>s[Math.floor((j+1)*s.length/(B-1))]))]:[];});
  const Z=cuts.map((c,f)=>{const a=new Uint8Array(m);for(let q=0;q<m;q++){const v=X[tr[q]][f];if(!ok(v))continue;let b=1;for(let k=0;k<c.length&&v>=c[k];k++)b++;a[q]=b;}return a;});
  let s=0;for(const i of tr)s+=rows[i].y;const b0=Math.log(s/(m-s)),S=new Float64Array(m).fill(b0),node=new Uint8Array(m),gr=new Float64Array(m),he=new Float64Array(m),trees=[];let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
  for(let t=0;t<150;t++){for(let q=0;q<m;q++){const p=sig(S[q]);gr[q]=rows[tr[q]].y-p;he[q]=p*(1-p);}node.fill(1);const T={},use=[...Array(F).keys()].filter(()=>rnd()<.5);
    for(let dep=0;dep<4;dep++){const lo=1<<dep,best=Array.from({length:lo},()=>({g:1e-3}));
      for(const j of use){const h=new Float64Array(lo*B*3),z=Z[j];for(let q=0;q<m;q++){const c=node[q]-lo;if(c<0)continue;const o=(c*B+z[q])*3;h[o]+=gr[q];h[o+1]+=he[q];h[o+2]++;}
        for(let c=0;c<lo;c++){let G=0,H=0,K=0;for(let b=0;b<B;b++){const o=(c*B+b)*3;G+=h[o];H+=h[o+1];K+=h[o+2];}if(K<300)continue;const par=G*G/(H+5);let a=0,e=0,u=0;for(let b=0;b<B-1;b++){const o=(c*B+b)*3;a+=h[o];e+=h[o+1];u+=h[o+2];if(u<150)continue;if(K-u<150)break;const gain=a*a/(e+5)+(G-a)**2/(H-e+5)-par;if(gain>best[c].g)best[c]={g:gain,j,b};}}}
      for(let c=0;c<lo;c++)if(best[c].j!=null)T[lo+c]=best[c];
      for(let q=0;q<m;q++){const c=node[q],p=c>=lo&&T[c];if(p)node[q]=2*c+(Z[p.j][q]<=p.b?0:1);}}
    const Gs=new Float64Array(32),Hs=new Float64Array(32);for(let q=0;q<m;q++){Gs[node[q]]+=gr[q];Hs[node[q]]+=he[q];}
    const leaf={};for(let c=1;c<32;c++)if(!T[c]&&(c===1||T[c>>1]))leaf[c]=.07*Gs[c]/(Hs[c]+5);
    for(let q=0;q<m;q++)S[q]+=leaf[node[q]];
    // bin <= b goes left; bin 0 is missing, so the right side starts at cuts[b].  b=0 splits missing from known.
    trees.push([Object.fromEntries(Object.entries(T).map(([c,p])=>[c,[p.j,p.b?cuts[p.j][p.b-1]:-1e9]])),leaf]);}
  return {b0,trees};}
const fit=(d,tr)=>({...logistic(d,tr),...boosted(d,tr)});

if(MODE==='grade'){const [day,k,fold,out]=[+ARGS[0],+ARGS[1],+ARGS[2],ARGS[3]],d=load(day),tr=[],te=[];
  // fold -1: all cities. fold 0/1: train on half the cities, grade the other half (unseen places).
  d.rows.forEach((r,i)=>{if(r.m<months[k]&&(fold<0||r.l%2!==fold))tr.push(i);else if(r.m===months[k]&&(fold<0||r.l%2===fold))te.push(i);});
  const model=fit(d,tr),clim=tr.reduce((s,i)=>s+d.rows[i].y,0)/tr.length;
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(`${out}/${day}_${k}_${fold}.json`,JSON.stringify(te.map(i=>{const r=d.rows[i];return[r.m,r.day,r.l,r.y,+C.predict(model,[...d.X[i]]).toFixed(5),+r.old.toFixed(4),+clim.toFixed(4)];})));}
else if(MODE==='score'){const out=ARGS[0],cuts={};for(const day of [1,2,3])for(const group of ['all cities','unseen cities']){const o=fs.readdirSync(out).filter(f=>f.startsWith(day+'_')&&(group==='all cities')===f.endsWith('_-1.json')).flatMap(f=>JSON.parse(fs.readFileSync(`${out}/${f}`)));if(!o.length)continue;
    const b=k=>o.reduce((s,r)=>s+(r[k]-r[3])**2,0)/o.length,mm={};for(const r of o){const m=mm[r[0]]??=[0,0];m[0]+=(r[4]-r[3])**2;m[1]+=(r[5]-r[3])**2;}
    const at=(k,t)=>{let h=0,f=0,m=0;for(const r of o)r[k]>=t?(r[3]?h++:f++):r[3]&&m++;return{t,csi:h/(h+f+m),caught:h/(h+m),false:f/(h+f),bias:(h+f)/(h+m)};};
    const best=Array.from({length:11},(_,i)=>at(4,.2+i*.03)).reduce((a,c)=>c.csi>a.csi?c:a),old=at(5,.42),pc=v=>(100*v).toFixed(0)+'%';(cuts[day]??=[]).push(best.t);
    const bins=[0,.1,.2,.3,.4,.5,.6,.7,.8,1.01];console.log(`day ${day} ${group} n=${o.length} error ${b(4).toFixed(4)} vs shown ${b(5).toFixed(4)} (${(100*(1-b(4)/b(5))).toFixed(0)}% less, ${Object.values(mm).filter(m=>m[0]<m[1]).length}/${Object.keys(mm).length} months) average-chance ${b(6).toFixed(4)}`);
    console.log(`   rain calls: learned at ${best.t.toFixed(2)} CSI ${(100*best.csi).toFixed(1)} caught ${pc(best.caught)} false ${pc(best.false)} | shown at .42 CSI ${(100*old.csi).toFixed(1)} caught ${pc(old.caught)} false ${pc(old.false)}`);
    console.log('   said>happened',bins.slice(0,-1).map((lo,i)=>{const q=o.filter(r=>r[4]>=lo&&r[4]<bins[i+1]);return q.length?`${pc(q.reduce((s,r)=>s+r[4],0)/q.length)}>${pc(q.reduce((s,r)=>s+r[3],0)/q.length)}`:'-';}).join('  '));}
  fs.writeFileSync(`${out}/cuts.json`,JSON.stringify(Object.fromEntries(Object.entries(cuts).map(([d,c])=>[d,+(c.reduce((a,b)=>a+b,0)/c.length).toFixed(2)]))));}
else if(MODE==='fit'){const day=+ARGS[0],d=load(day),model=fit(d,[...d.rows.keys()]);fs.writeFileSync(`${ARGS[1]}/model${day}.json`,JSON.stringify(model));
  // rows the app-side check replays, so a changed calculation is caught
  fs.writeFileSync(`${ARGS[1]}/sample${day}.json`,JSON.stringify([...Array(20).keys()].map(q=>{const i=Math.floor(q*d.rows.length/20);return[[...d.X[i]].map(v=>ok(v)?v:null),C.predict(model,[...d.X[i]])];})));}
else if(MODE==='pack'){const out=ARGS[0],cuts=JSON.parse(fs.readFileSync(`${out}/cuts.json`)),r=v=>+v.toPrecision(6),days={};for(const day of [1,2,3]){const m=JSON.parse(fs.readFileSync(`${out}/model${day}.json`)),map=(o,f)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,f(v)]));days[day]={cut:cuts[day],mu:m.mu.map(r),sd:m.sd.map(r),w:m.w.map(r),b0:r(m.b0),trees:m.trees.map(([s,l])=>[map(s,([f,c])=>[f,+c.toPrecision(9)]),map(l,v=>+v.toFixed(5))])};}
  const last=new Date(Math.max(...L.map(id=>Date.parse(JSON.parse(fs.readFileSync(`${DATA}/${id}-truth.json`)).rows.at(-1)[0].replace(' ','T').replace(/Z?$/,'Z'))))).toISOString().slice(0,10);
  fs.writeFileSync(new URL('../app/learned-model.js',import.meta.url),`/* Generated by scripts/train-learned-blend.mjs. Do not edit by hand. */\nwindow.SkyMapLearnedModel=${JSON.stringify({trained:`${months[0]} to ${last}`,days})};\n`);console.log('packed',cuts,last);}
else throw new Error('unknown mode');
