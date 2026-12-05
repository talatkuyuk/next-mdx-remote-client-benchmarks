import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,checkFixtures,stats,measure,profiles,readJSON} from '../shared/core.mjs';
import {schemaVersion,isFullBaseline,comparisonWarnings,summarize,memoryMetrics,allGroups,allEnvironments} from '../shared/report.mjs';
checkFixtures();assert.equal(stats([1,2,3,4]).medianMs,2.5);assert.equal(stats([1,2,3,4]).p95Ms,4);assert.equal(stats([2]).operationsPerSecond,500);
let calls=0,verified=0,setup=0;const r=await measure({id:'self',fixture:'self',profile:profiles.smoke,batch:2,setup:()=>++setup,fn:i=>{calls++;return i;},verify:r=>{verified++;assert(r>0);}});assert.equal(calls,8);assert.equal(setup,4);assert.equal(verified,8);assert.equal(r.samples.length,3);assert.equal(r.batch,2);
for(const name of ['node-worker.mjs','browser-worker.mjs','main.jsx','generate.mjs','vite.config.mjs','bundle-worker.mjs','index.html'])assert.equal(readFileSync(join(root,'react18',name),'utf8'),readFileSync(join(root,'react19',name),'utf8'),name);
for(const env of ['react18','react19','rsc19']){const pkg=readJSON(join(root,env,'package.json'));assert(pkg.private);assert.equal(pkg.dependencies.react,pkg.dependencies['react-dom']);assert(!pkg.workspaces);}
let files=0;function walk(dir){for(const n of readdirSync(dir)){if(['node_modules','dist','.generated','results'].includes(n))continue;const f=join(dir,n);if(statSync(f).isDirectory())walk(f);else if(n.endsWith('.mjs')){const s=spawnSync(process.execPath,['--check',f],{encoding:'utf8'});assert.equal(s.status,0,s.stderr);files++;}}}walk(root);console.log(`PASS: canonical fixtures, statistics, timer/verification counts, environment isolation, source parity and ${files} JavaScript syntax checks.`);

// Synthetic input for pure report helper tests only; never written to results.
const mem={environment:'react18',id:'B7.01',fixture:'test',run:1,operationsPerRound:10,warmupOperations:1,baseline:{heapUsed:100},rounds:[{peakObservedHeapBytes:160,afterGc:{heapUsed:110}},{peakObservedHeapBytes:180,afterGc:{heapUsed:90}}],retainedHeapDelta:-10};
assert.deepEqual(memoryMetrics(mem),{heapKind:'node-heapUsed',peakKind:'sampled maximum',baselineHeapBytes:100,peakObservedHeapBytes:180,retainedHeapBytes:90,retainedHeapDelta:-10,roundRetainedDeltas:[10,-10]});
const browserMem={...mem,baselineHeapBytes:100,rounds:[{beforeGc:170,afterGc:110},{beforeGc:150,afterGc:90}]};assert.equal(memoryMetrics(browserMem).peakKind,'round-endpoint maximum');assert.equal(memoryMetrics(browserMem).peakObservedHeapBytes,170);
assert.deepEqual(summarize([mem,{...mem,run:2}])[0].retainedHeapDeltas,[-10,-10]);assert.throws(()=>summarize([mem,mem]),/Duplicate run/);
const sampleSummary=summarize([{...r,environment:'react18',run:1}]);
const report={schemaVersion,status:'complete',baseline:true,diagnostics:false,case:null,profile:'full',profileSettings:profiles.full,groups:allGroups,environments:Object.fromEntries(allEnvironments.map(x=>[x,{react:x}])),machine:{node:'test'},fixtureHash:'test',harnessHash:'test',summary:sampleSummary};
assert(isFullBaseline(report));assert(!isFullBaseline({...report,baseline:false}));assert(!isFullBaseline({...report,profile:'smoke'}));assert(!isFullBaseline({...report,schemaVersion:1}));
assert.deepEqual(comparisonWarnings(report,structuredClone(report)),[]);
assert.throws(()=>comparisonWarnings(report,{...report,summary:[]}),/Benchmark cases differ/);
assert.throws(()=>comparisonWarnings(report,{...report,harnessHash:'changed'}),/harnessHash differs/);
assert.throws(()=>comparisonWarnings(report,{...report,profile:'smoke'}),/profile differs/);
assert.throws(()=>comparisonWarnings(report,{...report,groups:['B1']}),/groups/);
assert.deepEqual(comparisonWarnings(report,{...report,machine:{node:'changed'}}),['Machine/Node/npm environment differs']);
console.log('PASS: schema-v2 summary, signed heap deltas, duplicate detection, baseline selection and strict comparison guards.');
