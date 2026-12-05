import assert from 'node:assert/strict';
import {stats} from './core.mjs';

export const schemaVersion=2;
export const allGroups=['B1','B2','B3','B4','B5','B6','B7'];
export const allEnvironments=['react18','react19','rsc19'];
export const recordKey=r=>JSON.stringify([r.environment,r.id,r.fixture,r.variant??r.mode??'',r.unit??'',r.target??'']);
const sameSet=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
export function isFullBaseline(r){
 return r.schemaVersion===schemaVersion&&r.status==='complete'&&r.baseline===true&&!r.diagnostics&&!r.case&&r.profile==='full'&&sameSet(r.groups,allGroups)&&sameSet(Object.keys(r.environments),allEnvironments);
}
export function memoryMetrics(r){
 const browser=r.baselineHeapBytes!==undefined;
 const baseline=r.baselineHeapBytes??r.baseline.heapUsed;
 const retained=r.rounds.map(x=>browser?x.afterGc:x.afterGc.heapUsed);
 const observed=r.rounds.map(x=>browser?x.beforeGc:x.peakObservedHeapBytes);
 const peak=Math.max(baseline,...retained,...observed);
 assert([baseline,peak,...retained].every(x=>Number.isFinite(x)&&x>=0),'Invalid heap measurement');
 assert.equal(retained.at(-1)-baseline,r.retainedHeapDelta,'Invalid retained heap delta');
 return {heapKind:browser?'chromium-js-heap':'node-heapUsed',peakKind:browser?'round-endpoint maximum':'sampled maximum',baselineHeapBytes:baseline,peakObservedHeapBytes:peak,retainedHeapBytes:retained.at(-1),retainedHeapDelta:r.retainedHeapDelta,roundRetainedDeltas:retained.map(x=>x-baseline)};
}
export function summarize(records){
 const grouped=new Map();
 for(const r of records){const key=recordKey(r);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(r);}
 const summary=[];
 for(const rows of grouped.values()){
  const r=rows[0];
  assert.equal(new Set(rows.map(x=>x.run)).size,rows.length,`Duplicate run: ${recordKey(r)}`);
  if(r.samples){
   assert(rows.every(x=>x.samples.length===r.samples.length&&x.batch===r.batch&&x.browserVersion===r.browserVersion),'Inconsistent timing runs');
   summary.push({environment:r.environment,id:r.id,fixture:r.fixture,variant:r.variant??'',unit:r.unit,batch:r.batch,runs:rows.length,samplesPerRun:r.samples.length,runMediansMs:rows.map(x=>x.medianMs),...stats(rows.flatMap(x=>x.samples)),browserVersion:r.browserVersion});
  }else if(r.minifiedBytes!==undefined){assert.equal(rows.length,1);summary.push({...r,runs:1});}
  else if(r.retainedHeapDelta!==undefined){
   const metrics=rows.map(memoryMetrics);assert(rows.every(x=>x.operationsPerRound===r.operationsPerRound&&x.warmupOperations===r.warmupOperations&&x.browserVersion===r.browserVersion),'Inconsistent memory runs');
   summary.push({environment:r.environment,id:r.id,fixture:r.fixture,runs:rows.length,operationsPerRound:r.operationsPerRound,warmupOperations:r.warmupOperations,heapKind:metrics[0].heapKind,peakKind:metrics[0].peakKind,baselineHeapBytes:metrics.map(x=>x.baselineHeapBytes),peakObservedHeapBytes:metrics.map(x=>x.peakObservedHeapBytes),retainedHeapBytes:metrics.map(x=>x.retainedHeapBytes),retainedHeapDeltas:metrics.map(x=>x.retainedHeapDelta),roundRetainedDeltas:metrics.map(x=>x.roundRetainedDeltas),browserVersion:r.browserVersion});
  }else assert(r.observations!==undefined,`Unknown record ${r.id}`);
 }
 return summary;
}
export function comparisonWarnings(a,b){
 assert.equal(a.schemaVersion,schemaVersion,'Unsupported baseline schema');assert.equal(b.schemaVersion,schemaVersion,'Unsupported candidate schema');
 assert(a.status==='complete'&&b.status==='complete','Incomplete run');assert(!a.diagnostics&&!b.diagnostics,'Use timing results, not diagnostics');
 assert(sameSet(a.groups,b.groups)&&a.case===b.case,'Selected benchmark groups/case differ');
 assert(sameSet(Object.keys(a.environments),Object.keys(b.environments)),'Selected environments differ');
 const ka=a.summary.map(recordKey),kb=b.summary.map(recordKey);assert(ka.length&&new Set(ka).size===ka.length&&new Set(kb).size===kb.length,'Empty or duplicate summary keys');
 const missing=ka.filter(k=>!kb.includes(k)),extra=kb.filter(k=>!ka.includes(k));
 assert(!missing.length&&!extra.length,`Benchmark cases differ: missing ${missing.length}, extra ${extra.length}\n${[...missing,...extra].slice(0,10).join('\n')}`);
 // Never silently compare different fixture/harness/protocol, even in exploratory mode.
 for(const key of ['profile','fixtureHash','harnessHash'])assert.equal(a[key],b[key],`${key} differs`);
 assert.deepEqual(a.profileSettings,b.profileSettings,'Profile settings differ');
 const warnings=[];
 if(JSON.stringify(a.machine)!==JSON.stringify(b.machine))warnings.push('Machine/Node/npm environment differs');
 for(const [env,x] of Object.entries(a.environments)){const y=b.environments[env];for(const key of ['react','node','vite','playwright','rscPlugin','dependencyGraphHash'])if(x[key]!==y[key])warnings.push(`${env}: ${key} differs`);}
 const indexed=new Map(b.summary.map(r=>[recordKey(r),r]));
 for(const x of a.summary){const y=indexed.get(recordKey(x));for(const k of ['batch','runs','samplesPerRun','operationsPerRound','warmupOperations','heapKind','peakKind'])assert.equal(x[k],y[k],`${x.environment} ${x.id}: ${k} differs`);if(x.browserVersion!==y.browserVersion)warnings.push(`${x.environment} ${x.id}: browser version differs`);}
 return [...new Set(warnings)];
}
