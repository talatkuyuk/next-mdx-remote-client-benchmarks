import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';
import { performance } from 'node:perf_hooks';
export const root = fileURLToPath(new URL('../', import.meta.url));
export const hash = (data) => createHash('sha256').update(data).digest('hex');
export const readJSON = (file) => JSON.parse(readFileSync(file, 'utf8'));
const fixtureCache = new Map();
export function fixture(name){if(!fixtureCache.has(name))fixtureCache.set(name,readFileSync(join(root,'fixtures',name+'.mdx'),'utf8'));return fixtureCache.get(name);}
export const fixtureManifest = readJSON(join(root,'fixtures-manifest.json'));
for(const name of Object.keys(fixtureManifest))if(name.endsWith('.mdx'))fixture(name.slice(0,-4));
export const baseUrl = new URL('../fixtures/fixture-import.mjs',import.meta.url).href;
export function checkFixtures(){
  assert.deepEqual(readdirSync(join(root,'fixtures')).sort(),Object.keys(fixtureManifest).sort());
  for(const [name,info] of Object.entries(fixtureManifest)){
    const bytes=readFileSync(join(root,'fixtures',name));
    assert.equal(bytes.length,info.bytes,name); assert.equal(hash(bytes),info.sha256,name);
  }
}
export function treeHash(dir){
  const parts=[];
  function walk(d){for(const name of readdirSync(d).sort()){const f=join(d,name);if(statSync(f).isDirectory())walk(f);else parts.push([relative(dir,f),hash(readFileSync(f))]);}}
  walk(dir);return hash(JSON.stringify(parts));
}
export const profiles={smoke:{samples:3,warmup:1,runs:1,memoryOps:10},standard:{samples:20,warmup:3,runs:2,memoryOps:100},full:{samples:100,warmup:10,runs:5,memoryOps:500}};
export function stats(samples){
  assert(samples.length && samples.every(x=>Number.isFinite(x)&&x>=0));
  const sorted=[...samples].sort((a,b)=>a-b);const n=sorted.length;
  const medianMs=n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2;
  return {medianMs,p95Ms:sorted[Math.ceil(n*.95)-1],operationsPerSecond:medianMs>0?1000/medianMs:null,minMs:sorted[0],maxMs:sorted[n-1]};
}
// Fixed batching is deliberate: identical across baseline and candidates, never recalibrated on a candidate.
export async function measure({id,fixture: name,fn,setup=()=>undefined,verify=()=>{},batch=1,async=false,profile,unit='operation'}){
  const samples=[];
  for(let i=-profile.warmup;i<profile.samples;i++){
    const input=setup();
    const outputs=new Array(batch);
    const t=performance.now();
    if(async){for(let j=0;j<batch;j++)outputs[j]=await fn(input);}
    else {for(let j=0;j<batch;j++)outputs[j]=fn(input);}
    const elapsed=performance.now()-t;
    for(const output of outputs)verify(output);if(i>=0)samples.push(elapsed/batch);
  }
  return {id,fixture:name,unit,batch,samples,...stats(samples)};
}
export function checked(result){assert(!result.error,result.error?.message);return result;}
