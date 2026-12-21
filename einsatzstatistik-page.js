import {requireAdmin} from "/portal-workflow.js";
import {createPreview,completed,summarize,name,roles} from "/einsatzstatistik-core.js";
import {readGames,readPeople,saveGames} from "/einsatzstatistik-data.js";
const $=id=>document.getElementById(id);
let user,people=[],stored=[],pending=null,busy=false;
const staffLabel=p=>[p.isCoach?"Coach":"",p.isPate?"Pate":""].filter(Boolean).join(" / ")||"Personal (Historie)";
const text=(id,v)=>$(id).textContent=v;
const list=(id,lines)=>{$(id).replaceChildren(...lines.map(line=>{const el=document.createElement("li");el.textContent=line;return el}));};
const render=()=>{
 const games=pending?pending.games:stored;
 const f=$("status-filter").value,from=$("from").value,to=$("to").value;
 if(!pending)try{localStorage.setItem("dfbnet-period:"+user.id,JSON.stringify({from,to}));}catch{}
 const pass=g=>(!from||g.game_date>=from)&&(!to||g.game_date<=to)&&(f==="all"||(f==="completed"&&completed(g))||(f==="planned"&&g.game_status.toLowerCase().includes("geplant"))||(f==="cancelled"&&g.game_status.toLowerCase().includes("ausgefallen")));
 const rows=summarize(games,people,pass).sort((a,b)=>a.kind.localeCompare(b.kind)||String(a.last||name(a)).localeCompare(String(b.last||name(b)),"de"));
 text("results-title",pending?"Importvorschau – nur hochgeladene Datei":"Gespeicherte Auswertung");
 text("result-summary",rows.reduce((s,p)=>s+p.total,0)+" Personeneinsätze im gewählten Zeitraum · "+games.filter(g=>pass(g)&&roles.some(r=>g[r.key])).length+" zugeordnete Spiele");
 for(const [kind,id] of [["referee","ref-rows"],["coach","staff-rows"]]){
  const body=$(id);body.replaceChildren();
  for(const p of rows.filter(p=>p.kind===kind)){
   const tr=document.createElement("tr"),td=document.createElement("td"),a=document.createElement("a");
   a.href=(kind==="referee"?"/schiedsrichter-profil.html":"/coach-beobachter-profil.html")+"?id="+encodeURIComponent(p.id);a.textContent=name(p);td.append(a);if(kind==="coach")td.append(document.createTextNode(" · "+staffLabel(p)));tr.append(td);
   for(const v of [...roles.filter(r=>r.kind===kind).map(r=>p.counts[r.key]),p.total]){const cell=document.createElement("td");cell.textContent=v;tr.append(cell)}body.append(tr);
  }
 }
};
function reset(){pending=null;$("preview-area").hidden=true;render()}
function lock(v){busy=v;$("file").disabled=v;$("preview").disabled=v||!$("file").files.length;$("save").disabled=v||!pending?.games.length||!!pending?.ambiguous.length;$("cancel").disabled=v}
async function loadXlsx(){
 if(globalThis.XLSX)return globalThis.XLSX;
 await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";s.onload=resolve;s.onerror=()=>reject(Error("Excel-Lesemodul konnte nicht geladen werden. Bitte erneut versuchen."));document.head.append(s)});
 if(!globalThis.XLSX)throw Error("Excel-Lesemodul fehlt.");
 return globalThis.XLSX;
}
try{
 ({user}=await requireAdmin());[people,stored]=await Promise.all([readPeople(user.id),readGames(user.id)]);$("app").hidden=false;$("access").hidden=true;try{const p=JSON.parse(localStorage.getItem("dfbnet-period:"+user.id)||"{}");$("from").value=p.from||"";$("to").value=p.to||"";}catch{}render();
 $("file").onchange=()=>{reset();text("status","");lock(false)};
 for(const id of ["status-filter","from","to"])$(id).onchange=render;
 $("preview").onclick=async()=>{if(busy)return;reset();lock(true);text("status","Excel-Datei wird lokal gelesen …");try{
  const file=$("file").files[0];if(!file||file.size>25*1024*1024)throw Error("Bitte Excel-Datei bis 25 MB auswählen.");
  const xlsx=await loadXlsx(),book=xlsx.read(await file.arrayBuffer(),{type:"array"});
  const sheet=book.Sheets[book.SheetNames.find(n=>n.toLowerCase()==="spiele export")||book.SheetNames[0]];
  if(!sheet)throw Error("Kein Tabellenblatt gefunden.");
  const matrix=xlsx.utils.sheet_to_json(sheet,{header:1,raw:false,defval:"",blankrows:false});
  pending=createPreview(matrix,people,stored);
  text("preview-summary",pending.totalGames+" Spiele gelesen · "+pending.games.length+" zugeordnet oder aktualisierbar · "+pending.updates+" bestehende Spielkennungen · "+pending.duplicates+" doppelte Zeilen übersprungen");
  list("missing",[...pending.missing.map(p=>name(p)+" · "+(p.kind==="referee"?"Schiedsrichter":staffLabel(p))+" – Ausweisnummer fehlt"),...pending.ambiguous.map(n=>n+" – Ausweisnummer mehrfach vergeben")]);
  if(!pending.missing.length&&!pending.ambiguous.length)list("missing",["Keine Auffälligkeiten."]);
  list("unmatched",pending.unmatched.map(p=>(p.name||"Ohne Name")+" · "+(p.number||"ohne Nummer")+" · "+[...p.roles].join(", ")+" · "+p.count+" Einsätze"));
  text("unmatched-title",pending.unmatched.length+" nicht zugeordnete Exportpersonen / Funktionen");
  $("preview-area").hidden=false;text("status",pending.ambiguous.length?"Mehrfach vergebene Ausweisnummern bitte zuerst im Portal korrigieren.":"Bitte Auswertung prüfen und bestätigen.");render();
 }catch(e){reset();text("status",e.message)}finally{lock(false)}};
 $("cancel").onclick=()=>{reset();text("status","Import abgebrochen, keine Daten gespeichert.");lock(false)};
 $("save").onclick=async()=>{if(busy||!pending?.games.length||pending.ambiguous.length)return;lock(true);text("status","Import wird gespeichert …");try{
  await saveGames(user.id,pending.games);
  const count=pending.games.length;stored=await readGames(user.id);reset();text("status",count+" Spielkennungen erfolgreich übernommen. Coachingdaten blieben unverändert.");
 }catch(e){text("status","Speichern oder erneutes Laden fehlgeschlagen: "+e.message)}finally{lock(false)}};
}catch(e){text("access","Einsatzstatistik nicht verfügbar: "+e.message)}
