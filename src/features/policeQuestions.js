// Project Love Fighter v1.2 – Varied Munich Police Control Questions (no immediate repeats)

const QUESTIONS_BY_TYPE = {
  foot: [
    '„Halt, allgemeine Personen- und Taschenkontrolle! Warum sprinten Sie hier so verdächtig über die Kreuzung, {name}?!“',
    '„Servus, Polizei! Warum tragen Sie mitten in der Nacht eine Sonnenbrille und rennen wie vor einem Ladendetektiv weg, {name}?“',
    '„Stehenbleiben! An der Ecke Sendlinger Tor hat ein Zeuge jemanden gesehen, der exakt so verschmitzt grinst wie Sie, {name}!“',
    '„Moment mal, {name} – was klappert denn da so verdächtig schwer in Ihrem Rucksack? Etwa Schwarzgeld oder nur Tupperware?“',
    '„Fußgänger-Sonderkontrolle! Sie sind gerade bei Gelb-Dunkelrot noch über die Trambahnschienen gehechtet – Eile oder schlechtes Gewissen?“',
    '„Guten Abend, {name}! Wo geht’s denn in dem Tempo hin? Unsere Nachtstreife vermisst noch ein paar ehrliche Auskünfte!“',
  ],
  utility: [
    '„Halt, Lkw- und Ladungskontrolle! Was transportieren Sie da hinten in Ihrem {vehicle}, {name}?!“',
    '„Servus {name}! Ihr {vehicle} hängt verdächtig tief in den Federn – bitte einmal die Ladefläche öffnen!“',
    '„Allgemeine Schwerlast-Kontrolle! Ihr {vehicle} brummt durch die ruhige 30er-Zone – Ihre Erklärung bitte!“',
    '„Moment mal! Ein {vehicle} direkt vor dem Juwelier mit laufendem Motor? Papiere und Frachtbrief, {name}!“',
  ],
  car: [
    '„Allgemeine Verkehrskontrolle, Führerschein und Fahrzeugpapiere! Warum brettern Sie mit Ihrem {vehicle} so durch die Zone – und warum hängt der Kofferraum verdächtig tief?!“',
    '„Servus {name}! Ist die Blinkerflüssigkeit leer oder warum haben Sie eben drei Spuren ohne ein einziges Signal gekreuzt?“',
    '„Nachtkontrolle! Der Subwoofer Ihres {vehicle} hat gerade zwei Blumenkästen am Straßenrand vibrieren lassen – was ist da los?!“',
    '„Guten Abend! Warndreieck, Verbandskasten und Ihre ehrlichste Ausrede bitte – unser Radar hat Ihr {vehicle} auf dem Ring angeblitzt!“',
    '„Moment mal, {name}! Ihre Umweltplakette klebt schief, der Kofferraum riecht intensiv nach frischen Pastéis – schmuggeln Sie etwa Gebäck?!“',
    '„Stopp, Polizei! Haben Sie bemerkt, dass Ihr {vehicle} gerade rückwärts aus einer Einbahnstraße geschossen ist? Erklären Sie mir das!“',
  ],
};

let lastQuestionText = '';

export function pickPoliceQuestion(vehicleId, vehicleName, playerName) {
  const bucket =
    vehicleId === 'foot'
      ? QUESTIONS_BY_TYPE.foot
      : vehicleId === 'mercedes_lp608' || vehicleId === 'suzuki_carry'
        ? QUESTIONS_BY_TYPE.utility
        : QUESTIONS_BY_TYPE.car;

  const candidates = bucket.filter((q) => {
    const rendered = q.replaceAll('{vehicle}', vehicleName).replaceAll('{name}', playerName);
    return rendered !== lastQuestionText;
  });
  const pool = candidates.length > 0 ? candidates : bucket;
  const raw = pool[Math.floor(Math.random() * pool.length)];
  const finalQ = raw.replaceAll('{vehicle}', vehicleName).replaceAll('{name}', playerName);
  lastQuestionText = finalQ;
  return finalQ;
}
