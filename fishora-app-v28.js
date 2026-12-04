'use strict';
/* FISHORA 2.0 — local-first fishing companion. No paid AI, no backend and no fictitious predictions. */
(()=>{
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(n,d=0)=>Number.isFinite(Number(n))&&n!==null&&n!==''?Number(n).toLocaleString('fr-FR',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function gpsDistance(a,b){const r=x=>x*Math.PI/180,dl=r(b.lat-a.lat),dn=r(b.lon-a.lon),x=Math.sin(dl/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dn/2)**2;return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x))}
const uid=()=>('f'+Date.now().toString(36)+Math.random().toString(36).slice(2,7));
const isoDay=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const niceDate=(d,opts={day:'numeric',month:'short',year:'numeric'})=>{if(!d)return'—';const z=new Date(String(d).slice(0,10)+'T12:00:00');return isNaN(z)?E(d):z.toLocaleDateString('fr-FR',opts)};
const DT=n=>n===null||n===undefined||n===''?null:(Number.isFinite(+n)?+n:null);
const arr=x=>Array.isArray(x)?x:[];
const cat=window.FISHORA_CATALOG||[];
const types=window.FISHORA_TYPES||[];
const essentials=window.FISHORA_ESSENTIALS||[];
const SOURCES=window.FISHORA_SOURCES||[];
const STORAGE='fishora_v2_data';
const BASE={schema:2,createdAt:new Date().toISOString(),settings:{theme:'light',units:'metric',level:'intermediaire',privacy:true,mainInventory:'fr',welcome:false},location:{name:'Secteur de la Marne · indicatif',lat:48.81,lon:2.50,env:'fresh',confirmed:false},inventories:[{id:'fr',name:'France / Paris',note:'Matériel stocké en France'},{id:'es',name:'Espagne',note:'Matériel stocké en Espagne'},{id:'trip',name:'Vacances / Voyage',note:'Matériel effectivement emporté'}],gear:[],plans:[],sessions:[],spots:[],fieldPacks:[],measurements:[],preferences:{species:'',technique:'',goal:'decouvrir'}};
const copy=x=>JSON.parse(JSON.stringify(x));
function load(){try{let v=JSON.parse(localStorage.getItem(STORAGE));if(v&&v.schema===2&&Array.isArray(v.inventories))return {...copy(BASE),...v,settings:{...BASE.settings,...(v.settings||{})},location:{...BASE.location,...(v.location||{})},inventories:arr(v.inventories),gear:arr(v.gear),plans:arr(v.plans),sessions:arr(v.sessions),spots:arr(v.spots),fieldPacks:arr(v.fieldPacks),measurements:arr(v.measurements)};}catch(e){console.warn('Local data unavailable:',e)}return copy(BASE)}
let db=load();
const ui={gpsWatch:null,planWeather:{},waterCandidates:{},planSpecies:{},leafletAttempted:false,leafletLoading:false,page:'dashboard',weather:null,marine:null,weatherInfo:'Aucune prévision chargée',weatherUpdated:0,map:null,atlasTab:'spots',geoResults:[],externalSpots:[],observations:[],apiBusy:false,selectedPlan:null,selectedSession:null,planMarine:{},selectedSpecies:'perche',forecastTechnique:'leurres',forecastSpecies:'',forecastAccess:'bord',planMode:'suggest',gearInv:'all',analyticsFilter:'all',mobileMode:'normal',searchTerm:'',tab:'month'};
const save=()=>{db.updatedAt=new Date().toISOString();try{localStorage.setItem(STORAGE,JSON.stringify(db));return true}catch(e){toast('Stockage saturé. Exportez une sauvegarde, puis réduisez le nombre de photos.');return false}};
const toast=t=>{const node=document.createElement('div');node.className='toast';node.textContent=t;$('toasts').appendChild(node);setTimeout(()=>node.remove(),5000)};
function locationText(){return E(db.location.name)+(db.location.confirmed?'':' · position indicative')}
function statusText(){let online=navigator.onLine;$('onlineBadge').textContent=online?'● En ligne':'◉ Hors connexion';$('onlineBadge').classList.toggle('offline',!online)}
const options=(list,sel,def='')=>list.map(x=>{let id=Array.isArray(x)?x[0]:x,v=Array.isArray(x)?x[1]:x;return `<option value="${E(id)}" ${String(sel)===String(id)?'selected':''}>${E(v)}</option>`}).join('')||def;
const sel=(name,list,value='',extra='')=>`<select name="${E(name)}" ${/\bid=/.test(extra)?'':'id="f_'+E(name)+'"'} ${extra}>${options(list,value)}</select>`;
const field=(title,name,content)=>`<div class="field"><label for="f_${E(name)}">${E(title)}</label>${content}</div>`;
const input=(name,value='',type='text',attrs='')=>`<input id="f_${E(name)}" name="${E(name)}" type="${type}" value="${E(value)}" ${attrs}>`;
const badge=(text,variant='')=>`<span class="tag ${variant}">${E(text)}</span>`;
const btn=(label,action,extras='',style='btn-outline')=>`<button type="button" class="btn btn-small ${style}" data-action="${E(action)}" ${extras}>${label}</button>`;
const panel=(title,inner,meta='',tail='')=>`<section class="panel"><div class="panel-title"><div>${meta?`<span class="over">${E(meta)}</span>`:''}<h2>${title}</h2></div>${tail}</div>${inner}</section>`;
const empty=(title,subtitle='')=>`<div class="empty"><b>${E(title)}</b>${subtitle?`<div class="secondary">${E(subtitle)}</div>`:''}</div>`;
const heading=(ey,title,sub,button='')=>`<div class="page-title"><div><div class="label-over">${E(ey)}</div><h1>${title}</h1><p>${sub}</p></div>${button}</div>`;
const sectionNames={dashboard:'Sortie',tools:'Outils',atlasdetail:'Atlas avancé',plan:'Planifier',terrain:'Terrain',atlas:'Carte et spots',forecast:'Prévisions',tactics:'Guide de pêche',gear:'Mon matériel',sessions:'Carnet de pêche',analytics:'Statistiques',organizer:'Agenda & listes',settings:'Réglages & données'};
const route=()=>Object.prototype.hasOwnProperty.call(sectionNames,location.hash.slice(1))?location.hash.slice(1):'dashboard';
const page=(p,{history=true,focus=true}={})=>{
 if(!Object.prototype.hasOwnProperty.call(sectionNames,p))return;
 if(ui.map){ui.map.remove();ui.map=null;}ui.page=p;
 if(history&&route()!==p){try{window.history.pushState(null,'',p==='dashboard'?'#accueil':'#'+p)}catch{}}
 render();
 if(focus)$('main').focus({preventScroll:true});
 window.scrollTo({top:0,behavior:'instant'});
};
function render(){
 if(typeof capMap!=='undefined'&&capMap){capMap.remove();capMap=null;}
 if(ui.map){ui.map.remove();ui.map=null;}
 document.body.dataset.theme=db.settings.theme||'light';
 document.body.dataset.view=ui.page;
 $('topDate').textContent=new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
 $('topSection').textContent=sectionNames[ui.page];
 document.title='Fishora · '+sectionNames[ui.page];
 for(const n of document.querySelectorAll('nav button[data-page]')){
  const group={plan:'dashboard',terrain:'dashboard',atlasdetail:'atlas',analytics:'sessions',tactics:'tools',organizer:'tools',settings:'tools',forecast:'tools'};const current=n.dataset.page===(group[ui.page]||ui.page);
  n.classList.toggle(n.classList.contains('nav-item')?'active':'on',current);
  if(current)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');
 }
 statusText();
 const f={dashboard:capHome,tools:capDirectory,terrain:viewTerrain,plan:viewPlan,atlas:capAtlas,atlasdetail:viewAtlas,forecast:viewForecast,tactics:viewTactics,gear:viewGear,sessions:viewSessions,analytics:viewAnalytics,organizer:viewOrganizer,settings:viewSettings};
 $('main').innerHTML=(f[ui.page]||f.dashboard)();
 if(ui.page==='atlasdetail')setTimeout(()=>{if(ui.page==='atlasdetail'&&!ui.map)initMap();},80);
 if(ui.page==='dashboard'||ui.page==='atlas')capMount();
}
let opener=null;
function modal(title,body,footer=''){
 disposeStationMap();
 const host=$('modalHost');
 if(!host.firstChild)opener=document.activeElement;
 host.innerHTML=`<div class="modal-overlay" id="modalOverlay"><section class="modal" role="dialog" aria-modal="true" aria-label="${E(title)}"><header><h2>${E(title)}</h2><button type="button" class="close" data-action="close" aria-label="Fermer">×</button></header>${body}${footer}</section></div>`;
 $('app').inert=true; document.body.classList.add('dialog-open');host.querySelector('.close')?.focus();
}
function close({focus=true}={}){
 disposeStationMap();
 $('modalHost').innerHTML=''; $('app').inert=false; document.body.classList.remove('dialog-open');
 if(focus){if(!opener?.isConnected&&opener?.dataset.action?.startsWith('stations-'))opener=document.querySelector('[data-action="'+opener.dataset.action+'"]');
  if(opener?.isConnected)opener.focus({preventScroll:true});else $('main').focus({preventScroll:true});}
 opener=null;
}
function download(filename,content,mime='application/json'){const blob=new Blob([content],{type:mime});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
function metersToMiles(km){return db.settings.units==='imperial'?`${num(km*.621371,1)} mi`:`${num(km,1)} km`}
function locationBadge(){return `<button type="button" class="btn btn-outline btn-small" data-action="choose-location">⌖ ${locationText()} · Modifier</button>`}
function dailyWeather(weather=ui.weather){let w=weather;if(!w?.hourly?.time)return[];const groups={};w.hourly.time.forEach((t,i)=>{const d=t.slice(0,10);if(!groups[d])groups[d]=[];groups[d].push(makeHour(w,i));});return Object.entries(groups).map(([date,hours])=>({date,hours,peak:hours.filter(h=>h.hour>=6&&h.hour<=21).sort((a,b)=>b.score-a.score)[0]||hours[0],avg:Math.round(hours.reduce((a,x)=>a+x.score,0)/hours.length)}))}
function makeHour(w,i){let h=w.hourly||{},t=h.time?.[i]||'',hour=Number(t.slice(11,13)),rain=DT(h.precipitation_probability?.[i]),wind=DT(h.wind_speed_10m?.[i]),temp=DT(h.temperature_2m?.[i]),pressure=DT(h.pressure_msl?.[i]);let date=t.slice(0,10),didx=w.daily?.time?.indexOf(date)??-1;let sunrise=w.daily?.sunrise?.[didx]||'',sunset=w.daily?.sunset?.[didx]||'';let rise=sunrise?Number(sunrise.slice(11,13)):null,set=sunset?Number(sunset.slice(11,13)):null;let bonus=(rise!==null&&Math.abs(hour-rise)<=2)||(set!==null&&Math.abs(hour-set)<=2)?16:0;let score=50+bonus-(wind??18)*.45-(rain??20)*.17+(pressure!==null&&pressure>=1012&&pressure<=1025?4:0);if((wind??0)>=45)score-=20;if((rain??0)>=85)score-=15;return {time:t,date,hour,wind,rain,temp,pressure,score:Math.round(clamp(score,8,89)),label:hour.toString().padStart(2,'0')+'h',sunrise,sunset};}
function risk(){const w=ui.weather;let h=w?.current||{};const wind=DT(h.wind_speed_10m),prec=DT(h.precipitation),wave=DT(ui.marine?.current?.wave_height);let labels=[];if(wind!==null&&wind>=45)labels.push('Vent fort');if(prec!==null&&prec>=5)labels.push('Précipitations marquées');if(db.location.env==='sea'&&wave!==null&&wave>=2)labels.push('Houle significative');return labels;}
function obsReliability(){if(!ui.weather)return 'Données non disponibles';return new Date()-ui.weatherUpdated>4*60*60*1000?'Prévision en cache · actualisation nécessaire':'Modèle météo · source Open-Meteo'}
function tipByEnv(){return db.location.env==='sea'?'Inspecter les courants et l’état de la mer avant le départ. Le niveau marin modélisé ne constitue pas une table de marée officielle.':'Rechercher les obstacles, les veines de courant et les variations de niveau. La température de l’eau douce n’est pas déduite de celle de l’air.'}
function cover(list,title,max=4){return arr(list).slice(0,max).map(x=>`<div class="item"><div class="item-main"><b>${E(x.name)}</b><small>${E(x.detail||'')}</small></div></div>`).join('')||empty(title)}
async function fetchJSON(url,timeout=11000){const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),timeout);try{const response=await fetch(url,{signal:ctrl.signal});if(!response.ok)throw new Error('HTTP '+response.status);const x=await response.json();if(x.error)throw new Error(x.reason||'API');return x}finally{clearTimeout(timer)}}
function locationParams(loc=db.location){return `latitude=${encodeURIComponent(loc.lat)}&longitude=${encodeURIComponent(loc.lon)}&timezone=auto`}
let weatherGeneration=0;
async function getWeather(force=false){const gen=++weatherGeneration, loc={...db.location};let lat=DT(loc.lat),lon=DT(loc.lon);if(lat===null||lon===null)return;let cacheKey='fishora_forecast_'+lat.toFixed(2)+'_'+lon.toFixed(2)+'_'+loc.env;let stored=null;try{stored=JSON.parse(localStorage.getItem(cacheKey));if(terrain&&stored)stored=terrain.relevantSnapshot({...stored,legacyKey:cacheKey},loc)}catch{}if(!force&&stored&&Date.now()-stored.time<75*60*1000){ui.apiBusy=false;ui.weather=stored.weather;ui.marine=stored.marine;ui.weatherUpdated=stored.time;ui.weatherInfo='Cache météo';if(ui.page==='forecast')render();else statusText();return}if(!navigator.onLine){ui.apiBusy=false;if(stored){ui.weather=stored.weather;ui.marine=stored.marine;ui.weatherUpdated=stored.time;ui.weatherInfo='Données archivées · hors connexion'}if(ui.page==='forecast')render();else statusText();return}
ui.apiBusy=true;let p=locationParams(loc);let base=`https://api.open-meteo.com/v1/forecast?${p}&forecast_days=16&hourly=temperature_2m,precipitation_probability,wind_speed_10m,pressure_msl,relative_humidity_2m,cloud_cover,weather_code&daily=sunrise,sunset,precipitation_sum,wind_speed_10m_max&current=temperature_2m,wind_speed_10m,precipitation,weather_code,pressure_msl`;
try{let w=await fetchJSON(base);let marine=null;if(loc.env==='sea'){try{marine=await fetchJSON(`https://marine-api.open-meteo.com/v1/marine?${p}&forecast_days=7&hourly=wave_height,wave_period,sea_surface_temperature,sea_level_height_msl,ocean_current_velocity&current=wave_height,sea_surface_temperature,ocean_current_velocity`)}catch(e){console.warn('Marine API:',e)}}if(gen!==weatherGeneration)return;ui.weather=w;ui.marine=marine;ui.weatherUpdated=Date.now();ui.weatherInfo='Prévisions Open-Meteo actualisées';try{localStorage.setItem(cacheKey,JSON.stringify({time:Date.now(),scope:{lat,lon,env:loc.env},weather:w,marine}))}catch{}}catch(e){if(gen!==weatherGeneration)return;ui.weatherInfo='Prévisions indisponibles : '+e.message;if(stored){ui.weather=stored.weather;ui.marine=stored.marine;ui.weatherUpdated=stored.time;}else{ui.weather=null;ui.marine=null;}if(force)toast('Prévisions indisponibles : vérifie le réseau ou réessaie.')}finally{if(gen===weatherGeneration){ui.apiBusy=false;if(ui.page==='forecast')render();else statusText()}}}
const hourRisk=h=>h.wind!==null&&h.wind>=45||h.rain!==null&&h.rain>85;
function forecastHint(){if(!ui.weather)return 'Activez le réseau ou choisissez un autre lieu pour charger des prévisions.';let today=dailyWeather()[0];if(!today)return'Prévisions indisponibles';return `Fenêtre indicative ${today.peak.label} · indice météo heuristique ${today.peak.score}/100. Ce score n’est pas une probabilité de capture.`}
function sourcesLabel(){return `<div class="micro">Sources : <a href="https://open-meteo.com/en/docs" target="_blank" rel="noopener">Open-Meteo</a> · ${E(obsReliability())}. Actualisé ${ui.weatherUpdated?new Date(ui.weatherUpdated).toLocaleString('fr-FR'):'—'}.</div>`}
function highlights(){const ds=dailyWeather();let best=ds.slice(0,7).sort((a,b)=>b.peak.score-a.peak.score)[0];return best?`${niceDate(best.date,{weekday:'long',day:'numeric',month:'short'})} à ${best.peak.label} · indice ${best.peak.score}/100`:'Aucune prévision disponible'}
function viewDashboard(){
 const all=arr(db.sessions),caps=all.flatMap(s=>arr(s.catches)),next=arr(db.plans).filter(p=>p.endDate>=isoDay()).sort((a,b)=>a.startDate.localeCompare(b.startDate));
 const active=all.find(s=>s.status==='active'), days=dailyWeather(), safeLocation=db.location.confirmed, first=next[0];
 const cards=[
  ['01','Préparer une sortie','Dates, créneaux, matériel à emporter.','plan',''],
  ['02','Explorer un secteur','Carte, postes et espèces signalées.','terrain','scout'],
  ['03','Pêcher sur place','Conditions, montages et fiche hors ligne.','terrain','now']
 ];
 const board=(label,action,text)=>`<button type="button" class="board-link" data-page="${action}"><b>${label}</b><small>${text}</small><span aria-hidden="true">→</span></button>`;
 const current=`<div class="harbor-weather"><div><small>Vent</small><b>${safeLocation&&ui.weather?num(ui.weather.current?.wind_speed_10m)+' <small>km/h</small>':'—'}</b></div><div><small>Air</small><b>${safeLocation&&ui.weather?num(ui.weather.current?.temperature_2m,1)+' <small>°C</small>':'—'}</b></div></div>`;
 return `<div class="home-stack">
 <section class="harbor field-banner">
  <div class="harbor-copy"><p class="harbor-index"><span></span> CARNET DE BORD</p><h1>Cap sur l’eau.</h1><p>Prépare ta sortie, repère ton spot et garde l’essentiel sous la main, même sans réseau.</p>
   <div class="hero-actions"><button type="button" class="btn btn-harbor" data-page="terrain" data-terrain-mode="now">Ouvrir le mode terrain <span aria-hidden="true">→</span></button><button type="button" class="btn harbor-quiet" data-action="choose-location">⌖ ${safeLocation?'Changer de secteur':'Choisir mon secteur'}</button></div>
  </div><span class="harbor-stamp" aria-hidden="true">N<br>⌖<br>CARTE D’ILLUSTRATION</span>
 </section>
 ${active?`<div class="notice active-session underway"><div><span class="over">SORTIE EN COURS</span><b>${E(active.name)}</b></div>${btn('Reprendre','open-session',`data-id="${E(active.id)}"`,'btn-primary')}</div>`:''}
 ${safeLocation&&risk().length?`<div class="notice danger"><b>Prudence météo :</b> ${E(risk().join(' · '))}. Vérifie les bulletins locaux officiels.</div>`:''}
 <section aria-labelledby="mission-title"><div class="board-title"><div><span class="over">01 / À TOI DE JOUER</span><h2 id="mission-title">Où en es-tu ?</h2></div></div>
  <div class="mission-grid">${cards.map(([n,title,desc,p,mode])=>`<button type="button" class="mission-card" data-page="${p}"${mode?' data-terrain-mode="'+mode+'"':''}><span class="mission-num">${n}</span><span class="mission-arrow" aria-hidden="true">→</span><b>${title}</b><small>${desc}</small></button>`).join('')}</div>
 </section>
 <div class="harbor-board">
  ${panel('Conditions du secteur',`<div class="flow-list"><button type="button" class="board-place" data-action="choose-location">⌖ ${safeLocation?locationText():'Aucun secteur confirmé'} <span aria-hidden="true">›</span></button>${current}
   <p class="secondary">${safeLocation?(ui.weather?E(obsReliability()):E(ui.weatherInfo)):'Choisis un secteur pour afficher des conditions utiles.'}</p>
   ${safeLocation&&days.length?`<div class="horizontal-scroll">${days.slice(0,7).map(d=>`<div class="daycard"><small>${niceDate(d.date,{weekday:'short',day:'numeric'})}</small><b>${d.peak.label}</b></div>`).join('')}</div><p class="micro">Horaires indicatifs, pas une prévision de prises. ${E(tipByEnv())}</p>`:''}</div>`,'02 / MÉTÉO',btn('Prévisions','open-forecast'))}
  ${panel('Prochaine sortie',first?`<div class="departure"><span class="over">${niceDate(first.startDate,{weekday:'long',day:'numeric',month:'long'})}</span><h3>${E(first.name)}</h3><p>${E(first.place||db.location.name)}</p>${btn('Voir le plan','open-plan',`data-id="${E(first.id)}"`,'btn-primary')}</div>`: `<div class="departure"><h3>Rien au calendrier</h3><p>Choisis tes dates ou compare les créneaux avant de partir.</p><button type="button" class="btn btn-primary" data-page="plan">Préparer une sortie</button></div>`, '03 / AGENDA',btn('Voir l’agenda','goto-organizer'))}
 </div>
 <section aria-labelledby="library-title"><div class="board-title"><div><span class="over">04 / MES REPÈRES</span><h2 id="library-title">Tout retrouver</h2></div></div><div class="board-links">${board('Carte & spots','atlas',db.spots.length+' spot(s) enregistré(s)')+board('Guide de pêche','tactics','Espèces, montages et appâts')+board('Mon matériel','gear',db.inventories.length+' inventaire(s)')+board('Mon carnet','sessions',all.length+' sortie(s) · '+caps.length+' capture(s)')+board('Statistiques','analytics','Relire mes sorties')+board('Données & sauvegarde','settings','Conservées sur cet appareil')}</div></section>
 </div>`;
}
// === FISHORA V2.1 — VERIFIED-INPUT SLOT SELECTION / FISH WINDOW ENGINE ===
const FTECH=[['','FISHORA choisit la technique'],['leurres','Leurres'],['appats','Appâts naturels'],['mouche','Mouche']];
const FACCES=[['bord','Du bord'],['bateau','Bateau / kayak']];
const TERRAIN=[['unknown','Milieu non décrit'],['river','Rivière / fleuve'],['lake','Lac / étang'],['coast','Côte / plage'],['harbor','Port / jetée'],['offshore','Pleine mer']];
function fishGlyphs(v,showValue=true){if(v===null||v===undefined)return '<span class="fish-unknown" title="Prévision non disponible">—</span>';let n=clamp(Math.round(v/20),1,5);return `<span class="fish-rating" role="img" aria-label="${n} poissons sur 5, indice de conditions, pas de captures prévues" title="${n}/5 · indicateur des conditions, pas du nombre de poissons capturés"><span class="fish-filled">${'🐟'.repeat(n)}</span><span class="fish-unfilled">${'◇'.repeat(5-n)}</span></span>${showValue?` <small class="fish-score">${Math.round(v)}/100</small>`:''}`}
function speciesCompatible(env,tech='',access='bord'){return cat.filter(x=>x.env===env && (!tech||x.tech.includes(tech)) && (access!=='bord'||x.tech.includes('bord')||(!x.tech.includes('bateau'))));}
function assessTechnique(p){let sp=cat.find(x=>x.id===p.species),env=p.env||'fresh',tech=p.technique||'',access=p.access||((tech==='bateau'||tech==='bord')?tech:'bord');let problems=[];
 if(sp&&sp.env!==env)problems.push(`${sp.name} : fiche ${sp.env==='sea'?'marine':'eau douce'}, différente du milieu choisi.`);
 if(sp&&tech&&tech!=='bord'&&tech!=='bateau'&&!sp.tech.includes(tech))problems.push(`${sp.name} : la technique « ${tech} » n'est pas référencée dans la fiche ; changer de technique ou d'espèce.`);
 if(sp&&access==='bord'&&sp.tech.includes('bateau')&&!sp.tech.includes('bord')&&sp.id!=='sandre'&&sp.id!=='brochet')problems.push(`${sp.name} : accès depuis le bord non documenté pour cette approche dans le référentiel.`);
 if(access==='bateau'&&env==='fresh')problems.push('Navigation / mise à l’eau : vérifier que la navigation est autorisée sur ce plan d’eau.');
 return {sp,access,problems,choices:speciesCompatible(env,tech,access)};}
function fishWindow(hour,p,marine=null){if(!hour||hour.wind===null||hour.rain===null)return null;let score=hour.score;
 const tech=p?.technique||'',env=p?.env||db.location.env,access=p?.access||'bord';
 if(tech==='mouche'){score+=(hour.wind<=12?11:hour.wind>25?-20:-4);score+=(hour.hour>=6&&hour.hour<=10?5:0)}
 else if(tech==='leurres'){score+=(hour.hour>=5&&hour.hour<=9||hour.hour>=17&&hour.hour<=21?7:0)}
 else if(tech==='appats'){score+=(hour.wind<22?4:-4)}
 if(env==='sea'){if(marine?.hourly?.time?.length){let ix=marine.hourly.time.indexOf(hour.time),wave=ix>=0?DT(marine.hourly.wave_height?.[ix]):null;if(wave!==null){score-=wave*6;if(access==='bateau'&&wave>=1.8)score-=28}}
 if(access==='bateau'&&hour.wind>=28)score-=25;
 }else if(access==='bateau'&&hour.wind>=25)score-=20;
 if(hour.wind>=45||hour.rain>=85)score-=24;
 // General heuristics only; cannot measure local fish numbers, tidal phase, presence or regulations.
 return Math.round(clamp(score,5,95));}
function slotCandidateHours(p){let days=dailyWeather(planWeatherData(p)),out=[];for(let d of days){if(d.date<p.startDate||d.date>p.endDate)continue;if(p.mode==='fixed'&&arr(p.fixedDays).length&&!p.fixedDays.includes(d.date))continue;
  if(p.mode==='fixed'&&!arr(p.fixedDays).length&&d.date!==p.startDate)continue;
  for(let h of d.hours){if(h.hour<Number(p.startHour.slice(0,2))||h.hour>=Number(p.endHour.slice(0,2)))continue;
   let score=fishWindow(h,p,Math.abs(p.lat-db.location.lat)<.04&&Math.abs(p.lon-db.location.lon)<.04?ui.marine:(ui.planMarine[p.id]||null));
   if(score!==null)out.push({...h,fishScore:score});}}
 return out.sort((a,b)=>b.fishScore-a.fishScore);}
function planProposals(p){let h=slotCandidateHours(p),map=new Map();for(let x of h){if(!map.has(x.date))map.set(x.date,x);}return Array.from(map.values()).sort((a,b)=>b.fishScore-a.fishScore).slice(0,12);}
function recommendedSpecies(p){let opts=assessTechnique(p).choices;if(p.species){let sp=cat.find(x=>x.id===p.species);return sp?[sp]:opts.slice(0,3)}const observed=ui.planSpecies[p.id];if(observed?.length){let ids=new Set(observed.map(x=>x.id));let matches=opts.filter(x=>ids.has(x.id));return [...matches,...opts.filter(x=>!ids.has(x.id))].slice(0,4)}return opts.slice(0,4)}
async function fetchPlanSpecies(p){if(!navigator.onLine)throw Error('Connexion nécessaire pour les observations locales.');const q=`https://api.inaturalist.org/v1/observations/species_counts?lat=${encodeURIComponent(p.lat)}&lng=${encodeURIComponent(p.lon)}&radius=25&taxon_id=47178&per_page=100&quality_grade=research`;
 const result=await fetchJSON(q,15000);const match=arr(result.results).map(x=>{let tax=x.taxon||{},sp=cat.find(t=>t.latin.toLowerCase()===String(tax.name||'').toLowerCase()&&t.env===p.env);return sp?{id:sp.id,name:sp.name,latin:sp.latin,count:Number(x.count)||0}:null}).filter(Boolean).sort((a,b)=>b.count-a.count);
 ui.planSpecies[p.id]=match;render()}
function planSpeciesPanel(p){const obs=ui.planSpecies[p.id];return `<div class="mt">${btn('Chercher les espèces observées dans ce secteur','find-plan-species',`data-id="${E(p.id)}"`,'btn-soft')}${obs?`<div class="mt"><p class="micro">iNaturalist : observations historiques rapportées à 25 km, correspondances avec le catalogue de FISHORA. Aucun signalement ne confirme la présence aujourd'hui, l'abondance ou la pêche autorisée.</p>${obs.length?`<div class="list">${obs.slice(0,8).map(x=>`<div class="item"><div class="item-main"><b>${E(x.name)}</b><small>${E(x.latin)} · ${x.count} observation(s) documentée(s)</small></div></div>`).join('')}</div>`:empty('Aucune espèce du catalogue vérifiée dans ce jeu de données','Ce résultat ne signifie pas qu’aucun poisson n’est présent.')}</div>`:''}</div>`}

function proposedSpots(p){return db.spots.filter(s=>Number.isFinite(+s.lat)&&Number.isFinite(+s.lon)&&(!s.env||s.env===p.env)&&(!s.access||s.access==='both'||s.access==='unknown'||s.access===(p.access||'bord'))).map(s=>({...s,km:gpsDistance({lat:p.lat,lon:p.lon},s)})).filter(s=>s.km<=25).sort((a,b)=>a.km-b.km).slice(0,8)}
function defaultSlotSpot(p){return null} // Never silently select an unverified spot.
function defaultWindow(h,p,spot=null){let start=h.time.slice(11,16),duration=Math.min(2,Number(p.endHour.slice(0,2))-h.hour);duration=duration>0?duration:1;let end=String(Math.min(23,h.hour+duration)).padStart(2,'0')+':00';return {id:uid(),date:h.date,startHour:start,endHour:end,spotId:spot?.id||'',place:spot?.name||p.place,lat:spot?.lat??p.lat,lon:spot?.lon??p.lon,technique:p.technique||'',species:p.species||'',access:p.access||'bord',score:h.fishScore,forecastTime:h.time,confirmedAt:new Date().toISOString()};}
function planSlotRows(p){return arr(p.confirmedSlots).slice().sort((a,b)=>(a.date+a.startHour).localeCompare(b.date+b.startHour)).map(x=>`<div class="slot-row"><div class="slot-date"><b>${niceDate(x.date,{weekday:'long',day:'numeric',month:'short'})} · ${E(x.startHour)}–${E(x.endHour)}</b><small>${E(x.place||p.place)} · ${E(x.technique||'Technique à choisir')} · ${E(x.access==='bateau'?'Bateau / kayak':'Du bord')}</small></div><div class="slot-actions">${fishGlyphs(x.score,false)} ${btn('Ajuster','edit-slot',`data-id="${E(p.id)}" data-slot="${E(x.id)}"`)}${btn('Itinéraire','navigate-slot',`data-id="${E(p.id)}" data-slot="${E(x.id)}"`)}${btn('Retirer','remove-slot',`data-id="${E(p.id)}" data-slot="${E(x.id)}"`,'btn-danger')}</div></div>`).join('')}
function windowsPanel(p){let recs=planProposals(p),confirmed=arr(p.confirmedSlots);const msg=p.mode==='fixed'?'Créneaux évalués uniquement sur les jours et heures que vous imposez.':'Choisissez les journées et heures que vous préférez, puis validez-les dans l’agenda.';
 return `<div class="stack"><div class="notice neutral"><b>${E(msg)}</b><p class="micro no-margin">Notation 🐟 : qualité relative des conditions météorologiques et adéquation à la technique. Elle ne mesure ni l'abondance des poissons ni une chance de capture. Horaires locaux fournis par le modèle.</p></div>
 <div class="section-head"><h3>1. Créneaux proposés</h3></div>${recs.length?`<div class="window-proposals">${recs.map(x=>`<div class="proposal"><div><b>${niceDate(x.date,{weekday:'long',day:'numeric',month:'short'})}</b><small>${E(x.label)} · Vent ${num(x.wind)} km/h · Pluie ${num(x.rain)} %</small></div><div>${fishGlyphs(x.fishScore)}<button class="btn btn-primary btn-small" data-action="retain-slot" data-id="${E(p.id)}" data-time="${E(x.time)}">+ Retenir</button></div></div>`).join('')}</div>`:empty('Pas de créneau vérifiable dans ces dates','Prévisions Open-Meteo limitées à leur horizon ; changez les dates ou réessayez en ligne.')}
 <div class="section-head"><h3>2. Créneaux que vous avez retenus (${confirmed.length})</h3></div>${confirmed.length?`<div class="confirmed-slots">${planSlotRows(p)}</div><p class="micro">Les créneaux retenus sont enregistrés localement et modifiables. Seuls eux seront exportés au calendrier.</p>`:empty('Aucun créneau retenu','Touchez « Retenir » sur un créneau proposé, ou créez un créneau manuel si les prévisions ne sont pas encore disponibles.')}
 <div class="between wrap">${btn('+ Ajouter une date et heure manuellement','manual-slot',`data-id="${E(p.id)}"`)}${btn('Exporter mes choix vers l’agenda','calendar',`data-id="${E(p.id)}"`,'btn-primary')}</div></div>`}
