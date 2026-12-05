// Copied into each independent environment by the ZIP generator (no shared React resolution).
import assert from 'node:assert/strict';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import * as jsxDevRuntime from 'react/jsx-dev-runtime';
import { renderToString, renderToPipeableStream } from 'react-dom/server';
import { Writable } from 'node:stream';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { dirname,join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { serialize } from 'next-mdx-remote-client/serialize';
import { hydrate } from 'next-mdx-remote-client/csr';
import { evaluate,MDXRemote } from 'next-mdx-remote-client/rsc';
import { getFrontmatter } from 'next-mdx-remote-client/utils';
import remarkGfm from 'remark-gfm';
import rehypeSlug from 'rehype-slug';
import { fixture,baseUrl,profiles,measure,checked } from '../shared/core.mjs';
const [group,profileName,output,only]=process.argv.slice(2); const profile=profiles[profileName];
const dist=dirname(dirname(fileURLToPath(import.meta.resolve('next-mdx-remote-client/serialize'))));
const internal=async name=>import(pathToFileURL(join(dist,'lib',name+'.js')).href);
const {prepare}=await internal('prepare'); const {compile}=await internal('compile'); const {runSync,runAsync}=await internal('run');const {passVfileDataIntoScope}=await internal('util');
const records=[]; const add=async(id,name,fn,{batch=1,async=false,setup=()=>undefined,verify=()=>{},unit='operation'}={})=>{if(only&&id!==only)return;records.push(await measure({id,fixture:name,fn,batch,async,setup,verify,unit,profile}));console.log(id,name,records.at(-1).medianMs.toFixed(4),'ms');};
const ser=(source,options={})=>serialize({source,options});
const ev=(source,options={},components={})=>evaluate({source,options,components});
const verifySerialized=r=>{checked(r);assert.equal(typeof r.compiledSource,'string');};
const verifyRun=r=>assert.equal(typeof r.Content,'function');
const verifyContent=r=>{checked(r);assert(React.isValidElement(r.content));};
const verifyHtml=html=>assert(html.includes('NMRC benchmark'));
const Panel=({children})=>React.createElement('section',null,children);
const sizes=profileName==='smoke'?['xs','m']:['xs','s','m','l','xl'];
function dataPlugin(){return (_tree,file)=>{file.data.benchmarkValue=42;};}
function recmaPlugin(){return tree=>{tree.body=tree.body.slice();};}
const plugins={remarkPlugins:[remarkGfm,dataPlugin],rehypePlugins:[rehypeSlug],recmaPlugins:[recmaPlugin]};
function constructionOptions(options){return {runMdxOptions:{useMDXComponents:options.mdxOptions?.useMDXComponents,baseUrl:options.mdxOptions?.baseUrl,jsx:jsxRuntime.jsx,jsxs:jsxRuntime.jsxs,jsxDEV:jsxDevRuntime.jsxDEV,Fragment:jsxRuntime.Fragment,React},frontmatter:options.frontmatter,...options.scope};}
function streamHtml(element){return new Promise((resolve,reject)=>{let html='';const sink=new Writable({write(chunk,_enc,cb){html+=chunk.toString();cb();}});sink.on('finish',()=>resolve(html));sink.on('error',reject);const stream=renderToPipeableStream(element,{onAllReady(){stream.pipe(sink);},onError(error){reject(error);}});});}
if(group==='B1'){
 for(const size of sizes){const name='markdown-'+size,source=fixture(name);
  await add('B1.01',name,()=>prepare(source),{batch:100,verify:r=>assert.equal(String(r.vfile),source)});
  await add('B1.03',name,vfile=>compile(vfile),{async:true,setup:()=>prepare(source).vfile,verify:r=>assert(String(r.compiledSource).includes('MDXContent'))});
  await add('B1.04',name,()=>ser(source),{async:true,verify:verifySerialized});
 }
 const front=fixture('frontmatter');
 await add('B1.02','frontmatter',()=>prepare(front,true),{batch:20,verify:r=>assert.equal(r.frontmatter.title,'NMRC benchmark')});
 await add('B1.05','frontmatter',()=>ser(front,{parseFrontmatter:true}),{async:true,verify:r=>{verifySerialized(r);assert.equal(r.frontmatter.title,'NMRC benchmark');}});
 await add('B1.06','plugins',()=>ser(fixture('plugins'),{mdxOptions:plugins}),{async:true,verify:verifySerialized});
 for(const name of ['markdown-m','esm']){const source=fixture(name);for(const [id,opts] of [['B1.07',{disableImports:true}],['B1.08',{disableExports:true}],['B1.11',{disableImports:true,disableExports:true}],['B1.12',{}]])await add(id,name,()=>ser(source,{...opts,mdxOptions:{baseUrl}}),{async:true,verify:verifySerialized});}
 await add('B1.09','plugins',()=>ser(fixture('plugins'),{mdxOptions:plugins,vfileDataIntoScope:true,scope:{}}),{async:true,verify:r=>{verifySerialized(r);assert.equal(r.scope.benchmarkValue,42);}});
 await add('B1.10','frontmatter',()=>getFrontmatter(front),{batch:20,verify:r=>assert.equal(r.frontmatter.title,'NMRC benchmark')});
 const esmObservations=[];for(const disableImports of [false,true])for(const disableExports of [false,true]){const r=checked(await ser(fixture('esm'),{disableImports,disableExports,mdxOptions:{baseUrl}}));esmObservations.push({disableImports,disableExports,containsDynamicImport:/\bimport\s*\(/.test(r.compiledSource),containsAnswerDeclaration:/\bconst answer\b/.test(r.compiledSource)});}records.push({id:'D-A6',fixture:'esm',observations:esmObservations});
 const invalid=await ser(fixture('invalid'));assert(invalid.error,'Expected compile error');
 const source=fixture('markdown-s');await add('B1.13','markdown-s',()=>Promise.all(Array.from({length:4},()=>ser(source))),{async:true,unit:'batch of 4',verify:r=>r.forEach(verifySerialized)});
 // Diagnostic initialization and reference semantics, outside timed operations.
 let initializations=0,transforms=0;function probe(){initializations++;return ()=>{transforms++;};}
 await ser(source,{mdxOptions:{remarkPlugins:[probe]}});await ser(source,{mdxOptions:{remarkPlugins:[probe]}});const data={nested:{value:42}},scope={};passVfileDataIntoScope(data,true,scope);assert.equal(scope.nested,data.nested);
 records.push({id:'D-A5-A8',fixture:'markdown-s',observations:{initializations,transforms,referenceCopy:scope.nested===data.nested}});
}else if(group==='B2'){
 for(const size of sizes){const name='markdown-'+size;const {compiledSource}=await compile(prepare(fixture(name)).vfile);const source=String(compiledSource),opts={frontmatter:{},scope:{}};const batch=size==='xl'?1:size==='l'?3:20;
  await add('B2.01',name,()=>runSync(source,opts),{batch,verify:verifyRun});await add('B2.02',name,()=>runAsync(source,opts),{batch,async:true,verify:verifyRun});
  const construction=constructionOptions(opts),keys=Object.keys(construction),values=Object.values(construction);const fn=Reflect.construct(Function,keys.concat(source));
  await add('B2.04',name,()=>Reflect.construct(Function,keys.concat(source)),{batch,verify:r=>assert.equal(typeof r,'function')});
  await add('B2.05',name,()=>fn(...values),{batch:1000,verify:r=>assert.equal(typeof r.default,'function')});
 }
 const source=String((await compile(prepare(fixture('esm')).vfile)).compiledSource);await add('B2.03','esm',()=>runAsync(source,{frontmatter:{},scope:{},mdxOptions:{baseUrl}}),{async:true,verify:r=>{verifyRun(r);assert.equal(r.mod.answer,42);}});
 const raw=String((await compile(prepare(fixture('markdown-s')).vfile)).compiledSource);let i=0;
 const unique=Array.from({length:(profile.warmup+profile.samples)*20+1},(_,j)=>`${raw}\n// unique ${j}`);
 await add('B2.06','markdown-s',()=>runSync(raw,{frontmatter:{},scope:{value:1}}),{batch:20,verify:verifyRun});
 await add('B2.07','markdown-s',()=>runSync(unique[i++],{frontmatter:{},scope:{value:1}}),{batch:20,verify:verifyRun});
 await add('B2.08','markdown-s',()=>runSync(raw,{frontmatter:{},scope:{value:i++}}),{batch:20,verify:verifyRun});
 await add('B2.09','markdown-s',()=>runSync(raw,{frontmatter:{},scope:{['key'+(i++%8)]:1}}),{batch:20,verify:verifyRun});
 await add('B2.10','markdown-s',()=>Promise.all(Array.from({length:4},(_,j)=>runAsync(raw,{frontmatter:{},scope:{value:j}}))),{async:true,unit:'batch of 4',verify:r=>r.forEach(verifyRun)});
}else if(group==='B3'){
 for(const size of sizes){const name='markdown-'+size,source=fixture(name);await add('B3.01',name,()=>ev(source),{async:true,verify:verifyContent});await add('B3.02',name,()=>ev(source,{disableImports:true}),{async:true,verify:verifyContent});}
 await add('B3.03','esm',()=>ev(fixture('esm'),{mdxOptions:{baseUrl}}),{async:true,verify:r=>{verifyContent(r);assert.equal(r.mod.answer,42);}});
 await add('B3.04','jsx-m',()=>ev(fixture('jsx-m'),{scope:{value:42}},{Panel}),{async:true,verify:verifyContent});
 const source=fixture('markdown-s');await add('B3.05','markdown-s',()=>MDXRemote({source}),{async:true,verify:r=>assert(React.isValidElement(r))});const {content}=checked(await ev(source));await add('B3.06','markdown-s',()=>renderToString(content),{verify:verifyHtml});
 if(React.version.startsWith('19.'))await add('B3.07','markdown-s',()=>streamHtml(React.createElement(MDXRemote,{source})),{async:true,verify:verifyHtml});
 await add('B3.08','markdown-s',()=>Promise.all(Array.from({length:4},(_,j)=>ev(source,{scope:{value:j}}))),{async:true,unit:'batch of 4',verify:r=>r.forEach(verifyContent)});
}else if(group==='B4'){
 for(const name of ['markdown-xs','markdown-m','jsx-m']){const props=checked(await ser(fixture(name),{scope:{value:42}}));await add('B4.01',name,()=>hydrate({...props,components:{Panel}}),{batch:20,verify:verifyContent});}
}else if(group==='B7'){
 assert(typeof global.gc==='function','Start memory worker with --expose-gc');
 const count=profile.memoryOps,source=fixture('markdown-s');const raw=String((await compile(prepare(source).vfile)).compiledSource);const unique=Array.from({length:3*count+profile.warmup},(_,i)=>`${raw}\n// unique ${i}`);const opts={frontmatter:{},scope:{value:1}};let index=0;
 const operations={'B7.01':()=>ser(source),'B7.02':()=>runSync(raw,opts),'B7.03':()=>runSync(unique[index++],opts),'B7.04':()=>runSync(raw,{...opts,scope:{value:index++}}),'B7.06':()=>Array.from({length:4},(_,j)=>runSync(raw,{...opts,scope:{value:j}})),'B7.07':()=>Promise.all(Array.from({length:4},(_,j)=>ev('export const answer = value\n\n# NMRC benchmark',{scope:{value:j}})))};
 const fn=operations[only];assert(fn,'Memory case required');
 const gc=()=>{global.gc();global.gc();};const usage=()=>{const {heapUsed,rss,external}=process.memoryUsage();return {heapUsed,rss,external};};
 const verify=value=>{if(only==='B7.01')verifySerialized(value);else if(only==='B7.07')value.forEach((r,j)=>{verifyContent(r);assert.equal(r.mod.answer,j);});else if(Array.isArray(value))value.forEach(verifyRun);else verifyRun(value);};
 for(let j=0;j<profile.warmup;j++)verify(await fn());gc();const baseline=usage(),rounds=[];
 for(let round=0;round<3;round++){let peak=usage().heapUsed;const t=performance.now();for(let j=0;j<count;j++){verify(await fn());if(j%10===0)peak=Math.max(peak,usage().heapUsed);}const elapsedMs=performance.now()-t;const beforeGc=usage();peak=Math.max(peak,beforeGc.heapUsed);gc();rounds.push({elapsedMs,peakObservedHeapBytes:peak,beforeGc,afterGc:usage()});}
 records.push({id:only,fixture:only==='B7.07'?'request-isolation-inline':'markdown-s',operationsPerRound:count,warmupOperations:profile.warmup,baseline,rounds,retainedHeapDelta:rounds.at(-1).afterGc.heapUsed-baseline.heapUsed});
}else throw new Error('Unknown group: '+group);
writeFileSync(output,JSON.stringify(records,null,2));
