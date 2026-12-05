import React from 'react';
import { renderToString } from 'react-dom/server';
import { serialize } from 'next-mdx-remote-client/serialize';
import { MDXClientLazy } from 'next-mdx-remote-client/csr';
import { mkdirSync,writeFileSync } from 'node:fs';
import { fixture,checked } from '../shared/core.mjs';
const names=['lifecycle','markdown-xs','markdown-m','markdown-l','markdown-xl','jsx-m','execution-error','render-error'];
const data={};
for(const name of names){const result=checked(await serialize({source:fixture(name)}));data[name]=result.compiledSource;}
const Counter=()=>React.createElement('button',{'data-testid':'counter'},'0');
const Panel=({children})=>React.createElement('section',{'data-testid':'panel'},children??'panel A');
const ssr=renderToString(React.createElement(MDXClientLazy,{compiledSource:data.lifecycle,scope:{value:1,trackExecution:()=>1},frontmatter:{label:'one',nested:{value:1}},components:{Counter,Panel}}));
mkdirSync('.generated',{recursive:true});writeFileSync('.generated/data.json',JSON.stringify({data,ssr}));
