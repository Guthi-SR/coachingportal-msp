import {sb,requireAdmin} from "/portal-workflow.js";
import {roles,completed,summarize} from "/einsatzstatistik-core.js";
export async function readGames(ownerId){
 const result=[];
 for(let i=0;;i+=500){
  const {data,error}=await sb.from("portal_dfbnet_games").select("*").eq("owner_id",ownerId).order("game_key").range(i,i+499);
  if(error)throw error;result.push(...data);if(data.length<500)return result;
 }
}
export async function readPeople(ownerId){
 const result=[];
 for(let i=0;;i+=500){
  const {data,error}=await sb.from("portal_people").select("person_id,kind,details,staff_coach,staff_pate,staff_ever_coach").eq("owner_id",ownerId).in("kind",["referee","coach"]).order("kind").order("person_id").range(i,i+499);
  if(error)throw error;
  result.push(...data.map(p=>({...p.details,id:p.person_id,kind:p.kind,isCoach:p.staff_coach,isPate:p.staff_pate,everCoach:p.staff_ever_coach})));
  if(data.length<500)return result;
 }
}
export async function saveGames(ownerId,games){
 const {user}=await requireAdmin();if(user.id!==ownerId)throw Error("Kein Zugriff.");
 if(!games.length)return;
 const {error}=await sb.from("portal_dfbnet_games").upsert(games.map(g=>({...g,owner_id:ownerId,updated_at:new Date().toISOString()})),{onConflict:"owner_id,game_key"});
 if(error)throw error;
}
export async function showProfileStats(root,user,person,kind){
 try{
 const games=await readGames(user.id), applicable=roles.filter(r=>r.kind===kind);
 const personGames=games.filter(g=>applicable.some(r=>g[r.key]===person.id));
 const entry=summarize(personGames,[{...person,kind}],completed)[0];
 root.replaceChildren();
 const p=document.createElement("p");p.textContent="Absolvierte Einsätze: "+entry.total+" · "+applicable.map(r=>r.label+": "+entry.counts[r.key]).join(" · ");root.append(p);
 const more=document.createElement("p");more.textContent=personGames.length+" zugeordnete Spiele insgesamt (inkl. geplant/ausgefallen).";root.append(more);
 const link=document.createElement("a");link.href="/einsatzstatistik.html";link.textContent="Zur DFBnet-Einsatzstatistik";root.append(link);
 }catch(e){root.textContent="Einsatzstatistik nicht verfügbar: "+e.message;}
}
