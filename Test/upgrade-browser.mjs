import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const files=['index.html','app.js','styles.css','data.js','service-worker.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','chart.svg','interface.css','fishora-app.js','terrain.js','fishora-app-v26.js','station-weather.js','station-index.json','local-stations.json','weather.css'];
const old=new Map(files.slice(0,9).map(f=>[f,execFileSync('git',['show','69379ba:'+f],{cwd:root})]));
let modern=false;
const types={'.json':'application/json','.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 const f=path==='/Fishora/'?'index.html':path.slice('/Fishora/'.length);
 if(!path.startsWith('/Fishora/')||!files.includes(f)||(!modern&&!old.has(f))){res.writeHead(404).end();return}
 const body=modern?await readFile(root+f):old.get(f);
 res.writeHead(200,{'content-type':types[extname(f)],'cache-control':'no-store'}).end(body);
});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+srv.address().port+'/Fishora/';
const browser=process.env.FE_BROWSER==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
const c=await browser.newContext();
try{
 const sample={schema:2,settings:{welcome:true,theme:'dark'},location:{name:'Secteur de test',lat:48.2,lon:2.1,env:'fresh',confirmed:false},inventories:[{id:'fr',name:'France'},{id:'es',name:'Espagne'}],gear:[{id:'g1',inventoryId:'es',name:'Leurre de test',type:'Leurre',qty:1}],plans:[{id:'p1',name:'Ancienne sortie',startDate:'2030-07-14',endDate:'2030-07-16',invIds:['fr']}],sessions:[{id:'s1',name:'Mon ancienne prise',date:'2020-07-14',status:'complete',catches:[]}],spots:[{id:'s2',name:'Mon spot privé',lat:48.3,lon:2.3,env:'fresh',secret:true}]};
 await c.route(u=>u.origin!==new URL(url).origin,r=>r.abort());
 const p=await c.newPage();p.setDefaultTimeout(9500);await p.goto(url);
 await p.evaluate(s=>localStorage.setItem('fishora_v2_data',JSON.stringify(s)),sample);
 await p.reload();
 // V2.2 registers automatically on production HTTPS, not localhost HTTP.
 await p.evaluate(()=>navigator.serviceWorker.register('./service-worker.js').then(()=>true));
 await p.waitForFunction(()=>navigator.serviceWorker.controller);
 assert.match(await p.locator('h1').first().innerText(),/Chaque sortie/);
 modern=true;
 await p.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
 await p.waitForFunction(()=>navigator.serviceWorker.getRegistration().then(r=>!!r.waiting));
 await p.close();
 const q=await c.newPage();q.setDefaultTimeout(9500);await q.goto(url);
 // If Chromium reopened during activation, V2.2's stale-first cache may
 // return one final old index while it refreshes the network in parallel.
 if(await q.evaluate(()=>window.FishoraTest?.version)==='2.2'){
  await q.waitForFunction(async()=>{
   const r=await caches.match(new URL('./',location.href));
   return r&&(await r.text()).includes('fishora-app-v26.js');
  });
  await q.reload();
 }
 await q.getByRole('heading',{name:'Cap sur l’eau.'}).waitFor();
 assert.equal(await q.evaluate(()=>window.FishoraTest.version),'2.6');
 assert.deepEqual(await q.evaluate(()=>JSON.parse(localStorage.getItem('fishora_v2_data'))),sample);
 assert.equal(await q.evaluate(()=>document.body.dataset.theme),'dark');
 await q.goto(url+'#gear');await q.getByRole('heading',{name:'Mon matériel'}).waitFor();
 await q.getByText('Leurre de test',{exact:true}).waitFor();
 assert.ok(await q.evaluate(()=>caches.keys().then(keys=>keys.includes('fishora-v2-6-carte-2'))));
 await c.setOffline(true);
 await q.reload();await q.getByText('Leurre de test',{exact:true}).waitFor();
 console.log('PASS upgrade V2.2 → V2.6, stockage inchangé et accès hors ligne');
}finally{await c.close();await browser.close();await new Promise(r=>srv.close(r));}
