# Project Love Fighter (v1.4)

Neo-Retro Pop-Art Liebes- & Unterwelt-Strategiespiel für **Prollo des Vertrauens & Mausi**, inspiriert von *Crime Fighter (1993)* – verpackt als **Vite Singlefile HTML** und **Tauri v2 Windows-Desktop-App (`.exe`)**.

## ✨ Highlights in v1.4
- **20 echte Retro Pop-Art Gang-Porträts:** Alle 20 Gangmitglieder (inkl. Brecher-Berti, Eisen-Igor, Zoran, Harley Quinn, John Cena, John Wick, Cyber-Arnie, Beatrix, Lara Croft, Chuck Norris, B.A. Baracus, Rambo, Bud Spencer, Wednesday, Heisenberg Jr., Wade & Furiosa) besitzen eigene handgestylte Pop-Art-Porträts im Stil von Prollo & Mausi.
- **Love Worms 2.5:** Größere zerstörbare Arenen (`1280×600` mit sanfter Kamera & **`🔭 Karte`**-Übersicht), **Sprung & Rückwärtssalto**, **kein Schießen mit Fäusten** (reiner Nahkampf!) und goldene **🔫 Waffen-Kisten**, die vom Himmel fallen.
- **Frei anpassbare 2P-Steuerung:** Über **`⌨️ Steuerung`** in jedem Multiplayer-Minispiel sowie in der Zentrale unter **`⚙️ Optionen [O]`** lassen sich alle Tasten für **Spieler 1 & Spieler 2** frei belegen und lokal speichern.
  - **Little Fighter 2.5D Standard-Belegung:**
    - **P1:** `8 4 5 6` (Bewegung) · `-` (Kombo) · `.` (Sprung) · `,` (Block) · `M` (Spezial)
    - **P2:** `T F G H` (Bewegung) · `Q` (Kombo) · `A` (Sprung) · `Y` (Block) · `E` / `Q+A` (Spezial)
- **Tauri v2 Windows-Desktop-App (`.exe`):** GitHub Actions baut bei jedem Push automatisch:
  - `Project_Love_Fighter_Portable.exe` (schlanke Einzeldatei)
  - NSIS-Setup-Installer (`.exe`)
  - MSI-Installer (`.msi`)
  - Mit nativen Save/Load-Schnittstellen (`save_game_file`, `load_game_file`) im AppData-Ordner.

## 🖥️ Windows `.exe` herunterladen
Öffne im Repository den Tab **Actions** → letzter Lauf von **Build Windows EXE (Tauri)** → **Artifacts → `Project-Love-Fighter-Windows-EXE`** (oder bei getaggten Releases direkt unter **Releases**).

## 🛠️ Lokal entwickeln & bauen
```bash
npm install
npm run build        # Wendet Patches an & baut dist/index.html
npm run dev          # Lokaler Dev-Server
npx tauri build      # Baut Windows .exe (auf Windows mit Rust & WebView2)
```
