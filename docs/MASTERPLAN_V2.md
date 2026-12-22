# 💘 Project Love Fighter — Masterplan **V2 (v2.1 Complete)** & **V3.0.0 (Phase 1 Live)**

> [!TIP]
> **Live-Stand `v3.0.0` (22. Dezember 2026):** **V2 ist zu 100 % abgeschlossen** (inkl. Therme-360°-Bouncer, Pokémon-Spitznamen & einzigartige Pokédex-Dossiers, gelöschtem Adrian-Minispiel, finalem Legacy-Minispiel-Polish & Annis neuem Standard-Outfit `Sport-BH & Cargo-Jeansrock` mit `1,75 m / 58 kg`) **und V3 Phase 1 ist LIVE!**
> - **Three.js 3D-Stadtkarte** (`src/world/overworld3D.js`) mit 4 umschaltbaren Kameramodi (`[B]`): `3D-Schrägblick`, `3D-Verfolger`, `3D-Vogelblick` & `2D-Pop-Art Klassik`.
> - **4 echte Tripo3D `P2-20260801` Multiview-`.glb` Pilotmodelle** in `public/assets/models/`: `tobi.glb` (4,91 MB), `anni.glb` (5,15 MB), `ford_mustang.glb` (5,02 MB), `vw_eos.glb` (4,43 MB).
> - **Tripo3D-Kontostand:** `440` Credits (\$4,40) verbraucht · **`2.060` Credits (\$20,60) verbleibend** für Welle 2 & 3!

> [!IMPORTANT]
> **Kurz-Fazit:** Diese überarbeitete Version **v2.1** integriert alle deine neuen Wünsche: **Gen-1-Pokémon-Mini-System** (14 Pokémon, max. 2 aktiv), **Gesundheit (`HP`) statt Energie** (inkl. Aufgeben, Tribut & witziger/sexy Siegbeute), **Kleiderschrank/Outfits inkl. oberkörperfrei & sexy** (+ Tattoo-Korrektur am **Handrücken**!), **alle 47 Figuren für 3D**, **echte bekannte Charaktere als Straßen-Passanten**, **Endbosse direkt auf der Karte (`2× 80`)** sowie **Love Worms mit 2 zufälligen NPC-Gangs**. Comic-Effektwörter/Onomatopoesie und Rand-Sprechblasen wurden vollständig entfernt.

---

## 1. Strategische Einordnung: `V2 → V3`

Ein direkter Sprung von `v1.6.1` in eine 3D-Engine würde dazu führen, dass wir Tripo3D-Credits und viel Programmierzeit in Systeme investieren, die sich noch grundlegend ändern. Mit **V2** ziehen wir zuerst Fundament, Stil-Kohärenz, Wirtschaft, Gesundheit/Pokémon/Outfits, echte Passanten, Endboss-Orte und Minispiel-Remakes sauber glatt.

```mermaid
flowchart LR
    A["v1.6.1 (Status Quo)<br/>Monolith legacyGame.js<br/>Base64-Assets (9,8 MB)<br/>Energie-Bremse &amp; 38+ Minispiele"] --> B["V2: Gesamtbild &amp; Mechanik 2.0<br/>M1: Architektur, Assets &amp; Passanten<br/>M2: Wirtschaft 2.0, HP &amp; Endboss-Orte<br/>M3: Pokémon (14) &amp; Kleiderschrank<br/>M4–M6: Remakes, Kulissen &amp; Hommagen<br/>M7: Turnaround-Sheets &amp; V2-Gold"]
    B --> C["V3 Phase 1<br/>3D-Stadtkarte<br/>Kamera-Modi &amp; 3D-Autos"]
    C --> D["V3 Phase 2<br/>Alle 47 Figuren in 3D<br/>(Tobi, Anni, Nebenfiguren, Gangs)"]
    D --> E["V3 Phase 3<br/>3D-Action-Arenen<br/>Bandenkampf, LF2 &amp; Chase"]
```

---

## 2. Tripo3D-Status, Gesamtkatalog aller 47 3D-Figuren & Outfit-/Tattoo-Vorgaben

### 2.1 Live-Status & Drive-Upload-Konvention
- **Tripo3D API:** `TRIPO_API_KEY` ist verbunden (`HTTP 200`), aktueller Stand **`2.500 Credits`** (`frozen: 0`). Da du weiteres Guthaben nachlädst, planen wir **das komplette 47-Figuren-Roster** (inkl. aller Nebenfiguren) für die 3D-Pipeline ein!
- **7-Tage-Aufbewahrungsfrist beachten:** Jedes über die Tripo-v3-API (`openapi.tripo3d.ai/v3`) erzeugte `.glb` wird sofort automatisiert nach `public/assets/models/` heruntergeladen und in GitHub gesichert.
- **Foto-Upload-Ordner in Google Drive:** **`Personen (Originalbilder)`** (`ID: 1acxGu6_sbFwvP56hzMItuII3mQEKv_Ml` unter `03_Assets & Design`).
  - **Dateinamens-Schema (wie von dir vorgeschlagen):** Mehrere Ansichten derselben Person einfach durchnummerieren:
    - z. B. `Tobi (1).jpg`, `Tobi (2).jpg`, `Tobi (3).jpg`
    - z. B. `Anni (1).jpg`, `Anni (2).jpg`, `Anni (3).jpg`
    - z. B. `Patrick (1).jpg`, `Nessi (1).jpg`, `Nessi (2).jpg` …
  - **Unser 0-Risiko-Workflow vor Tripo3D:** Aus allen hochgeladenen Ansichten erstellen wir zuerst **freigestellte `1024×1024` 4-Seiten-Pop-Art-Turnaround-Sheets (Front / Links / Rechts / Rückseite in sauberer A-Pose)**. Erst nach deiner Freigabe gehen sie an Tripo3D `multiview-to-model`.

### 2.2 Vollständiger 3D-Figuren-Katalog (alle 47 Charaktere aus Drive `Portraits_Retro_PopArt` + `public/portraits`)

