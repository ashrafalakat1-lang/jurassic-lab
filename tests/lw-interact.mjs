import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1440,height:900}});
const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
p.on('console',m=>{ if(m.type()==='error' && !/404/.test(m.text())) errs.push('console: '+m.text()); });
await p.goto('http://localhost:8765/index.html?debug', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
await p.waitForTimeout(1200);
await p.click('button[data-zone="volcano"]');
await p.waitForTimeout(2500);

// find a marker that is actually on screen right now
const hit = await p.evaluate(() => {
  const {camera, markers, stage} = window.JL_debug;
  const r = stage.canvas.getBoundingClientRect();
  camera.updateMatrixWorld();
  for (const m of markers) {
    const v = m.position.clone().project(camera);
    if (v.z > 1 || Math.abs(v.x) > 0.85 || Math.abs(v.y) > 0.85) continue;
    return { x: r.left+(v.x*0.5+0.5)*r.width, y: r.top+(-v.y*0.5+0.5)*r.height, title: m.userData.find.title };
  }
  return null;
});
if (!hit) { console.log('NO MARKER ON SCREEN'); }
else {
  await p.mouse.click(hit.x, hit.y);
  await p.waitForTimeout(700);
  console.log('clicked:', hit.title, '| counter:', await p.textContent('#lw-found'),
              '| passport:', await p.textContent('#passport-pct'));
  console.log('panel:', (await p.textContent('.lw-info')).replace(/\s+/g,' ').slice(0,100));
}
await p.screenshot({path:'/tmp/lw-find.png'});
console.log(errs.length?errs.join('\n'):'no errors');
await b.close();
