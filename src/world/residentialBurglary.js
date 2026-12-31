// Project Love Fighter v2.9.0 – Residential House Burglary Registry, Coastal Bungalows & Doorway Modal
// Standalone module: deterministic decorative-house discovery, Algarve coastal bungalows,
// rotating burglary modes, verified weapon Easter-Egg loot, subtle roof entry badge & Pop-Art doorway modal.

const INK = '#090d16';
const TILE = 140;
const HOUSE_COOLDOWN_MONTHS = 3;

const RESERVED_HOUSE_TILES = new Set([
  '24,5',
  '22,10',
  '4,9',
  '19,1',
  '24,4',
  '1,5',
  '19,2',
  '30,9',
  '30,10',
  '4,8',
  '1,7',
  '24,6',
  '13,18',
  '14,18',
  '22,18',
  '23,18',
  '24,18',
  '25,18',
  '26,18',
  '27,18',
  '28,18',
]);

const ROAD_CHARS = new Set(['#', 'H', '=', 'U', 'A']);

export const HOUSE_BURGLARY_MODES = ['stealth_cones', 'apartment_search', 'sokoban_heist'];

export const HOUSE_BURGLARY_MODE_META = {
  stealth_cones: {
    id: 'stealth_cones',
    icon: '🕶️',
    label: 'Schleich-Beutezug',
    badgeText: '🕶️ Schleich-Beutezug',
    shortLabel: 'Schleichen',
    desc: 'Weiche den Sichtkegeln der Bewohner aus und räume lautlos ab.',
    bg: '#1e293b',
    accent: '#38bdf8',
    text: '#e0f2fe',
  },
  apartment_search: {
    id: 'apartment_search',
    icon: '🔦',
    label: 'Versteck-Filzen',
    badgeText: '🔦 Versteck-Filzen',
    shortLabel: 'Filzen',
    desc: 'Durchsuche Kommoden, Sofaritzen & Keksdosen mit der Taschenlampe.',
    bg: '#422006',
    accent: '#facc15',
    text: '#fef9c3',
  },
  sokoban_heist: {
    id: 'sokoban_heist',
    icon: '📦',
    label: 'Möbel- & Tresor-Schieben',
    badgeText: '📦 Möbel- & Tresor-Schieben',
    shortLabel: 'Schieben',
    desc: 'Schiebe Kommoden beiseite und knacke den Weg zum geheimen Tresor frei.',
    bg: '#312e81',
    accent: '#c084fc',
    text: '#f3e8ff',
  },
};

// Verified clear Algarve tiles directly north of coastal road y=19.
// Checked against ALL named buildings (ee, EXPANSION_BUILDINGS, ENDBOSS_BUILDINGS,
// NEW_THEMED_SHOP_BUILDINGS, strand_waffen), bridges (x=5, 25), Chiringuito (15.2), and palm clusters.
export const COASTAL_BUNGALOW_TILES = [
  { x: 11, y: 18 },
  { x: 16, y: 18 },
  { x: 20, y: 18 },
];

const COASTAL_BUNGALOW_STYLES = [
  {
    roof: '#ea580c',
    roofShade: '#c2410c',
    roofLight: '#fb923c',
    wall: '#fffbeb',
    wallShade: '#fde68a',
    trim: '#0284c7',
    awningA: '#f43f5e',
    awningB: '#fffbeb',
    door: '#0ea5e9',
    flower: '#ec4899',
  },
  {
    roof: '#0d9488',
    roofShade: '#0f766e',
    roofLight: '#2dd4bf',
    wall: '#f8fafc',
    wallShade: '#e2e8f0',
    trim: '#f59e0b',
    awningA: '#0ea5e9',
    awningB: '#fef9c3',
    door: '#ea580c',
    flower: '#db2777',
  },
  {
    roof: '#e11d48',
    roofShade: '#be123c',
    roofLight: '#fb7185',
    wall: '#fefce8',
    wallShade: '#fef08a',
    trim: '#0d9488',
    awningA: '#f59e0b',
    awningB: '#ffffff',
    door: '#0f766e',
    flower: '#a855f7',
  },
];

const APARTMENT_LAYOUTS = {
  munich_t1: [
    { id: 'wg_chaos', name: 'WG-Flur & Getränkekisten-Labyrinth' },
    { id: 'altbau_schlauch', name: 'Enger Altbau-Schlauch mit Dielenknarren' },
    { id: 'keller_studio', name: 'Vollgestelltes Souterrain-Studio' },
  ],
  munich_t2: [
    { id: 'altbau_saloon', name: 'Stuck-Saloon mit Parkett & Flügeltür' },
    { id: 'maisonette_eck', name: 'Zweigeschossige Eck-Maisonette' },
    { id: 'balkon_suite', name: 'Schwabinger Lichtdurchflut-Suite' },
  ],
  munich_t3: [
    { id: 'villa_penthouse', name: 'Marmor-Penthouse mit Panoramaterrasse' },
    { id: 'protz_villa', name: 'Design-Villa mit begehbarem Tresorraum' },
    { id: 'sammler_loft', name: 'Kuratoren-Loft mit Alarmanlagen-Eck' },
  ],
  heidelberg: [
    { id: 'fachwerk_erker', name: 'Verwinkeltes Fachwerk-Erkerzimmer' },
    { id: 'turmzimmer', name: 'Altstadt-Turmzimmer mit Bücherwand' },
  ],
  deggendorf_wald: [
    { id: 'jaeger_huette', name: 'Rustikale Jagdstube mit Gewehrschrank' },
    { id: 'holz_stadel', name: 'Knarrige Blockhütte mit Kachelofen' },
  ],
  algarve: [
    { id: 'strand_bungalow', name: 'Sonniger Küsten-Bungalow mit Patio' },
    { id: 'azulejo_casa', name: 'Azulejo-Casa mit Hängematte & Safe' },
  ],
};

