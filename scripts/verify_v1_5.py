import os
import sys
from playwright.sync_api import sync_playwright

HTML_PATH = "/home/antigravity/project-love-fighter/Project_Love_Fighter_v1_5.html"
ART_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed"

errors = []


def dismiss_briefing(page):
    page.wait_for_timeout(200)
    go = page.locator("button:has-text('Start'), button:has-text('LOS'), button:has-text('starten'), button:has-text('Los geht')").first
    if go.count() > 0 and go.is_visible():
        go.click()
        page.wait_for_timeout(260)


def run():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 820})
        page.on("console", lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))

        page.goto(f"file://{HTML_PATH}", wait_until="load")
        page.wait_for_timeout(500)

        # 1. Start game
        start_btn = page.locator("#home-new-btn, #btn-quick-start, button:has-text('Neues Spiel'), button:has-text('Spiel starten')").first
        if start_btn.count() > 0:
            start_btn.click()
            page.wait_for_timeout(350)
        for _ in range(3):
            if page.evaluate("() => !!window.__PLF_API__.getState()"):
                break
            go = page.locator("button:has-text('Start'), button:has-text('Los geht'), button:has-text('STARTEN'), .btn-amber").first
            if go.count() > 0 and go.is_visible():
                go.click()
                page.wait_for_timeout(300)
        assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start!"
        print("OK Game started")

        # 2. Verify all 3 airports relocated OFF roads to roadside
        ap_check = page.evaluate("""() => {
            const G = window.__PLF_API__.getAirports();
            const H = window.__PLF_API__.getMapGrid();
            const B = window.__PLF_API__.getBuildings();
            const byId = {};
            for (const a of G) {
                const b = B.find(x => x.id === a.id);
                byId[a.id] = { gx: a.x, gy: a.y, bx: b?.tileX, by: b?.tileY, tile: H[a.y]?.[a.x] };
            }
            return {
                airports: byId,
                oldMuc: H[13][14],
                oldOst: H[3][32],
                oldSued: H[20][24],
            };
        }""")
        print("Airport check:", ap_check)
        assert ap_check["airports"]["airport_muc"] == {"gx": 13, "gy": 14, "bx": 13, "by": 14, "tile": "A"}
        assert ap_check["airports"]["airport_ost"] == {"gx": 32, "gy": 2, "bx": 32, "by": 2, "tile": "A"}
        assert ap_check["airports"]["airport_sued"] == {"gx": 24, "gy": 22, "bx": 24, "by": 22, "tile": "A"}
        assert ap_check["oldMuc"] == "#", f"Expected old MUC road tile '#', got {ap_check['oldMuc']}"
        assert ap_check["oldOst"] == "#", f"Expected old OST road tile '#', got {ap_check['oldOst']}"
        assert ap_check["oldSued"] == ",", f"Expected old SUED ground tile ',', got {ap_check['oldSued']}"
        print("OK All 3 airports relocated off roads cleanly!")

        # 3. Verify Pipe Dream / Loopz entries in Christiane & Hunding menus
        page.evaluate("() => window.__PLF_API__.openBuilding('christiane')")
        page.wait_for_timeout(250)
        assert "Espresso-Rohrpost" in page.content(), "Missing Pipe Dream at Christiane!"
        print("OK Pipe Dream found at Christiane (Heidelberg)")

        page.evaluate("() => window.__PLF_API__.openBuilding('hunding')")
        page.wait_for_timeout(250)
        assert "Tee- &amp; Tupper-Rohrpost" in page.content() or "Tee- & Tupper-Rohrpost" in page.content(), "Missing Pipe Dream at Hunding!"
        print("OK Pipe Dream found at Monika (Hunding)")

        # 4. Space-Cadet Retro Pinball
        page.evaluate("() => window.__PLF_API__.launchPinballTest('mediamarkt_8bit')")
        dismiss_briefing(page)
        page.keyboard.down("Space")
        page.wait_for_timeout(450)
        page.keyboard.up("Space")
        page.wait_for_timeout(700)
        page.keyboard.down("ArrowLeft")
        page.wait_for_timeout(160)
        page.keyboard.up("ArrowLeft")
        page.keyboard.down("ArrowRight")
        page.wait_for_timeout(160)
        page.keyboard.up("ArrowRight")
        page.wait_for_timeout(350)
        pb_state = page.evaluate("() => typeof window.__PLF_PINBALL_STATE__ === 'function' ? window.__PLF_PINBALL_STATE__() : null")
        print("Pinball state:", pb_state)
        assert pb_state is not None and pb_state.get("score", -1) >= 0, f"Invalid pinball state: {pb_state}"
        page.screenshot(path=os.path.join(ART_DIR, "v15_pinball.png"))
        print("OK Captured v15_pinball.png")

        # 5. Little Fighter 2.5D Arena (detailed chair, bat, McFIT marquee, turnbuckles)
        page.evaluate("() => window.__PLF_API__.launchLittleFighterTest(true)")
        dismiss_briefing(page)
        page.wait_for_timeout(450)
        # Fire a quick fireball for visual check
        page.keyboard.press("m")
        page.wait_for_timeout(140)
        page.screenshot(path=os.path.join(ART_DIR, "v15_little_fighter.png"))
        print("OK Captured v15_little_fighter.png")

        # 6. Loopz / Pipe Dream
        page.evaluate("() => window.__PLF_API__.launchPipeDreamTest('christiane')")
        dismiss_briefing(page)
        page.wait_for_timeout(250)
        pd_canvas = page.locator("#pd-canvas")
        assert pd_canvas.count() == 1, "Missing #pd-canvas"
        box = pd_canvas.bounding_box()
        # Grid starts at (28, 58) with CELL=64 on CW=800, CH=530
        sx = box["width"] / 800.0
        sy = box["height"] / 530.0
        for col, row in [(2, 3), (3, 3), (4, 3)]:
            cx = box["x"] + (28 + (col + 0.5) * 64) * sx
            cy = box["y"] + (58 + (row + 0.5) * 64) * sy
            page.mouse.click(cx, cy)
            page.wait_for_timeout(120)
        page.keyboard.press("f")
        page.wait_for_timeout(450)
        pd_state = page.evaluate("() => typeof window.__PLF_PIPEDREAM_STATE__ === 'function' ? window.__PLF_PIPEDREAM_STATE__() : null")
        print("Pipe Dream state:", pd_state)
        assert pd_state is not None, "Missing window.__PLF_PIPEDREAM_STATE__"
        page.screenshot(path=os.path.join(ART_DIR, "v15_pipedream.png"))
        print("OK Captured v15_pipedream.png")

        # 7. Gang Combat Forward-Only Shooting
        for gid in ["harley_quinn", "john_wick"]:
            page.evaluate(f"() => window.__PLF_API__.hireForTest('{gid}')")
        page.evaluate("() => window.__PLF_API__.launchGangCombatTest({ faction: 'polizei', severity: 2 })")
        page.wait_for_timeout(500)
        cc = page.evaluate("() => typeof window.__PLF_COMBAT_CHECK__ === 'function' ? window.__PLF_COMBAT_CHECK__() : null")
        print("Gang combat check:", cc)
        assert cc is not None and cc.get("active"), f"Missing window.__PLF_COMBAT_CHECK__: {cc}"
        u = cc["active"]
        bad_targets = []
        for t in cc.get("validTargets", []):
            is_fwd = (t["col"] > u["col"]) if u["team"] == "ally" else (t["col"] < u["col"])
            if t["row"] != u["row"] or not is_fwd:
                bad_targets.append({"unit": u, "target": t})
        assert len(bad_targets) == 0, f"Non-forward or cross-row targets found: {bad_targets}"
        page.screenshot(path=os.path.join(ART_DIR, "v15_gang_combat.png"))
        print("OK Captured v15_gang_combat.png (strict forward-only targeting verified!)")

        # 8. Smoke-test upgraded minigames
        for call, label in [
            ("launchDstroyTest()", "Dstroy"),
            ("launchAirhockeyTest()", "Airhockey"),
            ("launchDoodleJumpTest()", "Doodle Jump"),
            ("launchHijackTest('porsche_911')", "Car Hijack"),
            ("launchHelmutTest()", "Helmut Finale"),
            ("launchWernerTest(2)", "Werner Finale Stage 2"),
        ]:
            page.evaluate(f"() => window.__PLF_API__.{call}")
            dismiss_briefing(page)
            page.wait_for_timeout(300)
            print(f"OK Smoke-tested {label}")

        browser.close()

    if errors:
        print("ERRORS FOUND:")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("\nALL v1.5 PLAYWRIGHT CHECKS PASSED WITH 0 ERRORS!")


if __name__ == "__main__":
    run()
