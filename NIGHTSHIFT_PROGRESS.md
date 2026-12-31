# 🌙 NIGHTSHIFT PROGRESS — Project Love Fighter v4.0 („Honey After-Rain“ & Full Overhaul)

- **Branch:** `feat/v4.0-honey-overhaul`
- **Backup-Tag vor Start:** `v3.12b-pre-v4` (Commit `f2116f9`)
- **Ziel-Release:** `v4.0.0` (Merge in `main` + `git push origin main --tags`)

---

## 📊 Rechnerische Gegenprüfung: `2× 80` Endboss-Erreichbarkeit (Welle 1 Pflicht-Check)

- **Startwerte-Deckel:** `Kraft + Hirn + Charme ≤ 110` → typischer Start z. B. `Kraft 36 / Hirn 38 / Charme 34` (Summe `108`).
- **Fehlbetrag bis `80` in 2 Haupt-Attributen:** ca. **`42–44 Punkte`** je Attribut.
- **Verfügbare Quellen trotz `5-Runden-Cooldown` & `max. 2 Aktionen/Ort & Runde`:**
  - **Hirn (`+42` bis Runde 10–12):**
    - TUM hat 4 eigenständige Logik-Varianten + Seminar/Prüfung (`je +6 bis +8 Hirn`), je 2 pro Besuch nutzbar → allein in Runde 1 & 2 bereits `+24 bis +28 Hirn`, ab Runde 6/7 erneut spielbar (`+24 Hirn`).
    - Dazu verteilte Hirn-Quellen ohne Orts-Stau: *Schach* (`+4`, Almbachstraße & Heidelberg), *Sperrmüll-Sprengung* (`+4`), *Tresorknacken* (`+4`), *KI-Impro / Careteria* (`je +4`), *Monikas Kühlschrank* (`+4`), *Schamanen-Rätsel* (`+4`), *Gefühlsknoten* (`+4`), *Christianes Umzug* (`+2`). → **Über +65 Hirn ohne Cooldown-Blockade innerhalb von 8–10 Runden erreichbar!**
  - **Kraft (`+44` bis Runde 10–12):**
    - McFit & Park Training / Sparring / Arena (`je +5 bis +6 Kraft`, 2 verschiedene Aktionen pro Runde = `+10 bis +12`, nach 5 Runden erneut = `+22`).
    - Verteilt auf weitere Orte: *Sperrmüll-Sprengung* (`+4`), *Balkon-Kletter-Sprint* (`+2`), *Handstand-Kurs* (`+4`), *Choreografie üben* (`+6`), *Spanner abwehren* (`+4`), *Christianes Umzug* (`+4`), *Patrick Eicher-Parcours* (`+4`), *Eisbad* (`+2`). → **Über +52 Kraft in 8–11 Runden erreichbar!**
  - **Charme (`+46` bis Runde 10–12):**
    - Retreat / Ganswoanders (*Erotik-Kreuzwort* `+4`) / SoneBite (*Handstand* `+6` + *Choreografie* `+6` = `+12` in 1 Besuch!) / Therme (*Spanner* `+6`) / Bahnwärter (*Container-Kunstwerk* `+6`) / Club & Flipper (`je +6`) / *Gefühlsknoten* (`+4`) / *Eisbad* (`+2`). → **Über +56 Charme in 7–10 Runden erreichbar!**
- **Ergebnis:** `2× 80` ist in einer regulären Standard- (`12–15 Monate`) und Epik-Partie (`20–25 Monate`) flüssig und abwechslungsreich erreichbar, während die 5-Runden-Sperre monotones Grinding eines einzigen Spiels verhindert.

---

## ✅ Wellen-Checkliste & Live-Log

