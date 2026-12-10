import {test} from "node:test";
import assert from "node:assert/strict";
globalThis.HTMLElement=class {};
globalThis.customElements={get:()=>undefined,define:()=>{}};
globalThis.window={};
const {model,temp,remaining,status,discoverProbes,resolveConfig,registryFor,measurementAge,apiSummary}=await import("../meater-dashboard-card.js");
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
test("reported timestamp preferred without affecting availability",()=>{
  const m=model({internal:"a"},{a:{...s("24.3","°C"),last_updated:"2026-12-10T07:00:00Z",last_reported:"2026-12-10T07:59:30Z"}},now);
  assert.equal(m.online,true);assert.match(m.age.text,/Senest rapporteret til HA/);assert.match(m.age.text,/30 sek siden/);
});
test("unchanged temperature does not imply offline",()=>{
  const m=model({internal:"a",target:"b"},{a:{...s("59","°C"),last_updated:"2026-12-10T07:00:00Z"},b:s("70","°C")},now);
  assert.equal(m.online,true);assert.equal(m.core,"59,0 °C");assert.equal(m.target,"70,0 °C");assert.match(m.age.text,/Senest ændret i HA/);
});
test("unknown timestamp does not alter original availability",()=>{
  const m=model({internal:"a"},{a:{state:"23.5",attributes:{unit_of_measurement:"°C"}}},now);
  assert.equal(m.age.known,false);assert.equal(m.online,true);
});
test("offline sensor hides every value and reconnect restores them",()=>{
  const config={internal:"a",ambient:"b",target:"c",cooking:"d",cook_state:"e",remaining:"f"};
  const states={a:{state:"unavailable",last_updated:"2026-12-10T07:59:00Z"},b:s("23.5","°C"),c:s("70","°C"),d:s("Pork"),e:s("started"),f:s("2026-12-10T08:30:00Z")};
  const m=model(config,states,now);
  for(const key of ["core","ambient","target","duration","finish"])assert.equal(m[key],"—");
  assert.equal(m.cooking,"Ingen aktiv tilberedning");assert.equal(m.progress,0);assert.equal(m.online,false);
  states.a={...s("24","°C"),last_updated:"2026-12-10T07:59:30Z"};
  assert.equal(model(config,states,now).online,true);
});
const enhancedEntries=(device,prefix)=>[...entries(device,prefix).filter(e=>e.translation_key!=="cook_time_remaining"),...["cook_finish","connection_state","cloud_updated_at"].map(translation_key=>({entity_id:"sensor."+prefix+"_"+translation_key,device_id:device,translation_key}))].map(e=>({...e,platform:"meater_enhanced"}));
test("Enhanced automatic detection prefers enhanced over old integration and uses finish timestamp",()=>{
  const probes=discoverProbes([...entries("old","old"),...enhancedEntries("new","new")]);
  const c=resolveConfig({},probes);
  assert.equal(c.internal,"sensor.new_internal");assert.equal(c.remaining,"sensor.new_cook_finish");assert.equal(c.connection,"sensor.new_connection_state");
  assert.equal(resolveConfig({probe:"old"},probes).internal,"sensor.old_internal");
});
test("Enhanced online data uses actual Cloud timestamp and estimated finish",()=>{
  const c={enhanced:true,internal:"a",target:"b",connection:"c",cloud_updated:"d",remaining:"e"};
  const states={a:s("24.3","°C"),b:s("30","°C"),c:{state:"online",attributes:{http_status:200,request_count:3}},d:s("2026-12-10T07:59:30Z"),e:s("2026-12-10T08:30:00Z")};
  const m=model(c,states,now);
  assert.equal(m.online,true);assert.equal(m.badge,"ONLINE");assert.equal(m.duration,"30 min");assert.match(m.age.text,/30 sek siden/);assert.equal(m.api.http_status,200);
  states.c.state="stale";assert.equal(model(c,states,now).core,"—");assert.equal(model(c,states,now).badge,"FORÆLDEDE DATA");
  states.c.state="offline";assert.equal(model(c,states,now).badge,"OFFLINE");
  states.c.state="online";assert.equal(model(c,states,now+180000).target,"—");
  states.d.state="unknown";assert.equal(model(c,states,now).online,false);
});
test("Enhanced missing status never shows temperatures as live",()=>{
  assert.equal(model({enhanced:true,internal:"a"},{a:s("23","°C")},now).online,false);
});

test("API summary retains time and HTTP status but hides diagnostic request count",()=>{
  const text=apiSummary({last_api_response:"2026-12-10T09:44:57Z",http_status:200,request_count:32});
  assert.match(text,/Seneste API-svar: .* · HTTP 200$/);
  assert.equal(text.includes("#32"),false);
  assert.equal(apiSummary({http_status:500}),"Seneste API-svar: — · HTTP 500");
});

test("Cloud probe age uses minutes and seconds, independently of connection status",()=>{
  const config={enhanced:true,internal:"a",connection:"c",cloud_updated:"d"};
  const states={a:s("24.3","°C"),c:{state:"stale"},d:s("2026-12-10T08:00:00Z")};
  for(const [age,expected] of [[13,"13 sek"],[60,"1 min 0 sek"],[159,"2 min 39 sek"],[1738,"28 min 58 sek"],[3601,"60 min 1 sek"]]){
    const m=model(config,states,now+age*1000);
    assert.ok(m.age.text.endsWith("("+expected+" siden)"));
    assert.equal(m.online,false);
    assert.equal(m.core,"—");
  }
  states.d.state="unknown";
  assert.equal(model(config,states,now).age.text,"Probe opdateret i Cloud: —");
});