// 36 humorous, clean, named German addresses & residents (no "Papa", "Onkel", or insulting real-person nicknames).
const HOUSE_PROFILES = {
  munich_t1: [
    {
      name: 'WG „Zur Pfandpyramide“',
      shortLabel: 'Pfand-WG',
      resident: 'Jan-Lukas, Torben & Merle',
      residentBio: 'Vier Jahre Studium, 480 leere Club-Mate-Flaschen und ein WG-Putzplan aus dem Jahr 2022.',
      easterEggRumor: 'Angeblich steckt im leeren Kasten unterm Sofa mehr als nur Pfand.',
      emoji: '🧃',
      color: '#10b981',
    },
    {
      name: 'Souterrain von Hausmeister Grantler',
      shortLabel: 'Hausmeister-Eck',
      resident: 'Erwin Grantler',
      residentBio: 'Kennt jedes Kennzeichen in der Straße und trägt selbst im Juli eine Strickjacke.',
      easterEggRumor: 'Er hütet eine uralte Keksdose, die definitiv keine Kekse enthält.',
      emoji: '🔑',
      color: '#64748b',
    },
    {
      name: 'Altbau-Kemenate von Oma Liesl',
      shortLabel: 'Oma Liesl',
      resident: 'Liesl Hinteregger',
      residentBio: 'Strickt Schals schneller als der Blitz und schlägt Einbrecher notfalls mit der Lederhandtasche.',
      easterEggRumor: 'In ihrer schweren Kommode schlummert angeblich ein legendäres Erbstück.',
      emoji: '👵',
      color: '#ec4899',
    },
    {
      name: 'Dachbude von Vinyl-Schorsch',
      shortLabel: 'Vinyl-Schorsch',
      resident: 'Schorsch Huber',
      residentBio: 'Besitzt 3.000 Schallplatten, aber keinen einzigen passenden Untersetzer.',
      easterEggRumor: 'Hinter den Italo-Disco-Scheiben soll ein geheimer Umschlag kleben.',
      emoji: '📀',
      color: '#8b5cf6',
    },
    {
      name: 'Bastler-Wohnung von Dieter K.',
      shortLabel: 'Modellbahn-Dieter',
      resident: 'Dieter K.',
      residentBio: 'Baut München-Hbf in 1:87 nach – inklusive winziger Baustellen-Staus.',
      easterEggRumor: 'Im Tunnel unter der Modelleisenbahn blinkt etwas Verdächtiges.',
      emoji: '🚂',
      color: '#0284c7',
    },
    {
      name: 'Retro-Bude von Strick-Gerti',
      shortLabel: 'Strick-Gerti',
      resident: 'Gertrud „Gerti“ Brandl',
      residentBio: 'Sammelt Sammeltassen, Topfpflanzen und erstaunlich präzisen Stadtteil-Tratsch.',
      easterEggRumor: 'Zwischen den Wolleknäueln versteckt sich gern steuerfreies Notgeld.',
      emoji: '🧶',
      color: '#d97706',
    },
    {
      name: 'Mini-Studio von Lisa-Sophie',
      shortLabel: 'Matcha-Studio',
      resident: 'Lisa-Sophie M.',
      residentBio: 'Fotografiert morgens ihren Hafer-Cappuccino aus neun verschiedenen Winkeln.',
      easterEggRumor: 'In der Ringlicht-Tasche liegt mehr als nur ein Ladekabel.',
      emoji: '📸',
      color: '#f43f5e',
    },
    {
      name: 'Keller-Atelier von Sprüher-Fabi',
      shortLabel: 'Fabi-Atelier',
      resident: 'Fabian „Fabi“ Korn',
      residentBio: 'Mischt Neonfarben in Einmachgläsern und schwört, dass alles „Pop-Art“ ist.',
      easterEggRumor: 'Neben den Farbdosen soll ein alter Markierer mit Spezial-Aufsatz liegen.',
      emoji: '🎨',
      color: '#06b6d4',
    },
    {
      name: 'Parterre-Wohnung von Tauben-Hanni',
      shortLabel: 'Tauben-Hanni',
      resident: 'Hannelore „Hanni“ Weber',
      residentBio: 'Füttert das halbe Viertel durchs Küchenfenster und nennt jeden Vogel beim Vornamen.',
      easterEggRumor: 'Im Küchenschrank soll eine alte Retro-Sammlung verstauben.',
      emoji: '🕊️',
      color: '#14b8a6',
    },
    {
      name: 'Musiker-Bude von Trompeten-Benni',
      shortLabel: 'Benni-Bude',
      resident: 'Benjamin „Benni“ Haas',
      residentBio: 'Übt sonntags um 08:15 Uhr Balkan-Brass – die Nachbarn danken es still.',
      easterEggRumor: 'Im Instrumentenkoffer klimpert nicht nur Messing.',
      emoji: '🎺',
      color: '#f97316',
    },
  ],
  munich_t2: [
    {
      name: 'Stadthaus von Oberstudienrat Grantlhuber',
      shortLabel: 'Grantlhuber',
      resident: 'OStR Alois Grantlhuber',
      residentBio: 'Korrigiert sogar Einkaufszettel mit rotem Filzstift und benotet Nachbarn nach Parkstil.',
      easterEggRumor: 'In der obersten Schreibtischschublade ruht eine pikante Überraschung.',
      emoji: '📐',
      color: '#2563eb',
    },
    {
      name: 'Altbau-Etage von Opernsängerin Frau Stimme',
      shortLabel: 'Frau Stimme',
      resident: 'Isolde Stimme',
      residentBio: 'Singt das hohe C so laut, dass in der Küche regelmäßig die Weingläser vibrieren.',
      easterEggRumor: 'Im Garderoben-Spiegelkasten soll edles Besteck – oder Schärferes – hängen.',
      emoji: '🎭',
      color: '#be123c',
    },
    {
      name: 'Gründerzeit-Loft von Start-up-Sören',
      shortLabel: 'Start-up-Sören',
      resident: 'Sören B.',
      residentBio: 'Pitcht „disruptive B2B-Hafermilch auf Blockchain-Basis“ sogar beim Bäcker.',
      easterEggRumor: 'Hinter dem Whiteboard hängen angeblich brisante Investoren-Akten.',
      emoji: '💼',
      color: '#0d9488',
    },
    {
      name: 'Maisonette von Sommelier Graf Cork',
      shortLabel: 'Graf Cork',
      resident: 'Philipp Graf',
      residentBio: 'Schmeckt aus jedem Mineralwasser „eine leicht erdige Hanglage mit Abgang“ heraus.',
      easterEggRumor: 'Im Klimaschrank hinter dem Jahrgangs-Sekt blinkt ein kleiner Safe.',
      emoji: '🍷',
      color: '#7e22ce',
    },
    {
      name: 'Jugendstil-Wohnung von Steuerberater Pfennig',
      shortLabel: 'Steuer-Pfennig',
      resident: 'Wolfgang Pfennig',
      residentBio: 'Hält jeden Kassenzettel seit 1998 in streng alphabetischen Leitz-Ordnern bereit.',
      easterEggRumor: 'Einer seiner blauen Ordner enthält pures Kompromat!',
      emoji: '📂',
      color: '#475569',
    },
    {
      name: 'Galerie-Etage von Baronin Beatrice',
      shortLabel: 'Baronin Beatrice',
      resident: 'Beatrice von Poodle',
      residentBio: 'Ihr Zwergpudel trägt eine Kaschmirweste und besitzt ein eigenes Tagesbett.',
      easterEggRumor: 'Unter dem Samtkissen des Pudels lagert angeblich glänzendes Spielzeug.',
      emoji: '🐩',
      color: '#db2777',
    },
    {
      name: 'Balkon-Wohnung von Chili-Korbinian',
      shortLabel: 'Chili-Korbinian',
      resident: 'Korbinian „Kori“ Rauch',
      residentBio: 'Züchtet auf dem Südbalkon Schoten, die laut Nachbarn unter das Sprengstoffgesetz fallen.',
      easterEggRumor: 'Im Gewächshaus-Regal steht ein richtig heißes Gerät.',
      emoji: '🌶️',
      color: '#dc2626',
    },
    {
      name: 'Stadt-Chalet von Hobby-Magier Zappo',
      shortLabel: 'Magier Zappo',
      resident: 'Markus „Zappo“ Zander',
      residentBio: 'Lässt Münzen verschwinden – manchmal leider auch das Wechselgeld seiner Gäste.',
      easterEggRumor: 'Im doppelten Boden seines Zylinders schlummern seltene Kugeln.',
      emoji: '🎩',
      color: '#4f46e5',
    },
  ],
  munich_t3: [
    {
      name: 'Penthouse von Krypto-Kevin',
      shortLabel: 'Krypto-Kevin',
      resident: 'Kevin „HODL“ K.',
      residentBio: 'Hat drei Monitore für Kerzencharts, ein Gold-Mousepad und vergisst oft den Kühlschrank.',
      easterEggRumor: 'Im Geheim-Safe neben dem Ledger soll teures Hightech-Spielzeug liegen!',
      emoji: '🪙',
      color: '#eab308',
    },
    {
      name: 'Protz-Villa von Dr. Weiß',
      shortLabel: 'Villa Dr. Weiß',
      resident: 'Dr. med. dent. Maximilian Weiß',
      residentBio: 'Seine Veneers strahlen heller als die Straßenlaternen vor der eigenen Einfahrt.',
      easterEggRumor: 'Unter dem Zahnarzt-Kopfkissen ruht garantiert kein Milchzahn.',
      emoji: '🦷',
      color: '#0ea5e9',
    },
    {
      name: 'Goldstück-Loft von Coach-Chantal',
      shortLabel: 'Coach-Chantal',
      resident: 'Chantal „Mindset“ S.',
      residentBio: 'Verkauft 4.000-€-Morgenroutinen: „Erst Eisbad, dann 10x manifesteren!“',
      easterEggRumor: 'Hinter der Motivations-Leinwand versteckt sich ein üppiger Notgroschen.',
      emoji: '💎',
      color: '#ec4899',
    },
    {
      name: 'Sammler-Residenz von Galerie-Gustav',
      shortLabel: 'Galerie-Gustav',
      resident: 'Gustav von Rahmen',
      residentBio: 'Kauft Bilder, die wie versehentlich umgekippte Farbtöpfe aussehen – für sechsstellige Summen.',
      easterEggRumor: 'Über seinem Kamin hängt eine echte, rasiermesserscharfe Rarität.',
      emoji: '🖼️',
      color: '#9333ea',
    },
    {
      name: 'Tech-Villa von Drohnen-Dorian',
      shortLabel: 'Drohnen-Dorian',
      resident: 'Dorian „Beta“ V.',
      residentBio: 'Öffnet sogar die Butterdose per Sprachbefehl und testet Prototypen im Garten.',
      easterEggRumor: 'In seinem Keller-Labor brummt etwas Elektrisches auf höchster Stufe.',
      emoji: '🛸',
      color: '#06b6d4',
    },
    {
      name: 'Palais von Champagner-Cordula',
      shortLabel: 'Cordula-Palais',
      resident: 'Cordula von Blubber',
      residentBio: 'Veranstaltet jeden Donnerstag einen „kleinen Sektempfang“ mit 60 Gästen.',
      easterEggRumor: 'Im begehbaren Schrank soll ein legendärer Retro-Schatz warten.',
      emoji: '🥂',
      color: '#f59e0b',
    },
  ],
  heidelberg: [
    {
      name: 'Neckar-Erker von Privatdozentin Dr. Buch',
      shortLabel: 'Dr. Buch',
      resident: 'Dr. Klara Buch',
      residentBio: 'Zitiert Kant im Schlaf und hat selbst ihren Toaster nach Kapiteln sortiert.',
      easterEggRumor: 'Zwischen Band 4 und 5 einer Enzyklopädie klemmt ein geheimer Fund.',
      emoji: '📚',
      color: '#7c3aed',
    },
    {
      name: 'Fachwerk-Häuschen von Wein-Willy',
      shortLabel: 'Wein-Willy',
      resident: 'Wilhelm „Willy“ Traube',
      residentBio: 'Prüft jeden Abend persönlich, ob der Riesling noch ausreichend gekühlt ist.',
      easterEggRumor: 'Im Gewölbekeller soll eine schicke Keksdose voller Scheine ruhen.',
      emoji: '🍇',
      color: '#be123c',
    },
    {
      name: 'Turmzimmer von Schach-Egon',
      shortLabel: 'Schach-Egon',
      resident: 'Egon Springer',
      residentBio: 'Denkt immer sieben Züge voraus – außer beim Einkaufen im Supermarkt.',
      easterEggRumor: 'Unter dem Dame-Brett verbirgt sich ein kleiner Geheim-Schatz.',
      emoji: '♟️',
      color: '#334155',
    },
  ],
  deggendorf_wald: [
    {
      name: 'Jäger-Häusl von Förster Sepp',
      shortLabel: 'Förster Sepp',
      resident: 'Sepp Tanner',
      residentBio: 'Kennt jeden Hirsch im Bayerischen Wald beim Spitznamen und schwört auf Gummistiefel.',
      easterEggRumor: 'Sein alter Gewehrschrank quietscht verdächtig verlockend.',
      emoji: '🦌',
      color: '#15803d',
    },
    {
      name: 'Blockhütte von Schnitz-Xaver',
      shortLabel: 'Schnitz-Xaver',
      resident: 'Xaver Holzmann',
      residentBio: 'Schnitzt Gartenzwerge mit verblüffend strengem Gesichtsausdruck aus Zirbenholz.',
      easterEggRumor: 'In der großen Werkbank liegt ein mächtiger Holz-Klassiker bereit.',
      emoji: '🪵',
      color: '#b45309',
    },
    {
      name: 'Holzhof von Sägewerk-Bertl',
      shortLabel: 'Sägewerk-Bertl',
      resident: 'Bertl „Hobel“ Gruber',
      residentBio: 'Trägt Späne im Bart wie einen Orden und startet die Kreissäge vor dem ersten Kaffee.',
      easterEggRumor: 'Hinter den Stapeln Fichtenholz steht eine stabile Metallkiste.',
      emoji: '🪚',
      color: '#92400e',
    },
    {
      name: 'Moos-Stüberl von Kräuter-Resi',
      shortLabel: 'Kräuter-Resi',
      resident: 'Resi Moosleitner',
      residentBio: 'Hat gegen jeden Kater, jeden Streit und jede Grippe einen geheimen Waldkräuter-Tee.',
      easterEggRumor: 'Im Dachboden trocknen nicht nur Kamille und Pfefferminze.',
      emoji: '🌿',
      color: '#059669',
    },
    {
      name: 'Forst-Kammer von Pilz-Pauli',
      shortLabel: 'Pilz-Pauli',
      resident: 'Paul „Steinpilz“ Berger',
      residentBio: 'Hütet seine Steinpilz-Koordinaten strenger als ein Schweizer Bankgeheimnis.',
      easterEggRumor: 'Seine Schatzkarte liegt vermutlich genau unter dem Küchentisch.',
      emoji: '🍄',
      color: '#c2410c',
    },
    {
      name: 'Imker-Hüttn von Honig-Hannes',
      shortLabel: 'Honig-Hannes',
      resident: 'Hannes Wabner',
      residentBio: 'Redet mit seinen Bienen in tiefstem Niederbayerisch und hat immer klebrige Türgriffe.',
      easterEggRumor: 'Im alten Honig-Eimer klappert mehr als nur Wachs.',
      emoji: '🍯',
      color: '#ca8a04',
    },
  ],
  algarve: [
    {
      name: 'Casa Sangria am Strand',
      shortLabel: 'Casa Sangria',
      resident: 'Senhor António & Papagei Coco',
      residentBio: 'Servierte früher Strand-Cocktails – heute quatscht sein Papagei jedes Geheimnis aus.',
      easterEggRumor: 'Vorsicht vor Coco! Aber im Patio-Schrank wartet angeblich ein Urlaubs-Schatz.',
      emoji: '🦜',
      color: '#ea580c',
    },
    {
      name: 'Villa Azulejo',
      shortLabel: 'Villa Azulejo',
      resident: 'Architektin Sofia Mendes',
      residentBio: 'Weiße Wände, blaue Kacheln und ein Design-Safe, der wunderbar nach Meersalz riecht.',
      easterEggRumor: 'Hinter der türkisen Mosaikwand glitzert es nicht nur nach Sonne.',
      emoji: '🏖️',
      color: '#0d9488',
    },
    {
      name: 'Bungalow „Onda Azul“',
      shortLabel: 'Onda Azul',
      resident: 'Surf-Legende Tiago Rocha',
      residentBio: 'Wachst drei Surfbretter täglich und lässt die Terrassentür meistens auf Kipp.',
      easterEggRumor: 'Im Strand-Spind neben den Neoprenanzügen soll richtig heißes Gerät liegen.',
      emoji: '🏄',
      color: '#e11d48',
    },
  ],
};

