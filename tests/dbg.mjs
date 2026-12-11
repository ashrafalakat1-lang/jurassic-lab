import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1440,height:900}});
await p.goto('http://localhost:8765/index.html#database', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
await p.waitForTimeout(1500);
console.log(await p.evaluate(()=>{
  const view=document.getElementById('view-database');
  const cs=getComputedStyle(view);
  const kids=[...view.children].map(k=>({cls:k.className, w:k.clientWidth, h:k.clientHeight, col:getComputedStyle(k).gridColumn, row:getComputedStyle(k).gridRow}));
  return JSON.stringify({display:cs.display, cols:cs.gridTemplateColumns, rows:cs.gridTemplateRows, viewW:view.clientWidth, kids},null,1);
}));
await b.close();
