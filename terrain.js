'use strict';
/* Local decision helper. No external requests and no simulated forecast. */
(function(host){
 const ageLimit=4*60*60*1000;
 const list=x=>Array.isArray(x)?x:[];
 const number=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
 const clean=(x,max=100)=>typeof x==='string'?x.trim().slice(0,max):'';
 function coords(x){if(!x||x.lat==null||x.lon==null||x.lat===''||x.lon==='')return null;const lat=Number(x.lat),lon=Number(x.lon);return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;}
 function cacheKey(x){const c=coords(x);return c?'fishora_forecast_'+c.lat.toFixed(2)+'_'+c.lon.toFixed(2)+'_'+(x.env==='sea'?'sea':'fresh'):null}
 function distance(a,b){a=coords(a);b=coords(b);if(!a||!b)return null;const r=x=>x*Math.PI/180;const h=Math.sin(r(b.lat-a.lat)/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(r(b.lon-a.lon)/2)**2;return 12742*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));}
 function localClock(now,zone){try{const p=Object.fromEntries(new Intl.DateTimeFormat('fr-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute}catch{return new Date(now).toISOString().slice(0,16)}}
 function status(snapshot,now=Date.now(),online=true){
  if(!snapshot||!snapshot.weather||!Number.isFinite(snapshot.time)||snapshot.time<=0||snapshot.time>now+5*60*1000)return {kind:'missing',age:null};
  const latest=list(snapshot.weather.hourly?.time).at(-1),clock=localClock(now,snapshot.weather.timezone||'UTC');
  if(typeof latest!=='string'||latest<clock.slice(0,13)+':00')return {kind:'expired',age:Math.max(0,now-snapshot.time)};
  const age=Math.max(0,now-snapshot.time);
  return {kind:age>=ageLimit?'old':online?'fresh':'cached',age,clock};
 }
 function relevantSnapshot(snapshot,location){
  const c=coords(location);if(!c||!snapshot)return null;
  if(snapshot.scope){
    const sc=coords(snapshot.scope);
    if(!sc||snapshot.scope.env!==location.env||distance(sc,c)>1)return null;
  }else if(!snapshot.legacyKey||snapshot.legacyKey!==cacheKey(location))return null;
  return snapshot;
 }
 function conditions(snapshot,location,now=Date.now(),online=true){
  const info=relevantSnapshot(snapshot,location), state=status(info,now,online);
  const out={...state,wind:null,rain:null,wave:null,temp:null,thunder:false,marineMissing:false,warning:false};
  if(!['fresh','cached'].includes(state.kind)){out.marineMissing=location?.env==='sea';return out;}
  const stamp=state.clock.slice(0,13)+':00', h=info.weather.hourly||{}, i=list(h.time).indexOf(stamp);
  const j=list(info.marine?.hourly?.time).indexOf(stamp), m=info.marine?.hourly||{};
  if(i>=0){out.wind=number(h.wind_speed_10m?.[i]);out.rain=number(h.precipitation_probability?.[i]);out.temp=number(h.temperature_2m?.[i]);out.thunder=[95,96,99].includes(number(h.weather_code?.[i]));}
  if(j>=0)out.wave=number(m.wave_height?.[j]);
  out.marineMissing=location.env==='sea'&&out.wave===null;
  out.warning=out.thunder||(out.wind!==null&&out.wind>=45)||(out.wave!==null&&out.wave>=2);
  return out;
 }
 const hints={
  clear:['Eau claire','Essaie une présentation discrète, un petit leurre naturel ou un appât fin. Évite de piétiner la bordure.'],
  stained:['Eau teintée','Commence aux limites de l’eau trouble. Essaie une présentation lente et visible ; ne t’engage pas dans une eau montante.'],
  weeds:['Herbiers ou obstacles','Pêche d’abord l’extérieur des obstacles. Si ton matériel le permet, essaie un montage peu accrocheur.'],
  current:['Courant marqué','Observe une zone abritée du courant depuis la berge. Privilégie un poste stable et évite de te mettre à l’eau.'],
  rising:['Eau montante','Ne te mets pas à l’eau. Éloigne-toi de la berge si le niveau continue de monter ou si l’accès se dégrade.'],
  exposed:['Berge glissante ou côte exposée','Cherche un poste abrité avec un retour sûr. Si les vagues atteignent ton poste ou coupent le retour, renonce.']
 };
 function fieldTip(obs){return hints[obs]||['Observer avant de lancer','Repère un accès sûr, un abri ou une rupture visible du fond. Commence simple et change un seul paramètre à la fois.'];}
 function tactics({catalog,env,technique,access,species,gear}){
  const inv=list(gear).filter(g=>Number(g.qty)>0).map(g=>g.type);
  const requested=list(catalog).find(s=>s.id===species);
  const useable=list(catalog).filter(s=>s.env===env && (access!=='bord'||!list(s.tech).includes('bateau')||list(s.tech).includes('bord')||['brochet','sandre'].includes(s.id)));
  const effective=['leurres','appats','mouche'].includes(technique)?technique:
   inv.includes('Leurre')?'leurres':inv.includes('Appât')?'appats':'';
  const fit=s=>!effective||list(s.tech).includes(effective);
  let alternatives=useable.filter(fit);
  const chosen=requested&&useable.includes(requested)&&fit(requested)?requested:alternatives[0]||null;
  const alt=alternatives.filter(s=>s.id!==chosen?.id).slice(0,2);
  return {effective,chosen,alt,mismatch:!!requested&&requested!==chosen,
   alternateTechnique:effective==='leurres'&&inv.includes('Appât')?'appats':effective==='appats'&&inv.includes('Leurre')?'leurres':'',
   missingTerminal:effective==='leurres'&&!inv.includes('Leurre')||effective==='appats'&&!inv.includes('Appât'),
   confirmFly:effective==='mouche'};
 }
 function newPack({id,location,water,observations,checked,localRule,storedAt=Date.now()}){
  const c=coords(location);if(!c||!location.confirmed)return null;
  const env=location.env==='sea'?'sea':'fresh';
  return {id:clean(id,180),location:{...c,env,name:clean(location.name),country:clean(location.country),secret:location.secret===true,confirmed:true},storedAt,
    water:list(water).slice(0,15).filter(x=>coords(x)).map(x=>({...coords(x),name:clean(x.name),kind:clean(x.kind),access:clean(x.access)})),
    observations:list(observations).slice(0,8).filter(o=>o&&clean(o.name)&&Number.isFinite(o.count)&&o.count>0).map(o=>({name:clean(o.name),count:Math.trunc(o.count)})),
    checked:checked===true,localRule:clean(localRule,250)};
 }
 const api={coords,cacheKey,distance,localClock,status,relevantSnapshot,conditions,fieldTip,tactics,newPack,hints};
 if(typeof module==='object'&&module.exports)module.exports=api;else host.FishoraTerrain=api;
})(typeof globalThis==='object'?globalThis:this);
