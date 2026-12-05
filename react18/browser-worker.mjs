import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { profiles,stats } from '../shared/core.mjs';
import { startServer } from '../shared/server.mjs';
const [group,profileName,output,only]=process.argv.slice(2);const profile=profiles[profileName];const records=[];
const browser=await chromium.launch({headless:true});const dev=group==='diagnostics-dev';const server=await startServer(process.cwd(),{dev});
let page,context,errors=[];
const largeFixtures=profileName==='smoke'?['markdown-m']:['markdown-m','markdown-l','markdown-xl'];
async function open(mode='controlled'){
 if(context)await context.close();context=await browser.newContext();errors=[];page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 if(mode==='controlled')await page.addInitScript(()=>{let id=0;const pending=new Map();window.requestIdleCallback=callback=>{pending.set(++id,callback);return id;};window.cancelIdleCallback=key=>pending.delete(key);window.__idle={size:()=>pending.size,drain:()=>{const callbacks=[...pending.values()];pending.clear();for(const cb of callbacks)cb({didTimeout:false,timeRemaining:()=>50});}};});
 if(mode==='native')await page.addInitScript(()=>{const original=window.requestIdleCallback?.bind(window);window.__idleTimings=[];if(original)window.requestIdleCallback=(cb,opts)=>{const start=performance.now();return original(deadline=>{window.__idleTimings.push(performance.now()-start);cb(deadline);},opts);};});
 if(mode==='fallback')await page.addInitScript(()=>{window.requestIdleCallback=undefined;window.cancelIdleCallback=undefined;});
 await page.goto(server.url);await page.waitForFunction(()=>Boolean(window.__bench));
}
function checkErrors(){assert.equal(errors.length,0,errors.join('\n'));}
async function diag(id,config,actions,{mode='controlled',allowError=false}={}){if(only&&only!==id)return;await open(mode);const observations=await page.evaluate(({config,actions})=>window.__bench.diagnostic(config,actions),{config,actions});if(!allowError)checkErrors();else assert(errors.every(e=>e.includes('expected render error')||e.includes('expected execution error')),errors.join('\n'));if(!config.fixture?.includes('error')&&!actions.includes('unmount')){const last=observations.at(-1);assert.equal(last.heading,'NMRC benchmark',id);if(actions.includes('click'))assert(Number(last.state)>=1,id+' interaction: '+JSON.stringify(observations));
 if(id==='D-lazy-ssr'){
  const initial=observations.find(x=>x.checkpoint==='initial');const idle=observations.find(x=>x.checkpoint==='idle');
  assert.equal(initial.heading,'NMRC benchmark',id+' initial SSR markup');
  assert.equal(initial.state,'0',id+' initial SSR counter');
  assert.equal(initial.mount,0,id+' child not mounted before idle');
  assert.equal(initial.pendingIdle,1,id+' idle callback registered');
  assert.equal(idle.mount,1,id+' child mounted after idle');
  assert.equal(idle.pendingIdle,0,id+' idle callback drained');
  assert.equal(last.state,'1',id+' exact single-click interaction');
 }}
 if(id==='D-lazy-unmount'){const initial=observations[0],last=observations.at(-1);assert.equal(initial.pendingIdle,1,id+' callback registered');assert.equal(last.pendingIdle,0,id+' callback cancelled');assert.equal(last.mount,0,id+' no child mount');}
 if(id==='B5.02'){assert.deepEqual(observations[0].modKeys,[],id+' empty pre-idle exports');assert(observations.at(-1).modKeys.includes('execution'),id+' post-idle exports');}
 if(id==='D-error-execution'){assert(observations.some(x=>x.error?.includes('expected execution error')),id);assert.equal(observations.at(-1).heading,'NMRC benchmark');}
 if(id==='D-error-render')assert(observations.some(x=>x.error?.includes('expected render error')),id);
 records.push({id,fixture:config.fixture??'lifecycle',mode:config.mode??'normal',observations,browserVersion:browser.version(),browserMode:dev?'development':'production'});console.log(id,config.mode??'normal',JSON.stringify(observations.at(-1)));}
