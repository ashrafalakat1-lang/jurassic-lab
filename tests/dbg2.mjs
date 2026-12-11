import { chromium } from 'playwright-core';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1100,height:760}});
await p.goto('http://localhost:8765/index.html#database', {waitUntil:'load'});
await p.waitForFunction(()=>!document.getElementById('boot'), null, {timeout:90000});
for (const id of ['velociraptor','spinosaurus']) {
  await p.click(`.db-pick[data-id="${id}"]`); await p.waitForTimeout(1200);
  console.log(id, await p.evaluate(()=>{
    const v=document.querySelector('.db-viewer'), c=v.querySelector('canvas');
    return JSON.stringify({ viewer:[v.clientWidth,v.clientHeight], canvas:[c.width,c.height] });
  }));
}
await b.close();
