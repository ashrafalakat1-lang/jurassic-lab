import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1100,height:760}});
p.on('console',m=>{ if(m.text().startsWith('FRAME')) console.log(m.text()); });
await p.goto('http://localhost:8765/index.html?debug#database', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
for (const id of ['velociraptor','spinosaurus','trex']) { await p.click(`.db-pick[data-id="${id}"]`); await p.waitForTimeout(900); }
await b.close();
