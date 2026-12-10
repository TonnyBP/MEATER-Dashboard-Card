import {test} from "node:test";
import assert from "node:assert/strict";
globalThis.HTMLElement=class {};
globalThis.customElements={get:()=>undefined,define:()=>{}};
globalThis.window={};
const {model,temp,remaining,status,discoverProbes,resolveConfig,registryFor,measurementAge}=await import("../meater-dashboard-card.js");
const s=(state,unit)=>({state,attributes:{unit_of_measurement:unit},last_updated:new Date().toISOString()});
test("temperature units",()=>{assert.equal(temp(s("32.3","°C")),"32,3 °C");assert.equal(temp(s("212","°F")),"100,0 °C");assert.equal(temp(s("unavailable","°C")),"—");assert.equal(temp(s("32","K")),"—");});
test("remaining timestamp",()=>{assert.equal(remaining(s("2026-12-09T18:00:00Z"),Date.parse("2026-12-09T17:06:00Z")).duration,"54 min");assert.equal(remaining(s("unknown")).duration,"—");});
test("fresh data and progress",()=>{const m=model({internal:"a",target:"b",ambient:"c"},{a:s("35","°C"),b:s("70","°C"),c:s("160","°C")});assert.equal(m.online,true);assert.equal(m.progress,50);assert.equal(m.ambient,"160,0 °C");});
test("unavailable probe hides other measurements",()=>{const m=model({internal:"a",target:"b"},{a:s("unavailable"),b:s("70","°C")});assert.equal(m.online,false);assert.equal(m.target,"—");assert.equal(m.progress,0);});
test("state translation",()=>{assert.equal(status(s("ready_for_resting")),"Klar til hvile");});

const keys={internal:"internal",ambient:"ambient",target:"cook_target_temp",cooking:"cook_name",cook_state:"cook_state",remaining:"cook_time_remaining"};
const entries=(device, prefix)=>Object.entries(keys).map(([field,translation_key])=>({entity_id:"sensor."+prefix+"_"+field,device_id:device,platform:"meater",translation_key}));
test("one probe maps every field regardless of renamed entity IDs",()=>{
  const registry=entries("a","renamed");
  const probes=discoverProbes(registry,{a:{name_by_user:"Grill"}});
  assert.equal(probes[0].name,"Grill");
  assert.deepEqual(resolveConfig({},probes),Object.fromEntries(Object.keys(keys).map(k=>[k,"sensor.renamed_"+k])));
});
test("multiple probes require explicit selection and never mix fields",()=>{
  const registry=[...entries("a","first"),...entries("b","second").filter(e=>e.translation_key!=="ambient")];
  const probes=discoverProbes(registry);
  assert.equal(resolveConfig({},probes),null);
  const selected=resolveConfig({probe:"b",ambient:"sensor.first_ambient"},probes);
  assert.equal(selected.internal,"sensor.second_internal");
  assert.equal(selected.ambient,undefined);
  assert.equal(resolveConfig({probe:"missing"},probes),null);
});
test("unrelated integrations and duplicate roles are ignored",()=>{
  const probes=discoverProbes([...entries("a","first"),
    {entity_id:"sensor.other",platform:"mqtt",device_id:"a",translation_key:"internal"},
    {entity_id:"sensor.duplicate",platform:"meater",device_id:"a",translation_key:"ambient"}]);
  assert.equal(probes[0].fields.internal,"sensor.first_internal");
  assert.equal(probes[0].fields.ambient,undefined);
});
test("compact registry works even when cook sensors have no current data",()=>{
  const compact=entries("a","first").map(e=>({ei:e.entity_id,pl:e.platform,di:e.device_id,tk:e.translation_key}));
  const config=resolveConfig({},discoverProbes(compact));
  assert.equal(config.remaining,"sensor.first_remaining");
  assert.equal(model(config,{"sensor.first_internal":s("52.7","°C")}).core,"52,7 °C");
});
test("old manual configuration stays unchanged",()=>{
  const config={internal:"sensor.old",ambient:"sensor.old_ambient"};
  assert.deepEqual(resolveConfig(config,discoverProbes(entries("a","first"))),config);
});
test("registry fallback uses documented websocket endpoint",async()=>{
  let renders=0,calls=0;
  const host={_render(){renders++;}};
  const hass={connection:{},callWS:async req=>{calls++;assert.equal(req.type,"config/entity_registry/list_for_display");return {entities:entries("a","first")};}};
  assert.deepEqual(registryFor(host,hass),{});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(discoverProbes(registryFor(host,hass)).length,1);
  assert.equal(calls,1);assert.equal(renders,1);
});

const now=Date.parse("2026-12-10T08:00:00Z");
test("repeated report does not make old temperature current",()=>{
  const state={...s("24.3","°C"),last_updated:"2026-12-10T07:00:00Z",last_reported:"2026-12-10T07:59:30Z"};
  const m=model({internal:"a"},{a:state},now);
  assert.equal(m.old,true);assert.equal(m.online,false);assert.match(m.age.text,/Seneste temperaturændring i HA/);assert.match(m.age.text,/1 t 0 min siden/);
});
test("old HA measurement is explicitly marked and no live countdown shown",()=>{
  const m=model({internal:"a",target:"b",remaining:"c"},{a:{...s("59","°C"),last_updated:"2026-12-10T07:50:00Z"},b:s("70","°C"),c:s("2026-12-10T08:10:00Z")},now);
  assert.equal(m.old,true);assert.match(m.age.text,/Seneste temperaturændring i HA/);assert.equal(m.core,"—");assert.equal(m.target,"—");assert.equal(m.online,false);assert.equal(m.duration,"—");assert.equal(m.progress,0);
});
test("missing and invalid timestamps are not invented",()=>{
  assert.equal(measurementAge({},now).known,false);
  assert.equal(measurementAge({last_updated:"bad"},now).old,false);
});
test("offline sensor timestamp does not imply available temperature",()=>{
  const m=model({internal:"a"},{a:{state:"unavailable",last_updated:"2026-12-10T07:59:00Z"}},now);
  assert.equal(m.online,false);assert.equal(m.old,false);assert.equal(m.core,"—");
});

test("recent ambient change keeps stable core visible",()=>{
  const m=model({internal:"a",ambient:"b"},{a:{...s("24","°C"),last_updated:"2026-12-10T07:40:00Z"},b:{...s("25","°C"),last_changed:"2026-12-10T07:59:30Z"}},now);
  assert.equal(m.online,true);assert.equal(m.core,"24,0 °C");
});
test("stale temperatures hide all cooking fields and recover on change",()=>{
  const config={internal:"a",ambient:"b",target:"c",cooking:"d",cook_state:"e",remaining:"f"};
  const states={a:{...s("23.5","°C"),last_changed:"2026-12-10T07:50:00Z"},b:{...s("23.5","°C"),last_changed:"2026-12-10T07:50:00Z"},c:s("70","°C"),d:s("Pork"),e:s("started"),f:s("2026-12-10T08:30:00Z")};
  const m=model(config,states,now);
  for(const key of ["core","ambient","target","duration","finish"])assert.equal(m[key],"—");
  assert.equal(m.cooking,"Ingen aktiv tilberedning");assert.equal(m.progress,0);
  states.a.last_changed="2026-12-10T07:59:30Z";
  assert.equal(model(config,states,now).online,true);
});
test("unknown temperature age cannot show old readings",()=>{
  const m=model({internal:"a"},{a:{state:"23.5",attributes:{unit_of_measurement:"°C"}}},now);
  assert.equal(m.online,false);assert.equal(m.core,"—");
});