// ONLY verified weapon IDs from src/features/weaponsCatalog.js (FULL_WEAPON_ORDER)
const VERIFIED_WEAPON_IDS = new Set([
  'pump_schrotflinte',
  'verbogene_schrotflinte',
  'jagd_schrotflinte',
  'katana',
  'handtasche',
  'nudelholz',
  'gehstock',
  'klappstuhl',
  'holzhammer',
  'taser',
  'dual_pistols',
  'uzi',
  'schalldaempfer_pistol',
  'tommy_gun',
  'flammenwerfer',
  'minigun',
  'railgun',
  'rpg',
  'schlagring',
  'paintball',
  'pistole',
  'sturmgewehr',
  'gewehr',
]);

const WEAPON_DISPLAY_NAMES = {
  pump_schrotflinte: 'Pump-Schrotflinte',
  verbogene_schrotflinte: 'Verbogene Schrotflinte',
  jagd_schrotflinte: 'Jagd-Schrotflinte',
  katana: 'Hattori-Hanzo-Katana',
  handtasche: 'Schwere Leder-Handtasche',
  nudelholz: 'Omas Eichen-Nudelholz',
  gehstock: 'Stahl-Gehstock „Kniebrecher“',
  klappstuhl: 'WWE-Stahlklappstuhl',
  holzhammer: 'Riesen-Holzhammer „Bonk 3000“',
  taser: 'Hochspannungs-Elektro-Taser',
  dual_pistols: 'Dual-Desert-Pistolen',
  uzi: 'Kompakt-Uzi „Sendling Spray“',
  schalldaempfer_pistol: 'Baba-Yaga Taktik-Pistole',
  tommy_gun: 'Al-Capone Tommy-Gun',
  flammenwerfer: 'Strand-Flammenwerfer „BBQ Deluxe“',
  minigun: 'Rotations-Minigun „Brzzt-9000“',
  railgun: 'Elektromagnet-Railgun „TUM-Prototyp“',
  rpg: 'Panzerfaust RPG-7',
  schlagring: 'Messing-Schlagring',
  paintball: 'Paintball-Markierer',
  pistole: 'Pistole',
  sturmgewehr: 'Sturmgewehr',
  gewehr: 'Scharfschützen-Gewehr',
};

const DIRT_DOSSIER_TEMPLATES = [
  {
    id: 'house_dirt_steuer',
    title: 'Geheime Steuer-CD (Kellerfund)',
    target: 'Polizei / Finanzamt',
    targetId: 'polizei',
    emoji: '💿',
    summary: 'Fein beschriftete CD mit der Aufschrift „Urlaubsfotos 2019 – NICHT ÖFFNEN“. Ideal als Druckmittel!',
  },
  {
    id: 'house_dirt_parken',
    title: 'Blitzer-Foto in Flamingo-Badehose',
    target: 'Kommissar Obermeier',
    targetId: 'polizei',
    emoji: '📸',
    summary: 'Verblüffend scharf gestochenes Polaroid – sorgt auf dem Revier garantiert für peinliches Schweigen.',
  },
  {
    id: 'house_dirt_kredit',
    title: 'Schwarzes Quittungsbuch „Espresso Spezial“',
    target: 'Großbank / Kredithai',
    targetId: 'bank',
    emoji: '📒',
    summary: 'Interessante Randnotizen zu dubiosen Trinkgeldern und nächtlichen Überweisungen.',
  },
  {
    id: 'house_dirt_diploma',
    title: 'Kopie einer „leicht korrigierten“ Klausur',
    target: 'TUM / Schickeria',
    targetId: 'tum',
    emoji: '📄',
    summary: 'Aus einer 4,0 wurde mit sehr viel Tipp-Ex eine 1,0 – wertvolle Akte für Verhandlungen!',
  },
];

// ---------------------------------------------------------------------------
// Deterministic Helpers (matching src/legacyGame.js)
// ---------------------------------------------------------------------------

function hashOd(x, y, seed = 0) {
  const raw = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return raw - Math.floor(raw);
}

