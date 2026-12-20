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
  fahrrad: [
    '„Halt, allgemeine Sattel- und Gepäckträgerkontrolle! Ihr {vehicle} glüht ja fast – wo brennt’s denn, {name}?!“',
    '„Absteigen bitte! Kein Rücklicht, kein Klingel-Test, aber verdächtig viel Tempo durch die Fußgängerzone – erklären Sie sich, {name}!“',
    '„Fahrrad-Streife München! Warum hängt Ihr Gepäckkorb auf Ihrem {vehicle} so schief nach links? Was transportieren Sie da?!“',
    '„Servus {name}! Haben Sie einen gültigen Fahrrad-Führerschein? Nein? Dann zumindest eine verdammt gute Ausrede für diesen Drift!“',
    '„Lichtkontrolle! Bei Ihrem {vehicle} flackert vorne nur ein Handy-Display – und warum riecht der Lenkerkorb nach heißem Leberkas?“',
    '„Stopp! Gerade haben Sie drei Oma-Rollatoren rechts im Slalom überholt – wohin so stürmisch, {name}?“',
  ],
  go_kart: [
    '„Halt, kein Straßenzulassungs-Kennzeichen am offenen Rohrrahmen! Warum brettern Sie mit Ihrem {vehicle} quer über den Ring, {name}?!“',
    '„Moment mal! Ein {vehicle} gehört auf die Kartbahn und nicht auf den Mittleren Ring – und was klappert da im Gitterkorb?!“',
    '„Großalarm wegen Lärmbelästigung! Der Zweitakter Ihres {vehicle} weckt halb Sendling – Ihre Erklärung bitte, {name}!“',
    '„Stehenbleiben! Fehlendes Dach, keine Blinker, keine Warnweste – fahren Sie gerade für den Grand Prix von München vor, {name}?“',
    '„Servus! Unser Blitzer konnte Ihr tiefes {vehicle} kaum erfassen – nur eine Rauchwolke und zwei grüne Hütchen flogen vorbei!“',
    '„Allgemeine Spaßmobil-Kontrolle! Wie erklären Sie sich 72 km/h in einer 30er-Zone auf einem Rasenmäher-Chassis, {name}?“',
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
      : vehicleId === 'fahrrad'
        ? QUESTIONS_BY_TYPE.fahrrad
        : vehicleId === 'go_kart'
          ? QUESTIONS_BY_TYPE.go_kart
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