| Gruppe | Anzahl | Figuren (Dateibasis in Drive / [public/portraits](file:///home/antigravity/project-love-fighter/public/portraits)) | Tripo3D-Priorität |
| :--- | :---: | :--- | :--- |
| **Haupthelden** *(Multiview + mehrere Outfits)* | **2** | `prollo` (Tobi), `mausi` (Anni) | **Welle 1** (höchste Qualität + Outfit-Varianten) |
| **Familie & Endbosse** | **6** | `helmut`, `werner`, `monika`, `albert`, `christiane`, `oma_thea` | **Welle 2** (alle 6 in 3D!) |
| **Freunde & Verbündete** | **10** | `patrick`, `nessi`, `adrian`, `carina`, `jakl`, `alex`, `gamer_chris`, `techno_chris`, `danny`, `soso` | **Welle 2** (alle 10 in 3D!) |
| **Münchner Kult- & Unterwelt-NPCs** | **8** | `obermeier`, `siggi`, `viktor`, `prof_streng`, `don_luigi`, `don_mateo`, `hafen_uschi`, `heisen_beppi` | **Welle 2** (alle 8 in 3D!) |
| **Gang-Rekruten (`gang_*.jpg`)** | **17** | `ba_baracus`, `beatrix`, `bud_spencer`, `chuck_norris`, `cyber_arnie`, `fluchtfahrer`, `furiosa`, `harley_quinn`, `heisenberg_jr`, `john_cena`, `john_wick`, `kneipenschlaeger`, `lara_croft`, `rambo`, `tuersteher`, `wade`, `wednesday` | **Welle 3** (geteiltes Skeleton-Retargeting!) |
| **Straßen-Gangs (`street_*.jpg`)** | **4** | `street_afd`, `street_bloods`, `street_nazi`, `street_trump` | **Welle 3** (geteiltes Skeleton-Retargeting!) |
| **Gesamt (Figuren)** | **47** | **Alle Haupt-, Neben-, Gang- und Straßen-Figuren!** | **+ bis zu 14 kompakte Low-Poly-Pokémon in V3** |

*(Hinweis: Im Drive-Ordner `Portraits_Retro_PopArt` liegen einige JPGs doppelt vor — z. B. `prollo.jpg`, `siggi.jpg`, `viktor.jpg`, `prof_streng.jpg`, `soso.jpg`, `techno_chris.jpg`, `werner.jpg`. In V2 bereinigen wir die Zuordnung auf eine einzige saubere Quelle.)*

### 2.3 Outfit-Analyse, Tattoo-Korrektur & neues Kleiderschrank-System (Tobi & Anni)

> [!CAUTION]
> **Wichtige Tattoo-Korrektur bei Tobi (`prollo`):** Auf dem bisherigen Porträt [legacyImages.js](file:///home/antigravity/project-love-fighter/src/assets/legacyImages.js) (`LEGACY_IMAGES[25]`) wurde das kleine rosa Motiv-Tattoo fälschlich auf der **Handfläche** gezeichnet. **Richtig ist: Es sitzt auf der HANDRÜCKSEITE (Handrücken)!** Das korrigieren wir in V2 konsequent im Porträt, in allen neuen 2D-Turnaround-Sheets und später im 3D-Modell.

**Beobachtete Details aus den aktuellen Referenzbildern (`01_Retro_PopArt_Portraits` & `03_Startautos`):**
- **Tobi (`prollo`):** Markante dunkle Locken mit Undercut, Schnauzbart, sportlicher Oberkörper, braunes Tanktop, schwarzes Perlen-/Textilarmband, **Sonnenblumen-Band am linken Unterarm**, **Motiv-Tattoo am rechten Unterarm** (Gebäude/Uhr + Sonnenblume), **kleines rosa Tattoo auf dem Handrücken** *(Korrektur!)*.
- **Anni (`mausi`):** Schulterlange braune Wellen, rosa Snapback-Cap mit lila Schirm & orangefarbenem Hasen-/Maus-Aufnäher, **Look A:** Jeansjacke + weißer Hoodie (`mausi.jpg`), **Look B:** hellgraues lockeres T-Shirt + braune Armbänder (`03_Startautos`).

**Neues Kleiderschrank- & Situatives-Outfit-System (frei wechselbar in Sendling & Hotel + optionaler automatischer Situationswechsel):**

| Situation / Kategorie | Tobis Outfits (`prollo`) | Annis Outfits (`mausi`) | Spielerischer Flair / Bonus |
| :--- | :--- | :--- | :--- |
| **Streetwear (Standard)** | Braunes Tanktop, Jeans/Cargo, Sneaker | Rosa Snapback-Cap, Jeansjacke, weißer Hoodie, Jeans/Sneaker | Klassischer Erkennungs-Look |
| **Casual / Roadtrip** | Lederjacke über Shirt, Sonnenbrille | Hellgraues Shirt, offene Wellen/Cap, leichte Hose | Optimal für Überland- & Auto-Szenen |
| **Sport / McFit** | Pumper-Tanktop, graue Jogginghose, Posing-Gürtel | Sport-Top, Leggings/Shorts, Sneaker | Passt automatisch im McFit / Ring |
| **Strand / Posing *(Oberkörperfrei / Sexy)*** | **Oberkörperfrei** mit Boardshorts *(alle Tattoos inkl. Handrücken voll sichtbar!)* | **Sommer-/Bikini-Top** & Strand-Shorts (Praia do Barranco) | `+Charme` am Strand & Bonus im Poser-Event |
| **Date / Sexy-Abend** | Offenes dunkles Hemd / enges Party-Shirt (oder oberkörperfrei in Sendling!) | **Sexy Abendkleid** bzw. **Rock mit Geheimtasche & AirTag** | `+10 %` auf `❤️`-Date-/Sendling-Momente |
| **Undercover-Verkleidung** | Bauarbeiter-Warnweste, Touri-Shirt, VIP-Smoking | Bauarbeiter-Warnweste, Touri-Outfit, VIP-Gala-Look | Bestehende Hotel-Stealth-Perks (Straßensperren/Rabatt) |

---

## 3. Pflicht-Hausaufgaben VOR dem 3D-Bau (7 Architektur-Vorbedingungen in V2)

| # | Baustelle in `v1.6.1` | Warum VOR 3D zwingend? | Lösung in V2 |
| :-: | :--- | :--- | :--- |
| **1** | **Monolith + Patch-Skript:** [legacyGame.orig.js](file:///home/antigravity/project-love-fighter/src/legacyGame.orig.js) (65.673 Zeilen) + 159 String-Patches in [apply_v1_1_patches.mjs](file:///home/antigravity/project-love-fighter/scripts/apply_v1_1_patches.mjs) | 3D-Kamera & 3D-Arenen brauchen eine saubere Trennung zwischen **Spiellogik** und **Renderer** (`2D` vs. `3D`). | Aufspaltung in ES-Module: `src/core/` (State, Economy, Health, Pokemon), `src/world/` (MapData, Renderer-Interface), `src/ui/` (`ComicStageShell`), `src/minigames/`. |
| **2** | **Base64-Assets im Bundle:** `dist/index.html` ist **9,83 MB** groß wegen [legacyImages.js](file:///home/antigravity/project-love-fighter/src/assets/legacyImages.js) | Mit `.glb`-Modellen & HD-Kulissen würde eine Single-File-HTML auf **>200 MB** explodieren. | Auslagerung aller Bilder, Sounds und später `.glb`-Dateien nach `public/assets/{portraits,backgrounds,sprites,audio,models}/` mit Preloader. |
| **3** | **Karten-Geometrie nicht eingefroren:** `38×24`-Raster inkl. der **2 neuen Endboss-Orte** | Jede spätere Rasteränderung erzwingt in V3 ein Neu-Platzieren aller 3D-Blöcke & Kollisions-Meshes. | Finale Karten-Geometrie (inkl. Helmut-Hütte & Werner-Hof) am Ende von V2 **einfrieren** (`mapData.js` v2.0). |
| **4** | **Fehlendes Animations-, Outfit- & Socket-Schema** | Damit 47 Figuren, Waffen, Outfits und Pokémon nahtlos zusammenpassen. | Fester Standard: States (`idle`, `walk`, `run`, `melee`, `shoot_1h`, `shoot_2h`, `hit`, `ko`, `celebrate`), `right_hand`-Waffen-Socket, **Kleiderschrank-Outfit-Swaps** & **2 Pokémon-Companion-Slots**. |
| **5** | **Verstreute Tastatur-/Maus-Handler** in 38 Alt-Minispielen | In 3D wird Bewegung kamera-relativ (`forward/right`), inkl. Gamepad & 2P-Belegung. | Zentraler `InputManager` über [keybindings.js](file:///home/antigravity/project-love-fighter/src/features/keybindings.js) & [gamepadController.js](file:///home/antigravity/project-love-fighter/src/features/gamepadController.js). |
| **6** | **Keine verbindliche Pop-Art-Farb-/Outline-Spezifikation** | Ohne feste Regeln wirken 3D-Modelle neben der Comic-UI leicht wie glänzendes Plastik. | Unsere Style-Bible (Abschnitt 4) gibt 1:1 die **Three.js Toon-/Cel-Shader** vor. |
| **7** | **Unbereinigtes Minispiel-Portfolio & Duplikate** | z. B. altes Zündschloss `hw-canvas` vs. neues [carHijackMini.js](file:///home/antigravity/project-love-fighter/src/features/carHijackMini.js). | Erst bereinigen und aufwerten, dann erst 3D-Arenen/Assets bauen. |

---

## 4. Das Kohärente Design-System für V2 („Neo-Retro Pop-Art Style Bible“)

**Visuelle Referenz (Benchmark):** `02_Neo_Retro_UI_Mockup_Stadtkarte.jpg` (warme Münchner Pop-Art-Palette, kräftige Tuschekonturen wie *XIII* / *Borderlands* / *GTA Vice City*, Ben-Day-Halbtonpunkte).

### 4.1 Die 5 festen Design-Gesetze für alle Menüs, Sequenzen & Eigen-Minispiele
1. **Comic-Ink-Outlines überall:** Jedes UI-Element, Möbelstück, Fahrzeug, Icon und Hindernis trägt eine klare `#090d16`-Tuschekontur (`2.5px–3.5px`) + harten Versatzschatten (`4px 4px 0 #090d16`). Schluss mit nackten `fillRect`-Kästen und matten CSS-Verläufen!
2. **Halftone- & Papier-Textur-Layer:** Dezentes Ben-Day-Punktraster in Schatten, Porträt-Karten, Himmeln und UI-Akzenten für durchgängigen Retro-Druck-Charakter.
3. **Einheitlicher `ComicStageShell`-Rahmen:** Jedes Minispiel nutzt denselben Wrapper:
   - **Oben:** Charakter-Porträt + Titel (`Bangers`), klare Ziel-/Risiko-/Timer-Badges & Steuerungs-/Abbruch-Button.
   - **Unten:** Kompakte Tasten-Pills (automatisch aus [keybindings.js](file:///home/antigravity/project-love-fighter/src/features/keybindings.js) gelesen!).
   - **Ende:** Einheitlicher **Ergebnis-Stempel** (`GEKNACKT!`, `ERWISCHT!`, `JACKPOT!`, `KO!`), klare Belohnungs-Liste & großer **`🚪 EXIT / Weiter [ENTER]`**-Button.
4. **Illustrierte Schauplatz-Kulissen statt leerer Dunkelflächen:** Jedes Eigen-Minispiel bekommt eine eigene, stilkonsistente Hintergrundgrafik (`public/assets/backgrounds/`), wie es bei Wimmelbild, Mixology oder Schach-Café bereits überzeugt.
5. **Konsistente Typografie & Farb-Codes:**
   - `💚 Smaragd (#10b981)` = Sauberes Geld / Sicher / Heilung
   - `🔥 Amber/Orange (#f59e0b)` = Heißes Geld / Risiko / Jackpot
   - `🩺/🚨 Koralle/Rot (#f43f5e)` = Gesundheit-Verlust / Fahndung / Gefahr
   - `🧠 Ozean/Cyan (#38bdf8)` = Hirn / Technik / Tipps
   - `❤️ Pink/Magenta (#ec4899)` = Liebhaber-Punkte / Paar-Momente

### 4.2 Die „Kult-Hommage-Ausnahme“ (Bewusster Nostalgie-Look!)

> [!NOTE]
> Spiele nach berühmten Vorlagen **sollen ihren unverwechselbaren Klassiker-Stil behalten** — aber **ohne billigen Platzhalter-Look** und sauber eingebettet in einen **illustrierten Pop-Art-Automaten- / Röhrenmonitor-Rahmen (Arcade-Bezel)**.

- **Wiesn-Moorhuhn (`mh-canvas`):** Muss sofort als **echtes Moorhuhn** erkennbar sein (Parallax-Alpen-/Wiesn-Kulisse, nah/mittel/fern fliegende Hühner, Schrotpatronen-Nachladeleiste unten, Bonus-Ziele wie Vogelscheuche/Maßkrug/Zeppelin).
- **Retro Space Cadet Pinball ([retroPinball.js](file:///home/antigravity/project-love-fighter/src/features/retroPinball.js)):** Windows-XP-3D-Pinball-Feeling mit Rampen, Bumpern, Mission-Lights & Plunger.
- **MS-DOS Pong/Airhockey, Dstroy, Bomberman, Love Worms, Little Fighter 2.5D, Loopz/Pipe Dream, Doodle Jump, Curve Fever, Tetris:** Authentische Original-Mechanik & Farbsprache, aber mit liebevollen, detailreichen Sprites (z. B. echte zerstörbare Holzstühle & Fässer in LF2 statt Rechtecke).

---

## 5. Neue Kernmechaniken für V2

### 5.1 Gen-1-Pokémon-Mini-System (14 Pokémon · keine Entwicklungen · max. 2 aktiv)

Ja — das ist **sehr sauber machbar**! Durch die bewusste Begrenzung auf **14 ikonische Gen-1-Pokémon (ohne Entwicklungs-Grind)** bleibt das System charmant, übersichtlich und tief in die bestehenden Kämpfe integriert.

> [!TIP]
> **Warum das super passt:** Gengar ist als Kult-Liebling eine bewusste Ausnahme von den reinen Erst-Entwicklungen — alle anderen 13 sind klassische Gen-1-Basisformen mit starkem Wiedererkennungswert.

| # | Pokémon (Gen 1) | Typ / Fundort | Signatur-Attacke im Kampf | Passiver Buddy-Effekt |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Pikachu** *(Pflicht)* | ⚡ Elektro · Olympiapark / Festival | **Donnerblitz** (Schaden + 1 Zug Betäubung) | `+10 %` Init / schnelleres Reagieren |
| **2** | **Schiggy** *(Pflicht)* | 💧 Wasser · Isar / Strand | **Aquaknarre** (Schaden + Rückstoß / Schild) | `+10` Start-Schild im Gefecht |
| **3** | **Gengar** *(Pflicht-Ausnahme)* | 👻 Geist · Nachtgassen / Friedhof / Altstadt | **Schattenstoß** (ignoriert Deckung & verwirrt) | Leichter bei Razzia/Stealth |
| **4** | **Glumanda** | 🔥 Feuer · Heizkraftwerk Süd / Bucht | **Glut** (brennt 2 Züge nach) | `+10 %` Feuerschaden |
| **5** | **Bisasam** | 🌿 Pflanze · Westpark / Heidelberg | **Rankenhieb** (fesselt Gegner 1 Zug + Mini-Heil) | `+5 HP` nach jedem gewonnenen Kampf |
| **6** | **Evoli** | ⭐ Normal · Café Luitpold / Flohmarkt | **Moral-Boost** (+Zielgenauigkeit & Charme) | `+10 %` `❤️` bei Dates |
| **7** | **Pummeluff** | 🎤 Normal/Fee · Bleriotstraße / Karaoke | **Gesang** (schläfert 1 Gegner 1 Zug ein) | Chance, Gegner zum Aufgeben zu bringen |
| **8** | **Mauzi** | 💰 Normal · Hafen / Pfandhaus | **Zahltag!** (Schaden + extra Cash) | **`+10 %` Beute-Euro** |
| **9** | **Enton** | 🌀 Wasser/Psycho · Isarufer / Hunding | **Konfusion** (chaotischer Treffer / lenkt ab) | Manchmal witziger Zufalls-Bonus |
| **10** | **Fukano** | 🔥 Feuer · Ostbahnhof / Polizei-Nähe | **Flammensprint** (Nahkampf-Burst, kontert Hunde) | Warnt früher vor Polizei-Kontrollen |
| **11** | **Machollo** | 🥊 Kampf · McFit / Hinterhof | **Karateschlag** (bricht Schilde & Rüstung) | `+10 %` Nahkampf-Kraft |
| **12** | **Abra** | 🔮 Psycho · TUM / Ayahuasca | **Teleport** (1×/Kampf freier Spurwechsel/Flucht) | Sicheres Entkommen bei Aufgeben |
| **13** | **Relaxo** | 🛡️ Normal · Sendling / Biergarten | **Bodyguard-Block** (fängt 1 schweren Treffer ab) | `-15 %` erlittener KO-Schaden |
| **14** | **Dratini** | 🐉 Drache · *Selten am Praia do Barranco* | **Drachenwut** (starker Fern-Durchschlag) | Prestige-Trophäe + starker Allrounder |

**So spielt sich das Pokémon-System konkret:**
1. **Fangen auf der Karte:** Je nach Biom (Isar, Park, Nachtgassen, Bayerischer Wald, Strand) tauchen kleine wilde Pokémon-Icons auf. Mit **Pokéball (`120 €`)** oder **Superball (`280 €`)** aus dem Shop/Flohmarkt startet ein knackiges **10-Sekunden-Fang-Minispiel** (Timing-Wurfring + optionale Beere für leichteren Fang).
2. **Team-Limit & Box:** Maximal **2 aktive Pokémon** gleichzeitig dabei; weitere gefangene lagern in der **Sendlinger Pokémon-Box** (dort jederzeit tauschtbar).
3. **Einsatz in Kämpfen:**
   - **Bandenkampf ([gangCombat.js](file:///home/antigravity/project-love-fighter/src/features/gangCombat.js)):** Deine 2 Pokémon stehen als eigene kleine Begleiter-Einheiten auf dem `11×6`-Raster (Basis-Angriff + Signatur-Attacke auf Cooldown).
   - **Echtzeit-Gefechte (`launchPoliceFight`, `tactical_shootout`):** Laufen neben dir her und feuern automatisch ihre Element-Attacke.
   - **Little Fighter 2.5D & Love Worms:** Über eine **Assist-Taste** rufbar (z. B. Schiggy-Wasserstoß stößt Gegner ins Wasser, Pikachu-Donnerblitz betäubt kurz).
4. **Overworld & Bonus-Ideen:** Dein 1. Pokémon läuft auf der Karte hinter dir her (im Auto auf dem Beifahrersitz) und aktiviert seinen passiven Buddy-Effekt. Optional als cooles Extra: **2P-Pokémon-Duell (2 vs. 2)** im Park/Sendling sowie ein seltenes **„Team-Rocket“-Straßen-Event**!

---

### 5.2 Gesundheit (`🩺 HP 0–100`) statt Energie-Balken + Aufgeben & Beute

**Ehrliche Antwort zu deiner Frage „Was bewirkt der Energie-Balken überhaupt?“:**
Aktuell taucht `.energy` an **180 Stellen** in [legacyGame.js](file:///home/antigravity/project-love-fighter/src/legacyGame.js) auf — aber **spielerisch nur als redundante zweite Stamina-Bremse neben den Schritten (`stepsLeft`)**. Das nervt oft eher, als dass es Spaß macht. **Ersatz durch Gesundheit (`🩺 HP 0–100`) macht das Spiel deutlich logischer und spannender!**

| Bereich | Neue V2-Regel mit **`🩺 Gesundheit (0–100 HP)`** |
| :--- | :--- |
| **Friedliche Aktionen** *(TUM, Shops, Rätsel, Dates, Wimmelbilder, Pinball …)* | **Kein Energie-Verlust mehr!** Kosten nur noch normale **Schritte/Zeit** und ggf. Geld. |
| **Wann sinken HP?** | Bei **Treffern/Niederlagen** in Bandenkämpfen, Polizeigefechten, Shootouts, Straßenbanden, Little Fighter, Love Worms sowie schmerzhaften Pannen (Razzia-Unfall, Verfolgungsjagd-Crash, gescheiterter Heist). |
| **Aufgeben im Kampf** *(`🏳️ Aufgeben / Verhandeln`, solange `HP > 0`)* | • **Gegen Polizei:** Ergeben → `1 Runde Revier Ostbahnhof` + Abgabe von `🔥 Heißem Geld` (oder Kaution) — **HP bleiben gerettet!**<br>• **Gegen Gangs / Ladenbesitzer / Omas:** **Tribut zahlen** *(wahlweise `25 % Cash`, `1 Beute-Item` oder `ausgerüstete Waffe abgeben`)* → sofortiger Rückzug mit aktuellen HP! |
| **Total-KO (`0 HP` erreicht)** | Notaufnahme im **Klinikum Rechts der Isar**: `1 Runde Ausfall`, `350 € 💚` Arztrechnung, Verlust von `50 % 🔥 Heißem Geld`, Neustart mit **`50 HP`**. |
| **Heilung (`HP` auffüllen)** | Sendling `19:30-Dinner` (`+40 HP`), Oma Theas Grapefruit (`+35 HP`), **Hotel-Lazarett** (`100 % HP` für Spieler + Gang), Strand-Villa (volle Heilung/Runde), **Apotheken-Medikit** für unterwegs. |
| **Gewinn-Beute & witzige/sexy Trophäen** | • **Sieg vs. Polizei:** z. B. **`🔒 Polizei-Handschellen abgenommen`** → in Sendling einlösbar für eine frech-romantische/sexy Spezial-Nacht mit Tobi/Anni (`+❤️` + `Schepperlinge`-Buff!), **`🚔 Polizei-Kelle`** *(1× Verkehrskontrolle gratis abwinken)* oder **Elektro-Taser**.<br>• **Sieg vs. Gangs / Omas:** **Gegnerische Waffe direkt abnehmen** (Schläger, Katana, Uzi oder Jackpot-Minigun!), Reviergeld & Cash.<br>• **Sieg vs. Ladenbesitzer/Türsteher:** **`VIP-Rabattpass (-40 %)`** oder geheimer Hinterzimmer-Zugang. |

---

### 5.3 Echte bekannte Charaktere als Straßen-Passanten (`Overworld`)
Aktuell erzeugt `spawnInitialPedestrians` ([legacyGame.js](file:///home/antigravity/project-love-fighter/src/legacyGame.js#L54019-L54059)) **28 anonyme Platzhalter-Passanten** (`student`, `jogger`, `business`, `tourist`, `punk`, `hipster`).
- **V2-Änderung:** Statt anonymer Figuren laufen auf den Gehwegen **unsere echten bekannten Charaktere** herum — Freunde, Familie, Münchner NPCs & freie Gang-Mitglieder (alle mit eigenem Porträt/Design, jeweils passend zu ihrem Viertel!).
- Im Nahzoom sieht man ein dezentes Namens-Badge; im Vorbeifahren/Ansprechen kann man optional kurz winken, einen Tipp bekommen oder sie (bei freien Gang-Mitgliedern) sogar direkt unterwegs rekrutieren.
- **Vorteil für V3:** Genau diese 47 existierenden Charaktere werden dann nahtlos durch ihre **3D-Modelle** ersetzt — null weggeworfene NPC-Assets!

---

### 5.4 Endbosse als eigene Orte direkt auf der Stadtkarte (`2× 80`)
Statt tief in den Untermenüs von Heidelberg und Hunding versteckt zu sein, bekommen beide Endbosse **von Runde 1 an ihren eigenen, markanten Karten-Standort**:

| Neuer Endboss-Ort | Position auf der `38×24`-Karte | Freischalt-Bedingung | Status-Anzeige direkt auf der Karte |
| :--- | :---: | :---: | :--- |
| **🏔️ Helmuts Polarlicht-Hütte** | Nordwest-Bergkamm (`tileX: 2, tileY: 2`, angebunden an die West-Straße) | **2× Attribut ≥ `80`** *(aus Kraft / Hirn / Charme)* | Gesperrt: **`🔒 ENDBOSS · 2× 80`**<br>Frei: pulsierend **`👑 ENDBOSS FREI!`** |
| **📡 Werners Satelliten-Hof** | Bayerischer Wald Ost (`tileX: 35, tileY: 3`, direkt an der Ost-Straße) | **2× Attribut ≥ `80`** *(aus Kraft / Hirn / Charme)* | Gesperrt: **`🔒 ENDBOSS · 2× 80`**<br>Frei: pulsierend **`👑 ENDBOSS FREI!`** |

- **Hilfreiches Fortschritts-Panel beim Anklicken/Anfahren:** Zeigt exakt alle drei Attribute als Balken gegen die `80`-Marke (z. B. `💪 Kraft 72/80`, `🧠 Hirn 84/80 ✅`, `✨ Charme 61/80`) + **1-Klick-GPS** direkt zu **TUM** (`Hirn`), **McFit** (`Kraft`) oder **Retreat** (`Charme`).

---

## 6. Komplett-Audit aller Minispiele & Sequenzen (V2 Redesign-Plan)

**38 Canvas-Minispiele in [legacyGame.js](file:///home/antigravity/project-love-fighter/src/legacyGame.js)** + **12 Module in `src/features/`** wurden auditiert. Davon nutzen **24 Alt-Spiele noch keinerlei Hintergrundbild (`drawImage=False`)**.

### 6.1 Kategorie 1 — Großes Inhalts- & Design-Remake (**V2 Hauptfokus!**)

| Spiel / Modul | Ist-Zustand (Code-Audit) | Konkretes V2-Remake-Konzept |
| :--- | :--- | :--- |
| **Brieftaschenklau** (`pp-canvas`) | **Nur 379 Zeilen**, `0` Bilder, `7` Rechtecke & `4` Kreise! | **„Split-Screen Taschendieb 2.0“:** Oben/Links animiertes Pop-Art-Opfer im Gedränge (Wiesn/Bahnhof/Flohmarkt) mit sichtbarer Körpersprache (Maßkrug = sicher, Blick/Griff = `ROT!`). Hauptfeld: detaillierter **Röntgen-Querschnitt** durch Mantel/Handtasche/Rucksack mit Reißverschluss-Fächern, **Fallen** (Schlüsselbund, Mausefalle, Taschen-Chihuahua, klebrige Packung), **Ablenkungs-Taste** (`[SPACE]`) und gestaffelter Beute (Kleingeld → Brieftasche → Erpresser-Zweithandy). |
| **6:00-Uhr Panik-Razzia** (`rz-canvas`) | `0` Bilder; Möbel sind schlichte `fillRect`-Klötze; automatisches Verstecken beim Drüberlaufen. | **„Sendlinger Dachgeschoss-Razzia 2.0“:** Illustrierter Pop-Art-Grundriss eurer Dachgeschosswohnung inkl. **kippgefährdeter Rollküche**, Sofa, Waschmaschine, Balkon-Blumenkasten, DIN-EN-9100-Aktenordner, Spülkasten & losem Dielenboden. **2 Phasen:** (1) *Versteck-Sprint (~25 s)*: Beweise aktiv einräumen (Geräusch-Pegel + Rollküchen-Kipp-Risiko) + Kaffee/Kuchen-Tarnung; (2) *SEK-Durchsuchung (~15 s)*: Sichtkegel der Beamten scannen die Zimmer — du lenkst Kommissar Obermeier aktiv vom vollsten Versteck ab! |
| **Generische `microChallenges`** (`mc-canvas`) | An **10+ Orten** derselbe abstrakte Balken-/Kreistest. | **Ortsspezifische Pop-Art-Vignetten:** Eigenes Motiv & passende Props je Ort (TUM-Laserpult, Schamanen-Eistonne, Monikas Kuchenstapel, McFit-Hantelbank). `tactical_shootout` bekommt echte Deckungs-Kulisse + Gang-/Pokémon-Auto-Feuer. |
| **Heist- & Technik-Spiele ohne Kulisse** (`cl`, `av`, `hw`, `wt`, `cp`, `wd`, `lh`, `pt`, `mm`) | `drawImage=False`, teils reine Linien/Boxen. **Duplikat:** `hw-canvas` vs. [carHijackMini.js](file:///home/antigravity/project-love-fighter/src/features/carHijackMini.js)! | **Altes `hw-canvas` abschaffen** (alles über das starke 3-Stufen-[carHijackMini.js](file:///home/antigravity/project-love-fighter/src/features/carHijackMini.js)). Übrige erhalten illustrierte Pop-Art-Close-Up-Kulissen (Schließzylinder, Spionage-Koffer, satirische Münchner Druckplatten, Schweißmaske, Panzerzug, MediaMarkt-Gänge). |
| **Kurze Freundes-Quests & Mini-Szenen** (`np`, `ad`, `ca`, `pw`, `jk`, `nt`, `rd`, `pk`) | Sehr kurz (teils 179–236 Z.), ohne Hintergrund. | Ausbau auf **2–3 steigende Phasen/Wellen** + echte Pop-Art-Kulissen (Backstube, Careteria-Bühne, Schlafzimmer mit Crazy-Frog-Wecker, Rooftop-Lounge, Spielplatz). |
| **Polizei-Flucht & Eilfunk-Rennen** (`pe`, `pr`, `pf`) | `drawImage=False`, simple Balken. | **High-Speed-Optik:** Asphalttextur, Blaulicht-Kegel, Speed-Lines & Münchner Silhouetten (SWM-Heizkraftwerk, Frauenkirche) im Randstreifen. |

### 6.2 Kategorie 2 — Kult-Hommagen (Authentizität + Retro-Pop-Art-Detailgrad)

| Klassiker-Spiel | V2-Ziel (Wiedererkennung + Pop-Art-Rahmen) |
| :--- | :--- |
| **Wiesn-Moorhuhn** (`mh-canvas`) | **Komplettes Hommage-Upgrade:** Parallax-Alpen-/Wiesn-Kulisse, echte Hühnergrößen (nah/mittel/fern), Schrotpatronen-Nachladeleiste unten, Bonus-Ziele (Vogelscheuche, Maßkrug, Zeppelin) & Wiesn-Zielvisier. |
| **Love Worms** ([loveWorms.js](file:///home/antigravity/project-love-fighter/src/features/loveWorms.js)) | **NEU: 2 zufällige mitkämpfende NPC-Banden/Gangs!** *(z. B. Bloods, Polizei-Trupp, Wütende Omas, Trump-Truppe o. a. — 4-Fraktionen-Artillerie-Chaos inkl. zufälliger Waffen, Pokémon-Assist, mehr Gelände-Details & klarem Wind-Banner!)* |
| **Little Fighter 2.5D** ([littleFighterArena.js](file:///home/antigravity/project-love-fighter/src/features/littleFighterArena.js)) | Detailreiche **Pop-Art-Sprites für Möbel/Items** (keine Viereck-Stühle mehr!), ortsspezifische Arenen (McFit, Hinterhof, Hafen), Hit-Stop & **Pokémon-Assist**. |
| **Space Cadet Pinball** ([retroPinball.js](file:///home/antigravity/project-love-fighter/src/features/retroPinball.js)) | Windows-XP-3D-Pinball-Tischgefühl mit plastischen Rampen, Mission-Lights, Dot-Matrix-Display oben im Bezel & Sound-Jingles. |
| **MS-DOS Dstroy** ([dstroyArena.js](file:///home/antigravity/project-love-fighter/src/features/dstroyArena.js)) & **Bomberman** (`bm-canvas`) | Retro-Arcade-Bezel, schärfere Monster/Bomben, Kettenreaktions-Feuer mit Tusche-Kontur & Power-Up-Legende. |
| **MS-DOS Airhockey/Pong** ([airhockeyPong.js](file:///home/antigravity/project-love-fighter/src/features/airhockeyPong.js)) & **Curve Fever** ([curveFever.js](file:///home/antigravity/project-love-fighter/src/features/curveFever.js)) | Röhrenmonitor-Bezel mit sanften Scanlines, Funken-Spuren, klarem Score-Counter & 2P-Belegungsanzeige. |
| **Doodle Jump** ([doodleJumpRooftop.js](file:///home/antigravity/project-love-fighter/src/features/doodleJumpRooftop.js)), **Loopz/Pipe Dream** ([pipeDream.js](file:///home/antigravity/project-love-fighter/src/features/pipeDream.js)) & **Tetris** (`tt-canvas`) | Münchner Rooftop-Himmel, Kupfer-/Neon-Rohre mit fließender Flüssigkeit bzw. Schmuggler-Holzkisten im einheitlichen `ComicStageShell`. |
| **Autoscooter** (`as-canvas`) & **Top-Down-Drift** (`gta-canvas`) | Wiesn-Zeltboden mit Funken-Decke & detailreichen Scootern; schärfere Straßen-/Lagunen-Texturen mit Reifenspuren. |

### 6.3 Kategorie 3 — Bereits starkes Fundament (Nur `ComicStageShell`-Angleichung)
- **4× Wimmelbilder** (`ho-canvas`), **Sunset Mixology Lab** (`mx-canvas`), **Schach** (`sk-canvas`), **8-Ball-Billard** (`pb-canvas`), **Kreuzworträtsel** (`crossword_arena`), **TUM Mathe-Blitz** (`mb-canvas`)
- **Paar-Debatten, Telefon-, KI- & Bestechungs-Rätsel** *(inkl. Tipp-System aus v1.6)*
- **3-Stufen Auto-Kapern** ([carHijackMini.js](file:///home/antigravity/project-love-fighter/src/features/carHijackMini.js)), **11×6 Bandenkampf** ([gangCombat.js](file:///home/antigravity/project-love-fighter/src/features/gangCombat.js))
- **Helmut Finale** ([helmutFinale.js](file:///home/antigravity/project-love-fighter/src/features/helmutFinale.js)) & **Werner Finale** ([wernerFinale.js](file:///home/antigravity/project-love-fighter/src/features/wernerFinale.js) + `bn-canvas`)

---

## 7. Tiefen-Analyse & Rebalancing der Punktemechanik (`❤️` / `€ 💚` / `€ 🔥`)

> [!WARNING]
> **Befund aus dem Code-Audit ([legacyGame.js](file:///home/antigravity/project-love-fighter/src/legacyGame.js)):** Aktuell ist die Balance stark inflationär — Geldwäsche wird rechnerisch bestraft, Spiele enden nach 5–6 Runden und Endbosse/Gangs lohnen sich kaum.

### 7.1 Die 5 Balance-Befunde im Ist-Zustand (`v1.6.1`)
1. **Heißes Geld × Schepperlinge sprengt die Presets (`2.500 / 5.000 / 10.000 ❤️`):** `einheitskugel` (`1.350 €`, Basis `1.180 ❤️`) × `2.5×` × `1.25×` = **`~3.680 ❤️` in einem einzigen Kauf!** DIY-Schweißen (`260 €`) bringt `~1.875 ❤️`.
2. **Geldwäsche (`UV-Wäsche`, `0.92×`) lohnt sich nicht:** Nicht-Waschen gibt `~2,2×` mehr Geschenkwert, und `bu()` addiert fast überall `cleanMoney + hotMoney` — Schwarzgeld funktioniert sogar legal an TUM, Autohaus & MediaMarkt.
3. **Endbosse kamen bisher zu spät (`2× 90`)** und zahlten nur `1.500–1.650 ❤️` → **in V2 angepasst auf `2× 80` + eigene Karten-Orte + `+2.500 ❤️`!**
4. **88 `hu()`-Aufrufe** verteilen überall Gratis-`❤️` (selbst bei reinem Training/Rätsel/Billard).
5. **Teure Gangs (`980–2.450 €`)** amortisieren sich ohne laufendes Revier-Einkommen kaum.

### 7.2 Das neue V2-Wirtschafts- & Punktesystem

```mermaid
flowchart TD
    A["🔥 Coups &amp; Heists<br/>Brieftasche, Tresor, Postzug, Straßenbanden"] --> B["🔥 Heißes Geld<br/>+ Fahndung ⭐ / Razzia-Risiko &gt; 800 €"]
    B --> C["🕶️ Unterwelt<br/>Waffen, Gang, Bestechung, Pokébälle,<br/>Schwarzmarkt-Geschenk (max. 1,5×)"]
    B -->|"waschen (UV / Hehler / Hafen)"| D["💚 Sauberes Geld"]
    E["💼 Jobs, Rätsel &amp; Minispiele"] --> D
    D --> F["🎓 Ausbildung &amp; Lifestyle<br/>TUM / McFit / Retreat → Attribute<br/>Autohaus, Wohnungen, MediaMarkt, Klinik"]
    F -->|"2× Attribut ≥ 80"| G["👑 Endbosse auf der Karte<br/>Helmut-Hütte &amp; Werner-Hof (+2.500 ❤️)"]
    C --> H["❤️ Große Liebhaber-Punkte<br/>Sendling-Übergabe, Dates, Handschellen-Nacht,<br/>Debatten &amp; Story-Finale"]
    D --> H
    G --> H
```

- **Strikte Geldtrennung:** Legale Orte (TUM, Autohaus, Mieten, MediaMarkt, Klinik, offizieller Juwelier-Ring) verlangen **`💚 Sauberes Geld`**; Unterwelt (Waffen, Gang, Bestechung, Kredithai, Schwarzmarkt) akzeptiert **`🔥 Heißes Geld`** (oder `💚`).
- **Gedeckelte Multiplikatoren:** `hotMultiplier` bei Geschenken max. **`1.25× – 1.50×`** (statt `2.5×`); `Schepperlinge` **`+20 %`**; DIY-Schweißen **`~650–850 ❤️`** bei `450 € 💚`.
- **Klare Rollenverteilung:** Reine Geld-/Trainings-/Heist-Spiele zahlen max. `0–60 ❤️` Flavor-Bonus; die großen `❤️` kommen aus **Sendling-Geschenken, Dates, sexy Trophäen-Nächten, Paar-Debatten & Endboss-Finalen**.
- **Gang-Revierkontrolle:** Gewonnene Revierkämpfe (Hafen, Bucht, Strand) bringen **4–5 Monate lang `+250 bis +400 € 🔥/Monat`** + Wegzoll im 2P-Modus.
- **Neue Ziel-Presets:**

| Preset | Ziel (`❤️`) | Geplante Spieldauer | Besonderheit |
| :--- | :---: | :---: | :--- |
| **⚡ Feierabend-Runde** | **`4.000 ❤️`** | ~6–8 Monate | Ohne Endboss-Pflicht, Preise `0.7×` |
| **🔥 Sendling-Standard** *(Empfohlen)* | **`9.000 ❤️`** | ~12–15 Monate | Voller Loop inkl. Gang, Pokémon, Revieren & 1 Finale (`2× 80`) |
| **👑 Epische Liebes-Saga** | **`18.000 ❤️`** | ~20–25 Monate | Volles Imperium, Outfits, Luxus-Flotte & Finale |

---

## 8. Konkreter Umsetzungs-Fahrplan für V2 (Meilensteine M1–M7)

Jeder Meilenstein endet mit **Playwright-Prüfsuite (0 Fehler)**, **GitHub-Commit/Tag** und **Windows-`.exe`-Build**.

- [x] **V2-M1 — Architektur-Fundament, Asset-Auslagerung & echte Passanten**
  - Entflechtung von `legacyGame.js` in ES-Module, Base64 → `public/assets/`, zentraler `InputManager` & `ComicStageShell`
  - **Echte bekannte Charaktere** als Straßen-Passanten statt anonymer Platzhalter
- [x] **V2-M2 — Wirtschaft 2.0, Gesundheit (`HP`) & Endboss-Kartenorte (`2× 80`)**
  - Strikte `🔥`/`💚`-Trennung, gedeckelter `hotMultiplier`, `hu()`-Bereinigung, Revier-Einkommen, Ziel-Presets (`4.000 / 9.000 / 18.000 ❤️`)
  - **Gesundheit (`HP 0–100`) ersetzt Energie komplett** — inkl. Aufgeben/Tribut/Revier, Notaufnahme, Heilung & witziger/sexy Siegbeute (Handschellen-Nacht, Waffen abnehmen, VIP-Pass)
  - **Helmuts Hütte** & **Werners Hof** als eigene Karten-Orte mit **`2× 80`**-Fortschrittspanel & GPS
- [x] **V2-M3 — Gen-1-Pokémon-Mini-System & Kleiderschrank/Outfits**
  - **14 Gen-1-Pokémon** (Pflicht: Pikachu, Schiggy, Gengar + 11 Basisformen), Fang-Minispiel, Sendlinger Box, max. 2 aktiv in Bandenkampf, Echtzeit-Gefechten, LF2, Love Worms & Overworld
  - **Kleiderschrank & situative Outfits** für Tobi & Anni (inkl. oberkörperfrei/sexy) + **Korrektur von Tobis Handrücken-Tattoo**
- [x] **V2-M4 — Großes Remake der „Sorgenkinder“**
  - **Brieftaschenklau 2.0** (Split-Screen + Röntgen-Tasche + Fallen + Ablenkung)
  - **Sendlinger Dachgeschoss-Razzia 2.0** (2 Phasen, Rollküche, SEK-Sichtkegel, Obermeier-Ablenkung)
  - Ortsspezifische Vignetten für generische `microChallenges` + Zusammenlegung `hw-canvas` → [carHijackMini.js](file:///home/antigravity/project-love-fighter/src/features/carHijackMini.js)
- [x] **V2-M5 — Pop-Art-Kulissen für Heist-, Technik-, Polizei- & Freundes-Minispiele**
  - Illustrierte Kulissen für Tresor, Dietrich, Druckerei/UV, Richtmikrofon, Schweißen, Postzug, MediaMarkt, Polizei-Flucht & die 5 Freundes-Quests
- [x] **V2-M6 — Kult-Hommagen-Feinschliff**
  - **Wiesn-Moorhuhn 2.0** (Parallax-Wiesn, echte Hühnergrößen, Nachladeleiste, Bonus-Ziele)
  - **Love Worms 2.0** mit **2 zufälligen mitkämpfenden NPC-Banden/Gangs** (+ Pokémon-Assist)
  - Arcade-Bezels & Sprite-Upgrade für Little Fighter (echte Möbel!), Pinball, Dstroy, Bomberman, Pong, Curve Fever, Doodle Jump, Pipe Dream & Tetris
- [x] **V2-M7 — V2.0-Gold-Abschluss & 4-Seiten-Turnaround-Sheets**
  - Karten-Geometrie (`src/world/mapDataV2.js`) & Animations-/Outfit-/Socket-/47-Figuren-Schema (`src/core/v3CharacterSchema.js`) final auf `2.0.0-gold` eingefroren (inkl. 42 begehbarer Wohnhäuser & `80+`-Bereinigung)
  - Aus Drive-Ordner **`Personen und Autos (Originalbilder)`** die 4 `1024×1024` Pop-Art-Turnaround-Sheets erstellt (**Tobi**, **Anni**, **Ford Mustang**, **VW Eos**) unter `public/assets/turnarounds/` → **Sprungbrett in V3 (Tripo3D + Three.js)!**

---

## 9. Kurze Checkliste vor dem Startschuss

1. **Pokémon-14er-Liste:** Passt die Auswahl *(Pikachu, Schiggy, Gengar, Glumanda, Bisasam, Evoli, Pummeluff, Mauzi, Enton, Fukano, Machollo, Abra, Relaxo, Dratini)* oder willst du 1–2 tauschen?
2. **Geldtrennung (`🔥` vs. `💚`) & Pflicht-Finale (`2× 80`):** Passt beides so?
3. **Gang-Revierkontrolle:** Gewonnene Revierkämpfe bringen monatliches Reviergeld & Wegzoll im 2P-Modus?
4. **Fotos in Drive `Personen (Originalbilder)`:** Lad sie ganz entspannt hoch, während wir V2 bauen — wir nehmen sie dann ab **V2-M3 / V2-M7** direkt auf!
5. **Start mit V2-M1:** Sobald du das Go gibst, starte ich direkt mit **V2-M1** *(Architektur, Asset-Auslagerung, `ComicStageShell` & echte Charaktere als Straßen-Passanten)*.
