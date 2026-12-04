'use strict';
(function(root,factory){const v=factory();if(typeof module==='object')module.exports=v;else root.FishoraCap=v;})(globalThis,()=>{
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const finite=x=>x!==null&&x!==''&&x!==undefined&&Number.isFinite(+x);
 const coords=(a,b)=>finite(a)&&finite(b)&&Math.abs(+a)<=90&&Math.abs(+b)<=180?{lat:+a,lon:+b}:null;
 const parse=(s,places=[])=>{
  const raw=String(s||'').trim().slice(0,160), q=norm(raw);
  const known=places.filter(x=>x?.name&&norm(x.name).length>=3).sort((a,b)=>b.name.length-a.name.length).find(x=>new RegExp('(?:^|[^a-z0-9])'+norm(x.name).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|[^a-z0-9])').test(q));
  const xy=raw.match(/(?:^|\s|\()(-?\d{1,2}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)(?=\s|$|\))/);
  const zone=raw.match(/(?:^|\s)(?:à|au|aux|près de|autour de|vers|sur)\s+(.+?)(?=\s+(?:demain|aujourd’hui|aujourd'hui|ce |le |lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|en |avec |du bord|depuis|pour |aux leurres|pêcher|pecher)|[!?]|$)/i);
  const literal=raw.split(/\s+(?:demain|aujourd.hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|en mer|du bord|au leurre|aux leurres)\b/i)[0];
  const city=(zone?.[1]||(/^[\p{L}\s'’.,-]+$/u.test(literal)&&!/\b(je|peche|pecher|quoi|quel|avec|spot|demain|aujourd.hui|samedi|dimanche)\b/.test(norm(literal))?literal:'')).trim().replace(/[,.!?]+$/,'');
  const date=q.match(/\b(\d{4}-\d{2}-\d{2}|demain|aujourd.hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/)?.[1]||'';
  const env=/\b(mer|ocean|plage|littoral|surfcasting)\b/.test(q)?'sea':/\b(riviere|fleuve|canal|lac|etang|eau douce)\b/.test(q)?'fresh':'';
  const profile=/\b(plage|surfcasting|sable)\b/.test(q)?'sand':/\b(roche|rochers|digue)\b/.test(q)?'rock':/\b(riviere|fleuve|canal|courant)\b/.test(q)?'river':/\b(lac|etang|herbier)\b/.test(q)?'lake':'';
  return {city,xy:xy&&coords(xy[1],xy[2]),known,date,env,profile,access:/\b(bateau|kayak)\b/.test(q)?'bateau':/\b(bord|berge|plage)\b/.test(q)?'bord':'',tech:/\b(leurres?|spinning)\b/.test(q)?'leurres':/\b(appats?|feeder|surfcasting)\b/.test(q)?'appats':/\bmouche\b/.test(q)?'mouche':''};
 };
 function dateOf(word,today){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(today||''))return '';
  const d=new Date(today+'T12:00Z');
  if(!Number.isFinite(+d))return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(word)){const x=new Date(word+'T12:00Z');return Number.isFinite(+x)&&x.toISOString().slice(0,10)===word?word:'';}
  const i=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'].indexOf(word);
  return new Date(+d+86400000*(word==='demain'?1:i<0?0:(i-d.getUTCDay()+7)%7)).toISOString().slice(0,10);
 }
 function readings(weather,marine,date,clock,env,access){
  const h=weather?.hourly||{},m=marine?.hourly||{},idx=new Map((m.time||[]).map((t,i)=>[t,i])),d=weather?.daily||{};
  const di=(d.time||[]).indexOf(date), rise=d.sunrise?.[di],set=d.sunset?.[di], at=(xs,i)=>finite(xs?.[i])?+xs[i]:null;
  const rows=(h.time||[]).map((t,i)=>({t,wind:at(h.wind_speed_10m,i),gust:at(h.wind_gusts_10m,i),rain:at(h.precipitation_probability,i),pressure:at(h.pressure_msl,i),wave:at(m.wave_height,idx.get(t)),wmo:at(h.weather_code,i)})).filter(x=>x.t.startsWith(date+'T'));
  const good=rows.filter(x=>x.t>=clock&&rise&&set&&x.t>=rise&&x.t<set&&x.wind!==null&&x.rain!==null&&x.wmo!==null&&!([95,96,99].includes(x.wmo))&&x.wind<(access==='bateau'?20:35)&&(x.gust===null?access!=='bateau':x.gust<(access==='bateau'?30:50))&&x.rain<70&&(env!=='sea'||x.wave!==null&&x.wave<(access==='bateau'?.8:1.5))).sort((a,b)=>(a.wind+a.rain*.2+(a.wave||0)*6)-(b.wind+b.rain*.2+(b.wave||0)*6));
  return {rows,best:good[0]||null,rise,set};
 }
 const plans={
  sand:{appats:['Explore la première cassure depuis le sable','Montage coulissant au fond','Appât local autorisé, plomb compatible avec la canne. Commence près avant de chercher plus loin.'],leurres:['Balaie la première cassure, en éventail','Petit poisson-nageur ou leurre souple','Commence de part et d’autre de la rupture de vagues, sans entrer dans l’eau.']},
  rock:{leurres:['Longer la bordure rocheuse depuis un accès sûr','Leurre souple sur montage anti-accroc','Commence au-dessus des roches ; ralentis si tu as des suivis. N’avance pas sur une digue exposée.'],appats:['Cherche la limite roche / sable','Montage coulissant à l’appât','Vérifie depuis le bord que la récupération est possible avant de lancer.']},
  river:{leurres:['Vise la limite entre courant rapide et eau calme','Leurre souple ou petite cuiller adaptée','Lance en travers, prospecte d’abord la veine la plus proche depuis la berge.'],appats:['Cherche le côté calme d’un obstacle','Montage à l’appât adapté au courant','Commence en bordure, ajuste progressivement la plombée à la dérive.'],mouche:['Prospecte la couture du courant depuis la berge','Dérive naturelle à la mouche','Commence court, sans traverser : observe la dérive et décale tes lancers.']},
  lake:{leurres:['Commence sur les bordures et les trouées d’herbiers','Leurre souple léger, anti-accroc si nécessaire','Explore plusieurs hauteurs avant de changer de leurre.'],appats:['Commence sur une bordure accessible','Montage au flotteur ou au fond','Teste une profondeur puis la suivante et note où tu as eu des touches.'],mouche:['Observe les gobages avant de lancer','Mouche adaptée à l’activité de surface','Commence à courte distance, sans supposer la profondeur.']}
 };
 function plan({env,profile,tech,gear=[],selection=[],access='bord',observation=''}){
  const local=gear.filter(x=>selection.includes(x.inventoryId)&&+x.qty>0), away=gear.filter(x=>!selection.includes(x.inventoryId)&&+x.qty>0);
  const styles=plans[profile]||null, options=styles?Object.keys(styles):env==='sea'?['leurres','appats']:['leurres','appats','mouche'];
  const has=t=>local.some(x=>x.type===t);
  const chosen=options.includes(tech)?tech:tech?'':options.find(k=>k==='leurres'?has('Leurre'):k==='appats'?has('Appât'):false)||options[0];
  const base=styles?.[chosen]||['Repère un poste avant de monter ta ligne','Repérage depuis un accès sûr','Précise le type de berge ou de côte pour obtenir un montage et une zone à prospecter.'];
  const types=chosen?['Canne','Moulinet','Fil / bas de ligne',chosen==='appats'?'Appât':'Leurre',...(chosen==='appats'?['Hameçon','Plomb']:[])]:[];
  const items=types.map(type=>{const x=local.find(q=>q.type===type), y=away.find(q=>q.type===type);return {type,state:x?'local':y?'away':'missing',id:x?.inventoryId||y?.inventoryId,name:x?.name||y?.name};});
  const alternative=styles&&Object.keys(styles).find(x=>x!==chosen);
  const adjust={murky:'Eau teintée : ralentis et privilégie un contraste visible. Teste près de toi avant de couvrir plus large.',clear:'Eau claire : évite le piétinement en bordure et commence avec une présentation discrète.',current:'Courant marqué : prospecte les zones abritées et reste sur un accès stable.'}[observation]||'';
  return {chosen,title:base[0],rig:base[1],how:base[2],items,alternate:alternative?styles[alternative][1]:'',adjust, mismatch:!!tech&&!options.includes(tech), caution:access==='bateau'?'Ce plan décrit un poste à prospecter, pas un itinéraire nautique. Vérifie les conditions officielles et ton équipement.':''};
 }
 function filtered(records,filters={}){
  const {query='',species='',person='',technique='',from='',to='',empty=false,spot=''}=filters;
  return records.filter(s=>(!query||norm([s.name,s.place,s.notes,s.with,...(s.catches||[]).map(c=>c.species)].filter(Boolean).join(' ')).includes(norm(query)))&&(!species||(s.catches||[]).some(c=>c.species===species))&&(!person||norm(s.with).split(/[,;]+/).map(x=>x.trim()).includes(norm(person)))&&(!technique||s.technique===technique)&&(!from||s.date>=from)&&(!to||s.date<=to)&&(!empty||!s.catches?.length)&&(!spot||s.spotId===spot)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 }
 return {parse,dateOf,coords,readings,plan,filtered,norm};
});
