import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {profiles,measure} from '../shared/core.mjs';
import {startServer} from '../shared/server.mjs';
const [profileName,output,only]=process.argv.slice(2);const server=await startServer(process.cwd());const records=[];
try{for(const size of ['xs','m'])for(const [id,path] of [['B3.09','/.rsc'],['B3.10','/']]){if(only&&only!==id)continue;records.push(await measure({id,fixture:'markdown-'+size+'+client-counter',profile:profiles[profileName],async:true,unit:'HTTP response incl. full body',fn:async()=>{const r=await fetch(server.url+path+'?size='+size);return {status:r.status,body:await r.text(),contentType:r.headers.get('content-type')};},verify:r=>{assert.equal(r.status,200);assert(r.body.includes('NMRC benchmark'));assert(r.contentType.includes(path==='/'?'text/html':'text/x-component'));if(path==='/')assert(r.body.includes('<button'));}}));}writeFileSync(output,JSON.stringify(records,null,2));}finally{await server.close();}
