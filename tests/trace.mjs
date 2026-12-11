import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1440,height:900}});
p.on('pageerror',e=>console.log('PAGEERROR:', e.message, '\n', e.stack));
await p.goto('http://localhost:8765/index.html', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
for (const r of ['lost-world','database','chronicles','fossil-lab','size-lab','timeline','extinction','sounds','challenge']){
  console.log('--',r);
  await p.evaluate(h=>location.hash=h, r); await p.waitForTimeout(1500);
}
await b.close();
