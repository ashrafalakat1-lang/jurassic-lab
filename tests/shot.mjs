// usage: node tests/shot.mjs <url> <out.png> [width] [height] [waitTitleOrMs]
import { chromium } from 'playwright-core';
const [url,out,w='1600',h='800',wait='done']=process.argv.slice(2);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+w,height:+h}});
const errs=[];p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+': '+m.text())});p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
await p.goto(url);
if(isNaN(+wait)) await p.waitForFunction(t=>document.title===t,wait,{timeout:60000}); else await p.waitForTimeout(+wait);
await p.screenshot({path:out});console.log(errs.join('\n')||'no errors');await b.close();
