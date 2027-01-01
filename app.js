"use strict";
const $=s=>document.querySelector(s);
const MONTHS=["Január","Február","Március","Április","Május","Június","Július","Augusztus","Szeptember","Október","November","December"];
const SHORT=["Jan","Feb","Már","Ápr","Máj","Jún","Júl","Aug","Szep","Okt","Nov","Dec"];
const METERS=["Viz","Gaz","Villany"];
const NAMES={Viz:"Víz",Gaz:"Gáz",Villany:"Villany"};
const UNITS={Viz:"m³",Gaz:"m³",Villany:"kWh"};
const COLORS={Viz:"#38bdf8",Gaz:"#fb923c",Villany:"#facc15"};
const ICONS={Viz:"💧",Gaz:"🔥",Villany:"⚡"};
const KEY="penzugyek-pwa-v1";
const today=new Date();
const defaults=()=>({
  prices:{Viz:750,Gaz:140,Villany:65},
  settings:{berleti_dij:0,kozos_koltseg:17000,gaz_alapar:1000,eves_keret_villany:2523,eves_keret_gaz:1729,emelt_ar_villany:70.1,emelt_ar_gaz:747,alapertelmezett_felulet:0,utolso_felulet:0},
  entries:[],monthlyFixed:{},
  savings:{defaultAnnualGoal:1200000,openingBalance:0,annualGoals:{},transactions:[]}
});
let state;
try{state=Object.assign(defaults(),JSON.parse(localStorage.getItem(KEY)||"{}"));}catch{state=defaults();}
state.settings={...defaults().settings,...state.settings};
state.prices={...defaults().prices,...state.prices};
state.savings={...defaults().savings,...state.savings};
let moduleName=state.settings.alapertelmezett_felulet===1?"megtakaritas":state.settings.alapertelmezett_felulet===2?(state.settings.utolso_felulet?"megtakaritas":"rezsi"):"rezsi";
let view="attekintes";
let sel={y:today.getFullYear(),m:today.getMonth()+1};
let mSel={y:today.getFullYear(),m:today.getMonth()+1};
let compare={a:"",b:""},mCompare={a:"",b:""};
let exportMode="havi",mExportMode="havi";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ft=n=>(Math.round(Number(n)||0)).toLocaleString("hu-HU").replace(/\u00a0/g,".")+" Ft";
const signed=n=>((Number(n)>0?"+":"")+ft(n));
const num=n=>Number(n).toLocaleString("hu-HU",{maximumFractionDigits:3});
const parseNum=s=>{const v=parseFloat(String(s).trim().replace(/\s/g,"").replace(/\.(?=\d{3}(\D|$))/g,"").replace(",","."));if(!Number.isFinite(v))throw Error("Hibás szám");return v;};
const ym=(y,m)=>`${y}-${String(m).padStart(2,"0")}`;
const save=()=>localStorage.setItem(KEY,JSON.stringify(state));
const status=(t,bad=false)=>{const e=$("#status");e.textContent=t;e.style.color=bad?"#fb7185":"#2dd4bf";setTimeout(()=>{if(e.textContent===t)e.textContent=""},4000);};
const uid=()=>Date.now()*1000+Math.floor(Math.random()*1000);
function rankColor(v,min,max){if(min===max)return"#facc15";if(v===max)return"#ef4444";if(v===min)return"#22c55e";return"#facc15";}
function fixedFor(key){return state.monthlyFixed[key]||{berleti_dij:state.settings.berleti_dij,kozos_koltseg:state.settings.kozos_koltseg};}
function annualConsumption(year,meter,excludeId=null){return state.entries.filter(e=>e.ev===year&&e.mero===meter&&e.id!==excludeId).reduce((a,e)=>a+ +e.fogyasztas,0);}
function tiered(year,meter,qty,basePrice,excludeId=null){
  const quota=meter==="Villany"?state.settings.eves_keret_villany:meter==="Gaz"?state.settings.eves_keret_gaz:0;
  const elevated=meter==="Villany"?state.settings.emelt_ar_villany:meter==="Gaz"?state.settings.emelt_ar_gaz:basePrice;
  if(!quota||quota<=0||qty<=0)return{osszeg:qty*basePrice,egysegar:basePrice,emelt:false};
  const before=annualConsumption(year,meter,excludeId);
  if(before+qty<=quota)return{osszeg:qty*basePrice,egysegar:basePrice,emelt:false};
  const basePart=Math.min(qty,Math.max(0,quota-before)),elevPart=qty-basePart;
  const osszeg=basePart*basePrice+elevPart*elevated;
  return{osszeg,egysegar:qty?osszeg/qty:elevated,emelt:true};
}
function monthlySummaries(){
  const map={};
  for(const e of state.entries){const k=e.datum.slice(0,7);map[k]??={honap:k,rezsi_ft:0,merok:{}};map[k].merok[e.mero]??={fogyasztas:0,osszeg:0,egysegar:0};const x=map[k].merok[e.mero];x.fogyasztas+=+e.fogyasztas;x.osszeg+=+e.osszeg;x.egysegar=Math.max(x.egysegar,+e.egysegar);map[k].rezsi_ft+=+e.osszeg;}
  for(const k of Object.keys(state.monthlyFixed))map[k]??={honap:k,rezsi_ft:0,merok:{}};
  for(const [k,h] of Object.entries(map)){const f=fixedFor(k);h.berleti_dij=+f.berleti_dij;h.kozos_koltseg=+f.kozos_koltseg;h.gaz_alapar=+state.settings.gaz_alapar;h.osszes_ft=h.rezsi_ft+h.berleti_dij+h.kozos_koltseg+h.gaz_alapar;}
  return Object.values(map).sort((a,b)=>b.honap.localeCompare(a.honap));
}
function savingsMonthly(){
  const map={};
  for(const t of state.savings.transactions){const k=t.datum.slice(0,7);map[k]??={honap:k,befizetes:0,kivet:0,netto:0,db:0};const h=map[k];if(t.tipus==="befizetes")h.befizetes+=+t.osszeg;else h.kivet+=+t.osszeg;h.netto+=t.tipus==="befizetes"?+t.osszeg:-t.osszeg;h.db++;}
  return Object.values(map).sort((a,b)=>b.honap.localeCompare(a.honap));
}
function chart(items,valueKey){
  if(!items.length)return`<p class="muted">Nincs adat.</p>`;
  const vals=items.map(x=>x[valueKey]),min=Math.min(...vals),max=Math.max(...vals),span=Math.max(1,max-Math.min(0,min));
  return`<div class="chart">${items.map(x=>{const v=x[valueKey],h=Math.max(5,Math.abs(v)/span*125);return`<div class="col"><div class="val">${ft(v)}</div><div class="pillar" style="height:${h}px;background:${rankColor(v,min,max)}"></div><div class="lab">${SHORT[+x.honap.slice(5)-1]} ${x.honap.slice(2,4)}</div></div>`}).join("")}</div><p class="muted"><span style="color:#22c55e">■ legkevesebb</span> <span style="color:#facc15">■ köztes</span> <span style="color:#ef4444">■ legtöbb</span></p>`;
}
function monthPicker(selected,prefix,activeMonths){
  return`<div class="row"><button class="auto" data-act="${prefix}-prev">‹</button><strong style="text-align:center;font-size:18px">${selected.y}</strong><button class="auto" data-act="${prefix}-next">›</button></div>
  <div class="months">${SHORT.map((n,i)=>`<button class="month ${selected.m===i+1?"active":""} ${activeMonths.has(i+1)?"hasdata":""}" data-act="${prefix}-month" data-v="${i+1}">${n}</button>`).join("")}</div>`;
}
function renderNav(){
  $("#mod-rezsi").classList.toggle("active",moduleName==="rezsi");
  $("#mod-megtakaritas").classList.toggle("active",moduleName==="megtakaritas");
  const items=[["attekintes","▦","Áttekintés"],["osszesito","☰","Összesítő"],["osszehasonlitas","⇄","Összehas."],["export","⬇","Export"],["beallitasok","⚙","Beállítás"]];
  $("#bottomNav").innerHTML=items.map(([k,i,n])=>`<button class="${view===k?"active":""}" data-view="${k}">${i}<br>${n}</button>`).join("");
  document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{view=b.dataset.view;render();});
}
function render(){renderNav();$("#app").innerHTML=moduleName==="rezsi"?rezsiView():savingsView();bind();}
function rezsiView(){
  if(view==="osszesito")return rezsiSummary();
  if(view==="osszehasonlitas")return compareView(monthlySummaries(),"osszes_ft",compare,"rezsi");
  if(view==="export")return rezsiExport();
  if(view==="beallitasok")return settingsView();
  const key=ym(sel.y,sel.m),entries=state.entries.filter(e=>e.datum.startsWith(key)).sort((a,b)=>b.datum.localeCompare(a.datum)||b.id-a.id);
  const f=fixedFor(key),rezsi=entries.reduce((a,e)=>a+ +e.osszeg,0),total=rezsi+ +f.berleti_dij+ +f.kozos_koltseg+ +state.settings.gaz_alapar;
  const active=new Set(state.entries.filter(e=>e.ev===sel.y).map(e=>e.honap));
  const quota=(meter,quotaVal,elevated)=>{const used=annualConsumption(sel.y,meter),pct=quotaVal?used/quotaVal*100:0;return`<div class="inner"><div class="row"><strong>${NAMES[meter]}</strong><strong class="auto" style="color:${pct>=100?"#ef4444":pct>=80?"#fbbf24":"#f4f6ff"}">${pct.toFixed(1).replace(".",",")}%</strong></div><div class="bar"><i style="width:${Math.min(100,pct)}%;background:linear-gradient(90deg,${pct>=100?"#ef4444":pct>=80?"#fbbf24":COLORS[meter]},#6d5cff)"></i></div><p class="muted quota-text">${num(used)}/${num(quotaVal)} ${UNITS[meter]} · még ${num(Math.max(0,quotaVal-used))}<br>felett ${num(elevated)} Ft/${UNITS[meter]}</p></div>`;};
  return`<section class="hero"><div class="sect">${MONTHS[sel.m-1]}i végösszeg · ${sel.y}</div><div class="big">${ft(total)}</div><div class="hero-text">Rezsi: ${ft(rezsi)} · Gáz alapár: ${ft(state.settings.gaz_alapar)}<br>Bérleti díj: ${ft(f.berleti_dij)} · Közös költség: ${ft(f.kozos_koltseg)}</div></section>
  <section class="card"><div class="sect">Rezsivédett éves keret (${sel.y})</div><div class="grid grid2 quota-grid">${quota("Villany",state.settings.eves_keret_villany,state.settings.emelt_ar_villany)}${quota("Gaz",state.settings.eves_keret_gaz,state.settings.emelt_ar_gaz)}</div></section>
  <section class="card"><div class="sect">Új bejegyzés</div>
    <div class="grid date-row"><div><label>Év</label><input id="r-ev" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${sel.y}"></div><div><label>Hónap</label><input id="r-honap" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${sel.m}"></div><div><label>Nap</label><input id="r-nap" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${today.getDate()}"></div></div>
    <div class="grid meters">${METERS.map(m=>`<div class="inner meter"><strong>${ICONS[m]} ${NAMES[m]}</strong><span class="muted unit">${UNITS[m]}</span><input id="r-${m}" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0" aria-label="${NAMES[m]} fogyasztás"><p class="muted price">${ft(state.prices[m])}/${UNITS[m]}</p></div>`).join("")}</div>
    <div class="sticky-save"><button class="primary" data-act="rezsi-save">MENTÉS</button></div></section>
  <section class="card">${monthPicker(sel,"r",active)}
    ${entries.length?entries.map(e=>`<div class="entry"><span class="dot" style="background:${COLORS[e.mero]}"></span><div class="grow"><strong>${NAMES[e.mero]}</strong> <span class="muted">${num(e.fogyasztas)} ${UNITS[e.mero]}</span><br><strong>${ft(e.osszeg)}</strong></div><button class="small" data-act="rezsi-edit" data-id="${e.id}">Módosít</button><button class="small danger" data-act="rezsi-del" data-id="${e.id}">Töröl</button></div>`).join(""):`<p class="muted">Erre a hónapra még nincs bejegyzés.</p>`}
  </section>`;
}
function rezsiSummary(){
  const months=monthlySummaries();if(!months.length)return`<section class="card"><p class="muted">Nincs rögzített hónap.</p></section>`;
  const total=months.reduce((a,h)=>a+h.osszes_ft,0),max=months.reduce((a,h)=>h.osszes_ft>a.osszes_ft?h:a);
  return`<section class="grid grid4">
    ${[["Rögzített hónapok",months.length],["Mindenkori végösszeg",ft(total)],["Havi átlag",ft(total/months.length)],["Legdrágább hónap",`${max.honap} · ${ft(max.osszes_ft)}`]].map(([a,b])=>`<div class="card"><div class="sect">${a}</div><strong>${b}</strong></div>`).join("")}</section>
  <section class="card"><div class="sect">Havi végösszegek</div>${chart([...months].reverse(),"osszes_ft")}</section>
  <section class="card">${months.map((h,i)=>{const vals=METERS.filter(m=>h.merok[m]).map(m=>h.merok[m].osszeg);const parts=METERS.filter(m=>h.merok[m]&&(h.merok[m].fogyasztas||h.merok[m].osszeg)).map(m=>`<span style="color:${rankColor(h.merok[m].osszeg,Math.min(...vals),Math.max(...vals))};font-weight:700">${NAMES[m]}: ${num(h.merok[m].fogyasztas)} ${UNITS[m]} — ${ft(h.merok[m].osszeg)}</span>`);
    if(h.berleti_dij)parts.push(`Bérleti díj: ${ft(h.berleti_dij)}`);if(h.kozos_koltseg)parts.push(`Közös költség: ${ft(h.kozos_koltseg)}`);if(h.gaz_alapar)parts.push(`Gáz alapár: ${ft(h.gaz_alapar)}`);
    return`<details class="inner" ${i===0?"open":""}><summary><span>${h.honap}</span><span>${ft(h.osszes_ft)}</span></summary><p>${parts.join(" &nbsp;|&nbsp; ")||"Nincs rezsiadat"}</p></details>`}).join("")}</section>`;
}
function compareView(months,key,selObj,prefix){
  if(!months.length)return`<section class="card">Nincs összehasonlítható adat</section>`;
  const keys=months.map(h=>h.honap);
  if(!keys.includes(selObj.a))selObj.a=keys[1]||keys[0];
  if(!keys.includes(selObj.b))selObj.b=keys[0];
  const a=months.find(h=>h.honap===selObj.a),b=months.find(h=>h.honap===selObj.b),diff=b[key]-a[key];
  const opts=v=>keys.map(k=>`<option ${k===v?"selected":""}>${k}</option>`).join("");
  let extra="";
  if(prefix==="rezsi")extra=`Rezsi különbség: ${signed(b.rezsi_ft-a.rezsi_ft)}`;
  else extra=`Befizetés különbség: ${signed(b.befizetes-a.befizetes)} · Kivét különbség: ${signed(b.kivet-a.kivet)}`;
  const good=prefix==="rezsi"?diff<0:diff>0;
  return`<section class="card"><div class="grid grid2"><div><label>Időszak A</label><select id="${prefix}-cmp-a">${opts(selObj.a)}</select></div><div><label>Időszak B</label><select id="${prefix}-cmp-b">${opts(selObj.b)}</select></div></div>
  <h2 style="color:${diff===0?"#f4f6ff":good?"#2dd4bf":"#fb7185"}">${selObj.b}: ${prefix==="megtakaritas"?signed(b[key]):ft(b[key])} (${signed(diff)})</h2>
  <p class="muted">${selObj.a}: ${prefix==="megtakaritas"?signed(a[key]):ft(a[key])} · ${extra}</p></section>`;
}
function rezsiMonthText(h){
  const lines=[`=== ${h.honap} ===`];
  for(const m of METERS){const x=h.merok[m];if(x&&(x.fogyasztas||x.osszeg))lines.push(`${m}: ${num(x.fogyasztas)} ${UNITS[m]} - ${ft(x.osszeg)}`);}
  if(h.berleti_dij)lines.push(`Bérleti díj: ${ft(h.berleti_dij)}`);
  if(h.kozos_koltseg)lines.push(`Közös költség: ${ft(h.kozos_koltseg)}`);
  if(h.gaz_alapar)lines.push(`Gáz alapár: ${ft(h.gaz_alapar)}`);
  lines.push(`Végösszeg: ${ft(h.osszes_ft)}`);return lines.join("\n");
}
function rezsiExport(){
  const months=monthlySummaries(),keys=months.map(h=>h.honap);
  const selected=keys.includes(ym(sel.y,sel.m))?ym(sel.y,sel.m):keys[0]||ym(sel.y,sel.m);
  const h=months.find(x=>x.honap===selected);
  const preview=exportMode==="teljes"?(months.length?[...months].reverse().map(rezsiMonthText).join("\n\n")+`\n\n==============================\nMINDENKORI VÉGÖSSZEG: ${ft(months.reduce((a,x)=>a+x.osszes_ft,0))}`:"Nincs exportálható adat."):(h?rezsiMonthText(h):`Nincs adat a kiválasztott hónapra (${selected}).`);
  return`<section class="card"><h2>Adatok exportálása (.txt)</h2>
  <label>Havi kimutatás — hónap</label><select id="r-export-month">${(keys.length?keys:[selected]).map(k=>`<option ${k===selected?"selected":""}>${k}</option>`).join("")}</select>
  <div class="row" style="margin-top:10px"><button class="primary" data-act="r-export-monthly">HAVI EXPORT (.TXT)</button><button data-act="r-export-full">TELJES EXPORT (.TXT)</button></div>
  <div class="row" style="margin-top:10px"><button class="${exportMode==="havi"?"active":""}" data-act="r-preview" data-v="havi">Havi előnézet</button><button class="${exportMode==="teljes"?"active":""}" data-act="r-preview" data-v="teljes">Teljes előnézet</button></div>
  <pre>${esc(preview)}</pre></section>${backupCard()}`;
}
function backupCard(){
  return`<section class="card"><h2>Biztonsági mentés</h2><p class="muted">Az adatok csak ezen az eszközön, a böngésző helyi tárolójában vannak. Rendszeresen exportálj JSON mentést.</p>
  <div class="row"><button class="primary" data-act="json-export">JSON MENTÉS</button><button data-act="json-import">JSON IMPORT</button></div>
  <p class="muted">PC-s SQLite .db közvetlen importja CDN nélkül nem támogatott; JSON mentést importálj.</p></section>`;
}
function savingsView(){
  if(view==="osszesito")return savingsSummary();
  if(view==="osszehasonlitas")return compareView(savingsMonthly(),"netto",mCompare,"megtakaritas");
  if(view==="export")return savingsExport();
  if(view==="beallitasok")return settingsView();
  const txs=state.savings.transactions,net=txs.reduce((a,t)=>a+(t.tipus==="befizetes"?+t.osszeg:-t.osszeg),0),balance=+state.savings.openingBalance+net;
  const key=ym(mSel.y,mSel.m),months=savingsMonthly(),h=months.find(x=>x.honap===key)||{befizetes:0,kivet:0,netto:0};
  const goal=state.savings.annualGoals[mSel.y]??state.savings.defaultAnnualGoal;
  const yearNet=txs.filter(t=>t.ev===mSel.y).reduce((a,t)=>a+(t.tipus==="befizetes"?+t.osszeg:-t.osszeg),0);
  const pct=goal?yearNet/goal*100:0,active=new Set(txs.filter(t=>t.ev===mSel.y).map(t=>t.honap));
  const monthTxs=txs.filter(t=>t.datum.startsWith(key)).sort((a,b)=>b.datum.localeCompare(a.datum)||b.id-a.id);
  return`<section class="hero"><div class="sect">Teljes félretett vagyon</div><div class="big">${ft(balance)}</div><div class="hero-text">Nyitó egyenleg: ${ft(state.savings.openingBalance)} · Összes nettó: ${signed(net)}<br>Kiválasztott hónap: ${signed(h.netto)} (+${ft(h.befizetes)} / -${ft(h.kivet)})</div></section>
  <section class="card"><div class="row"><div class="sect">${mSel.y}-os éves megtakarítási cél</div><strong class="auto ${pct>=100?"green":""}">${pct.toFixed(1).replace(".",",")}%</strong></div>
  <div class="bar"><i style="width:${Math.max(0,Math.min(100,pct))}%"></i></div><p class="muted quota-text">${ft(yearNet)} félretéve · Cél: ${ft(goal)} · Hátralévő: ${ft(Math.max(0,goal-yearNet))}<br>Éves havi átlag: ${ft(yearNet/Math.max(1,mSel.m))}/hó</p></section>
  <section class="card"><div class="sect">Új tétel</div><div class="grid date-row"><div><label>Év</label><input id="m-ev" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${mSel.y}"></div><div><label>Hónap</label><input id="m-honap" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${mSel.m}"></div><div><label>Nap</label><input id="m-nap" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${today.getDate()}"></div></div>
  <label>Összeg (Ft)</label><input id="m-osszeg" inputmode="decimal" enterkeyhint="done" autocomplete="off"><label>Megjegyzés</label><input id="m-megjegyzes" enterkeyhint="done" autocomplete="off" placeholder="pl. Fizetés, bónusz">
  <div class="sticky-save row"><button class="primary" data-act="m-save" data-v="befizetes">+ BEFIZETÉS</button><button class="danger" data-act="m-save" data-v="kivet">— KIVÉT</button></div></section>
  <section class="card">${monthPicker(mSel,"m",active)}<p><strong class="${h.netto>=0?"green":"red"}">${signed(h.netto)}</strong></p>
  ${monthTxs.length?monthTxs.map(t=>{const dep=t.tipus==="befizetes";return`<div class="entry"><div class="grow"><strong class="${dep?"green":"red"}">${esc(t.megjegyzes||(dep?"Befizetés":"Kivét"))}</strong><br><span class="${dep?"green":"red"}">${dep?"+":"-"}${ft(t.osszeg)}</span></div><button class="small" data-act="m-edit" data-id="${t.id}">Módosít</button><button class="small danger" data-act="m-del" data-id="${t.id}">Töröl</button></div>`}).join(""):`<p class="muted">Erre a hónapra még nincs tétel.</p>`}</section>`;
}
function savingsSummary(){
  const months=savingsMonthly();if(!months.length)return`<section class="card"><p class="muted">Nincs rögzített hónap.</p></section>`;
  const net=months.reduce((a,h)=>a+h.netto,0),best=months.reduce((a,h)=>h.netto>a.netto?h:a);
  return`<section class="grid grid4">${[["Rögzített hónapok",months.length],["Teljes egyenleg",ft(+state.savings.openingBalance+net)],["Havi átlag nettó",signed(net/months.length)],["Legjobb hónap",`${best.honap} · ${signed(best.netto)}`]].map(([a,b])=>`<div class="card"><div class="sect">${a}</div><strong>${b}</strong></div>`).join("")}</section>
  <section class="card"><div class="sect">Havi nettó megtakarítás</div>${chart([...months].reverse(),"netto")}</section>
  <section class="card">${months.map((h,i)=>`<details class="inner" ${i===0?"open":""}><summary><span>${h.honap}</span><span class="${h.netto>=0?"green":"red"}">${signed(h.netto)}</span></summary><p><span class="green"><strong>Befizetés: +${ft(h.befizetes)}</strong></span> | <span class="red"><strong>Kivét: -${ft(h.kivet)}</strong></span> | ${h.db} tétel</p></details>`).join("")}</section>`;
}
function savingsMonthText(key){
  const txs=state.savings.transactions.filter(t=>t.datum.startsWith(key)).sort((a,b)=>a.datum.localeCompare(b.datum)||a.id-b.id);
  if(!txs.length)return null;
  const lines=[`=== ${key} ===`];let net=0;
  for(const t of txs){net+=t.tipus==="befizetes"?+t.osszeg:-t.osszeg;lines.push(`${t.datum}: ${t.tipus==="befizetes"?"+":"-"}${ft(t.osszeg)}${t.megjegyzes?" — "+t.megjegyzes:""}`);}
  lines.push(`Havi nettó: ${signed(net)}`);return lines.join("\n");
}
function savingsExport(){
  const months=savingsMonthly(),keys=months.map(h=>h.honap),years=[...new Set(keys.map(k=>k.slice(0,4)))].sort().reverse();
  const selectedMonth=keys.includes(ym(mSel.y,mSel.m))?ym(mSel.y,mSel.m):keys[0]||ym(mSel.y,mSel.m);
  const selectedYear=years.includes(String(mSel.y))?String(mSel.y):years[0]||String(mSel.y);
  let preview;
  if(mExportMode==="eves"){const ms=months.filter(h=>h.honap.startsWith(selectedYear)).reverse();preview=ms.length?ms.map(h=>savingsMonthText(h.honap)).join("\n\n")+`\n\n==============================\n${selectedYear} ÉVES NETTÓ: ${signed(ms.reduce((a,h)=>a+h.netto,0))}`:"Nincs exportálható adat.";}
  else preview=savingsMonthText(selectedMonth)||`Nincs adat a kiválasztott hónapra (${selectedMonth}).`;
  return`<section class="card"><h2>Adatok exportálása (.txt)</h2>
  <label>Havi kimutatás — hónap</label><select id="m-export-month">${(keys.length?keys:[selectedMonth]).map(k=>`<option ${k===selectedMonth?"selected":""}>${k}</option>`).join("")}</select>
  <label>Éves kimutatás — év</label><select id="m-export-year">${(years.length?years:[selectedYear]).map(k=>`<option ${k===selectedYear?"selected":""}>${k}</option>`).join("")}</select>
  <div class="row" style="margin-top:10px"><button class="primary" data-act="m-export-monthly">HAVI EXPORT (.TXT)</button><button data-act="m-export-yearly">ÉVES EXPORT (.TXT)</button></div>
  <div class="row" style="margin-top:10px"><button class="${mExportMode==="havi"?"active":""}" data-act="m-preview" data-v="havi">Havi előnézet</button><button class="${mExportMode==="eves"?"active":""}" data-act="m-preview" data-v="eves">Éves előnézet</button></div>
  <pre>${esc(preview)}</pre></section>${backupCard()}`;
}
function settingsView(){
  const s=state.settings;
  const field=(id,label,value)=>`<div class="inner"><label>${label}</label><input id="${id}" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${value}"></div>`;
  return`<section class="card"><div class="sect">Általános</div><label>Alapértelmezett felület indításkor</label>
  <div class="row">${[[0,"Rezsi"],[1,"Megtakarítás"],[2,"Utoljára használt"]].map(([v,n])=>`<button class="${s.alapertelmezett_felulet===v?"active":""}" data-act="default-module" data-v="${v}">${n}</button>`).join("")}</div>
  <div class="sect" style="margin-top:18px">Rezsi — egységárak</div><div class="grid grid3">${METERS.map(m=>field("price-"+m,`${ICONS[m]} ${NAMES[m]} (Ft/${UNITS[m]})`,state.prices[m])).join("")}</div>
  <div class="sect" style="margin-top:18px">Fix költségek</div><div class="grid grid3">${field("set-berleti","Bérleti díj (Ft)",s.berleti_dij)}${field("set-kozos","Közös költség (Ft)",s.kozos_koltseg)}${field("set-gazalap","🔥 Gáz alapár (Ft/hó)",s.gaz_alapar)}</div>
  <div class="sect" style="margin-top:18px">Rezsivédett éves keretek és emelt tarifák</div><div class="grid grid2">
    <div class="inner"><strong>⚡ Villany</strong><label>Éves keret (kWh/év)</label><input id="set-keret-v" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${s.eves_keret_villany}"><label>Emelt ár (Ft/kWh)</label><input id="set-emelt-v" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${s.emelt_ar_villany}"></div>
    <div class="inner"><strong>🔥 Gáz</strong><label>Éves keret (m³/év)</label><input id="set-keret-g" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${s.eves_keret_gaz}"><label>Emelt ár (Ft/m³)</label><input id="set-emelt-g" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${s.emelt_ar_gaz}"></div></div>
  <div class="sect" style="margin-top:18px">Megtakarítás</div><div class="grid grid3">${field("set-m-cel","Éves megtakarítási cél (Ft)",state.savings.defaultAnnualGoal)}${field("set-m-nyito","Nyitó egyenleg (Ft)",state.savings.openingBalance)}${field("set-m-ev","Cél év",today.getFullYear())}</div>
  <label>Rezsi cél hónap (ÉÉÉÉ-HH)</label><input id="set-fix-month" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${ym(sel.y,sel.m)}">
  <div class="sticky-save"><button class="primary" data-act="settings-save">BEÁLLÍTÁSOK MENTÉSE</button></div></section>
  ${backupCard()}
  <section class="card"><h2>Alaphelyzet</h2><div class="row"><button class="danger" data-act="reset-rezsi">Rezsi adatok törlése</button><button class="danger" data-act="reset-savings">Megtakarítás törlése</button></div></section>`;
}
function download(name,text,type="text/plain;charset=utf-8"){
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function validDate(y,m,d){const x=new Date(y,m-1,d);return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===d;}
function openDialog(html){const d=$("#editDialog");d.innerHTML=html;d.showModal();}
function bind(){
  document.querySelectorAll("[data-act]").forEach(el=>el.onclick=()=>act(el.dataset.act,el));
  const rcA=$("#rezsi-cmp-a"),rcB=$("#rezsi-cmp-b");
  if(rcA)rcA.onchange=()=>{compare.a=rcA.value;render();};if(rcB)rcB.onchange=()=>{compare.b=rcB.value;render();};
  const mcA=$("#megtakaritas-cmp-a"),mcB=$("#megtakaritas-cmp-b");
  if(mcA)mcA.onchange=()=>{mCompare.a=mcA.value;render();};if(mcB)mcB.onchange=()=>{mCompare.b=mcB.value;render();};
  const rem=$("#r-export-month");if(rem)rem.onchange=()=>{const[y,m]=rem.value.split("-").map(Number);sel={y,m};exportMode="havi";render();};
  const mem=$("#m-export-month");if(mem)mem.onchange=()=>{const[y,m]=mem.value.split("-").map(Number);mSel={y,m};mExportMode="havi";render();};
  const mey=$("#m-export-year");if(mey)mey.onchange=()=>{mSel.y=+mey.value;mExportMode="eves";render();};
}
function act(action,el){
  try{
    if(action==="r-prev")sel.y--;else if(action==="r-next")sel.y++;else if(action==="r-month")sel.m=+el.dataset.v;
    else if(action==="m-prev")mSel.y--;else if(action==="m-next")mSel.y++;else if(action==="m-month")mSel.m=+el.dataset.v;
    else if(action==="rezsi-save"){
      const y=+$("#r-ev").value,m=+$("#r-honap").value,d=+$("#r-nap").value;
      if(!validDate(y,m,d))throw Error("Érvénytelen dátum");
      let saved=0,elevated=false;
      for(const meter of METERS){const raw=$("#r-"+meter).value.trim();if(!raw)continue;const qty=parseNum(raw);if(qty<0)throw Error("Negatív érték: "+NAMES[meter]);if(!qty)continue;
        const calc=tiered(y,meter,qty,state.prices[meter]);elevated=elevated||calc.emelt;
        state.entries.push({id:uid()+saved,datum:`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`,ev:y,honap:m,nap:d,mero:meter,fogyasztas:qty,egysegar:calc.egysegar,osszeg:calc.osszeg});saved++;}
      if(!saved)throw Error("Nincs kitöltött mező");
      sel={y,m};save();status(elevated?"Mentve — emelt tarifával számolva!":"Mentve",elevated);
    }
    else if(action==="rezsi-del"){if(confirm("Törlöd ezt a bejegyzést?")){state.entries=state.entries.filter(e=>e.id!=el.dataset.id);save();status("Törölve");}}
    else if(action==="rezsi-edit"){
      const e=state.entries.find(x=>x.id==el.dataset.id);if(!e)return;
      openDialog(`<h2>${ICONS[e.mero]} ${NAMES[e.mero]} módosítása</h2><label>Fogyasztás (${UNITS[e.mero]})</label><input id="edit-qty" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${e.fogyasztas}"><label>Egységár (Ft/${UNITS[e.mero]})</label><input id="edit-price" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${e.egysegar}"><div class="row" style="margin-top:14px"><button onclick="document.querySelector('#editDialog').close()">MÉGSE</button><button class="primary" id="edit-save">MENTÉS</button></div>`);
      $("#edit-save").onclick=()=>{try{const qty=parseNum($("#edit-qty").value),price=parseNum($("#edit-price").value);if(qty<0||price<0)throw Error("Negatív érték tilos");const c=tiered(e.ev,e.mero,qty,price,e.id);e.fogyasztas=qty;e.egysegar=c.egysegar;e.osszeg=c.osszeg;save();$("#editDialog").close();status("Módosítva");render();}catch(err){status(err.message,true);}};
      return;
    }
    else if(action==="m-save"){
      const y=+$("#m-ev").value,m=+$("#m-honap").value,d=+$("#m-nap").value,amount=parseNum($("#m-osszeg").value);
      if(!validDate(y,m,d))throw Error("Érvénytelen dátum");if(amount<=0)throw Error("Az összeg legyen nagyobb nullánál");
      state.savings.transactions.push({id:uid(),datum:`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`,ev:y,honap:m,nap:d,tipus:el.dataset.v,osszeg:amount,megjegyzes:$("#m-megjegyzes").value.trim()});
      mSel={y,m};save();status(el.dataset.v==="befizetes"?"Befizetés mentve":"Kivét mentve");
    }
    else if(action==="m-del"){if(confirm("Törlöd ezt a tételt?")){state.savings.transactions=state.savings.transactions.filter(t=>t.id!=el.dataset.id);save();status("Törölve");}}
    else if(action==="m-edit"){
      const t=state.savings.transactions.find(x=>x.id==el.dataset.id);if(!t)return;
      openDialog(`<h2>Tétel módosítása</h2><label>Típus</label><select id="edit-type"><option value="befizetes" ${t.tipus==="befizetes"?"selected":""}>+ Befizetés</option><option value="kivet" ${t.tipus==="kivet"?"selected":""}>— Kivét</option></select><label>Összeg (Ft)</label><input id="edit-amount" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${t.osszeg}"><label>Megjegyzés</label><input id="edit-note" enterkeyhint="done" autocomplete="off" value="${esc(t.megjegyzes)}"><div class="row" style="margin-top:14px"><button onclick="document.querySelector('#editDialog').close()">MÉGSE</button><button class="primary" id="edit-save">MENTÉS</button></div>`);
      $("#edit-save").onclick=()=>{try{const amount=parseNum($("#edit-amount").value);if(amount<=0)throw Error("Az összeg legyen nagyobb nullánál");t.tipus=$("#edit-type").value;t.osszeg=amount;t.megjegyzes=$("#edit-note").value.trim();save();$("#editDialog").close();status("Módosítva");render();}catch(err){status(err.message,true);}};
      return;
    }
    else if(action==="default-module"){state.settings.alapertelmezett_felulet=+el.dataset.v;save();}
    else if(action==="settings-save"){
      const get=id=>parseNum($(id).value);
      for(const m of METERS){const p=get("#price-"+m);if(p<0)throw Error("Negatív ár");state.prices[m]=p;}
      const vals={berleti_dij:get("#set-berleti"),kozos_koltseg:get("#set-kozos"),gaz_alapar:get("#set-gazalap"),eves_keret_villany:get("#set-keret-v"),eves_keret_gaz:get("#set-keret-g"),emelt_ar_villany:get("#set-emelt-v"),emelt_ar_gaz:get("#set-emelt-g")};
      const goal=get("#set-m-cel"),opening=get("#set-m-nyito"),goalYear=Math.round(get("#set-m-ev"));
      if([...Object.values(vals),goal,opening].some(v=>v<0))throw Error("Negatív érték tilos");
      Object.assign(state.settings,vals);
      const fixMonth=$("#set-fix-month").value.trim()||ym(sel.y,sel.m);
      if(!/^\d{4}-\d{2}$/.test(fixMonth))throw Error("Hibás cél hónap");
      state.monthlyFixed[fixMonth]={berleti_dij:vals.berleti_dij,kozos_koltseg:vals.kozos_koltseg};
      state.savings.defaultAnnualGoal=goal;state.savings.openingBalance=opening;state.savings.annualGoals[goalYear]=goal;
      const[y,m]=fixMonth.split("-").map(Number);sel={y,m};save();status(`Beállítások mentve (${fixMonth})`);
    }
    else if(action==="r-preview"){exportMode=el.dataset.v;}
    else if(action==="m-preview"){mExportMode=el.dataset.v;}
    else if(action==="r-export-monthly"){const k=$("#r-export-month").value,h=monthlySummaries().find(x=>x.honap===k);if(!h)throw Error("Nincs adat");download(`havi kimutatás (${k}).txt`,rezsiMonthText(h)+"\n");status("Exportálva");}
    else if(action==="r-export-full"){const ms=monthlySummaries();if(!ms.length)throw Error("Nincs exportálható adat");download("teljes kimutatás.txt",[...ms].reverse().map(rezsiMonthText).join("\n\n")+`\n\n==============================\nMINDENKORI VÉGÖSSZEG: ${ft(ms.reduce((a,h)=>a+h.osszes_ft,0))}\n`);status("Exportálva");}
    else if(action==="m-export-monthly"){const k=$("#m-export-month").value,t=savingsMonthText(k);if(!t)throw Error("Nincs adat");download(`megtakaritas havi kimutatás (${k}).txt`,t+"\n");status("Exportálva");}
    else if(action==="m-export-yearly"){const y=$("#m-export-year").value,ms=savingsMonthly().filter(h=>h.honap.startsWith(y)).reverse();if(!ms.length)throw Error("Nincs adat");download(`megtakaritas éves kimutatás (${y}).txt`,ms.map(h=>savingsMonthText(h.honap)).join("\n\n")+`\n\n==============================\n${y} ÉVES NETTÓ: ${signed(ms.reduce((a,h)=>a+h.netto,0))}\n`);status("Exportálva");}
    else if(action==="json-export"){download(`penzugyek-mentes-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify({app:"penzugyek-pwa",version:1,exportedAt:new Date().toISOString(),state},null,2),"application/json");status("JSON mentés kész");}
    else if(action==="json-import"){$("#importFile").click();return;}
    else if(action==="reset-rezsi"){if(confirm("Biztosan törlöd az összes rezsi bejegyzést?")){state.entries=[];state.monthlyFixed={};save();status("Rezsi adatok törölve",true);}}
    else if(action==="reset-savings"){if(confirm("Biztosan törlöd az összes megtakarítási tételt?")){state.savings.transactions=[];state.savings.annualGoals={};state.savings.openingBalance=0;save();status("Megtakarítási adatok törölve",true);}}
    render();
  }catch(err){status(err.message,true);}
}
$("#mod-rezsi").onclick=()=>{moduleName="rezsi";view="attekintes";state.settings.utolso_felulet=0;save();render();};
$("#mod-megtakaritas").onclick=()=>{moduleName="megtakaritas";view="attekintes";state.settings.utolso_felulet=1;save();render();};
$("#importFile").onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{const data=JSON.parse(await file.text());const imported=data.state||data;
    if(!imported||!Array.isArray(imported.entries)||!imported.savings)throw Error("Nem Pénzügyek JSON mentés");
    if(!confirm("Az import felülírja a telefonon lévő adatokat. Folytatod?"))return;
    state={...defaults(),...imported};state.settings={...defaults().settings,...state.settings};state.prices={...defaults().prices,...state.prices};state.savings={...defaults().savings,...state.savings};
    save();status("Import kész");render();
  }catch(err){status(err.message,true);}finally{e.target.value="";}
};
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target instanceof HTMLInputElement){e.preventDefault();e.target.blur();}});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
render();
