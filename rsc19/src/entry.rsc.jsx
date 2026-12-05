import React from 'react';
import {renderToReadableStream} from '@vitejs/plugin-rsc/rsc/server';
import {MDXRemote} from 'next-mdx-remote-client/rsc';
import small from '../../fixtures/markdown-xs.mdx?raw';
import medium from '../../fixtures/markdown-m.mdx?raw';
import {Counter} from './counter.jsx';
export default async function handler(request){
 const url=new URL(request.url);if(request.method!=='GET'||!['/','/.rsc'].includes(url.pathname))return new Response('Not found',{status:404});
 const source=(url.searchParams.get('size')==='m'?medium:small)+'\n\n<Counter />\n';
 const root=<html lang="en"><head><meta charSet="utf-8"/><title>NMRC RSC benchmark</title></head><body><MDXRemote source={source} components={{Counter}} /></body></html>;
 const stream=renderToReadableStream(root);
 if(url.pathname==='/.rsc')return new Response(stream,{headers:{'Content-Type':'text/x-component; charset=utf-8'}});
 const ssr=await import.meta.viteRsc.loadModule('ssr','index');return new Response(await ssr.handleSsr(stream),{headers:{'Content-Type':'text/html; charset=utf-8'}});
}
if(import.meta.hot)import.meta.hot.accept();
