(() => {
  'use strict';

  const GEOMET = 'https://geo.weather.gc.ca/geomet';
  const NATIVE_GEOMET = 'https://appassets.androidplatform.net/geomet-proxy';
  const IS_NATIVE = location.hostname === 'appassets.androidplatform.net';
  const GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';
  const PUBLIC_COURT = 'https://raw.githubusercontent.com/rbt4/skymapontario/forecast-court-data/verification-court/public.json';
  const MODEL_CACHE_MS = 45 * 60 * 1000;
  const PERFORMANCE_KEY = 'skymap.lab.performance.v1';
  const WET_THRESHOLD = 0.12;
  const SPEEDS = [1, 2, 4];
  const PRECIP_CODES = new Set([51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99]);
  const SNOW_CODES = new Set([71,73,75,77,85,86]);
  // Keyless basemaps, in order. CARTO's public tiles began returning an
  // "API key required" image, so SkyMap no longer depends on them. If the first
  // provider cannot load a single tile, the next one takes over automatically.
  const BASEMAPS = [
    {name:'Esri Dark Gray',base:'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',labels:'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',nativeZoom:16,attribution:'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors'},
    {name:'OpenStreetMap',base:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',labels:null,nativeZoom:19,className:'basemap-osm-dark',attribution:'&copy; OpenStreetMap contributors'}
  ];
  // Rain and Storms play the measured → extrapolated → HRDPS timeline. The other
  // layers are single official images and never pretend to be a playable radar loop.
  const MODES = {
    rain:{label:'Rain',timeline:true,source:'ECCC radar, extrapolation and HRDPS'},
    storm:{label:'Storms',timeline:true,context:{layer:'Lightning_2.5km_Density',style:'Lightning'},source:'Radar with ECCC lightning density'},
    smoke:{label:'Smoke',layer:'RAQDPS.Sfc_PM2.5-WildfireSmokePlume',style:'',ahead:6,kind:'guidance',source:'RAQDPS wildfire smoke guidance',legend:{title:'Smoke',stops:'#f3e6b8,#e8b06a,#d1705c,#8f4757',low:'Light',high:'Dense'}},
    air:{label:'Air quality',layer:'AQHI-OBS',style:'default',ahead:0,kind:'observed',source:'Observed AQHI stations',legend:{title:'AQHI',stops:'#5ac8d8,#ffcf85,#ff9aa0,#b06a9a',low:'1 Low',high:'10+ Very high'}},
    temp:{label:'Temperature',layer:'HRDPS.CONTINENTAL_TT',style:'',ahead:2,kind:'guidance',source:'HRDPS 2.5 km temperature',legend:{title:'Temperature',stops:'#5b8dff,#6fdcff,#cdf283,#ffcf85,#ff846b',low:'Cold',high:'Warm'}}
  };
  const MODELS = [
    { id:'gem', name:'Canada GEM', endpoint:'https://api.open-meteo.com/v1/gem', model:'gem_seamless', weight:.38, accent:'#71e4ff', role:'Canadian-first local guidance' },
    { id:'ifs', name:'ECMWF IFS', endpoint:'https://api.open-meteo.com/v1/ecmwf', model:'ecmwf_ifs025', weight:.27, accent:'#8ff3c1', role:'Independent global physics model' },
    { id:'gfs', name:'NOAA GFS', endpoint:'https://api.open-meteo.com/v1/gfs', model:'gfs_seamless', weight:.19, accent:'#ffd47e', role:'Independent North American guidance' },
    { id:'aifs', name:'ECMWF AIFS', endpoint:'https://api.open-meteo.com/v1/ecmwf', model:'ecmwf_aifs025_single', weight:.16, accent:'#c4a8ff', role:'Independent AI forecast signal' }
  ];
  const capabilitiesCache = { savedAt:0, xml:null, promise:null };
  const QUICK_PLACES = [
    { name:'Ottawa', detail:'Eastern Ontario', lat:45.4215, lon:-75.6972, zoom:10 },
    { name:'Toronto', detail:'Golden Horseshoe', lat:43.6532, lon:-79.3832, zoom:10 },
    { name:'London', detail:'Southwestern Ontario', lat:42.9849, lon:-81.2453, zoom:10 },
    { name:'Kingston', detail:'Eastern Ontario', lat:44.2312, lon:-76.4860, zoom:10 },
    { name:'Sudbury', detail:'Northeastern Ontario', lat:46.4917, lon:-80.9930, zoom:10 },
    { name:'Thunder Bay', detail:'Northwestern Ontario', lat:48.3809, lon:-89.2477, zoom:10 }
  ];

  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
  const finite = value => value === null || value === undefined || value === '' || value === '__skymap_missing__' ? null : (Number.isFinite(Number(value)) ? Number(value) : null);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const state = {
    place: loadPlace(), map:null, marker:null, overlay:null, frames:[], frameIndex:0,
    playing:false, playTimer:null, speedIndex:0, loopCount:0,
    models:new Map(), modelErrors:new Map(), modelStale:new Map(), evidenceReady:new Set(), enrichmentStarted:false, timezone:'America/Toronto', consensus:[], events:[], personalDecision:null, publicCourt:null, publicCourtFetchedAt:0,
    modelControllers:new Map(), mapLayersStarted:false, transport:null,
    searchTimer:null, requestId:0, metadataErrors:[], frameReading:null, liveRadarReading:null,
    pointReadoutFrame:0, basemapLayers:[], mode:'rain', staticOverlay:null, contextOverlay:null, modeToken:0
  };

  function loadPlace() {
    try {
      const saved = JSON.parse(localStorage.getItem('skymap.lab.place') || localStorage.getItem('skymap.place') || 'null');
      if (saved && Number.isFinite(Number(saved.lat)) && Number.isFinite(Number(saved.lon))) {
        return { name:saved.name || 'Saved point', lat:Number(saved.lat), lon:Number(saved.lon), zoom:Number(saved.zoom)||10 };
      }
    } catch (_) {}
    return { ...QUICK_PLACES[0] };
  }
  function savePlace() { try { localStorage.setItem('skymap.lab.place', JSON.stringify(state.place)); } catch (_) {} }
  function text(selector,value) { const el=$(selector); if(el) el.textContent=value; }
  function showToast(message) {
    const el=$('#toast'); if(!el)return; el.textContent=message; el.classList.add('show');
    clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>el.classList.remove('show'),2800);
  }
  function fmt(value, options={}) {
    const d=value instanceof Date?value:new Date(value); if(!Number.isFinite(d.getTime()))return '—';
    try{return new Intl.DateTimeFormat('en-CA',{timeZone:state.timezone,...options}).format(d)}catch(_){return new Intl.DateTimeFormat('en-CA',options).format(d)}
  }
  function fmtTime(value) { return fmt(value,{hour:'numeric',minute:'2-digit'}); }
  function fmtDay(value) { return fmt(value,{weekday:'short'}); }
  function fmtDate(value) { return fmt(value,{month:'short',day:'numeric'}); }
  function dateKey(value) {
    const d=value instanceof Date?value:new Date(value);
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:state.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
    const part=type=>parts.find(item=>item.type===type)?.value||'';
    return `${part('year')}-${part('month')}-${part('day')}`;
  }
  function modelDate(data,value) { const n=Number(value); return value!==''&&Number.isFinite(n)&&n>1e8?new Date(n*(n<1e12?1000:1)):new Date(value); }
  function minutesFromNow(value) { return Math.round((new Date(value).getTime()-Date.now())/60000); }
  function timeRange(start,end) { return `${fmtTime(start)}–${fmtTime(end)}`; }
  function roundedMinutes(minutes) {
    const amount=Math.abs(Math.round(minutes));
    if(amount<2)return 'now';
    if(amount<60)return `${amount} min`;
    const hours=Math.floor(amount/60), remainder=amount%60;
    return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
  }

  const monotonicNow = () => globalThis.performance?.now?.() ?? Date.now();
  const median = values => {
    const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b); if(!sorted.length)return null;
    const middle=Math.floor(sorted.length/2); return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
  };
  function performanceHistory() {
    try { const rows=JSON.parse(localStorage.getItem(PERFORMANCE_KEY)||'[]'); return Array.isArray(rows)?rows:[]; } catch(_){ return []; }
  }
  function transportPlan() {
    const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    const effectiveType=connection?.effectiveType||'unknown';
    const constrained=connection?.saveData===true||effectiveType==='slow-2g'||effectiveType==='2g';
    const prior=performanceHistory().filter(row=>row?.profile===(constrained?'constrained':'normal')).slice(-8);
    const observed=median(prior.map(row=>finite(row.firstPaintMs)));
    const minimum=constrained?900:420, maximum=constrained?2200:1050, fallback=constrained?1400:650;
    const hedgeMs=observed==null?fallback:clamp(Math.round(observed*.52),minimum,maximum);
    return {
      constrained,effectiveType,saveData:connection?.saveData===true,hedgeMs,
      expansionMs:hedgeMs+(constrained?950:550),deferredMs:constrained?420:90,enrichmentMs:constrained?650:180
    };
  }
  function noteModelTransport(requestId,modelId,startedAt,source,ok=true) {
    if(state.transport?.requestId!==requestId)return;
    state.transport.models[modelId]={ms:Math.max(0,Math.round(monotonicNow()-startedAt)),source,ok};
  }
  function finishFirstPaint(requestId) {
    const transport=state.transport; if(transport?.requestId!==requestId||transport.firstPaintMs!=null)return;
    transport.firstPaintMs=Math.max(0,Math.round(monotonicNow()-transport.startedAt));
    const rows=performanceHistory();
    rows.push({
      savedAt:Date.now(),profile:transport.plan.constrained?'constrained':'normal',effectiveType:transport.plan.effectiveType,
      firstPaintMs:transport.firstPaintMs,models:transport.models
    });
    try{localStorage.setItem(PERFORMANCE_KEY,JSON.stringify(rows.slice(-20)))}catch(_){}
    setFeedHealth();
  }
  function afterNextPaint(callback) {
    let complete=false; const finish=()=>{if(complete)return;complete=true;clearTimeout(fallback);callback();};
    const fallback=setTimeout(finish,500);
    requestAnimationFrame(()=>requestAnimationFrame(finish));
  }
  function abortModelRequests() {
    state.modelControllers.forEach(controller=>controller.abort()); state.modelControllers.clear();
  }

  function initMap() {
    state.map=L.map('future-map',{zoomControl:false,attributionControl:true,minZoom:4,maxZoom:15,preferCanvas:true,fadeAnimation:true,zoomAnimation:true}).setView([state.place.lat,state.place.lon],state.place.zoom||10);
    state.map.attributionControl.setPrefix(false);
    state.map.createPane('weather'); state.map.getPane('weather').style.zIndex=340;
    state.map.createPane('labels'); state.map.getPane('labels').style.zIndex=380;
    placeMarker();
    state.map.on('click', e => {
      const name=`Pinned point · ${e.latlng.lat.toFixed(3)}, ${e.latlng.lng.toFixed(3)}`;
      setPlace({name,lat:e.latlng.lat,lon:e.latlng.lng,zoom:Math.max(10,state.map.getZoom())},true);
    });
    state.map.on('contextmenu', e => {
      const name=`Pinned point · ${e.latlng.lat.toFixed(3)}, ${e.latlng.lng.toFixed(3)}`;
      setPlace({name,lat:e.latlng.lat,lon:e.latlng.lng,zoom:Math.max(11,state.map.getZoom())},true);
    });
    state.map.on('move zoom resize',()=>requestPointReadoutPosition());
  }

  function startMapLayers() {
    if(state.mapLayersStarted||!state.map)return;
    state.mapLayersStarted=true;
    useBasemap(0);
  }
  function useBasemap(index) {
    const spec=BASEMAPS[index]; if(!spec||!state.map)return;
    state.basemapLayers.forEach(layer=>{try{state.map.removeLayer(layer)}catch(_){}}); state.basemapLayers=[];
    let loaded=0,errors=0;
    const base=L.tileLayer(spec.base,{maxZoom:20,maxNativeZoom:spec.nativeZoom,opacity:.98,className:spec.className||'',attribution:spec.attribution});
    base.on('tileload',()=>{loaded++;});
    base.on('tileerror',()=>{errors++;if(!loaded&&errors>=4&&BASEMAPS[index+1])useBasemap(index+1);});
    state.basemapLayers.push(base.addTo(state.map));
    if(spec.labels)state.basemapLayers.push(L.tileLayer(spec.labels,{maxZoom:20,maxNativeZoom:spec.nativeZoom,opacity:.92,pane:'labels'}).addTo(state.map));
  }

  function pointIcon(stateName='loading') {
    return L.divIcon({
      className:'skymap-point',
      html:`<div class="point-anchor" data-state="${esc(stateName)}"><span class="point-ring"></span><span class="point-dot"></span></div>`,
      iconSize:[28,28],iconAnchor:[14,14]
    });
  }
  function placeMarker(stateName) {
    if(!state.map)return;
    if(!state.marker) state.marker=L.marker([state.place.lat,state.place.lon],{icon:pointIcon(stateName),pane:'labels',zIndexOffset:1000,keyboard:true,title:'Exact SkyMap forecast point'}).addTo(state.map);
    else { state.marker.setLatLng([state.place.lat,state.place.lon]); if(stateName)state.marker.setIcon(pointIcon(stateName)); }
    requestPointReadoutPosition();
  }
  function requestPointReadoutPosition() {
    cancelAnimationFrame(state.pointReadoutFrame);
    state.pointReadoutFrame=requestAnimationFrame(positionPointReadout);
  }
  function positionPointReadout() {
    const el=$('#point-readout'), stage=$('.map-stage');
    if(!el||!stage||!state.map)return;
    const point=state.map.latLngToContainerPoint([state.place.lat,state.place.lon]);
    const flip=point.x>stage.clientWidth-el.offsetWidth-36;
    el.classList.toggle('flip',flip);
    el.style.left=`${clamp(point.x+(flip?-18:18),12,stage.clientWidth-12)}px`;
    el.style.top=`${clamp(point.y-18,el.offsetHeight+18,stage.clientHeight-230)}px`;
  }

  function directChildText(node,name) { for(const child of node.children||[]) if(child.localName===name)return child.textContent?.trim()||''; return ''; }
  function findLayer(xml,name) { for(const node of xml.getElementsByTagNameNS('*','Layer')) if(directChildText(node,'Name')===name)return node; return null; }
  function durationMinutes(value) { const m=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(value||''); return m?((+m[1]||0)*1440+(+m[2]||0)*60+(+m[3]||0)):60; }
  // GeoMet matches times as exact text and rejects milliseconds (…:00.000Z), so drop them.
  const wmsTime=value=>new Date(value).toISOString().replace(/\.\d{3}Z$/,'Z');
  function expandTimes(value) {
    const raw=(value||'').trim(); if(!raw)return [];
    if(raw.includes(','))return raw.split(',').map(v=>wmsTime(v.trim())).filter(Boolean);
    if(!raw.includes('/'))return [wmsTime(raw)];
    const [a,b,p]=raw.split('/'); const start=new Date(a).getTime(),end=new Date(b).getTime(),step=durationMinutes(p)*60000; const out=[];
    if(!Number.isFinite(start)||!Number.isFinite(end)||!step)return out;
    for(let t=start;t<=end&&out.length<1500;t+=step)out.push(wmsTime(t)); return out;
  }
  function geometEndpoints() { return IS_NATIVE?[NATIVE_GEOMET,GEOMET]:[GEOMET]; }
  async function geometFetch(params,{timeout=12000}={}) {
    const query=params instanceof URLSearchParams?params.toString():String(params); let lastError=null;
    for(const endpoint of geometEndpoints()){
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
      try{const response=await fetch(`${endpoint}?${query}`,{cache:'no-store',signal:controller.signal});if(response.ok)return response;lastError=new Error(`GeoMet ${response.status}`);}
      catch(error){lastError=error;}finally{clearTimeout(timer);}
    }
    throw lastError||new Error('GeoMet unavailable');
  }
  async function geometCapabilities() {
    if(capabilitiesCache.xml&&Date.now()-capabilitiesCache.savedAt<10*60*1000)return capabilitiesCache.xml;
    if(capabilitiesCache.promise)return capabilitiesCache.promise;
    capabilitiesCache.promise=geometFetch('service=WMS&request=GetCapabilities&version=1.3.0&lang=en',{timeout:20000}).then(async response=>{
      const xml=new DOMParser().parseFromString(await response.text(),'application/xml'); capabilitiesCache.xml=xml; capabilitiesCache.savedAt=Date.now(); capabilitiesCache.promise=null; return xml;
    }).catch(error=>{capabilitiesCache.promise=null;throw error;});
    return capabilitiesCache.promise;
  }
  async function layerTimes(layer) {
    const xml=await geometCapabilities(); const node=findLayer(xml,layer); if(!node)throw new Error(`${layer} unavailable`);
    const dims=[...(node.getElementsByTagNameNS('*','Dimension')||[])];
    const time=dims.find(d=>(d.getAttribute('name')||'').toLowerCase()==='time');
    const ref=dims.find(d=>(d.getAttribute('name')||'').toLowerCase()==='reference_time');
    return {times:expandTimes(time?.textContent),reference:expandTimes(ref?.textContent).at(-1)||null};
  }
  function sampleEvenly(values,max) { if(values.length<=max)return values; const out=[]; for(let i=0;i<max;i++)out.push(values[Math.round(i*(values.length-1)/(max-1))]); return [...new Set(out)]; }

  async function buildFrames() {
    state.metadataErrors=[]; const now=Date.now();
    const specs=[
      {layer:'RADAR_1KM_RRAI',style:'RADARURPPRECIPR14-LINEAR',kind:'observed',label:'Measured radar'},
      {layer:'Radar_1km_RainPrecipRate-Extrapolation',style:'',kind:'nowcast',label:'Official radar extrapolation'},
      {layer:'HRDPS.CONTINENTAL.DIAG_PR_PT1H',style:'RDPA-WXO',kind:'guidance',label:'HRDPS 2.5 km guidance'}
    ];
    const results=await Promise.allSettled(specs.map(s=>layerTimes(s.layer)));
    const frames=[];
    results.forEach((result,index)=>{
      const spec=specs[index];
      if(result.status!=='fulfilled'){state.metadataErrors.push(spec.label);return;}
      const meta=result.value;
      let times=meta.times.filter(v=>{
        const t=new Date(v).getTime();
        if(spec.kind==='observed')return t>=now-90*60000&&t<=now+7*60000;
        if(spec.kind==='nowcast')return t>=now-8*60000&&t<=now+130*60000;
        return t>=now+100*60000&&t<=now+49*3600000;
      });
      times=sampleEvenly(times,spec.kind==='observed'?9:spec.kind==='nowcast'?8:spec.kind==='guidance'?12:8);
      times.forEach(time=>frames.push({...spec,time,reference:meta.reference}));
    });
    frames.sort((a,b)=>new Date(a.time)-new Date(b.time));
    state.frames=frames.length?frames:[{...specs[0],time:null,reference:null}];
    state.frameIndex=nearestFrameIndex(new Date());
    renderTimeline();
    if(MODES[state.mode].timeline)showFrame(state.frameIndex,false); else void setMode(state.mode);
    const liveFrame=state.frames.filter(f=>f.kind==='observed').reduce((best,f)=>!best||new Date(f.time)>new Date(best.time)?f:best,null);
    if(liveFrame) queryPointValue(liveFrame,true).catch(()=>{});
  }

  function nearestFrameIndex(target,kind) {
    const wanted=new Date(target).getTime(); let best=0,delta=Infinity;
    state.frames.forEach((frame,index)=>{
      if(kind&&frame.kind!==kind)return;
      const t=new Date(frame.time||Date.now()).getTime(); const d=Math.abs(t-wanted);
      if(d<delta){delta=d;best=index;}
    });
    return best;
  }

  function showFrame(index,pan=true) {
    if(!MODES[state.mode].timeline)leaveStaticMode();
    state.frameIndex=clamp(index,0,state.frames.length-1); const frame=state.frames[state.frameIndex];
    if(state.overlay){try{state.map.removeLayer(state.overlay)}catch(_){} }
    const opts={
      layers:frame.layer,styles:frame.style||'',format:'image/png',transparent:true,
      opacity:frame.kind==='guidance'?.56:frame.kind==='nowcast'?.68:.74,
      version:'1.3.0',pane:'weather',uppercase:true,className:`weather-${frame.kind}`
    };
    if(frame.time)opts.time=frame.time; if(frame.reference)opts.reference_time=frame.reference;
    state.overlay=L.tileLayer.wms(GEOMET,opts).addTo(state.map);
    state.overlay.on('load',()=>setFeedHealth()); state.overlay.on('tileerror',()=>setFeedHealth(true));
    const phase=$('#source-phase'); phase.dataset.phase=frame.kind;
    text('#phase-kicker',frame.kind==='observed'?'OBSERVED':frame.kind==='nowcast'?'PREDICTED':'GUIDANCE');
    text('#phase-title',frame.label);
    text('#time-kind',frame.kind==='observed'?'MEASURED':frame.kind==='nowcast'?'NEAR FUTURE':'LATER GUIDANCE');
    text('#time-label',frame.time?fmtTime(frame.time):'LATEST');
    const lead=frame.time?minutesFromNow(frame.time):0;
    text('#time-detail',frame.kind==='observed'?'Measured by ECCC radar':frame.kind==='nowcast'?`${Math.max(0,lead)} min ahead · official extrapolation`:`${Math.max(0,Math.round(lead/60))} hr ahead · HRDPS`);
    $('#time-slider').value=String(state.frameIndex);
    $$('.track-node').forEach((el,i)=>el.classList.toggle('active',i===state.frameIndex));
    if(pan&&state.marker)state.map.panTo(state.marker.getLatLng(),{animate:true,duration:.35});
    queryPointValue(frame,false).catch(()=>{});
    updateJumpState(frame);
  }

  function renderTimeline() {
    const slider=$('#time-slider'),track=$('#time-track'); slider.max=String(Math.max(0,state.frames.length-1)); slider.value=String(state.frameIndex); track.innerHTML='';
    state.frames.forEach((f,i)=>{
      const node=document.createElement('i'); node.className='track-node'; node.dataset.kind=f.kind;
      node.style.left=`${state.frames.length===1?0:i/(state.frames.length-1)*100}%`; track.append(node);
    });
    renderEventWindow();
  }
  function renderEventWindow() {
    const el=$('#event-window'); if(!el||!state.events.length||state.frames.length<2){if(el)el.style.opacity='0';return;}
    const event=state.events.find(e=>e.end>Date.now()); if(!event){el.style.opacity='0';return;}
    const startIndex=nearestFrameIndex(event.start), endIndex=nearestFrameIndex(event.end);
    const max=state.frames.length-1;
    const left=clamp(startIndex/max*100,0,100), right=clamp(endIndex/max*100,0,100);
    el.style.left=`${Math.min(left,right)}%`; el.style.width=`${Math.max(2,Math.abs(right-left))}%`; el.style.opacity='1';
  }

  function updateJumpState(frame) {
    const lead=frame.time?minutesFromNow(frame.time):0;
    $$('[data-jump]').forEach(button=>{
      const value=button.dataset.jump; let active=false;
      if(value==='now')active=Math.abs(lead)<=10;
      else if(value==='tomorrow')active=Math.abs(lead-1440)<=90;
      else active=Math.abs(lead-Number(value))<=20;
      button.classList.toggle('active',active);
    });
  }

  function play() {
    if(state.playing){stop();return;}
    state.playing=true; state.loopCount=0; $('#play-button').classList.add('playing');
    $('#play-button b').textContent='PAUSE'; scheduleNextFrame(120);
  }
  function stop() {
    state.playing=false; clearTimeout(state.playTimer); state.playTimer=null;
    $('#play-button').classList.remove('playing'); $('#play-button b').textContent='PLAY';
  }
  function scheduleNextFrame(delay) {
    clearTimeout(state.playTimer);
    state.playTimer=setTimeout(()=>{
      if(!state.playing)return;
      const current=state.frames[state.frameIndex]; let next=state.frameIndex+1;
      let loopPause=0;
      if(next>=state.frames.length){next=0;state.loopCount++;loopPause=1000;}
      const nextFrame=state.frames[next]; showFrame(next,false);
      const speed=SPEEDS[state.speedIndex];
      let base=nextFrame.kind==='observed'?520:nextFrame.kind==='nowcast'?800:960;
      const event=state.events.find(e=>e.end>Date.now());
      if(event&&current?.time&&nextFrame?.time){
        const a=new Date(current.time).getTime(),b=new Date(nextFrame.time).getTime();
        if((event.start>=a&&event.start<=b)||(event.end>=a&&event.end<=b))base+=850;
      }
      scheduleNextFrame((base+loopPause)/speed);
    },delay);
  }
  function cycleSpeed() {
    state.speedIndex=(state.speedIndex+1)%SPEEDS.length;
    text('#speed-button',`${SPEEDS[state.speedIndex]}×`); $('#speed-button').setAttribute('aria-label',`${SPEEDS[state.speedIndex]}× playback speed, change`);
    if(state.playing)scheduleNextFrame(80);
  }
  function jumpTo(value) {
    stop(); let target;
    if(value==='now')target=new Date();
    else if(value==='tomorrow')target=new Date(Date.now()+24*3600000);
    else target=new Date(Date.now()+Number(value)*60000);
    showFrame(nearestFrameIndex(target),false);
  }

  function nearestTime(times,target) {
    let best=null,delta=Infinity; times.forEach(value=>{const d=Math.abs(new Date(value).getTime()-target);if(d<delta){delta=d;best=value;}}); return best;
  }
  function syncModeControls() {
    $$('[data-map-mode]').forEach(button=>{const active=button.dataset.mapMode===state.mode;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    document.body.dataset.mode=state.mode;
  }
  function renderLegend() {
    const el=$('#map-legend'); if(!el)return; const legend=MODES[state.mode].legend;
    renderLegend.rain=renderLegend.rain||el.innerHTML;
    if(!legend){el.innerHTML=renderLegend.rain;return;}
    el.innerHTML=`<span class="legend-gradient"><b>${esc(legend.title)}</b><i style="background:linear-gradient(90deg,${esc(legend.stops)})"></i><small><em>${esc(legend.low)}</em><em>${esc(legend.high)}</em></small></span>`;
  }
  function updateContextLayer() {
    const context=MODES[state.mode].context;
    if(!context){if(state.contextOverlay){try{state.map.removeLayer(state.contextOverlay)}catch(_){} state.contextOverlay=null;}return;}
    if(state.contextOverlay)return;
    state.contextOverlay=L.tileLayer.wms(GEOMET,{layers:context.layer,styles:context.style,format:'image/png',transparent:true,version:'1.3.0',pane:'weather',opacity:.9,className:'weather-context'}).addTo(state.map);
  }
  function removeStaticOverlay() {
    if(state.staticOverlay){try{state.map.removeLayer(state.staticOverlay)}catch(_){} state.staticOverlay=null;}
  }
  function leaveStaticMode() {
    state.modeToken++; removeStaticOverlay(); state.mode='rain'; syncModeControls(); renderLegend(); updateContextLayer();
  }
  async function setMode(mode) {
    const config=MODES[mode]; if(!config||!state.map)return;
    const token=++state.modeToken; state.mode=mode; syncModeControls(); renderLegend(); updateContextLayer();
    if(config.timeline){removeStaticOverlay();if(state.frames.length)showFrame(state.frameIndex,false);return;}
    stop(); if(state.overlay){try{state.map.removeLayer(state.overlay)}catch(_){} state.overlay=null;}
    const phase=$('#source-phase'); phase.dataset.phase=config.kind;
    text('#phase-kicker',config.kind==='observed'?'OBSERVED':'GUIDANCE'); text('#phase-title',config.source);
    text('#time-kind',config.label.toUpperCase()); text('#time-label','Loading'); text('#time-detail','Single official layer · no playback');
    try{
      const meta=await layerTimes(config.layer); if(token!==state.modeToken)return;
      const time=nearestTime(meta.times,Date.now()+(config.ahead||0)*3600000);
      removeStaticOverlay();
      const opts={layers:config.layer,styles:config.style||'',format:'image/png',transparent:true,version:'1.3.0',pane:'weather',opacity:mode==='temp'?.66:.78,className:`weather-${config.kind}`};
      if(time)opts.time=time; if(meta.reference)opts.reference_time=meta.reference;
      state.staticOverlay=L.tileLayer.wms(GEOMET,opts).addTo(state.map);
      text('#time-label',time?fmtTime(time):'LATEST');
      text('#time-detail',config.kind==='observed'?'Latest official observations':`About ${config.ahead} h ahead · model guidance`);
    }catch(_){
      if(token!==state.modeToken)return;
      text('#time-label','Delayed'); showToast(`${config.label} layer is delayed. Rain remains available.`);
    }
  }

  function modelUrl(model) {
    const params=new URLSearchParams({
      latitude:state.place.lat.toFixed(4),longitude:state.place.lon.toFixed(4),timezone:'auto',forecast_days:'8',models:model.model,
      hourly:'temperature_2m,precipitation,rain,showers,snowfall,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,wind_direction_10m'
    });
    return `${model.endpoint}?${params}`;
  }
  async function fetchModel(model,requestId,{forceLive=false}={}) {
    const startedAt=monotonicNow();
    const cacheKey=`skymap.lab.model.${model.id}.${state.place.lat.toFixed(2)}.${state.place.lon.toFixed(2)}`;
    let cached=null;
    try {
      cached=JSON.parse(localStorage.getItem(cacheKey)||'null');
      if(!forceLive&&cached?.savedAt&&Date.now()-cached.savedAt<MODEL_CACHE_MS&&cached.data?.hourly?.time?.length){
        state.models.set(model.id,cached.data); state.modelStale.set(model.id,Date.now()-cached.savedAt); noteModelTransport(requestId,model.id,startedAt,'cache'); return cached.data;
      }
    } catch(_){}
    try {
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000); let response;
      const controllerKey=`${requestId}:${model.id}`; state.modelControllers.set(controllerKey,controller);
      try{response=await fetch(modelUrl(model),{cache:'no-store',signal:controller.signal});}finally{clearTimeout(timeout);if(state.modelControllers.get(controllerKey)===controller)state.modelControllers.delete(controllerKey);}
      if(!response.ok)throw new Error(`HTTP ${response.status}`); const data=await response.json();
      if(requestId!==state.requestId)return null; if(!data?.hourly?.time?.length)throw new Error('No hourly data');
      state.models.set(model.id,data); state.modelErrors.delete(model.id); state.modelStale.delete(model.id); if(data.timezone)state.timezone=data.timezone;
      noteModelTransport(requestId,model.id,startedAt,'live');
      try{localStorage.setItem(cacheKey,JSON.stringify({savedAt:Date.now(),data}))}catch(_){} return data;
    } catch(error){
      if(requestId!==state.requestId)return null;
      if(cached?.savedAt&&Date.now()-cached.savedAt<6*3600000&&cached.data?.hourly?.time?.length){state.models.set(model.id,cached.data);state.modelStale.set(model.id,Date.now()-cached.savedAt);state.modelErrors.delete(model.id);noteModelTransport(requestId,model.id,startedAt,'stale');return cached.data;}
      state.modelErrors.set(model.id,String(error));noteModelTransport(requestId,model.id,startedAt,'error',false);return null;
    }
  }
  function pointAt(model,data,target) {
    const hourly=data?.hourly; if(!hourly?.time?.length)return null; const wanted=new Date(target).getTime(); let best=0,delta=Infinity;
    hourly.time.forEach((v,i)=>{const d=Math.abs(modelDate(data,v).getTime()-wanted);if(d<delta){best=i;delta=d;}});
    const val=k=>finite(hourly[k]?.[best]); const code=val('weather_code');
    const rainValue=val('rain'),showersValue=val('showers'),snowfallValue=val('snowfall'),precipitationValue=val('precipitation');
    const rainParts=[rainValue,showersValue].filter(value=>value!=null); const rain=rainParts.length?Math.max(0,rainParts.reduce((sum,value)=>sum+value,0)):null;
    const precipCandidates=[precipitationValue,rain,snowfallValue==null?null:snowfallValue*.7].filter(value=>value!=null);
    const precip=precipCandidates.length?Math.max(0,...precipCandidates):null; const snow=snowfallValue==null?null:Math.max(0,snowfallValue);
    const temp=val('temperature_2m'),cloud=val('cloud_cover'),wind=val('wind_speed_10m'),gust=val('wind_gusts_10m'),direction=val('wind_direction_10m');
    const wetKnown=precip!=null||code!=null;
    return {
      model,time:modelDate(data,hourly.time[best]),precip,rain,snow,code,temp,cloud:cloud==null?null:clamp(cloud,0,100),
      wind:wind==null?null:Math.max(0,wind),gust:gust==null?null:Math.max(0,gust),direction:direction==null?null:clamp(direction,0,360),
      wetKnown,wet:wetKnown&&(precip>=WET_THRESHOLD||PRECIP_CODES.has(code))
    };
  }
  function modelRowsAt(target) {
    const rows=MODELS.map(model=>{const p=pointAt(model,state.models.get(model.id),target);return p?{...p,weight:model.weight,baseWeight:model.weight}:null;}).filter(Boolean);
    if(!rows.length)return {rows,decision:null};
    const decision=window.SkyMapAccuracy?.personalShadowAt?.(state.place.lat,state.place.lon,target,rows)||null;
    return {rows,decision};
  }
  function blendAt(target) {
    const {rows,decision}=modelRowsAt(target); if(!rows.length)return null;
    const average=key=>{const known=rows.filter(row=>finite(row[key])!=null);const total=known.reduce((sum,row)=>sum+row.weight,0);return total?known.reduce((sum,row)=>sum+row[key]*row.weight,0)/total:null;};
    const wetRows=rows.filter(row=>row.wetKnown),wetTotal=wetRows.reduce((sum,row)=>sum+row.weight,0),wetWeight=wetTotal?wetRows.reduce((sum,row)=>sum+(row.wet?row.weight:0),0)/wetTotal:null;
    const snowRows=rows.filter(row=>row.snow!=null||SNOW_CODES.has(row.code)),snowTotal=snowRows.reduce((sum,row)=>sum+row.weight,0),snowWeight=snowTotal?snowRows.reduce((sum,row)=>sum+((row.snow>0||SNOW_CODES.has(row.code))?row.weight:0),0)/snowTotal:null;
    const directionRows=rows.filter(row=>row.direction!=null),sin=directionRows.reduce((sum,row)=>sum+Math.sin(row.direction*Math.PI/180)*row.weight,0),cos=directionRows.reduce((sum,row)=>sum+Math.cos(row.direction*Math.PI/180)*row.weight,0);
    const direction=directionRows.length?(Math.atan2(sin,cos)*180/Math.PI+360)%360:null;
    const codeWeights=new Map(); rows.forEach(row=>{if(row.code!=null)codeWeights.set(row.code,(codeWeights.get(row.code)||0)+row.weight);}); let code=null,codeWeight=-1; for(const [candidate,weight] of codeWeights)if(weight>codeWeight){code=candidate;codeWeight=weight;}
    const base={time:new Date(target),rows,wet:wetWeight==null?null:Math.round(wetWeight*100),precip:average('precip'),snow:snowWeight==null?(rows.some(row=>row.snow!=null||row.code!=null)?0:null):Math.round(snowWeight*100),code,wetModels:wetRows.filter(row=>row.wet).length,totalModels:wetRows.length,agreement:wetWeight==null?null:Math.round(Math.max(wetWeight,1-wetWeight)*100),direction,calibration:decision};
    return window.SkyMapEvidenceRouter?.route(base,{target,place:state.place})||base;
  }
  function buildConsensus() {
    const now=new Date(); now.setMinutes(0,0,0); const points=[];
    for(let h=0;h<8*24;h++){const point=blendAt(new Date(now.getTime()+h*3600000));if(point)points.push(point);}
    state.consensus=points; state.personalDecision=points[0]?.calibration||null; state.events=identifyEvents(points); return points;
  }
  // Learned chances are honest percentages with their own rain cutoff; the standard
  // blend is a weighted vote that needs a higher one.
  function callsRain(p) { const wet=finite(p?.wet); return wet!=null&&wet>=(p.learned?p.cut:42); }
  function rainLevel(p) {
    const wet=finite(p?.wet); if(wet==null)return 0;
    const [faint,call,likely,strong]=p.learned?[p.cut/2,p.cut,Math.max(55,p.cut+15),75]:[25,42,62,80];
    return wet>=strong?4:wet>=likely?3:wet>=call?2:wet>=faint?1:0;
  }
  function identifyEvents(points) {
    const events=[]; let active=null;
    points.forEach((p,index)=>{
      const wet=callsRain(p)||(!p.learned&&p.precip>=.11); const next=points[index+1];
      if(wet&&!active)active={start:p.time,end:p.time,points:[p],peak:p};
      else if(wet&&active){active.end=p.time;active.points.push(p);if(p.precip>active.peak.precip)active.peak=p;}
      else if(active){const gap=next&&callsRain(next)&&new Date(next.time)-new Date(p.time)<=2*3600000;if(!gap){events.push(finalizeEvent(active));active=null;}}
    });
    if(active)events.push(finalizeEvent(active)); return events;
  }
  function finalizeEvent(event) {
    event.end=new Date(new Date(event.end).getTime()+3600000); event.maxWet=Math.max(...event.points.map(p=>p.wet)); event.meanWet=Math.round(event.points.reduce((s,p)=>s+p.wet,0)/event.points.length);
    event.chance=event.points.every(p=>p.learned)?event.maxWet:null;
    const amounts=event.points.map(point=>finite(point.precip)).filter(value=>value!=null),snowChances=event.points.map(point=>finite(point.snow)).filter(value=>value!=null);
    event.total=amounts.length?amounts.reduce((sum,value)=>sum+value,0):null; event.snow=snowChances.length?Math.max(...snowChances):null; event.modelWindows=modelEventWindows(event.start,event.end); return event;
  }
  function modelEventWindows(start,end) {
    const effective=Object.fromEntries(modelRowsAt(start).rows.map(row=>[row.model.id,row.weight]));
    return MODELS.map(model=>{
      const data=state.models.get(model.id); if(!data)return {model,error:true}; const times=data.hourly.time.map(v=>modelDate(data,v)); const wet=[];
      times.forEach(t=>{if(t>=new Date(start.getTime()-12*3600000)&&t<=new Date(end.getTime()+12*3600000)){const p=pointAt(model,data,t);if(p?.wet)wet.push(t);}});
      return {model,weight:effective[model.id]??model.weight,start:wet[0]||null,end:wet.length?new Date(wet.at(-1).getTime()+3600000):null,wet:Boolean(wet.length)};
    });
  }
  function eventConfidence(event) {
    if(!event)return {label:'No event',timing:'No window',state:'dry',support:0,spread:0,lead:Infinity};
    const lead=(event.start-Date.now())/3600000; const windows=event.modelWindows.filter(w=>w.wet&&w.start); const support=windows.reduce((s,w)=>s+(w.weight??w.model.weight),0); const starts=windows.map(w=>w.start.getTime()); const spread=starts.length>1?(Math.max(...starts)-Math.min(...starts))/3600000:12;
    const chance=finite(event.chance),strength=chance==null?support:chance>=75?.9:chance>=55?.7:chance>=40?.5:.3;
    const eventLabel=strength>=.82?'Very strong':strength>=.64?'Strong':strength>=.45?'Developing':'Watching';
    const timing=lead<=3?'Radar handoff':spread<=2?'Narrowing':spread<=5?'Broad window':'Too early';
    return {label:eventLabel,timing,state:strength>=.64?'likely':'uncertain',support,spread,lead};
  }
  function modelWetWindow(model) {
    const data=state.models.get(model.id); if(!data)return null; const now=Date.now(); const points=data.hourly.time.map(v=>pointAt(model,data,modelDate(data,v))).filter(p=>p&&p.time>=now-3600000); const scorable=points.filter(point=>point.wetKnown); if(!scorable.length)return {wet:null}; const first=points.findIndex(p=>p.wet); if(first<0)return {wet:false}; let end=first; while(end+1<points.length&&points[end+1].wet)end++; return {wet:true,start:points[first].time,end:new Date(points[end].time.getTime()+3600000),peak:points.slice(first,end+1).reduce((a,b)=>(finite(a.precip)??-1)>(finite(b.precip)??-1)?a:b)};
  }
  function predictionMemory(event) {
    const key=`skymap.lab.prediction.${state.place.lat.toFixed(2)}.${state.place.lon.toFixed(2)}`; let previous=null; try{previous=JSON.parse(localStorage.getItem(key)||'null');}catch(_){}
    // The first paint comes before the learned blend. Comparing it with a saved reading would invent a shift.
    if(!state.learnedSettled)return {stability:'New reading',change:'Checking the latest forecasts for this point.'};
    const current=event?{savedAt:Date.now(),start:event.start.toISOString(),end:event.end.toISOString(),confidence:eventConfidence(event).label}:null; let stability='New reading',change='This is the first forecast stored for this point.';
    if(previous?.start&&event){
      const shift=Math.round((event.start-new Date(previous.start))/60000); const age=Date.now()-(previous.savedAt||0);
      if(Math.abs(shift)<=15){stability='Stable';change=`The leading window moved only ${Math.abs(shift)} minutes since the previous saved forecast.`;}
      else if(shift>0){stability='Shifting later';change=`The next event shifted ${shift} minutes later since the previous saved forecast.`;}
      else{stability='Shifting earlier';change=`The next event shifted ${Math.abs(shift)} minutes earlier since the previous saved forecast.`;}
      if(age>24*3600000)change+=' The previous comparison is more than a day old.';
    } else if(previous?.start&&!event){stability='Event faded';change='A previously stored precipitation signal is no longer strong enough to declare.';}
    try{localStorage.setItem(key,JSON.stringify(current));}catch(_){} return {stability,change};
  }

  function classifyCondition(precip,phase='rain',code=null) {
    const amount=finite(precip),weatherCode=finite(code),codeWet=weatherCode!=null&&PRECIP_CODES.has(weatherCode);
    if(amount==null&&weatherCode==null)return {label:'Checking now',short:'Checking',state:'loading'};
    if((amount??0)<.03&&!codeWet)return {label:'Dry now',short:'Dry',state:'dry'};
    if(phase==='ice')return {label:'Freezing rain',short:'Freezing rain',state:'wet'};
    if(amount==null)return {label:'Precipitation signal',short:'Precipitation',state:'uncertain'};
    if(phase==='snow'){
      if(amount<.18)return {label:'A few flakes',short:'Flakes',state:'snow'};
      return amount<1?{label:'Light snow',short:'Light snow',state:'snow'}:amount<2.5?{label:'Steady snow',short:'Snow',state:'snow'}:{label:'Heavy snow',short:'Heavy snow',state:'snow'};
    }
    if(phase==='mixed')return {label:amount<1.5?'Light rain or snow':amount<5?'Rain or snow':'Heavy rain or snow',short:'Rain or snow',state:'wet'};
    if(amount<.18)return {label:'A few drops',short:'Few drops',state:'uncertain'};
    if(amount<1.5)return {label:'Light rain',short:'Light rain',state:'wet'};
    if(amount<5)return {label:'Steady rain',short:'Rain',state:'wet'};
    return {label:'Heavy rain',short:'Heavy rain',state:'wet'};
  }
  function phaseAt(target) { return window.SkyMapEvidenceRouter?.phaseOf?.(modelRowsAt(target).rows)||'rain'; }
  function currentCondition() {
    const radar=state.liveRadarReading,now=new Date();
    if(radar&&Number.isFinite(radar.rate))return classifyCondition(radar.rate,phaseAt(now));
    const current=blendAt(now);
    return current?classifyCondition(current.precip,phaseAt(now),current.code):{label:'Checking now',short:'Checking',state:'loading'};
  }

  function plausibleFeatureValue(properties) {
    if(!properties)return null;
    const plausible=([key,value])=>!/(time|date|lat|lon|x|y|id|index)/i.test(key)&&Number.isFinite(Number(value))&&Number(value)>=0&&Number(value)<=500;
    const entries=Object.entries(properties);
    const preferred=entries.find(([key,value])=>/^(value|val)$|precip|rain.*rate|rate|band_?1|pixel/i.test(key)&&plausible([key,value]));
    const fallback=entries.find(plausible);
    const candidate=finite(preferred?.[1]??fallback?.[1]); return candidate==null?null:Math.max(0,candidate);
  }
  const featureCache=new Map();
  // Returns a number, null (layer answered with no value) or undefined (layer did not answer).
  async function featureValue(frame,point=state.place) {
    if(!frame?.layer||!frame.time)return undefined;
    const lat=Number(point.lat),lon=Number(point.lon); if(!Number.isFinite(lat)||!Number.isFinite(lon))return undefined;
    const key=`${frame.layer}|${frame.time}|${frame.reference||''}|${lat.toFixed(4)}|${lon.toFixed(4)}`;
    const cached=featureCache.get(key); if(cached&&Date.now()-cached.savedAt<5*60000)return cached.value;
    const d=.08; const params=new URLSearchParams({
      service:'WMS',request:'GetFeatureInfo',version:'1.1.1',layers:frame.layer,query_layers:frame.layer,styles:frame.style||'',
      srs:'EPSG:4326',bbox:`${lon-d},${lat-d},${lon+d},${lat+d}`,width:'101',height:'101',x:'50',y:'50',
      info_format:'application/json',feature_count:'1',time:frame.time
    });
    if(frame.reference)params.set('reference_time',frame.reference);
    try{
      const data=await (await geometFetch(params,{timeout:9000})).json();
      const value=plausibleFeatureValue(data?.features?.[0]?.properties);
      featureCache.set(key,{value,savedAt:Date.now()}); if(featureCache.size>400)featureCache.delete(featureCache.keys().next().value);
      return value;
    }catch(_){return undefined;}
  }
  async function queryPointValue(frame,live=false) {
    if(!frame?.layer||!frame.time)return null;
    const requestToken=`${frame.layer}|${frame.time}|${state.place.lat.toFixed(4)}|${state.place.lon.toFixed(4)}`;
    queryPointValue.latest=requestToken;
    const rate=await featureValue(frame,state.place);
    if(rate==null){if(queryPointValue.latest===requestToken){state.frameReading=null;if(live)state.liveRadarReading=null;renderPointReadout();}return null;}
    const reading={rate,frame,time:frame.time};
    if(queryPointValue.latest===requestToken){
      state.frameReading=reading;
      if(live){state.liveRadarReading=reading;applyLiveCondition();}
      renderPointReadout();
    }
    return reading;
  }

  function renderPointReadout() {
    const event=state.events.find(e=>e.end>Date.now())||null; const nowCondition=currentCondition(); const frame=state.frames[state.frameIndex];
    let stateName=nowCondition.state, title=nowCondition.label, copy='At your exact pinpoint';
    if(frame&&frame.time&&Math.abs(minutesFromNow(frame.time))>15){
      const selectedReading=state.frameReading?.time===frame.time&&state.frameReading?.frame?.layer===frame.layer?state.frameReading:null;
      const point=blendAt(frame.time);
      const phase=phaseAt(frame.time),condition=selectedReading?classifyCondition(selectedReading.rate,phase):point?classifyCondition(point.precip,phase,point.code):null;
      title=condition?condition.label:'Forecast point'; stateName=condition?.state||'loading'; copy=`${fmtTime(frame.time)} · ${frame.kind==='nowcast'?'near-future':'model guidance'}`;
    } else if(event){
      const lead=Math.round((event.start-Date.now())/60000);
      if(nowCondition.state==='dry'&&lead>0&&lead<=180){title=`${event.snow==null?'Precipitation':event.snow>=45?'Snow':event.snow>=20?'Rain or snow':'Rain'} in about ${roundedMinutes(lead)}`;copy=`Most likely ${timeRange(event.start,event.end)}`;stateName=event.snow>=45?'snow':'wet';}
      else if(nowCondition.state==='dry'){copy=`Next event ${fmtDay(event.start)} · ${timeRange(event.start,event.end)}`;}
      else copy=`Likely easing around ${fmtTime(event.end)}`;
    } else if(nowCondition.state==='dry'){copy='No strong rain or snow signal in the near window';}
    const el=$('#point-readout'); el.dataset.state=stateName;
    text('#point-readout-kicker',frame?.kind==='observed'?'AT THIS POINT':frame?.kind==='nowcast'?'PREDICTED HERE':'GUIDANCE HERE');
    text('#point-readout-title',title); text('#point-readout-copy',copy); placeMarker(stateName); requestPointReadoutPosition();
  }

  function applyLiveCondition() {
    if(!state.liveRadarReading)return;
    const condition=currentCondition();
    text('#now-condition',condition.short);
    if(!['wet','snow','uncertain'].includes(condition.state))return;
    const rail=$('#rail-status');
    rail.dataset.state=condition.state==='snow'?'likely':condition.state;
    text('#answer-eyebrow','LIVE AT THIS EXACT POINT');
    text('#answer-title',condition.label);
    text('#answer-copy','Live ECCC radar is detecting precipitation at the pinpoint. The broader event window remains separate below.');
    if($('#first-possible')?.textContent==='None found')text('#first-possible','Now');
  }

  function renderAnswer() {
    const now=Date.now(); const event=state.events.find(e=>e.end>now)||null; const confidence=eventConfidence(event); const memory=predictionMemory(event); const current=blendAt(new Date()); const rail=$('#rail-status'); const condition=currentCondition();
    text('#place-name',state.place.name); text('#answer-updated',fmtTime(new Date())); text('#forecast-stability',memory.stability); text('#change-note',memory.change); text('#now-condition',condition.short);
    if(!event){
      const hasEvidence=state.consensus.some(point=>point.wet!=null||point.precip!=null);
      rail.dataset.state=hasEvidence?'dry':'loading'; text('#answer-eyebrow','AT THIS POINT'); text('#answer-title',hasEvidence?'No rain or snow expected':'The forecast is incomplete');
      text('#answer-copy',hasEvidence?'The forecasts keep this spot mostly dry. This updates if that changes.':'SkyMap will not translate missing precipitation values into a dry forecast.');
      text('#first-possible',hasEvidence?'None found':'—'); text('#main-window',hasEvidence?'Nothing expected':'Waiting for data'); text('#likely-end','—'); text('#event-confidence',hasEvidence?'Dry signal':'Unknown'); text('#timing-confidence','No window');
      text('#event-name',hasEvidence?'No rain or snow expected':'Forecast unavailable'); text('#event-state',hasEvidence?'DRY':'UNKNOWN'); text('#event-story',hasEvidence?'No part of the next seven days looks likely enough to call rain or snow.':'Some forecast data is missing, so SkyMap will not call it dry.');
      renderEventFlow(null); renderEvidence(null,current,memory); text('#forecast-stage','Nothing expected'); renderPointReadout(); renderEventWindow(); return;
    }
    const leadHours=(event.start-now)/3600000; const type=event.snow==null?'precipitation':event.snow>=45?'snow':event.snow>=20?'mixed precipitation':'rain'; const noun=type==='snow'?'Snow':type==='rain'?'Rain':type==='mixed precipitation'?'Mixed precipitation':'Precipitation'; const starts=event.modelWindows.filter(w=>w.wet&&w.start).map(w=>w.start); const early=starts.length?new Date(Math.min(...starts.map(d=>d.getTime()))):event.start;
    rail.dataset.state=confidence.state;
    text('#answer-eyebrow',leadHours<=3?'HAPPENING SOON':'COMING UP');
    if(leadHours<=0&&event.end>now){text('#answer-title',`${noun} now`);text('#answer-copy',`Follow the map to see it move, and check the likely end time.`);}
    else if(leadHours<=3){text('#answer-title',`${noun} is approaching`);text('#answer-copy',`It is close enough now that radar is the best guide.`);}
    else if(leadHours<=48){text('#answer-title',`${noun} ${/strong/i.test(confidence.label)?'expected':'possible'}`);text('#answer-copy',event.chance!=null?`About a ${event.chance}% chance in the wettest hour.`:`${event.modelWindows.filter(w=>w.wet).length} of ${MODELS.length} forecasts agree.`);}
    else{text('#answer-title',`${noun} possible later this week`);text('#answer-copy','Still a few days away, so the timing will firm up.');}
    text('#first-possible',fmtTime(early)); text('#main-window',timeRange(event.start,event.end)); text('#likely-end',fmtTime(event.end)); text('#event-confidence',confidence.label); text('#timing-confidence',confidence.timing);
    text('#event-name',`${fmtDay(event.start)} ${type} · ${timeRange(event.start,event.end)}`); text('#event-state',leadHours<=3?'TRACKED':confidence.label.toUpperCase());
    text('#event-story',eventStory(event,confidence)); renderEventFlow(event); renderEvidence(event,current,memory); renderForecastStage(event,confidence); renderPointReadout(); renderEventWindow();
  }
  function eventStory(event,confidence) {
    const support=event.modelWindows.filter(w=>w.wet).length;
    const shift=confidence.spread<=2?'They agree closely on the start time.':confidence.spread<=5?'They differ by a few hours on the start.':'They still disagree on when it starts.';
    const chance=event.chance!=null?`About a ${event.chance}% chance in the wettest hour. `:'';
    return `${chance}${support} of ${MODELS.length} main forecasts show this. ${shift}`;
  }
  function renderForecastStage(event,confidence) {
    const lead=confidence.lead; const stage=lead<=2?'Live radar handoff':lead<=12?'High-resolution guidance':lead<=48?'Regional forecast':lead<=120?'Event tracking':'Long-range signal'; text('#forecast-stage',stage);
  }
  function renderEventFlow(event) {
    const wrap=$('#event-flow'); wrap.innerHTML='';
    if(!event){for(let i=0;i<24;i++){const el=document.createElement('i');el.className='flow-step';el.style.setProperty('--strength',4);wrap.append(el);}return;}
    const start=new Date(event.start.getTime()-6*3600000); const count=Math.min(42,Math.max(20,Math.ceil((event.end-start)/3600000)+6));
    for(let i=0;i<count;i++){
      const t=new Date(start.getTime()+i*3600000),p=blendAt(t); const el=document.createElement('i'); el.className='flow-step';
      if(Math.abs(t-Date.now())<1800000)el.classList.add('now'); const wet=finite(p?.wet); el.style.setProperty('--strength',wet==null?4:clamp(wet,4,100)); el.title=`${fmtTime(t)} · ${wet==null?'unknown':p.learned?`${wet}% chance`:`${wet}% weighted wet support`}`; wrap.append(el);
    }
  }
  function renderEvidence(event,current,memory) {
    const sourceGrid=$('#source-grid'); sourceGrid.innerHTML=''; const cards=[
      {name:'ECCC radar',role:'Measured precipitation',state:state.frames.some(f=>f.kind==='observed')?'ready':'error',value:state.liveRadarReading?`${currentCondition().short} at pinpoint`:'Available on map'},
      {name:'ECCC extrapolation',role:'0–2 hour official nowcast',state:state.frames.some(f=>f.kind==='nowcast')?'ready':'error',value:state.frames.some(f=>f.kind==='nowcast')?'Connected':'Unavailable'},
      {name:'HRDPS',role:'2.5 km Canadian map guidance',state:state.frames.some(f=>f.kind==='guidance')?'ready':'error',value:state.frames.some(f=>f.kind==='guidance')?'Connected':'Unavailable'}
    ];
    const personal=state.personalDecision;
    MODELS.forEach(model=>{const w=modelWetWindow(model),stale=state.modelStale.get(model.id),weight=finite(personal?.weights?.[model.id])??model.weight;cards.push({name:model.name,role:`${model.role} · ${Math.round(weight*100)}% live base influence`,state:state.modelErrors.has(model.id)?'error':w?.wet?'wet':w?.wet===false?'dry':'ready',value:state.modelErrors.has(model.id)?'Feed error':stale?`Cached ${Math.max(1,Math.round(stale/60000))} min old`:w?.wet?`Wet ${fmtTime(w.start)}–${fmtTime(w.end)}`:w?.wet===false?'No near event':'Precipitation fields unavailable'});});
    cards.forEach(card=>{const el=document.createElement('article');el.className='source-card';el.dataset.state=card.state;el.innerHTML=`<span><small>${esc(card.role)}</small><b>${esc(card.name)}</b></span><em>${esc(card.value)}</em>`;sourceGrid.append(el);});
    const support=event?event.modelWindows.filter(w=>w.wet).length:0;
    const personalCopy=personal?.reviewReady?`Personal evidence has a mature shadow cohort after ${personal.verifiedHours} verified hours, but it cannot change the live forecast.`:`Personal evidence is collecting (${personal?.verifiedHours||0}/${personal?.requiredHours||48} verified hours in the strongest current cohort); live base influences remain unchanged.`;
    const sealed=state.publicCourt?.verdict,champion=sealed?.observed?.champion;
    const sealedCopy=sealed?.approvedForBoundedIntegrationReview?'The sealed Ontario Court passed a challenger for explicit integration review; production still requires a deliberate release.':sealed?`The sealed Ontario Court is holding the challenger (${champion?.samples||0} scored cases · ${state.publicCourt.pending||0} pending).`:'The sealed Ontario Court status is loading in the background.';
    text('#evidence-summary',event?`${support} independent forecast families support the next event. ${personalCopy} ${sealedCopy}`:`No event currently clears the declaration threshold. ${personalCopy} ${sealedCopy}`);
    text('#change-note',memory.change);
  }
  function renderRainLine() {
    const wrap=$('#rainline'); wrap.innerHTML=''; if(!state.consensus.length){wrap.innerHTML='<div class="rainline-loading">Forecast guidance is unavailable for this point.</div>';return;}
    const groups=new Map(); state.consensus.forEach(p=>{const key=dateKey(p.time);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);});
    [...groups.entries()].slice(0,8).forEach(([key,points],dayIndex)=>{
      const known=points.map(point=>finite(point.wet)).filter(value=>value!=null),maxWet=known.length?Math.max(...known):null; const wetHours=points.filter(callsRain).length; const first=points.find(callsRain); const last=[...points].reverse().find(callsRain);
      const line=document.createElement('article'); line.className='day-line'; line.dataset.state=maxWet==null?'unknown':points.some(p=>p.learned?rainLevel(p)>=3:p.wet>=64)?'likely':wetHours?'watching':'dry'; line.style.setProperty('--wet',maxWet??4);
      const ribbon=points.map((p,i)=>{const wet=finite(p.wet),level=rainLevel(p);if(!level)return '';return `<i class="hour-cell" data-level="${level}" style="left:${i/points.length*100}%;width:${100/points.length+.3}%" title="${esc(fmtTime(p.time))}: ${wet}% ${p.learned?'chance':'weighted wet support'}"></i>`;}).join('');
      const label=dayIndex===0?'Today':dayIndex===1?'Tomorrow':fmtDay(points[0].time); const status=maxWet==null?'Guidance unavailable':!wetHours?'No strong event':`${fmtTime(first.time)}–${fmtTime(new Date(last.time.getTime()+3600000))}`;
      line.innerHTML=`<span class="day-label"><b>${esc(label)}</b><small>${esc(fmtDate(points[0].time))}</small></span><div class="day-ribbon">${ribbon}</div><em>${esc(status)}</em>`; wrap.append(line);
    });
  }
  function renderConstellation() {
    const wrap=$('#constellation-grid'); wrap.innerHTML=''; MODELS.forEach(model=>{
      const data=state.models.get(model.id),w=modelWetWindow(model); const el=document.createElement('article'); el.className='model-card'; el.dataset.state=data?'ready':'error'; el.style.setProperty('--accent',model.accent);
      const stale=state.modelStale.get(model.id),influence=`counts for ${Math.round(model.weight*100)}%`;
      el.innerHTML=`<header><b>${esc(model.name)}</b><i></i></header><p>${data?(stale?`Saved forecast · ${Math.max(1,Math.round(stale/60000))} min old`:w?.wet?`Next rain or snow: ${esc(timeRange(w.start,w.end))}`:w?.wet===false?'Dry for now':'No rain data'):'Source did not respond'} · ${esc(influence)}</p>`; wrap.append(el);
    });
  }
  function setFeedHealth(tileError=false) {
    const ready=state.models.size,frames=state.frames.length,cached=state.modelStale.size;
    const cacheNote=cached?` · ${cached} cached`:'';
    const health=$('#feed-health'); let stateName='ready',title=ready>=2?'Forecast ready':'Loading forecasts',detail=`${ready} of ${MODELS.length} forecasts loaded${cacheNote}`;
    if(tileError||ready<2){stateName='partial';title='Some sources are delayed';detail=`${ready} of ${MODELS.length} forecasts loaded`;}
    else if(!frames){detail=`${ready} of ${MODELS.length} forecasts loaded${cacheNote} · radar loading`;}
    if(!ready&&state.modelErrors.size>=MODELS.length){stateName='error';title='Forecast sources are not responding';}
    health.dataset.state=stateName; text('#feed-title',title); text('#feed-detail',detail);
  }

  function renderForecastProducts({allowPartial=false}={}) {
    if(state.models.size<(allowPartial?1:2))return;
    buildConsensus(); renderAnswer(); renderRainLine(); renderConstellation(); setFeedHealth();
    emit('forecast',{placeKey:placeKey(),events:state.events.length});
  }
  // Every forecast family failed and nothing usable is cached: say so everywhere
  // instead of leaving "Checking…" placeholders. Skips renderAnswer on purpose so the
  // previous saved reading is not overwritten with an empty one.
  function renderForecastUnavailable() {
    state.consensus=[]; state.events=[]; state.personalDecision=null;
    $('#rail-status').dataset.state='loading';
    text('#place-name',state.place.name); text('#answer-eyebrow','AT THIS POINT'); text('#answer-title','Forecast sources are not responding');
    text('#answer-copy','SkyMap will not show missing guidance as a dry forecast. It retries when you are back online and at the next refresh.');
    text('#first-possible','—'); text('#main-window','Awaiting evidence'); text('#likely-end','—'); text('#event-confidence','Unknown'); text('#timing-confidence','No window'); text('#forecast-stability','No reading');
    text('#event-name','Forecast evidence unavailable'); text('#event-state','UNKNOWN'); text('#forecast-stage','Sources unavailable');
    text('#event-story','No forecast family answered, so SkyMap cannot say whether rain is coming. Radar and the time slider still work.');
    renderEventFlow(null); renderRainLine(); renderConstellation();
    renderEvidence(null,null,{stability:'No reading',change:'No forecast could be loaded, so nothing was compared with the previous reading.'});
    renderPointReadout(); renderEventWindow(); setFeedHealth();
  }
  function placeKey() { return `${state.place.lat.toFixed(2)},${state.place.lon.toFixed(2)}`; }
  function emit(name,detail={}) { window.dispatchEvent(new CustomEvent(`skymap:${name}`,{detail})); }

  function scheduleForecastRender(delay=80,options) {
    clearTimeout(scheduleForecastRender.timer);
    scheduleForecastRender.timer=setTimeout(()=>renderForecastProducts(options),delay);
  }

  function warmEvidence() {
    const {lat,lon}=state.place;
    void window.SkyMapAccuracy?.warm?.(lat,lon);
    void window.SkyMapForecastIQ25?.warm?.(lat,lon);
  }

  async function warmLearned(requestId) {
    const {lat,lon}=state.place;
    try{await window.SkyMapLearnedBlend?.warm?.(lat,lon);}catch(_){}
    if(requestId!==state.requestId)return;
    state.learnedSettled=true; if(state.models.size)scheduleForecastRender(80,{allowPartial:true});
  }

  async function warmPublicCourt() {
    if(Date.now()-state.publicCourtFetchedAt<15*60*1000)return;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000);
    try{
      const response=await fetch(PUBLIC_COURT,{cache:'no-store',signal:controller.signal});
      if(!response.ok)throw new Error(`Forecast Court HTTP ${response.status}`);
      const data=await response.json();
      if(data?.schema!==1||!data?.verdict||data.verdict.autoPromotes!==false)throw new Error('Forecast Court contract mismatch');
      state.publicCourt=data; state.publicCourtFetchedAt=Date.now(); scheduleForecastRender(80);
    }catch(_){}finally{clearTimeout(timeout);}
  }

  function startEnrichment(requestId,delay=120) {
    if(state.enrichmentStarted)return;
    state.enrichmentStarted=true;
    setTimeout(()=>{
      if(requestId!==state.requestId)return;
      warmEvidence();
      void warmLearned(requestId);
      void warmPublicCourt();
      void buildFrames().then(()=>{if(requestId!==state.requestId)return;setFeedHealth();if(state.models.size)scheduleForecastRender(80,{allowPartial:true});else if(state.modelErrors.size>=MODELS.length)renderForecastUnavailable();}).catch(error=>{state.metadataErrors.push(String(error));showToast('Radar metadata is delayed; forecast guidance can still load.');});
    },delay);
  }

  async function refreshAll({forceLive=false}={}) {
    const id=++state.requestId; abortModelRequests(); clearTimeout(scheduleForecastRender.timer);
    state.models.clear(); state.modelErrors.clear(); state.modelStale.clear(); state.evidenceReady.clear(); state.enrichmentStarted=false; state.learnedSettled=false; state.frameReading=null; state.liveRadarReading=null;
    const plan=transportPlan(); state.transport={requestId:id,startedAt:monotonicNow(),firstPaintMs:null,models:{},plan};
    text('#feed-title','Connecting weather sources'); text('#feed-detail','Environment Canada and four forecasts'); $('#feed-health').dataset.state='loading';
    const requests=new Map(); let deferredStarted=false;
    const startModel=model=>{
      if(requests.has(model.id))return requests.get(model.id);
      const task=fetchModel(model,id,{forceLive}).then(result=>{
        if(id!==state.requestId)return result;
        const revealed=deferredStarted;
        if(state.models.size>=2)revealCore();
        if(revealed){if(result)scheduleForecastRender(80);else setFeedHealth();}
        return result;
      });
      requests.set(model.id,task); return task;
    };
    const startRemaining=()=>MODELS.filter(model=>!requests.has(model.id)).forEach(startModel);
    const revealCore=()=>{
      if(deferredStarted||id!==state.requestId||state.models.size<2)return;
      deferredStarted=true; renderForecastProducts();
      afterNextPaint(()=>{
        if(id!==state.requestId)return;
        finishFirstPaint(id);
        setTimeout(()=>{
          if(id!==state.requestId)return;
          startMapLayers(); startRemaining(); startEnrichment(id,plan.enrichmentMs);
        },plan.deferredMs);
      });
    };

    const primary=MODELS.filter(model=>model.id==='gem'||model.id==='ifs').map(startModel);
    const hedge=setTimeout(()=>{if(id===state.requestId&&state.models.size<2)startModel(MODELS.find(model=>model.id==='gfs'));},plan.hedgeMs);
    const expansion=setTimeout(()=>{if(id===state.requestId&&state.models.size<2)startModel(MODELS.find(model=>model.id==='aifs'));},plan.expansionMs);
    await Promise.allSettled(primary); if(id!==state.requestId)return;
    if(state.models.size<2)await Promise.allSettled(MODELS.filter(model=>!requests.has(model.id)).map(startModel));
    clearTimeout(hedge); clearTimeout(expansion); if(id!==state.requestId)return;
    if(state.models.size>=2)revealCore();
    else {
      if(state.models.size)renderForecastProducts({allowPartial:true}); else renderForecastUnavailable();
      startMapLayers();startEnrichment(id,0);
    }
  }
  async function setPlace(place,fromMap=false) {
    state.place={...state.place,...place}; savePlace(); placeMarker('loading'); text('#place-name',state.place.name); emit('place',{place:{...state.place}});
    if(!fromMap)state.map.flyTo([state.place.lat,state.place.lon],state.place.zoom||10,{duration:.7}); else state.map.panTo([state.place.lat,state.place.lon],{animate:true,duration:.45});
    closePlaceDialog(); stop(); await refreshAll();
  }
  function useLocation({quiet=false}={}) {
    if(!navigator.geolocation){showToast('Location is not supported by this browser.');return;}
    text('#place-name','Finding your exact point…');
    navigator.geolocation.getCurrentPosition(position=>setPlace({name:'My location',lat:position.coords.latitude,lon:position.coords.longitude,zoom:12}),error=>{
      text('#place-name',state.place.name); if(!quiet)showToast(error.code===1?'Location permission was not granted.':'Could not resolve your location.');
    },{enableHighAccuracy:true,timeout:12000,maximumAge:90000});
  }

  function openPlaceDialog(){const d=$('#place-dialog');if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');setTimeout(()=>$('#place-search')?.focus(),40);}
  function closePlaceDialog(){const d=$('#place-dialog');if(d.open)d.close();}
  function renderQuickPlaces(){
    const wrap=$('#quick-places'); wrap.innerHTML=''; QUICK_PLACES.forEach(place=>{
      const b=document.createElement('button'); b.type='button'; b.className='quick-place'; b.innerHTML=`<span><b>${esc(place.name)}</b><small>${esc(place.detail)}</small></span><i>↗</i>`; b.addEventListener('click',()=>setPlace(place)); wrap.append(b);
    });
  }
  async function searchPlaces(query) {
    const wrap=$('#search-results'); if(query.trim().length<2){wrap.innerHTML='';return;} wrap.innerHTML='<div class="rainline-loading">Searching Ontario…</div>';
    try{
      const params=new URLSearchParams({name:query,count:'10',language:'en',format:'json',countryCode:'CA'}); const response=await fetch(`${GEOCODE}?${params}`); if(!response.ok)throw new Error('Search failed'); const data=await response.json();
      const results=(data.results||[]).filter(r=>r.admin1==='Ontario'||(r.latitude>=41.5&&r.latitude<=57&&r.longitude>=-95.5&&r.longitude<=-74)); wrap.innerHTML='';
      results.slice(0,7).forEach(result=>{
        const b=document.createElement('button'); b.type='button'; b.className='search-result'; b.innerHTML=`<span><b>${esc(result.name)}</b><small>${esc([result.admin2,result.admin1].filter(Boolean).join(', '))}</small></span><i>↗</i>`;
        b.addEventListener('click',()=>setPlace({name:result.name,lat:result.latitude,lon:result.longitude,zoom:11})); wrap.append(b);
      });
      if(!wrap.children.length)wrap.innerHTML='<div class="rainline-loading">No Ontario place found.</div>';
    }catch(_){wrap.innerHTML='<div class="rainline-loading">Place search is temporarily unavailable.</div>';}
  }
  function toggleEvidence(open) {
    const drawer=$('#evidence-drawer'); const next=open??!drawer.classList.contains('open'); drawer.classList.toggle('open',next); drawer.setAttribute('aria-hidden',String(!next)); drawer.inert=!next;
    $('#why-button').setAttribute('aria-expanded',String(next)); $('#why-button span').textContent=next?'−':'＋';
  }

  function bind() {
    $('#time-slider').addEventListener('input',e=>{stop();showFrame(Number(e.target.value),false);});
    $$('[data-map-mode]').forEach(button=>button.addEventListener('click',()=>setMode(button.dataset.mapMode)));
    $('#play-button').addEventListener('click',play); $('#speed-button').addEventListener('click',cycleSpeed);
    $$('[data-jump]').forEach(button=>button.addEventListener('click',()=>jumpTo(button.dataset.jump)));
    $('#why-button').addEventListener('click',()=>toggleEvidence()); $('#evidence-close').addEventListener('click',()=>toggleEvidence(false));
    $('#place-button').addEventListener('click',openPlaceDialog); $('#locate-button').addEventListener('click',useLocation); $('#dialog-locate').addEventListener('click',useLocation);
    $('#map-locate').addEventListener('click',()=>state.map.flyTo([state.place.lat,state.place.lon],Math.max(11,state.map.getZoom()),{duration:.55}));
    $('#map-zoom').addEventListener('click',()=>state.map.flyTo([46.2,-84.2],5,{duration:.75}));
    $('#place-search').addEventListener('input',e=>{clearTimeout(state.searchTimer);state.searchTimer=setTimeout(()=>searchPlaces(e.target.value),240);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleEvidence(false);});
    // Android back: close the innermost open surface before leaving the app.
    window.SkyMapBack=()=>{
      const dialog=[...document.querySelectorAll('dialog[open]')].pop(); if(dialog){dialog.close();return true;}
      if($('#evidence-drawer').classList.contains('open')){toggleEvidence(false);return true;}
      if(state.mode!=='rain'){setMode('rain');return true;}
      return false;
    }; document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
    window.addEventListener('resize',requestPointReadoutPosition);
    window.addEventListener('online',()=>{if(!state.models.size)void refreshAll({forceLive:true});});
    window.addEventListener('skymap:evidence-ready',event=>{
      if(event.detail?.placeKey!==placeKey())return;
      state.evidenceReady.add(event.detail.source); scheduleForecastRender(120);
    });
  }

  // The small public surface used by the visit, conditions and native modules.
  // Forecast state stays owned here; modules read it and never mutate model rows.
  window.SkyMap={
    get place(){return {...state.place};},
    get timezone(){return state.timezone;},
    get events(){return state.events.slice();},
    get frames(){return state.frames.slice();},
    get mode(){return state.mode;},
    isNative:IS_NATIVE, models:MODELS.map(model=>({...model})),
    blendAt, phaseAt, layerTimes, featureValue, geometFetch, geometEndpoints, nearestTime,
    fmt, fmtTime, fmtDay, fmtDate, dateKey, esc, finite, clamp, showToast, setMode, openPlaceDialog,
    showTime(target){if(state.mode!=='rain'&&!MODES[state.mode].timeline)leaveStaticMode();stop();showFrame(nearestFrameIndex(target),true);document.querySelector('.map-stage')?.scrollIntoView({behavior:'smooth',block:'start'});}
  };

  async function init() {
    renderQuickPlaces(); bind(); initMap(); syncModeControls(); renderLegend(); text('#place-name',state.place.name);
    emit('ready',{place:{...state.place}});
    if('serviceWorker' in navigator&&!IS_NATIVE&&location.protocol==='https:')navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
    await refreshAll();
    if(!localStorage.getItem('skymap.lab.locationAsked')&&navigator.geolocation){try{localStorage.setItem('skymap.lab.locationAsked','1');useLocation({quiet:true});}catch(_){} }
    setInterval(()=>{if(!document.hidden)refreshAll({forceLive:true});},30*60*1000);
  }

  // The panel over the map changes height with its text, so keep the key and buttons clear of it.
  function watchDock() {
    const stage=$('.map-stage'),rail=$('#forecast-rail'); if(!stage||!rail||!window.ResizeObserver)return;
    const place=()=>stage.style.setProperty('--dock-clear',`${Math.round(stage.getBoundingClientRect().bottom-rail.getBoundingClientRect().top)+10}px`);
    const observer=new ResizeObserver(place); observer.observe(rail); observer.observe(stage); place();
  }
  watchDock();

  if(window.L)init(); else {text('#point-readout-title','Map library could not load');text('#point-readout-copy','Reload the page or use the current SkyMap app.');text('#answer-title','Map unavailable');}
})();
