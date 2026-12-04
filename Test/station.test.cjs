'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const station=require('../station-weather');
const places=require('../station-index.json');
const now=Date.parse('2026-12-04T17:00:00Z'), zone={confirmed:true,lat:36.48839,lon:-4.99123};
function payload(id,t='2026-12-04T16:30:00Z',gust=35){
 return {icao:id,decoded:{station:id,issued:t,temperature:{temp:17,dewpoint:8},qnh:{hpa:1030},wind:{speedKt:4,gustKt:gust,direction:110},weather:[]}};
}
test('world directory returns nearby stations without a network or default location',()=>{
 assert.ok(places.length>7000);
 assert.deepEqual(station.nearby(places,{...zone,confirmed:false}),[]);
 const v=station.nearby(places,zone);
 assert.ok(v.some(x=>x.id==='LEMG'&&x.km>40&&x.km<60));
 assert.ok(v.every((x,i)=>x.km<=station.radius&&(!i||v[i-1].km<=x.km)));
 const d=station.nearby([['LEMG','station',0,179.9,'']],{confirmed:true,lat:0,lon:-179.9});
 assert.equal(d.length,1);assert.ok(station.position({lat:0,lon:-179.9},d[0]).x<50);
});
test('only observed data for the exact station; nulls stay null',()=>{
 assert.equal(station.normalize(payload('LEMG'),'LEAL'),null);
 const obj=payload('LEMG');obj.decoded.wind.gustKt=null;
 const r=station.normalize(obj,'LEMG');
 assert.equal(r.temp,17);assert.equal(r.wind,7.408);assert.equal(r.gust,null);assert.equal(r.hpa,1030);
 assert.equal(station.normalize(payload('LEMG','not a date'),'LEMG'),null);
});
test('recent nearby unfavorable observations can warn; distant, future or old ones cannot',()=>{
 const s={id:'LEMG',lat:36.55,lon:-5};
 assert.match(station.caution(zone,s,station.normalize(payload(s.id),s.id),now),/rafales/);
 assert.equal(station.caution(zone,{...s,lat:38},station.normalize(payload(s.id),s.id),now),'');
 assert.equal(station.caution(zone,s,station.normalize(payload(s.id,'2026-12-04T10:00:00Z'),s.id),now),'');
 assert.equal(station.caution(zone,s,station.normalize(payload(s.id,'2026-12-04T19:00:00Z'),s.id),now),'');
 const thunder=payload(s.id,undefined,4);thunder.decoded.weather=[{descriptor:'TS',raw:'VCTS'}];
 assert.match(station.caution(zone,s,station.normalize(thunder,s.id),now),/Orage/);
});

test('Marbella has more than airport coverage; marine metadata goes beyond Spain',()=>{
 const local=require('../local-stations.json'), airports=require('../station-index.json');
 const ref={lat:36.51543,lon:-4.88583,confirmed:true};
 const rows=station.nearby([...airports,...local],ref,18);
 for(const id of ['PORT-MARBELLA','ES-6076X','ES-6083X'])assert.ok(rows.some(x=>x.id===id),id);
 assert.ok(rows.every((r,i)=>i===0||rows[i-1].km<=r.km));
 const pacific=station.nearby(local,{lat:21.30,lon:-157.86,confirmed:true},18);
 assert.ok(pacific.some(r=>r.type==='ndbc'));
 assert.ok(!station.validId('B-../test'));
});
