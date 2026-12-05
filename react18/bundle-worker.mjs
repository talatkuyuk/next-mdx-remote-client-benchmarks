import {build} from 'vite';
import {builtinModules} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
import assert from 'node:assert/strict';
const [, , _group,_profile,output,only]=process.argv;
const cases=[
 ['B6.01','react-only',null,[]],['B6.02','MDXClient','/csr',['MDXClient']],['B6.03','MDXClientLazy','/csr',['MDXClientLazy']],['B6.04','hydrate','/csr',['hydrate']],['B6.05','hydrateLazy','/csr',['hydrateLazy']],['B6.06','MDXProvider','/csr',['MDXProvider']],['B6.07','stable-csr','/csr',['MDXClient','MDXClientLazy','hydrate','hydrateLazy','MDXProvider']],['B6.08','root-MDXClient','',['MDXClient']],['B6.09','serialize','/serialize',['serialize'],true],['B6.10','rsc','/rsc',['evaluate','MDXRemote'],true],['B6.11','utils','/utils',['getFrontmatter'],true],
];
mkdirSync('.generated',{recursive:true});const entry=join(process.cwd(),'.generated','bundle-entry.mjs');const records=[];
function external(id,reactExternal,server){return (reactExternal&&/^(react|react-dom)(\/|$)/.test(id))||(server&&(id.startsWith('node:')||builtinModules.includes(id)));}
async function bundle(server,reactExternal,minify){
 const result=await build({configFile:false,logLevel:'warn',...(server?{ssr:{noExternal:true}}:{}),build:{write:false,emptyOutDir:false,target:server?'node22':'es2022',minify,reportCompressedSize:false,...(server?{ssr:entry}:{}),rollupOptions:{input:entry,external:id=>external(id,reactExternal,server),output:{format:'es'}}}});
 const chunks=(Array.isArray(result)?result:[result]).flatMap(r=>r.output??[]);assert(chunks.length,'No output');const modules=[];const renderedLengths={};let bytes=0,gzipBytes=0,brotliBytes=0;const outputs=[];for(const chunk of chunks){const buffer=Buffer.from(chunk.type==='chunk'?chunk.code:chunk.source);bytes+=buffer.length;gzipBytes+=gzipSync(buffer,{level:9}).length;brotliBytes+=brotliCompressSync(buffer,{params:{[constants.BROTLI_PARAM_QUALITY]:11}}).length;outputs.push({file:chunk.fileName,bytes:buffer.length});if(chunk.type==='chunk')for(const [id,info] of Object.entries(chunk.modules)){modules.push(id);const key=id.replaceAll(process.cwd(),'.');renderedLengths[key]=(renderedLengths[key]??0)+info.renderedLength;}}
 return {bytes,gzipBytes,brotliBytes,outputs,renderedLengths,modules:[...new Set(modules.map(x=>x.replaceAll(process.cwd(),'.')))].sort()};
}
for(const [id,name,suffix,apis,server=false] of cases){if(only&&only!==id)continue;const source=(server?'':`import React from 'react'; import {createRoot} from 'react-dom/client';\nglobalThis.__benchReact = [React.createElement,createRoot];\n`)+(suffix===null?'':`import {${apis.join(',')}} from 'next-mdx-remote-client${suffix}';\nglobalThis.__benchNMRC = [${apis.join(',')}];\n`);writeFileSync(entry,source);
 for(const reactExternal of [false,true]){const raw=await bundle(server,reactExternal,false),min=await bundle(server,reactExternal,true);const nmrcModules=min.modules.filter(m=>m.includes('/next-mdx-remote-client/dist/'));const polyfill=nmrcModules.some(m=>m.includes('idle-callback-polyfill'));records.push({id,fixture:name,variant:reactExternal?'react-external':'react-included',target:server?'node':'browser',rawBytes:raw.bytes,minifiedBytes:min.bytes,gzipBytes:min.gzipBytes,brotliBytes:min.brotliBytes,polyfillModuleIncluded:polyfill,experimentalModulesIncluded:nmrcModules.filter(m=>/\/(?:MDXClientAsync|hydrateAsync)\.js$/.test(m)),nmrcRenderedLengths:Object.fromEntries(nmrcModules.map(m=>[m,min.renderedLengths[m]])),nmrcModules,modules:min.modules,outputs:min.outputs});console.log(id,name,reactExternal?'external':'included',min.bytes,min.gzipBytes);}
}
writeFileSync(output,JSON.stringify(records,null,2));
