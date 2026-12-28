// Shared rules for reading ECCC climate-hourly observations.
//
// The climate-hourly `datetime` filter works on LOCAL_DATE (local standard time),
// even when the request carries a "Z". Asking for 12:00Z therefore returns 12:00
// local, which is 17:00 UTC in most of Ontario. Every scorer must ask for a wider
// range and keep only rows whose UTC_DATE falls inside the window it wants.
const HOUR=3600000;
const MAX_UTC_OFFSET_HOURS=8;
export const TRUTH_CLOCK='utc-date-v1';

export function utcMs(value){
  if(value===null||value===undefined||value==='')return null;
  if(typeof value==='number')return Number.isFinite(value)?(value>1e12?value:value*1000):null;
  const s=String(value).trim().replace(' ','T');
  const ms=new Date(/(Z|[+-]\d\d:?\d\d)$/.test(s)?s:`${s}Z`).getTime();
  return Number.isFinite(ms)?ms:null;
}
// Starts early enough to cover local time and still ends at the UTC end, so it
// stays correct if ECCC ever switches the filter to real UTC.
export function stationRange(startMs,endMs){
  return `${new Date(startMs-MAX_UTC_OFFSET_HOURS*HOUR).toISOString()}/${new Date(endMs).toISOString()}`;
}
export function inUtcWindow(properties,startMs,endMs){
  const t=utcMs(properties?.UTC_DATE);
  return t!=null&&t>=startMs&&t<=endMs;
}
// Scores recorded before this clock compared forecasts with the wrong hour. Keep
// them for the record, never mix them with correct ones, and keep sealed forecasts.
export function alignTruthClock(state,emptyMetrics,now=Date.now()){
  if(!state||state.truthClock?.id===TRUTH_CLOCK)return state;
  const scored=JSON.stringify(state.metrics||{})!==JSON.stringify(emptyMetrics);
  if(scored)state.retiredEvidence={
    retiredAt:new Date(now).toISOString(),runs:state.runs||0,
    reason:'Observations were read about five hours after the forecast hour (local time taken as UTC).',
    metrics:state.metrics
  };
  state.metrics=structuredClone(emptyMetrics);
  state.truthClock={id:TRUTH_CLOCK,since:new Date(now).toISOString()};
  return state;
}
