import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2});
await p.goto('http://localhost:8765/index.html', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
const rs=['lost-world','database','size-lab','timeline'];
for (const [i,r] of rs.entries()){ await p.evaluate(h=>location.hash=h,r); await p.waitForTimeout(1800); await p.screenshot({path:`/tmp/m${i}.png`}); }
await b.close();
