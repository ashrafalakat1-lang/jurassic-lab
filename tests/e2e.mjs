import { chromium } from 'playwright-core';
const W = +(process.argv[2]||1440), H = +(process.argv[3]||900);
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome',
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const p = await b.newPage({viewport:{width:W,height:H}, isMobile:W<500, hasTouch:W<500});
const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
p.on('console',m=>{ if(m.type()==='error' && !/404|favicon/.test(m.text())) errs.push('console: '+m.text()); });
const log=(...a)=>console.log(...a);

await p.goto('http://localhost:8765/index.html', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
log(`\n=== ${W}x${H} ===`);

const routes=['lost-world','database','chronicles','fossil-lab','size-lab','timeline','extinction','sounds','challenge'];
for (const r of routes){
  await p.evaluate(h=>location.hash=h, r);
  await p.waitForTimeout(1600);
  const info = await p.evaluate(id=>{
    const v=document.getElementById('view-'+id);
    const canvas=v.querySelector('canvas');
    return { active:v.classList.contains('active'), text:(v.innerText||'').trim().length,
             canvas: canvas? [canvas.width,canvas.height] : null,
             overflow: document.documentElement.scrollWidth > window.innerWidth+1 };
  }, r);
  log(`${r.padEnd(12)} active=${info.active} text=${String(info.text).padStart(5)} canvas=${info.canvas?info.canvas.join('x'):'-'} hOverflow=${info.overflow}`);
}

// --- quiz run-through ---
await p.evaluate(()=>location.hash='challenge'); await p.waitForTimeout(500);
await p.click('text=Start the challenge'); await p.waitForTimeout(400);
for(let q=0;q<10;q++){
  await p.locator('.q-opt').first().click();
  await p.waitForTimeout(150);
  await p.locator('.q-why .btn').click();
  await p.waitForTimeout(200);
}
log('quiz score panel:', (await p.textContent('.q-score')).replace(/\s+/g,' ').slice(0,80));

// --- audio ---
await p.evaluate(()=>location.hash='sounds'); await p.waitForTimeout(600);
await p.locator('.sn-call .btn').first().click();
await p.waitForTimeout(400);
await p.locator('.sn-layer').first().click();
await p.waitForTimeout(600);
log('audio:', await p.evaluate(()=>{
  const AC=window.AudioContext||window.webkitAudioContext; return AC? 'AudioContext available':'none';
}));
log('ambience button pressed =', await p.getAttribute('.sn-layer', 'aria-pressed'));

// --- timeline interaction ---
await p.evaluate(()=>location.hash='timeline'); await p.waitForTimeout(500);
await p.locator('.tl-seg[data-id="triassic"]').click(); await p.waitForTimeout(400);
log('timeline period:', await p.textContent('.tl-head h3'));
log('passport:', await p.textContent('#passport-pct'));

await p.screenshot({path:`/tmp/e2e-${W}.png`, fullPage:false});
log(errs.length?('ERRORS:\n'+errs.join('\n')):'no errors');
await b.close();
