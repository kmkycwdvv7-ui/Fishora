import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {join,extname} from 'node:path';
const leaflet=process.env.F26_LEAFLET;
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const source=fileURLToPath(new URL('../',import.meta.url));
const dir='/Fishora/';
const allowed=new Set(['index.html','interface.css','chart.svg','weather.css','station-weather.js','station-index.json','local-stations.json','data.js','terrain.js','fishora-app-v26.js','service-worker.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png']);
const types={'.json':'application/json','.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
let outage=false;const server=createServer(async(req,res)=>{
 if(outage){res.writeHead(503).end('offline network fixture');return}
 const name=new URL(req.url,'http://127.0.0.1').pathname.slice(dir.length)||'index.html';
 if(!allowed.has(name)){res.writeHead(404).end();return}
 try{res.writeHead(200,{'content-type':types[extname(name)],'cache-control':'no-store'});res.end(await readFile(join(source,name)))}catch{res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const site='http://127.0.0.1:'+server.address().port+dir;
const browser=process.env.FE_BROWSER==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
const sd=new Date();
const today=sd.toISOString().slice(0,10), tomorrow=new Date(sd.getTime()+86400000).toISOString().slice(0,10);
const times=[today,tomorrow].flatMap(d=>Array.from({length:24},(_,i)=>d+'T'+String(i).padStart(2,'0')+':00'));
function forecast(){return {timezone:'UTC',current:{wind_speed_10m:7,temperature_2m:16,precipitation:0},hourly:{time:times,wind_speed_10m:times.map(()=>7),precipitation_probability:times.map(()=>10),temperature_2m:times.map(()=>16),pressure_msl:times.map(()=>1012),weather_code:times.map(()=>2)},daily:{time:[today,tomorrow],sunrise:[today+'T07:10',tomorrow+'T07:12'],sunset:[today+'T20:30',tomorrow+'T20:25']}};}
try {
 for(const width of [320,390,820,1440]){
  const c=await browser.newContext({viewport:{width,height:880},reducedMotion:'reduce'});
  try{
   // Only provider responses are mocked. Local navigations and the service
   // worker use real browser networking, including the offline reload.
   let tileRequests=0, signalTile; const tileSeen=new Promise(r=>{signalTile=r;});
   await c.route(u=>u.origin!==new URL(site).origin,r=>{
    const u=new URL(r.request().url());
    if(leaflet&&u.hostname==='unpkg.com'&&/leaflet\.(js|css)$/.test(u.pathname))return r.fulfill({path:join(leaflet,u.pathname.split('/').pop()),headers:{'access-control-allow-origin':'*'}});
    if(leaflet&&u.hostname==='tile.openstreetmap.org'){tileRequests++;signalTile(true);return r.fulfill({status:200, contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64')});}
    return r.abort();
   });
   await c.addInitScript(data=>{
    const real=window.fetch.bind(window);
    window.fetch=(input,init)=>{
     const raw=typeof input==='string'?input:input?.url||String(input);
     const url=new URL(raw,window.location.href);
     if(url.origin===window.location.origin)return real(input,init);
     let result;
     if(url.hostname==='geocoding-api.open-meteo.com')result={results:[url.searchParams.get('name')==='Marbella'?{name:'Marbella',admin1:'Andalousie',country:'Espagne',country_code:'ES',latitude:36.51543,longitude:-4.88583}:{name:'Alicante',admin1:'Valencia',country:'Espagne',country_code:'ES',latitude:38.34,longitude:-0.48}]};
     else if(url.hostname==='api.open-meteo.com')result=data;
     else if(url.hostname==='www.datamask.org'){
      const id=url.pathname.split('/').pop();
      result={icao:id,decoded:{station:id,issued:new Date().toISOString(),temperature:{temp:17,dewpoint:9},wind:{direction:270,speedKt:27,gustKt:34},qnh:{hpa:1030},weather:[]}};
     }
     else if(url.hostname==='api.inaturalist.org')result={results:[{count:4,taxon:{name:'Perca fluviatilis'}}]};
     else if(url.hostname==='overpass.kumi.systems'||url.hostname==='overpass-api.de')result={elements:[{type:'way',id:1,tags:{name:'Rivière de démonstration',waterway:'river'},center:{lat:38.35,lon:-0.48}}]};
     return result?Promise.resolve(new Response(JSON.stringify(result),{headers:{'content-type':'application/json'}})):Promise.reject(Error('External traffic disabled in tests'));
    };
   },forecast());
   await c.addInitScript(()=>{if(!localStorage.getItem('fishora_v2_data'))localStorage.setItem('fishora_v2_data',JSON.stringify({schema:2,settings:{welcome:true,mainInventory:'fr'},location:{name:'Secteur de test',lat:48.2,lon:2.1,env:'fresh',confirmed:false},inventories:[{id:'fr',name:'France'},{id:'es',name:'Espagne'}],gear:[{id:'g1',inventoryId:'es',name:'Leurre de test',type:'Leurre',qty:1},{id:'g2',inventoryId:'fr',name:'Moulinet France',type:'Moulinet',qty:1}],plans:[],sessions:[],spots:[]}))});
   const page=await c.newPage();page.setDefaultTimeout(7500);const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(site);
   assert.equal(await page.locator('h1').innerText(),'Cap sur l’eau.');
   const mobile=width<=760;
   if(mobile){
    await page.locator('.bottom-nav [data-action="open-more"]').click();
    const dialog=page.getByRole('dialog',{name:'Retrouver une rubrique'});
    await dialog.waitFor();
    assert.equal(await page.evaluate(()=>document.getElementById('app').inert),true);
    await page.keyboard.press('Escape');
    assert.equal(await dialog.count(),0);
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.action),'open-more');
   }
   await page.getByRole('button',{name:/Explorer un secteur/}).click();
   await page.getByRole('heading',{name:'Évaluer un endroit'}).waitFor();
   assert.match(page.url(),/#terrain$/);
   await page.goBack();
   assert.equal(await page.locator('h1').innerText(),'Cap sur l’eau.');
   await page.goForward();
   await page.getByRole('heading',{name:'Évaluer un endroit'}).waitFor();
   await page.locator(mobile?'.bottom-nav [data-page="dashboard"]':'.side-nav [data-page="dashboard"]').click();
   await page.locator('.field-banner [data-page="terrain"]').click();
   await page.getByRole('heading',{name:'Au bord de l’eau'}).waitFor();
   assert.ok(await page.locator('.field-shell').innerText().then(s=>s.includes('position par défaut n’est pas utilisée')));
   await page.getByRole('button',{name:'Ville, pays ou GPS'}).click();
   await page.getByLabel('Ville ou zone').fill('Alicante');
   await page.getByLabel('Pays, si utile').fill('Espagne');
   await page.getByRole('button',{name:'Chercher la ville'}).click();
   await page.locator('#terrainGeoResults button').first().click();
   await page.getByRole('button',{name:'Actualiser les conditions'}).click();
   await page.getByText('Conditions actualisées et conservées sur cet appareil.',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Voir les stations météo'}).click();
   let dlg=page.getByRole('dialog',{name:'Carte des stations météo'});
   await dlg.locator('.st-list [data-id=LEAL]').click();
   await dlg.locator('.st-facts').getByText(/1\s?030/).first().waitFor();
   assert.ok(await dlg.locator('.st-list button').count()>=1);
   if(leaflet){
    await dlg.locator('.st-map-pin').first().waitFor();
    if(process.env.FE_BROWSER==='webkit'){
     // In this WebKit runner the tile images can bypass context routing.
     await page.waitForFunction(()=>[...document.querySelectorAll('#stationMap img.leaflet-tile')].some(img=>img.naturalWidth>0));
    }else{
     let timer;
     try{assert.ok(await Promise.race([tileSeen,new Promise(r=>{timer=setTimeout(()=>r(false),5000);})]));}finally{clearTimeout(timer);}
     assert.ok(tileRequests>0);
    }
    const height=await dlg.locator('#stationMap').evaluate(el=>el.clientHeight);
    assert.ok(height>=220&&height<=400,'bounded map height '+height);
    const oldMap=await dlg.locator('#stationMap').elementHandle();
    await dlg.locator('.st-list [data-id=LEAL]').click();
    assert.ok(await oldMap.evaluate(e=>e.isConnected));
   }
   const id=await dlg.locator('.st-observation .over').textContent();
   assert.match(id,/LEAL/);
   const fav=dlg.getByRole('button',{name:'Mettre en favori'});
   await fav.click();
   assert.equal(await dlg.getByRole('button',{name:'Retirer des favoris'}).getAttribute('aria-pressed'),'true');
   await dlg.getByRole('button',{name:'Fermer'}).click();
   await page.getByText('Priorité au repli.',{exact:true}).waitFor();
   assert.equal(await page.locator('.field-slots').count(),0);
   assert.equal(await page.locator('.field-tactic').count(),0);

   await page.getByRole('button',{name:'Évaluer un endroit'}).click();
   await page.getByRole('button',{name:'Chercher des lieux d’eau'}).click();
   await page.getByText('Rivière de démonstration',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Voir les espèces signalées'}).click();
   await page.getByText('4 signalements',{exact:true}).waitFor();

   await page.getByRole('button',{name:'Préparer ma sortie'}).click();
   if(!await page.locator('.prep-options').evaluate(e=>e.open))await page.locator('.prep-options summary').click();
   await page.getByRole('button',{name:'Pêche intensive'}).click();
   await page.getByLabel(/Montage et bas de ligne de rechange/).check();
   await page.getByLabel('Matériel disponible').selectOption('es');
   await page.getByLabel('Technique',{exact:true}).selectOption('leurres');
   let txt=await page.locator('.field-shell').innerText();
   assert.match(txt,/Leurre de test/);assert.match(txt,/À récupérer ailleurs/);
   await page.getByRole('button',{name:'Préparer la fiche hors ligne'}).click();
   await page.getByLabel('Mémo : accès, règle, source consultée').fill('Vérifier la berge nord');
   await page.getByRole('button',{name:'Enregistrer la fiche'}).click();
   await page.getByText(/Ton mémo local/).waitFor();
   await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.includes('service-worker.js'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),String(width));
   if(process.env.FE_BROWSER==='webkit'){
    // Playwright's WebKit offline flag cancels navigation before the service
    // worker sees it in this Linux runner. Simulate an origin outage instead.
    outage=true;
    await c.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true}));
    await page.goto(site+'index.html#terrain');
   }else{await c.setOffline(true);await page.reload();}
   await page.getByRole("heading",{name:"Préparer ma sortie"}).waitFor();
   await page.getByText('Rivière de démonstration',{exact:true}).waitFor();
   assert.match(await page.locator('.field-shell').innerText(),/Vérifier la berge nord|hors connexion/i);
   assert.match(await page.locator('.field-shell').innerText(),/Leurre de test/);
   assert.ok(await page.getByLabel(/Montage et bas de ligne de rechange/).isChecked());
   await page.getByRole('button',{name:'Voir les stations météo'}).click();
   dlg=page.getByRole('dialog',{name:'Carte des stations météo'});
   await dlg.getByText(/Relevé enregistré/).waitFor();
   assert.equal(await dlg.getByRole('button',{name:'Actualiser le relevé'}).isEnabled(),false);
   await dlg.getByRole('button',{name:'Fermer'}).click();
   if(!await page.locator('.prep-options').evaluate(e=>e.open))await page.locator('.prep-options summary').click();
   await page.getByLabel('Ce que j’observe').selectOption('rising');
   await page.getByText('Priorité au repli.',{exact:true}).waitFor();
   assert.equal(await page.locator('.field-slots').count(),0);
   const routes=['plan','atlas','forecast','tactics','gear','sessions','analytics','organizer','settings'];
   for(const role of routes){
    if(mobile&&role!=='plan'&&role!=='sessions'){
     await page.locator('.bottom-nav [data-action="open-more"]').click();
     await page.locator('.modal [data-page="'+role+'"]').click();
    }else{
     await page.locator((mobile?'.bottom-nav ':'.side-nav ')+'[data-page="'+role+'"]').click();
    }
    await page.waitForFunction(route=>document.body.dataset.view===route,role);
    assert.equal(await page.locator('main h1').count(),1,role);
    if(role==='forecast'){
     await page.locator('#pressureHour').waitFor();
     await page.locator('#pressureHour').fill('12');
     assert.match(await page.locator('label[for=pressureHour]').textContent(),/12h/);
     assert.equal(await page.getByRole('button',{name:'Voir les stations',exact:true}).count(),1);
    }

    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),width+' '+role);
   }
   if(width===390&&process.env.FE_BROWSER!=='webkit'){
    await c.setOffline(false);
    await page.goto(site+'#terrain');
    if(!await page.locator('.prep-options').evaluate(e=>e.open))await page.locator('.prep-options summary').click();
    await page.getByRole('button',{name:'Ville, pays ou GPS'}).click();
    await page.getByLabel('Ville ou zone').fill('Marbella');
    await page.getByLabel('Milieu').selectOption('sea');
    await page.getByRole('button',{name:'Chercher la ville'}).click();
    await page.locator('#terrainGeoResults button').first().click();
    await page.getByRole('button',{name:'Voir les stations météo'}).click();
    const m=page.getByRole('dialog',{name:'Carte des stations météo'});
    for(const id of ['PORT-MARBELLA','ES-6076X','ES-6083X'])await m.locator('.st-list [data-id="'+id+'"]').waitFor();
    await m.locator('.st-list [data-id="ES-6076X"]').click();
    assert.match(await m.getByRole('link',{name:/Consulter les relevés/}).getAttribute('href'),/aemet\.es.*6076X/);
    await m.getByRole('button',{name:'Fermer'}).click();
    await page.getByRole('heading',{name:'Prépare ton sac'}).waitFor();
    assert.match(await page.locator('.prep-board').innerText(),/Junta de Andalucía/);
    assert.ok(!await page.getByLabel(/Montage et bas de ligne de rechange/).isChecked());
    await page.getByRole('button',{name:'Vacances'}).click();
    assert.ok(await page.getByLabel(/Un seul montage polyvalent/).isVisible());
   }
   const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('fishora_v2_data')));
   assert.equal(data.gear[0].name,'Leurre de test');
   assert.equal(data.fieldPacks.length,1);
   assert.deepEqual(errors,[]);
   console.log('PASS',width,'3 situations, lieu, météo, inventaire et rechargement hors connexion');
  }finally{outage=false;await c.close();}
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
