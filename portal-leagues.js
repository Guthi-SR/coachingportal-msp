// Gemeinsame Liga-Auswahllisten für Spielanlage und Personalverwaltung.
export const senior=Object.freeze(["Bundesliga","2. Bundesliga","3. Liga","Regionalliga","Bayernliga","Landesliga","Bezirksliga","Kreisliga","Kreisklasse","A-Klasse","B-Klasse","C-Klasse","Freundschaftsspiel","Pokalspiel","Sonstige"]);
export const youth=Object.freeze(["Bundesliga","Regionalliga","Bayernliga","Landesliga","Bezirksoberliga","Bezirksliga","Kreisliga","Kreisklasse","Gruppe","Förderliga","Freundschaftsspiel","Pokalspiel","Sonstige"]);
export function leaguesFor(qualification){return qualification==="Herren"?senior:qualification==="Jugend"?youth:[];}
