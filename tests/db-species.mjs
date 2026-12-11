import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1100,height:760}});
const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
await p.goto('http://localhost:8765/index.html#database', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
const ids=process.argv.slice(2);
for (const [i,id] of ids.entries()){
  await p.click(`.db-pick[data-id="${id}"]`);
  await p.waitForTimeout(1500);
  await p.screenshot({path:`/tmp/sp${i}.png`, clip:{x:0,y:60,width:700,height:700}});
}
console.log(errs.length?errs.join('\n'):'no errors');
await b.close();