- [x] **Vorbereitung:** `.gitignore` geprüft, Tag `v3.12b-pre-v4` gesetzt, Branch `feat/v4.0-honey-overhaul` erstellt, Build-Pipeline verifiziert.
- [x] **Welle 1 (ABGESCHLOSSEN & VERIFIZIERT – 19/19 Checks PASS):** Kernregeln (`≤110` Start, `5s`-Countdown + `__PLAYWRIGHT_FAST_COUNTDOWN__`, `ActionCooldownEngine` 2/Ort & 5 Rd., 0 Energie, keine Titel-Klammern, 4er-Auto-Rotation, 22 aktive Fahrzeuge & **47 echte 2D-Pop-Art-Top-Down-Fahrzeugsprites**, weiche Lenkung + Rückwärtslenk-Fix & `1.000` Schritttempo-Parität, HUD/Menü/Werte-Rebalancing) → Build Exit 0 + `verify_v4_wave1.py` 19/19 PASS + Screenshots `abnahme_v4/welle_1/01..06`.
- [x] **Welle 2 (ABGESCHLOSSEN & VERIFIZIERT – 17/17 Checks PASS):** 3D-Straßen- & Pflaster-Fixes (`olympia_ave`, `ladenburger_str`, `CAFE_SCHWABING_TERRACE_POLY`), `Ganswoanders` 3D-Hexenhaus (`Pizza` -100 € → 100 HP & `Erotik-Kreuzworträtsel`), große `3D-IKEA-Filiale` mit animiertem 3D-Helmut ab `2× 80`, `Pokécenter / Krankenhaus` (`0 HP` KO-Respawn mit 1 Runde Pause & 100 HP Team-Heilung, `Nasenspray` +40 HP & `Geklauter Rollstuhl`), `Kreditstube West` + `10.000 €` Kredit-Schieberegler (`15 %` Zinsen/Runde, Inkasso ab 4 Rd., parallele Übernahme Tobi & Anni), 3–4er Gang-Gruppen + Sichtkegel-Aggro, 6 laufende Spielplatz-Kinder, Moonwalk-Fix, globale 3-Runden-Einbruchs-Sperre + Beute-Markierung + **Grafik-Upgrade „Honey After-Rain“ (Default beim Start, Half-Res Planar-Reflector, Depth-AO, HDR-Bloom, AgX Honey-Grading, Clearcoat-Fahrzeuge mit HDR-Rücklichtern & Depth-getestetes Post-FX-freies Layer-2 3D-Label-Overlay, 0 WebGL-Warnungen)** → Build Exit 0 + `verify_v4_wave2.py` 17/17 PASS + Screenshots `abnahme_v4/welle_2/01..11`.
- [x] **Welle 3 (ABGESCHLOSSEN & VERIFIZIERT – 15/15 Checks PASS):** Kleiderschrank (Tobi exakt 4 Outfits: *Streetwear, Lederjacke, Sport, Date*; Anni exakt 3 Outfits mit schulterlangen Haaren: *Streetwear, Sport, Sexy Abend*, 0 Klammern, 0 „McFit“ in Titeln) **live sichtbar in 3D & 2D** + 11 idempotent generierte Tripo3D-GLB-Modelle auf Disk (`3.435` Credits Restguthaben; bei Tripo-Rig-Queue-Stau automatisch mit prozeduraler 3D-Walk/Idle-Animation veredelt) + 23 Pokémon inkl. *Brian Griffin* & *SpongeBob Schwammkopf* (3D-Overworld, Pokébox & echte **Top-Down-Perspektive** im *Feuergefecht*) + 24 Gangmitglieder inkl. *Dunkles Magier-Mädchen, Yugi Muto, Stewie Griffin, Peter Griffin* (Pop-Art-Porträts, 2D-Top-Down-Accessoires & 3D-GLBs) → Build Exit 0 + `verify_v4_wave3.py` 15/15 PASS + Screenshots `abnahme_v4/welle_3/01..12`.
- [ ] **Welle 4 (IN ARBEIT):** Geschenke-Katalog 2.0 (inkl. 20.000-€-Schachbrett-Insider & Handschellen-Übergabe) + Taschendiebstahl-Beweise/Pokébälle + alle **10 neuen/überarbeiteten Minispiele** + Karibik-Schmuggelfahrt mit Fahrzeugschaden + neue Wimmelbilder → Build + Playwright + Push.
- [ ] **Welle 5:** Beide Endbosse komplett neu mit **eigenständigen Tobi- & Anni-Editionen** (IKEA ~120s-Abenteuer mit Shiny Pokémon & Werner „Böse Nachbarn“ mit 5–6 voll illustrierten Räumen, Türen, Unten-HUD & Kombo-Streichen) → Build + Playwright + Push.
- [ ] **Welle 6:** `F9`-Developer-Center Komplettierung + Live-Grafikregler (`Honey After-Rain` Default, `Honey Dusk`, `Klassik Tag`), FPS- & Referenz-Abnahme, `ABNAHMEBERICHT_V4_0.md`, Merge in `main`, Tag `v4.0.0` & Push `--tags`.