function slotEditor(p,slot=null){let day=slot?.date||p.startDate,spots=proposedSpots(p),option=spots.map(s=>[s.id,s.name+' · '+num(s.km,1)+' km · spot personnel']);return `<form data-form="save-slot" class="stack"><input type="hidden" name="planId" value="${E(p.id)}"><input type="hidden" name="slotId" value="${E(slot?.id||'')}"><div class="form-row">${field('Date choisie','date',input('date',day,'date',`min="${E(p.startDate)}" max="${E(p.endDate)}" required`))}${field('Spot / secteur','spotId',sel('spotId',[['','Destination du voyage'],...option],slot?.spotId||''))}</div><div class="form-row">${field('Début','startHour',input('startHour',slot?.startHour||p.startHour,'time','required'))}${field('Fin','endHour',input('endHour',slot?.endHour||p.endHour,'time','required'))}</div><div class="form-row">${field('Technique','technique',sel('technique',FTECH,slot?.technique||p.technique||''))}${field('Accès','access',sel('access',FACCES,slot?.access||p.access||'bord'))}</div><p class="notice neutral">Saisissez votre décision : FISHORA conserve vos dates, y compris au-delà de l'horizon météo. La note indicative n'est disponible que si les prévisions couvrent le jour retenu. Les spots affichés proviennent exclusivement de votre atlas personnel, pas d'une estimation de population.</p><button class="btn btn-primary" type="submit">Enregistrer ce créneau retenu</button></form>`}
function techniqueRecommendation(p){let a=assessTechnique(p),targets=recommendedSpecies(p),base=a.sp&&a.sp.env===p.env?a.sp:targets[0]||null;return `<div class="stack">${a.problems.length?`<div class="notice warn"><b>Attention : pratique ou espèce à reconsidérer</b><p>${E(a.problems.join(' '))}</p><p class="micro">FISHORA ne confirme pas qu'une espèce est présente localement. Vérifiez l'autorisation de pêche et l'accès.</p></div>`:`<div class="notice"><b>Compatibilité théorique</b> : ${E(p.technique||'technique à choisir')} · ${E(p.env==='sea'?'Mer':'Eau douce')} · ${E(a.access==='bateau'?'Bateau / kayak':'Du bord')}. Les espèces locales doivent être confirmées.</div>`}
 ${base?`<div class="rig-card"><div class="over">MONTAGE CONSEILLÉ · RÉFÉRENTIEL TECHNIQUE</div><h3>${E(base.name)} · ${E(base.rig)}</h3><div class="grid two"><div class="bubble"><b>Leurre / appât</b><p>${E(base.bait)}</p></div><div class="bubble"><b>Ligne / profondeur</b><p>${E(base.line)} · ${E(base.depth)}</p></div></div><p class="secondary">${E(base.approach)}</p><small>${E(base.care)}</small></div>`:'<div class="notice warn">Aucune technique/espèce compatible dans le référentiel : modifier le milieu ou la technique.</div>'}
 ${!p.species&&targets.length?`<p class="secondary">Espèces compatibles avec la pratique choisie (présence locale non vérifiée) : ${E(targets.map(x=>x.name).join(' · '))}.</p>`:''}${planSpeciesPanel(p)}
 </div>`}
function waterCandidatePanel(p){let sites=ui.waterCandidates[p.id];if(!sites)return `<div class="mt">${btn('Rechercher les lieux d’eau cartographiés','find-plan-water',`data-id="${E(p.id)}"`,'btn-soft')}</div><p class="micro">Recherche libre OpenStreetMap : aucun site n’est garanti pêchable ni accessible. Les lieux répertoriés ne constituent pas une preuve de présence de poissons.</p>`;
 return `<div class="mt"><b>Lieux géographiques documentés près de la destination</b><div class="list mt">${sites.length?sites.map((s,i)=>`<div class="item"><div class="item-main"><b>${E(s.name)}</b><small>${E(s.kind)} · ${num(s.km,1)} km · OSM · accès et réglementation à contrôler · <a href="https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=15/${s.lat}/${s.lon}" target="_blank" rel="noopener noreferrer">Vérifier la carte ↗</a></small></div>${btn('Examiner / ajouter','save-plan-water',`data-id="${E(p.id)}" data-index="${i}"`,'btn-soft')}</div>`).join(''):empty('Aucun lieu cartographié trouvé à proximité','Vérifie la destination ou recherche manuellement dans l’atlas.')}</div>${btn('Rafraîchir la recherche','find-plan-water',`data-id="${E(p.id)}"`,'btn-soft')}</div>`}
async function fetchOsm(q){
 let last;
 for(const host of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']){
  try{const x=await fetchJSON(host+'?data='+encodeURIComponent(q),11500);
   if(!Array.isArray(x?.elements)||x.remark)throw Error('Réponse de carte incomplète.');
   return x;
  }catch(e){last=e}
 }
 throw last||Error('Service cartographique indisponible.');
}
async function fetchPlanWater(p){if(!navigator.onLine)throw Error('Connexion Internet nécessaire pour rechercher des lieux.');if(!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lon)))throw Error('Coordonnées du séjour non valides.');const lat=Number(p.lat),lon=Number(p.lon),q=p.env==='sea'?`[out:json][timeout:15];(nwr(around:15000,${lat},${lon})["natural"="beach"]["name"];nwr(around:15000,${lat},${lon})["leisure"="marina"]["name"];nwr(around:15000,${lat},${lon})["waterway"="dock"]["name"];);out center 35;`:`[out:json][timeout:15];(nwr(around:18000,${lat},${lon})["waterway"="river"]["name"];nwr(around:18000,${lat},${lon})["natural"="water"]["name"];nwr(around:18000,${lat},${lon})["waterway"="canal"]["name"];);out center 35;`;
 const r=await fetchOsm(q);
 const done=new Set();ui.waterCandidates[p.id]=arr(r.elements).map(x=>{let ll=x.center||x;let kind=x.tags?.waterway?'Cours d’eau / canal':x.tags?.natural==='beach'?'Plage':x.tags?.leisure?'Port / marina':'Plan d’eau';return {osm:x.type+'/'+x.id,name:x.tags?.name||'Lieu sans nom',lat:Number(ll.lat),lon:Number(ll.lon),kind,km:gpsDistance({lat,lon},{lat:Number(ll.lat),lon:Number(ll.lon)})}}).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&x.km<=20&&x.name).sort((a,b)=>a.km-b.km).filter(x=>{let k=x.name.toLowerCase().trim()+'_'+Math.round(x.lat*100)/100+'_'+Math.round(x.lon*100)/100;if(done.has(k))return false;done.add(k);return true}).slice(0,12);render();}
function suggestedSpotsPanel(p){let spots=proposedSpots(p);return `${spots.length?`<div class="list">${spots.map(s=>`<div class="item"><div class="item-main"><b>${E(s.name)}</b><small>${num(s.km,1)} km de la destination · ${E(s.terrain||'Milieu non précisé')} · ${E(s.access||'accès non précisé')}</small></div>${badge('Spot enregistré','tag-neutral')}</div>`).join('')}</div>`:empty('Aucun spot personnel documenté à proximité','Ajoutez des spots GPS dans l’atlas, avec milieu et accès ; FISHORA ne fabrique pas de bons endroits à partir de la météo seule.')}
 <p class="micro">Ordre = proximité + compatibilité déclarée, pas un classement de poissons présents. Les horaires météo du plan décrivent la destination, pas la micro-météo de chaque spot.</p>${waterCandidatePanel(p)}${btn('Explorer et ajouter des spots','goto-atlas')}`}

function selectInventories(selected){return `<div class="multi-grid">${db.inventories.map(inv=>`<label class="checkline"><input type="checkbox" name="invIds" value="${E(inv.id)}" ${arr(selected).includes(inv.id)?'checked':''}><span>${E(inv.name)}</span></label>`).join('')}</div>`}
function placeInfo(){return `<div class="notice neutral"><b>Zone actuelle :</b> ${locationText()} · ${num(db.location.lat,4)}, ${num(db.location.lon,4)}. <button class="link-btn" data-action="choose-location">Changer de lieu</button></div>`}
function setPlanLocation(form,loc){
 const put=(key,val)=>{const node=form.querySelector(`[name="${key}"]`);if(node)node.value=String(val??'')};
 put('place',loc.name);put('lat',loc.lat);put('lon',loc.lon);
 put('locationConfirmed','1');put('locationSource',loc.source||'city');
 put('city',loc.city||'');put('country',loc.country||'');
 const status=form.querySelector('#planLocationStatus');
 if(status)status.innerHTML=`<b>✓ Destination confirmée :</b> ${E(loc.name)} <span class="micro">· Coordonnées calculées automatiquement, aucune saisie GPS nécessaire.</span>`;
}
function unsetPlanLocation(form){
 if(!form)return;
 for(const name of ['place','lat','lon']){let node=form.querySelector(`[name="${name}"]`);if(node)node.value=''}
 form.querySelector('[name="locationConfirmed"]').value='0';
 form.querySelector('[name="locationSource"]').value='';
 const status=form.querySelector('#planLocationStatus');if(status)status.innerHTML='<b>Destination à confirmer.</b> Recherchez la ville puis sélectionnez un résultat, ou utilisez votre GPS.';
 const choices=form.querySelector('#planGeoResults');if(choices)choices.innerHTML='';
}
function planTemplate(p){let mode=p?.mode||ui.planMode,env=p?.env||db.location.env;
 let existing=!!p&&Number.isFinite(DT(p.lat))&&Number.isFinite(DT(p.lon));
 let named=p?.locationSource==='gps';
 let city=p?.city??(named?'':String(p?.place||'').split(' · ')[0]);
 let country=p?.country??(named?'':String(p?.place||'').split(' · ').slice(-1)[0]);
 return `<form id="planForm" data-form="save-plan" class="stack">
${field('Nom du séjour ou sortie','name',input('name',p?.name||'Séjour pêche '+niceDate(isoDay()),'text','required maxlength="90"'))}
<div class="form-row">${field('Je cherche…','mode',sel('mode',[['suggest','Les meilleurs jours dans mes vacances'],['fixed','La meilleure pêche sur mes dates fixées']],mode))}${field('Milieu','env',sel('env',[['fresh','Eau douce'],['sea','Mer & océan']],env))}</div>
<div class="form-row">${field('Début de séjour','startDate',input('startDate',p?.startDate||isoDay(),'date','required'))}${field('Fin de séjour','endDate',input('endDate',p?.endDate||isoDay(new Date(Date.now()+6*86400000)),'date','required'))}</div>
<div class="form-row">${field('Horaires possibles · de','startHour',input('startHour',p?.startHour||'05:00','time','required'))}${field('À','endHour',input('endHour',p?.endHour||'22:00','time','required'))}</div>
<div class="form-row">${field('Espèce ciblée','species',sel('species',[['','FISHORA me conseille'],...cat.filter(x=>x.env===env).map(x=>[x.id,x.name])],p?.species||''))}${field('Technique souhaitée','technique',sel('technique',FTECH,p?.technique||''))}</div>
${field('Je pêche…','access',sel('access',FACCES,p?.access||'bord'))}
${field('Jours imposés (si dates précises)','fixedDays',input('fixedDays',arr(p?.fixedDays).join(', '),'text','placeholder="AAAA-MM-JJ, AAAA-MM-JJ"'))}<p class="micro">Facultatif : plusieurs jours séparés par des virgules. Tu choisiras toujours les créneaux ajoutés à ton agenda.</p>
<div class="destination-picker">
 <div class="between wrap"><div><b>Destination de pêche</b><p class="secondary no-margin">Indique une ville et un pays, ou autorise la localisation de ton appareil. Aucune coordonnée à saisir.</p></div></div>
 <div class="form-row">${field('Ville ou commune','city',input('city',city,'search','autocomplete="address-level2" placeholder="Ex. Alicante, Paris, Montréal"'))}${field('Pays','country',input('country',country,'text','autocomplete="country-name" placeholder="Ex. Espagne, France, Canada"'))}</div>
 <div class="quickbar plan-geo-actions"><button type="button" class="btn btn-primary" data-action="search-plan-destination">⌕ Trouver ma ville</button><button type="button" class="btn btn-soft" data-action="plan-geolocate">⌖ Utiliser ma position GPS</button></div>
 <div id="planLocationStatus" class="notice ${existing?'neutral':'warn'}" role="status" aria-live="polite">${existing?`<b>✓ Destination enregistrée :</b> ${E(p.place)}. Vous pouvez la conserver ou choisir une autre ville.`:'<b>Choisis une destination.</b> La localisation sera calculée automatiquement après sélection du lieu ou autorisation GPS.'}</div>
 <div id="planGeoResults" class="list" aria-live="polite"></div>
 <input type="hidden" name="place" value="${E(existing?p.place:'')}">
 <input type="hidden" name="lat" value="${existing?E(p.lat):''}"><input type="hidden" name="lon" value="${existing?E(p.lon):''}">
 <input type="hidden" name="locationConfirmed" value="${existing?'1':'0'}"><input type="hidden" name="locationSource" value="${E(p?.locationSource||'')}">
</div>
<div class="stack"><b>Matériel accessible pendant cette sortie</b><p class="secondary no-margin">Choisis uniquement les inventaires présents sur place ou effectivement emportés.</p>${selectInventories(p?.invIds?.length?p.invIds:[db.settings.mainInventory||'fr'])}</div>
${field('Notes / préférences','notes',`<textarea name="notes" id="f_notes" maxlength="1500" placeholder="Ex. pêche du bord, journées jeudi et samedi, accès à pied…">${E(p?.notes||'')}</textarea>`)}
<div class="between wrap"><span class="micro">Les points d'eau à proximité sont recherchés après la confirmation du séjour, sans garantie de pêche autorisée.</span><button class="btn btn-primary" type="submit">${p?'Actualiser mon voyage':'Analyser mon voyage'} →</button></div>
<input type="hidden" name="id" value="${E(p?.id||'')}"></form>`}
function planWeatherData(p){if(p.lat===null||p.lon===null||p.lat===undefined||p.lon===undefined)return null;let same=p.env===db.location.env&&Math.abs(Number(p.lat)-db.location.lat)<.005&&Math.abs(Number(p.lon)-db.location.lon)<.005;return same?ui.weather:ui.planWeather[p.id]||null}
async function fetchPlanWeather(p){if(!p||p.lat===null||p.lon===null||p.lat===undefined||p.lon===undefined)return;let same=p.env===db.location.env&&Math.abs(Number(p.lat)-db.location.lat)<.005&&Math.abs(Number(p.lon)-db.location.lon)<.005;if(same){if(!ui.weather)await getWeather();return}let key='fishora_forecast_'+Number(p.lat).toFixed(2)+'_'+Number(p.lon).toFixed(2)+'_'+p.env;let stored;try{stored=JSON.parse(localStorage.getItem(key))}catch{}if(stored&&Date.now()-stored.time<75*60*1000){ui.planWeather[p.id]=stored.weather;ui.planMarine[p.id]=stored.marine||null;render();return}if(!navigator.onLine){if(stored){ui.planWeather[p.id]=stored.weather;ui.planMarine[p.id]=stored.marine||null;render()}return}try{let params='latitude='+encodeURIComponent(p.lat)+'&longitude='+encodeURIComponent(p.lon)+'&timezone=auto';let weather=await fetchJSON('https://api.open-meteo.com/v1/forecast?'+params+'&forecast_days=16&hourly=temperature_2m,precipitation_probability,wind_speed_10m,pressure_msl,relative_humidity_2m,cloud_cover,weather_code&daily=sunrise,sunset');let marine=null;if(p.env==='sea'){try{marine=await fetchJSON('https://marine-api.open-meteo.com/v1/marine?'+params+'&forecast_days=7&hourly=wave_height,wave_period,sea_surface_temperature&current=wave_height,sea_surface_temperature')}catch(e){console.warn('Marine plan unavailable:',e.message)}}ui.planWeather[p.id]=weather;ui.planMarine[p.id]=marine;try{localStorage.setItem(key,JSON.stringify({time:Date.now(),scope:{lat:Number(p.lat),lon:Number(p.lon),env:p.env},weather,marine}))}catch{}render()}catch(e){if(stored){ui.planWeather[p.id]=stored.weather;ui.planMarine[p.id]=stored.marine||null;render()}else toast('Prévisions de cette destination non disponibles.')}}
function findBest(p){return slotCandidateHours(p)[0]||null}
function materialPlan(p){let ids=arr(p.invIds);let items=db.gear.filter(g=>ids.includes(g.inventoryId)&&(+g.qty||0)>0),away=db.gear.filter(g=>!ids.includes(g.inventoryId)&&(+g.qty||0)>0);let reqs=essentials.map(x=>({...x}));let technique=p.technique||'',access=p.access||'bord';
 if(technique==='leurres')reqs=reqs.map(x=>x.type==='Leurre / Appât'?{...x,name:'Leurres adaptés à la technique',match:['Leurre']}:x);
 if(technique==='appats')reqs=reqs.map(x=>x.type==='Leurre / Appât'?{...x,name:'Appâts naturels adaptés',match:['Appât']}:x);
 if(technique==='mouche')reqs=reqs.map(x=>x.type==='Leurre / Appât'?{...x,name:'Mouches / imitations (à confirmer)',match:['Leurre','Appât']}:x);
 if(access==='bateau')reqs.push({name:'Sécurité nautique / gilet adapté',type:'Sécurité',match:['Sécurité'],required:true});
 return reqs.map(req=>{let match=items.filter(g=>req.match.includes(g.type)),other=away.filter(g=>req.match.includes(g.type));let status=match.length?'available':other.length?'bring':'missing';let item=match.length?match.map(g=>g.name).join(', '):other.map(g=>g.name+' · '+invName(g.inventoryId)).join(', ');return {...req,status,item}})}
function planSummary(p){let best=findBest(p),mat=materialPlan(p),missing=mat.filter(m=>m.status==='missing'),bring=mat.filter(m=>m.status==='bring');let invs=arr(p.invIds).map(id=>db.inventories.find(v=>v.id===id)?.name).filter(Boolean);return `<div class="stack">
<div class="notice ${best?'':'warn'}"><b>${p.mode==='fixed'?'Dates imposées':'Période libre'} :</b> ${niceDate(p.startDate)} au ${niceDate(p.endDate)} · ${E(p.startHour)}–${E(p.endHour)}. ${best?'Meilleur créneau météorologique évalué : '+niceDate(best.date)+' à '+best.label:'Météo non disponible sur ces dates.'} ${best?fishGlyphs(best.fishScore):''}<p class="micro">Notations calculées sur les prévisions et ta pratique, pas sur la quantité de poissons présents.</p></div>
${panel('Choisir mes dates et horaires',windowsPanel(p),'PROPOSITIONS → SÉLECTION → AGENDA')}
<div class="grid two">${panel('Quel lieu retenir ?',suggestedSpotsPanel(p),'SPOTS PERSONNELS À PROXIMITÉ')}${panel('Quelle pêche et quel montage ?',techniqueRecommendation(p),'CONSEIL CONTEXTUEL')}</div>
${panel('Contrôle de mon matériel',`<p class="secondary">Inventaires : ${E(invs.join(' + ')||'Aucun')}. Priorité à l’existant, sans considérer le matériel laissé ailleurs.</p><div class="table-wrap"><table class="table"><thead><tr><th>Besoin</th><th>Référencé</th><th>Statut</th></tr></thead><tbody>${mat.map(m=>`<tr><td>${E(m.name)}</td><td>${m.item?E(m.item):'Non référencé'}</td><td>${m.status==='available'?badge('Disponible'):m.status==='bring'?badge('À emporter','tag-warn'):badge('À compléter','tag-warn')}</td></tr>`).join('')}</tbody></table></div>
${bring.length?`<div class="notice neutral mt"><b>À emporter depuis un autre lieu :</b> ${E(bring.map(x=>x.name).join(', '))}.</div>`:''}${missing.length?`<div class="notice warn mt"><b>Non recensé dans tes stocks :</b> ${E(missing.map(x=>x.name).join(', '))}. Vérifier, emprunter ou acheter seulement si nécessaire.</div>`:''}<p class="micro">Contrôle par catégories. La puissance, la taille, l'état et la compatibilité détaillée du matériel restent à vérifier.</p><div class="quickbar">${btn('Préparer mon sac','packing',`data-id="${E(p.id)}"`)}${btn('Copier les manquants','copy-missing',`data-id="${E(p.id)}"`)}${btn('Ouvrir l’itinéraire','navigate',`data-id="${E(p.id)}"`)}</div>`,'INVENTAIRES RÉELS')}
<div class="between wrap">${btn('Démarrer ma sortie','start-plan',`data-id="${E(p.id)}"`,'btn-primary')}${btn('Agenda (créneaux retenus)','calendar',`data-id="${E(p.id)}"`)}</div></div>`}
function viewPlan(){let plans=[...db.plans].sort((a,b)=>b.startDate.localeCompare(a.startDate)),active=plans.find(x=>x.id===ui.selectedPlan),w=active?planProposals(active):[];return `${heading('PLANIFICATEUR · VACANCES','Préparer une sortie','Indique ton séjour, choisis les propositions, valide les horaires et prépare le matériel réellement sur place.',`<div class="quickbar">${btn('+ Nouveau voyage','new-plan','','btn-primary')}${btn('Mes événements','goto-organizer')}</div>`)}
<div class="grid split mb">${panel(active?'Modifier mon séjour':'Créer mon séjour',planTemplate(active),'1 · DESTINATION / DATES / TECHNIQUES')}${panel('Mode d’emploi',`<div class="steps"><div class="step"><span class="fancy-number">1</span><div class="step-content"><b>Définir la destination et mes contraintes</b><p class="secondary no-margin">Période libre ou journées imposées, technique et inventaires.</p></div></div><div class="step"><span class="fancy-number">2</span><div class="step-content"><b>Comparer jours, lieux et montages</b><p class="secondary no-margin">Indice 🐟, spots enregistrés et compatibilité du type de pêche.</p></div></div><div class="step"><span class="fancy-number">3</span><div class="step-content"><b>Retenir mes créneaux et ajuster</b><p class="secondary no-margin">Les créneaux peuvent être ajoutés, modifiés ou retirés.</p></div></div><div class="step"><span class="fancy-number">4</span><div class="step-content"><b>Exporter à l’agenda et préparer mon sac</b><p class="secondary no-margin">Seuls mes choix validés partent dans le calendrier.</p></div></div></div>${active?`<div class="notice neutral mt">${w.length} journée(s) classée(s) dans la période et ${arr(active.confirmedSlots).length} créneau(x) confirmé(s).</div>`:''}`,'UN SEUL PARCOURS, DE LA RECHERCHE À L’AGENDA')}</div>
${active?`${panel('Mon analyse · '+E(active.name),planSummary(active),'2 · COMPARER ET RETENIR')}`:''}
${plans.length?`<div class="section-head"><h2>Mes voyages et sorties enregistrés</h2></div><div class="grid two">${plans.slice(0,12).map(p=>`<div class="panel"><div class="between"><div><b>${E(p.name)}</b><p class="secondary">${niceDate(p.startDate)} — ${niceDate(p.endDate)} · ${E(p.place)}</p></div>${badge(arr(p.confirmedSlots).length+' retenus')}</div><div class="quickbar">${btn('Ouvrir','open-plan',`data-id="${E(p.id)}"`,'btn-soft')}${btn('Agenda','calendar',`data-id="${E(p.id)}"`)}${btn('Supprimer','delete-plan',`data-id="${E(p.id)}"`,'btn-danger')}</div></div>`).join('')}</div>`:''}` }
const station=window.FishoraStation, ST_PROVIDER='https://www.datamask.org/api/v1/metar/';
let catalogue=null, stationScope=null, stationBusy='', stationError='', stationEpoch=0, pinned=[];
const readingCache=new Map();
try{pinned=arr(JSON.parse(localStorage.getItem('fishora_station_favorites')||'[]')).filter(station.validId).slice(0,40)}catch{}
const stKey=id=>'fishora_station_observation_'+id;
function reading(id){
 if(!id)return null;
 if(readingCache.has(id))return readingCache.get(id);
 try{
  const x=JSON.parse(localStorage.getItem(stKey(id)));
  if(x?.id===id&&Number.isFinite(x.at)&&Number.isFinite(x.received)&&Date.now()-x.received<172800000){readingCache.set(id,x);return x}
 }catch{}
 return null;
}
function stationFact(label,v,unit='',digits=0){
 return '<div><small>'+label+'</small><b>'+num(v,digits)+(v!=null?' <small>'+unit+'</small>':'')+'</b></div>';
}
const activeStations=()=>{
 if(!stationScope||!station)return [];
 return station.nearby(catalogue,stationScope.loc,18);
};
function fieldStationCaution(loc,now=Date.now()){
 if(!station||!loc?.confirmed||!catalogue)return '';
 const ns=station.nearby(catalogue,loc,18).filter(n=>n.type==='metar');
 const chosen=stationScope&&terrain.cacheKey(stationScope.loc)===terrain.cacheKey(loc)&&stationScope.selected;
 const order=chosen?[...ns.filter(x=>x.id===chosen),...ns.filter(x=>x.id!==chosen)]:ns;
 for(const n of order){const c=station.caution(loc,n,reading(n.id),now);if(c)return c+' ('+n.id+')';}
 return '';
}
const stationStamp=t=>t?new Date(t).toLocaleString('fr-FR',{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' UTC':'—';
const stationSource=n=>({aemet:'AEMET · station terrestre',port:'Ville de Marbella · station portuaire',ndbc:'NOAA / partenaires · station marine',metar:'NOAA / Datamask · station d’aéroport'})[n.type]||'Station météo';
function officialStation(n){
 if(n.type==='aemet')return 'https://www.aemet.es/es/eltiempo/observacion/ultimosdatos?k=esp&amp;l='+n.id.slice(3)+'';
 if(n.type==='port')return 'https://puertodeportivo.marbella.es/#meteo';
 if(n.type==='ndbc')return 'https://www.ndbc.noaa.gov/station_page.php?station='+n.id.slice(2).toLowerCase();
 return '';
}
let stationMap=null, stationLayers=[], stationMapPromise=null;
function disposeStationMap(){
 if(stationMap)stationMap.remove();
 stationMap=null;stationLayers=[];
}
function loadStationMapLib(){
 if(stationMapPromise)return stationMapPromise;
 stationMapPromise=new Promise((resolve,reject)=>{
  const css=document.createElement('link'), script=document.createElement('script');
  css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';css.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoaDQnxKrNJOZQ=';css.crossOrigin='anonymous';document.head.append(css);
  if(window.L){resolve(window.L);return;}
  script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';script.crossOrigin='anonymous';
  const timer=setTimeout(()=>{script.remove();reject();},8000);
  script.onload=()=>{clearTimeout(timer);window.L?resolve(window.L):reject()};
  script.onerror=()=>{clearTimeout(timer);script.remove();reject()};
  document.head.append(script);
 }).catch(e=>{stationMapPromise=null;throw e;});
 return stationMapPromise;
}
async function mountStationMap(){
 const el=$('stationMap'), scope=stationScope;
 if(!el||!scope||!scope.mapAllowed||scope.mapLoading||stationMap||!Array.isArray(catalogue))return;
 if(!navigator.onLine){el.textContent='Fond de carte indisponible hors connexion. La liste et les distances restent accessibles.';return;}
 scope.mapLoading=true;
 el.textContent='Chargement de la carte…';
 try{
  const L=await loadStationMapLib();
  if(!el.isConnected||scope!==stationScope)return;
  el.replaceChildren();
  const loc=scope.loc, list=activeStations(), anchor=loc.lon;
  const point=(lat,lon)=>[lat,anchor+((lon-anchor+540)%360-180)];
  let map=L.map(el,{scrollWheelZoom:false,attributionControl:true,maxZoom:18});
  stationMap=map;
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,updateWhenIdle:true,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'})
   .on('tileerror',()=>{if(el.isConnected&&$('stationTileStatus'))$('stationTileStatus').textContent='Fond de carte partiellement indisponible. Les balises et la liste restent utilisables.';})
   .addTo(map);
  const center=point(loc.lat,loc.lon);
  L.circleMarker(center,{radius:8,color:'#fff',weight:2,fillColor:'#147956',fillOpacity:1}).addTo(map).bindTooltip('Ton lieu de pêche');
  const first=list.filter(s=>s.km<=32).slice(0,8), frame=first.length?first:list.slice(0,3);
  map.setView(center,11,{animate:false});
  if(frame.length)map.fitBounds([center,...frame.map(n=>point(n.lat,n.lon))],{padding:[24,24],maxZoom:13,animate:false});
  for(const [i,n] of list.entries()){
   const marker=L.marker(point(n.lat,n.lon),{keyboard:true,title:n.name+' · '+num(n.km,1)+' km',alt:n.name,icon:L.divIcon({className:'st-map-pin',html:'<span>'+(i+1)+'</span>',iconSize:[32,32],iconAnchor:[16,16]})}).addTo(map);
   marker.on('click',()=>{const row=[...document.querySelectorAll('.st-list button')].find(x=>x.dataset.id===n.id);row?.click();document.querySelector('.st-observation h3')?.focus();});
   stationLayers.push([n.id,marker]);
  }
  refreshStationMarkers();
 }catch{
  if(el.isConnected&&scope===stationScope){disposeStationMap();el.textContent='Fond de carte indisponible. Consulte les balises dans la liste.';}
 }finally{scope.mapLoading=false;}
}
function refreshStationMarkers(){
 for(const [id,m] of stationLayers){
  const on=id===stationScope?.selected, el=m.getElement();
  if(el){el.classList.toggle('is-selected',on);el.setAttribute('aria-pressed',String(on));}
  m.setZIndexOffset(on?1000:0);
 }
}
function stationBody(){
 if(!stationScope)return '';
 const {loc,selected}=stationScope, near=activeStations(), sel=near.find(n=>n.id===selected), rec=reading(selected), now=Date.now(), valid=station.usable(rec,now), official=sel&&officialStation(sel);
 const card=!sel?'':('<div class="st-observation"><div class="between wrap"><div><span class="over">'+E(stationSource(sel)+' · '+sel.id.replace(/^(?:ES-|B-)/,''))+'</span><h3 tabindex="-1">'+E(sel.name)+'</h3><span class="secondary">'+num(sel.km,1)+' km à vol d’oiseau'+(sel.country?' · '+E(sel.country):'')+'</span></div>'+
  btn(pinned.includes(sel.id)?'Retirer des favoris':'Mettre en favori','station-pin','data-id="'+sel.id+'" aria-pressed="'+pinned.includes(sel.id)+'"')+'</div>'+
  '<p class="st-status" role="status">'+E(official?'Les relevés, leur fraîcheur et les paramètres disponibles sont indiqués par la source.':stationBusy===sel.id?'Lecture en cours…':stationError||(rec?(valid?(navigator.onLine?'Observé le ':'Relevé enregistré · ')+' '+stationStamp(rec.at):'Relevé ancien · '+stationStamp(rec.at)+' · non utilisé pour les conseils'):navigator.onLine?'Aucun relevé chargé pour cette station.':'Aucun relevé enregistré pour cette station.'))+'</p>'+
  (rec?'<div class="st-facts">'+stationFact('Air',rec.temp,'°C')+stationFact('Vent',rec.wind,'km/h')+stationFact('Rafales',rec.gust,'km/h')+stationFact('Pression QNH',rec.hpa,'hPa')+stationFact('Humidité estimée',rec.humidity,'%')+stationFact('Direction',rec.bearing,'°')+'</div>':'')+
  '<div class="quickbar">'+(official?'<a class="btn btn-small btn-soft" href="'+official+'" target="_blank" rel="noopener noreferrer">Consulter les relevés officiels ↗</a>':btn(rec?'Actualiser le relevé':'Charger le relevé','station-read','data-id="'+sel.id+'" '+(stationBusy||!navigator.onLine?'disabled':''),'btn-primary'))+'</div></div>');
 return '<div class="st-content">'+(catalogue===null?'<p role="status">'+E(stationError||'Ouverture du catalogue de stations…')+'</p>':
 near.length?card+'<div class="st-list" aria-label="Stations proches">'+near.map((n,i)=>'<button type="button" data-action="station-select" data-id="'+n.id+'" aria-pressed="'+(n.id===selected)+'"><span>'+String(i+1).padStart(2,'0')+'</span><div><b>'+E(n.name)+'</b><small>'+E(stationSource(n))+(pinned.includes(n.id)?' · Favori':'')+'</small></div><strong>'+num(n.km,1)+' km</strong></button>').join('')+'</div>':
 '<div class="notice neutral">Aucune station répertoriée dans un rayon de '+station.radius+' km. Le modèle météo reste disponible séparément.</div>')+
 '<p class="micro">Catalogue : <a href="https://aviationweather.gov/data/api/" target="_blank" rel="noopener noreferrer">NOAA aviation</a> · <a href="https://www.ndbc.noaa.gov/faq/activestations.shtml" target="_blank" rel="noopener noreferrer">NOAA NDBC</a> · <a href="https://www.aemet.es/es/eltiempo/observacion/ultimosdatos" target="_blank" rel="noopener noreferrer">AEMET</a> · Ville de Marbella. Les distances partent du lieu choisi. La couverture varie selon le pays. Une station répertoriée peut ne pas transmettre ; un relevé n’est pas une prévision ni une mesure sur ton poste.</p></div>';
}
function showStations(redraw=false){
 if(!stationScope)return;
 if(redraw){
  const node=document.querySelector('.st-content');
  if(!node)return;
  const prev=document.activeElement, key=node.contains(prev)&&prev?.dataset?.action,id=prev?.dataset?.id, top=node.querySelector('.st-list')?.scrollTop||0;
  node.outerHTML=stationBody();
  const list=document.querySelector('.st-list');if(list)list.scrollTop=top;
  if(key){
   const el=[...document.querySelectorAll('.st-content [data-action]')].find(x=>x.dataset.action===key&&x.dataset.id===id);
   (el&&!el.disabled?el:document.querySelector('.st-observation h3'))?.focus({preventScroll:true});
  }
  refreshStationMarkers();mountStationMap();
 }else{
  disposeStationMap();
  modal('Carte des stations météo','<div class="st-modal"><p class="secondary">Autour de <b>'+E(stationScope.loc.name)+'</b> · point vert : ton lieu de pêche.</p>'+
   '<div id="stationMap" class="st-map" aria-label="Carte interactive des balises météo">'+(stationScope.mapAllowed?'Chargement de la carte…':'<div><p>Le fond de carte en ligne révèle la zone affichée au fournisseur cartographique. Tu peux conserver la liste seule.</p>'+btn('Afficher le fond de carte','station-map-consent','','btn-soft')+'</div>')+'</div>'+
   '<p id="stationTileStatus" class="micro" aria-live="polite"></p>'+stationBody()+'</div>');
 }
}
async function loadStation(id,force=false){
 const n=activeStations().find(x=>x.id===id);if(!n||n.type!=='metar'||!navigator.onLine)return;
 const existing=reading(id);
 if(!force&&existing&&Date.now()-existing.received<10*60000)return;
 if(stationBusy===id)return;
 if(stationBusy){stationEpoch++;stationBusy=''}
 const ticket=++stationEpoch;
 stationBusy=id;stationError='';showStations(true);
 try{
  const raw=await fetchJSON(ST_PROVIDER+id,8000), sample=station.normalize(raw,id);
  if(!sample||sample.at>Date.now()+180000)throw Error('Relevé inexploitable');
  if(!existing||sample.at>=existing.at){
   sample.received=Date.now();readingCache.set(id,sample);
   try{
    const indexes=arr(JSON.parse(localStorage.getItem('fishora_metar_index')||'[]')).filter(x=>/^[A-Z][A-Z0-9]{3}$/.test(x)&&x!==id);
    while(indexes.length>=20)localStorage.removeItem(stKey(indexes.pop()));
    localStorage.setItem(stKey(id),JSON.stringify(sample));localStorage.setItem('fishora_metar_index',JSON.stringify([id,...indexes]));
   }catch{}
  }
 }catch{if(ticket===stationEpoch)stationError=existing?'Service indisponible · relevé conservé du '+stationStamp(existing.at):'Pas de relevé accessible. Essaie une autre station.';}
 finally{if(ticket===stationEpoch){stationBusy='';showStations(true);if(ui.page==='terrain'||ui.page==='forecast')render();}}
}
async function openStations(loc,fromTerrain=false){
 if(!loc?.confirmed){fromTerrain?fieldPlace():showPlaceModal();return;}
 stationScope={loc:{...loc},selected:'',mapAllowed:!loc.secret};stationError='';stationBusy='';const ticket=++stationEpoch;
 showStations();
 if(catalogue===null){
  try{const [data,local]=await Promise.all([fetchJSON('./station-index.json',6000),fetchJSON('./local-stations.json',6000).catch(()=>[])]);if(!Array.isArray(data))throw Error();catalogue=[...data,...arr(local)]}
  catch{if(ticket===stationEpoch){stationError='Catalogue indisponible. Recharge Fishora en ligne.';showStations(true)}return;}
 }
 if(ticket!==stationEpoch||!document.querySelector('.st-modal'))return;
 const near=activeStations();
 stationScope.selected=(near.find(n=>pinned.includes(n.id))||near[0])?.id||'';
 showStations(true);
 if(stationScope.selected)await loadStation(stationScope.selected);
}
function pressureBoard(day){
 const rows=arr(day?.hours);
 if(!rows.length)return '';
 const values=rows.filter(h=>h.pressure!=null);
 if(values.length<2)return '';
 const lo=Math.min(...values.map(x=>x.pressure)),hi=Math.max(...values.map(x=>x.pressure)), scale=Math.max(2,hi-lo);
 const i=Math.min(rows.length-1,Math.max(0,ui.pressureHour??rows.findIndex(x=>x.time>=terrain.localClock(Date.now(),ui.weather?.timezone).slice(0,13)+':00')));
 const now=rows[i], prev=rows[i-3];
 const movement=now?.pressure!=null&&prev?.pressure!=null?now.pressure-prev.pressure:null;
 const clockLabel=t=>typeof t==='string'&&t.includes('T')?t.slice(11,16):'—';
 const sun='<p class="micro">Lever '+clockLabel(now?.sunrise)+' · coucher '+clockLabel(now?.sunset)+' (heures locales)</p>';
 const text=movement===null?'Pas de comparaison à 3 h':movement>=1?'En hausse sur 3 h':movement<=-1?'En baisse sur 3 h':'Stable sur 3 h';
 const path=rows.reduce((a,x,j)=>x.pressure==null?a:a+(j&&rows[j-1].pressure!=null?' L ':' M ')+(8+j*304/Math.max(1,rows.length-1)).toFixed(1)+' '+(72-60*(x.pressure-lo)/scale).toFixed(1),'');
 return panel('Baromètre du lieu','<div class="st-pressure"><div><span class="over">PRÉVISION MODÉLISÉE</span><strong>'+num(now?.pressure)+' <small>hPa</small></strong><p>'+E(now?.label||'—')+' · '+E(text)+'</p>'+sun+'</div><div><svg viewBox="0 0 320 80" role="img" aria-label="Courbe horaire de pression modélisée"><path d="M8 72H312 M8 42H312 M8 12H312" class="st-gridlines"/><path d="'+path+'" class="st-line"/>'+(now?.pressure!=null?'<circle cx="'+(8+i*304/Math.max(1,rows.length-1)).toFixed(1)+'" cy="'+(72-60*(now.pressure-lo)/scale).toFixed(1)+'" r="5" class="st-indicator"/>':'')+'</svg><label for="pressureHour">Heure locale du lieu : '+E(now?.label||'—')+'</label><input id="pressureHour" type="range" min="0" max="'+(rows.length-1)+'" step="1" value="'+i+'"></div></div><p class="micro">La pression est un repère météo, pas une preuve d’activité des poissons.</p>','CONDITIONS DU JOUR');
}
function viewForecast(){
 const state=terrain.status({time:ui.weatherUpdated,weather:ui.weather},Date.now(),navigator.onLine);
 const recent=['fresh','cached'].includes(state.kind);
 let days=recent?dailyWeather():[],today=recent?ui.weather?.current:null,marine=recent?ui.marine?.current:null;let conf={env:db.location.env,technique:ui.forecastTechnique,species:ui.forecastSpecies,access:ui.forecastAccess};let evalDays=days.map(d=>({...d,best:d.hours.filter(h=>h.hour>=4&&h.hour<=22).map(h=>({...h,fishScore:fishWindow(h,conf,ui.marine)})).filter(h=>h.fishScore!==null).sort((a,b)=>b.fishScore-a.fishScore)[0]}));let ranked=evalDays.filter(d=>d.best).slice().sort((a,b)=>b.best.fishScore-a.best.fishScore);
let advice=assessTechnique(conf),bad=advice.problems;return `${heading('PRÉVISIONS CONTEXTUELLES','Les meilleurs moments pour pêcher','🐟 = indice des conditions adapté au milieu et à la technique, jamais nombre de poissons attendus.',btn('Actualiser','refresh'))}${placeInfo()}
${['old','expired'].includes(state.kind)?'<div class="notice warn">Prévisions enregistrées trop anciennes. Actualise-les pour retrouver les créneaux et le baromètre.</div>':''}
${!db.location.confirmed?'<p class="micro">Le secteur affiché est indicatif, pas ton emplacement. Choisis un lieu avant de préparer une sortie.</p>':''}
<div class="st-spotlead mb"><div><span class="over">OBSERVATIONS · STATIONS RÉELLES</span><b>Comparer avec les stations alentour</b><small>Relevés observés, distincts des prévisions du lieu.</small></div>${btn('Voir les stations','stations-forecast','','btn-primary')}</div>
${panel('Mes conditions de pêche',`<div class="form-row">${field('Technique','forecastTechnique',sel('forecastTechnique',FTECH,ui.forecastTechnique))}${field('Accès','forecastAccess',sel('forecastAccess',FACCES,ui.forecastAccess))}${field('Espèce','forecastSpecies',sel('forecastSpecies',[['','Sans espèce imposée'],...cat.filter(x=>x.env===db.location.env).map(x=>[x.id,x.name])],ui.forecastSpecies))}</div><p class="micro">La notation utilise l’heure locale, le vent, les précipitations et la pression. Ajustement selon la technique et le mode bord/bateau, et vagues lorsqu’elles sont disponibles. Elle ne mesure pas les poissons.</p>${bad.length?`<div class="notice warn">${E(bad.join(' '))}</div>`:''}`,'AFFINER PAR PRATIQUE')}
${recent&&risk().length?`<div class="notice danger mt">⚠ ${E(risk().join(' · '))} : consultez les bulletins officiels avant le départ.</div>`:''}
<div class="grid four mt"><div class="metric"><span class="muted">Air</span><strong>${num(today?.temperature_2m,1)}°</strong><small>Modèle météo</small></div><div class="metric"><span class="muted">Vent</span><strong>${num(today?.wind_speed_10m)}<small> km/h</small></strong><small>Modèle météo</small></div><div class="metric"><span class="muted">Pression</span><strong>${num(today?.pressure_msl)}<small> hPa</small></strong><small>Modèle météo</small></div><div class="metric"><span class="muted">${db.location.env==='sea'?'Vagues':'Eau douce'}</span><strong>${db.location.env==='sea'?num(marine?.wave_height,1)+' m':'—'}</strong><small>${db.location.env==='sea'?'Maritime modélisé':'Mesure d’eau non disponible'}</small></div></div>
${days.length?'<div class="mt">'+pressureBoard(evalDays.find(x=>x.date===ui.selectedDate)||evalDays[0])+'</div>':''}
${fieldStationCaution(db.location)?'<div class="notice warn mt">'+E(fieldStationCaution(db.location))+' : vérifie les conditions au bord de l’eau.</div>':''}
<div class="section-head"><h2>Quels jours et horaires privilégier ?</h2></div>
${days.length?`<div class="grid split">${panel('Classement des prochains jours',`<div class="forecast-day-grid">${ranked.map(d=>`<button class="forecast-day ${ui.selectedDate===d.date?'selected':''}" data-action="select-date" data-date="${E(d.date)}"><b>${niceDate(d.date,{weekday:'short',day:'numeric',month:'short'})}</b>${fishGlyphs(d.best.fishScore,false)}<span>${E(d.best.label)} · ${d.best.fishScore}/100</span></button>`).join('')}</div><p class="micro mt">Classement des conditions disponibles, horizon maximum 16 jours. Changer de destination ou de technique change la notation.</p>`,'COMPARATIF · INDICE 🐟')}${panel('Détail heure par heure',hourTable(evalDays.find(x=>x.date===ui.selectedDate)||evalDays[0],conf),'INDICE ADAPTÉ À MA PÊCHE')}</div>`:empty('Aucune donnée météo disponible','Revenez en ligne pour obtenir des périodes cotées ; aucun poisson n’est généré sans prévisions.')}
<div class="section-head"><h2>Eau & sécurité</h2></div><div class="grid two">${panel(db.location.env==='sea'?'Conditions marines':'Hydrologie',db.location.env==='sea'?`<div class="list"><div class="item"><b>Température surface</b><strong>${num(marine?.sea_surface_temperature,1)} °C</strong></div><div class="item"><b>Courant modélisé</b><strong>${num(marine?.ocean_current_velocity,1)} km/h</strong></div><div class="item"><b>Vagues</b><strong>${num(marine?.wave_height,1)} m</strong></div></div><p class="notice warn mt">Ne remplace ni une table de marée officielle ni des instructions de sécurité nautique.</p>`:`<p class="secondary">Aucun débit, oxygène ou température d'eau ne sera inventé.</p>${measurementList()}<button class="btn btn-soft mt" data-action="add-measure">+ Relever une mesure</button>`,'SITUATION AQUATIQUE')}${panel('Comprendre les cinq poissons',`<div class="rating-legend">${[1,2,3,4,5].map((n,i)=>`<div>${fishGlyphs(n*20,false)} <span>${['Conditions défavorables','Conditions limitées','Conditions moyennes','Conditions favorables','Conditions très favorables'][i]}</span></div>`).join('')}</div><div class="notice warn mt">Les poissons sont une échelle visuelle, pas un comptage ni une prévision de captures. Espèce présente, légalité, marées locales, qualité de l’eau et structure du fond sont à vérifier séparément.</div>${sourcesLabel()}`,'MÉTHODE & LIMITES')}</div>`}
function hourTable(d,conf={env:db.location.env,technique:ui.forecastTechnique,access:ui.forecastAccess}){if(!d)return empty('Pas de données horaires');return `<div class="table-wrap"><table class="table"><thead><tr><th>Heure locale</th><th>Qualité 🐟</th><th>Vent</th><th>Pluie</th><th>Air</th></tr></thead><tbody>${d.hours.filter(h=>h.hour>=4&&h.hour<=23).map(h=>`<tr><td><b>${E(h.label)}</b></td><td>${fishGlyphs(fishWindow(h,conf,ui.marine))}</td><td>${num(h.wind)} km/h</td><td>${num(h.rain)} %</td><td>${num(h.temp,1)} °</td></tr>`).join('')}</tbody></table></div>`}
function measurementList(){return db.measurements.length?`<div class="list">${db.measurements.slice(-4).reverse().map(x=>`<div class="item"><div><b>${niceDate(x.date)} · ${E(x.place)}</b><small class="secondary">${x.temp!==''?`Temp. eau ${E(x.temp)}° · `:''}${x.level?`Niveau ${E(x.level)} · `:''}${E(x.notes||'')}</small></div></div>`).join('')}</div>`:empty('Aucune mesure personnelle enregistrée')}
function viewAtlas(){let sites=db.spots,obs=ui.observations;return `${heading('ATLAS MONDIAL','Explorer la carte','Mes spots privés, données cartographiques ouvertes et observations naturalistes contextualisées.',locationBadge())}
<div class="grid split mb">${panel('Carte & prospection',`<div class="map-actions mb"><button data-action="atlas-home">⌖ Recentrer</button><button data-action="save-spot">+ Enregistrer un spot</button><button data-action="poi-search">Magasins & mises à l’eau</button><button data-action="species-search">Observations de poissons</button><button data-action="compare-spots">Comparer mes spots</button></div><div id="mapCanvas" class="map atlas-map"><div class="map-skeleton"><div><b>Chargement de la carte…</b><span>Carte en ligne, liste de spots accessible hors connexion.</span></div></div></div><p class="micro mt">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · Consultation interactive uniquement. Aucun téléchargement massif de tuiles. Les lieux et itinéraires ne sont pas des garanties d'accès légal.</p>`,'CARTOGRAPHIE INTERACTIVE'),panel('Ma carte de pêche',`<div class="tabbar"><button class="${ui.atlasTab==='spots'?'active':''}" data-action="atlas-tab" data-tab="spots">Mes spots (${sites.length})</button><button class="${ui.atlasTab==='poi'?'active':''}" data-action="atlas-tab" data-tab="poi">Services (${ui.externalSpots.length})</button><button class="${ui.atlasTab==='obs'?'active':''}" data-action="atlas-tab" data-tab="obs">Espèces (${obs.length})</button></div>${ui.atlasTab==='spots'?sites.length?`<div class="list">${sites.map(s=>`<div class="item"><div class="item-main"><b>${E(s.name)}</b><small>${E(s.notes||'Spot personnel')} · ${num(s.lat,3)}, ${num(s.lon,3)} · ${s.secret?'🔒 Privé':''}</small></div><div class="item-actions">${btn('Centrer','focus-spot',`data-id="${E(s.id)}"`)}${btn('Itinéraire','spot-nav',`data-id="${E(s.id)}"`)}${btn('×','delete-spot',`data-id="${E(s.id)}"`,'btn-danger')}</div></div>`).join('')}</div>`:empty('Aucun spot personnel','Ajoutez vos repères GPS depuis la carte ou le bouton dédié.'):ui.atlasTab==='poi'?ui.externalSpots.length?`<div class="list">${ui.externalSpots.map(s=>`<div class="item"><div class="item-main"><b>${E(s.name)}</b><small>${E(s.type)} · OSM, accessibilité non vérifiée</small></div>${btn('Carte','locate-coord',`data-lat="${s.lat}" data-lon="${s.lon}"`)}</div>`).join('')}</div>`:empty('Aucun service chargé','Cliquez sur « Magasins & mises à l’eau » : données communautaires, disponibilité variable.'):obs.length?`<div class="list">${obs.map(s=>`<div class="item"><div class="item-main"><b>${E(s.name)}</b><small>${E(s.latin)} · ${num(s.count)} observation(s)</small></div></div>`).join('')}</div><p class="micro">Données naturalistes non synonymes de présence actuelle, de captures autorisées ou d'abondance.</p>`:empty('Aucune observation chargée','Recherche manuelle iNaturalist autour de la zone choisie.')}`,'SPOTS & SERVICES')}
</div><div class="notice warn">Les coordonnées de vos spots personnels restent dans le stockage local. Une recherche météo ou de services envoie uniquement les coordonnées de la zone concernée au fournisseur demandé. Ne partagez pas publiquement vos spots secrets.</div>`}
function initMap(){let el=$('mapCanvas');if(!el)return;if(typeof window.L==='undefined'){
 if(navigator.onLine&&!ui.leafletLoading&&!ui.leafletAttempted){ui.leafletAttempted=true;ui.leafletLoading=true;el.innerHTML='<div class="map-skeleton">Chargement du moteur cartographique gratuit…</div>';
 const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';css.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoaDQnxKrNJOZQ=';css.crossOrigin='anonymous';document.head.appendChild(css);
 const script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';script.crossOrigin='anonymous';script.onload=()=>{ui.leafletLoading=false;if(ui.page==='atlasdetail')initMap()};script.onerror=()=>{ui.leafletLoading=false;if(ui.page==='atlasdetail')initMap()};document.head.appendChild(script);return;
 }
 el.innerHTML='<div class="map-skeleton"><div><b>Carte indisponible hors ligne</b><span>Spots GPS, coordonnées et itinéraires externes restent accessibles dans la liste.</span></div></div>';return}try{let map=L.map(el,{zoomControl:true,worldCopyJump:true}).setView([db.location.lat,db.location.lon],Math.abs(db.location.lat)>80?4:11);ui.map=map;L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:18}).addTo(map);L.circleMarker([db.location.lat,db.location.lon],{radius:8,color:'#079f8f',weight:3,fillColor:'#6adfce',fillOpacity:.8}).addTo(map).bindPopup(E(db.location.name));for(let s of db.spots){L.marker([s.lat,s.lon]).addTo(map).bindPopup(`<b>${E(s.name)}</b><br>${E(s.notes||'Spot privé')}`)}for(let s of ui.externalSpots){L.circleMarker([s.lat,s.lon],{radius:5,color:'#9c7d39',fillOpacity:.8}).addTo(map).bindPopup(`<b>${E(s.name)}</b><br>${E(s.type)}`)}map.on('click',e=>{ui.pendingPin={lat:+e.latlng.lat.toFixed(6),lon:+e.latlng.lng.toFixed(6)};toast('Point choisi sur la carte. Utilisez « Enregistrer un spot ».')});setTimeout(()=>map.invalidateSize(),150)}catch(e){console.warn(e);el.innerHTML='<div class="map-skeleton">Impossible d’initialiser la carte en ligne.</div>'}}
function showSpot(point=null){let x=point||ui.pendingPin||{lat:db.location.lat,lon:db.location.lon};modal('Enregistrer un spot personnel',`<form data-form="spot" class="stack">${field('Nom du spot','name',input('name',point?.name||'','text','required maxlength="90"'))}<div class="form-row">${field('Latitude','lat',input('lat',x.lat,'number','required step="any" min="-90" max="90"'))}${field('Longitude','lon',input('lon',x.lon,'number','required step="any" min="-180" max="180"'))}</div>${field('Milieu','env',sel('env',[['','Inconnu / non renseigné'],['fresh','Eau douce'],['sea','Mer / océan']],point?(point.env||''):db.location.env))}${field('Accès documenté','access',sel('access',[['','Non renseigné'],['bord','Depuis le bord'],['bateau','Bateau / kayak'],['both','Les deux']],''))}${field('Type de spot','terrain',sel('terrain',TERRAIN,({sand:'coast',rock:'harbor',river:'river',lake:'lake'})[capProfile(point)]||'unknown'))}${field('Notes de prospection','notes',`<textarea id="f_notes" name="notes" maxlength="1500"></textarea>`)}<label class="checkline"><input type="checkbox" name="secret" checked> Spot secret (non publié, stocké sur cet appareil)</label><button type="submit" class="btn btn-primary">Enregistrer</button></form>`)}
function showPlaceModal(){modal('Explorer une destination dans le monde',`<form class="form-row" data-form="geosearch">${field('Ville ou destination','query',input('query','','search','required placeholder="Ex. Saint-Maur, Alicante, Montréal…"'))}<button class="btn btn-primary" type="submit">Rechercher</button></form><div class="divider"></div><div id="geoSearchResults" class="list"></div><div class="divider"></div><p class="secondary">Vous pouvez saisir des coordonnées GPS précises même sans géocodage.</p><button type="button" class="btn btn-soft" data-action="geolocate">⌖ Utiliser la position GPS de cet appareil</button><form data-form="set-location" class="stack">${field('Libellé du lieu','name',input('name',db.location.name,'text','required'))}<div class="form-row">${field('Latitude','lat',input('lat',db.location.lat,'number','required step="any" min="-90" max="90"'))}${field('Longitude','lon',input('lon',db.location.lon,'number','required step="any" min="-180" max="180"'))}</div>${field('Environnement','env',sel('env',[['fresh','Eau douce'],['sea','Mer & océan']],db.location.env))}<button type="submit" class="btn btn-primary">Appliquer ces coordonnées</button></form>`)}
async function geosearch(q){let area=$('geoSearchResults');if(!area)return;area.innerHTML='<div class="secondary">Recherche…</div>';try{let data=await fetchJSON('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(q)+'&count=9&language=fr&format=json');ui.geoResults=arr(data.results).map(x=>({name:[x.name,x.admin1,x.country].filter(Boolean).join(' · '),lat:x.latitude,lon:x.longitude}));area.innerHTML=ui.geoResults.map((x,i)=>`<div class="item"><div class="item-main"><b>${E(x.name)}</b><small>Coordonnées : ${num(x.lat,4)}, ${num(x.lon,4)}</small></div><button class="btn btn-soft btn-small" data-action="pick-location" data-index="${i}">Choisir</button></div>`).join('')||empty('Aucun résultat','Essayez une ville voisine ou des coordonnées GPS.')}catch(e){area.innerHTML=`<div class="notice warn">Service indisponible : ${E(e.message)}. Saisissez les coordonnées manuellement.</div>`}}
async function poiSearch(){toast('Recherche des services cartographiés à proximité…');const lat=db.location.lat,lon=db.location.lon;const q=`[out:json][timeout:16];(node(around:15000,${lat},${lon})[shop=fishing];node(around:15000,${lat},${lon})[leisure=marina];node(around:15000,${lat},${lon})[waterway=boat_launch];node(around:15000,${lat},${lon})[seamark:type=harbour];);out center 30;`;try{let data=await fetchOsm(q);ui.externalSpots=arr(data.elements).slice(0,30).filter(x=>Number.isFinite(x.lat)).map(x=>({lat:x.lat,lon:x.lon,name:x.tags?.name||x.tags?.shop||x.tags?.leisure||'Service sans nom',type:x.tags?.shop?'Magasin de pêche':x.tags?.waterway?'Mise à l’eau':'Marina / port'}));ui.atlasTab='poi';render();toast(`${ui.externalSpots.length} lieu(x) répertorié(s). Données ouvertes non garanties.`)}catch(e){ui.externalSpots=[];ui.atlasTab='poi';render();toast('Recherche cartographique indisponible. Essayez plus tard.')}}
async function compareSpots(){
 if(db.spots.length<2){toast('Enregistrez au moins deux spots GPS personnels à comparer.');return;}
 if(!navigator.onLine){toast('Comparaison multi-spot impossible hors connexion.');return;}
 if(!requireConfirm('Comparer les 3 premiers spots en envoyant uniquement leurs coordonnées GPS à Open-Meteo ? Les notes privées ne sont pas transmises.'))return;
 modal('Comparaison météorologique de spots','<div class="notice neutral">Calcul des conditions de vos premiers spots…</div>');
 const spots=db.spots.slice(0,3);const values=[];
 for(let spot of spots){try{
  let params=`latitude=${spot.lat}&longitude=${spot.lon}&timezone=auto&forecast_days=3&hourly=temperature_2m,precipitation_probability,wind_speed_10m,pressure_msl&daily=sunrise,sunset`;
  let d=await fetchJSON('https://api.open-meteo.com/v1/forecast?'+params,10000);
  let scores=d.hourly.time.map((_,i)=>makeHour(d,i)).filter(h=>h.hour>=6&&h.hour<=21).sort((a,b)=>b.score-a.score);
  values.push({spot,peak:scores[0],error:''});
 }catch(e){values.push({spot,peak:null,error:e.message})}}
 values.sort((a,b)=>(b.peak?.score||0)-(a.peak?.score||0));
 modal('Comparer des spots · météo',`<div class="notice warn mb">Ce classement ne mesure ni les poissons présents ni la qualité intrinsèque d’un spot : il compare uniquement une heuristique météo. Les secteurs ne sont pas vérifiés réglementairement.</div><div class="list">${values.map((x,i)=>`<div class="item"><div class="item-main"><b>${i+1}. ${E(x.spot.name)}</b><small>${x.peak?niceDate(x.peak.date)+' · '+x.peak.label+' · vent '+num(x.peak.wind)+' km/h':E(x.error)}</small></div><b>${x.peak?x.peak.score+'/100':'—'}</b></div>`).join('')}</div><div class="micro mt">Source : Open-Meteo ; seules les coordonnées sélectionnées ont été envoyées au service externe.</div>`);
}
async function speciesSearch(){toast('Recherche d’observations biologiques autour de ce lieu…');let url=`https://api.inaturalist.org/v1/observations/species_counts?lat=${encodeURIComponent(db.location.lat)}&lng=${encodeURIComponent(db.location.lon)}&radius=35&taxon_id=47178&per_page=15&quality_grade=research`;try{let d=await fetchJSON(url,13000);ui.observations=arr(d.results).map(x=>({name:x.taxon?.preferred_common_name||x.taxon?.name||'Nom indisponible',latin:x.taxon?.name||'',count:x.count||0}));ui.atlasTab='obs';render();toast(`${ui.observations.length} taxons observés (pas une preuve de capturabilité).`)}catch(e){ui.observations=[];ui.atlasTab='obs';render();toast('Observations indisponibles ou service limité.')}}
function viewTactics(){let specie=cat.find(x=>x.id===ui.selectedSpecies)||cat[0];let species=cat.filter(x=>x.env===db.location.env);return `${heading('ICHTYOLOGIE & TECHNIQUE','Guide de pêche','Conseils de référence issus de règles métier locales, distincts des observations réellement géolocalisées.',btn('Voir les observations','species-search'))}
<div class="deck-guide-wrap">${deckKnots()}${deckTips()}</div>
<div class="grid split mb">${panel('Fiche espèce & stratégie',`<div class="form-row mb">${field('Choisir une espèce','species',sel('species',cat.map(x=>[x.id,x.name]),ui.selectedSpecies,'id="speciesPicker"'))}</div><div class="between wrap"><div><div class="label-over">${E(specie.env==='sea'?'MER ET OCÉAN':'EAU DOUCE')}</div><h2 style="font-size:26px;margin:6px 0">${E(specie.name)}</h2><i class="secondary">${E(specie.latin)}</i></div>${badge('Conseils généraux','tag-neutral')}</div><div class="divider"></div><div class="steps"><div class="step"><span class="fancy-number">1</span><div class="step-content"><b>Prospection</b><p class="secondary no-margin">${E(specie.approach)}</p></div></div><div class="step"><span class="fancy-number">2</span><div class="step-content"><b>Montage et matériel</b><p class="secondary no-margin">${E(specie.rig)} · ${E(specie.line)}.</p></div></div><div class="step"><span class="fancy-number">3</span><div class="step-content"><b>Leurres et appâts</b><p class="secondary no-margin">${E(specie.bait)}</p></div></div><div class="step"><span class="fancy-number">4</span><div class="step-content"><b>Profondeur à explorer</b><p class="secondary no-margin">${E(specie.depth)}. Estimation de prospection, pas une mesure bathymétrique.</p></div></div></div><div class="divider"></div><p class="secondary"><b>Fenêtres :</b> ${E(specie.period)}.<br><b>Précautions :</b> ${E(specie.care)}</p>`,'GUIDE EXPERT · TOUTES TECHNIQUES'),panel('Conseils contextualisés',`<div class="notice neutral mb">${E(db.location.name)} · ${db.location.env==='sea'?'Mer / Océan':'Eau douce'}<br>${ui.weather?'Prévisions réelles disponibles · '+E(highlights()):'Aucune météo actuelle. Les conseils restent généraux.'}</div><b>Technique réalisable avec mon matériel</b><p class="secondary">Sélectionnez un inventaire précis lors de la préparation : une technique pourra être proposée même si son équipement manque, mais sera signalée « non équipée ».</p><div class="list">${species.slice(0,7).map(x=>`<button class="item" data-action="species" data-id="${E(x.id)}" style="width:100%;background:var(--card);text-align:left"><div class="item-main"><b>${E(x.name)}</b><small>${E(x.rig)}</small></div><span>→</span></button>`).join('')}</div><div class="reg-line">Les espèces décrites ne sont pas toutes présentes dans la zone. Vérifiez les observations et la réglementation locale.</div>`,'STRATÉGIE ADAPTATIVE')}</div>
<div class="grid two">${panel('Identification guidée après capture',`<p class="secondary">Ajoutez une photo au carnet, comparez les espèces et confirmez manuellement le nom. L’identification automatique fiable par photo n’est pas disponible sans moteur spécialisé vérifié.</p><div class="notice warn">Ne concluez jamais à l'absence de danger alimentaire ou au statut réglementaire d'une espèce sur la seule base de son apparence.</div>${btn('Ouvrir mon carnet','goto-sessions','','btn-soft')}`,'POST-CAPTURE')}${panel('Réglementation & durabilité',`<p class="secondary">Permis, quotas, tailles, périodes, zones et espèces invasives varient selon les pays et parfois selon les secteurs. Une information inconnue n’équivaut pas à une autorisation.</p><div class="list"><a href="https://www.service-public.fr/particuliers/vosdroits/F2117" target="_blank" rel="noopener">Cadre de pêche de loisir en France — Service-Public ↗</a><a href="https://www.federationpeche.fr/" target="_blank" rel="noopener">Fédération nationale de pêche — France ↗</a><a href="https://www.eaa-europe.eu/" target="_blank" rel="noopener">Informations européennes — EAA ↗</a></div><p class="micro mt">Sources officielles propres à votre lieu à vérifier avant la sortie.</p>`,'SÉCURITÉ & CONSERVATION')}</div>`}
function invName(id){return db.inventories.find(x=>x.id===id)?.name||'Inventaire introuvable'}
function gearCard(g){return `<div class="item gear-row">${g.photo?`<img class="photo-thumb" src="${E(g.photo)}" alt="Équipement">`:'<div class="marker-icon">▧</div>'}<div class="item-main"><b>${E(g.name)}</b><small>${E(g.type)} · Qté ${num(g.qty)} · ${E(invName(g.inventoryId))}${g.notes?' · '+E(g.notes):''}</small></div><div class="item-actions">${btn('Modifier','edit-gear',`data-id="${E(g.id)}"`)}${btn('Transférer','transfer-gear',`data-id="${E(g.id)}"`)}${btn('×','delete-gear',`data-id="${E(g.id)}"`,'btn-danger')}</div></div>`}
function viewGear(){let list=db.gear.filter(g=>ui.gearInv==='all'||g.inventoryId===ui.gearInv),inv=db.inventories;return `${heading('MON ÉQUIPEMENT · PAR LIEU','Mon matériel','Le matériel possédé en France ne devient pas disponible en Espagne ou en vacances sans sélection ou transfert.',btn('+ Ajouter un équipement','add-gear','','btn-primary'))}
<div class="grid four mb">${inv.map(x=>`<button type="button" class="metric" data-action="gear-filter" data-id="${E(x.id)}" style="text-align:left;cursor:pointer"><div class="muted">${E(x.name)}</div><strong>${db.gear.filter(g=>g.inventoryId===x.id).reduce((a,g)=>a+(+g.qty||0),0)}</strong><small>${db.gear.filter(g=>g.inventoryId===x.id).length} références · ${ui.gearInv===x.id?'Sélectionné':'Afficher'}</small></button>`).join('')}</div>
<div class="grid split">${panel('Inventaires de matériel',`<div class="between wrap mb"><div class="pill-row"><button class="choice ${ui.gearInv==='all'?'sel':''}" data-action="gear-filter" data-id="all">Tous</button>${inv.map(x=>`<button class="choice ${ui.gearInv===x.id?'sel':''}" data-action="gear-filter" data-id="${E(x.id)}">${E(x.name)}</button>`).join('')}</div></div>${list.length?`<div class="list">${list.map(gearCard).join('')}</div>`:empty('Aucun équipement enregistré','Ajoutez votre matériel en précisant son emplacement réel.')}`,'STOCK PHYSIQUE',btn('+ Inventaire','new-inventory'))}
${panel('Préparer un voyage',`<p class="secondary">L'inventaire « Vacances / Voyage » contient le matériel effectivement transporté. Vous pouvez également combiner plusieurs inventaires pour une session, mais vous restez responsable de vérifier que l'équipement est présent.</p><div class="notice"><b>Règle de disponibilité :</b> FISHORA utilise uniquement les inventaires sélectionnés dans le plan et les équipements dont la quantité est supérieure à zéro.</div><div class="quickbar">${btn('Créer un plan','goto-plan','','btn-primary')}${btn('Transférer un article','transfer-from-list')}</div><div class="divider"></div><b>Catégories principales</b><div class="list mt">${types.slice(0,9).map(t=>`<div class="between"><span class="secondary">${E(t)}</span><b>${db.gear.filter(g=>g.type===t&&(ui.gearInv==='all'||g.inventoryId===ui.gearInv)).reduce((a,x)=>a+(+x.qty||0),0)}</b></div>`).join('')}</div>`,'INVENTAIRES GÉOGRAPHIQUES')}</div>`}
function gearForm(g){return `<form data-form="gear" class="stack"><input type="hidden" name="id" value="${E(g?.id||'')}">${field('Nom de l’équipement','name',input('name',g?.name||'','text','required maxlength="100"'))}<div class="form-row">${field('Catégorie','type',sel('type',types,g?.type||'Canne'))}${field('Quantité physique','qty',input('qty',g?.qty??1,'number','min="0" max="9999" step="1" required'))}</div>${field('Emplacement réel / inventaire','inventoryId',sel('inventoryId',db.inventories.map(x=>[x.id,x.name]),g?.inventoryId||db.settings.mainInventory))}${field('Technique / caractéristiques','notes',`<textarea id="f_notes" name="notes" maxlength="1000" placeholder="Puissance, taille, coloris, compatibilité, usages…">${E(g?.notes||'')}</textarea>`)}<div class="field"><label for="gearPhoto">Photo facultative (compressée et sauvegardée localement)</label><input type="file" id="gearPhoto" name="photo" accept="image/*"></div><button class="btn btn-primary" type="submit">Enregistrer l’équipement</button></form>`}
function transferGear(g){modal('Transférer du matériel entre inventaires',`<form data-form="transfer" class="stack"><input type="hidden" name="id" value="${E(g.id)}"><div class="notice neutral"><b>${E(g.name)}</b><br>Actuellement : ${E(invName(g.inventoryId))} · quantité ${num(g.qty)}.</div>${field('Destination physique','inventoryId',sel('inventoryId',db.inventories.filter(x=>x.id!==g.inventoryId).map(x=>[x.id,x.name]),'trip'))}${field('Quantité à transférer','qty',input('qty',g.qty,'number',`min="1" max="${g.qty}" step="1" required`))}<div class="notice warn">Un transfert retire la quantité de l'inventaire de départ et l'ajoute à celui d'arrivée. Il ne s'agit pas d'une simple sélection virtuelle.</div><button class="btn btn-primary" type="submit">Confirmer le transfert</button></form>`)}
function sessionSummary(s){return `<div class="item"><div class="item-main"><b>${E(s.name||'Session de pêche')}</b><small>${niceDate(s.date)} · ${E(s.place||'Lieu non indiqué')} · ${arr(s.catches).length} capture(s) · ${num(s.duration||0)} min ${s.with?' · Avec '+E(s.with):''} · ${s.status==='active'?'En cours':'Terminée'}</small></div><div class="item-actions">${btn('Ouvrir','open-session',`data-id="${E(s.id)}"`,'btn-soft')}${btn('Supprimer','delete-session',`data-id="${E(s.id)}"`,'btn-danger')}</div></div>`}
function sessionDetails(s){return `<div class="stack"><div class="between wrap"><div><b>${E(s.name)}</b><p class="secondary no-margin">${niceDate(s.date)} · ${E(s.place)} · ${E(s.technique||'Technique libre')}</p></div>${badge(s.status==='active'?'En cours':'Terminée',s.status==='active'?'':'tag-neutral')}</div><div class="grid four"><div class="metric"><div class="muted">Durée enregistrée</div><strong>${s.status==='active'?num(Math.round((Date.now()-new Date(s.startedAt||Date.now()))/60000)):(num(s.duration||0))}<small> min</small></strong></div><div class="metric"><div class="muted">Captures</div><strong>${arr(s.catches).length}</strong></div><div class="metric"><div class="muted">Conservées</div><strong>${arr(s.catches).filter(x=>x.action==='kept').length}</strong></div><div class="metric"><div class="muted">Relâchées</div><strong>${arr(s.catches).filter(x=>x.action==='released').length}</strong></div></div>
<p class="secondary">Points GPS enregistrés : ${arr(s.track).length} · distance observée : ${num(s.distanceKm||0,2)} km. Suivi possible uniquement lorsque cette page reste active, selon les autorisations iOS.</p><div class="quickbar">${btn('+ Ajouter une capture','add-catch',`data-id="${E(s.id)}"`,'btn-primary')}${s.status==='active'?btn(ui.gpsWatch!==null?'Arrêter GPS':'Activer suivi GPS','toggle-gps',`data-id="${E(s.id)}"`):''}${s.status==='active'?btn('Terminer la sortie','finish-session',`data-id="${E(s.id)}"`,'btn-danger'):btn('Reprendre la session','resume-session',`data-id="${E(s.id)}"`)}${btn('Dictée de note','voice',`data-id="${E(s.id)}"`)}</div>
${arr(s.catches).length?`<div class="list">${s.catches.map(c=>`<div class="item">${c.photo?`<img class="photo-thumb" src="${E(c.photo)}" alt="Photo de capture">`:'<div class="marker-icon">♧</div>'}<div class="item-main"><b>${E(c.species||'Espèce non confirmée')}</b><small>${c.length?E(c.length)+' cm · ':''}${c.weight?E(c.weight)+' kg · ':''}${c.action==='released'?'Relâchée':c.action==='kept'?'Conservée':'Statut non précisé'} · ${E(c.notes||'')}</small></div>${btn('×','delete-catch',`data-id="${E(s.id)}" data-catch="${E(c.id)}"`,'btn-danger')}</div>`).join('')}</div>`:empty('Aucune prise enregistrée','Une sortie sans capture doit également être enregistrée pour les statistiques.')}
<div class="field"><label>Notes de session</label><textarea id="sessionNotes" maxlength="2500" placeholder="Observations, météo, leurres qui ont fonctionné, profondeur…">${E(s.notes||'')}</textarea></div>${btn('Enregistrer les notes','save-session-notes',`data-id="${E(s.id)}"`,'btn-soft')} ${btn('Modifier les participants','cap-edit-companions',`data-id="${E(s.id)}"`)} ${s.point?btn('Revoir le lieu','cap-session-point',`data-id="${E(s.id)}"`):''}
</div>`}
function viewSessions(){let active=db.sessions.find(x=>x.status==='active'),selected=db.sessions.find(x=>x.id===ui.selectedSession),list=cap.filtered(db.sessions,capState.filters);return `${heading('CARNET · MÉMOIRE DE PÊCHE','Mon carnet de pêche','Conservez aussi les sorties sans prise : elles améliorent la qualité des analyses.',btn('+ Démarrer une sortie','new-session','','btn-primary'))}
${active?`<div class="notice mb active-session">● Session active : <b>${E(active.name)}</b> · ${E(active.place)}. Le suivi en arrière-plan sur iPhone n’est pas garanti. ${btn('Ouvrir','open-session',`data-id="${E(active.id)}"`,'btn-soft')}</div>`:''}
${capCarnetFilter(db.sessions)}
${selected?`${panel('Session sélectionnée',sessionDetails(selected),'JOURNAL PERSONNEL')}<div class="section-head"><h2>Historique</h2>${btn('Fermer les détails','close-session')}</div>`:''}
<div class="grid split">${panel('Sorties enregistrées',list.length?`<div class="list">${list.map(sessionSummary).join('')}</div>`:db.sessions.length?empty('Aucune sortie pour ces filtres','Modifie les critères ou efface les filtres.'):empty('Aucune sortie enregistrée','Créez une session, même si vous ne capturez aucun poisson.'),'HISTORIQUE')}
${panel('Pourquoi tout noter ?',`<div class="steps"><div class="step"><span class="fancy-number">1</span><div class="step-content"><b>Conditions et effort</b><p class="secondary no-margin">Lieu, date, technique et minutes de pêche.</p></div></div><div class="step"><span class="fancy-number">2</span><div class="step-content"><b>Captures et photos</b><p class="secondary no-margin">Espèce choisie par vos soins, taille, poids, relâchée ou conservée.</p></div></div><div class="step"><span class="fancy-number">3</span><div class="step-content"><b>Analyse de progression</b><p class="secondary no-margin">Comparaisons calculées depuis vos vraies sessions. Aucun exemple fictif.</p></div></div></div><button class="btn btn-soft mt" data-page="analytics">Voir mes statistiques</button><div class="divider"></div><div class="notice warn">Le système ne détermine pas automatiquement l'espèce sur photo. Ne partagez pas les positions secrètes dans une capture d'écran ou un export non chiffré.</div>`,'COACH APPRENANT')}</div>`}
function sessionForm(p){const point=p?.point;return `<form data-form="session" class="stack">${point?'<input type="hidden" name="point" value="'+E(JSON.stringify(capLoc(point)))+'">':''}${field('Nom de la sortie','name',input('name',p?.name||'Session '+niceDate(isoDay()),'text','maxlength="90" required'))}<div class="form-row">${field('Date','date',input('date',p?.startDate||isoDay(),'date','required'))}${field('Durée déjà effectuée (minutes)','duration',input('duration','0','number','min="0" max="100000"'))}</div>${field('Lieu','place',input('place',p?.place||db.location.name,'text','required maxlength="120"'))}${field('Avec qui ? (facultatif)','with',input('with','','text','maxlength="150" placeholder="Ex. Paul, Léa"'))}${field('Technique','technique',sel('technique',[['leurres','Leurres'],['appats','Appâts'],['mouche','Mouche'],['bord','Bord'],['bateau','Bateau'],['autre','Autre']],p?.technique||'leurres'))}<div><b>Inventaires réellement disponibles pendant la session</b>${selectInventories(p?.invIds?.length?p.invIds:[db.settings.mainInventory])}</div><label class="checkline"><input type="checkbox" name="live" checked> Démarrer maintenant (mode pêche active)</label><button type="submit" class="btn btn-primary">Enregistrer ma session</button></form>`}
function catchForm(id,config={}){return `<form data-form="catch" class="stack">${config.context||'<input type="hidden" name="sessionId" value="'+E(id)+'">'}${config.point?'<input type="hidden" name="capturePoint" value="'+E(JSON.stringify(config.point))+'">':''}${field('Espèce identifiée / choisie manuellement','species',sel('species',[['','Espèce non confirmée'],...cat.map(x=>[x.name,x.name])],'') )}<div class="form-row">${field('Longueur en cm (facultatif)','length',input('length','','number','min="0" max="1500" step="0.1"'))}${field('Poids en kg (facultatif)','weight',input('weight','','number','min="0" max="1000" step="0.01"'))}</div>${field('Décision après capture','action',sel('action',[['unknown','Non précisé'],['released','Relâchée'],['kept','Conservée']],'unknown'))}${field('Observations / montage','notes',`<textarea name="notes" id="f_notes" maxlength="800"></textarea>`)}<div class="field"><label>Photo (compression automatique, optionnelle)</label><input type="file" name="photo" accept="image/*"></div><div class="notice warn">Identification d'espèce à confirmer. Les règles locales de conservation et de remise à l'eau prévalent.</div><button type="submit" class="btn btn-primary">Ajouter cette capture</button></form>`}
function calculateStats(){let ss=db.sessions,cc=ss.flatMap(s=>arr(s.catches).map(c=>({...c,date:s.date,technique:s.technique,place:s.place}))),totalMinutes=ss.reduce((v,s)=>v+(Number(s.duration)||0),0),zero=ss.filter(s=>!arr(s.catches).length).length;let speciesCount={},techniqueCount={},months={};cc.forEach(c=>{let nm=c.species||'Inconnue';speciesCount[nm]=(speciesCount[nm]||0)+1;});ss.forEach(s=>{let t=s.technique||'Autre';techniqueCount[t]=(techniqueCount[t]||0)+arr(s.catches).length;let month=String(s.date||'').slice(0,7);if(month)months[month]=(months[month]||0)+arr(s.catches).length});return {ss,cc,totalMinutes,zero,speciesCount,techniqueCount,months,cpue:totalMinutes>0?cc.length/(totalMinutes/60):null}}
function miniChart(entries){if(!entries.length)return empty('Aucune donnée graphique','Enregistrez quelques sessions pour afficher les tendances.');const data=entries.slice(-9),max=Math.max(1,...data.map(x=>x[1]));const W=550,H=192;return `<svg class="chart" role="img" aria-label="Graphique des captures" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><line x1="18" y1="156" x2="535" y2="156" stroke="currentColor" stroke-opacity=".12"/>${data.map((x,i)=>{let slot=500/data.length,xp=30+i*slot,width=slot*.62,height=128*x[1]/max;return `<rect x="${xp}" y="${156-height}" width="${width}" height="${height}" rx="5" fill="#15ad9e" opacity="${.73+.25*(i/data.length)}"/><text x="${xp+width/2}" y="${Math.max(14,151-height)}" fill="currentColor" font-size="11" text-anchor="middle">${x[1]}</text><text x="${xp+width/2}" y="176" fill="currentColor" opacity=".65" font-size="9" text-anchor="middle">${E(x[0].slice(-7))}</text>`}).join('')}</svg>`}
function viewAnalytics(){let st=calculateStats(),top=Object.entries(st.speciesCount).sort((a,b)=>b[1]-a[1]),months=Object.entries(st.months).sort((a,b)=>a[0].localeCompare(b[0]));return `${heading('STATISTIQUES · AIDE À LA DÉCISION','Mes statistiques','Des indicateurs issus de votre carnet personnel, pas de données de démonstration.','')}
<div class="grid four mb"><div class="metric"><span class="muted">Sorties totales</span><strong>${st.ss.length}</strong><small>${st.zero} sans capture</small></div><div class="metric"><span class="muted">Captures totales</span><strong>${st.cc.length}</strong><small>Espèces documentées : ${Object.keys(st.speciesCount).length}</small></div><div class="metric"><span class="muted">Effort de pêche</span><strong>${num(st.totalMinutes/60,1)} <small>h</small></strong><small>Durée renseignée des sessions</small></div><div class="metric"><span class="muted">Captures par heure (CPUE)</span><strong>${st.cpue!==null?num(st.cpue,2):'—'}</strong><small>Déclaratif, sans correction par conditions</small></div></div>
${st.ss.length<5?`<div class="notice warn mb">Échantillon de ${st.ss.length} sortie(s) : insuffisant pour des conclusions solides. Les comparaisons ne prouvent pas une causalité et dépendent de la qualité des données saisies.</div>`:''}
<div class="grid two mb">${panel('Captures par mois',miniChart(months),'TENDANCE PERSONNELLE')}${panel('Mes espèces les plus fréquentes',top.length?`<div class="list">${top.slice(0,8).map(([name,count])=>`<div class="item"><div class="item-main"><b>${E(name)}</b><div class="scorebar mt"><span style="width:${100*count/Math.max(...top.map(v=>v[1]))}%"></span></div></div><strong>${count}</strong></div>`).join('')}</div>`:empty('Pas encore de captures'),'DIVERSITÉ & RÉSULTATS')}</div>
<div class="grid two mb">${panel('Comparaison par technique',Object.keys(st.techniqueCount).length?`<div class="list">${Object.entries(st.techniqueCount).map(([k,v])=>`<div class="item"><b>${E(k)}</b><strong>${v} prise(s)</strong></div>`).join('')}</div>`:empty('Pas de technique documentée'),'ANALYSE OPÉRATIONNELLE')}${panel('Mon coach analytique',`<div class="stack"><div class="bubble"><b>Observation</b><p class="secondary no-margin">${st.ss.length?`${st.zero} sortie(s) sans capture sur ${st.ss.length}. Conservez ces données pour éviter un biais de sélection.`:'Commencez par enregistrer une sortie, même sans poisson.'}</p></div><div class="bubble"><b>Prochaine étape</b><p class="secondary no-margin">${st.totalMinutes===0?'Renseignez la durée des sessions pour mesurer les captures par heure.':st.ss.length<5?'Accumulez plusieurs sessions avant de comparer les techniques.':'Comparez les techniques à effort comparable et avec des conditions similaires.'}</p></div><div class="bubble"><b>Qualité</b><p class="secondary no-margin">L’application ne prétend pas apprendre un modèle statistique fiable sans volume suffisant ni validation. Les analyses restent descriptives.</p></div></div>`,'PROGRESSION EXPLICABLE')}</div>`}
function eventICS(p,reminder=false){const esc=t=>String(t??'').replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,'\\n');const dt=x=>String(x||'').replace(/-/g,'');let slots=arr(p.confirmedSlots);let tz=planWeatherData(p)?.timezone||p.timezone||'';tz=/^[A-Za-z_]+\/[A-Za-z_\/+-]+$/.test(tz)?tz:'';const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';let events=slots.map(x=>{let d1=dt(x.date)+'T'+(x.startHour||'09:00').replace(':','')+'00',d2=dt(x.date)+'T'+(x.endHour||'18:00').replace(':','')+'00';let desc=esc('FISHORA · '+(p.notes||'')+' · Technique : '+(x.technique||p.technique||'à définir')+' · Matériel : '+arr(p.invIds).map(invName).join(', ')+' · Conseils et liste détaillés dans FISHORA');let lines=['BEGIN:VEVENT','UID:'+p.id+'-'+x.id+'@fishora.local','DTSTAMP:'+stamp,(tz?'DTSTART;TZID='+tz+':':'DTSTART:')+d1,(tz?'DTEND;TZID='+tz+':':'DTEND:')+d2,'SUMMARY:'+esc('Pêche · '+p.name),'LOCATION:'+esc(x.place||p.place),'DESCRIPTION:'+desc];if(reminder)lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Préparer matériel et vérifier les conditions','TRIGGER:-P1D','END:VALARM');lines.push('END:VEVENT');return lines.join('\r\n')});return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FISHORA V2.1//Fishing Calendar FR//EN','CALSCALE:GREGORIAN',...events,'END:VCALENDAR',''].join('\r\n')}
function planRow(p){let best=findBest(p);return `<div class="item"><div class="item-main"><b>${E(p.name)}</b><small>${niceDate(p.startDate)}${p.endDate!==p.startDate?' → '+niceDate(p.endDate):''} · ${E(p.place)} · ${arr(p.invIds).map(invName).map(E).join(' + ')}</small><small>${arr(p.confirmedSlots).length} créneau(x) retenu(s) · ${best?'Meilleure fenêtre proposée : '+niceDate(best.date)+' '+best.label:'Prévisions indisponibles'}</small></div><div class="item-actions">${btn('Détails','open-plan',`data-id="${E(p.id)}"`,'btn-soft')}${btn('Calendrier','calendar',`data-id="${E(p.id)}"`)}${btn('Préparer','packing',`data-id="${E(p.id)}"`)}</div></div>`}
function packing(p){let mat=materialPlan(p),packed=p.packed||{},all=db.gear.filter(g=>arr(p.invIds).includes(g.inventoryId)&&g.qty>0);return `<div class="stack"><div class="notice neutral"><b>${E(p.name)}</b> · ${niceDate(p.startDate)}<br>Inventaires : ${E(arr(p.invIds).map(invName).join(' + '))}.</div><p class="secondary">Cochez ce qui est effectivement préparé ou emporté. Une catégorie présente en stock n'est pas nécessairement dans le sac.</p><div class="checklist">${all.map(g=>`<label class="checkline ${packed[g.id]?'done':''}"><input type="checkbox" data-action="pack-check" data-id="${E(p.id)}" data-gear="${E(g.id)}" ${packed[g.id]?'checked':''}><span><b>${E(g.name)}</b> · ${E(g.type)} · ${E(invName(g.inventoryId))} · ${num(g.qty)} unité(s)</span></label>`).join('')||empty('Inventaires sélectionnés vides','Ajoutez du matériel ou choisissez un autre inventaire.')}</div><div class="divider"></div><b>Matériel à emporter ou éventuellement acheter</b><div class="list">${mat.filter(m=>m.status!=='available').map(x=>`<div class="item"><div class="item-main"><b>${E(x.name)}</b><small>${x.status==='bring'?'Possédé ailleurs : '+E(x.item)+'. À transférer avant départ.':'Non inventorié : à trouver, emprunter ou acheter seulement si nécessaire.'}</small></div>${badge(x.status==='bring'?'À emporter':'Manquant','tag-warn')}</div>`).join('')||badge('Les catégories de base sont couvertes')}</div><button class="btn btn-soft" data-action="copy-missing" data-id="${E(p.id)}">Copier les éléments manquants</button></div>`}
function viewOrganizer(){let plans=[...db.plans].sort((a,b)=>a.startDate.localeCompare(b.startDate));return `${heading('ORGANISATEUR · VACANCES','Agenda & listes','Agenda personnel, listes de matériel, rappels et itinéraires, sans serveur ni compte.',btn('+ Nouvelle sortie','new-plan','','btn-primary'))}
<div class="grid split mb">${panel('Calendrier de pêche',plans.length?`<div class="list">${plans.map(planRow).join('')}</div>`:empty('Aucune sortie planifiée','Ajoutez des dates de vacances imposées ou laissez l’application suggérer les jours les plus intéressants.'),'MES DATES')}
${panel('Intégration gratuite',`<div class="steps"><div class="step"><span class="fancy-number">1</span><div class="step-content"><b>Apple Calendrier / autre agenda</b><p class="secondary no-margin">Fichier .ics pour chaque sortie. Le calendrier système reste sous votre contrôle.</p></div></div><div class="step"><span class="fancy-number">2</span><div class="step-content"><b>Rappels de préparation</b><p class="secondary no-margin">L'événement exporté contient une alerte de préparation 24 h avant (si votre agenda la prend en charge).</p></div></div><div class="step"><span class="fancy-number">3</span><div class="step-content"><b>Navigation</b><p class="secondary no-margin">Ouverture dans Apple Plans ou Google Maps : l'itinéraire reste à vérifier.</p></div></div></div><button class="btn btn-soft mt" data-action="notify-test">Tester une notification locale</button><div class="notice warn mt">Le navigateur ne donne pas accès à la lecture automatique de vos agendas Apple. Sans serveur push, aucune notification de fond n'est garantie.</div>`,'CALENDRIER & NAVIGATION')}</div>`}
function validateBackup(d){if(!d||typeof d!=='object'||d.schema!==2||!Array.isArray(d.inventories)||!Array.isArray(d.gear)||!Array.isArray(d.plans)||!Array.isArray(d.sessions)||!Array.isArray(d.spots))throw Error('Format FISHORA V2 invalide.');if(d.inventories.length>100||d.gear.length>5000||d.plans.length>5000||d.sessions.length>10000||d.spots.length>10000)throw Error('Sauvegarde trop volumineuse.');for(let inv of d.inventories){if(typeof inv.id!=='string'||typeof inv.name!=='string')throw Error('Inventaire invalide')}for(let g of d.gear){if(typeof g.name!=='string'||typeof g.inventoryId!=='string'||typeof g.type!=='string')throw Error('Équipement invalide')}for(let p of d.plans){if(typeof p.id!=='string'||!Array.isArray(p.invIds)||typeof p.startDate!=='string')throw Error('Plan invalide')}for(let s of d.sessions){if(!Array.isArray(s.catches)||typeof s.id!=='string')throw Error('Session invalide')}return true}
function viewSettings(){let old=0;try{old=arr(JSON.parse(localStorage.getItem('fishora_journal_v1')||'[]')).length}catch{};return `${heading('PRIVÉ · LOCAL-FIRST','Réglages & sauvegardes','Votre carnet, vos inventaires et vos spots restent sur cet appareil. La sauvegarde est votre responsabilité.','')}
<div class="grid two mb">${panel('Configuration personnelle',`<form data-form="settings" class="stack">${field('Apparence','theme',sel('theme',[['light','Clair · Apple premium'],['dark','Sombre · Océan profond']],db.settings.theme))}${field('Unités de distance','units',sel('units',[['metric','Kilomètres'],['imperial','Miles']],db.settings.units))}${field('Pratique habituelle','level',sel('level',[['debutant','Découverte'],['intermediaire','Intermédiaire'],['expert','Expert']],db.settings.level))}${field('Inventaire privilégié au démarrage','mainInventory',sel('mainInventory',db.inventories.map(x=>[x.id,x.name]),db.settings.mainInventory))}<button class="btn btn-primary" type="submit">Enregistrer les préférences</button></form>`,'PERSONNALISATION')}
${panel('Sauvegardes et récupération',`<p class="secondary">Exportez un fichier JSON contenant les plans, inventaires, spots et captures (y compris les photos intégrées). Un fichier exporté n'est pas chiffré. Stockez-le dans un espace privé.</p><div class="stack"><button class="btn btn-primary" data-action="backup">↓ Télécharger la sauvegarde complète</button><button class="btn btn-soft" data-action="import-backup">↑ Restaurer une sauvegarde</button>${old?`<button class="btn btn-outline" data-action="legacy">Migrer ${old} ancienne(s) entrée(s) V1.1</button>`:''}<button class="btn btn-outline" data-action="export-csv">Exporter les sessions en CSV</button></div><p class="micro mt">Avant import, une copie locale est exportée automatiquement. L'import valide la structure et remplace les données V2 après confirmation. Aucune synchronisation automatique entre appareils.</p>`,'COFFRE-FORT PERSONNEL')}</div>
<div class="grid two mb">${panel('Transparence et sources',`<div class="source-list">${SOURCES.map(x=>`<div class="between"><span class="secondary">${E(x[0])}</span><a href="${E(x[2])}" target="_blank" rel="noopener">${E(x[1])} ↗</a></div>`).join('')}</div><div class="notice neutral mt">Prévisions météo = modélisées. Spots publics = données communautaires. Espèces et techniques = guides généraux. Scores = règles heuristiques. Réglementation = non certifiée localement. Bathymétrie 3D et identification automatique : non disponibles dans ce paquet.</div>`,'MÉTHODOLOGIE')}
${panel('Application, confidentialité et maintenance',`<div class="list"><div class="item"><div class="item-main"><b>Version installée</b><small>FISHORA 2.2 · GitHub Pages · PWA · aucun compte requis</small></div>${badge('Local-first')}</div><div class="item"><div class="item-main"><b>Connexion</b><small>${navigator.onLine?'En ligne':'Hors connexion'} · données en cache si précédemment chargées</small></div></div><div class="item"><div class="item-main"><b>Capacités non disponibles</b><small>Navigation certifiée, serveur de synchronisation, moteur IA multimodal spécialisé, alertes push garanties, lecture agenda Apple, profondeur bathymétrique globale</small></div></div></div><div class="divider"></div><div class="notice warn">GitHub Pages publie les fichiers de l'application, pas vos informations privées. N'ajoutez jamais votre sauvegarde personnelle au dépôt public. Attention : effacer les données Safari peut supprimer le carnet local.</div><div class="quickbar">${btn('Recharger les données météo','refresh','','btn-soft')}${btn('Exporter avant changement','backup')}${btn('Installer sur iPhone','install-help')}</div>`,'SÉCURITÉ & LIMITES')}</div>`}
function value(form,n){return String(new FormData(form).get(n)||'').trim()}
function parseCoords(lat,lon){let a=Number(lat),b=Number(lon);if(!Number.isFinite(a)||!Number.isFinite(b)||a < -90||a > 90||b < -180||b > 180)throw Error('Coordonnées GPS invalides.');return {lat:a,lon:b}}
function requireConfirm(message){return window.confirm(message)}
function updateLocation(loc){if(ui.page==='terrain')fieldState.context='here';db.location={name:loc.name||'Position personnalisée',...parseCoords(loc.lat,loc.lon),env:loc.env||db.location.env,country:loc.country||'',confirmed:true};ui.weather=null;ui.marine=null;ui.externalSpots=[];ui.observations=[];ui.selectedDate=null;ui.pressureHour=undefined;save();close();render();getWeather();toast('Zone actualisée. Les inventaires ne sont pas modifiés automatiquement.')}
function oldEntries(){try{return arr(JSON.parse(localStorage.getItem('fishora_journal_v1')||'[]'))}catch{return[]}}
function migrateLegacy(){let entries=oldEntries();if(!entries.length){toast('Ancien carnet vide.');return}if(!requireConfirm(`Importer ${entries.length} entrée(s) du carnet FISHORA V1.1 ? Les données V1.1 originales resteront intactes.`))return;let existing=new Set(db.sessions.map(s=>s.legacyId).filter(Boolean));let imported=0;for(let v of entries){if(!v||typeof v!=='object')continue;let legacyId=String(v.id||v.date+'|'+(v.spot||v.place||'')+'|'+imported);if(existing.has(legacyId))continue;let date=String(v.date||isoDay()).slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date))date=isoDay();let catches=[];let sp=String(v.species||v.fish||'');if(sp&&sp!=='—'){catches.push({id:uid(),species:sp,length:'',weight:String(v.weight||''),action:'unknown',notes:'Import V1.1'});}db.sessions.push({id:uid(),legacyId,name:String(v.title||v.name||'Ancienne sortie V1.1'),date,place:String(v.place||v.spot||'Lieu non précisé'),technique:String(v.technique||''),invIds:[],duration:Number(v.duration)||0,status:'done',notes:String(v.notes||v.comment||''),catches,rawLegacy:v});imported++}save();render();toast(`${imported} entrée(s) importée(s). Une copie brute V1.1 est conservée dans la sauvegarde.`)}
function sessionExportCSV(){const rows=[['Date','Session','Lieu','Technique','Durée (min)','Espèce','Longueur (cm)','Poids (kg)','Statut de capture']];for(let s of db.sessions){if(!arr(s.catches).length)rows.push([s.date,s.name,s.place,s.technique,s.duration,'','','','Aucune prise']);else for(let c of s.catches)rows.push([s.date,s.name,s.place,s.technique,s.duration,c.species,c.length,c.weight,c.action]);}const escCSV=x=>'"'+String(x??'').replace(/"/g,'""')+'"';download('FISHORA_sessions_'+isoDay()+'.csv','\uFEFF'+rows.map(r=>r.map(escCSV).join(';')).join('\r\n'),'text/csv;charset=utf-8')}
async function photoData(file){if(!file||!file.size)return'';if(!file.type.startsWith('image/'))throw Error('Choisissez une image.');if(file.size>18*1024*1024)throw Error('Photo supérieure à 18 Mo.');return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('Lecture de photo impossible'));reader.onload=()=>{const im=new Image();im.onload=()=>{try{const scale=Math.min(1,900/Math.max(im.naturalWidth,im.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0,canvas.width,canvas.height);let data=canvas.toDataURL('image/jpeg',.54);if(data.length>350000)throw Error('Photo trop volumineuse pour le stockage local. Recadrez-la.');resolve(data)}catch(err){reject(err)}};im.onerror=()=>reject(Error('Format photo non reconnu'));im.src=reader.result};reader.readAsDataURL(file)})}
function saveBackup(){download('FISHORA_sauvegarde_'+isoDay()+'.json',JSON.stringify({kind:'fishora-backup',exportedAt:new Date().toISOString(),data:db},null,2));toast('Sauvegarde téléchargée. Conservez-la dans un espace privé (non chiffrée).')}
function showImport(){modal('Restaurer une sauvegarde FISHORA',`<form data-form="import" class="stack"><div class="notice warn">Une restauration remplace les données V2 actuelles. Une sauvegarde de précaution sera d'abord téléchargée, puis votre confirmation sera demandée.</div><div class="field"><label>Fichier JSON exporté par FISHORA</label><input type="file" name="file" accept="application/json,.json" required></div><button type="submit" class="btn btn-primary">Lire et valider le fichier</button></form>`)}
function showPack(id){let p=db.plans.find(p=>p.id===id);if(!p)return;modal('Préparation · '+p.name,packing(p))}
function copyMissing(p){let mat=materialPlan(p),x=mat.filter(m=>m.status!=='available');let msg=x.length?x.map(z=>'• '+(z.status==='bring'?'À emporter : ':'Absent · achat éventuel : ')+z.name+(z.item?' ('+z.item+')':'')).join('\n'):'Aucune catégorie principale manquante selon l’inventaire.';if(navigator.clipboard?.writeText){navigator.clipboard.writeText(msg).then(()=>toast('Liste copiée.')).catch(()=>modal('Liste à copier',`<textarea class="text-input" rows="8">${E(msg)}</textarea>`))}else modal('Liste à copier',`<textarea class="text-input" rows="8">${E(msg)}</textarea>`)}
function openMaps(place,lat,lon){let target=lat!=null&&lon!=null&&Number.isFinite(+lat)&&Number.isFinite(+lon)?`${lat},${lon}`:String(place||'');if(!target){toast('Aucune destination définie.');return}window.open('https://maps.apple.com/?daddr='+encodeURIComponent(target),'_blank','noopener,noreferrer')}
function showInstall(){modal('Installer FISHORA sur vos appareils',`<div class="stack"><div class="step"><span class="fancy-number">1</span><div class="step-content"><b>iPhone / iPad</b><p class="secondary no-margin">Ouvrez le site publié dans Safari → Partager → Sur l'écran d’accueil → Ajouter.</p></div></div><div class="step"><span class="fancy-number">2</span><div class="step-content"><b>Ordinateur</b><p class="secondary no-margin">Dans Chrome ou Edge, utilisez « Installer l'application » dans le menu ou la barre d'adresse.</p></div></div><div class="step"><span class="fancy-number">3</span><div class="step-content"><b>Données personnelles</b><p class="secondary no-margin">Un iPhone et un PC n'ont pas le même stockage. Exportez/importez une sauvegarde pour retrouver vos données.</p></div></div><div class="notice warn">L'installation exige HTTPS (GitHub Pages). Hors ligne : interface, carnet, inventaires et derniers calculs stockés ; les cartes externes et prévisions fraîches nécessitent Internet.</div></div>`)}
function showTutorial(){modal('Bienvenue dans FISHORA',`<div class="stack"><div class="step"><span class="fancy-number">1</span><div class="step-content"><b>Choisissez votre zone</b><p class="secondary no-margin">GPS sur demande ou recherche internationale. Le lieu initial est seulement indicatif.</p></div></div><div class="step"><span class="fancy-number">2</span><div class="step-content"><b>Ajoutez vos inventaires</b><p class="secondary no-margin">France, Espagne, Vacances : chaque article est localisé physiquement dans un inventaire.</p></div></div><div class="step"><span class="fancy-number">3</span><div class="step-content"><b>Préparez vos sorties</b><p class="secondary no-margin">Les meilleurs jours ou vos propres dates. L'application croise les créneaux avec les équipements disponibles.</p></div></div><div class="step"><span class="fancy-number">4</span><div class="step-content"><b>Sauvegardez régulièrement</b><p class="secondary no-margin">Vos données ne sont pas envoyées automatiquement vers un compte ou un cloud.</p></div></div><button class="btn btn-primary" data-action="close">Commencer à explorer</button></div>`)}
const terrain=window.FishoraTerrain;
const fieldState={pace:'holiday',prepChecks:{},mode:'now',context:'here',technique:'',species:'',access:'',obs:'',inventory:'',busy:false};
try{
 const saved=JSON.parse(localStorage.getItem('fishora_field_prefs')||'null');
 if(saved&&typeof saved==='object'){
  for(const key of ['context','technique','species','access','obs','inventory'])if(typeof saved[key]==='string'&&saved[key].length<=250)fieldState[key]=saved[key];
  if(['now','prepare','scout'].includes(saved.mode))fieldState.mode=saved.mode;
  if(saved.pace==='intensive')fieldState.pace=saved.pace;
  if(saved.prepChecks&&typeof saved.prepChecks==='object')fieldState.prepChecks=Object.fromEntries(Object.entries(saved.prepChecks).filter(([k,v])=>k.length<=450&&Array.isArray(v)).slice(0,35));
  if(terrain?.coords(saved.candidate)&&typeof saved.candidate.name==='string')fieldState.candidate={...terrain.coords(saved.candidate),env:saved.candidate.env==='sea'?'sea':'fresh',name:saved.candidate.name.slice(0,100),kind:String(saved.candidate.kind||'').slice(0,100),confirmed:true};
 }
}catch{}
const saveFieldPrefs=()=>{try{localStorage.setItem('fishora_field_prefs',JSON.stringify({...fieldState,busy:false}));}catch{}};
const terrainPlans=()=>arr(db.plans).filter(p=>terrain?.coords(p)).sort((a,b)=>a.startDate.localeCompare(b.startDate));
function fieldContext(){
 if(fieldState.context==='candidate'&&terrain?.coords(fieldState.candidate))return {id:'point:'+terrain.cacheKey(fieldState.candidate),loc:fieldState.candidate};
 if(fieldState.context.startsWith('plan:')){
  const p=terrainPlans().find(p=>'plan:'+p.id===fieldState.context);
  if(p)return {id:fieldState.context,loc:{name:p.place,lat:p.lat,lon:p.lon,env:p.env,country:p.country||'',confirmed:true},plan:p};
 }
 if(fieldState.context.startsWith('spot:')){
  const s=arr(db.spots).find(s=>'spot:'+s.id===fieldState.context);
  if(s)return {id:fieldState.context,loc:{...s,env:s.env||db.location.env,confirmed:true}};
 }
 if(fieldState.context.startsWith('pack:')){
  const p=arr(db.fieldPacks).find(p=>'pack:'+p.id===fieldState.context);
  if(p)return {id:p.id,loc:p.location,stored:p};
 }
 return {id:'here:'+(terrain.cacheKey(db.location)||''),loc:db.location};
}
function fieldSaved(c){
 const key=terrain.cacheKey(c.loc);
 return key?arr(db.fieldPacks).find(p=>p?.id===c.id&&terrain.cacheKey(p?.location)===key)||null:null;
}
function fieldWeather(loc){
 const key=terrain.cacheKey(loc);if(!key||!loc.confirmed)return null;
 try{const entry=JSON.parse(localStorage.getItem(key));if(entry?.weather)return terrain.relevantSnapshot({...entry,legacyKey:key},loc);}catch{}
 return null;
}
function fieldInventory(c){
 if(fieldState.inventory==='auto'||!fieldState.inventory){
  if(c.plan?.invIds?.length)return c.plan.invIds;
  if(fieldState.mode==='now'){const s=db.sessions.find(s=>s.status==='active');if(s?.invIds?.length)return s.invIds;}
  return [db.settings.mainInventory].filter(Boolean);
 }
 return db.inventories.some(i=>i.id===fieldState.inventory)?[fieldState.inventory]:[];
}
function fieldWindows(snapshot,c,p){
 const q=terrain.status(snapshot,Date.now(),navigator.onLine);
 if(!['fresh','cached'].includes(q.kind))return [];
 const forecast=snapshot.weather, h=forecast.hourly, marine=snapshot.marine;
 const mm=list=>arr(list?.hourly?.time);
 const choice=h.time.map((t,i)=>{
  if(t<q.clock||(p.mode==='fixed'&&arr(p.fixedDays).length&&!p.fixedDays.includes(t.slice(0,10)))||(p.startDate&&t.slice(0,10)<p.startDate)||(p.endDate&&t.slice(0,10)>p.endDate))return null;
  const n=makeHour(forecast,i),mid=mm(marine).indexOf(t);
  const a=p.startHour||'06:00',b=p.endHour||'21:00',time=t.slice(11,16);
  if(time<a||time>=b||n.wind===null||n.rain===null||n.wind>=45||n.rain>=85||[95,96,99].includes(DT(h.weather_code?.[i])))return null;
  if(c.loc.env==='sea'&&(mid<0||DT(marine.hourly.wave_height?.[mid])===null||DT(marine.hourly.wave_height?.[mid])>=2))return null;
  return {...n,score:fishWindow(n,p,marine)};
 }).filter(x=>x?.score!=null).sort((a,b)=>b.score-a.score);
 const used=new Set();return choice.filter(n=>!used.has(n.date)&&(used.add(n.date),true)).slice(0,3);
}
function gearBlock(rows,onlyHere){
 return rows.map(m=>'<div class="field-gear"><div><b>'+E(m.name)+'</b>'+(m.item?'<small>'+E(m.item)+'</small>':'')+'</div>'+badge(m.status==='available'?'Dans cet inventaire':m.status==='bring'?(onlyHere?'Pas sur place':'À récupérer ailleurs'):'Non répertorié',m.status==='available'?'tag-good':'tag-neutral')+'</div>').join('');
}
function sourceRule(c){
 const country=String(c.loc.country||'').toLowerCase(), n=String(c.loc.name||'').toLowerCase();
 const isFr=/france/.test(country+' '+n);
 const isEs=/espagne|españa|spain/.test(country+' '+n);
 const f=c.loc.env==='sea'?'https://www.service-public.gouv.fr/particuliers/vosdroits/F2118':'https://www.service-public.gouv.fr/particuliers/vosdroits/F2117';
 const andalucia=isEs&&/andaluc[ií]a|andalousie|marbella|m[áa]laga/.test(n)&&c.loc.env==='sea';
 const url=isFr?f:andalucia?'https://www.juntadeandalucia.es/servicios/sede/tramites/procedimientos/detalle/114.html':isEs?'https://www.mapa.gob.es/':null;
 const marine=isEs&&c.loc.env==='sea'?' · <a href="https://portus.puertos.es/" target="_blank" rel="noopener noreferrer">Puertos del Estado ↗</a>':'';
 const source=isFr?'Service Public · France':andalucia?'Licence locale · Junta de Andalucía':isEs?'Ministère espagnol (MAPA)':'';
 return (url?'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+source+' ↗</a>'+marine+' · ':'')+'Vérifie les règles locales, les droits d’accès et, en mer, le bulletin et les marées officielles. Aucun statut « autorisé » n’est déduit de la carte.';
}
function fieldOption(name,values,value,label){return field(label,name,sel(name,values,value,'id="f_'+name+'"'))}
function prepBoard(c,cond,material,access){
 const intensive=fieldState.pace==='intensive', marine=c.loc.env==='sea';
 const extras=marine
  ?[['shore',access==='bateau'?'Gilet vérifié, moyen d’alerte et sac étanche':'Chaussures adhérentes, pince et rangement contre le sel'],
    ['sea','Vérifier bulletin côtier, marées et accès au poste dans les sources locales']]
  :[['shore','Chaussures adaptées à la berge, pince et épuisette'],
    ['water','Vérifier les droits de pêche et le niveau du cours d’eau ou du plan d’eau']];
 if(intensive)extras.push(['spare','Montage et bas de ligne de rechange, seconde option de poste'],['duration','Eau, batterie de secours et lampe si tu prévois de rester tard']);
 else extras.push(['light','Un seul montage polyvalent, eau et une pochette pour les papiers']);
 if(cond.rain!==null&&cond.rain>=40)extras.push(['rain','Veste imperméable et protection pour le téléphone']);
 if(cond.temp!==null&&cond.temp<12)extras.push(['cold','Une couche chaude et un vêtement de rechange']);
 if(cond.temp!==null&&cond.temp>=24)extras.push(['heat','Eau supplémentaire et protection solaire']);
 if(cond.wind!==null&&cond.wind>=25&&!cond.warning)extras.push(['wind','Coupe-vent et un poste de repli abrité du vent']);
 const key=c.loc.confirmed?c.id+':'+(intensive?'intensif':'vacances')+':'+access:'';
 const marked=arr(fieldState.prepChecks?.[key]);
 const priorities=material.filter(m=>m.required&&m.status!=='available').slice(0,3);
 return '<section class="prep-board" aria-labelledby="prepTitle"><div class="prep-head"><div><span class="over">À EMPORTER</span><h2 id="prepTitle">Prépare ton sac</h2><p class="secondary">'+(c.loc.confirmed?E(c.loc.name):'Choisis d’abord une destination pour adapter cette liste.')+'</p></div><div class="prep-choice" role="group" aria-label="Rythme de pêche">'+[['holiday','Vacances'],['intensive','Pêche intensive']].map(([v,n])=>btn(n,'terrain-pace','data-id="'+v+'" aria-pressed="'+(v===(intensive?'intensive':'holiday'))+'"',v===(intensive?'intensive':'holiday')?'btn-primary':'btn-outline')).join('')+'</div></div>'+
 (c.loc.confirmed?'<p>'+ (intensive?'Prévois de quoi remplacer un montage abîmé ou changer de poste sans rentrer.':'Privilégie un sac léger, avec une seule technique facile à mettre en œuvre.')+'</p>'+
 (priorities.length?'<div class="prep-priority"><b>À vérifier en priorité dans ton matériel</b><ul>'+priorities.map(m=>'<li>'+E(m.name)+(m.status==='bring'?' · à récupérer dans un autre inventaire':' · non répertorié')+'</li>').join('')+'</ul></div>':'')+
 '<div class="prep-checks">'+extras.map(([id,label])=>'<label class="checkline"><input type="checkbox" data-action="prep-check" data-id="'+id+'" '+(marked.includes(id)?'checked':'')+'> '+E(label)+'</label>').join('')+'</div>'+
 '<p class="micro">'+(['fresh','cached'].includes(cond.kind)?'Les rappels météo reflètent les données proches de maintenant, pas les conditions à une date lointaine. ':'Sans météo exploitable, cette liste reste un mémo de préparation, pas un avis sur les conditions. ')+sourceRule(c)+'</p>':'')+'</section>';
}
function viewTerrain(){
 if(!terrain)return heading('FISHORA','Mode terrain indisponible','Recharge la version de l’application quand tu as du réseau.');
 const c=fieldContext(), saved=fieldSaved(c), wx=fieldWeather(c.loc), onlyHere=fieldState.mode==='now', observation=terrain.fieldTip(fieldState.obs);
 const env=c.loc.env, ids=fieldInventory(c), technique=fieldState.technique||c.plan?.technique||'', access=fieldState.access||c.plan?.access||'bord';
 const inventory=db.gear.filter(g=>ids.includes(g.inventoryId)), strategy=terrain.tactics({catalog:cat,env,technique,access,species:fieldState.species||c.plan?.species,gear:inventory});
 const conditions=terrain.conditions(wx,c.loc,Date.now(),navigator.onLine);
 const material=materialPlan({invIds:ids,technique:strategy.effective,env,access});
 const missing=material.filter(m=>m.required&&m.status!=='available'), stationAlert=fieldStationCaution(c.loc);
 const important=conditions.warning||!!stationAlert||['rising','exposed'].includes(fieldState.obs);
 const weatherNames={missing:'Aucune donnée météo pour ce lieu',expired:'Prévision hors période de validité',old:'Prévision enregistrée il y a plus de 4 heures',cached:'Prévision enregistrée · hors connexion',fresh:'Prévision Open-Meteo pour ce lieu'};
 const nowWeather=('<div class="field-facts"><span><small>Vent</small><b>'+num(conditions.wind)+' km/h</b></span><span><small>Risque de pluie</small><b>'+num(conditions.rain)+' %</b></span>'+(env==='sea'?'<span><small>Houle</small><b>'+num(conditions.wave,1)+' m</b></span>':'<span><small>Température de l’air</small><b>'+num(conditions.temp,1)+' °C</b></span>')+'</div>');
 const opts=[['here',db.location.name+(db.location.confirmed?'':' (indicatif)')],...(fieldState.candidate?[['candidate','Repère · '+fieldState.candidate.name]]:[]),...terrainPlans().map(p=>['plan:'+p.id,'Séjour · '+p.name]),...db.spots.filter(s=>terrain.coords(s)).map(s=>['spot:'+s.id,'Spot · '+s.name]),...arr(db.fieldPacks).filter(p=>p?.location?.name).map(p=>['pack:'+p.id,'Hors ligne · '+p.location.name])];
 if(!opts.some(o=>o[0]===fieldState.context))fieldState.context='here';
 const cfg={...(c.plan||{}),env,access,technique:strategy.effective}, best=fieldWindows(wx,c,cfg);
 const water=(ui.waterCandidates['terrain:'+c.id]||saved?.water||[]).filter(s=>terrain.coords(s)).slice(0,10);
 const observations=ui.planSpecies['terrain:'+c.id]||saved?.observations||[];
 let callout=important?'<div class="notice warn"><b>Priorité au repli.</b> ' +E(stationAlert||'Conditions défavorables signalées ou constatées.')+' Si l’accès ou le retour n’est pas sûr, n’engage pas la sortie.</div>':
 (env==='sea'&&conditions.marineMissing?'<div class="notice warn"><b>Mer non vérifiée.</b> Pas de houle exploitable : pas de créneau conseillé.</div>':(!c.loc.confirmed?'<div class="notice warn"><b>Choisis ta zone réelle.</b> La position par défaut n’est pas utilisée pour te recommander un créneau.</div>':''));
 const actions=fieldState.mode==='prepare'?['Ouvrir mon plan','plan']:fieldState.mode==='scout'?['Voir l’atlas','atlas']:['Ouvrir le carnet de pêche','sessions'];
 const selectedMode={now:'Au bord de l’eau',prepare:'Préparer ma sortie',scout:'Évaluer un endroit'};
 const nextAction=important?['Cherche un repli','Un signal défavorable prime sur tout horaire ou conseil de montage.','', '']:
  !c.loc.confirmed?['Choisis ta zone','Commence par ta destination, puis Fishora te propose les prochaines vérifications.','Ville, pays ou GPS','terrain-place']:
  ['missing','old','expired'].includes(conditions.kind)&&navigator.onLine?['Commence par les conditions','Les données actuelles sont absentes ou trop anciennes.','Actualiser les conditions','terrain-refresh']:
  fieldState.mode==='scout'&&!water.length&&navigator.onLine?['Repère un premier poste','Les lieux cartographiés sont des pistes à vérifier, pas une preuve de qualité.','Explorer les eaux alentour','terrain-water']:
  fieldState.mode==='prepare'&&!saved?['Prépare la fiche avant de partir','Enregistre le lieu et ton mémo d’accès avant de perdre la connexion.','Créer ma fiche','terrain-pack']:
  fieldState.mode==='prepare'&&missing.length?['Vérifie le matériel manquant','Regarde les équipements à récupérer et ceux réellement disponibles.','Ouvrir mon matériel','gear']:
  ['missing','old','expired'].includes(conditions.kind)?['Passe aux observations','La météo n’est pas exploitable hors connexion. Appuie-toi sur les observations, sans conclure que le poste est sûr.','', '']:
  ['Relève ce que tu observes','Eau claire, herbiers ou courant : le guide ajuste sa première piste en fonction de ta réponse.','', ''];

 return '<div class="field-shell"><section class="field-hero"><span class="label-over">FISHORA · CONSEILS TERRAIN</span><h1>'+selectedMode[fieldState.mode]+'</h1><p>Choisis ton lieu. Fishora te dit quoi vérifier, quoi prendre et par quoi commencer.</p><div class="field-modes" aria-label="Situation">'+Object.entries(selectedMode).map(([k,label])=>'<button type="button" class="btn '+(fieldState.mode===k?'btn-primary':'btn-outline')+'" data-action="terrain-mode" data-mode="'+k+'" aria-pressed="'+(fieldState.mode===k)+'">'+label+'</button>').join('')+'</div></section>'+
 '<section class="field-next"><div><span class="label-over">PROCHAINE ACTION</span><h2>'+E(nextAction[0])+'</h2><p>'+E(nextAction[1])+'</p></div>'+(nextAction[3]==='gear'?'<button type="button" class="btn btn-small btn-soft" data-page="gear">'+E(nextAction[2])+'</button>':nextAction[3]?btn(nextAction[2],nextAction[3],fieldState.busy?'disabled':'','btn-soft'):'')+'</section>'+
 (fieldState.mode==='prepare'?prepBoard(c,conditions,material,access):'')+
 '<details class="prep-options" '+(ui.fieldOptionsOpen||onlyHere?'open':'')+'><summary>Affiner le lieu, le matériel et la technique</summary>'+panel('Adapter à ma situation','<div class="field-rack">'+fieldOption('terrainContext',opts,fieldState.context,'Lieu ou séjour')+fieldOption('terrainInventory',[['auto','Inventaire du séjour / de la session'],...db.inventories.map(i=>[i.id,i.name])],fieldState.inventory||'auto','Matériel disponible')+fieldOption('terrainTechnique',[['','Me conseiller'],['leurres','Leurres'],['appats','Appâts'],['mouche','Mouche']],fieldState.technique,'Technique')+fieldOption('terrainAccess',[['bord','Du bord'],['bateau','En bateau']],access,'Accès')+fieldOption('terrainSpecies',[['','Espèce à choisir'],...cat.filter(s=>s.env===env).map(s=>[s.id,s.name])],fieldState.species,'Espèce visée')+fieldOption('terrainObservation',[['','Rien de noté'],...Object.entries(terrain.hints).map(([k,z])=>[k,z[0]])],fieldState.obs,'Ce que j’observe')+'</div><div class="field-actions">'+(nextAction[3]==='terrain-place'?'':btn('Ville, pays ou GPS','terrain-place','','btn-soft'))+(nextAction[3]==='terrain-refresh'?'':btn('Actualiser les conditions','terrain-refresh',fieldState.busy?'disabled':'','btn-outline'))+btn(saved?'Mettre à jour la fiche hors ligne':'Préparer la fiche hors ligne','terrain-pack','','btn-outline')+'</div>','01 · CONTEXTE')+'</details>'+
 callout+
 '<div class="grid two field-results">'+panel('Conditions & fenêtre','<p class="secondary">'+E(weatherNames[conditions.kind])+(wx?.time?' · relevée '+E(new Date(wx.time).toLocaleString('fr-FR')):'')+'</p>'+nowWeather+'<p class="mt">'+btn('Voir les stations météo','stations-terrain')+'</p>'+
 ((!important&&best.length)?'<div class="field-slots">'+best.map(h=>'<div class="field-gear"><b>'+niceDate(h.date)+' · '+E(h.time.slice(11,16))+'</b>'+badge('Vent '+num(h.wind)+' km/h','tag-neutral')+'</div>').join('')+'</div><p class="micro">Fenêtres météo indicatives, pas une prévision de prises. Horaires locaux de la zone.</p>':'<p class="micro">Pas de fenêtre suffisamment renseignée dans la période choisie.</p>')+
 '<p class="micro">Open-Meteo · une prévision ne garantit pas des conditions sûres. '+(env==='sea'?'Le modèle marin n’est pas une table de marées.':'')+'</p>','02 · CONDITIONS')+
 panel('Essayer avec ce que j’ai','<p><b>'+E(observation[0])+'.</b> '+E(observation[1])+'</p>'+
 (strategy.mismatch?'<p class="notice warn">Espèce et technique non associées au milieu ou à l’accès choisis dans le guide. Voici une piste de repli, pas une observation locale.</p>':'')+
 (important?'<div class="notice warn">Passe d’abord à un poste abrité ou reporte la sortie. Aucun montage conseillé tant que le signal défavorable est présent.</div>':strategy.chosen?'<div class="field-tactic"><span class="label-over">PISTE DU GUIDE · PAS UNE PRÉSENCE LOCALE</span><h3>'+E(strategy.chosen.name)+'</h3><div>'+E(strategy.chosen.rig)+'</div><small>'+E(strategy.chosen.bait)+' · '+E(strategy.chosen.line)+'</small></div>':empty('Observation d’abord','Sans technique compatible déclarée, évite d’improviser un ensemble mal adapté.'))+
 (strategy.missingTerminal?'<p class="notice warn">Préparation incomplète : aucun '+(strategy.effective==='leurres'?'leurre':'appât')+' dans le matériel déclaré. '+(strategy.alternateTechnique?'Une alternative est enregistrée : change la technique et vérifie le montage.':'Change d’approche ou prépare d’abord le matériel manquant.')+'</p>':'')+
 (strategy.confirmFly?'<p class="micro">Pour la mouche, vérifie la présence d’une soie, d’un ensemble et de mouches adaptés ; les catégories d’inventaire seules ne suffisent pas.</p>':'')+
 (strategy.alt.length?'<p class="micro">Autres fiches possibles : '+E(strategy.alt.map(x=>x.name).join(', '))+'.</p>':'')+
 (important?'':btn('Ouvrir le guide des espèces et montages','terrain-guide',strategy.chosen?'data-id="'+E(strategy.chosen.id)+'"':'')),'03 · SUR PLACE')+'</div>'+
 '<div class="grid two field-results">'+panel('Matériel à prendre','<p class="secondary">'+E(ids.map(invName).join(' · ')||'Aucun inventaire choisi')+' · '+missing.length+' indispensables hors de la liste déclarée.</p>'+gearBlock(material,onlyHere)+'<p class="micro">Une catégorie dans l’inventaire ne prouve pas qu’un équipement est adapté, sûr ou réellement emporté.</p>','04 · PRÉPARATION')+
 panel('Spot & fiche hors ligne','<p class="secondary">'+sourceRule(c)+'</p>'+(saved?'<p class="notice neutral">Fiche enregistrée le '+E(new Date(saved.storedAt).toLocaleString('fr-FR'))+'. Règles '+(saved.checked?'notées par toi':'encore à vérifier')+'.</p>':'<p class="micro">Enregistre la zone et les repères avant de perdre le réseau. Les cartes en ligne ne sont pas téléchargées.</p>')+
 '<div class="field-actions">'+btn('Chercher des lieux d’eau','terrain-water',fieldState.busy?'disabled':'','btn-soft')+btn('Voir les espèces signalées','terrain-species',fieldState.busy?'disabled':'','btn-outline')+'<button type="button" class="btn btn-outline btn-small" data-page="'+actions[1]+'">'+actions[0]+'</button></div>'+
 (water.length?'<div class="stack mt">'+water.map((s,i)=>'<div class="field-gear"><div><b>'+E(s.name)+'</b><small>'+E(s.kind||'Eau cartographiée')+' · '+num(terrain.distance(c.loc,s),1)+' km · accès et pêche non vérifiés</small></div>'+btn('Évaluer ce repère','terrain-water-pick','data-index="'+i+'"','btn-outline')+'</div>').join('')+'</div>':'')+
 (c.loc.confirmed?'<details class="mt"><summary>Repères GPS du lieu</summary><p class="micro">'+num(c.loc.lat,5)+', '+num(c.loc.lon,5)+' · coordonnées, pas un itinéraire ni un accès garanti.</p></details>':'')+
 (saved?.localRule?'<p class="micro">Ton mémo local : '+E(saved.localRule)+'</p>':'')+
 (observations.length?'<div class="stack mt"><p class="micro">iNaturalist · signalements historiques dans un rayon de 25 km. Ni présence actuelle ni abondance garanties.</p>'+observations.slice(0,5).map(o=>'<div class="field-gear"><b>'+E(o.name)+'</b>'+badge(num(o.count)+' signalements','tag-neutral')+'</div>').join('')+'</div>':'')+
 '<p class="micro">Repères OpenStreetMap ; ils n’indiquent ni présence de poissons ni autorisation de pêche.</p>','05 · REPÈRES')+'</div></div>';
}
async function fieldRefresh(c){
 if(!c.loc.confirmed)throw Error('Choisis une ville ou ta position GPS.');
 if(!navigator.onLine)throw Error('Pas de réseau : la dernière fiche enregistrée reste utilisable.');
 if(fieldState.busy)return;
 fieldState.busy=true;render();
 try{
  const c0={...c.loc},key=terrain.cacheKey(c0),params='latitude='+encodeURIComponent(c0.lat)+'&longitude='+encodeURIComponent(c0.lon)+'&timezone=auto';
  const base='https://api.open-meteo.com/v1/forecast?'+params+'&forecast_days=7&hourly=temperature_2m,precipitation_probability,wind_speed_10m,pressure_msl,relative_humidity_2m,cloud_cover,weather_code&daily=sunrise,sunset&current=temperature_2m,wind_speed_10m,precipitation,weather_code,pressure_msl';
  const weather=await fetchJSON(base), marine=c0.env==='sea'?await fetchJSON('https://marine-api.open-meteo.com/v1/marine?'+params+'&forecast_days=7&hourly=wave_height,wave_period,sea_surface_temperature&current=wave_height,sea_surface_temperature').catch(()=>null):null;
  if(!Array.isArray(weather?.hourly?.time)||!weather.hourly.time.length)throw Error('Prévision sans heures exploitables.');
  const snapshot={scope:{lat:c0.lat,lon:c0.lon,env:c0.env},time:Date.now(),weather,marine};
  try{localStorage.setItem(key,JSON.stringify(snapshot))}catch{throw Error('Stockage local saturé. Exporte une sauvegarde et libère de l’espace.')}
  if(db.location.confirmed&&terrain.cacheKey(db.location)===key&&terrain.distance(db.location,c0)<=1){
    ui.weather=weather;ui.marine=marine;ui.weatherUpdated=snapshot.time;ui.weatherInfo='Prévisions Open-Meteo actualisées';
  }
  toast(c0.env==='sea'&&!marine?'Météo actualisée. Données de houle indisponibles.':'Conditions actualisées et conservées sur cet appareil.');
 }finally{fieldState.busy=false;render()}
}
function fieldPlace(){
 const env=db.location.env==='sea'?'sea':'fresh';
 modal('Choisir ma zone de pêche',`<form data-form="terrain-geosearch" class="stack">${field('Ville ou zone','terrainCity',input('terrainCity','','search','required minlength="2" maxlength="75" placeholder="Ex. Alicante"'))}${field('Pays, si utile','terrainCountry',input('terrainCountry','','text','maxlength="60" placeholder="Ex. Espagne"'))}${fieldOption('terrainEnv',[['fresh','Eau douce'],['sea','Mer et littoral']],env,'Milieu')}<div class="field-actions"><button type="submit" class="btn btn-primary">Chercher la ville</button>${btn('Utiliser ma position GPS','terrain-gps','','btn-soft')}</div><p class="micro">Pas besoin de saisir de coordonnées. La météo en ligne reçoit les coordonnées du lieu choisi ; aucun nom de spot ni note n’est envoyé.</p><div id="terrainGeoResults" class="list" aria-live="polite"></div></form>`);
}
async function fieldGeosearch(form){
 const city=value(form,'terrainCity'),country=value(form,'terrainCountry'), out=$('terrainGeoResults');
 if(!navigator.onLine){out.textContent='Recherche de ville indisponible hors ligne. Utilise le GPS ou une fiche déjà enregistrée.';return;}
 if(city.length<2)throw Error('Indique au moins deux caractères.');
 out.textContent='Recherche en cours…';
 const q='https://geocoding-api.open-meteo.com/v1/search?count=20&language=fr&format=json&name='+encodeURIComponent(city);
 let data;try{data=await fetchJSON(q)}catch{if(form.isConnected)out.textContent='Recherche indisponible. Réessaie ou utilise le GPS.';return;}
 const normalize=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 if(!form.isConnected)return;
 const key=normalize(country);
 ui.fieldGeo=arr(data.results).filter(x=>terrain.coords({lat:x.latitude,lon:x.longitude})&&(!key||normalize(x.country).includes(key)||normalize(x.country_code)===key)).slice(0,8).map(x=>({name:[x.name,x.admin1,x.country].filter(Boolean).join(' · '),country:x.country,lat:x.latitude,lon:x.longitude}));
 out.innerHTML=ui.fieldGeo.length?ui.fieldGeo.map((x,i)=>'<div class="field-gear"><b>'+E(x.name)+'</b>'+btn('Choisir','terrain-pick','data-index="'+i+'"','btn-soft')+'</div>').join(''):empty('Aucun lieu correspondant','Vérifie le pays ou essaie une ville voisine.');
}
function fieldPack(c){
 if(!c.loc.confirmed){toast('Choisis d’abord une zone réelle par ville ou GPS.');return;}
 const s=fieldSaved(c);
 modal('Fiche à emporter hors ligne','<form data-form="terrain-pack" class="stack"><p>Conserve le lieu et ses repères sur cet appareil. La météo enregistrée est datée et n’est pas actualisée sans réseau.</p>'+field('Mémo : accès, règle, source consultée','localRule',input('localRule',s?.localRule||'','text','maxlength="250"'))+'<label class="checkline"><input type="checkbox" name="checked" '+(s?.checked?'checked':'')+'> J’ai vérifié les règles et l’accès pour cette sortie</label><button type="submit" class="btn btn-primary">Enregistrer la fiche</button></form>');
}
async function handleAction(el){let act=el.dataset.action,id=el.dataset.id;
switch(act){
case 'deck-open':atlas28.reply=null;deckAssistant();break;
case 'deck-prompt':await deckAnswer(({sac:'Que prendre ?',conditions:'Quand tenter ?',noeud:'Quel nœud ?',montage:'Leurre ou appât ?'})[id]||'',id);break;
case 'deck-focus':close();page('dashboard');if(id==='conditions'){const target=document.querySelector('.cap-conditions');target?.scrollIntoView({block:'start'});target?.querySelector('button')?.focus({preventScroll:true});}else $('f_capQuestion')?.focus();break;
case 'deck-lesson':if(Object.hasOwn(deckLessons,id))deckLesson(id);break;
case 'deck-knot':if(Object.hasOwn(knots28,id)){atlas28.knot=id;atlas28.step=0;deckKnot();}break;
case 'deck-knot-step':if(knots28[atlas28.knot]?.steps[Number(id)]){atlas28.step=Number(id);deckKnot();}break;
case 'deck-map-layers':atlas28.layersOpen=!atlas28.layersOpen;atlas28.addOpen=false;capRepaint();break;
case 'deck-map-add':atlas28.addOpen=!atlas28.addOpen;atlas28.layersOpen=false;capRepaint();break;
case 'deck-map-catch':deckMapCatch();break;
case 'deck-map-spot':{const p=deckPoint();if(p)showSpot(p);else toast('Choisis d’abord un point sur la carte, puis Ajouter.');break;}
case 'cap-metric':capState.metric=id;capRepaint();break;
case 'cap-layer':if(['all','saved','public','catch'].includes(id)){capState.layers=id;atlas28.layersOpen=false;capRepaint();if(ui.page==='atlas')document.querySelector('[data-action=deck-map-layers]')?.focus({preventScroll:true});}break;
case 'cap-map-consent':if(capState.point){capTilePermission=capKey(capState.point);capRepaint();}break;
case 'cap-gps':{
 if(!navigator.geolocation)throw Error('GPS indisponible sur cet appareil.');
 capState.searchState='Recherche de ta position…';capRepaint();
 navigator.geolocation.getCurrentPosition(v=>capPick({name:'Ma position GPS',lat:v.coords.latitude,lon:v.coords.longitude,env:'',type:'gps'}),()=>{capState.searchState='Position indisponible ou refusée. Utilise la carte ou tes coordonnées.';capRepaint();},{timeout:12000,maximumAge:120000});break;
}
case 'cap-coordinate':modal('Choisir un point GPS',`<form data-form="cap-coordinate" class="stack">${field('Nom du point','name',input('name','Point GPS','text','maxlength="90" required'))}<div class="form-row">${field('Latitude','lat',input('lat','','number','required step="any" min="-90" max="90"'))}${field('Longitude','lon',input('lon','','number','required step="any" min="-180" max="180"'))}</div>${field('Milieu','env',sel('env',[['','À préciser'],['fresh','Eau douce'],['sea','Mer / littoral']]))}<button class="btn btn-primary" type="submit">Ouvrir ce point</button></form>`);break;
case 'cap-open-sheet':{
 const x=arr(db.cap?.sheets).find(s=>s.key===id);
 if(x&&capLoc(x.p)){Object.assign(capState,x.prefs||{});capPick(x.p,{keep:true});page('dashboard');}break;
}
case 'cap-resume-location':capPick({...db.location,type:'place'},{auto:true});break;
case 'cap-select-geo':{
 const x=capState.geo[+id];if(!x)break;
 const q=x.geoprefs;capState.env=q.env;capState.profile=q.profile;capState.tech=q.tech;capState.access=q.access||'bord';capState.day=q.date;capState.observation='';
 capPick(x,{keep:true,auto:true});break;
}
case 'cap-select-saved':{const s=db.spots.find(x=>x.id===id);if(s){capPick({...s,type:'saved'});if(ui.page==='atlas')page('dashboard');}break;}
case 'cap-select-water':{const x=capWaters(capState.point,capSnapshot(capState.point))[+id];if(x){capPick(x,{auto:true});if(ui.page==='atlas')page('dashboard');}break;}
case 'cap-load':{
 const p=capState.point;if(!p?.env){capState.prefsOpen=true;capRepaint();$('f_capEnv')?.focus();break;}
 if(capOff()){toast('Hors ligne. La copie sauvegardée reste lisible.');break;}
 if(p.secret&&!requireConfirm('Envoyer uniquement les coordonnées de ce spot privé aux sources externes (Open-Meteo, iNaturalist et OpenStreetMap) ? Le nom, les notes et les captures restent sur cet appareil.'))break;
 await capFetch(p,true);break;
}
case 'cap-stations':if(capState.point)await openStations(capState.point);break;
case 'cap-pending':if(capState.pending){capPick({...capState.pending,name:'Point sur la carte',type:'point',env:capState.point?.env});page('dashboard');}break;
case 'cap-save-pin':if(capState.pending)showSpot({...capState.pending,name:'Point sur la carte',env:capState.point?.env});break;
case 'cap-save-spot':if(capState.point)showSpot({...capState.point,terrain:capState.profile||capState.point.terrain});break;
case 'cap-save-sheet':if(capState.point){if(!capLocalSave(capState.point,capSnapshot(capState.point)))throw Error('Fiche non enregistrée.');toast('Fiche gardée sur cet appareil, consultable sans réseau.');}break;
case 'cap-session-point':{const s=db.sessions.find(x=>x.id===id);if(capLoc(s?.point)){capPick({...s.point,secret:true});page('dashboard');}break;}
case 'cap-session':if(capState.point)capSession(capState.point);break;
case 'cap-plan':if(capState.point){ui.selectedPlan=null;const p=capState.point;if(p.secret&&!requireConfirm('Le planificateur peut consulter les prévisions et repères en envoyant les coordonnées du lieu aux services externes. Continuer avec ce point privé ?'))break;page('plan');const f=$('planForm');if(f){const env=f.querySelector('[name=env]');if(p.env&&env){env.value=p.env;env.dispatchEvent(new Event('change',{bubbles:true}));}setPlanLocation(f,{...p,source:'carte'});const d=cap.dateOf(capState.day,isoDay());if(d){f.querySelector('[name=startDate]').value=d;f.querySelector('[name=endDate]').value=d;}}}break;
case 'cap-clear-filter':capState.filters={};render();break;
case 'close':close();break;
case 'open-more':modal('Retrouver une rubrique',`<div class="menu-directory">${[['Explorer',[['atlas','Carte, spots privés et repères'],['forecast','Météo et créneaux'],['tactics','Espèces et montages']]],['Mon espace',[['gear','Inventaires et équipements'],['organizer','Calendrier et liste à emporter'],['analytics','Bilan de mes sorties'],['settings','Préférences, export et sauvegarde']]]].map(([title,items])=>`<section><h3>${title}</h3>${items.map(([p,desc])=>`<button type="button" class="board-link" data-page="${p}"><b>${sectionNames[p]}</b><small>${desc}</small><span aria-hidden="true">›</span></button>`).join('')}</section>`).join('')}</div>`);break;
case 'terrain-place':fieldPlace();break;
case 'terrain-pick':{const chosen=ui.fieldGeo?.[Number(el.dataset.index)];if(chosen)updateLocation({...chosen,env:value(el.closest('form'),'terrainEnv')});break;}
case 'terrain-gps':{
 const env=value(el.closest('form'),'terrainEnv');if(!navigator.geolocation)throw Error('GPS non disponible sur cet appareil.');
 navigator.geolocation.getCurrentPosition(pos=>updateLocation({name:'Ma position GPS',lat:pos.coords.latitude,lon:pos.coords.longitude,env}),err=>toast('GPS indisponible : '+err.message),{enableHighAccuracy:false,timeout:12000,maximumAge:120000});break;}
case 'terrain-guide':if(id&&cat.some(s=>s.id===id))ui.selectedSpecies=id;page('tactics');break;
case 'terrain-water-pick':{const c=fieldContext(),s=(ui.waterCandidates['terrain:'+c.id]||fieldSaved(c)?.water||[]).filter(x=>terrain.coords(x)).slice(0,10)[Number(el.dataset.index)];if(s){fieldState.candidate={...terrain.coords(s),env:c.loc.env,name:s.name,kind:s.kind,confirmed:true};fieldState.context='candidate';fieldState.obs='';fieldState.species='';fieldState.access='';saveFieldPrefs();render();window.scrollTo({top:0,behavior:'instant'});}break;}
case 'terrain-species':{const c=fieldContext();if(!c.loc.confirmed)throw Error('Choisis d’abord une zone réelle.');if(!navigator.onLine)throw Error('Pas de réseau : seuls les signalements déjà enregistrés sont disponibles.');if(c.loc.secret&&!requireConfirm('Chercher des observations autour du spot privé en transmettant seulement ses coordonnées au service ?'))break;
 if(fieldState.busy)break;fieldState.busy=true;render();try{await fetchPlanSpecies({id:'terrain:'+c.id,lat:c.loc.lat,lon:c.loc.lon,env:c.loc.env});if(!ui.planSpecies['terrain:'+c.id]?.length)toast('Aucune espèce du guide retrouvée dans les signalements historiques.')}finally{fieldState.busy=false;render()}break;}
case 'terrain-pace':if(['holiday','intensive'].includes(id)){fieldState.pace=id;saveFieldPrefs();render();document.querySelector('[data-action="terrain-pace"][data-id="'+id+'"]')?.focus({preventScroll:true});}break;
case 'terrain-mode':if(['now','prepare','scout'].includes(el.dataset.mode)){fieldState.mode=el.dataset.mode;saveFieldPrefs();render();document.querySelector('[data-action=terrain-mode][aria-pressed=true]')?.focus({preventScroll:true})}break;
case 'terrain-refresh':{const c=fieldContext();if(navigator.onLine&&c.loc.secret&&!requireConfirm('Envoyer seulement les coordonnées de ce spot privé à Open-Meteo ? Les notes et le nom du spot restent ici.'))break;await fieldRefresh(c);break;}
case 'terrain-water':{const c=fieldContext();if(!c.loc.confirmed)throw Error('Choisis d’abord une zone réelle.');if(!navigator.onLine)throw Error('Sans réseau : consulte les lieux présents dans ta fiche.');if(navigator.onLine&&c.loc.secret&&!requireConfirm('Envoyer seulement les coordonnées de ce spot privé au service cartographique ?'))break;
 if(fieldState.busy)break;fieldState.busy=true;render();try{await fetchPlanWater({id:'terrain:'+c.id,lat:c.loc.lat,lon:c.loc.lon,env:c.loc.env});toast('Lieux d’eau cartographiés. Vérifie l’accès avant de pêcher.')}finally{fieldState.busy=false;render()}break;}
case 'terrain-pack':fieldPack(fieldContext());break;
case 'choose-location':showPlaceModal();break;
case 'pick-location':{let x=ui.geoResults[Number(el.dataset.index)];if(x)updateLocation({...x,env:db.location.env});break}
case 'geolocate':if(!navigator.geolocation){toast('GPS non disponible sur cet appareil.');break}navigator.geolocation.getCurrentPosition(pos=>updateLocation({name:'Ma position GPS',lat:pos.coords.latitude,lon:pos.coords.longitude,env:db.location.env}),err=>toast('GPS refusé ou indisponible : '+err.message),{enableHighAccuracy:false,timeout:12000,maximumAge:120000});break;
case 'refresh':await getWeather(true);toast(ui.weatherInfo);break;
case 'goto-organizer':page('organizer');break;
case 'goto-plan':ui.selectedPlan=null;page('plan');break;
case 'goto-sessions':page('sessions');break;
case 'stations-forecast':await openStations(db.location);break;
case 'stations-terrain':await openStations(fieldContext().loc,true);break;
case 'station-select':if(activeStations().some(n=>n.id===id)){stationScope.selected=id;stationError='';showStations(true);await loadStation(id)}break;
case 'station-map-consent':if(stationScope){stationScope.mapAllowed=true;mountStationMap();}break;
case 'station-read':await loadStation(id,true);break;
case 'station-pin':if(activeStations().some(n=>n.id===id)){pinned=pinned.includes(id)?pinned.filter(x=>x!==id):[id,...pinned].slice(0,40);try{localStorage.setItem('fishora_station_favorites',JSON.stringify(pinned))}catch{}showStations(true)}break;
case 'open-forecast':page('forecast');break;
case 'select-date':ui.pressureHour=undefined;ui.selectedDate=el.dataset.date;render();break;
case 'new-plan':ui.selectedPlan=null;page('plan');break;
case 'open-plan':ui.selectedPlan=id;page('plan');fetchPlanWeather(db.plans.find(p=>p.id===id));break;
case 'delete-plan':if(requireConfirm('Supprimer ce plan de pêche ?')){db.plans=db.plans.filter(x=>x.id!==id);if(ui.selectedPlan===id)ui.selectedPlan=null;save();render()}break;
case 'retain-slot':{let p=db.plans.find(x=>x.id===id),t=el.dataset.time;if(!p)break;let h=slotCandidateHours(p).find(x=>x.time===t);if(!h){toast('Cette proposition n’est plus vérifiable. Actualisez les prévisions.');break}p.confirmedSlots=arr(p.confirmedSlots);if(p.confirmedSlots.some(x=>x.date===h.date&&x.startHour===h.time.slice(11,16))){toast('Ce créneau est déjà retenu.');break}p.confirmedSlots.push(defaultWindow(h,p,null));save();render();toast('Créneau retenu. Ajustez-le avant l’export agenda si nécessaire.');break}
case 'manual-slot':{let p=db.plans.find(x=>x.id===id);if(p)modal('Ajouter un créneau personnel',slotEditor(p));break}
case 'edit-slot':{let p=db.plans.find(x=>x.id===id),sl=arr(p?.confirmedSlots).find(x=>x.id===el.dataset.slot);if(p&&sl)modal('Ajuster le créneau retenu',slotEditor(p,sl));break}
case 'navigate-slot':{let p=db.plans.find(x=>x.id===id),x=arr(p?.confirmedSlots).find(x=>x.id===el.dataset.slot);if(x)openMaps(x.place,x.lat,x.lon);break}
case 'remove-slot':{let p=db.plans.find(x=>x.id===id);if(p){p.confirmedSlots=arr(p.confirmedSlots).filter(x=>x.id!==el.dataset.slot);save();render();toast('Créneau retiré de votre agenda FISHORA.');}break}
case 'search-plan-destination':{
 const f=$('planForm');if(!f)break;
 const city=f.querySelector('[name=city]').value.trim(),country=f.querySelector('[name=country]').value.trim();
 if(city.length<2){toast('Saisissez une ville (au moins deux caractères).');break}
 if(!navigator.onLine){toast('La recherche de ville nécessite Internet. Vous pouvez utiliser le GPS, ou modifier une destination enregistrée.');break}
 unsetPlanLocation(f);const node=$('planGeoResults');node.innerHTML='<div class="notice neutral">Recherche de la ville et du pays…</div>';
 try{
  let name=[city,country].filter(Boolean).join(', ');
  let response=await fetchJSON('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(name)+'&count=10&language=fr&format=json',16000);
  if(!document.contains(f)||f.querySelector('[name=city]').value.trim()!==city||f.querySelector('[name=country]').value.trim()!==country)break;
  ui.planGeoResults=arr(response.results).filter(x=>Number.isFinite(DT(x.latitude))&&Number.isFinite(DT(x.longitude))).map(x=>({name:[x.name,x.admin1,x.country].filter(Boolean).join(' · '),city:x.name,country:x.country||'',lat:x.latitude,lon:x.longitude,region:x.admin1||''}));
  node.innerHTML=ui.planGeoResults.length?`<p class="micro">Sélectionnez la bonne ville dans la liste ci-dessous :</p>${ui.planGeoResults.map((x,i)=>`<div class="item"><div class="item-main"><b>${E(x.city)}</b><small>${E([x.region,x.country].filter(Boolean).join(' · '))}</small></div>${btn('Choisir cette ville','pick-plan-destination',`data-index="${i}"`,'btn-soft')}</div>`).join('')}`:empty('Ville non trouvée','Vérifiez l’orthographe du pays ou recherchez uniquement le nom de la ville.');
 }catch(e){node.innerHTML='<div class="notice warn">Le service de recherche de villes est indisponible. Réessayez ou utilisez votre GPS. Aucune coordonnée ne sera inventée.</div>'}
 break}
case 'pick-plan-destination':{
 let x=ui.planGeoResults?.[Number(el.dataset.index)],f=$('planForm');
 if(x&&f){setPlanLocation(f,{...x,source:'city'});$('planGeoResults').innerHTML='';toast('Ville localisée : '+x.name+'. Vous pouvez maintenant analyser votre séjour.')}
 break}
case 'plan-geolocate':{
 const f=$('planForm');if(!f)break;
 if(!navigator.geolocation){toast('Géolocalisation non disponible. Indiquez une ville et un pays.');break}
 const btnEl=el;btnEl.disabled=true;const old=btnEl.textContent;btnEl.textContent='⌖ Localisation en cours…';
 navigator.geolocation.getCurrentPosition(pos=>{
  if(!document.contains(f))return;
  setPlanLocation(f,{name:'Ma position GPS actuelle',lat:+pos.coords.latitude.toFixed(6),lon:+pos.coords.longitude.toFixed(6),source:'gps'});
  $('planGeoResults').innerHTML='';btnEl.disabled=false;btnEl.textContent=old;toast('GPS confirmé : le lieu du séjour est prêt.');
 },err=>{if(document.contains(f)){btnEl.disabled=false;btnEl.textContent=old}toast('Position non obtenue : '+err.message+'. Vous pouvez choisir une ville et un pays.')},{enableHighAccuracy:false,timeout:16000,maximumAge:120000});
 break}
case 'find-plan-species':{let p=db.plans.find(x=>x.id===id);if(!p)break;try{await fetchPlanSpecies(p);toast('Observations naturalistes consultées : présence actuelle non garantie.')}catch(e){toast('Observations naturalistes indisponibles : '+e.message)}break}
case 'find-plan-water':{let p=db.plans.find(x=>x.id===id);if(!p)break;toast('Recherche des lieux d’eau réellement cartographiés…');try{await fetchPlanWater(p);toast('Lieux cartographiés chargés. Vérifiez les accès et la réglementation.')}catch(e){delete ui.waterCandidates[p.id];render();toast('Recherche impossible : '+e.message)}break}
case 'save-plan-water':{let p=db.plans.find(x=>x.id===id),s=ui.waterCandidates[p?.id]?.[Number(el.dataset.index)];if(!p||!s)break;if(!requireConfirm('Ajouter « '+s.name+' » à vos spots privés comme lieu À VÉRIFIER ? OpenStreetMap ne garantit ni l’accès, ni la pêche autorisée, ni les poissons présents.'))break;const prior=db.spots.find(x=>x.osmId===s.osm);if(!prior){db.spots.push({id:uid(),osmId:s.osm,name:s.name,lat:s.lat,lon:s.lon,env:p.env,access:'unknown',terrain:s.kind,secret:true,notes:'Lieu OSM · repérage cartographique uniquement. Accès, réglementation, intérêt halieutique et sécurité non vérifiés.'});save()}render();toast('Site ajouté à l’atlas. Vous pouvez désormais le sélectionner pour un créneau, après vérification.');break}
case 'goto-atlas':page('atlasdetail');break;
case 'calendar':{let p=db.plans.find(x=>x.id===id);if(p){if(!arr(p.confirmedSlots).length){toast('Choisissez au moins un créneau avec « Retenir » ou « Ajouter manuellement » avant d’exporter à votre agenda.');break}download('FISHORA_'+p.startDate+'_mes_creneaux.ics',eventICS(p,true),'text/calendar;charset=utf-8');toast(arr(p.confirmedSlots).length+' événement(s) exporté(s), avec rappel 24 h avant.')}}break;
case 'navigate':{let p=db.plans.find(x=>x.id===id);if(p)openMaps(p.place,p.lat,p.lon)}break;
case 'copy-missing':{let p=db.plans.find(x=>x.id===id);if(p)copyMissing(p)}break;
case 'packing':showPack(id);break;
case 'pack-check':{let p=db.plans.find(x=>x.id===id);if(p){p.packed=p.packed||{};p.packed[el.dataset.gear]=el.checked;save();if(el.closest('.modal'))el.closest('label').classList.toggle('done',el.checked);else render()}}break;
case 'atlas-tab':ui.atlasTab=el.dataset.tab;render();break;
case 'atlas-home':ui.map?.setView([db.location.lat,db.location.lon],11);break;
case 'save-spot':showSpot();break;
case 'focus-spot':{let s=db.spots.find(x=>x.id===id);if(s)ui.map?.setView([s.lat,s.lon],15);break}
case 'delete-spot':if(requireConfirm('Supprimer ce spot personnel ?')){db.spots=db.spots.filter(x=>x.id!==id);save();render()}break;
case 'spot-nav':{let s=db.spots.find(x=>x.id===id);if(s)openMaps(s.name,s.lat,s.lon);break}
case 'locate-coord':ui.map?.setView([Number(el.dataset.lat),Number(el.dataset.lon)],15);break;
case 'poi-search':await poiSearch();break;
case 'compare-spots':await compareSpots();break;
case 'species-search':if(ui.page!=='atlasdetail')page('atlasdetail');await speciesSearch();break;
case 'species':ui.selectedSpecies=id;render();break;
case 'add-gear':modal('Ajouter un équipement',gearForm());break;
case 'edit-gear':{let g=db.gear.find(x=>x.id===id);if(g)modal('Modifier l’équipement',gearForm(g));break}
case 'delete-gear':if(requireConfirm('Supprimer cet équipement ?')){db.gear=db.gear.filter(x=>x.id!==id);save();render()}break;
case 'transfer-gear':{let g=db.gear.find(x=>x.id===id);if(g)transferGear(g);break}
case 'transfer-from-list':{let g=db.gear[0];if(g)transferGear(g);else toast('Ajoutez d’abord un article à transférer.');break}
case 'new-inventory':modal('Créer un inventaire géographique',`<form data-form="inventory" class="stack">${field('Nom de l’inventaire','name',input('name','','text','required maxlength="70" placeholder="Ex. Bateau, Alicante, Sac week-end…"'))}${field('Description','note',input('note','','text','maxlength="180"'))}<button type="submit" class="btn btn-primary">Créer cet inventaire</button></form>`);break;
case 'gear-filter':ui.gearInv=id;render();break;
case 'new-session':modal('Nouvelle sortie de pêche',sessionForm());break;
case 'start-plan':{let p=db.plans.find(x=>x.id===id);if(p)modal('Démarrer une session planifiée',sessionForm(p));break}
case 'open-session':ui.selectedSession=id;page('sessions');break;
case 'close-session':ui.selectedSession=null;render();break;
case 'delete-session':if(requireConfirm('Supprimer cette session et toutes ses captures ?')){db.sessions=db.sessions.filter(x=>x.id!==id);if(ui.selectedSession===id)ui.selectedSession=null;save();render()}break;
case 'toggle-gps':{if(ui.gpsWatch!==null){navigator.geolocation.clearWatch(ui.gpsWatch);ui.gpsWatch=null;render();toast('Suivi GPS arrêté.');break}if(!navigator.geolocation){toast('GPS non disponible.');break}let sess=db.sessions.find(x=>x.id===id);if(!sess||sess.status!=='active'){toast('Démarrez une session pour activer le GPS.');break}ui.gpsWatch=navigator.geolocation.watchPosition(pos=>{let s=db.sessions.find(x=>x.id===id);if(!s)return;let last=arr(s.track).at(-1),point={lat:Number(pos.coords.latitude.toFixed(6)),lon:Number(pos.coords.longitude.toFixed(6)),time:new Date().toISOString(),accuracy:Math.round(pos.coords.accuracy)};if(last){let km=gpsDistance(last,point);if(km<.02)return;if(km<2&&point.accuracy<150)s.distanceKm=(s.distanceKm||0)+km;}s.track=arr(s.track);s.track.push(point);if(s.track.length>500)s.track=s.track.slice(-500);save();if(ui.page==='sessions')render()},err=>toast('Suivi GPS : '+err.message),{enableHighAccuracy:false,maximumAge:15000,timeout:20000});toast('GPS actif pendant l’utilisation. Les relevés ne sont pas garantis en arrière-plan.');render();break}
case 'finish-session':{if(ui.gpsWatch!==null){navigator.geolocation?.clearWatch(ui.gpsWatch);ui.gpsWatch=null}let s=db.sessions.find(x=>x.id===id);if(s){s.status='done';s.duration=Number(s.duration||0)+Math.max(0,Math.round((Date.now()-new Date(s.startedAt||Date.now()))/60000));s.endedAt=new Date().toISOString();save();render();toast('Session terminée et enregistrée, même sans capture.')}break}
case 'resume-session':{let s=db.sessions.find(x=>x.id===id);if(s){s.status='active';s.startedAt=new Date().toISOString();save();render();toast('Session reprise. Le suivi GPS arrière-plan n’est pas garanti.')}break}
case 'add-catch':modal('Documenter une capture',catchForm(id));break;
case 'delete-catch':{let s=db.sessions.find(x=>x.id===id);if(s&&requireConfirm('Supprimer cette capture ?')){s.catches=s.catches.filter(x=>x.id!==el.dataset.catch);save();render()}break}
case 'cap-edit-companions':{
 const s=db.sessions.find(x=>x.id===id);if(!s)break;
 modal('Participants à cette sortie',`<form data-form="cap-companions" class="stack"><input type="hidden" name="id" value="${E(s.id)}">${field('Avec qui ?','with',input('with',s.with||'','text','maxlength="150" placeholder="Ex. Paul, Léa"'))}<button class="btn btn-primary" type="submit">Enregistrer</button></form>`);break;
}
case 'save-session-notes':{let s=db.sessions.find(x=>x.id===id);if(s){s.notes=$('sessionNotes')?.value||'';save();toast('Notes enregistrées.')}break}
case 'voice':{let C=window.SpeechRecognition||window.webkitSpeechRecognition;if(!C){toast('Dictée vocale non prise en charge par ce navigateur.');break}let recog=new C();recog.lang='fr-FR';recog.onresult=e=>{let s=db.sessions.find(x=>x.id===id);if(s){s.notes=((s.notes||'')+' '+e.results[0][0].transcript).trim();save();render();toast('Note dictée enregistrée.')}};recog.onerror=()=>toast('Dictée indisponible ou permission refusée.');try{recog.start();toast('Dictée activée. Prononcez une note courte.')}catch{toast('Dictée non disponible.')}break}
case 'backup':saveBackup();break;
case 'import-backup':showImport();break;
case 'legacy':migrateLegacy();break;
case 'export-csv':sessionExportCSV();break;
case 'add-measure':modal('Mesure d’eau personnelle',`<form data-form="measure" class="stack">${field('Date','date',input('date',isoDay(),'date','required'))}${field('Lieu','place',input('place',db.location.name,'text','required'))}<div class="form-row">${field('Température de l’eau en °C','temp',input('temp','','number','step="0.1"'))}${field('Niveau / débit observé','level',input('level','','text','placeholder="Ex. haut / courant fort"'))}</div>${field('Observations','notes',`<textarea name="notes"></textarea>`)}<button type="submit" class="btn btn-primary">Enregistrer la mesure</button></form>`);break;
case 'notify-test':{if(!('Notification'in window)){toast('Notifications non prises en charge ici.');break}let permission=await Notification.requestPermission();if(permission==='granted'){try{new Notification('FISHORA',{body:'Test local. Les notifications automatiques en arrière-plan ne sont pas garanties.'})}catch{toast('Autorisation obtenue, affichage non pris en charge.')}}else toast('Notification refusée ou non disponible.');break}
case 'install-help':showInstall();break;
default:toast('Action indisponible : '+act);
}}
async function handleForm(form){let mode=form.dataset.form,data=new FormData(form);
switch(mode){
case 'deck-ask':await deckAnswer(value(form,'deckQuestion'));return;
case 'cap-query':await capQuery(value(form,'capQuestion'));return;
case 'cap-coordinate':{const xy=cap.coords(value(form,'lat'),value(form,'lon'));if(!xy)throw Error('Coordonnées GPS invalides.');close();capPick({...xy,name:value(form,'name'),env:value(form,'env'),type:'point'});return;}
case 'cap-companions':{const s=db.sessions.find(x=>x.id===value(form,'id'));if(!s)throw Error('Sortie introuvable.');const before=s.with;s.with=value(form,'with').slice(0,150);if(!save()){s.with=before;throw Error('Modification non enregistrée.');}close();render();toast('Participants enregistrés.');return;}
case 'cap-filter':{const filters=Object.fromEntries(['query','species','person','spot','technique','from','to'].map(k=>[k,value(form,k)]));if(filters.from&&filters.to&&filters.from>filters.to)throw Error('La fin doit être après le début.');capState.filters={...filters,empty:!!data.get('empty')};render();return;}
case 'terrain-geosearch':await fieldGeosearch(form);return;
case 'terrain-pack':{const c=fieldContext();const previous=fieldSaved(c), record=terrain.newPack({id:c.id,location:c.loc,water:ui.waterCandidates['terrain:'+c.id]||previous?.water||[],observations:ui.planSpecies['terrain:'+c.id]||previous?.observations||[],checked:!!data.get('checked'),localRule:value(form,'localRule')});if(!record)throw Error('Zone invalide.');const old=arr(db.fieldPacks);db.fieldPacks=[record,...old.filter(p=>p?.id!==record.id)].slice(0,12);if(!save()){db.fieldPacks=old;throw Error('Fiche non enregistrée.');}saveFieldPrefs();close();render();toast('Fiche hors ligne enregistrée.');return;}
case 'geosearch':await geosearch(value(form,'query'));return;
case 'set-location':updateLocation({name:value(form,'name'),...parseCoords(value(form,'lat'),value(form,'lon')),env:value(form,'env')});return;
case 'spot':{let p=parseCoords(value(form,'lat'),value(form,'lon'));const previous=capState.point, country=previous&&Math.abs(previous.lat-p.lat)<.001&&Math.abs(previous.lon-p.lon)<.001?previous.country:'';db.spots.push({id:uid(),country,name:value(form,'name').slice(0,90),notes:value(form,'notes').slice(0,1500),env:value(form,'env'),access:value(form,'access'),terrain:value(form,'terrain'),secret:!!data.get('secret'),...p});if(!save()){db.spots.pop();throw Error('Spot non enregistré.');}const sp=db.spots.at(-1);close();if(['dashboard','atlas'].includes(ui.page))capPick({...sp,type:'saved'},{keep:true});else render();toast('Spot enregistré uniquement sur cet appareil.');return}
case 'save-plan':{let startDate=value(form,'startDate'),endDate=value(form,'endDate'),startHour=value(form,'startHour'),endHour=value(form,'endHour'),name=value(form,'name'),place=value(form,'place'),invIds=arr(data.getAll('invIds'));if(!name||!place||!startDate||!endDate||endDate<startDate)throw Error('Dates ou nom de sortie invalides.');if(!invIds.length)throw Error('Sélectionnez au moins un inventaire utilisable.');if(endHour<=startHour)throw Error('L’heure de fin doit être après l’heure de départ.');let fixedDays=value(form,'fixedDays').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);if(fixedDays.length>90)throw Error('Trop de dates : 90 maximum.');if(fixedDays.some(x=>!/^\d{4}-\d{2}-\d{2}$/.test(x)||x<startDate||x>endDate||new Date(x+'T12:00').toISOString().slice(0,10)!==x))throw Error('Dates de pêche imposées invalides ou hors de la période.');fixedDays=[...new Set(fixedDays)].sort();let old=db.plans.find(x=>x.id===value(form,'id'));if(value(form,'locationConfirmed')!=='1')throw Error('Choisissez une ville proposée ou utilisez la géolocalisation avant de lancer l’analyse.');let coords=parseCoords(value(form,'lat'),value(form,'lon'));let plan={id:old?.id||uid(),name:name.slice(0,90),mode:value(form,'mode'),env:value(form,'env'),species:value(form,'species'),technique:value(form,'technique'),startDate,endDate,startHour,endHour,fixedDays: value(form,'mode')==='fixed'?fixedDays:[],place:place.slice(0,120),lat:coords.lat,lon:coords.lon,city:value(form,'city').slice(0,100),country:value(form,'country').slice(0,100),locationSource:value(form,'locationSource')||'city',invIds,notes:value(form,'notes').slice(0,1500),packed:old?.packed||{},confirmedSlots:arr(old?.confirmedSlots).filter(x=>x.date>=startDate&&x.date<=endDate).map(x=>({...x,score:null})),access:value(form,'access')||'bord',createdAt:old?.createdAt||new Date().toISOString()};if(old)Object.assign(old,plan);else db.plans.push(plan);ui.selectedPlan=plan.id;save();render();fetchPlanWeather(plan);if(navigator.onLine)fetchPlanWater(plan).then(()=>toast('Points d’eau cartographiés à proximité : vérifiez les accès et les règles locales.')).catch(()=>toast('Recherche automatique des points d’eau indisponible. Le séjour et les prévisions restent enregistrés.'));toast('Plan enregistré. Destination localisée et inventaires confirmés.');return}
case 'save-slot':{let p=db.plans.find(x=>x.id===value(form,'planId'));if(!p)throw Error('Séjour introuvable.');let date=value(form,'date'),startHour=value(form,'startHour'),endHour=value(form,'endHour');if(date<p.startDate||date>p.endDate)throw Error('Date hors séjour.');if(endHour<=startHour)throw Error('Heure de fin antérieure au début.');let sp=db.spots.find(x=>x.id===value(form,'spotId'))||null;if(sp&&(gpsDistance({lat:p.lat,lon:p.lon},sp)>25))throw Error('Spot trop éloigné de la destination prévue.');let h=slotCandidateHours(p).find(h=>h.date===date&&h.time.slice(11,16)===startHour);let slot={id:value(form,'slotId')||uid(),date,startHour,endHour,spotId:sp?.id||'',place:sp?.name||p.place,lat:sp?.lat??p.lat,lon:sp?.lon??p.lon,technique:value(form,'technique'),access:value(form,'access'),species:p.species,score:h?fishWindow(h,{...p,technique:value(form,'technique'),access:value(form,'access')},Math.abs(p.lat-db.location.lat)<.04&&Math.abs(p.lon-db.location.lon)<.04?ui.marine:(ui.planMarine[p.id]||null)):null,confirmedAt:new Date().toISOString()};p.confirmedSlots=arr(p.confirmedSlots);let pos=p.confirmedSlots.findIndex(x=>x.id===slot.id);if(pos>=0)p.confirmedSlots[pos]=slot;else p.confirmedSlots.push(slot);save();close();render();toast('Choix enregistré dans FISHORA. Exportez le calendrier quand vous êtes prêt.');return}
case 'gear':{let id=value(form,'id'),g=db.gear.find(x=>x.id===id),qty=Number(value(form,'qty'));if(!Number.isSafeInteger(qty)||qty<0||qty>9999)throw Error('Quantité invalide.');let photo=await photoData(data.get('photo'));let obj={id:g?.id||uid(),name:value(form,'name').slice(0,100),type:value(form,'type'),qty,inventoryId:value(form,'inventoryId'),notes:value(form,'notes').slice(0,1000),photo:photo||(g?.photo||'')};if(!db.inventories.some(x=>x.id===obj.inventoryId))throw Error('Inventaire inconnu.');if(!obj.name)throw Error('Nom obligatoire.');if(g)Object.assign(g,obj);else db.gear.push(obj);save();close();render();toast('Matériel enregistré dans '+invName(obj.inventoryId)+'.');return}
case 'inventory':{let name=value(form,'name').slice(0,70);if(!name)throw Error('Nom obligatoire.');db.inventories.push({id:uid(),name,note:value(form,'note').slice(0,180)});save();close();render();toast('Nouvel inventaire disponible.');return}
case 'transfer':{let g=db.gear.find(x=>x.id===value(form,'id')),to=value(form,'inventoryId'),qty=Number(value(form,'qty'));if(!g||!db.inventories.some(x=>x.id===to)||to===g.inventoryId||!Number.isSafeInteger(qty)||qty<1||qty>g.qty)throw Error('Transfert invalide.');let match=db.gear.find(x=>x.id!==g.id&&x.inventoryId===to&&x.name===g.name&&x.type===g.type&&x.notes===g.notes);if(match)match.qty+=qty;else db.gear.push({...copy(g),id:uid(),inventoryId:to,qty});g.qty-=qty;if(g.qty===0)db.gear=db.gear.filter(x=>x.id!==g.id);save();close();render();toast(qty+' unité(s) transférée(s) dans '+invName(to)+'.');return}
case 'session':{let name=value(form,'name');if(!name)throw Error('Nom obligatoire.');let live=!!data.get('live');let s={id:uid(),name,date:value(form,'date'),place:value(form,'place'),technique:value(form,'technique'),invIds:arr(data.getAll('invIds')),duration:Number(value(form,'duration'))||0,status:live?'active':'done',startedAt:live?new Date().toISOString():null,catches:[],notes:''};db.sessions.push(s);s.with=value(form,'with').slice(0,150);let p;try{p=capLoc(JSON.parse(value(form,'point')))}catch{}if(p){s.point=p;s.spotId=p.type==='saved'?p.id:'';}if(!save()){db.sessions.pop();throw Error('Sortie non enregistrée.');}ui.selectedSession=s.id;close();page('sessions');toast('Session enregistrée.');return}
case 'catch':{
 let s=db.sessions.find(x=>x.id===value(form,'sessionId')), mapped=null;
 if(value(form,'capturePoint')){try{mapped=capLoc(JSON.parse(value(form,'capturePoint')));}catch{}if(!mapped)throw Error('Point de capture invalide.');mapped.secret=true;}
 if(!s&&(!mapped||value(form,'sessionId')))throw Error('Session inconnue.');
 let img=await photoData(data.get('photo'));let c={id:uid(),species:value(form,'species'),length:value(form,'length'),weight:value(form,'weight'),action:value(form,'action'),notes:value(form,'notes').slice(0,800),photo:img,createdAt:new Date().toISOString()};
 if(mapped)c.point=mapped;
 const created=!s;
 if(!s){s={id:uid(),name:('Pêche · '+mapped.name).slice(0,90),date:isoDay(),place:mapped.name,technique:capState.tech||'autre',invIds:[],duration:0,status:'done',notes:'',catches:[],point:mapped,spotId:mapped.type==='saved'?mapped.id:''};db.sessions.push(s);}
 s.catches.push(c);
 if(!save()){s.catches.pop();if(created)db.sessions.pop();throw Error('Capture non enregistrée.');}
 if(mapped){capState.pending=null;atlas28.addOpen=false;}
 close();render();toast('Capture ajoutée au carnet personnel.');return
}
case 'settings':db.settings.theme=value(form,'theme');db.settings.units=value(form,'units');db.settings.level=value(form,'level');db.settings.mainInventory=value(form,'mainInventory');save();render();toast('Préférences enregistrées.');return;
case 'measure':db.measurements.push({id:uid(),date:value(form,'date'),place:value(form,'place'),temp:value(form,'temp'),level:value(form,'level'),notes:value(form,'notes').slice(0,1000)});save();close();render();toast('Mesure enregistrée : saisie personnelle, non vérifiée.');return;
case 'import':{let file=data.get('file');if(!file||!file.size||file.size>18*1024*1024)throw Error('Fichier absent ou trop volumineux.');let x=JSON.parse(await file.text()),d=x?.data||x;validateBackup(d);if(!requireConfirm('La sauvegarde est valide. Télécharger une copie de sécurité, puis remplacer les données V2 actuelles ?'))return;saveBackup();db={...copy(BASE),...copy(d),settings:{...BASE.settings,...copy(d.settings||{})}};if(!save())throw Error('Stockage local saturé ; import non confirmé.');close();ui.selectedPlan=null;ui.selectedSession=null;render();toast('Sauvegarde restaurée.');return}
default:throw Error('Formulaire non reconnu.');}}
const cap=window.FishoraCap;
let capState={point:null,env:'',profile:'',tech:'',access:'bord',day:'',inventory:'',observation:'',metric:'wind',query:'',searchState:'',geo:[],pending:null,layers:'all',filters:{}};
const capData=new Map(), capBusy=new Set(), capOff=()=>!navigator.onLine, capKey=p=>[+p.lat,+p.lon,p.env].join(':');
let capMap=null, capAnchor='', capViewport=null, capTilePermission='', capMapGeneration=0, capSearchSeq=0;
// Public references: approximate midpoints of the official ETRS89/UTM30N beach segments.
const capBeachCatalogue='https://www.juntadeandalucia.es/boja/2021/94/56';
const capBeaches=[
 ['Playa La Fontanilla',36.50663,-4.89724],['Playa La Bajadilla',36.50742,-4.87749],
 ['Playa El Cable',36.5076,-4.86895],['Playa Puerto Banús',36.49095,-4.94672],
 ['Playa San Pedro Alcántara',36.47529,-4.98009],['Playa Casablanca',36.5058,-4.90781],
 ['Playa Río Verde',36.49696,-4.93945],['Playa El Realejo',36.50242,-4.83859],
 ['Playa Real de Zaragoza',36.49372,-4.79202]];
function capWaters(p,s){
 if(!p?.env)return [];
 const official=p.env==='sea'?capBeaches.map(([name,lat,lon])=>({name,lat,lon,kind:'Plage · point approximatif',env:'sea',type:'public',country:'Espagne',official:true,km:gpsDistance(p,{lat,lon})})).filter(x=>x.km<=14):[];
 return [...arr(s.waters).filter(x=>!official.some(o=>cap.norm(o.name).replace(/^playa (de )?/,'')===cap.norm(x.name).replace(/^playa (de )?/,''))),...official].sort((a,b)=>a.km-b.km).slice(0,20);
}
const capRules=[
 ['Rivière','https://dec.ny.gov/things-to-do/freshwater-fishing/learn-to-fish/tips-skills/stream-trout'],
 ['Lac','https://myodfw.com/articles/favorite-warmwater-fishing-rigs'],
 ['Mer','https://myfwc.com/fishing/saltwater/outreach/how-to-fish/']
];
const capLink=(label,url)=>'<a href="'+E(url)+'" target="_blank" rel="noopener noreferrer">'+E(label)+' ↗</a>';
const capIcons={map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15m6-12v15',rod:'M4 20 18 5m-6 7 3 3m3-10v12a2 2 0 1 0 4 0v-2',book:'M5 4h13a1 1 0 0 1 1 1v15H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 5h8m-8 4h6',compass:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3 6-2 4-4 2 2-4z',more:'M4 12h.01M12 12h.01M20 12h.01',gear:'M4 8h16v12H4zm4 0V4h8v4M4 13h16',pin:'M12 21s6-6 6-12a6 6 0 1 0-12 0c0 6 6 12 6 12Zm0-10h.01',arrow:'m9 6 6 6-6 6',wind:'M3 8h12a2 2 0 1 0-2-2m-9 6h15a2 2 0 1 1-2 2M4 16h8'};
function capIcon(k){return '<svg class="cap-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+(capIcons[k]||capIcons.arrow)+'"/></svg>';}
function capProfile(p){const v=cap.norm(p?.terrain||p?.kind);return v==='river'||/riviere|cours d.eau|canal|fleuve/.test(v)?'river':v==='lake'||/lac|etang|plan d.eau/.test(v)?'lake':/plage|sable|^sand$/.test(v)?'sand':/roches|^rock$/.test(v)?'rock':'';}
function capLoc(p){
 const xy=cap.coords(p?.lat,p?.lon);if(!xy)return null;
 return {...xy,name:String(p.name||'Point GPS').slice(0,120),country:String(p.country||'').slice(0,100),kind:String(p.kind||'').slice(0,80),env:p.env==='sea'?'sea':p.env==='fresh'?'fresh':'',secret:!!p.secret||p.type==='saved'||p.type==='gps'||p.type==='point',id:p.id||'',osm:p.osm||p.osmId||'',terrain:p.terrain||'',access:p.access||'',type:p.type||'place',confirmed:true};
}
function capPick(p,{keep=false,auto=false}={}){
 const x=capLoc(p);if(!x)return;
 const unchanged=capState.point&&+capState.point.lat===x.lat&&+capState.point.lon===x.lon;
 capState.point=x;capState.geo=[];capState.searchState='';capState.pending=null;++capSearchSeq;
 if(!unchanged){capViewport=null;capAnchor='';capTilePermission='';if(!keep){capState.env=x.env;capState.profile=capProfile(x);capState.access=x.access==='bateau'?'bateau':'bord';capState.tech='';capState.day='';capState.observation='';}else{capState.env=x.env||capState.env;capState.profile=capProfile(x)||capState.profile;}}
 if(capState.env)x.env=capState.env;
 if(ui.page==='dashboard'||ui.page==='atlas')render();
 if(auto&&!x.secret&&x.env&&!capOff())void capFetch(x);
}
function capSnapshot(p){if(!p?.env)return {};
 const key=capKey(p);if(capData.has(key))return capData.get(key);
 try{const hit=db.cap?.data?.[key];if(hit&&typeof hit==='object')return hit;}catch{}
 return {};
}
function capLocalSave(p,s){
 const old=db.cap, key=capKey(p), data=old?.data||{};
 const prefs={profile:capState.profile,tech:capState.tech,access:capState.access,day:capState.day,inventory:capState.inventory,observation:capState.observation};
 const snap={...s,states:Object.fromEntries(Object.entries(s.states||{}).filter(([,v])=>v!=='loading'))};
 const last=capLoc(p);
 db.cap={...old,last,prefs,sheets:[{key,p:last,prefs,at:Date.now()},...arr(old?.sheets).filter(x=>x?.key!==key)].slice(0,9),data:Object.fromEntries([[key,snap],...Object.entries(data).filter(([k])=>k!==key)].slice(0,9))};
 if(!save()){db.cap=old;return false}return true;
}
function capSavedSheets(){
 const all=arr(db.cap?.sheets).filter(x=>capLoc(x?.p));
 return all.length?'<div class="cap-list"><h3>Fiches hors ligne</h3>'+all.map((item,i)=>'<div class="cap-row"><div><b>'+E(item.p.name)+'</b><small>'+E(stationStamp(item.at))+'</small></div>'+btn('Ouvrir','cap-open-sheet','data-id="'+E(item.key)+'"','btn-soft')+'</div>').join('')+'</div>':'';
}
function capRestore(){const p=capLoc(db.cap?.last);if(p){capState.point=p;capState.env=p.env;const a=db.cap.prefs||{};for(const k of ['profile','tech','access','day','inventory','observation'])if(typeof a[k]==='string')capState[k]=a[k];}}
const capSf={weather:'Open-Meteo',marine:'Open-Meteo Marine',observations:'iNaturalist',waters:'OpenStreetMap'};
function capRepaint(){
 if($('modalHost')?.firstChild||!['dashboard','atlas'].includes(ui.page))return;
 const el=document.activeElement, key=el?.dataset?.action, id=el?.dataset?.id, formName=el?.name;
 render();
 const match=[...$('main').querySelectorAll('button[data-action],select,input')].find(x=>key?x.dataset.action===key&&x.dataset.id===id:formName&&x.name===formName);
 match?.focus({preventScroll:true});
}
async function capFetch(p,force=false){
 if(!p.env||capOff())return;
 const key=capKey(p);
 if(capBusy.has(key))return;
 const prior=capSnapshot(p), stale=Date.now()-(prior.at||0)>35*60000;
 if(!stale&&!force)return;
 capBusy.add(key);
 const packet={...prior,states:{},at:Date.now()};
 const start=(name,promise)=>{packet.states[name]='loading';return promise.then(value=>{packet[name]=value;packet.states[name]='ok';packet[name+'At']=Date.now();}).catch(()=>{packet.states[name]='error';}).finally(()=>{if(capKey(capState.point||{})===key)capRepaint()});};
 capData.set(key,packet);if(capData.size>16)capData.delete(capData.keys().next().value);
 const qs='latitude='+p.lat+'&longitude='+p.lon+'&forecast_days=7&timezone=auto';
 const trans=(n,lat,lon,tags)=>{
   return '[out:json][timeout:8];('+n.map(([k,v])=>'nwr(around:8000,'+lat+','+lon+')['+JSON.stringify(k)+'='+JSON.stringify(v)+'][name];').join('')+');out center 45;';
 };
 const tags=p.env==='sea'?[['natural','beach'],['leisure','marina'],['man_made','pier']]:[['waterway','river'],['waterway','canal'],['natural','water']];
 const ws=async()=>{const q=trans(tags,p.lat,p.lon);let res;
  for(const endpoint of ['https://overpass.kumi.systems/api/interpreter','https://overpass-api.de/api/interpreter']){
   try{res=await fetchJSON(endpoint+'?data='+encodeURIComponent(q),6200);if(!Array.isArray(res.elements)||res.remark)throw Error('OSM');break;}catch{res=null;}
  }
  if(!res)throw Error('OSM');
  const seen=new Set();return res.elements.flatMap(x=>{const b=x.center||x, z=cap.coords(b.lat,b.lon), name=String(x.tags?.name||'').slice(0,100);if(!z||!name||!['node','way','relation'].includes(x.type)||!Number.isSafeInteger(x.id))return[];
   const kind=x.tags?.natural==='beach'?'Plage':x.tags?.waterway?'Cours d’eau / canal':x.tags?.leisure?'Marina':x.tags?.man_made?'Jetée':'Plan d’eau';
   return [{...z,name,kind,type:'public',env:p.env,country:p.country,osm:x.type+'/'+x.id,km:gpsDistance(p,z)}];
  }).filter(x=>x.km<=8.3).sort((a,b)=>a.km-b.km).filter(x=>!seen.has(cap.norm(x.name))&&seen.add(cap.norm(x.name))).slice(0,14);
 };
 const checks=[start('weather',fetchJSON('https://api.open-meteo.com/v1/forecast?'+qs+'&hourly=wind_speed_10m,wind_gusts_10m,precipitation_probability,pressure_msl,weather_code&daily=sunrise,sunset',8500).then(x=>{if(!Array.isArray(x.hourly?.time)||!x.hourly.time.length)throw Error('Météo');return x})),
 start('observations',fetchJSON('https://api.inaturalist.org/v1/observations/species_counts?lat='+p.lat+'&lng='+p.lon+'&radius=20&taxon_id=47178&per_page=8&quality_grade=research&locale=fr',8500).then(x=>{if(!Array.isArray(x.results))throw Error('Observations');return x.results.filter(v=>Number.isSafeInteger(v?.taxon?.id)&&Number.isSafeInteger(v.count)&&v.count>0).map(v=>({id:v.taxon.id,name:String(v.taxon.preferred_common_name||v.taxon.name).slice(0,100),latin:String(v.taxon.name||'').slice(0,100),count:v.count}));})),
 start('waters',ws())];
 if(p.env==='sea')checks.push(start('marine',fetchJSON('https://marine-api.open-meteo.com/v1/marine?'+qs+'&hourly=wave_height,wave_period,sea_surface_temperature',8500).then(x=>{if(!x.hourly?.wave_height?.some(v=>DT(v)!=null))throw Error('Houle');return x})));
 capRepaint();await Promise.all(checks);capBusy.delete(key);
 if(capKey(capState.point||{})===key)capRepaint();
}
function capStatus(s,key){
 const k=s.states?.[key];const at=s[key+'At'];
 if(capOff())return at?'Copie hors ligne · '+stationStamp(at):'Hors ligne · aucune copie';
 if(k==='loading')return 'Chargement…';
 if(k==='error')return at?'Source indisponible · copie du '+stationStamp(at):'Source indisponible · réessayer';
 if(at)return 'Consulté le '+stationStamp(at);
 return 'Non consulté';
}
const capLabel=(id,title,content)=>'<div class="cap-field"><label for="'+id+'">'+title+'</label>'+content+'</div>';
function capPrefs(p){
 const ps=[['','À préciser'],...(p.env==='sea'?[['sand','Plage / sable'],['rock','Roches / digue']]:p.env==='fresh'?[['river','Rivière / canal'],['lake','Lac / étang']]:[])];
 const inventory=capState.inventory||db.settings.mainInventory;
 return '<details class="cap-prefs"'+(!p.env||capState.prefsOpen?' open':'')+'><summary>Adapter à ma pêche <small>'+E(p.env==='sea'?'Mer':p.env==='fresh'?'Eau douce':'Milieu à préciser')+' · '+(capState.access==='bateau'?'Bateau / kayak':'Du bord')+'</small></summary><div class="cap-filter">'+capLabel('f_capEnv','Milieu',sel('capEnv',[['','À préciser'],['sea','Mer / littoral'],['fresh','Eau douce']],p.env))+capLabel('f_capProfile','Type de poste',sel('capProfile',ps,capState.profile))+capLabel('f_capAccess','Accès',sel('capAccess',FACCES,capState.access))+capLabel('f_capTech','Technique',sel('capTech',FTECH,capState.tech))+capLabel('f_capInventory','Matériel utilisé',sel('capInventory',db.inventories.map(x=>[x.id,x.name]),inventory))+capLabel('f_capObservation','Je vois sur place',sel('capObservation',[['','Rien de précisé'],['clear','Eau claire'],['murky','Eau teintée'],['current','Courant marqué']],capState.observation))+'</div></details>';
}
function capGraph(rows,key,best){
 const series={wind:['Vent','km/h',0],gust:['Rafales','km/h',0],wave:['Houle','m',1],rain:['Risque de pluie','%',0],pressure:['Pression','hPa',0]};
 const [label,unit,places]=series[key],vals=rows.map(h=>h[key]).filter(n=>n!==null);
 if(!vals.length)return '<p class="cap-alert">Pas de valeur pour : '+label+'.</p>';
 const low=key==='pressure'?Math.floor(Math.min(...vals)-1):0,hi=Math.max(low+1,Math.ceil(Math.max(...vals))),x=i=>30+530*i/Math.max(1,rows.length-1),y=v=>93-74*(v-low)/(hi-low);
 const path=rows.map((h,i)=>h[key]===null?'':((i&&rows[i-1][key]!==null?'L':'M')+x(i).toFixed(1)+' '+y(h[key]).toFixed(1))).join(' ');
 const j=rows.findIndex(h=>h.t===best?.t), dots=vals.length===1?rows.map((h,i)=>h[key]===null?'':'<circle cx="'+x(i)+'" cy="'+y(h[key])+'" r="4"/>').join(''):'';
 return '<div class="cap-chart"><svg viewBox="0 0 590 120" role="img" aria-label="'+label+' en '+unit+' pendant la journée"><path class="cap-chart-grid" d="M30 19H560 M30 56H560 M30 93H560"/><text x="0" y="23">'+hi+'</text><text x="0" y="97">'+low+'</text><path class="cap-chart-line" d="'+path+'"/>'+dots+(j>=0&&rows[j][key]!==null?'<circle cx="'+x(j)+'" cy="'+y(rows[j][key])+'" r="5"/>':'')+rows.map((h,i)=>i%6===0?'<text x="'+x(i)+'" y="112" text-anchor="middle">'+E(h.t.slice(11,16))+'</text>':'').join('')+'</svg><div class="cap-chart-meta"><span>'+label+' · '+unit+'</span><span>Min. '+num(Math.min(...vals),places)+' · max. '+num(Math.max(...vals),places)+'</span></div></div>';
}
function capConditions(p,s){
 const today=terrain.localClock(Date.now(),s.weather?.timezone).slice(0,10)||isoDay(), day=cap.dateOf(capState.day,today)||today;
 const clock=terrain.localClock(Date.now(),s.weather?.timezone), fresh=!!s.weatherAt&&Date.now()-s.weatherAt<=4*3600000, marineFresh=!!s.marineAt&&Date.now()-s.marineAt<=4*3600000&&s.states?.marine!=='error';
 const v=cap.readings(s.weather,p.env==='sea'?s.marine:null,day,clock,p.env,capState.access), b=fresh&&s.states?.weather!=='error'&&!capOff()&&(p.env!=='sea'||marineFresh)?v.best:null;
 const stamp=capStatus(s,'weather');
 const metric=capState.metric==='wave'&&p.env!=='sea'?'wind':capState.metric;
 const names=[['wind','Vent'],['gust','Rafales'],['rain','Pluie'],['pressure','Pression'],...(p.env==='sea'?[['wave','Houle']]:[])];
 const alert=v.rows.some(x=>x.t>=clock&&[95,96,99].includes(x.wmo));
 const preview=b?'<div class="cap-kpis"><div class="cap-kpi"><small>Vent</small><b>'+num(b.wind)+' km/h</b></div><div class="cap-kpi"><small>Pluie</small><b>'+num(b.rain)+' %</b></div><div class="cap-kpi"><small>'+(p.env==='sea'?'Houle':'Rafales')+'</small><b>'+(p.env==='sea'?num(b.wave,1)+' m':b.gust===null?'Non renseignées':num(b.gust)+' km/h')+'</b></div></div>':'';
 return '<section class="cap-card cap-conditions"><span class="cap-eyebrow">01 / CONDITIONS</span><h2>'+(b?'Vers '+E(b.t.slice(11,16))+' à vérifier':'Quand tenter ?')+'</h2><p>'+(b?'Le créneau lumineux le moins exposé parmi les heures comparables du '+E(niceDate(day))+'. Ce n’est ni une autorisation, ni un feu vert sécurité, ni un pronostic de prises.':(!p.env?'Précise eau douce ou mer pour analyser les bonnes données.':capOff()?'Tu peux relire ta copie, mais Fishora ne propose pas de créneau actualisé hors ligne.':v.rows.length?'Pas de créneau proposé : météo ou houle manquante, périmée ou contraignante.':'Pas de prévision pour cette date. Essaie un jour dans les 7 prochains jours ou vérifie la connexion.'))+'</p>'+(alert?'<p class="cap-alert">Orages possibles dans les prévisions. Vérifie le bulletin officiel ; reporte en cas d’alerte sur le secteur.</p>':'')+preview+'<div class="cap-actions">'+capLabel('f_capDay','Jour au lieu choisi',input('capDay',day,'date'))+btn('Actualiser les sources','cap-load','','btn-soft')+(p.env?btn('Stations météo','cap-stations'):'')+'</div>'+(v.rows.length?'<div class="cap-pills">'+names.map(([id,n])=>btn(n,'cap-metric','data-id="'+id+'" aria-pressed="'+(metric===id)+'"')).join('')+'</div>'+capGraph(v.rows,metric,b):'')+'<p class="micro">'+capLink('Prévision Open-Meteo','https://open-meteo.com/en/docs')+' · '+E(stamp)+(s.weather?.timezone?' · '+E(s.weather.timezone):'')+'</p>'+(p.env==='sea'?'<p class="micro">'+capLink('Houle modélisée','https://open-meteo.com/en/docs/marine-weather-api')+' · '+E(capStatus(s,'marine'))+' · Ni mesure au spot, ni table de marée.</p>':'')+'</section>';
}
function capTactics(p){
 const inv=capState.inventory||db.settings.mainInventory;
 const m=cap.plan({env:p.env,profile:capState.profile,access:capState.access,tech:capState.tech,observation:capState.observation,gear:db.gear,selection:[inv]});
 return '<section class="cap-card"><span class="cap-eyebrow">02 / SUR L’EAU</span><h2>'+E(m.title)+'</h2><div class="cap-steps"><div class="cap-step"><small>Montage</small><b>'+E(m.rig)+'</b><p>'+E(m.how)+'</p></div>'+(m.alternate?'<div class="cap-step"><small>Alternative</small><b>'+E(m.alternate)+'</b></div>':'')+'</div>'+(m.mismatch?'<p class="cap-alert">La technique demandée n’est pas couverte pour ce poste. Choisis un autre type de poste ou ouvre le guide.</p>':'')+(m.adjust?'<p>'+E(m.adjust)+'</p>':'')+(m.caution?'<p class="cap-alert">'+E(m.caution)+'</p>':'')+
 '<h3>Dans mon sac</h3>'+(m.items.length?'<div class="cap-lines">'+m.items.map(item=>'<div class="cap-row"><div><b>'+E(item.type)+'</b>'+(item.name?'<small>'+E(item.name)+(item.state==='away'?' · '+E(invName(item.id)):'')+'</small>':'')+'</div>'+badge(item.state==='local'?'Noté dans l’inventaire':item.state==='away'?'À récupérer':'Non renseigné',item.state==='local'?'tag-good':'tag-neutral')+'</div>').join('')+'</div>':'<p>Précise une technique pour comparer avec ton matériel.</p>')+
 '<p class="micro">Vérifie la compatibilité réelle (puissance de canne, fil et montage). Un article en stock n’est pas forcément emporté.</p><div class="cap-actions"><button class="btn btn-small btn-soft" data-page="tactics">Guide des espèces et montages</button><button class="btn btn-small btn-outline" data-page="gear">Ouvrir mon matériel</button></div><p class="micro">Repères techniques : '+capRules.map(([label,url])=>capLink(label,url)).join(' · ')+'</p></section>';
}
function capEvidence(p,s){
 const o=arr(s.observations);
 const city=cap.norm([p.name,p.country].join(' '));
 return '<section class="cap-card"><span class="cap-eyebrow">03 / CE QUE L’ON SAIT</span><h2>Poissons signalés autour du lieu</h2><p>Observations historiques à 20 km, pas une preuve de présence aujourd’hui, d’abondance ni de pêche autorisée. En bord de mer, ce rayon peut englober des eaux douces.</p>'+(o.length?'<div class="cap-lines">'+o.map(v=>'<div class="cap-row"><div><b>'+capLink(v.name,'https://www.inaturalist.org/taxa/'+Number(v.id))+'</b><small>'+E(v.latin)+'</small></div><b>'+num(v.count)+'</b></div>').join('')+'</div>':s.states?.observations==='ok'?'<p class="cap-alert">Aucun signalement renvoyé pour ce secteur. Cela ne veut pas dire qu’il n’y a pas de poissons.</p>':'')+
 '<p class="micro">iNaturalist · '+E(capStatus(s,'observations'))+'</p><h3>Avant de lancer</h3><p>'+sourceRule({loc:p})+'</p>'+(/marbella/.test(city)?'<p>'+capLink('Règles des plages · Marbella','https://ayuntamiento.marbella.es/documentos/ordenanzas/4677-ordenanza-reguladora-de-las-condiciones-de-uso-de-las-playas-y-zonas-adyacentes-del-termino-municipal-de-marbella.html')+' · '+capLink('Permis et tarifs officiels · Andalousie','https://www.juntadeandalucia.es/organismos/economiahaciendayfondoseuropeos/areas/tributos-juego/tributos/paginas/cuotatrib_licenciapesca.html')+'</p>':'')+'</section>';
}
function capMapPanel(p,s){
 const saved=db.spots.filter(x=>cap.coords(x.lat,x.lon)), waters=capWaters(p,s), immersive=ui.page==='atlas';
 return '<section class="cap-card cap-map'+(immersive?' deck-immersive':'')+'"><div class="cap-card-head"><div><span class="cap-eyebrow">ATLAS DE PÊCHE</span><h2>Les points sur la carte</h2></div>'+btn('Coordonnées GPS','cap-coordinate')+'</div>'+(immersive?'':'<div class="cap-pills" aria-label="Points sur la carte">'+[['all','Tous'],['saved','Mes spots'],['public','Repères publics']].map(([id,t])=>btn(t,'cap-layer','data-id="'+id+'" aria-pressed="'+(id===capState.layers)+'"')).join('')+'</div>')+
 '<div class="deck-map-frame"><div class="cap-mapbox" id="capMap" aria-label="Carte interactive des points de pêche"></div>'+(immersive?deckMapOverlay(p):'')+'</div>'+
 '<p class="micro">'+(capOff()?'Tracé des points locaux, sans fond de carte hors ligne.':'Appuie sur un point ou touche la carte. OSM : repères cartographiés, pas des accès à la pêche validés.')+'</p>'+
 (navigator.onLine&&p?.secret&&capTilePermission!==capKey(p)?'<p class="cap-alert">Fond en ligne masqué : ce point est privé. '+btn('Charger le fond pour ce point','cap-map-consent')+'</p>':'')+
 (capState.pending?'<div class="cap-alert"><b>Point sur la carte</b> · '+num(capState.pending.lat,5)+', '+num(capState.pending.lon,5)+'<div class="cap-actions">'+btn('Préparer ici','cap-pending','','btn-primary')+btn('Enregistrer ce point','cap-save-pin')+'</div></div>':'')+
 (['all','saved'].includes(capState.layers)&&saved.length?'<div class="cap-list"><h3>Mes spots <small>'+saved.length+'</small></h3>'+saved.slice(0,6).map(x=>'<div class="cap-row">'+btn(E(x.name),'cap-select-saved','data-id="'+E(x.id)+'"','btn-soft')+'<small>'+num(x.lat,4)+', '+num(x.lon,4)+'</small></div>').join('')+'</div>':'')+
 (['all','public'].includes(capState.layers)&&p?'<div class="cap-list"><h3>Repères publics <small>'+waters.length+'</small></h3><p class="micro">'+E(capStatus(s,'waters'))+'</p>'+waters.slice(0,12).map((w,i)=>'<div class="cap-row"><div><b>'+E(w.name)+'</b><small>'+E(w.kind)+' · '+num(w.km,1)+' km · '+(w.official?capLink('Junta de Andalucía',capBeachCatalogue):capLink('OSM','https://www.openstreetmap.org/'+w.osm))+'</small></div>'+btn('Préparer ici','cap-select-water','data-id="'+i+'"','btn-soft')+'</div>').join('')+'</div>':'')+(immersive&&capState.layers==='catch'?'<div class="cap-list"><h3>Mes captures avec repère</h3>'+(deckCatchPoints().length?deckCatchPoints().slice().reverse().slice(0,12).map(x=>'<div class="cap-row"><b>'+E(x.name)+'</b>'+btn('Voir la sortie','open-session','data-id="'+E(x.session)+'"','btn-soft')+'</div>').join(''):'<p>Aucune capture géolocalisée. Les anciennes captures restent dans ton carnet.</p>')+'</div>':'')+capSavedSheets()+'</section>';
}
function capAtlas(){
 const p=capState.point,s=capSnapshot(p);
 return '<div class="cap-shell"><div class="cap-hero cap-short"><span class="cap-eyebrow">FISHORA / ATLAS</span><h1 class="cap-h1">La carte des spots</h1><p>Choisis un point, prépare ta pêche ou retrouve tes repères privés.</p>'+capSearchForm()+'</div><div class="cap-work cap-maponly">'+capMapPanel(p,s)+'<div class="cap-main"><section class="cap-card"><h2>'+(p?E(p.name):'Choisir un point')+'</h2><p>'+(p?E(p.kind||'Point sélectionné')+' · '+num(p.lat,5)+', '+num(p.lon,5):'Saisis un lieu, touche la carte ou retrouve un spot enregistré.')+'</p><div class="cap-actions">'+(p?'<button class="btn btn-primary" data-page="dashboard">Préparer ici</button>'+btn('Enregistrer le spot','cap-save-spot')+btn('Stations météo','cap-stations'):'')+'</div></section><section class="cap-card"><h2>Outils de la carte</h2><button class="btn btn-soft" data-page="atlasdetail">Cartographie avancée, services, comparaison et gestion des spots</button></section></div></div></div>';
}
function capSearchForm(){
 return '<form class="cap-heroform" data-form="cap-query"><label class="cap-query" for="f_capQuestion"><span class="sr-only">Lieu ou question de pêche</span>'+capIcon('pin')+input('capQuestion',capState.query,'search','maxlength="160" required placeholder="Ex. à Marbella samedi, du bord aux leurres"')+'</label><button class="cap-search" type="submit">Rechercher '+capIcon('arrow')+'</button></form><div class="cap-results" aria-live="polite">'+(capState.searchState?'<p>'+E(capState.searchState)+'</p>':'')+capState.geo.map((x,i)=>'<button type="button" class="btn btn-soft" data-action="cap-select-geo" data-id="'+i+'">'+E(x.name)+'</button>').join('')+'</div>';
}
function capHome(){
 const p=capState.point,s=capSnapshot(p),active=db.sessions.find(x=>x.status==='active');
 return '<div class="cap-shell"><div class="cap-hero"><svg class="cap-wave" viewBox="0 0 630 320" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><defs><pattern id="cap-contour" width="72" height="72" patternUnits="userSpaceOnUse"><path d="M72 12Q50 11 28 37T0 60m72-30Q54 30 39 47T0 71m72-22Q62 44 49 55T0 83" fill="none" stroke="currentColor" stroke-width="1"/></pattern></defs><rect width="630" height="320" fill="url(#cap-contour)"/><circle cx="485" cy="145" r="95" fill="none" stroke="currentColor"/><circle cx="485" cy="145" r="126" fill="none" stroke="currentColor"/><path d="M468 146h34m-17-17v34" stroke="currentColor"/></svg><span class="cap-eyebrow">FISHORA / CAP PÊCHE</span><h1 class="cap-h1">Où pêche-t-on ?</h1><p>Un lieu, un plan, le bon matériel. Prépare ta sortie ou décide au bord de l’eau.</p>'+capSearchForm()+'<div class="cap-quick">'+btn('Ma position','cap-gps')+btn(deckIcon('ask')+' Assistant pêche','deck-open')+'<button type="button" class="btn btn-small btn-outline" data-page="atlas">Ouvrir la carte</button>'+(active?btn('Reprendre ma session','open-session','data-id="'+E(active.id)+'"'):'')+'</div></div>'+
 (p?'<section class="cap-card cap-spot"><div class="cap-card-head"><div><span class="cap-eyebrow">'+E(p.type==='saved'?'MON SPOT':p.type==='public'?'REPÈRE CARTOGRAPHIÉ':'LIEU SÉLECTIONNÉ')+'</span><h2>'+E(p.name)+'</h2><p>'+num(p.lat,5)+', '+num(p.lon,5)+(p.kind?' · '+E(p.kind):'')+'</p></div><div class="cap-actions">'+btn('Enregistrer le spot','cap-save-spot')+btn('Garder la fiche hors ligne','cap-save-sheet','','btn-soft')+btn('Enregistrer une sortie','cap-session','','btn-primary')+'</div></div>'+capPrefs(p)+'</section>':'<section class="cap-card cap-start"><div><span class="cap-eyebrow">MON POINT DE DÉPART</span><h2>Choisis un lieu, puis un poste</h2><p>Tu peux saisir un nom, des coordonnées GPS ou une phrase. Fishora repère le lieu, le jour et la technique quand ils sont indiqués.</p></div><div class="cap-actions">'+(db.location.confirmed?btn('Reprendre '+E(db.location.name),'cap-resume-location','','btn-soft'):'')+db.spots.slice(0,3).map(x=>btn(E(x.name),'cap-select-saved','data-id="'+E(x.id)+'"','btn-soft')).join('')+'</div></section>')+
 '<div class="cap-work">'+(p?'<div class="cap-main">'+capConditions(p,s)+capTactics(p)+capEvidence(p,s)+deckTips()+deckKnots(true)+'</div>':'<div class="cap-main">'+deckKnots(true)+capDirectory(true)+'</div>')+'<div class="cap-rail">'+capMapPanel(p,s)+(p?'<section class="cap-card"><h2>Préparer le départ</h2><div class="cap-actions">'+btn('Planifier pour ce lieu','cap-plan','','btn-soft')+'<button class="btn btn-small btn-outline" data-page="terrain">Check-list et fiche Terrain</button></div></section>':'')+'</div></div></div>';
}
function capDirectory(short=false){
 const links=[['plan','Planifier','Dates, créneaux, sorties à venir.','compass'],['terrain','Mode terrain','Check-list, fiche et repères hors ligne.','rod'],['tactics','Guide de pêche','Espèces, montages et techniques.','book'],['forecast','Prévisions détaillées','Horaires, stations, baromètre et relevés.','wind'],['organizer','Agenda et listes','Calendrier, rappels et préparation du sac.','book'],['analytics','Statistiques','Captures et tendances de ton carnet.','compass'],['atlasdetail','Atlas avancé','Services, comparaison et gestion des spots.','map'],['settings','Réglages et sauvegardes','Préférences, exports et restauration.','gear']];
 return '<section class="cap-card cap-directory">'+(short?'<h2>Les outils de pêche</h2>':'<h1 class="cap-h1">Les outils de pêche</h1><p>Retrouve les fonctions existantes au même endroit, sans sous-menu.</p>')+'<div class="cap-tools">'+(short?links.slice(0,3):links).map(([k,t,d,i])=>'<button class="cap-tool" type="button" data-page="'+k+'">'+capIcon(i)+'<span><b>'+t+'</b><small>'+d+'</small></span>'+capIcon('arrow')+'</button>').join('')+'</div>'+(short?'<p><button class="btn btn-small btn-soft" data-page="tools">Tous les outils</button></p>':'')+'</section>';
}
const atlas28={layersOpen:false,addOpen:false,reply:null,knot:null,step:0};
const knots28={
 palomar:{name:'Palomar',tag:'Un hameçon ou un leurre',color:'mint',intro:'Un bon premier choix quand le fil doublé passe dans l’œillet et que tu peux passer le leurre dans la boucle.',source:'https://www.takemefishing.org/how-to-fish/how-tie-fishing-knots/how-to-tie-a-palomar-knot/',steps:['Replie le fil pour former une boucle et passe le fil doublé dans l’œillet.','Fais un nœud simple lâche avec le fil doublé, sans coincer le leurre dedans.','Passe le leurre ou l’hameçon entier dans la grande boucle.','Humidifie. Tire progressivement les deux brins pour serrer contre l’œillet, puis coupe l’excédent.']},
 clinch:{name:'Clinch amélioré',tag:'Un émerillon ou un hameçon',color:'sand',intro:'Un nœud compact, notamment pour le nylon. Pour la tresse ou les gros diamètres, vérifie le nœud recommandé par le fabricant.',source:'https://myfwc.com/fishing/first-time-angler/',steps:['Passe le fil dans l’œillet et garde une longueur de brin libre.','Enroule le brin libre cinq fois autour du fil principal.','Ramène le brin dans la petite boucle près de l’œillet, puis repasse-le dans la grande boucle que tu viens de créer.','Humidifie et serre progressivement contre l’œillet. Contrôle en tirant avec précaution, puis coupe l’excédent.']},
 uni:{name:'Uni',tag:'Monter un accessoire',color:'blue',intro:'Un nœud polyvalent pour une attache à œillet. Le nombre de spires dépend du fil : suis les recommandations de ton fabricant.',source:'https://www.takemefishing.org/how-to-fish/how-tie-fishing-knots/uni-knot/',steps:['Passe le fil dans l’œillet, ramène le brin libre et forme une boucle le long du fil principal.','Fais passer le brin libre plusieurs fois dans la boucle autour des deux brins parallèles.','Humidifie et tire le brin libre pour former des spires régulières.','Fais glisser le nœud jusqu’à l’œillet en tirant sur le fil principal, contrôle la tenue, puis coupe l’excédent.']}
};
const cap28icons={layers:'m3 9 9-5 9 5-9 5zm0 4 9 5 9-5m-18 4 9 5 9-5',fish:'M3 12c4-5 9-6 14 0-5 6-10 5-14 0zm14 0 4-4v8zm-10-1h.01',plus:'M12 5v14M5 12h14',gps:'M21 3 3 10l8 3 3 8z',ask:'M4 5h16v11H9l-5 4zm4 5h8m-8 3h4',knot:'M3 5c12 5 18 2 17 10-1 6-12 5-11-1 1-4 5-7 12-9'};
function deckIcon(k){return '<svg class="cap-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(cap28icons[k]||cap28icons.ask)+'"/></svg>';}
function knotArt(id){
 const p={palomar:'M5 21c46 1 43-15 76-15 39 0 44 43 12 51-25 7-44-11-30-28 11-12 31-4 28 11',clinch:'M4 25h92m-61 0c-15-20 1-17 4-1s12 16 15 0 13-16 16 0 13 16 16 0 11-14 17 1',uni:'M5 22h68c44 0 37 39 2 38-37-1-52-43-22-47 15-2 17 27 31 16 13-10 6-22 26-21'}[id];
 return '<svg viewBox="0 0 120 70" class="deck-knot-art" aria-hidden="true"><path stroke="currentColor" stroke-linecap="round" stroke-width="3" fill="none" d="'+p+'"/></svg>';
}
const deckLessons={
 poste:{title:'Lire un poste',accent:'river',tag:'Commence par le bord',feature:'Un lieu cartographié n’est ni un accès ni une autorisation.',paragraphs:['Regarde d’abord où tu peux te tenir et revenir sans entrer dans l’eau. Écarte un bord glissant, un ouvrage interdit ou une digue exposée.','En rivière, teste la séparation entre courant et eau calme. En lac, regarde les lisières d’herbiers. En mer, cherche une transition de fond visible depuis le sec.','Commence près, puis élargis en éventail. Change une seule chose à la fois pour savoir ce qui a changé.'],link:'https://dec.ny.gov/things-to-do/freshwater-fishing/learn-to-fish/tips-skills/stream-trout'},
 leurre:{title:'Leurre ou appât ?',accent:'lure',tag:'Choisis selon ta pêche',feature:'Pars de ce que tu as déjà dans le sac.',paragraphs:['Si tu veux couvrir plusieurs postes du bord, le leurre facilite les déplacements. Prospecte plusieurs trajectoires et hauteurs d’eau.','Si tu veux travailler un poste précis plus longtemps, un appât autorisé est une autre option. Vérifie les règles locales et adapte la plombée au fond et au courant.','Vérifie la puissance de ta canne et les montages que tu as réellement emportés. Aucun choix n’est meilleur partout.'],link:'https://myfwc.com/fishing/basics/'}
};
function deckTips(){
 return '<section class="cap-card deck-guide"><div><span class="cap-eyebrow">CONSEILS DE TERRAIN</span><h2>Avant le premier lancer</h2></div><div class="deck-tipgrid">'+Object.entries(deckLessons).map(([id,t])=>'<button type="button" class="deck-tip '+t.accent+'" data-action="deck-lesson" data-id="'+id+'">'+deckIcon(id==='poste'?'layers':'fish')+'<strong>'+t.title+'</strong><span>'+t.tag+'</span></button>').join('')+'</div></section>';
}
function deckLesson(id){
 const t=deckLessons[id];if(!t)return;
 modal(t.title,'<div class="stack"><p class="notice neutral">'+E(t.feature)+'</p><ol class="deck-lesson-list">'+t.paragraphs.map(p=>'<li>'+E(p)+'</li>').join('')+'</ol><p>'+capLink('Consulter la source de référence',t.link)+'</p></div>');
}
function deckKnots(short=false){
 return '<section class="cap-card deck-guide"><div><span class="cap-eyebrow">GUIDE PRATIQUE / HORS LIGNE</span><h2>Nœuds de pêche</h2><p>Choisis d’abord ce que tu attaches. Chaque nœud se lit en quatre étapes.</p></div><div class="deck-tiles">'+Object.entries(knots28).slice(0,short?2:3).map(([id,k])=>'<button type="button" class="deck-tile '+k.color+'" data-action="deck-knot" data-id="'+id+'">'+knotArt(id)+'<strong>'+k.name+'</strong><span>'+k.tag+'</span></button>').join('')+'</div>'+(short?'<button class="btn btn-small btn-soft" data-page="tactics">Ouvrir tout le guide</button>':'')+'</section>';
}
function deckKnot(){
 const id=atlas28.knot,k=knots28[id];if(!k)return;
 const i=atlas28.step;
 modal(k.name+' · nœud de pêche','<div class="deck-knots stack">'+knotArt(id)+'<p>'+E(k.intro)+'</p><div class="deck-step"><span>Étape '+(i+1)+' sur '+k.steps.length+'</span><p>'+E(k.steps[i])+'</p></div><div class="cap-actions">'+(i>0?btn('Précédent','deck-knot-step','data-id="'+(i-1)+'"'):'')+(i<k.steps.length-1?btn('Suivant','deck-knot-step','data-id="'+(i+1)+'"','btn-primary'):'')+'</div><p class="micro">Schéma décoratif. Pour le geste en images : '+capLink('voir le tutoriel de référence',k.source)+'. Teste le nœud avant le premier lancer.</p></div>');
 document.querySelector('.deck-step')?.setAttribute('role','status');
 document.querySelector('.modal [data-action="deck-knot-step"]')?.focus({preventScroll:true});
}
function deckAssistant(){
 const p=capState.point,r=atlas28.reply;
 modal('Assistant pêche','<div class="deck-assistant stack"><p class="notice neutral">'+(p?'Pour '+E(p.name)+' : pose une question sur ton matériel, ton montage ou tes conditions.':'Pose une question pratique ou précise le lieu et la façon dont tu veux pêcher.')+'</p>'+(r?'<div class="deck-question">'+E(r.q)+'</div><div class="deck-answer" role="status">'+r.html+'</div>':'')+'<div class="cap-pills">'+[['sac','Que prendre ?'],['conditions','Quand tenter ?'],['noeud','Quel nœud ?'],['montage','Leurre ou appât ?']].map(([i,n])=>btn(n,'deck-prompt','data-id="'+i+'"')).join('')+'</div><form class="stack" data-form="deck-ask">'+field('Ta question','deckQuestion',input('deckQuestion','','search','maxlength="160" required placeholder="Ex. Quel montage sur une plage ?"'))+'<button class="btn btn-primary" type="submit">Poser la question</button></form><p class="micro">Conseils de Fishora sur cet appareil, sans IA générative. Rien n’est envoyé sauf le nom du lieu à un géocodeur si tu choisis de le chercher.</p></div>');
}
async function deckAnswer(raw,topic=''){
 const p=capState.point, q=cap.norm(raw), key=topic||(/n[œo]e?ud|palomar|clinch|\buni\b/.test(q)?'noeud':/\b(sac|emporter|prendre|materiel|equipement)\b/.test(q)?'sac':/\b(vent|houle|heure|quand|conditions|meteo|rafales)\b/.test(q)?'conditions':/\b(leurres?|appats?|montage|lancer)\b/.test(q)?'montage':'');
 const parsed=cap.parse(raw,db.spots), help='Tu peux me demander un montage, un nœud, quoi prendre ou quand essayer. Pour un autre lieu, indique par exemple « pêcher à Marbella demain du bord ».';
 if(parsed.xy||parsed.known||(parsed.city&&(/\b(pecher|pêche|demain|samedi|dimanche)\b/.test(q)||!key&&raw.trim().split(/\s+/).length<=3))){
  close();page('dashboard');await capQuery(raw);$('f_capQuestion')?.focus({preventScroll:true});return;
 }
 let html='';
 if(key==='noeud'){
  const id=q.includes('clinch')?'clinch':/\buni\b/.test(q)?'uni':'palomar';
  html='<b>'+knots28[id].name+'</b><p>'+E(knots28[id].intro)+'</p>'+btn('Voir les quatre étapes','deck-knot','data-id="'+id+'"','btn-soft');
 }else if(key==='conditions'){
  html=p?'<b>Les conditions pour '+E(p.name)+'</b><p>Ouvre le graphique de vent, pluie et, en mer, de houle. Fishora propose un horaire seulement si les données sont assez récentes et complètes.</p>'+btn('Voir le graphique et les sources','deck-focus','data-id="conditions"','btn-soft'):'<p>Choisis d’abord un lieu ou un point pour voir les conditions. Aucune prévision n’est inventée.</p>'+btn('Choisir un lieu','deck-focus','data-id="place"','btn-soft');
 }else if(key==='sac'||key==='montage'){
  const env=parsed.env||p?.env, profile=parsed.profile||capState.profile;
  const r=cap.plan({env,profile,tech:parsed.tech||capState.tech,access:parsed.access||capState.access,observation:capState.observation,gear:db.gear,selection:[capState.inventory||db.settings.mainInventory]});
  if(key==='sac'){
   const xs=r.items.filter(i=>i.state!=='local');
   html='<b>À contrôler avant de partir</b>'+(xs.length?'<ul>'+xs.map(i=>'<li>'+E(i.type)+' : '+(i.state==='away'?'à récupérer dans '+E(invName(i.id)):'pas noté dans ton inventaire')+'</li>').join('')+'</ul>':'<p>Précise le type de pêche si tu veux une liste adaptée. Un matériel noté en stock n’est pas nécessairement dans ton sac.</p>')+'<button class="btn btn-small btn-soft" data-page="gear">Ouvrir mon matériel</button>';
  }else{
   html='<b>'+E(r.rig)+'</b><p>'+E(r.how)+'</p>'+(r.alternate?'<p>Alternative : '+E(r.alternate)+'.</p>':'')+(r.mismatch?'<p>Cette technique n’est pas couverte pour ce poste.</p>':'')+'<button class="btn btn-small btn-soft" data-page="tactics">Voir le guide</button>';
  }
 }else html='<p>'+help+'</p>';
 atlas28.reply={q:raw,html};deckAssistant();
}
const deckCatchPoints=()=>db.sessions.flatMap(s=>arr(s.catches).flatMap(c=>{const p=capLoc(c.point);return p?[{...p, session:s.id,name:c.species||'Capture non identifiée'}]:[];})).slice(-160);
function deckMapOverlay(p){
 const b=(label,k,act,pressed)=>'<button type="button" class="deck-control" title="'+label+'" aria-label="'+label+'" data-action="'+act+'"'+(pressed===undefined?'':' aria-expanded="'+pressed+'"')+'>'+deckIcon(k)+'</button>';
 return '<div class="deck-map-buttons">'+b('Calques de la carte','layers','deck-map-layers',atlas28.layersOpen)+b('Ma position sur la carte','gps','cap-gps')+b('Ajouter sur la carte','plus','deck-map-add',atlas28.addOpen)+'</div>'+
 (atlas28.layersOpen?'<div class="deck-map-sheet" role="group" aria-label="Afficher les points">'+[['all','Tous les points'],['saved','Mes spots'],['public','Repères publics'],['catch','Mes captures']].map(([id,label])=>btn(label,'cap-layer','data-id="'+id+'" aria-pressed="'+(capState.layers===id)+'"')).join('')+'</div>':'')+
 (atlas28.addOpen?'<div class="deck-map-sheet" role="group" aria-label="Ajouter une donnée">'+btn('Ajouter une capture','deck-map-catch')+btn('Enregistrer un spot','deck-map-spot')+'<p class="micro">'+(capState.pending?'Au point indiqué sur la carte.':p?'Au lieu sélectionné.':'Choisis d’abord un point sur la carte.')+'</p></div>':'');
}
function deckPoint(){
 if(capState.pending)return capLoc({...capState.pending,name:'Point sur la carte',type:'point',env:capState.point?.env,secret:true});
 return capState.point?capLoc({...capState.point,secret:true}):null;
}
function deckMapCatch(){
 const p=deckPoint();if(!p){toast('Choisis d’abord un point sur la carte, puis Ajouter.');return;}
 const recent=[...db.sessions].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,20);
 const same=recent.find(s=>s.status==='active'&&cap.coords(s.point?.lat,s.point?.lon)&&gpsDistance(p,s.point)<.1);
 const context=field('Sortie du carnet','sessionId',sel('sessionId',[['','Nouvelle sortie avec cette capture'],...recent.map(s=>[s.id,String(s.name||s.place)+' · '+s.date])],same?.id||''))+ '<p class="micro">Le repère reste sur cet appareil. Si tu choisis une sortie existante, son lieu d’origine n’est pas changé.</p>';
 modal('Ajouter une capture sur la carte',catchForm(same?.id||'',{context,point:p}));
}

function capMount(){
 const el=$('capMap'), L=window.L;if(!el||!L)return;
 const p=capState.point,s=capSnapshot(p), anchor=p?capKey(p):'no-point', generation=++capMapGeneration;
 const layerMode=ui.page!=='atlas'&&capState.layers==='catch'?'all':capState.layers;
 const saved=db.spots.filter(x=>cap.coords(x.lat,x.lon)), waters=capWaters(p,s);
 const initial=p?[p.lat,p.lon]:[28,0];
 const map=L.map(el,{scrollWheelZoom:false,worldCopyJump:true,minZoom:2,maxZoom:18}).setView(capAnchor===anchor&&capViewport?capViewport.center:initial,capAnchor===anchor&&capViewport?capViewport.zoom:p?12:2);
 capMap=map;capAnchor=anchor;
 map.on('moveend',()=>{if(generation===capMapGeneration)capViewport={center:map.getCenter(),zoom:map.getZoom()};});
 if(!capOff()&&(!p?.secret||capTilePermission===anchor)){
  let tileOK=false;
  const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',referrerPolicy:'strict-origin-when-cross-origin'}).addTo(map);
  layer.on('tileload',()=>{tileOK=true;el.classList.remove('cap-no-tiles');});
  layer.on('tileerror',()=>{if(!tileOK)el.classList.add('cap-no-tiles');});
 }else el.classList.add('cap-no-tiles');
 const pin=(x,style,fn)=>{
  const mark=L.marker([+x.lat,+x.lon],{keyboard:true,title:x.name,alt:x.name,icon:L.divIcon({className:'cap-pin cap-pin-'+style,html:style==='catch'?deckIcon('fish'):capIcon('pin'),iconSize:[30,33],iconAnchor:[15,30]})}).addTo(map);
  mark.on('click',fn);
 };
 if(p)pin(p,'point',()=>{if(ui.page==='atlas')page('dashboard');});
 if(['all','saved'].includes(layerMode))saved.forEach(x=>pin(x,'me',()=>capPick({...x,type:'saved'})));
 if(['all','public'].includes(layerMode))waters.forEach(x=>pin(x,'public',()=>capPick(x,{auto:true})));
 if(ui.page==='atlas'&&['all','catch'].includes(capState.layers))deckCatchPoints().forEach(x=>pin(x,'catch',()=>{ui.selectedSession=x.session;page('sessions');}));
 if(capState.pending)pin({...capState.pending,name:'Point choisi'},'point',()=>{});
 map.on('click',e=>{const ll=e.latlng.wrap();capState.pending={lat:+ll.lat.toFixed(5),lon:+ll.lng.toFixed(5)};capViewport={center:map.getCenter(),zoom:map.getZoom()};render();});
}
async function capQuery(raw){
 capState.query=raw;capState.geo=[];capState.searchState='';
 const q=cap.parse(raw,db.spots), ticket=++capSearchSeq;
 const patch=()=>{if(q.env&&capState.env!==q.env){capState.env=q.env;capState.profile='';}if(q.profile)capState.profile=q.profile;if(q.tech)capState.tech=q.tech;if(q.access)capState.access=q.access;if(q.date)capState.day=q.date;};
 if(q.known){patch();capPick({...q.known,type:'saved'},{keep:true});return;}
 if(q.xy){patch();capPick({...q.xy,name:'Point GPS',env:q.env,type:'point'},{keep:true});return;}
 if(!q.city){if(capState.point&&(q.env||q.tech||q.date||q.access||q.profile)){patch();capPick({...capState.point,env:capState.env},{keep:true,auto:true});return;}capState.searchState='Indique un lieu. Exemple : pêcher à Marbella samedi du bord.';capRepaint();return;}
 if(capOff()){capState.searchState='La recherche de ville est hors ligne. Tes spots, coordonnées et fiches restent utilisables.';capRepaint();return;}
 capState.searchState='Recherche de lieu…';capRepaint();
 const words=q.city.split(',').map(x=>x.trim()).filter(Boolean);
 try{
  const d=await fetchJSON('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(words[0])+'&count=12&language=fr&format=json',8200);
  if(ticket!==capSearchSeq)return;
  const country=cap.norm(words[1]||'');
  capState.geo=arr(d.results).filter(x=>cap.coords(x.latitude,x.longitude)&&(!country||[x.country,x.country_code,x.admin1].some(v=>cap.norm(v).includes(country)))).slice(0,6).map(x=>({name:[x.name,x.admin1,x.country].filter(Boolean).join(' · '),country:x.country,lat:x.latitude,lon:x.longitude,type:'place',env:q.env,geoprefs:q}));
  capState.searchState=capState.geo.length?'Sélectionne le lieu correspondant.':'Aucun lieu trouvé. Essaie une ville voisine, la carte ou les coordonnées.';
 }catch{if(ticket===capSearchSeq)capState.searchState='Service de recherche indisponible. La carte, tes spots et les coordonnées restent accessibles.';}
 if(ticket===capSearchSeq)capRepaint();
}
function capSession(p){
 const inv=capState.inventory||db.settings.mainInventory;
 modal('Enregistrer une sortie',sessionForm({name:'Pêche · '+p.name,place:p.name,technique:capState.tech||'leurres',invIds:[inv],point:p}));
}
function capCarnetFilter(list){
 const species=[...new Set(list.flatMap(s=>arr(s.catches).map(c=>c.species).filter(Boolean)))].sort(), people=[...new Set(list.flatMap(s=>String(s.with||'').split(/[,;]+/).map(x=>x.trim()).filter(Boolean)))].sort();
 const f=capState.filters;
 const slice=cap.filtered(list,f), captures=slice.reduce((n,x)=>n+arr(x.catches).length,0), mins=slice.reduce((n,x)=>n+(Number(x.duration)||0),0);
 return '<div class="cap-kpis"><div class="cap-kpi"><small>Sorties affichées</small><b>'+num(slice.length)+'</b></div><div class="cap-kpi"><small>Captures notées</small><b>'+num(captures)+'</b></div><div class="cap-kpi"><small>Temps noté</small><b>'+num(mins/60,1)+' h</b></div></div><form class="cap-card cap-filter" data-form="cap-filter">'+capLabel('f_query','Rechercher',input('query',f.query||'','search','maxlength="120"'))+capLabel('f_species','Espèce',sel('species',[['','Toutes'],...species],f.species||''))+capLabel('f_person','Avec qui',sel('person',[['','Tout le monde'],...people],f.person||''))+capLabel('f_spot','Spot',sel('spot',[['','Tous'],...db.spots.map(x=>[x.id,x.name])],f.spot||''))+capLabel('f_technique','Technique',sel('technique',[['','Toutes'],...Array.from(new Set(list.map(s=>s.technique).filter(Boolean))).map(x=>[x,({leurres:'Leurres',appats:'Appâts',mouche:'Mouche',bord:'Bord',bateau:'Bateau',autre:'Autre'})[x]||x])],f.technique||''))+capLabel('f_from','Depuis',input('from',f.from||'','date'))+capLabel('f_to','Jusqu’au',input('to',f.to||'','date'))+'<label class="checkline"><input type="checkbox" name="empty" '+(f.empty?'checked':'')+'> Sans prise</label><div class="cap-actions"><button class="btn btn-primary" type="submit">Filtrer</button>'+btn('Effacer les filtres','cap-clear-filter')+'</div></form>';
}

function bind(){document.addEventListener('input',ev=>{
 const t=ev.target;if(t.id==='pressureHour'){
  ui.pressureHour=Number(t.value);
  const old=t.closest('.panel'),days=dailyWeather(), day=days.find(x=>x.date===ui.selectedDate)||days[0];
  const wrapper=document.createElement('template');wrapper.innerHTML=pressureBoard(day);
  const fresh=wrapper.content.querySelector('.st-pressure');
  if(fresh){old.querySelector('.st-pressure>div:first-child').innerHTML=fresh.querySelector('div:first-child').innerHTML;old.querySelector('svg').replaceWith(fresh.querySelector('svg'));old.querySelector('label').textContent=fresh.querySelector('label').textContent;}
  return;
 }
 if(t.name==='capQuestion'){capState.query=t.value;return;}
 if(!t.closest('#planForm'))return;
 if(t.name==='city'||t.name==='country')unsetPlanLocation(t.form);
});document.addEventListener('click',ev=>{let el=ev.target.closest('[data-page],[data-action]');if(!el)return;if(el.matches('input[type=checkbox][data-action]'))return;if(el.dataset.page){ev.preventDefault();if($('modalHost').innerHTML)close({focus:false});if(el.dataset.page==='terrain'&&['now','prepare','scout'].includes(el.dataset.terrainMode)){fieldState.mode=el.dataset.terrainMode;saveFieldPrefs()}page(el.dataset.page);return}if(el.dataset.action){ev.preventDefault();Promise.resolve(handleAction(el)).catch(e=>toast('Action impossible : '+e.message))}});
document.addEventListener('toggle',ev=>{if(ev.target.matches?.('details.cap-prefs')&&ev.target.isConnected)capState.prefsOpen=ev.target.open;if(ev.target.matches?.('details.prep-options')&&ev.target.isConnected)ui.fieldOptionsOpen=ev.target.open;},true);
document.addEventListener('change',ev=>{let el=ev.target;
 const ck={capEnv:'env',capProfile:'profile',capAccess:'access',capTech:'tech',capInventory:'inventory',capObservation:'observation',capDay:'day'}[el.name];
 if(ck&&capState.point){
  const wasOpen=$('main').querySelector('.cap-prefs')?.open;
  capState[ck]=el.value;
  if(ck==='env'){capState.profile='';capState.point={...capState.point,env:el.value};capTilePermission='';}
  capRepaint();const d=$('main').querySelector('.cap-prefs');if(d&&wasOpen)d.open=true;
  if(ck==='env'&&el.value&&!capState.point.secret&&!capOff())void capFetch(capState.point);
  return;
 }
 if(el.matches('input[data-action="prep-check"]')){
  const c=fieldContext();if(!c.loc.confirmed)return;
  const key=c.id+':'+(fieldState.pace==='intensive'?'intensif':'vacances')+':'+(fieldState.access||c.plan?.access||'bord'), id=el.dataset.id;
  const prev=arr(fieldState.prepChecks[key]).filter(k=>k!==id);
  if(el.checked)prev.push(id);
  fieldState.prepChecks=Object.fromEntries([[key,prev],...Object.entries(fieldState.prepChecks).filter(([k])=>k!==key)].slice(0,35));saveFieldPrefs();return;
 }const fieldName={terrainContext:'context',terrainTechnique:'technique',terrainSpecies:'species',terrainAccess:'access',terrainObservation:'obs',terrainInventory:'inventory'}[el.name];if(fieldName){fieldState[fieldName]=el.value;if(fieldName==='context'){fieldState.species='';fieldState.obs='';fieldState.access='';}saveFieldPrefs();render();$('f_'+el.name)?.focus({preventScroll:true});return}if(el.matches('input[type=checkbox][data-action="pack-check"]'))handleAction(el);if(el.id==='speciesPicker'){ui.selectedSpecies=el.value;render()}if(['forecastTechnique','forecastSpecies','forecastAccess'].includes(el.name)){ui[el.name]=el.value;render();return}if(el.name==='env'&&el.closest('#planForm')){let sp=el.closest('form').querySelector('select[name=species]');if(sp)sp.innerHTML=options([['','Je souhaite être conseillé'],...cat.filter(x=>x.env===el.value).map(x=>[x.id,x.name])],'');}if(el.name==='mode'&&el.closest('#planForm')){ui.planMode=el.value;let msg=el.closest('form').querySelector('.between .secondary');if(msg)msg.textContent=el.value==='suggest'?'La meilleure fenêtre sera recherchée dans la période.':'Les horaires imposés seront respectés.'}});
document.addEventListener('submit',ev=>{const form=ev.target.closest('form[data-form]');if(!form)return;ev.preventDefault();let submit=form.querySelector('[type=submit]');if(submit)submit.disabled=true;Promise.resolve(handleForm(form)).catch(e=>{toast('Erreur : '+e.message);console.error(e)}).finally(()=>{if(submit)submit.disabled=false})});
document.addEventListener('keydown',e=>{
 const dialog=$('modalHost').querySelector('.modal');if(!dialog)return;
 if(e.key==='Escape'){e.preventDefault();close();return}
 if(e.key!=='Tab')return;
 const items=[...dialog.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary')].filter(n=>n.getClientRects().length);
 if(!items.length)return;
 if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus()}
 else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}
});window.addEventListener('popstate',()=>{if($('modalHost').firstChild)close({focus:false});page(route(),{history:false})});$('btnSync').addEventListener('click',()=>{if(['dashboard','atlas'].includes(ui.page)){if(capState.point)void handleAction({dataset:{action:'cap-load'}});else $('f_capQuestion')?.focus();}else getWeather(true);});window.addEventListener('online',()=>{statusText();capRepaint();if(db.location.confirmed)getWeather()});window.addEventListener('offline',()=>{statusText();capRepaint()});}
function init(){capRestore();bind();page(route(),{history:false,focus:false});if(db.location.confirmed)getWeather();if('serviceWorker'in navigator&&window.isSecureContext)navigator.serviceWorker.register('./service-worker.js').catch(err=>console.warn('PWA:',err));}
window.FishoraTest={getData:()=>copy(db),materialPlan,findBest,calculateStats,validateBackup,makeHour,version:'2.8',fetchPlanWater,getWaterCandidates:()=>copy(ui.waterCandidates),fishWindow,planProposals,assessTechnique,eventICS,proposedSpots,dailyWeather};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
