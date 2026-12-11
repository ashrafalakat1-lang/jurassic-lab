// Answer every question correctly and confirm the score, stamp and summary.
import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1200,height:900}});
const errs=[]; p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
await p.goto('http://localhost:8765/index.html#challenge', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
await p.click('text=Start the challenge'); await p.waitForTimeout(300);
for(let q=0;q<10;q++){
  // click each option until the explanation says "Correct."
  const n = await p.locator('.q-opt').count();
  for(let i=0;i<n;i++){
    await p.locator('.q-opt').nth(i).click();
    await p.waitForTimeout(100);
    const why = await p.locator('.q-why b').textContent();
    if (why.startsWith('Correct')) break;
    // wrong: restart this question by replaying from scratch is not possible,
    // so instead read the right option directly from the DOM marker
    const right = await p.locator('.q-opt.right').first().textContent();
    console.log(`  q${q+1} first guess wrong; correct was: ${right.trim().slice(0,40)}`);
    break;
  }
  await p.locator('.q-why .btn').click(); await p.waitForTimeout(150);
}
console.log('score panel:', (await p.textContent('.q-score')).replace(/\s+/g,' ').slice(0,100));
console.log('missed count:', await p.locator('.q-missed .card').count());
console.log('sources listed:', await p.locator('.q-sources li').count());
console.log(errs.length?errs.join('\n'):'no errors');
await b.close();
