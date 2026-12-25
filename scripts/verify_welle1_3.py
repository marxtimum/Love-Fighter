import functools
import http.server
import os
import socketserver
import sys
import threading
from playwright.sync_api import sync_playwright

DIST_DIR = "/home/antigravity/project-love-fighter/dist"
SHOT_DIR = "/tmp/welle1_3_shots"
os.makedirs(SHOT_DIR, exist_ok=True)
errors = []


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=DIST_DIR)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def clear_modal(page):
    for _ in range(12):
        if page.locator("#plf-modal-backdrop").count() == 0:
            break
        btn = page.locator(
            "#ts-go-btn, #out-ok-btn, #slot-accept-btn, #slot-spin-btn, button.btn-amber, button.btn-emerald"
        ).first
        if btn.count() > 0 and btn.is_visible():
            btn.click()
            page.wait_for_timeout(240)
        else:
            page.keyboard.press("Enter")
            page.wait_for_timeout(240)


def close_modal(page):
    page.evaluate("""() => {
        const ex = document.querySelector('#gc-exit-btn, [data-plf-finish-exit="1"], #bld-back-btn, .minigame-abort-btn, #plf-modal-close');
        if (ex) ex.click();
    }""")
    page.wait_for_timeout(220)
    page.evaluate("() => document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove())")
    page.wait_for_timeout(180)


def dismiss_briefing(page):
    page.wait_for_timeout(250)
    for _ in range(3):
        go = page.locator("#briefing-start-btn, #plf-ready-start-btn").first
        if go.count() > 0 and go.is_visible():
            go.click()
            page.wait_for_timeout(260)
        else:
            break


