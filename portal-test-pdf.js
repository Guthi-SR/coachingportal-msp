// Ein eindeutig gekennzeichneter PDF-Testanhang für Testspiele, keine echte Beobachtung.
export async function attachTestPdf(sb, ownerId, gameKey) {
  const {data:game,error:gameError}=await sb.from("portal_games").select("is_test,pdf_id").eq("owner_id",ownerId).eq("game_key",gameKey).single();
  if(gameError)throw gameError;
  if(!game.is_test||game.pdf_id)return game.pdf_id||null;
  const {data:existingDoc,error:existingError}=await sb.from("portal_observations").select("document_id").eq("owner_id",ownerId).eq("game_key",gameKey).limit(1).maybeSingle();
  if(existingError)throw existingError;
  const documentId=existingDoc?.document_id||crypto.randomUUID();
  const path=ownerId+"/"+documentId+".pdf";
  const lines=["TESTBOGEN - KEINE ECHTE BEOBACHTUNG","Coachingportal Main-Spessart","Spiel: "+String(gameKey).replace(/[^\x20-\x7e]/g,"?"),"Automatisch erzeugter PDF-Testanhang.","Nur zum Testen von Anzeige und Versand."];
  const escape=s=>s.replace(/[\\()]/g,"\\$&");
  const stream="BT /F1 14 Tf 50 780 Td "+lines.map((s,i)=>(i?"0 -28 Td ":"")+"("+escape(s)+") Tj").join(" ")+" ET";
  const objects=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream"
  ];
  let pdf="%PDF-1.4\n",offsets=[0];
  for(let i=0;i<objects.length;i++){offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+objects[i]+"\nendobj\n";}
  const xref=pdf.length;pdf+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n";
  for(const off of offsets.slice(1))pdf+=String(off).padStart(10,"0")+" 00000 n \n";
  pdf+="trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF";
  const uploaded=await sb.storage.from("portal-observation-pdfs").upload(path,new Blob([pdf],{type:"application/pdf"}),{contentType:"application/pdf",upsert:false});
  if(uploaded.error&&!/already exists|duplicate/i.test(uploaded.error.message||""))throw uploaded.error;
  const {error:docError}=await sb.from("portal_observations").upsert({owner_id:ownerId,document_id:documentId,game_key:gameKey,file_name:"Testbogen.pdf",storage_path:path},{onConflict:"owner_id,document_id"});
  if(docError)throw docError;
  const {error:linkError}=await sb.from("portal_games").update({pdf_id:documentId,received_at:new Date().toISOString(),review_status:"eingegangen"}).eq("owner_id",ownerId).eq("game_key",gameKey).eq("is_test",true).is("pdf_id",null);
  if(linkError)throw linkError;
  return documentId;
}
