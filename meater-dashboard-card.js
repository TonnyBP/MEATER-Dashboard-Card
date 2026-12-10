const VERSION = "0.1.8";
const FIELDS = [
  ["internal", "Kernetemperatur"], ["ambient", "Omgivelsestemperatur"],
  ["target", "Måltemperatur"], ["cooking", "Tilberedning"],
  ["cook_state", "Tilberedningsstatus"], ["remaining", "Forventet sluttid"]
];
// Use integration-owned translation keys, never entity names or temperature guesses.
const SENSOR_KEYS = {internal:"internal",ambient:"ambient",target:"cook_target_temp",
  cooking:"cook_name",cook_state:"cook_state",remaining:"cook_time_remaining"};
const ENHANCED_KEYS = {...SENSOR_KEYS,remaining:"cook_finish",connection:"connection_state",cloud_updated:"cloud_updated_at"};
const supported = p => p === "meater" || p === "meater_enhanced";
function discoverProbes(registry, devices={}) {
  const groups = new Map();
  for (const entry of Object.values(registry || {})) {
    const id = entry.entity_id ?? entry.ei;
    const platform = entry.platform ?? entry.pl;
    const device = entry.device_id ?? entry.di;
    const key = entry.translation_key ?? entry.tk;
    if (!supported(platform) || !device || !id?.startsWith("sensor.") || entry.disabled_by) continue;
    const keys = platform === "meater_enhanced" ? ENHANCED_KEYS : SENSOR_KEYS;
    const field = Object.keys(keys).find(k => keys[k] === key);
    if (!field) continue;
    if (!groups.has(device)) groups.set(device, {id:device,platform,fields:{},ambiguous:new Set()});
    const group = groups.get(device);
    if (group.fields[field] && group.fields[field] !== id) group.ambiguous.add(field);
    group.fields[field] = id;
  }
  return [...groups.values()].map(({id,platform,fields,ambiguous}) => {
    for (const field of ambiguous) delete fields[field];
    const d = devices[id];
    return {id,platform,fields,name:d?.name_by_user || d?.name || fields.internal || "MEATER "+id.slice(0,8)};
  }).filter(p=>p.fields.internal).sort((a,b)=>a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
function resolveConfig(config, probes) {
  // Existing manually configured cards are kept intact.
  if (config.manual || (!config.probe && config.internal)) return config;
  const enhanced = probes.filter(p=>p.platform==="meater_enhanced");
  const candidates = enhanced.length ? enhanced : probes;
  const probe = config.probe ? probes.find(p=>p.id===config.probe) : candidates.length===1 ? candidates[0] : undefined;
  return probe ? {...probe.fields,...(probe.platform==="meater_enhanced"?{enhanced:true}:{})} : null;
}
function registryFor(host,hass) {
  const live = hass.entities;
  // The frontend normally exposes expanded registry entries. The documented
  // compact websocket endpoint is a fallback for other frontend versions.
  const entries = Object.values(live || {});
  const relevant = entries.filter(e=>supported(e.platform??e.pl));
  if (relevant.length && relevant.every(e=>e.translation_key??e.tk)) return live;
  if (host._registryConnection !== hass.connection) {
    host._registryConnection = hass.connection;
    host._registry = undefined;
    host._registryRequested = false;
  }
  if (!host._registryRequested && typeof hass.callWS === "function") {
    host._registryRequested = true;
    const connection = hass.connection;
    Promise.resolve().then(()=>hass.callWS({type:"config/entity_registry/list_for_display"})).then(result=>{
      if (host._registryConnection !== connection) return;
      host._registry = result.entities || [];
      host._render();
    }).catch(()=>{});
  }
  return host._registry ? [...Object.values(host._registry),...Object.values(live||{}).filter(e=>e.translation_key??e.tk)] : live || {};
}
const unavailable = s => !s || ["unknown", "unavailable", ""].includes(s.state);
function celsius(s) {
  if (unavailable(s) || typeof s.state !== "string" || !s.state.trim()) return null;
  let n = Number(s.state);
  if (!Number.isFinite(n)) return null;
  const unit = s.attributes?.unit_of_measurement;
  if (unit === "°F") n = (n - 32) * 5 / 9;
  return unit === "°C" || unit === "°F" ? n : null;
}
function temp(s) {
  const n = celsius(s);
  return n === null ? "—" : new Intl.NumberFormat("da-DK", {minimumFractionDigits:1, maximumFractionDigits:1}).format(n) + " °C";
}
function remaining(s, now = Date.now()) {
  if (unavailable(s)) return {duration:"—", finish:"—"};
  const time = Date.parse(s.state);
  if (!Number.isFinite(time)) return {duration:"—", finish:"—"};
  const minutes = Math.max(0, Math.ceil((time-now)/60000));
  return {duration:minutes >= 60 ? Math.floor(minutes/60)+" t "+minutes%60+" min" : minutes+" min",
    finish:new Intl.DateTimeFormat("da-DK",{hour:"2-digit",minute:"2-digit"}).format(time)};
}
function status(s) {
  if (unavailable(s)) return "Ingen aktiv tilberedning";
  const key = String(s.state).toLowerCase().replace(/_/g," ");
  return ({"not started":"Ikke startet","configured":"Klar til start","started":"Tilberedning i gang","ready for resting":"Klar til hvile","resting":"Hviler","finished":"Færdig","slightly underdone":"Lidt undertilberedt","slightly overdone":"Lidt overtilberedt","overcook!":"Overtilberedt"})[key] || s.state;
}
// HA timestamps are informational only; availability comes from HA.
function measurementAge(state, now=Date.now()) {
  const reported=Date.parse(state?.last_reported);
  const updated=Date.parse(state?.last_updated);
  const changed=Date.parse(state?.last_changed);
  const time=Number.isFinite(reported)?reported:Number.isFinite(updated)?updated:changed;
  if(!Number.isFinite(time) || time>now+60000) return {text:"Seneste HA-opdatering: ukendt",known:false};
  const seconds=Math.max(0,Math.floor((now-time)/1000));
  const age=seconds<60?seconds+" sek":seconds<3600?Math.floor(seconds/60)+" min "+seconds%60+" sek":
    Math.floor(seconds/3600)+" t "+Math.floor(seconds%3600/60)+" min";
  const label=Number.isFinite(reported)?"Senest rapporteret til HA":"Senest ændret i HA";
  const stamp=new Intl.DateTimeFormat("da-DK",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(time);
  return {text:label+": "+stamp+" ("+age+" siden)",known:true};
}
function formatProbeAge(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return seconds < 60 ? seconds+" sek" : Math.floor(seconds/60)+" min "+seconds%60+" sek";
}
function apiSummary(api) {
  const apiTime = Date.parse(api?.last_api_response);
  return "Seneste API-svar: "+(Number.isFinite(apiTime)?new Intl.DateTimeFormat("da-DK",{hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(apiTime):"—")+" · HTTP "+(api?.http_status??"—");
}
function model(config, states, now=Date.now()) {
  const get = k => states[config[k]];
  const core = get("internal"), target = get("target"), ambient = get("ambient");
  const enhanced = Boolean(config.enhanced || config.connection);
  const connectivity = get("connection");
  const connection = enhanced && !unavailable(connectivity) ? connectivity.state : "unknown";
  const updated = get("cloud_updated");
  const sourceTime = Date.parse(updated?.state);
  const sourceFresh = Number.isFinite(sourceTime) && Math.abs(now-sourceTime)<=120000;
  const valid = celsius(core) !== null && (!enhanced || (connection==="online" && sourceFresh));
  const n = celsius(core), t = celsius(target);
  const age = enhanced ? {text:Number.isFinite(sourceTime) ?
    "Probe opdateret i Cloud: "+new Intl.DateTimeFormat("da-DK",{hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(sourceTime)+" ("+formatProbeAge(now-sourceTime)+" siden)" :
    "Probe opdateret i Cloud: —",known:Number.isFinite(sourceTime)} : measurementAge(core,now);
  const online = valid;
  const duration = online ? remaining(get("remaining"), now) : {duration:"—",finish:"—"};
  return {
    online, age, enhanced, badge: enhanced ? (online?"ONLINE":connection==="offline"?"OFFLINE":connection==="stale"||(connection==="online"&&!sourceFresh)?"FORÆLDEDE DATA":"INGEN DATA") : (online?"DATA TILGÆNGELIGE":"INGEN DATA"),
    api: enhanced ? connectivity?.attributes : null, core:online?temp(core):"—", target:online?temp(target):"—", ambient:online?temp(ambient):"—",
    cooking:online&&!unavailable(get("cooking"))?get("cooking").state:"Ingen aktiv tilberedning",
    status:online?status(get("cook_state")):enhanced?(connection==="offline"?"Proben returneres ikke af Cloud":connection==="stale"||(connection==="online"&&!sourceFresh)?"Forældede probedata":"Ingen aktuelle probedata"):"Ingen probedata fra Home Assistant",
    progress:online&&t!==null&&t>0?Math.max(0,Math.min(100,n/t*100)):0,
    ...duration
  };
}
class MeaterDashboardCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:"open"});
    this.shadowRoot.innerHTML = `
      <style>
      :host{display:block;color:var(--primary-text-color);font-family:var(--paper-font-body1_-_font-family,inherit)}
      ha-card{padding:18px;box-sizing:border-box;overflow:hidden}
      header{display:flex;align-items:center;gap:10px;justify-content:space-between;margin-bottom:12px}
      h2{font-size:21px;margin:0;font-weight:650} .badge{font-size:11px;font-weight:bold;border-radius:20px;padding:5px 9px;background:var(--secondary-background-color);color:var(--secondary-text-color)}
      .badge.online{color:#137a59;background:#c9f3e5}.badge.offline{color:#985018;background:#ffe8ce}
      .muted,.label{color:var(--secondary-text-color);font-size:12px}.label{letter-spacing:.03em;text-transform:uppercase}
      .cook{margin:12px 0;font-weight:600;font-size:17px}
      .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}
      .metric{min-width:0;background:var(--secondary-background-color);border-radius:10px;padding:12px;box-sizing:border-box}
      .value{font-size:clamp(20px,5vw,29px);font-weight:600;overflow-wrap:anywhere;line-height:1.3}
      .core{color:var(--success-color,#219b75)}.ambient{color:var(--warning-color,#d78831)}
      .track{height:7px;background:var(--divider-color,#aaa);border-radius:12px;overflow:hidden}
      .fill{height:100%;width:0;background:var(--success-color,#219b75);transition:width .25s ease}
      .details{margin-top:12px;line-height:1.5}.version{text-align:right;font-size:10px;color:var(--secondary-text-color);margin-top:8px}.help{font-size:11px;color:var(--secondary-text-color);margin-top:12px;line-height:1.5}
      @media(max-width:300px){.pair{grid-template-columns:1fr}}
      @media(prefers-reduced-motion:reduce){.fill{transition:none}}
      </style>
      <ha-card>
        <header><h2 id="title">MEATER LIVE</h2><span id="badge" class="badge">Afventer</span></header>
        <div id="cook" class="cook">Afventer data</div>
        <div class="pair">
          <div class="metric"><div class="label">Kernetemperatur</div><div class="value core" id="core">—</div></div>
          <div class="metric"><div class="label">Måltemperatur</div><div class="value" id="target">—</div></div>
        </div>
        <div class="track" role="progressbar" aria-label="Temperatur i forhold til mål" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="progress"><div class="fill" id="fill"></div></div>
        <div class="pair">
          <div><div class="label">Omgivelser ved proben</div><div class="value ambient" id="ambient">—</div></div>
          <div><div class="label">Tid tilbage</div><div class="value" id="duration">—</div></div>
        </div>
        <div class="details"><div id="state"></div><div class="muted" id="finish"></div><div class="muted" id="updated"></div><div class="muted" id="api"></div></div>
        <div class="help" id="availability-note">Home Assistant kan være forsinket med at registrere en offline probe. DATA TILGÆNGELIGE betyder, at Home Assistant har data, ikke nødvendigvis at proben stadig er online. Sidst kendte temperaturer kan vises, indtil afbrydelsen registreres.</div>
        <div class="help" id="help">Bluetooth-modeller: Hold MEATER-appen aktiv i Bluetooth-rækkevidde og logget ind på Cloud. Wi-Fi-modeller skal selv være forbundet til Cloud. Visningen supplerer MEATER-appens alarmer.</div>
        <div class="version">v${VERSION}</div>
      </ha-card>`;
  }
  setConfig(config) {
    if (!config || (config.internal && (typeof config.internal !== "string" || !config.internal.startsWith("sensor.")))) throw new Error("Kernetemperaturen skal være en sensor.");
    this._config = {...config};
    this._render();
  }
  set hass(hass) { this._hass = hass; this._render(); }
  connectedCallback() { this._timer ||= setInterval(()=>this._render(), 15000); this._render(); }
  disconnectedCallback() { clearInterval(this._timer); this._timer = null; }
  getCardSize() { return 5; }
  static getConfigElement() { return document.createElement("meater-dashboard-card-editor"); }
  static getStubConfig(hass) {
    return {title:"MEATER LIVE"};
  }
  _render() {
    if (!this._hass || !this._config) return;
    const probes = discoverProbes(registryFor(this,this._hass),this._hass.devices);
    const resolved = resolveConfig(this._config,probes);
    const m = model(resolved || {},this._hass.states);
    if (!resolved) {
      m.status = this._config.probe ? "Den valgte MEATER-probe blev ikke fundet" :
        probes.length>1 ? "Vælg en MEATER-probe i kortets indstillinger" :
          "Afventer MEATER-probe fra Home Assistant";
    }
    const el = id => this.shadowRoot.getElementById(id);
    const set = (id,val) => el(id).textContent=val;
    set("title",this._config.title || "MEATER LIVE");
    set("badge",m.badge);
    el("badge").className="badge "+(m.online?"online":"offline");
    set("cook",m.cooking);set("core",m.core);set("target",m.target);set("ambient",m.ambient);set("duration",m.duration);
    set("state","Status: "+m.status);set("finish","Forventet færdig: "+m.finish);
    set("updated",m.age.text);
    set("api",m.enhanced ? apiSummary(m.api) : "");
    if(m.enhanced) set("availability-note","Cloud kan være forsinket med at registrere en offline probe. Gamle målinger skjules. ONLINE betyder aktuelle Cloud-data, ikke en direkte Bluetooth-forbindelse.");
    else set("availability-note","Home Assistant kan være forsinket med at registrere en offline probe. DATA TILGÆNGELIGE betyder, at Home Assistant har data, ikke nødvendigvis at proben stadig er online. Sidst kendte temperaturer kan vises, indtil afbrydelsen registreres.");
    el("fill").style.width=m.progress+"%";el("progress").setAttribute("aria-valuenow",String(Math.round(m.progress)));
    el("help").hidden=this._config.show_help===false && m.online;
  }
}
class MeaterCardEditor extends HTMLElement {
  constructor(){super();this.attachShadow({mode:"open"});}
  setConfig(config){this._config={...config};this._render();}
  set hass(hass){this._hass=hass;this._render();}
  _render(){
    if(!this._config||!this._hass)return;
    const probes=discoverProbes(registryFor(this,this._hass),this._hass.devices);
    const manual=!!(this._config.manual || (!this._config.probe && this._config.internal));
    if(!this._built){
      this._built=true;
      const style=document.createElement("style");style.textContent=":host{display:block} label{display:block;font-size:12px;margin:12px 0 4px} input,select{box-sizing:border-box;width:100%;padding:10px;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:4px} ha-entity-picker{display:block;margin-top:12px} p{color:var(--secondary-text-color);font-size:13px}";
      this.shadowRoot.append(style);
      const title=document.createElement("input");title.placeholder="MEATER LIVE";title.setAttribute("aria-label","Titel");title.addEventListener("change",()=>this._change("title",title.value));this.shadowRoot.append(title);this._title=title;
      const label=document.createElement("label");label.textContent="MEATER-probe";label.htmlFor="probe";this.shadowRoot.append(label);
      const select=document.createElement("select");select.id="probe";select.addEventListener("change",()=>this._selectProbe(select.value));this.shadowRoot.append(select);this._select=select;
      this._info=document.createElement("p");this._info.setAttribute("role","status");this.shadowRoot.append(this._info);
      this._manual=document.createElement("div");this.shadowRoot.append(this._manual);
      this._pickers={};
      for(const [key,label] of FIELDS){
        const picker=document.createElement("ha-entity-picker");picker.includeDomains=["sensor"];picker.allowCustomEntity=true;picker.label=label+(key==="internal"?" *":" (valgfri)");
        picker.addEventListener("value-changed",e=>{if(!this._manual.hidden && (e.detail?.value||"")!==(this._config[key]||"")) this._change(key,e.detail?.value);});
        this._pickers[key]=picker;this._manual.append(picker);
      }
    }
    const options=[["","Automatisk registrering (én probe)"],...probes.map(p=>[p.id,p.name+(p.platform==="meater_enhanced"?" (Enhanced)":"")]),["__manual","Manuel konfiguration (avanceret)"]];
    if(this._config.probe && !probes.some(p=>p.id===this._config.probe)) options.splice(-1,0,[this._config.probe,"Valgt probe (ikke fundet)"]);
    const signature=JSON.stringify(options);
    if(this._optionsSignature!==signature){
      this._optionsSignature=signature;
      this._select.replaceChildren(...options.map(([value,name])=>{const o=document.createElement("option");o.value=value;o.textContent=name;return o;}));
    }
    this._select.value=manual?"__manual":this._config.probe||"";
    if(this._title.value!==(this._config.title||""))this._title.value=this._config.title||"";
    this._manual.hidden=!manual;
    const resolved=resolveConfig(this._config,probes);
    this._info.textContent=manual?"Vælg sensorer fra samme probe.":
      resolved ? FIELDS.filter(([key])=>resolved[key]).length+" af "+FIELDS.length+" MEATER-sensorer fundet automatisk." :
      this._config.probe?"Den valgte probe er ikke fundet.":probes.length>1?"Flere prober fundet. Vælg den ønskede probe.":"Ingen MEATER-probe fundet endnu. Kontrollér MEATER-integrationen.";
    if(manual)for(const [key,picker] of Object.entries(this._pickers)){picker.hass=this._hass;picker.value=this._config[key]||"";}
  }
  _selectProbe(value){
    const config={...this._config};
    if(value==="__manual"){
      const resolved=resolveConfig(config,discoverProbes(registryFor(this,this._hass),this._hass.devices));
      if(resolved)for(const [key] of FIELDS)if(resolved[key])config[key]=resolved[key];
      delete config.probe;config.manual=true;
    }else{
      for(const [key] of FIELDS)delete config[key];
      delete config.manual;
      if(value)config.probe=value;else delete config.probe;
    }
    this._emit(config);
  }
  _change(key,value){
    const config={...this._config};if(value)config[key]=value;else delete config[key];
    this._emit(config);
  }
  _emit(config){
    this._config=config;this._render();this.dispatchEvent(new CustomEvent("config-changed",{detail:{config},bubbles:true,composed:true}));
  }
}
if(!customElements.get("meater-dashboard-card"))customElements.define("meater-dashboard-card",MeaterDashboardCard);
if(!customElements.get("meater-dashboard-card-editor"))customElements.define("meater-dashboard-card-editor",MeaterCardEditor);
window.customCards=window.customCards||[];
if(!window.customCards.some(c=>c.type==="meater-dashboard-card"))window.customCards.push({type:"meater-dashboard-card",name:"MEATER Dashboard Card",description:"Live temperaturer fra Home Assistants MEATER-integration",preview:true});
console.info("MEATER Dashboard Card "+VERSION);
export {celsius,temp,remaining,model,status,discoverProbes,resolveConfig,registryFor,measurementAge,apiSummary};
