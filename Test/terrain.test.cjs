const test=require('node:test');
const assert=require('node:assert/strict');
const t=require('../terrain.js');
const here={name:'Spot',lat:48.2,lon:2.1,env:'fresh',confirmed:true};
const now=Date.parse('2026-07-04T07:20:00Z');
const snapshot={scope:here,time:now-600000,weather:{timezone:'Europe/Paris',hourly:{time:['2026-07-04T09:00','2026-07-04T10:00'],wind_speed_10m:[12,10],precipitation_probability:[20,15],temperature_2m:[19,21],weather_code:[2,1]}}};
test('offline conditions are dated, scoped and omitted after age or forecast horizon',()=>{
 const cached=t.conditions(snapshot,here,now,false);
 assert.equal(cached.kind,'cached');assert.equal(cached.wind,12);
 const old=t.conditions({...snapshot,time:now-5*3600000},here,now,false);
 assert.equal(old.kind,'old');assert.equal(old.wind,null);
 assert.equal(t.conditions(snapshot,{...here,lat:50},now).kind,'missing');
 assert.equal(t.conditions(snapshot,here,now+86400000).kind,'expired');
 assert.equal(t.conditions(null,here,now).kind,'missing');
});
test('freshwater weather cannot be presented as marine, and no marine reads are invented',()=>{
 const sea={...here,env:'sea'};
 assert.equal(t.conditions(snapshot,sea,now).kind,'missing');
 assert.equal(t.conditions({...snapshot,scope:sea},sea,now).marineMissing,true);
 const high=t.conditions({...snapshot,scope:sea,marine:{hourly:{time:['2026-07-04T09:00'],wave_height:[2.2]}}},sea,now);
 assert.equal(high.warning,true);assert.equal(high.wave,2.2);
 const lightning=t.conditions({...snapshot,weather:{...snapshot.weather,hourly:{...snapshot.weather.hourly,weather_code:[95,2]}}},here,now);
 assert.equal(lightning.thunder,true);assert.equal(lightning.warning,true);
});
test('terrain is conservative for exposed water and unlisted inventory',()=>{
 const catalog=[{id:'p',env:'fresh',tech:['leurres']},{id:'r',env:'sea',tech:['appats','bord']}];
 const got=t.tactics({catalog,env:'fresh',technique:'leurres',access:'bord',species:'r',gear:[{type:'Appât',qty:1}]});
 assert.equal(got.chosen.id,'p');assert.equal(got.mismatch,true);assert.equal(got.missingTerminal,true);assert.equal(got.alternateTechnique,'appats');
 assert.match(t.fieldTip('rising')[1],/Ne te mets pas à l’eau/);
});
test('offline pack keeps coordinates, access and privacy, strips unrelated records',()=>{
 const pack=t.newPack({id:'s',location:{...here,country:'France',secret:true,notes:'private arbitrary'},water:[{...here,kind:'Canal',access:'unknown',extra:'do not persist'}],checked:true,localRule:'  Autorisation à vérifier  '});
 assert.equal(pack.location.secret,true);assert.equal(pack.location.country,'France');
 assert.equal(pack.location.notes,undefined);assert.equal(pack.water[0].extra,undefined);
 assert.ok(pack.checked);assert.equal(pack.localRule,'Autorisation à vérifier');
 assert.equal(t.newPack({id:'s',location:{...here,confirmed:false}}),null);
 assert.equal(t.newPack({id:'s',location:{...here,lat:null}}),null);
});
