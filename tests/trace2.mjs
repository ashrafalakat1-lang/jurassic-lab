import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1440,height:900}});
p.on('pageerror',e=>console.log('PAGEERROR:', e.message, '\n', (e.stack||'').split('\n').slice(0,5).join('\n')));
await p.goto('http://localhost:8765/index.html#challenge', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
await p.click('text=Start the challenge'); await p.waitForTimeout(300);
for(let q=0;q<10;q++){ await p.locator('.q-opt').first().click(); await p.waitForTimeout(120);
  await p.locator('.q-why .btn').click(); await p.waitForTimeout(160); }
console.log('quiz done');
await p.evaluate(()=>location.hash='sounds'); await p.waitForTimeout(600);
await p.locator('.sn-call .btn').first().click(); await p.waitForTimeout(300);
await p.locator('.sn-layer').first().click(); await p.waitForTimeout(600);
console.log('sounds done');
await p.evaluate(()=>location.hash='timeline'); await p.waitForTimeout(400);
await p.locator('.tl-seg[data-id="triassic"]').click(); await p.waitForTimeout(400);
console.log('timeline done');
await b.close();
