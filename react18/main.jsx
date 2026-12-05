import React, {useEffect,useLayoutEffect,useState} from 'react';
import {createRoot,hydrateRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {MDXClient,MDXClientLazy,hydrate,hydrateLazy,MDXProvider} from 'next-mdx-remote-client/csr';
import payload from './.generated/data.json';
const host=document.getElementById('app');
let root,update,props,mode,fixtureName,counts,latest,commitCount,options;
const fresh=()=>({execution:0,render:0,mount:0,unmount:0});
const trackExecution=()=>++counts.execution;
const fail=()=>{throw new Error('expected execution error');};
function Counter(){counts.render++;const [value,setValue]=useState(0);useEffect(()=>{counts.mount++;return()=>{counts.unmount++;};},[]);return <button data-testid="counter" onClick={()=>setValue(v=>v+1)}>{value}</button>;}
function Panel({children}){return <section data-testid="panel">{children??'panel A'}</section>;}
function PanelB({children}){return <section data-testid="panel">{children??'panel B'}</section>;}
function Thrower(){throw new Error('expected render error');}
function ErrorComponent({error}){return <p data-testid="error">{error.message}</p>;}
class Boundary extends React.Component{constructor(p){super(p);this.state={error:null};}static getDerivedStateFromError(error){return {error};}render(){return this.state.error?<ErrorComponent error={this.state.error}/>:this.props.children;}}
const mapping={Counter,Panel,Thrower};
function Direct({lazy,...p}){const result=lazy?hydrateLazy(p):hydrate(p);latest={modKeys:Object.keys(result.mod??{}),error:result.error?.message??null};return result.content;}
function App(){const [,setTick]=useState(0);update=()=>setTick(v=>v+1);useLayoutEffect(()=>{commitCount++;});
 const actual=options.inlineScope&&props.scope?{...props,scope:{...props.scope}}:props;
 let child=mode==='direct'||mode==='direct-lazy'?<Direct lazy={mode==='direct-lazy'} {...actual}/>:mode==='lazy'?<MDXClientLazy {...actual}/>:<MDXClient {...actual}/>;
 if(options.context)child=<MDXProvider components={options.context}>{child}</MDXProvider>;
 if(options.boundary)child=<Boundary>{child}</Boundary>;
 if(options.instances>1)child=Array.from({length:options.instances},(_,i)=><React.Fragment key={i}>{child}</React.Fragment>);
 return child;
}
const query=s=>host.querySelector(s);const text=s=>query(s)?.textContent??null;
const tick=()=>new Promise(r=>setTimeout(r,0));
async function waitFor(predicate,limit=5000){const start=performance.now();while(!predicate()){if(performance.now()-start>limit)throw new Error('Browser checkpoint timeout: '+JSON.stringify(inspect()));await tick();}}
function inspect(){return {...counts,commits:commitCount,state:text('[data-testid="counter"]'),scope:text('[data-testid="scope"]'),frontmatter:text('[data-testid="frontmatter"]'),nested:text('[data-testid="nested"]'),extra:text('[data-testid="extra"]'),panel:text('[data-testid="panel"]'),error:text('[data-testid="error"]'),modKeys:latest?.modKeys??null,directError:latest?.error??null,heading:text('h1'),pendingIdle:window.__idle?.size()??null};}
function stop(){if(root){flushSync(()=>root.unmount());root=null;}host.replaceChildren();}
function parent(){flushSync(()=>update());}
function drain(){if(!window.__idle)throw new Error('Controlled idle required');flushSync(()=>window.__idle.drain());}
function change(action){switch(action){
 case 'scope-value':props={...props,scope:{...props.scope,value:2}};break;
 case 'scope-equivalent':props={...props,scope:{...props.scope}};break;
 case 'scope-object':props={...props,scope:{...props.scope,extra:{value:2}}};break;
 case 'scope-function':props={...props,scope:{...props.scope,extra:()=>3}};break;
 case 'scope-key-add':props={...props,scope:{...props.scope,extra:4}};break;
 case 'scope-key-remove':{const {extra:_extra,...scope}=props.scope;props={...props,scope};break;}
 case 'scope-mutate':props.scope.value=3;break;
 case 'front-equivalent':props={...props,frontmatter:{...props.frontmatter}};break;
 case 'front-value':props={...props,frontmatter:{...props.frontmatter,label:'two'}};break;
 case 'front-nested':props={...props,frontmatter:{...props.frontmatter,nested:{value:2}}};break;
 case 'components':props={...props,components:{...mapping,Panel:PanelB}};break;
 case 'context':options.context={...mapping,Panel:PanelB};break;
 case 'source':props={...props,compiledSource:payload.data[fixtureName]+'\n// new compiled source'};break;
 case 'source-valid':props={...props,compiledSource:payload.data.lifecycle};break;
 default:throw new Error(action);
 }parent();}
async function start(config={}){stop();counts=fresh();commitCount=0;latest=null;mode=config.mode??'normal';fixtureName=config.fixture??'lifecycle';options={...config};props={compiledSource:payload.data[fixtureName],scope:{trackExecution,value:1,fail},frontmatter:{label:'one',nested:{value:1}},components:mapping};
 if(config.omitScope)delete props.scope;if(config.omitFrontmatter)delete props.frontmatter;if(config.context){delete props.components;options.context=mapping;}if(config.onError)props.onError=ErrorComponent;
 const element=config.strict?<React.StrictMode><App/></React.StrictMode>:<App/>;
 if(config.ssr)host.innerHTML=payload.ssr;const t=performance.now();
 if(config.ssr){root=hydrateRoot(host,element,{onRecoverableError:e=>{throw e;}});await waitFor(()=>commitCount>0);}else{root=createRoot(host);flushSync(()=>root.render(element));}
 const ms=performance.now()-t;
 // Hydration's layout-effect commit does not guarantee the passive idle-registration effect has run.
 // Wait for the real registration outside the measured initial commit, without firing it.
 if(config.ssr&&mode.includes('lazy')&&window.__idle){
  await waitFor(()=>window.__idle.size()===(options.instances??1));
 }
 return {ms,observation:inspect()};
}
async function click(){const button=query('[data-testid="counter"]');if(!button)throw new Error('Missing counter');flushSync(()=>button.click());}
async function diagnostic(config,actions){const first=await start(config);const rows=[{checkpoint:'initial',...first.observation}];for(const a of actions){if(a==='idle'){
 if(config.ssr&&mode.includes('lazy')){
  if(window.__idle?.size()!==(options.instances??1))throw new Error('SSR idle registration missing: '+JSON.stringify(inspect()));
  drain();
  // An SSR button can exist before React has attached the interactive child.
  // Do not click the server HTML until the actual child mount has completed.
  await waitFor(()=>inspect().mount===(options.instances??1));
 }else drain();
 }else if(a==='parent')parent();else if(a==='click')await click();else if(a==='unmount')stop();else if(a==='wait-native')await waitFor(()=>inspect().mount>0);else change(a);rows.push({checkpoint:a,...inspect()});}stop();return rows;}
async function sample(c){let t,elapsed,before,after;let deliveredMutations=0;const mutations=new MutationObserver(records=>{deliveredMutations+=records.length;});mutations.observe(host,{subtree:true,childList:true,characterData:true,attributes:true});const conf={fixture:c.fixture??'lifecycle',mode:c.mode??'normal',instances:c.instances??1,context:c.context};
 if(c.action==='initial'){const r=await start(conf);elapsed=r.ms;after=r.observation;if(conf.mode==='lazy'&&(after.pendingIdle!==conf.instances||after.heading!==null))throw new Error('Lazy initial checkpoint failed');}
 else if(c.action==='native-lazy'){t=performance.now();const r=await start({...conf,mode:'lazy'});before=r.observation;await waitFor(()=>inspect().mount>0);await click();elapsed=performance.now()-t;after=inspect();if(after.state!=='1')throw new Error('Counter interaction failed');}
 else if(c.action==='ssr'){const r=await start({...conf,mode:'lazy',ssr:true});elapsed=r.ms;before=r.observation;if(before.heading!=='NMRC benchmark'||before.state!=='0'||before.mount!==0||before.pendingIdle!==1)throw new Error('SSR pre-idle checkpoint failed');drain();await waitFor(()=>inspect().mount===1);await click();after=inspect();if(after.state!=='1'||after.pendingIdle!==0)throw new Error('SSR interaction failed');}
 else if(c.action==='unmount-before-idle'){await start({...conf,mode:'lazy'});before=inspect();t=performance.now();stop();elapsed=performance.now()-t;after=inspect();}
 else {await start(conf);before=inspect();if(c.action==='parent'){t=performance.now();for(let i=0;i<c.n;i++)parent();elapsed=performance.now()-t;}
 else if(c.action==='click'){t=performance.now();await click();elapsed=performance.now()-t;}
 else if(c.action==='idle'){if(window.__idle.size()!==(conf.instances??1))throw new Error('Idle callback registration missing');t=performance.now();drain();elapsed=performance.now()-t;await waitFor(()=>inspect().heading==='NMRC benchmark');}
 else if(c.action==='source-before-idle'){t=performance.now();change('source');elapsed=performance.now()-t;drain();await waitFor(()=>inspect().heading==='NMRC benchmark');}
 else {if(conf.mode==='lazy')drain();t=performance.now();change(c.action);elapsed=performance.now()-t;}
 after=inspect();}
 if(after.heading!=='NMRC benchmark'&&c.action!=='unmount-before-idle'&&!(conf.mode==='lazy'&&c.action==='initial'))throw new Error('Expected rendered heading for '+c.action);
 if(c.action==='click'&&after.state!=='1')throw new Error('Child state update failed');
 if(c.action==='unmount-before-idle'&&(before.pendingIdle!==1||after.pendingIdle!==0))throw new Error('Idle callback not cancelled');
 if(c.action==='parent'&&after.commits-before.commits!==c.n)throw new Error('Parent commit count mismatch');
 const mutationRecords=deliveredMutations+mutations.takeRecords().length;mutations.disconnect();stop();return {ms:elapsed,before,after,mutationRecords};
}
// Memory-only cycles: exactly n mounts/unmounts, with no retained harness props or closures.
async function memoryCycles(n){
 for(let i=0;i<n;i++){
  await start({mode:'normal'});
  await waitFor(()=>counts.mount===1);
  stop();
  await waitFor(()=>counts.unmount===1);
 }
 update=null;props=null;options=null;latest=null;counts=fresh();
}
window.__bench={diagnostic,sample,inspect,start,stop,drain,click,waitFor,memoryCycles};
