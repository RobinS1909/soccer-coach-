// Mitgelieferter Grundstock an Mannschafts-Übungen (nur lesbar, für Einheiten kopierbar).
// Eigene Übungen legt jedes Trainerteam in der App an (Tabelle tz_uebung).
export const SCHWERPUNKTE = ['Aufwärmen', 'Technik', 'Passspiel', 'Torschuss', 'Zweikampf', 'Spielform', 'Koordination', 'Athletik', 'Torwart', 'Abschluss'];

export const GRUNDSTOCK = [
  ['Aufwärmen', 'Ballgewöhnung im Quadrat', 10, 'Hütchen, 1 Ball pro Spieler', 'Alle dribbeln im 20×20-Feld. Auf Zuruf: Sohle, Innenseite, Außenseite, Richtungswechsel, Tempo.'],
  ['Aufwärmen', 'Fangspiel mit Ball', 8, 'Leibchen, Bälle', 'Zwei Fänger mit Leibchen, alle anderen dribbeln. Wer abgeschlagen wird, wird Fänger.'],
  ['Koordination', 'Koordinationsleiter + Pass', 12, 'Leiter, Hütchen, Bälle', 'Leiter durchlaufen (verschiedene Schrittfolgen), danach Pass zum Partner und Position wechseln.'],
  ['Passspiel', 'Passdreieck mit Nachlaufen', 15, '3 Hütchen, 2 Bälle', 'Dreieck mit 8 m Abstand. Pass spielen, dem Ball nachlaufen. Varianten: direkt, mit Annahme in den Raum, schwacher Fuß.'],
  ['Passspiel', 'Rondo 4 gegen 1', 12, 'Hütchen, Leibchen', '4 außen halten den Ball gegen 1 in der Mitte. Fehler oder Ballverlust: Wechsel in die Mitte.'],
  ['Passspiel', 'Spiel über den Dritten', 15, 'Hütchen, Bälle', 'A passt zu B, B klatscht zu C, C spielt den laufenden A an. Laufwege und Timing betonen.'],
  ['Technik', 'Dribbel-Parcours mit Finte', 12, 'Stangen, Hütchen', 'Slalom durch Stangen, am Ende Finte gegen Hütchen-Verteidiger und Pass in Minitor.'],
  ['Technik', 'Ballannahme in die Bewegung', 12, 'Bälle, Hütchentore', 'Zuspiel vom Partner, Annahme mit der ersten Berührung durch ein Hütchentor links oder rechts.'],
  ['Torschuss', 'Torschuss nach Doppelpass', 15, 'Tor, Hütchen, Bälle', 'Doppelpass mit Wandspieler an der Strafraumgrenze, Abschluss mit maximal zwei Kontakten.'],
  ['Torschuss', 'Flanke und Abschluss', 15, 'Tor, Bälle', 'Flügelspieler dribbelt bis zur Grundlinie und flankt, zwei Stürmer laufen erster und zweiter Pfosten an.'],
  ['Zweikampf', '1 gegen 1 auf Minitore', 12, 'Minitore, Bälle', 'Paarweise auf kleinem Feld. Angreifer will durchdribbeln, Verteidiger stellt seitlich und lenkt nach außen.'],
  ['Zweikampf', '2 gegen 1 Überzahl ausspielen', 15, 'Tor, Hütchen', 'Zwei Angreifer gegen einen Verteidiger. Ziel: Verteidiger binden, im richtigen Moment abspielen.'],
  ['Spielform', 'Umschaltspiel 4 gegen 4', 15, 'Minitore, Leibchen', 'Nach Ballgewinn sofort auf das Konter-Tor spielen. Nach Ballverlust sofort Pressing (5 Sekunden).'],
  ['Spielform', 'Abschlussspiel', 20, 'Tore, Leibchen', 'Freies Spiel auf zwei Tore. Coaching nur zum Tagesschwerpunkt.'],
  ['Athletik', 'Sprint-Staffel mit Ball', 10, 'Hütchen, Bälle', 'Staffel über 15 m, Ball am Fuß um das Wendehütchen und zurück. Pausen einhalten.'],
  ['Torwart', 'Torwart: Fangen und Abrollen', 15, 'Bälle, Tor', 'Schüsse aus verschiedenen Winkeln, sicher fangen, schnell abrollen auf Mitspieler im Hütchentor.'],
  ['Abschluss', 'Auslaufen und Dehnen', 8, '—', 'Lockeres Traben, danach Dehnen der großen Muskelgruppen. Kurze Besprechung der Einheit.'],
].map(([schwerpunkt, titel, minuten, material, beschreibung], i) => ({ id: 'g' + (i + 1), mannschaft_id: null, grundstock: true, schwerpunkt, titel, minuten, material, beschreibung, video: '' }));