async function timed(id,c,{mode='controlled',metric='ms',unit='operation'}={}){if(only&&id!==only)return;await open(mode);const samples=[];let last;for(let i=-profile.warmup;i<profile.samples;i++){if(mode==='native')await page.evaluate(()=>{window.__idleTimings.length=0;});last=await page.evaluate(c=>window.__bench.sample(c),c);const value=metric==='idleLatency'?await page.evaluate(()=>window.__idleTimings[0]):last.ms;assert(Number.isFinite(value)&&value>=0,`Invalid ${metric} in ${id}`);checkErrors();if(i>=0)samples.push(value);}records.push({id,fixture:c.fixture??'lifecycle',variant:c.mode??'normal',unit,batch:1,samples,...stats(samples),lastObservation:last,browserVersion:browser.version()});console.log(id,c.fixture??'lifecycle',stats(samples).medianMs.toFixed(3),'ms');}
try{
 if(group==='diagnostics'||group==='diagnostics-dev'){
  for(const kind of ['normal','lazy','direct','direct-lazy']){const lazy=kind.includes('lazy');const ready=lazy?['idle']:[];
   await diag('D1-D3',{mode:kind},[...ready,'click','parent','click']);
   if(kind==='normal'||kind==='lazy'){
    await diag('D-S01',{mode:kind,fixture:'markdown-xs',omitScope:true},[...ready,'parent']);
    await diag('D-S02',{mode:kind},[...ready,'parent']);
    await diag('D-S03',{mode:kind,inlineScope:true},[...ready,'parent','scope-equivalent']);
    for(const [id,action] of [['D-S04','scope-value'],['D-S05','scope-object'],['D-S06','scope-function'],['D-S07','scope-key-add'],['D-S08','scope-mutate'],['D-F02','parent'],['D-F03','front-equivalent'],['D-F04','front-value'],['D-F05','front-nested'],['D-components','components'],['D-source','source']])await diag(id,{mode:kind},[...ready,action,...(id==='D-S07'?['scope-key-remove']:[])]);
    await diag('D-F01',{mode:kind,omitFrontmatter:true},[...ready,'parent']);
    await diag('D-context',{mode:kind,context:true},[...ready,'context']);
    await diag('D-error-execution',{mode:kind,fixture:'execution-error',onError:true},[...ready,'source-valid']);
    await diag('D-error-render',{mode:kind,fixture:'render-error',boundary:true},ready,{allowError:true});
    if(dev)await diag('D-strict',{mode:kind,strict:true},[...ready,'click','parent']);
   }
  }
  for(const kind of ['lazy','direct-lazy']){
   await diag('D-lazy-ssr',{mode:kind,ssr:true},['idle','click']);
   await diag('D-lazy-unmount',{mode:kind},['unmount','idle']);
   await diag('D-lazy-source-before',{mode:kind},['source','idle']);
   await diag('D-lazy-scope-before',{mode:kind},['scope-value','idle']);
   await diag('D-lazy-multiple',{mode:kind,instances:3},['idle']);
  }
  await diag('D-lazy-native',{mode:'lazy'},['wait-native','click'],{mode:'native'});
  await diag('D-lazy-fallback',{mode:'lazy'},['wait-native','click'],{mode:'fallback'});
 }else if(group==='B4'){
  for(const fixture of ['lifecycle','jsx-m','markdown-m'])await timed('B4.02',{fixture,action:'initial'});
  for(const [id,n] of [['B4.03',10],['B4.04',100],['B4.05',1000]])await timed(id,{action:'parent',n},{unit:`${n} committed parent updates`});
  for(const fixture of largeFixtures.filter(x=>x!=='markdown-xl'))for(const [id,n] of [['B4.03',10],['B4.04',100]])await timed(id,{fixture,action:'parent',n},{unit:`${n} committed parent updates`});
  await timed('B4.06',{action:'click'});for(const [id,action] of [['B4.07','scope-value'],['B4.08','front-value'],['B4.09','components'],['B4.10','source']])await timed(id,{action});
  await timed('B4.11',{action:'initial',instances:5},{unit:'5 instances'});await timed('B4.12',{action:'context',context:true});
 }else if(group==='B5'){
  await timed('B5.01',{action:'initial',mode:'lazy'});
  // Pre-idle execution count is a diagnostic, not an elapsed-time claim.
  await diag('B5.02',{mode:'direct-lazy'},['idle']);
  await timed('B5.03',{action:'native-lazy',mode:'lazy'},{mode:'native',metric:'idleLatency'});
  await timed('B5.04',{action:'idle',mode:'lazy'});
  for(const fixture of largeFixtures){await timed('B5.01',{fixture,action:'initial',mode:'lazy'});await timed('B5.04',{fixture,action:'idle',mode:'lazy'});}
  await timed('B5.05',{action:'ssr',mode:'lazy'});
  await timed('B5.06',{action:'native-lazy',mode:'lazy'},{mode:'native'});
  await timed('B5.07',{action:'initial',mode:'lazy',instances:5},{unit:'5 instances'});
  await timed('B5.08',{action:'unmount-before-idle',mode:'lazy'});
  await timed('B5.09',{action:'source-before-idle',mode:'lazy'});
  await timed('B5.10',{action:'scope-value',mode:'lazy'});
  await timed('B5.11',{action:'native-lazy',mode:'lazy'},{mode:'fallback'});
 }else if(group==='B7'){
  await open();const cdp=await context.newCDPSession(page);const heap=async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize;};
  await page.evaluate(n=>window.__bench.memoryCycles(n),profile.warmup);checkErrors();
  const baseline=await heap();const rounds=[];
  for(let i=0;i<3;i++){await page.evaluate(n=>window.__bench.memoryCycles(n),profile.memoryOps);const beforeGc=(await cdp.send('Runtime.getHeapUsage')).usedSize;rounds.push({beforeGc,afterGc:await heap()});checkErrors();}
  records.push({id:'B7.05',fixture:'lifecycle',operationsPerRound:profile.memoryOps,warmupOperations:profile.warmup,baselineHeapBytes:baseline,rounds,retainedHeapDelta:rounds.at(-1).afterGc-baseline,browserVersion:browser.version()});
 }else throw new Error('Unknown browser group');
 writeFileSync(output,JSON.stringify(records,null,2));
}finally{
 if((group==='diagnostics'||group==='diagnostics-dev')&&records.length)writeFileSync(output,JSON.stringify(records,null,2));
 await context?.close();await browser.close();await server.close();
}
