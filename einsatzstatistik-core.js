export const roles=[
 {key:"sr_id",header:"SR",label:"SR",kind:"referee"},
 {key:"sra1_id",header:"SRA1",label:"SRA 1",kind:"referee"},
 {key:"sra2_id",header:"SRA2",label:"SRA 2",kind:"referee"},
 {key:"off_id",header:"4.Off",label:"4. Off.",kind:"coach"},
 {key:"pate_id",header:"Pate",label:"Pate",kind:"coach"}
];
const val=x=>String(x??"").trim();
export const normalizeNumber=x=>val(x).replace(/[\s-]/g,"");
const norm=x=>val(x).toLowerCase().replace(/\s/g,"").replace(/:$/,"");
export const name=p=>p.name||[p.first,p.last].filter(Boolean).join(" ")||"Unbekannt";
export const completed=g=>["spiel anerkannt","spiel erfolgt"].includes(val(g.game_status).toLowerCase());
export function parseDate(x){
 const s=val(x);let m=s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
 const d=m?m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"):s;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||isNaN(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)throw Error("Ungültiges Spieldatum: "+s);
 return d;
}
export function createPreview(matrix,people,existing=[]){
 const hi=matrix.findIndex(r=>r.some(x=>norm(x)==="spielkennung"));
 if(hi<0)throw Error("Kein DFBnet-Spieleexport: Spielkennung fehlt.");
 const head=matrix[hi].map(norm); const col=h=>{const i=head.indexOf(norm(h));if(i<0)throw Error("Spalte fehlt: "+h);return i};
 const cols={game:col("Spielkennung"),date:col("Datum"),status:col("Spielstatus"),home:col("Heimmannschaft"),away:col("Gastmannschaft")};
 const rc=roles.map(r=>({...r,number:col("("+r.header+")Ausweisnummer"),first:col("("+r.header+")Vorname"),last:col("("+r.header+")Name")}));
 const lookup=new Map(),missing=[],ambiguous=[],unmatched=new Map(),known=new Set(existing.map(g=>g.game_key));
 for(const p of people){
  const n=normalizeNumber(p.cardNumber);
  if(!n){missing.push(p);continue}
  const k=p.kind+":"+n;const l=lookup.get(k)||[];l.push(p);lookup.set(k,l);
 }
 for(const v of lookup.values())if(v.length>1)ambiguous.push(v.map(name).join(" / "));
 let duplicates=0,updates=0,totalGames=0;const games=new Map(),seen=new Map();
 for(const row of matrix.slice(hi+1)){
  const key=val(row[cols.game]);if(!key)continue;
  if(!/^\d+$/.test(key))throw Error("Ungültige Spielkennung: "+key);
  const g={game_key:key,game_date:parseDate(row[cols.date]),game_status:val(row[cols.status]),home_team:val(row[cols.home]),away_team:val(row[cols.away])};
  for(const r of rc){
   const n=normalizeNumber(row[r.number]),nm=[row[r.first],row[r.last]].map(val).filter(Boolean).join(" ");
   const matches=n?lookup.get(r.kind+":"+n)||[]:[];
   g[r.key]=matches.length===1?matches[0].id:null;
   if(!g[r.key]&&(n||nm)){const k=r.kind+":"+n+":"+nm;const old=unmatched.get(k)||{number:n,name:nm,kind:r.kind,roles:new Set(),count:0};old.roles.add(r.label);old.count++;unmatched.set(k,old)}
  }
  const signature=JSON.stringify(g);
  if(seen.has(key)){if(seen.get(key)!==signature)throw Error("Widersprüchliche Zeilen für Spiel "+key+". Bitte Export prüfen.");duplicates++;continue}
  seen.set(key,signature);totalGames++;
  if(roles.some(r=>g[r.key])||known.has(key)){games.set(key,g);if(known.has(key))updates++;}
 }
 return {games:[...games.values()],missing,ambiguous,unmatched:[...unmatched.values()],duplicates,updates,totalGames};
}
export function summarize(games,people,filter=()=>true){
 return people.map(p=>{const counts={};for(const r of roles)counts[r.key]=0;let total=0;
 for(const g of games){if(!filter(g))continue;let found=false;for(const r of roles){if(r.kind===p.kind&&g[r.key]===p.id){counts[r.key]++;found=true}}if(found)total++}
 return {...p,counts,total};});
}
