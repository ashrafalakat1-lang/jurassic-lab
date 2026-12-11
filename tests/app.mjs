// Loads the app, waits for the boot screen to clear, screenshots a route.
import { chromium } from 'playwright-core';
const [route='', out='/tmp/app.png', w='1440', h='900'] = process.argv.slice(2);
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p = await b.newPage({viewport:{width:+w,height:+h}, deviceScaleFactor:1});
const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
p.on('console',m=>{ if(m.type()==='error') errs.push('console: '+m.text()); });
await p.goto('http://localhost:8765/index.html'+(route?'#'+route:''), {waitUntil:'load'});
try {
  await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
} catch {
  const msg = await p.textContent('#boot').catch(()=>'');
  errs.push('BOOT DID NOT FINISH: ' + msg.replace(/\s+/g,' ').slice(0,300));
}
await p.waitForTimeout(2500);
await p.screenshot({path:out});
console.log(errs.length?errs.join('\n'):'no errors');
await b.close();