function getTileChar(mapGrid, x, y) {
  if (!Array.isArray(mapGrid) || y < 0 || y >= mapGrid.length) return '.';
  const row = mapGrid[y];
  if (!row || x < 0 || x >= row.length) return '.';
  return row[x] ?? '.';
}

function isRoadTile(mapGrid, x, y) {
  return ROAD_CHARS.has(getTileChar(mapGrid, x, y));
}

function hasNamedBuildingAt(namedBuildings, x, y) {
  if (!Array.isArray(namedBuildings)) return false;
  return namedBuildings.some((b) => b && b.tileX === x && b.tileY === y);
}

function isCoastalBungalowClear(tile, namedBuildings) {
  if (!Array.isArray(namedBuildings)) return true;
  return !namedBuildings.some(
    (b) => b && Math.abs(b.tileX - tile.x) < 1 && Math.abs(b.tileY - tile.y) < 1
  );
}

function findAdjacentRoad(mapGrid, x, y) {
  const dirs = [
    [0, 1],
    [0, -1],
    [-1, 0],
    [1, 0],
  ];
  for (const [dx, dy] of dirs) {
    if (isRoadTile(mapGrid, x + dx, y + dy)) {
      return { x: x + dx, y: y + dy };
    }
  }
  return null;
}

function getRegionForTile(x, y) {
  if (y >= 15) return 'algarve';
  if (x <= 6 && y <= 4) return 'heidelberg';
  if (x >= 28 && y <= 10) return 'deggendorf_wald';
  return 'munich';
}