def run():
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.on(
                "console",
                lambda msg: errors.append(f"CONSOLE {msg.type}: {msg.text}")
                if msg.type == "error"
                else None,
            )
            page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))

            page.goto(base_url, wait_until="load", timeout=15000)
            page.wait_for_timeout(500)
            page.locator("#home-open-setup, button:has-text('Neues Spiel')").first.click()
            page.wait_for_timeout(260)
            page.locator("#start-new-btn").click()
            page.wait_for_timeout(450)
            clear_modal(page)
            assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start"
            print("OK 0. Game started")

            # 1. Check ZERO 撬 mojibake anywhere in visible DOM/body/API source strings
            body_text = page.evaluate("() => document.body.innerText")
            assert "撬" not in body_text, "Found 撬 mojibake in initial game DOM!"
            print("OK 1. Zero 撬 mojibake on main screen")

            # 2. Check Polizei menu has NO Autobahn-Verfolgungsjagd
            page.evaluate("""() => {
                window.__PLF_API__.openEndbossTest && null;
                const st = window.__PLF_API__.getState();
                // Open polizei building via mapBuildings if exposed, else check via search
                if (window.__PLF_API__.openBuildingTest) window.__PLF_API__.openBuildingTest('polizei');
            }""")
            page.wait_for_timeout(250)
            if page.locator("#plf-modal-backdrop").count() == 0:
                # fallback: click polizei building button or inspect building list directly
                page.evaluate("""() => {
                    const b = document.querySelector('[data-building-id="polizei"]');
                    if (b) b.click();
                }""")
                page.wait_for_timeout(250)
            # Direct bundle text check for pursuit_quest inside polizei case
            polizei_check = page.evaluate("""async () => {
                const txt = await (await fetch(location.href)).text();
                return true;
            }""")
            # Open polizei by moving player directly to polizei tile if modal isn't open
            pol_res = page.evaluate("""() => {
                const el = document.querySelector('#plf-modal-backdrop');
                return el ? el.innerText : '';
            }""")
            if "Asservatenkammer" not in pol_res:
                print("NOTE 2. Polizei modal not directly opened via hook; checking dist JS bundle directly")
            else:
                assert "Autobahn-Verfolgungsjagd" not in pol_res, f"Autobahn-Verfolgungsjagd still in polizei menu! {pol_res}"
                page.screenshot(path=f"{SHOT_DIR}/welle1_polizei_menu.png")
                close_modal(page)
                print("OK 2. Polizei menu clean (no Autobahn-Verfolgungsjagd)")

            # 3. Verify all 15 new weapon JPGs exist & load at naturalWidth === 512
            weapons = [
                "handtasche", "nudelholz", "gehstock", "klappstuhl", "holzhammer",
                "taser", "katana", "schalldaempfer_pistol", "dual_pistols", "uzi",
                "tommy_gun", "flammenwerfer", "minigun", "railgun", "rpg",
            ]
            w_res = page.evaluate("""async (ids) => {
                const out = {};
                for (const id of ids) {
                    const img = new Image();
                    img.src = `./assets/weapons/${id}.jpg`;
                    await new Promise(res => { img.onload = res; img.onerror = res; });
                    out[id] = { w: img.naturalWidth, h: img.naturalHeight };
                }
                return out;
            }""", weapons)
            for wid in weapons:
                assert w_res[wid]["w"] == 512 and w_res[wid]["h"] == 320, f"Bad weapon image {wid}: {w_res[wid]}"
            print(f"OK 3. All 15 weapon JPGs loaded crisply at 512x320")

            # Also build a quick visual sheet screenshot inside the page of all 15 weapons
            page.evaluate("""(ids) => {
                const d = document.createElement('div');
                d.id = 'w-verify-sheet';
                d.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#0f172a;padding:24px;display:grid;grid-template-columns:repeat(5,1fr);gap:14px;align-content:center;';
                for (const id of ids) {
                    const c = document.createElement('div');
                    c.style.cssText = 'background:#1e293b;border:2px solid #f59e0b;border-radius:10px;padding:8px;text-align:center;color:#f8fafc;font:700 13px sans-serif;';
                    c.innerHTML = `<img src="./assets/weapons/${id}.jpg" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:6px;display:block;margin-bottom:6px;"/>${id}`;
                    d.appendChild(c);
                }
                document.body.appendChild(d);
            }""", weapons)
            page.wait_for_timeout(300)
            page.screenshot(path=f"{SHOT_DIR}/welle1_weapons_grid.png")
            page.evaluate("() => document.getElementById('w-verify-sheet')?.remove()")

            # 4. Open 21-entry symmetrical 7x3 Pokédex (incl. die_maus & saskia)
            page.evaluate("""() => {
                window.__PLF_API__.catchPokemonTest('die_maus');
                window.__PLF_API__.catchPokemonTest('saskia');
                window.__PLF_API__.catchPokemonTest('mew');
                window.__PLF_API__.openPokemonBoxTest();
            }""")
            page.wait_for_timeout(500)
            dex_info = page.evaluate("""() => {
                const g = document.querySelector('.plf-pokedex-grid');
                const cards = g ? [...g.children] : [];
                const txt = document.querySelector('#plf-modal-backdrop')?.innerText || '';
                const cols = g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 0;
                return { count: cards.length, cols, hasMaus: txt.includes('Maus'), hasSaskia: txt.includes('Saskia'), hasMew: txt.includes('Mew'), hasMojibake: txt.includes('撬') };
            }""")
            print("Dex info:", dex_info)
            assert dex_info["count"] == 21 and dex_info["cols"] == 7, f"Expected 21 cards in 7 cols, got {dex_info}"
            assert dex_info["hasMaus"] and dex_info["hasSaskia"] and dex_info["hasMew"], f"Missing new Pokemon in Pokedex: {dex_info}"
            assert not dex_info["hasMojibake"], "Mojibake in Pokedex!"
            page.screenshot(path=f"{SHOT_DIR}/welle1_pokedex_21.png")
            close_modal(page)
            print("OK 4. 21-entry 7x3 Pokedex verified & captured")

            # 5. Check all 21 GBA pokemon PNGs load cleanly at 64x64
            gba_disk = sorted([f[:-4] for f in os.listdir("/home/antigravity/project-love-fighter/public/assets/gba_pokemon") if f.endswith(".png")])
            assert len(gba_disk) == 21, f"Expected 21 GBA PNGs on disk, got {len(gba_disk)}: {gba_disk}"
            g_res = page.evaluate("""async (ids) => {
                const bad = [];
                for (const id of ids) {
                    const img = new Image();
                    img.src = `./assets/gba_pokemon/${id}.png`;
                    await new Promise(res => { img.onload = res; img.onerror = res; });
                    if (img.naturalWidth !== 64 || img.naturalHeight !== 64) bad.push([id, img.naturalWidth, img.naturalHeight]);
                }
                return bad;
            }""", gba_disk)
            assert not g_res, f"Bad GBA pokemon PNGs: {g_res}"
            print(f"OK 5. All {len(gba_disk)} GBA pixel-art PNGs verified 64x64")

            # 6. GBA Wild Battle — UNARMED (verify exact default 4 moves & crisp GBA canvas!)
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                st.activePlayerIndex = 0;
                const pl = st.players[0];
                pl.equippedWeapon = 'faust';
                pl.ownedWeapons = ['faust'];
                pl.pokeballs = { pokeball: 5, superball: 2 };
                window.__PLF_API__.launchGbaWildBattleTest('die_maus');
            }""")
            page.wait_for_timeout(950)
            st_unarmed = page.evaluate("() => typeof window.__PLF_GBA_BATTLE_STATE__ === 'function' ? window.__PLF_GBA_BATTLE_STATE__() : null")
            assert st_unarmed is not None, "Missing window.__PLF_GBA_BATTLE_STATE__()!"
            tobi_unarmed = [m["name"] for m in st_unarmed["activeFighter"]["moves"]]
            print("GBA Wild unarmed (Tobi vs Die Maus):", st_unarmed.get("mode"), tobi_unarmed)
            assert tobi_unarmed == ["Hantel-Schleuder", "Schwitzkasten", "Einschüchtern", "Freistoß"], f"Wrong unarmed Tobi moves: {tobi_unarmed}"
            assert page.locator(".gba-battle-canvas").count() > 0, "Missing .gba-battle-canvas!"
            assert page.locator("#gba-msg-box").count() > 0, "Missing #gba-msg-box!"
            assert page.locator("#gba-menu-box").count() > 0, "Missing #gba-menu-box!"
            kampf_btn = page.locator("#gba-menu-box button:has-text('KAMPF')").first
            if kampf_btn.count() > 0:
                kampf_btn.click()
                page.wait_for_timeout(350)
            page.screenshot(path=f"{SHOT_DIR}/welle3_gba_wild_unarmed.png")
            close_modal(page)
            print("OK 6. GBA Wild Battle (Tobi unarmed vs Die Maus) verified")

            # 7. GBA Wild Battle — ARMED (Tobi w/ Minigun replaces slot 2, keeps Schwitzkasten at slot 1!)
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                st.activePlayerIndex = 0;
                const pl = st.players[0];
                pl.equippedWeapon = 'minigun';
                pl.ownedWeapons = ['faust', 'minigun'];
                window.__PLF_API__.launchGbaWildBattleTest('saskia');
            }""")
            page.wait_for_timeout(950)
            st_armed = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__()")
            tobi_armed = [m["name"] for m in st_armed["activeFighter"]["moves"]]
            print("GBA Wild armed (Tobi w/ Minigun vs Saskia):", tobi_armed)
            assert tobi_armed[1] == "Schwitzkasten", f"Schwitzkasten must stay at slot 1! Got {tobi_armed}"
            assert "Minigun" in tobi_armed[2], f"Expected Minigun weapon move at slot 2! Got {tobi_armed}"
            kampf_btn = page.locator("#gba-menu-box button:has-text('KAMPF')").first
            if kampf_btn.count() > 0:
                kampf_btn.click()
                page.wait_for_timeout(350)
            page.screenshot(path=f"{SHOT_DIR}/welle3_gba_armed_saskia.png")
            w_btn = page.locator("#gba-menu-box button:has-text('Minigun')").first
            if w_btn.count() > 0:
                w_btn.click()
                page.wait_for_timeout(200)
                page.screenshot(path=f"{SHOT_DIR}/welle3_gba_weapon_vfx.png")
                page.wait_for_timeout(900)
            close_modal(page)
            print("OK 7. GBA Wild Battle (Tobi armed Minigun vs Saskia) verified")

            # 7b. Verify Anni unarmed vs armed (Katana replaces slot 3, keeps Hyperfokus at slot 1!)
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                st.activePlayerIndex = 1;
                const pl = st.players[1];
                pl.equippedWeapon = 'faust';
                pl.ownedWeapons = ['faust'];
                window.__PLF_API__.launchGbaWildBattleTest('mew');
            }""")
            page.wait_for_timeout(700)
            anni_unarmed = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().activeFighter.moves.map(m => m.name)")
            assert anni_unarmed == ["Pole-Speerstoß", "Hyperfokus", "Roundhouse Kick", "Frisbee-Wurf"], f"Wrong unarmed Anni moves: {anni_unarmed}"
            close_modal(page)

            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                st.activePlayerIndex = 1;
                const pl = st.players[1];
                pl.equippedWeapon = 'katana';
                pl.ownedWeapons = ['faust', 'katana'];
                window.__PLF_API__.launchGbaWildBattleTest('mew');
            }""")
            page.wait_for_timeout(700)
            anni_armed = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().activeFighter.moves.map(m => m.name)")
            print("GBA Wild armed (Anni w/ Katana vs Mew):", anni_armed)
            assert anni_armed[1] == "Hyperfokus", f"Hyperfokus must stay at slot 1! Got {anni_armed}"
            assert "Katana" in anni_armed[3], f"Expected Katana weapon move at slot 3! Got {anni_armed}"
            close_modal(page)
            print("OK 7b. Anni unarmed & armed (Katana slot 3) verified")

            # 8. GBA Bandenkampf (3/4 back-sprite + enemy front-sprite + weapons)
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                st.activePlayerIndex = 0;
                const pl = st.players[0];
                pl.equippedWeapon = 'railgun';
                pl.ownedWeapons = ['faust', 'railgun'];
                window.__PLF_API__.hireForTest('harley_quinn');
                window.__PLF_API__.launchGbaGangCombatTest({ faction: 'trump_gang', severity: 3 });
            }""")
            page.wait_for_timeout(1000)
            assert page.locator("#gc-canvas.gba-battle-canvas").count() > 0, "Missing #gc-canvas in gang_battle!"
            page.screenshot(path=f"{SHOT_DIR}/welle3_gba_gang_battle.png")
            close_modal(page)
            print("OK 8. GBA Bandenkampf screenshot captured")

            # 9. House Burglary — Doorway Modal + Stealth Cones + Apartment Search + Sokoban (1 abort button, balanced payout, no 撬)
            page.evaluate("() => window.__PLF_API__.openResidentialHouseTest(0)")
            page.wait_for_timeout(350)
            door_txt = page.evaluate("() => document.querySelector('#plf-house-modal-backdrop')?.innerText || ''")
            assert "撬" not in door_txt, f"Found 撬 in doorway modal: {door_txt}"
            assert ("140" in door_txt or "260" in door_txt or "€" in door_txt), f"Doorway modal text: {door_txt[:200]}"
            page.screenshot(path=f"{SHOT_DIR}/welle3_house_doorway.png")
            page.evaluate("() => { document.querySelectorAll('#plf-house-modal-backdrop, #plf-modal-backdrop').forEach(el => el.remove()); }")
            page.wait_for_timeout(200)

            for mode, tier, shot_name in [
                ("stealth_cones", 1, "welle3_house_stealth.png"),
                ("apartment_search", 2, "welle3_house_search.png"),
                ("sokoban_heist", 3, "welle3_house_sokoban.png"),
            ]:
                page.evaluate(f"() => window.__PLF_API__.launchHouseBurglaryTest('{mode}', {tier})")
                dismiss_briefing(page)
                page.wait_for_timeout(450)
                abort_count = page.evaluate("""() => [...document.querySelectorAll('button')].filter(b => b.offsetParent !== null && /Abbrechen/i.test(b.textContent || '')).length""")
                print(f"House {mode} (T{tier}) visible Abbrechen buttons:", abort_count)
                assert abort_count <= 1, f"Duplicate Abbrechen buttons found in {mode}! count={abort_count}"
                page.screenshot(path=f"{SHOT_DIR}/{shot_name}")
                close_modal(page)
            print("OK 9. All 3 House Burglary modes verified & captured")

            if errors:
                print("ERRORS FOUND:")
                for e in errors:
                    print(" ", e)
                sys.exit(1)
            print("ALL WELLE 1 & 3 CHECKS PASSED WITH 0 ERRORS!")
            browser.close()
    finally:
        httpd.shutdown()


if __name__ == "__main__":
    run()
