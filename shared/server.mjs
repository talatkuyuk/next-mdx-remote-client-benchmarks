import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function port(){const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');const p=server.address().port;await new Promise(r=>server.close(r));return p;}
export async function startServer(cwd,{dev=false,path='/'}={}){
 const number=await port();const url=`http://127.0.0.1:${number}`;
 const child=spawn(process.execPath,['node_modules/vite/bin/vite.js',...(dev?[]:['preview']),'--host','127.0.0.1','--port',String(number),'--strictPort'],{cwd,stdio:['ignore','pipe','pipe'],env:{...process.env,NODE_ENV:dev?'development':'production'}});
 let logs='';child.stdout.on('data',x=>{logs+=x;});child.stderr.on('data',x=>{logs+=x;});let exited=false;child.on('exit',()=>{exited=true;});
 const close=async()=>{if(!exited){child.kill('SIGTERM');await Promise.race([once(child,'exit'),sleep(2000)]);if(!exited)child.kill('SIGKILL');}};
 try{for(let i=0;i<200;i++){if(exited)throw new Error('Vite exited: '+logs);try{const r=await fetch(url+path,{signal:AbortSignal.timeout(1000)});if(r.ok){await r.arrayBuffer();return {url,close,logs:()=>logs};}}catch{}await sleep(100);}throw new Error('Vite did not start: '+logs);}catch(e){await close();throw e;}
}
