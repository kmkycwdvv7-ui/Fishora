'use strict';
// Pure helpers; stations are observations, never a forecast or local-water data.
(function(host){
 const clean=n=>typeof n==='number'&&Number.isFinite(n)?n:null;
 const bound=(n,min,max)=>n==null||n<min||n>max?null:n;
 const deg=Math.PI/180, rad=x=>x*deg, delta=(x,y)=>(x-y+540)%360-180;
 const radius=120, MAX_AGE=3*60*60*1000;
 function distance(a,b){
  const k=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(delta(b.lon,a.lon))/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.max(0,Math.min(k,1))));
 }
 const validId=id=>typeof id==='string' && /^(?:[A-Z][A-Z0-9]{3}|ES-[A-Z0-9]{4,6}|B-[A-Z0-9]{4,8}|PORT-MARBELLA)$/.test(id);
 function nearby(list,point,limit=8){
  if(!(Math.abs(point?.lat)<=90&&Math.abs(point?.lon)<=180)||!point?.confirmed)return [];
  return (Array.isArray(list)?list:[]).filter(r=>Array.isArray(r)&&validId(r[0])&&typeof r[1]==='string'&&typeof r[2]==='number'&&typeof r[3]==='number'&&Math.abs(r[2])<=90&&Math.abs(r[3])<=180)
    .map(([id,name,lat,lon,country,type])=>({id,name,lat,lon,country,type:type||'metar'}))
    .map(s=>({...s,km:distance(point,s)})).filter(s=>s.km<=radius).sort((a,b)=>a.km-b.km||a.id.localeCompare(b.id)).slice(0,limit);
 }
 function position(point,s){
  const bearing=Math.atan2(Math.sin(rad(delta(s.lon,point.lon)))*Math.cos(rad(s.lat)),
    Math.cos(rad(point.lat))*Math.sin(rad(s.lat))-Math.sin(rad(point.lat))*Math.cos(rad(s.lat))*Math.cos(rad(delta(s.lon,point.lon))));
  return {x:50+Math.sin(bearing)*43*s.km/radius,y:50-Math.cos(bearing)*43*s.km/radius};
 }
 function normalize(x,station){
  if(!x||x.icao!==station||x.decoded?.station!==station)return null;
  const d=x.decoded, date=String(d.issued||'');
  const at=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(date)?Date.parse(date):NaN;
  if(!Number.isFinite(at))return null;
  const temp=bound(clean(d.temperature?.temp),-90,60), dew=bound(clean(d.temperature?.dewpoint),-100,60);
  const wind=bound(clean(d.wind?.speedKt),0,180),gust=bound(clean(d.wind?.gustKt),0,220);
  const hpa=bound(clean(d.qnh?.hpa),850,1100), bearing=bound(clean(d.wind?.direction),0,360);
  if([temp,wind,gust,hpa].every(n=>n===null))return null;
  const f=t=>17.625*t/(243.04+t);
  return {id:station,at,temp,hpa,bearing,wind:wind===null?null:wind*1.852,gust:gust===null?null:gust*1.852,
    humidity:temp===null||dew===null||dew>temp?null:Math.round(100*Math.exp(f(dew)-f(temp))),
    storm:Array.isArray(d.weather)&&d.weather.some(group=>(/^TS$|^TS[A-Z]+$/.test(group?.descriptor||'')||/^[-+]?(?:VC)?TS(?:[A-Z]+)?$/.test(group?.raw||'')))};
 }
 function usable(r,now=Date.now()){return Number.isFinite(r?.at)&&r.at<=now+3*60000&&now-r.at<=MAX_AGE;}
 function caution(point,s,r,now=Date.now()){
  if(!point?.confirmed||!s||r?.id!==s.id||!usable(r,now)||distance(point,s)>30)return '';
  if(r.storm)return 'Orage signalé à la station proche';
  if(r.gust!==null&&r.gust>=55)return 'Fortes rafales mesurées à la station proche';
  if(r.wind!==null&&r.wind>=45)return 'Vent fort mesuré à la station proche';
  return '';
 }
 const api={nearby,position,normalize,usable,caution,radius,validId};
 if(typeof module==='object'&&module.exports)module.exports=api;else host.FishoraStation=api;
})(typeof globalThis==='object'?globalThis:this);
