import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { root,readJSON,checkFixtures } from '../shared/core.mjs';
const names=['react18','react19','rsc19'];
const npm=process.platform==='win32'?'npm.cmd':'npm';
function run(dir,args){console.log(`> ${dir}: npm ${args.join(' ')}`);const r=spawnSync(npm,args,{cwd:join(root,dir),stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)throw new Error(`${dir}: npm failed (${r.status})`);}
const [command,version]=process.argv.slice(2);
if(command==='fixtures-check'){checkFixtures();console.log('All canonical fixtures match their checksums.');}
else if(command==='setup'){for(const name of names)run(name,existsSync(join(root,name,'package-lock.json'))?['ci','--include=dev','--engine-strict']:['install','--include=dev','--engine-strict']);}
else if(command==='update'){
  if(!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version??''))throw new Error('Supply an exact NMRC version.');
  for(const name of names)run(name,['install','--save-exact','--engine-strict',`next-mdx-remote-client@${version}`]);
}else if(command==='browser-install'){run('react19',['exec','--','playwright','install','chromium']);}
else if(command==='versions'){
  console.log(`Node ${process.version} | ${process.platform} ${process.arch}`);
  for(const name of names){const p=join(root,name);const wanted=readJSON(join(p,'package.json'));const actual={};for(const dep of ['next-mdx-remote-client','react','react-dom','vite','@playwright/test','@vitejs/plugin-rsc']){const f=join(p,'node_modules',dep,'package.json');if(existsSync(f))actual[dep]=readJSON(f).version;else if(wanted.dependencies?.[dep]||wanted.devDependencies?.[dep])actual[dep]='NOT INSTALLED';}console.log(name,actual);}
}else throw new Error('Unknown command');