function pickFrom(list, idx) {
  return list[((idx % list.length) + list.length) % list.length];
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// ---------------------------------------------------------------------------
// 1. Coastal Algarve Pop-Art Bungalows Renderer (140×140 tile space)
// ---------------------------------------------------------------------------

function drawBougainvilleaBush(ctx, x, y, petalColor) {
  ctx.fillStyle = '#16a34a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 8.5, 0, Math.PI * 2);
  ctx.arc(x + 7, y + 2, 6.5, 0, Math.PI * 2);
  ctx.arc(x - 6, y + 3, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = petalColor;
  for (const [ox, oy, r] of [
    [-4, -2, 2.8],
    [2, -4, 3.1],
    [7, 0, 2.6],
    [-1, 3, 2.5],
    [5, 4, 2.3],
  ]) {
    ctx.beginPath();
    ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCoastalBungalowTile(ctx, tileX, tileY, style) {
  const x = tileX * TILE;
  const y = tileY * TILE;
  const cx = x + 70;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Warm Algarve sandstone terrace base
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  rr(ctx, x + 8, y + 14, 124, 118, 16);
  ctx.fill();
  ctx.stroke();

  // Subtle terracotta patio tiles
  ctx.fillStyle = '#fed7aa';
  rr(ctx, x + 16, y + 86, 108, 38, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(194, 65, 12, 0.35)';
  ctx.lineWidth = 1.4;
  for (let gx = x + 32; gx < x + 120; gx += 18) {
    ctx.beginPath();
    ctx.moveTo(gx, y + 87);
    ctx.lineTo(gx, y + 123);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x + 17, y + 105);
  ctx.lineTo(x + 123, y + 105);
  ctx.stroke();

  // Boardwalk stepping stones leading south to road y=19
  ctx.fillStyle = '#d6d3d1';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const [sx, sy] of [
    [cx - 10, y + 122],
    [cx - 10, y + 131],
  ]) {
    rr(ctx, sx, sy, 20, 7, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Drop shadow under bungalow walls
  ctx.fillStyle = 'rgba(9, 13, 22, 0.24)';
  rr(ctx, x + 24, y + 54, 96, 52, 8);
  ctx.fill();

  // Whitewashed Algarve front wall
  ctx.fillStyle = style.wall;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  rr(ctx, x + 20, y + 50, 96, 52, 6);
  ctx.fill();
  ctx.stroke();

  // Subtle warm plaster shade strip on right & bottom
  ctx.fillStyle = style.wallShade;
  ctx.fillRect(x + 22, y + 92, 92, 8);
  ctx.fillRect(x + 102, y + 52, 12, 48);

  // Crisp Azulejo painted trim stripe along plinth
  ctx.fillStyle = style.trim;
  ctx.fillRect(x + 21, y + 94, 94, 6);
  ctx.fillStyle = '#ffffff';
  for (let ax = x + 25; ax < x + 112; ax += 10) {
    ctx.fillRect(ax, y + 96, 4, 2);
  }

  // Arched Algarve wooden door
  ctx.fillStyle = style.door;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 12, y + 101);
  ctx.lineTo(cx - 12, y + 76);
  ctx.arc(cx - 2, y + 76, 10, Math.PI, 0, false);
  ctx.lineTo(cx + 8, y + 101);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Door brass knob
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(cx + 4, y + 88, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Shuttered coastal windows
  for (const wx of [x + 29, x + 85]) {
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    rr(ctx, wx, y + 66, 18, 17, 3);
    ctx.fill();
    ctx.stroke();
    // Window cross pane
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx + 9, y + 67);
    ctx.lineTo(wx + 9, y + 82);
    ctx.moveTo(wx + 1, y + 74.5);
    ctx.lineTo(wx + 17, y + 74.5);
    ctx.stroke();
    // Striped mini window awning
    ctx.fillStyle = style.awningA;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(wx - 2, y + 68);
    ctx.lineTo(wx + 20, y + 68);
    ctx.lineTo(wx + 18, y + 61);
    ctx.lineTo(wx, y + 61);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = style.awningB;
    ctx.fillRect(wx + 5, y + 62, 4, 5);
    ctx.fillRect(wx + 13, y + 62, 3.5, 5);
  }

  // Whitewashed Algarve chimney with terracotta cap
  ctx.fillStyle = style.wall;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  rr(ctx, x + 88, y + 18, 14, 24, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = style.roof;
  rr(ctx, x + 85, y + 15, 20, 6, 2);
  ctx.fill();
  ctx.stroke();

  // Pitched 2.5D Pop-Art tiled roof (terracotta / turquoise / coral)
  ctx.fillStyle = style.roof;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 56);
  ctx.lineTo(x + 30, y + 26);
  ctx.lineTo(x + 106, y + 26);
  ctx.lineTo(x + 124, y + 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper highlight ridge
  ctx.fillStyle = style.roofLight;
  ctx.beginPath();
  ctx.moveTo(x + 28, y + 34);
  ctx.lineTo(x + 33, y + 28);
  ctx.lineTo(x + 103, y + 28);
  ctx.lineTo(x + 108, y + 34);
  ctx.closePath();
  ctx.fill();

  // Scalloped roof tile ribs
  ctx.strokeStyle = style.roofShade;
  ctx.lineWidth = 2;
  for (let rx = x + 28; rx <= x + 108; rx += 12) {
    ctx.beginPath();
    ctx.moveTo(rx, y + 29);
    ctx.lineTo(rx - (rx < cx ? 5 : -5), y + 54);
    ctx.stroke();
  }
  // Roof ridge bar
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x + 30, y + 26);
  ctx.lineTo(x + 106, y + 26);
  ctx.stroke();

  // Bougainvillea bush & terracotta corner planter
  drawBougainvilleaBush(ctx, x + 22, y + 102, style.flower);
  ctx.fillStyle = '#c2410c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  rr(ctx, x + 104, y + 96, 13, 12, 3);
  ctx.fill();
  ctx.stroke();
  // Mini potted palm fronds
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 3.2;
  for (const ang of [-2.4, -1.7, -1.0, -0.5]) {
    ctx.beginPath();
    ctx.moveTo(x + 110.5, y + 96);
    ctx.lineTo(x + 110.5 + Math.cos(ang) * 10, y + 96 + Math.sin(ang) * 10);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawCoastalBungalows(ctx, mapGrid, namedBuildings) {
  if (!ctx) return;
  for (let i = 0; i < COASTAL_BUNGALOW_TILES.length; i++) {
    const tile = COASTAL_BUNGALOW_TILES[i];
    if (!isCoastalBungalowClear(tile, namedBuildings)) continue;
    // Also ensure road adjacency south on y=19 if mapGrid is provided
    if (Array.isArray(mapGrid) && !findAdjacentRoad(mapGrid, tile.x, tile.y)) continue;
    const style = COASTAL_BUNGALOW_STYLES[i % COASTAL_BUNGALOW_STYLES.length];
    drawCoastalBungalowTile(ctx, tile.x, tile.y, style);
  }
}

// ---------------------------------------------------------------------------
// 2. Deterministic Residential House Registry
// ---------------------------------------------------------------------------

function makeHouseObject({ x, y, adjacentRoad, region, tier, profileIndex, seed }) {
  let profilePoolKey = region;
  if (region === 'munich') {
    profilePoolKey = tier === 3 ? 'munich_t3' : tier === 2 ? 'munich_t2' : 'munich_t1';
  }
  const pool = HOUSE_PROFILES[profilePoolKey] || HOUSE_PROFILES.munich_t1;
  const profile = pickFrom(pool, profileIndex);

  const layoutPool = APARTMENT_LAYOUTS[profilePoolKey] || APARTMENT_LAYOUTS.munich_t1;
  const layout = pickFrom(layoutPool, Math.floor(seed * 100) + profileIndex);

  const baseMode = HOUSE_BURGLARY_MODES[Math.floor(seed * 997 + x * 3 + y * 5) % 3];

  const lootTable = {
    1: { min: 140, max: 260 },
    2: { min: 240, max: 420 },
    3: { min: 380, max: 620 },
  };
  const loot = lootTable[tier] || lootTable[1];
  const jitter = Math.round((hashOd(x, y, 71) - 0.5) * 36);

  return {
    houseId: `house_${x}_${y}`,
    tileX: x,
    tileY: y,
    isResidentialHouse: true,
    adjacentRoad,
    region,
    tier,
    name: profile.name,
    shortLabel: profile.shortLabel,
    resident: profile.resident,
    residentBio: profile.residentBio,
    layoutId: layout.id,
    layoutName: layout.name,
    baseMode,
    lootMin: Math.max(120, loot.min + jitter),
    lootMax: Math.max(loot.min + 80, loot.max + jitter),
    easterEggRumor: profile.easterEggRumor,
    emoji: profile.emoji,
    color: profile.color,
  };
}

export function buildResidentialHouseRegistry(mapGrid, namedBuildings, idClearFn) {
  const bpHouses =
    typeof window !== 'undefined' && Array.isArray(window._plfWorld?.blueprint?.residentialHouses)
      ? window._plfWorld.blueprint.residentialHouses
      : null;
  if (bpHouses && bpHouses.length > 0) {
    const counters = { munich_t1: 0, munich_t2: 0, munich_t3: 0, heidelberg: 0, deggendorf_wald: 0, algarve: 0 };
    return bpHouses.map((bph, idx) => {
      const region = bph.region || 'munich';
      const tier = Number(bph.tier) || (region === 'algarve' ? 2 : 1);
      const poolKey = region === 'munich' ? (tier === 3 ? 'munich_t3' : tier === 2 ? 'munich_t2' : 'munich_t1') : region;
      const profileIndex = counters[poolKey]++;
      const tx = Number.isFinite(bph.tileX) ? bph.tileX : Math.floor(bph.doorX ?? bph.wx ?? 10);
      const ty = Number.isFinite(bph.tileY) ? bph.tileY : Math.floor(bph.doorY ?? bph.wy ?? 10);
      const seed = hashOd(tx, ty, 53 + idx);
      const base = makeHouseObject({ x: tx, y: ty, adjacentRoad: 'south', region, tier, profileIndex, seed });
      return {
        ...base,
        houseId: bph.houseId || bph.id || base.houseId,
        id: bph.id || bph.houseId || base.houseId,
        name: bph.name || base.name,
        shortLabel: bph.shortLabel || base.shortLabel,
        wx: bph.wx,
        wy: bph.wy,
        yaw: bph.yaw,
        doorX: bph.doorX,
        doorY: bph.doorY,
        tileX: tx,
        tileY: ty,
        modelKey: bph.modelKey,
        footprintW: bph.footprintW,
        footprintD: bph.footprintD,
      };
    });
  }
  if (!Array.isArray(mapGrid) || mapGrid.length === 0) return [];
  const height = mapGrid.length;
  const width = mapGrid[0]?.length || 0;
  const seenCoords = new Set();
  const rawCoords = [];

  // Exact deterministic placement loop from renderLivingParksAndUrbanBlocks (src/legacyGame.js)
  for (let e = 1; e <= Math.min(14, height - 1); e++) {
    for (let r = 1; r < width - 1; r++) {
      const key = `${r},${e}`;
      if (getTileChar(mapGrid, r, e) !== '.') continue;
      if (hasNamedBuildingAt(namedBuildings, r, e)) continue;
      if (RESERVED_HOUSE_TILES.has(key)) continue;

      const roadN = isRoadTile(mapGrid, r, e - 1);
      const roadS = isRoadTile(mapGrid, r, e + 1);
      const roadW = isRoadTile(mapGrid, r - 1, e);
      const roadE = isRoadTile(mapGrid, r + 1, e);
      const deg = +roadN + +roadS + +roadW + +roadE;
      if (deg === 0) continue;

      const inZone =
        (r >= 6 && r <= 30 && e >= 2 && e <= 13) ||
        (r >= 2 && r <= 5 && e >= 2 && e <= 4) ||
        (r >= 29 && r <= 34 && e >= 2 && e <= 7);
      if (!inZone) continue;

      if (hashOd(r, e, 19) <= (deg >= 2 ? 0.44 : 0.56)) continue;

      const isClear =
        typeof idClearFn === 'function'
          ? idClearFn(r + 0.5, e + 0.5, 0.4, 0.4, {
              waterMargin: 0.28,
              roadMargin: 0.01,
              avoidPromenade: true,
            })
          : true;
      if (!isClear) continue;

      const adjacentRoad = findAdjacentRoad(mapGrid, r, e);
      if (!adjacentRoad) continue;

      seenCoords.add(key);
      rawCoords.push({ x: r, y: e, adjacentRoad, isCoastal: false });
    }
  }

  // Add the 3 Algarve coastal Pop-Art bungalows (if clear of namedBuildings and adjacent to road)
  for (const tile of COASTAL_BUNGALOW_TILES) {
    const key = `${tile.x},${tile.y}`;
    if (seenCoords.has(key)) continue;
    if (!isCoastalBungalowClear(tile, namedBuildings)) continue;
    const adjacentRoad = findAdjacentRoad(mapGrid, tile.x, tile.y);
    if (!adjacentRoad) continue;
    seenCoords.add(key);
    rawCoords.push({ x: tile.x, y: tile.y, adjacentRoad, isCoastal: true });
  }

  const counters = {
    munich_t1: 0,
    munich_t2: 0,
    munich_t3: 0,
    heidelberg: 0,
    deggendorf_wald: 0,
    algarve: 0,
  };

  const houses = [];
  for (const entry of rawCoords) {
    const { x, y, adjacentRoad, isCoastal } = entry;
    const region = isCoastal ? 'algarve' : getRegionForTile(x, y);
    const seed = hashOd(x, y, 53);

    let tier = 1;
    if (region === 'algarve') {
      tier = x === 20 ? 3 : 2;
    } else if (region === 'heidelberg') {
      tier = seed > 0.5 ? 2 : 1;
    } else if (region === 'deggendorf_wald') {
      tier = seed > 0.65 ? 2 : 1;
    } else {
      // Munich mix: plenty of Tier 1 WGs/Altbauten, solid Tier 2, exciting Tier 3 villas/penthouses
      if (seed > 0.74 || (x >= 22 && y <= 6 && seed > 0.45)) tier = 3;
      else if (seed > 0.38) tier = 2;
      else tier = 1;
    }

    const poolKey =
      region === 'munich'
        ? tier === 3
          ? 'munich_t3'
          : tier === 2
            ? 'munich_t2'
            : 'munich_t1'
        : region;
    const profileIndex = counters[poolKey]++;

    houses.push(makeHouseObject({ x, y, adjacentRoad, region, tier, profileIndex, seed }));
  }

  return houses;
}

// ---------------------------------------------------------------------------
// 3. Mode Rotation, Cooldown & Lookup Helpers
// ---------------------------------------------------------------------------

export function getHouseActiveMode(house, month = 1) {
  const baseIdx = Math.max(0, HOUSE_BURGLARY_MODES.indexOf(house?.baseMode));
  const safeMonth = Math.max(1, Math.floor(Number(month) || 1));
  const rotIdx = (baseIdx + Math.floor((safeMonth - 1) / 3)) % HOUSE_BURGLARY_MODES.length;
  return HOUSE_BURGLARY_MODES[rotIdx];
}

export function getHouseActiveModeMeta(house, month = 1) {
  const modeId = getHouseActiveMode(house, month);
  return HOUSE_BURGLARY_MODE_META[modeId] || HOUSE_BURGLARY_MODE_META.stealth_cones;
}

export function getGlobalBurglaryCooldownLeft(player, month = 1) {
  const lastGlobal = Number(player?.lastBurglaryMonth);
  if (!Number.isFinite(lastGlobal) || lastGlobal <= 0) return 0;
  const currentMonth = Math.max(1, Math.floor(Number(month) || 1));
  const diff = currentMonth - Math.floor(lastGlobal);
  if (diff < 0 || diff >= HOUSE_COOLDOWN_MONTHS) return 0;
  return HOUSE_COOLDOWN_MONTHS - diff;
}

export function getHouseCooldownLeft(house, player, month = 1) {
  const globalRem = getGlobalBurglaryCooldownLeft(player, month);
  if (!house?.houseId) return globalRem;
  const lastMonth = Number(player?.burgledHouses?.[house.houseId]);
  if (!Number.isFinite(lastMonth) || lastMonth <= 0) return globalRem;
  const currentMonth = Math.max(1, Math.floor(Number(month) || 1));
  const diff = currentMonth - Math.floor(lastMonth);
  const perHouseRem = diff < 0 || diff >= HOUSE_COOLDOWN_MONTHS ? 0 : HOUSE_COOLDOWN_MONTHS - diff;
  return Math.max(globalRem, perHouseRem);
}

export function findNearbyResidentialHouse(houses, player, maxDist = 1.65) {
  if (!Array.isArray(houses) || !player) return null;
  const px = Number.isFinite(Number(player.wx)) ? Number(player.wx) : Number(player.x) + 0.5;
  const py = Number.isFinite(Number(player.wy)) ? Number(player.wy) : Number(player.y) + 0.5;
  if (!Number.isFinite(px) || !Number.isFinite(py)) return null;

  let best = null;
  let bestDist = maxDist;
  for (const house of houses) {
    if (!house) continue;
    const hx = Number.isFinite(house.doorX) ? house.doorX : Number.isFinite(house.wx) ? house.wx : house.tileX + 0.5;
    const hy = Number.isFinite(house.doorY) ? house.doorY : Number.isFinite(house.wy) ? house.wy : house.tileY + 0.5;
    const dist = Math.hypot(px - hx, py - hy);
    if (dist <= bestDist) {
      bestDist = dist;
      best = house;
    }
  }
  return best;
}

export function findResidentialHouseAtTile(houses, tx, ty) {
  if (!Array.isArray(houses)) return null;
  const gx = Math.floor(Number(tx));
  const gy = Math.floor(Number(ty));
  if (!Number.isFinite(gx) || !Number.isFinite(gy)) return null;
  return houses.find((h) => h && h.tileX === gx && h.tileY === gy) || null;
}

// ---------------------------------------------------------------------------
// 4. Verified House Easter-Egg Loot Roller
// ---------------------------------------------------------------------------

function grantWeaponOrCash(player, weaponId, fallbackCash) {
  if (!VERIFIED_WEAPON_IDS.has(weaponId)) {
    throw new Error(`Unverified weapon ID in residentialBurglary: ${weaponId}`);
  }
  const displayName = WEAPON_DISPLAY_NAMES[weaponId] || weaponId;
  if (!Array.isArray(player.weapons)) {
    player.weapons = ['faust'];
  }
  if (!player.weapons.includes(weaponId)) {
    player.weapons.push(weaponId);
    return {
      unlocked: true,
      weaponId,
      weaponName: displayName,
      cashDelta: 0,
    };
  }
  player.hotMoney = Math.max(0, Math.round((Number(player.hotMoney) || 0) + fallbackCash));
  return {
    unlocked: false,
    weaponId,
    weaponName: displayName,
    cashDelta: fallbackCash,
  };
}

export function rollHouseEasterEgg(house, player, addTrophyFn, addDirtFn, addGiftFn) {
  const safePlayer = player || {};
  const tier = Math.max(1, Math.min(3, Number(house?.tier) || 1));

  // Weighted Easter-Egg table (Tier 3 boosts rare bunker weapon chance!)
  const pool = [
    { kind: 'weapon_foerster', weight: house?.region === 'deggendorf_wald' ? 24 : 11 },
    { kind: 'weapon_kamin', weight: 10 },
    { kind: 'weapon_oma', weight: tier === 1 ? 18 : 11 },
    { kind: 'weapon_villa', weight: tier >= 2 ? 16 : 9 },
    { kind: 'weapon_bunker', weight: tier === 3 ? 22 : tier === 2 ? 6 : 2 },
    { kind: 'trophy_nightstand', weight: 11 },
    { kind: 'dirt_dossier', weight: 13 },
    { kind: 'retro_pokeballs', weight: 13 },
    { kind: 'grandma_cookie_tin', weight: 16 },
    { kind: 'parrot_coco', weight: house?.region === 'algarve' ? 22 : 11 },
  ];

  const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * totalWeight;
  let picked = pool[0].kind;
  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) {
      picked = item.kind;
      break;
    }
  }

  const fallbackCash = tier === 3 ? 540 : tier === 2 ? 360 : 240;

  if (picked === 'weapon_foerster') {
    const candidates = ['pump_schrotflinte', 'verbogene_schrotflinte', 'jagd_schrotflinte', 'gewehr'];
    const weaponId = candidates[Math.floor(Math.random() * candidates.length)];
    const res = grantWeaponOrCash(safePlayer, weaponId, fallbackCash);
    return {
      kind: 'weapon_foerster',
      emoji: '🧰',
      headline: res.unlocked ? `Geheimer Förster-Gewehrschrank!` : `Doppelter Gewehrschrank-Fund!`,
      text: res.unlocked
        ? `Hinter der Hirsch-Trophäe klackt es – du sackst „${res.weaponName}“ direkt ins Waffenarsenal ein!`
        : `Du hattest „${res.weaponName}“ schon – dafür verkaufst du den Fund sofort für +${res.cashDelta} € Heißes Geld!`,
      weaponId: res.weaponId,
      cashDelta: res.cashDelta,
      wantedDelta: 0,
    };
  }

  if (picked === 'weapon_kamin') {
    const candidates = tier >= 2 ? ['katana', 'katana', 'gehstock'] : ['katana', 'gehstock', 'schlagring'];
    const weaponId = candidates[Math.floor(Math.random() * candidates.length)];
    const res = grantWeaponOrCash(safePlayer, weaponId, fallbackCash);
    return {
      kind: 'weapon_kamin',
      emoji: '⚔️',
      headline: res.unlocked ? `Sammler-Kaminwand geknackt!` : `Sammler-Doppelgänger versilbert!`,
      text: res.unlocked
        ? `Direkt über dem Kamin hängt eine echte Rarität: „${res.weaponName}“ gehört jetzt dir!`
        : `„${res.weaponName}“ liegt schon in deinem Rucksack – die Sammler-Halterung bringt aber +${res.cashDelta} €!`,
      weaponId: res.weaponId,
      cashDelta: res.cashDelta,
      wantedDelta: 0,
    };
  }

  if (picked === 'weapon_oma') {
    const candidates = ['handtasche', 'nudelholz', 'tommy_gun', 'klappstuhl', 'holzhammer'];
    const weaponId = candidates[Math.floor(Math.random() * candidates.length)];
    const res = grantWeaponOrCash(safePlayer, weaponId, fallbackCash);
    return {
      kind: 'weapon_oma',
      emoji: '👜',
      headline: res.unlocked ? `Omas geheime Kommode!` : `Flohmarkt-Wert aus Omas Kommode!`,
      text: res.unlocked
        ? `Zwischen Spitzendeckchen und Mottenschutz findest du „${res.weaponName}“ – was für ein Fund!`
        : `„${res.weaponName}“ besitzt du bereits – die restlichen Erbstücke bringen dir +${res.cashDelta} €!`,
      weaponId: res.weaponId,
      cashDelta: res.cashDelta,
      wantedDelta: 0,
    };
  }

  if (picked === 'weapon_villa') {
    const candidates = ['uzi', 'taser', 'dual_pistols', 'schalldaempfer_pistol', 'pistole', 'paintball'];
    const weaponId = candidates[Math.floor(Math.random() * candidates.length)];
    const res = grantWeaponOrCash(safePlayer, weaponId, fallbackCash);
    return {
      kind: 'weapon_villa',
      emoji: '🛏️',
      headline: res.unlocked ? `Villa-Kopfkissen gelüftet!` : `Kopfkissen-Tresor geplündert!`,
      text: res.unlocked
        ? `Nix da mit Zahnfee – unterm Federkissen liegt tatsächlich „${res.weaponName}“!`
        : `Noch eine „${res.weaponName}“?! Du lässt sie liegen und steckst stattdessen +${res.cashDelta} € aus der Nachttischkasse ein!`,
      weaponId: res.weaponId,
      cashDelta: res.cashDelta,
      wantedDelta: 0,
    };
  }

  if (picked === 'weapon_bunker') {
    const candidates = ['flammenwerfer', 'railgun', 'minigun', 'rpg', 'sturmgewehr'];
    const weaponId = candidates[Math.floor(Math.random() * candidates.length)];
    const res = grantWeaponOrCash(safePlayer, weaponId, Math.max(fallbackCash, 680));
    return {
      kind: 'weapon_bunker',
      emoji: '🚨',
      headline: res.unlocked ? `JACKPOT: Geheimer Tier-3 Bunker!` : `Bunker-Reserve abkassiert!`,
      text: res.unlocked
        ? `Hinter dem Bücherregal öffnet sich eine Panzertür – du bergst das Monstrum „${res.weaponName}“!`
        : `„${res.weaponName}“ hast du schon im Anschlag – die Notkasse im Bunker spuckt aber +${res.cashDelta} € aus!`,
      weaponId: res.weaponId,
      cashDelta: res.cashDelta,
      wantedDelta: 0,
    };
  }

  if (picked === 'trophy_nightstand') {
    if (typeof addTrophyFn === 'function') {
      try {
        addTrophyFn('police_handcuffs');
      } catch {
        // Ignore callback mismatch gracefully
      }
    }
    return {
      kind: 'trophy_nightstand',
      emoji: '⛓️',
      headline: `Pikante Nachttisch-Schublade!`,
      text: `Öhm... hier liegen erstaunlich professionelle Polizei-Handschellen neben einer Duftkerze. Ab damit in deine Trophäen-Sammlung!`,
      cashDelta: 0,
      wantedDelta: 0,
    };
  }

  if (picked === 'dirt_dossier') {
    const tpl = DIRT_DOSSIER_TEMPLATES[Math.floor(Math.random() * DIRT_DOSSIER_TEMPLATES.length)];
    const dossier = {
      ...tpl,
      id: `${tpl.id}_${Date.now().toString(36)}`,
      source: house?.name || 'Wohnhaus-Beutezug',
    };
    if (typeof addDirtFn === 'function') {
      try {
        addDirtFn(dossier);
      } catch {
        // Fallback silently if caller uses a custom sink
      }
    }
    return {
      kind: 'dirt_dossier',
      emoji: dossier.emoji,
      headline: `Schreibtisch-Geheimakte entdeckt!`,
      text: `Du fischst „${dossier.title}“ aus dem doppelten Boden – gratis Druckmittel gegen ${dossier.target}!`,
      cashDelta: 0,
      wantedDelta: 0,
    };
  }

  if (picked === 'retro_pokeballs') {
    if (!safePlayer.pokeballs || typeof safePlayer.pokeballs !== 'object') {
      safePlayer.pokeballs = { pokeball: 0, superball: 0 };
    }
    safePlayer.pokeballs.pokeball = Math.max(0, Math.floor(Number(safePlayer.pokeballs.pokeball) || 0)) + 2;
    safePlayer.pokeballs.superball = Math.max(0, Math.floor(Number(safePlayer.pokeballs.superball) || 0)) + 1;
    return {
      kind: 'retro_pokeballs',
      emoji: '🔴',
      headline: `Retro-Schrankfund!`,
      text: `In einer verstaubten GameBoy-Kiste liegen noch +2 🔴 Pokébälle & +1 🔵 Superball – ungebraucht und fangbereit!`,
      cashDelta: 0,
      wantedDelta: 0,
    };
  }

  if (picked === 'grandma_cookie_tin') {
    const cashDelta = 320;
    safePlayer.cleanMoney = Math.max(0, Math.round((Number(safePlayer.cleanMoney) || 0) + cashDelta));
    return {
      kind: 'grandma_cookie_tin',
      emoji: '🍪',
      headline: `Omas steuerfreie Keksdose!`,
      text: `Kein einziger Butterkeks – dafür liegen genau +320 € 💚 Sauberes Bargeld unter einem Backpapier! Komplett unauffällig (0 ⭐).`,
      cashDelta,
      wantedDelta: 0,
    };
  }

  // Default: Plappernder Papagei „Coco“
  const currentWanted = Math.max(0, Math.floor(Number(safePlayer.wantedLevel) || 0));
  safePlayer.wantedLevel = Math.min(5, currentWanted + 1);
  let gaveGift = false;
  if (typeof addGiftFn === 'function') {
    try {
      const res = addGiftFn({
        id: 'gold_parrot_pin',
        name: 'Goldener Papageien-Anhänger „Coco“',
        emoji: '🦜',
        price: 260,
        baseLovePoints: 240,
        storyNoteProllo: 'Mit einem sehr frechen Zeugen aus dem Wohnzimmer ergattert!',
        storyNoteMausi: 'Ein glänzendes Souvenir – auch wenn Coco sofort gepetzt hat!',
      });
      gaveGift = res !== false;
    } catch {
      gaveGift = false;
    }
  }
  const cashDelta = gaveGift ? 0 : 240;
  if (cashDelta > 0) {
    safePlayer.hotMoney = Math.max(0, Math.round((Number(safePlayer.hotMoney) || 0) + cashDelta));
  }
  return {
    kind: 'parrot_coco',
    emoji: '🦜',
    headline: `Plappernder Papagei „Coco“!`,
    text: gaveGift
      ? `Coco kreischt aus vollem Hals: „EINBRECHER! ALARMIERT DIE WEISSWÜRST-POLIZEI!“ (+1 ⭐ Fahndung) – immerhin schnappst du seinen goldenen Geschenk-Anhänger!`
      : `Coco kreischt aus vollem Hals: „EINBRECHER! HÄNDE HOCH, DU SCHLINGEL!“ (+1 ⭐ Fahndung) – aus lauter Hektik reißt du noch +240 € vom Käfig-Tischchen mit!`,
    cashDelta,
    wantedDelta: 1,
  };
}

// ---------------------------------------------------------------------------
// 5. Minimalist Pop-Art Roof Entry Badge (only nearest house within 2.1 tiles)
// ---------------------------------------------------------------------------

export function renderHouseEntryBadges(ctx, houses, player, month = 1, camScale = 1) {
  if (!ctx || !Array.isArray(houses) || !player) return;
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  const globalCd = getGlobalBurglaryCooldownLeft(player, month);

  // Subtle Pop-Art burglary loot-diamond markers on all burglary-capable houses so players spot them immediately
  if (camScale >= 0.42) {
    ctx.save();
    for (let i = 0; i < houses.length; i++) {
      const h = houses[i];
      if (!h) continue;
      const cdLeft = Math.max(globalCd, getHouseCooldownLeft(h, player, month));
      const hx = (Number.isFinite(h.wx) ? h.wx : h.tileX + 0.5) * TILE;
      const hy = (Number.isFinite(h.wy) ? h.wy : h.tileY + 0.5) * TILE - 22;
      const pulse = cdLeft > 0 ? 0 : Math.sin(now * 0.004 + i * 0.9) * 2.2;
      const r = camScale < 0.75 ? 9.5 : 11.5;

      ctx.save();
      ctx.translate(hx, hy + pulse);
      // Diamond silhouette
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.88, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.88, 0);
      ctx.closePath();
      ctx.fillStyle = cdLeft > 0 ? 'rgba(148, 163, 184, 0.78)' : '#facc15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.fill();
      ctx.stroke();

      // Inner highlight facet
      if (cdLeft === 0) {
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.58);
        ctx.lineTo(r * 0.44, -r * 0.05);
        ctx.lineTo(0, r * 0.16);
        ctx.lineTo(-r * 0.44, -r * 0.05);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  if (camScale < 0.85) return;
  const nearest = findNearbyResidentialHouse(houses, player, 2.1);
  if (!nearest) return;

  const cooldownLeft = getHouseCooldownLeft(nearest, player, month);
  const label = cooldownLeft > 0 ? `🔒 ${cooldownLeft} Rd. Cooldown` : '🔓 [E] Haus-Coup';
  const bob = cooldownLeft > 0 ? 0 : Math.sin(now * 0.0055) * 3;

  const cx = (Number.isFinite(nearest.doorX) ? nearest.doorX : Number.isFinite(nearest.wx) ? nearest.wx : nearest.tileX + 0.5) * TILE;
  const cy = (Number.isFinite(nearest.doorY) ? nearest.doorY : Number.isFinite(nearest.wy) ? nearest.wy : nearest.tileY) * TILE - 18 + bob;

  ctx.save();
  ctx.font = '900 13px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const metrics = ctx.measureText(label);
  const padX = 11;
  const pillW = Math.max(68, metrics.width + padX * 2);
  const pillH = 26;
  const px = cx - pillW / 2;
  const py = cy - pillH / 2;

  // Hard comic shadow
  ctx.fillStyle = INK;
  rr(ctx, px + 3, py + 3, pillW, pillH, 999);
  ctx.fill();

  // Pill background
  ctx.fillStyle = cooldownLeft > 0 ? '#e2e8f0' : '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  rr(ctx, px, py, pillW, pillH, 999);
  ctx.fill();
  ctx.stroke();

  // Label text
  ctx.fillStyle = cooldownLeft > 0 ? '#334155' : INK;
  ctx.fillText(label, cx, cy + 0.5);

  // Small downward pointer triangle for ready state
  if (cooldownLeft === 0) {
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 6, py + pillH - 1);
    ctx.lineTo(cx, py + pillH + 7);
    ctx.lineTo(cx + 6, py + pillH - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cover seam line inside pill
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cx - 5, py + pillH - 3, 10, 3);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 6. Neo-Retro Pop-Art Doorway Modal
// ---------------------------------------------------------------------------

function ensureModalStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('plf-house-modal-styles')) return;
  const style = document.createElement('style');
  style.id = 'plf-house-modal-styles';
  style.textContent = `
    #plf-house-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9600;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(9, 13, 22, 0.72);
      backdrop-filter: blur(4px);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .plf-house-card {
      width: min(520px, 100%);
      background: #fffdf7;
      color: #090d16;
      border: 4px solid #090d16;
      border-radius: 18px;
      box-shadow: 10px 10px 0 #090d16;
      overflow: hidden;
      animation: plfHousePop 0.16s ease-out;
    }
    @keyframes plfHousePop {
      from { transform: scale(0.94) translateY(8px); opacity: 0; }
      to { transform: scale(1) translateY(0); opacity: 1; }
    }
    .plf-house-header {
      padding: 16px 20px 14px;
      border-bottom: 4px solid #090d16;
      color: #ffffff;
      position: relative;
      background-image: radial-gradient(rgba(9, 13, 22, 0.18) 1.5px, transparent 1.5px);
      background-size: 11px 11px;
    }
    .plf-house-kicker {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border-radius: 999px;
      background: #090d16;
      color: #fef08a;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    .plf-house-title {
      margin: 0;
      font-size: 22px;
      line-height: 1.15;
      font-weight: 900;
      text-shadow: 2px 2px 0 #090d16;
    }
    .plf-house-body {
      padding: 16px 20px 18px;
      display: grid;
      gap: 12px;
    }
    .plf-house-bio {
      margin: 0;
      padding: 10px 12px;
      background: #fef9c3;
      border: 2.5px solid #090d16;
      border-radius: 12px;
      font-size: 13.5px;
      line-height: 1.4;
      box-shadow: 3px 3px 0 #090d16;
    }
    .plf-house-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 9px;
    }
    .plf-house-chip {
      padding: 9px 11px;
      border: 2.5px solid #090d16;
      border-radius: 11px;
      background: #f1f5f9;
      font-size: 12.5px;
      line-height: 1.3;
    }
    .plf-house-chip-label {
      display: block;
      font-size: 10.5px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #475569;
      margin-bottom: 2px;
    }
    .plf-house-mode {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 12px;
      border: 2.5px solid #090d16;
      box-shadow: 3px 3px 0 #090d16;
    }
    .plf-house-rumor {
      padding: 9px 12px;
      border-radius: 11px;
      border: 2px dashed #090d16;
      background: #fff7ed;
      font-size: 12.5px;
      line-height: 1.35;
    }
    .plf-house-cooldown {
      padding: 10px 12px;
      border-radius: 11px;
      border: 2.5px solid #090d16;
      background: #fee2e2;
      color: #991b1b;
      font-size: 13px;
      font-weight: 800;
    }
    .plf-house-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 2px;
    }
    .plf-house-btn {
      flex: 1 1 180px;
      padding: 12px 14px;
      border-radius: 12px;
      border: 3px solid #090d16;
      font-size: 14px;
      font-weight: 900;
      cursor: pointer;
      box-shadow: 4px 4px 0 #090d16;
      transition: transform 0.08s ease, box-shadow 0.08s ease;
    }
    .plf-house-btn:hover:not(:disabled) {
      transform: translate(-1px, -1px);
      box-shadow: 5px 5px 0 #090d16;
    }
    .plf-house-btn:active:not(:disabled) {
      transform: translate(2px, 2px);
      box-shadow: 2px 2px 0 #090d16;
    }
    .plf-house-btn:disabled {
      cursor: not-allowed;
      opacity: 0.58;
      box-shadow: none;
    }
    .plf-house-btn-primary {
      background: #facc15;
      color: #090d16;
    }
    .plf-house-btn-cancel {
      background: #ffffff;
      color: #090d16;
      flex: 0 1 auto;
    }
  `;
  document.head.appendChild(style);
}

const REGION_LABELS = {
  munich: 'München',
  heidelberg: 'Heidelberg',
  deggendorf_wald: 'Bayerischer Wald',
  algarve: 'Praia do Barranco · Algarve',
};

export function openResidentialHouseModal(house, player, month = 1, deps = {}) {
  if (typeof document === 'undefined' || !house) return null;
  ensureModalStyles();

  // Remove any existing house modal
  document.querySelectorAll('#plf-house-modal-backdrop').forEach((el) => el.remove());

  const activeMode = getHouseActiveMode(house, month);
  const modeMeta = HOUSE_BURGLARY_MODE_META[activeMode] || HOUSE_BURGLARY_MODE_META.stealth_cones;
  const globalCdLeft = getGlobalBurglaryCooldownLeft(player, month);
  const cooldownLeft = getHouseCooldownLeft(house, player, month);
  const isLocked = cooldownLeft > 0;
  const stars = `${'★'.repeat(house.tier)}${'☆'.repeat(Math.max(0, 3 - house.tier))}`;
  const regionLabel = REGION_LABELS[house.region] || house.region;

  const backdrop = document.createElement('div');
  backdrop.id = 'plf-house-modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  backdrop.innerHTML = `
    <div class="plf-house-card">
      <div class="plf-house-header" style="background-color: ${escapeHtml(house.color || '#0284c7')};">
        <div class="plf-house-kicker">
          <span>${escapeHtml(house.emoji || '🏠')}</span>
          <span>${escapeHtml(regionLabel)}</span>
          <span>·</span>
          <span>${escapeHtml(stars)}</span>
        </div>
        <h2 class="plf-house-title">${escapeHtml(house.name)}</h2>
      </div>
      <div class="plf-house-body">
        <p class="plf-house-bio">
          <strong>Bewohner: ${escapeHtml(house.resident)}</strong><br/>
          ${escapeHtml(house.residentBio)}
        </p>

        <div class="plf-house-grid">
          <div class="plf-house-chip">
            <span class="plf-house-chip-label">Grundriss</span>
            <strong>${escapeHtml(house.layoutName)}</strong>
          </div>
          <div class="plf-house-chip">
            <span class="plf-house-chip-label">Geschätzte Beute</span>
            <strong>${house.lootMin} € – ${house.lootMax} € 🔥</strong>
          </div>
        </div>

        <div class="plf-house-mode" style="background:${modeMeta.bg}; color:${modeMeta.text};">
          <div style="font-size:26px; line-height:1;">${modeMeta.icon}</div>
          <div>
            <div style="font-size:11px; font-weight:900; letter-spacing:0.05em; text-transform:uppercase; color:${modeMeta.accent};">
              Aktueller Modus · Quartals-Rotation
            </div>
            <div style="font-size:14.5px; font-weight:900;">${escapeHtml(modeMeta.badgeText)}</div>
            <div style="font-size:12px; opacity:0.92;">${escapeHtml(modeMeta.desc)}</div>
          </div>
        </div>

        <div class="plf-house-rumor">
          <strong>💬 Flurfunk / Easter-Egg:</strong> ${escapeHtml(house.easterEggRumor)}
        </div>

        ${
          isLocked
            ? `<div class="plf-house-cooldown">🔒 ${
                globalCdLeft > 0
                  ? `Einbruchs-Cooldown aktiv: Noch ${cooldownLeft} Runde${cooldownLeft === 1 ? '' : 'n'} gesperrt — die Nachbarschaftswache patrouilliert gerade in allen Vierteln!`
                  : `Noch ${cooldownLeft} Runde${cooldownLeft === 1 ? '' : 'n'} gesperrt — hier schaut die Nachbarschaft gerade noch ganz genau hin!`
              }</div>`
            : ''
        }

        <div class="plf-house-actions">
          <button type="button" class="plf-house-btn plf-house-btn-primary" data-house-action="start" ${isLocked ? 'disabled' : ''}>
            [1] 🔓 Wohnung knacken &amp; ausräumen!
          </button>
          <button type="button" class="plf-house-btn plf-house-btn-cancel" data-house-action="cancel">
            [ESC] Unauffällig weiterziehen
          </button>
        </div>
      </div>
    </div>
  `;

  let closed = false;
  let unbindKb = null;

  const close = (invokeCancel = false) => {
    if (closed) return;
    closed = true;
    try {
      if (typeof unbindKb === 'function') unbindKb();
      else if (unbindKb && typeof unbindKb.cleanup === 'function') unbindKb.cleanup();
      else if (unbindKb && typeof unbindKb.destroy === 'function') unbindKb.destroy();
    } catch {
      // Ignore keyboard unbind errors
    }
    backdrop.remove();
    if (invokeCancel && typeof deps.onClose === 'function') {
      deps.onClose();
    }
  };

  const confirm = () => {
    if (closed || isLocked) return;
    close(false);
    const startFn = deps.onStart || deps.onEnter;
    if (typeof startFn === 'function') {
      startFn(house, activeMode);
    }
  };

  backdrop.querySelector('[data-house-action="start"]')?.addEventListener('click', confirm);
  backdrop.querySelector('[data-house-action="cancel"]')?.addEventListener('click', () => close(true));
  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) close(true);
  });

  const handleKey = (ev) => {
    if (closed) return;
    const key = ev?.key;
    if (key === 'Escape') {
      ev.preventDefault?.();
      close(true);
    } else if ((key === 'Enter' || key === '1') && !isLocked) {
      ev.preventDefault?.();
      confirm();
    }
  };

  if (typeof deps.bindKeyboard === 'function') {
    unbindKb = deps.bindKeyboard(handleKey);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKey);
    unbindKb = () => window.removeEventListener('keydown', handleKey);
  }

  document.body.appendChild(backdrop);

  return {
    backdrop,
    activeMode,
    isLocked,
    close: () => close(false),
    confirm,
  };
}
