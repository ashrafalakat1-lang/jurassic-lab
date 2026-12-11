import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1440,height:950}});
const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
p.on('console',m=>{ if(m.type()==='error' && !/404/.test(m.text())) errs.push('console: '+m.text()); });
await p.goto('http://localhost:8765/index.html#fossil-lab', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
await p.waitForTimeout(800);
// brush across the canvas
const box = await p.locator('.fl-canvas').boundingBox();
await p.mouse.move(box.x+60, box.y+60); await p.mouse.down();
for (let r=0;r<7;r++){ for(let i=0;i<=16;i++){ await p.mouse.move(box.x+30+(box.width-60)*(r%2? 1-i/16 : i/16), box.y+40+r*(box.height-80)/6);} }
await p.mouse.up();
await p.waitForTimeout(400);
console.log('progress:', await p.textContent('#fl-pct'));
await p.screenshot({path:'/tmp/fl.png'});
// identify
const opts = await p.locator('.fl-opts .btn').allTextContents();
console.log('options:', opts.join(' | '));
for (const name of opts){ await p.locator('.fl-opts .btn', {hasText:name}).first().click().catch(()=>{}); await p.waitForTimeout(250);
  if (await p.locator('#fl-id h3').first().textContent().then(t=>t.includes('conical')).catch(()=>false)) break; }
await p.waitForTimeout(400);
console.log('result:', (await p.textContent('#fl-id')).replace(/\s+/g,' ').slice(0,120));
console.log('passport:', await p.textContent('#passport-pct'));
await p.screenshot({path:'/tmp/fl2.png'});
console.log(errs.length?errs.join('\n'):'no errors');
await b.close();
