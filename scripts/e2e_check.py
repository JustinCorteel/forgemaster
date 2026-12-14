"""End-to-end gameplay checks in headless Chromium against a running build.

Usage:
  pip install playwright && playwright install chromium
  npm run dev            # in another terminal
  python scripts/e2e_check.py http://localhost:5173/

Optional: CHROME_PATH=/path/to/chrome to use an installed browser.
Screenshots are written to ./qa-output/.
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173/"
DEV = "5173" in URL  # the dev build exposes window.__forgemaster
results = []
OUT = "qa-output"
os.makedirs(OUT, exist_ok=True)


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail else ""))


def num(text):
    t = text.replace(",", "").strip()
    mult = 1
    for word, m in (("million", 1e6), ("billion", 1e9)):
        if word in t:
            t, mult = t.replace(word, "").strip(), m
    return float(t) * mult


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None)
    # v0.7.8: every test forge has progress, so What's new would open over each of them. Mark the
    # notes read after every init script (some clear localStorage); the notes check uses raw_context.
    NOTES_READ = ";try { localStorage.setItem('forgemaster.notes', '999.0.0') } catch (e) {}"
    raw_context = b.new_context

    # v0.9: the tutorial's bubbles would sit over what the older checks click. Every test forge
    # answers "I know the game" to the first one, as a returning player would; the tutorial has its
    # own checks further down (raw_context).
    SKIP_COACH = """;(() => { const skip = () => { const b = document.querySelector('[data-testid=coach-skip]'); if (b) b.click() };
      new MutationObserver(skip).observe(document, { childList: true, subtree: true }) })()"""

    # v0.10.2: purchases outside the Workers tab ask first. The older checks click Buy and expect the
    # purchase, so their forges answer "don't ask" (unless a check chose); the question has its own checks.
    NO_CONFIRM = """;try { const k = 'forgemaster.settings'; const s = JSON.parse(localStorage.getItem(k) || '{}');
      if (s.confirmBuys === undefined) { s.confirmBuys = false; localStorage.setItem(k, JSON.stringify(s)) } } catch (e) {}"""

    def new_context(*args, **kwargs):
        c = raw_context(*args, **kwargs)
        add = c.add_init_script
        c.add_init_script = lambda script=None, **kw: add((script or "") + "\n" + NOTES_READ + NO_CONFIRM, **kw)
        add(NOTES_READ + NO_CONFIRM + SKIP_COACH)
        return c

    b.new_context = new_context
    ctx = b.new_context(viewport={"width": 1600, "height": 920})
    page = ctx.new_page()
    errors = []
    page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.goto(URL)  # fresh browser context: empty LocalStorage
    page.wait_for_timeout(500)

    ingots = lambda: num(page.locator("[data-testid=ingots]").get_attribute("data-value"))
    anvil = page.locator(".anvil-button")
    box = anvil.bounding_box()

    def click_anvil(n, delay=30):
        for _ in range(n):
            page.mouse.click(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.45)
            page.wait_for_timeout(delay)

    def wait_combo_out(limit_ms=60000):
        """Wait until the combo has drained to 0, so the header shows the bare strike."""
        waited = 0
        while page.locator(".combo__count strong").inner_text() != "0" and waited < limit_ms:
            page.wait_for_timeout(250)
            waited += 250

    # --- fresh start
    check("starts at 0 ingots", ingots() == 0)
    check("apprentice disabled when unaffordable", page.locator("[data-testid=buy-apprentice]").is_disabled())
    check("Striker comes before the Apprentice",
          page.locator(".producer-list > li").first.get_attribute("data-testid") == "producer-striker")
    check("later workers stay hidden at the start",
          page.locator("[data-testid=producer-blacksmith]").count() == 0 and page.locator("[data-testid=producer-teaser]").count() == 1)
    # v0.9: a new forge shows the workers alone; the rest appears as it becomes useful.
    check("a new forge hides what isn't useful yet (materials, upgrades, armory)",
          page.locator(".resources").count() == 0 and page.locator(".upgrades").count() == 0
          and page.locator("[data-testid=tab-armory]").count() == 0 and page.locator("[data-testid=gold-coins]").count() == 0)

    # --- clicking
    click_anvil(15)
    check("15 clicks give 15 ingots", ingots() == 15, page.locator("[data-testid=ingots]").get_attribute("data-value"))
    check("first-strike achievement unlocked", page.locator(".achievements .panel__count").inner_text().startswith("1 of "))

    # --- buying
    page.locator("[data-testid=buy-apprentice]").click()
    page.wait_for_timeout(150)
    check("purchase deducts 15", ingots() == 0)
    card = page.locator("[data-testid=producer-apprentice]")
    check("owned count is 1", card.locator(".producer__owned").inner_text() == "1")
    check("next apprentice costs 18", "18" in card.locator(".price").inner_text(), card.locator(".price").inner_text())
    check("production shows 0.04/s", page.locator("[data-testid=per-second]").get_attribute("data-value") == "0.04",
          page.locator("[data-testid=per-second]").get_attribute("data-value"))

    # --- ambient music: starts with the first strike, has its own toggle, remembered
    if DEV:
        page.wait_for_timeout(600)
        music = page.evaluate("(() => { const s = window.__forgemasterSound; return { on: !!s.music, ctx: s.ctx && s.ctx.state } })()")
        check("music starts after the first strike", music["on"] and music["ctx"] in ("running", "suspended"), str(music))
    music_btn = page.locator("[data-testid=toggle-music]")
    check("music toggle shown, on by default", music_btn.get_attribute("aria-pressed") == "true")
    music_btn.click()
    page.wait_for_timeout(150)
    settings = page.evaluate("JSON.parse(localStorage.getItem('forgemaster.settings') || '{}')")
    check("music off is remembered, sound stays on", settings.get("music") is False and settings.get("sound") is True, str(settings))
    if DEV:
        check("music player stopped", page.evaluate("!window.__forgemasterSound.music"))
    music_btn.click()
    page.wait_for_timeout(150)
    check("music back on", music_btn.get_attribute("aria-pressed") == "true")

    # --- v0.6.1: the speaker button mutes the effects only, the music plays on
    sound_btn = page.locator("[data-testid=toggle-sound]")
    sound_btn.click()
    page.wait_for_timeout(300)
    settings = page.evaluate("JSON.parse(localStorage.getItem('forgemaster.settings') || '{}')")
    check("effects off is remembered, music stays on", settings.get("sound") is False and settings.get("music") is True, str(settings))
    if DEV:
        page.evaluate("window.__forgemasterSound.strike(1, 1)")
        page.wait_for_timeout(2200)
        fx = page.evaluate("""(() => { const s = window.__forgemasterSound;
          return { music: !!s.music, ctx: s.ctx && s.ctx.state, sfx: s.sfx && s.sfx.gain.value, voices: s.voices.length } })()""")
        check("effects muted: the music keeps playing", fx["music"] and fx["ctx"] == "running", str(fx))
        check("effects muted: strikes are silent", fx["sfx"] < 0.001 and fx["voices"] == 0, str(fx))
        music_btn.click()
        page.wait_for_timeout(2200)
        check("effects and music both off: the audio sleeps", page.evaluate("window.__forgemasterSound.ctx.state") == "suspended")
        music_btn.click()
        page.wait_for_timeout(300)
        check("music alone wakes the audio", page.evaluate("window.__forgemasterSound.ctx.state") == "running"
              and page.evaluate("!!window.__forgemasterSound.music"))
    sound_btn.click()
    page.wait_for_timeout(300)
    if DEV:
        # Chrome only updates a bus while something plays through it: play a strike, then read.
        page.evaluate("window.__forgemasterSound.strike(1, 1)")
        gain = 0
        for _ in range(10):
            gain = page.evaluate("window.__forgemasterSound.sfx.gain.value")
            if gain > 0.3:
                break
            page.wait_for_timeout(100)
        check("effects back on", gain > 0.3, f"gain {gain}, context {page.evaluate('window.__forgemasterSound.ctx.state')}")
    check("both back on", sound_btn.get_attribute("aria-pressed") == "true" and music_btn.get_attribute("aria-pressed") == "true")

    # --- v0.5.1: spamming the forge stays light on the audio side (no crackle on phones)
    if DEV:
        sfx = page.evaluate("(() => { const s = window.__forgemasterSound; return { samples: s.samples && s.samples.length, touch: s.touch } })()")
        check("strike samples are rendered once (cold, warm, hot)", sfx["samples"] == 3, str(sfx))
        # 30 hits in the same instant: the worst possible spam.
        voices = page.evaluate("(() => { const s = window.__forgemasterSound; for (let i = 0; i < 30; i++) s.strike(1.5, 1); return s.voices.length })()")
        check("spamming keeps at most 8 strikes ringing on desktop", voices == 8, str(voices))
        cm = b.new_context(viewport={"width": 412, "height": 860}, is_mobile=True, has_touch=True)
        pm = cm.new_page()
        pm.goto(URL)
        pm.wait_for_timeout(700)
        ma = pm.locator(".anvil-button")
        for _ in range(5):
            ma.tap()
        pm.wait_for_timeout(400)
        mob = pm.evaluate("""(() => { const s = window.__forgemasterSound;
          for (let i = 0; i < 30; i++) s.strike(1.5, 1);
          return { touch: s.touch, voices: s.voices.length, samples: s.samples && s.samples.length } })()""")
        check("phones get the light audio setup", mob["touch"] is True and mob["samples"] == 3, str(mob))
        check("spamming keeps at most 4 strikes ringing on a phone", mob["voices"] == 4, str(mob))
        cm.close()

    # --- keyboard strike
    anvil.focus()
    page.keyboard.press("Enter")
    page.keyboard.press(" ")
    page.wait_for_timeout(100)
    clicks = page.evaluate("window.__forgemaster && window.__forgemaster.debugState.totalClicks") if DEV else None
    if DEV:
        check("Enter and Space each strike once", clicks == 17, str(clicks))

    # --- upgrade reveal and purchase (combo off: pause > 2 s between bursts)
    page.wait_for_timeout(2600)
    check("Steel Hammer not revealed yet", page.locator("[data-testid=upgrade-steel_hammer]").count() == 0)
    click_anvil(170, 20)
    page.wait_for_timeout(150)
    check("Steel Hammer revealed", page.locator("[data-testid=upgrade-steel_hammer]").count() == 1)
    check("blacksmith appears as production grows", page.locator("[data-testid=producer-blacksmith]").count() == 1)
    while ingots() < 400:
        click_anvil(20, 20)
    page.wait_for_timeout(200)
    page.locator("[data-testid=buy-upgrade-steel_hammer]").click()
    wait_combo_out()
    check("Steel Hammer owned", page.locator("[data-testid=upgrade-steel_hammer] .upgrade__owned").count() == 1)
    check("click power now 2", page.locator("[data-testid=click-power]").inner_text() == "2",
          page.locator("[data-testid=click-power]").inner_text())
    check("cannot buy Steel Hammer twice", page.locator("[data-testid=buy-upgrade-steel_hammer]").count() == 0)
    before = ingots()
    page.mouse.click(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.45)
    page.wait_for_timeout(120)
    check("a strike now yields 2", abs(ingots() - before - 2) <= 1, f"{before} -> {ingots()}")
    while ingots() < 10:
        click_anvil(5, 20)
    page.locator("[data-testid=buy-striker]").click()
    wait_combo_out()
    page.wait_for_timeout(150)
    check("a Striker adds to every strike", page.locator("[data-testid=click-power]").inner_text() == "2.05",
          page.locator("[data-testid=click-power]").inner_text())

    # --- combo: 50 fast clicks reach +50%
    click_anvil(50, 20)
    check("combo reaches White heat", "White heat" in page.locator(".combo__hint").inner_text(),
          page.locator(".combo__hint").inner_text())
    page.wait_for_timeout(2500)
    check("combo starts draining after 2 s", page.locator(".combo--draining").count() == 1)

    # --- x10 / MAX
    page.locator("[data-testid=mode-10]").click()
    btn10 = page.locator("[data-testid=buy-apprentice]")
    check("x10 label", btn10.inner_text() == "Buy 10")
    page.locator("[data-testid=mode-max]").click()
    max_label = page.locator("[data-testid=buy-apprentice]").inner_text()
    owned_before = int(card.locator(".producer__owned").inner_text())
    bank_before = ingots()
    page.locator("[data-testid=buy-apprentice]").click()
    page.wait_for_timeout(150)
    owned_after = int(card.locator(".producer__owned").inner_text())
    expected = int(max_label.split()[-1]) if max_label.split()[-1].isdigit() else 0
    check("MAX buys the advertised quantity", owned_after - owned_before == expected, f"{max_label}: {owned_before}->{owned_after}")
    check("MAX leaves less than the next price", ingots() < 15 * 1.15 ** owned_after, f"bank {bank_before} -> {ingots()}")
    page.locator("[data-testid=mode-1]").click()

    # --- save and reload
    saved = page.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    check("save written after purchase", saved and saved["producers"].get("apprentice") == owned_after, json.dumps(saved)[:120])
    page.reload()
    page.wait_for_timeout(500)
    check("producers survive reload", page.locator("[data-testid=producer-apprentice] .producer__owned").inner_text() == str(owned_after))
    check("upgrade survives reload", page.locator("[data-testid=upgrade-steel_hammer] .upgrade__owned").count() == 1)
    check("no offline modal after a quick reload", page.locator(".modal").count() == 0)

    # --- reset with confirmation
    # --- Save & load: manual save, export code, download, import
    page.locator("[data-testid=open-saves]").click()
    page.wait_for_timeout(150)
    check("save menu opens", page.locator(".modal--wide").count() == 1)
    check("cloud explained as unavailable outside an artifact", "published Claude artifact" in page.locator("[data-testid=cloud-status]").inner_text())
    page.locator("[data-testid=save-now]").click()
    page.wait_for_timeout(150)
    check("Save now confirms", "Saved." in page.locator(".save-notice").inner_text())
    code = page.locator("[data-testid=save-code]").input_value()
    check("save code generated", code.startswith("FORGEMASTER-1:"), code[:30])
    with page.expect_download() as dl:
        page.locator("[data-testid=download-save]").click()
    download = dl.value
    save_path = os.path.join(OUT, download.suggested_filename)
    download.save_as(save_path)
    with open(save_path) as f:
        file_state = json.load(f)
    check("save file downloads as JSON", file_state.get("producers", {}).get("apprentice") == owned_after, download.suggested_filename)

    page.locator("[data-testid=open-reset]").click()
    check("reset asks for confirmation", page.locator(".modal--danger").count() == 1)
    page.keyboard.press("Escape")
    page.wait_for_timeout(100)
    check("Escape cancels the reset", page.locator(".modal--danger").count() == 0 and page.locator("[data-testid=producer-apprentice] .producer__owned").inner_text() != "0")
    page.locator("[data-testid=open-reset]").click()
    page.locator("[data-testid=confirm-reset]").click()
    page.wait_for_timeout(200)
    check("reset wipes progress", ingots() == 0 and page.locator("[data-testid=producer-apprentice] .producer__owned").inner_text() == "0")
    check("reset wipes achievements", page.locator(".achievements .panel__count").inner_text().startswith("0 of "))

    # --- import: bad code, then the exported code, then the downloaded file
    page.locator("[data-testid=open-saves]").click()
    page.locator("[data-testid=import-code]").fill("FORGEMASTER-1:definitely-not-a-save")
    page.locator("[data-testid=check-import]").click()
    check("invalid code is refused", "valid FORGEMASTER save" in page.locator(".save-error").inner_text())
    page.locator("[data-testid=import-code]").fill(code)
    page.locator("[data-testid=check-import]").click()
    check("valid code shows a preview", page.locator("[data-testid=import-preview]").count() == 1)
    page.locator("[data-testid=confirm-import]").click()
    page.wait_for_timeout(200)
    check("import restores the forge", page.locator("[data-testid=producer-apprentice] .producer__owned").inner_text() == str(owned_after))
    check("import restores upgrades", page.locator("[data-testid=upgrade-steel_hammer] .upgrade__owned").count() == 1)
    page.locator("[data-testid=open-saves]").click()
    page.locator("[data-testid=open-reset]").click()
    page.locator("[data-testid=confirm-reset]").click()
    page.wait_for_timeout(150)
    page.locator("[data-testid=open-saves]").click()
    page.locator("[data-testid=import-file]").set_input_files(save_path)
    page.wait_for_timeout(200)
    page.locator("[data-testid=confirm-import]").click()
    page.wait_for_timeout(200)
    check("import from a save file", page.locator("[data-testid=producer-apprentice] .producer__owned").inner_text() == str(owned_after))
    page.locator("[data-testid=open-saves]").click()
    page.locator("[data-testid=open-reset]").click()
    page.locator("[data-testid=confirm-reset]").click()
    page.wait_for_timeout(150)

    if DEV:
        # --- hidden tab: no production while hidden, offline rules on return
        page.evaluate("""() => {
          const e = window.__forgemaster;
          const s = e.debugState;
          s.producers = { forge_golem: 30 }; s.ingots = 0; s.totalProduced = 1e6;
          e.recalculate(); e.creditedUntil = Date.now();
        }""")
        page.wait_for_timeout(300)
        pps = page.evaluate("window.__forgemaster.debugState.productionPerSecond")
        check("injected production is running", pps > 100, str(pps))
        page.evaluate("""() => {
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        a = page.evaluate("window.__forgemaster.debugState.ingots")
        page.wait_for_timeout(2000)
        b2 = page.evaluate("window.__forgemaster.debugState.ingots")
        check("no production while the tab is hidden", a == b2, f"{a} -> {b2}")
        page.wait_for_timeout(5000)  # total ~7 s hidden: longer than the 5 s gap threshold
        t_hidden = page.evaluate("""() => {
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
          const before = window.__forgemaster.debugState.ingots;
          const since = window.__forgemaster.hiddenSince;
          document.dispatchEvent(new Event('visibilitychange'));
          return { gain: window.__forgemaster.debugState.ingots - before, secs: (Date.now() - since) / 1000 };
        }""")
        expected_gain = pps * t_hidden["secs"] * 0.5
        check("hidden time credited at 50% (offline rule), not 100%",
              abs(t_hidden["gain"] - expected_gain) < pps * 0.3, f"gain {t_hidden['gain']:.0f}, expected ~{expected_gain:.0f}")

        # --- random event: force a spawn, collect it
        page.evaluate("window.__forgemaster.nextEventAt = 0")
        page.wait_for_timeout(300)
        check("event collectible appears", page.locator(".collectible").count() == 1)
        kind = page.locator(".collectible").get_attribute("class")
        page.locator(".collectible").click(force=True)
        page.wait_for_timeout(300)
        check("collectible disappears once collected", page.locator(".collectible").count() == 0)
        check("event toast shown", page.locator(".toast--event").count() >= 1, kind)
        for _ in range(6):
            page.evaluate("window.__forgemaster.nextEventAt = 0")
            page.wait_for_timeout(250)
            if "hammerOfDestiny" in (page.locator(".collectible").get_attribute("class") or ""):
                break
            page.evaluate("window.__forgemaster.spawned = null")
        if page.locator(".collectible--hammerOfDestiny").count():
            page.locator(".collectible").click(force=True)
            page.wait_for_timeout(200)
            check("Hammer of Destiny buff active", page.locator(".buff--clickFrenzy").count() == 1)
            page.wait_for_timeout(2600)
            bb = page.evaluate("window.__forgemaster.debugState.ingots")
            r = page.evaluate("window.__forgemaster.click().gain")
            check("strikes x10 during Hammer of Destiny", abs(r - 10) < 1e-9, f"gain {r}")
            page.screenshot(path=OUT + "/event_buff.png")

    # --- cloud save through a simulated artifact runtime (shared between two browsers)
    cloud = {}
    downloads = []
    fake_runtime = """
      window.claude = { use: async (name) => {
        if (name === 'db') return { doc: (path) => ({
          get: async () => { const v = await window.__cloudGet(path); return { exists: v !== null, data: () => v === null ? undefined : JSON.parse(v) }; },
          set: async (data) => { await window.__cloudSet(path, JSON.stringify(data)); },
        }) };
        if (name === 'user') return { id: async () => 'u_test_player' };
        if (name === 'downloads') return { save: async ({ filename, data }) => { await window.__download(filename, String(data)); return { status: 'saved' }; } };
        return null;
      } };"""

    def cloud_context():
        c = b.new_context(viewport={"width": 1600, "height": 920})
        c.expose_function("__cloudGet", lambda path: cloud.get(path))
        c.expose_function("__cloudSet", lambda path, value: cloud.__setitem__(path, value))
        c.expose_function("__download", lambda name, data: downloads.append((name, data)))
        c.add_init_script(fake_runtime)
        return c

    ca = cloud_context()
    pa = ca.new_page()
    pa.goto(URL)
    pa.wait_for_timeout(700)
    abox = pa.locator(".anvil-button").bounding_box()
    for _ in range(20):
        pa.mouse.click(abox["x"] + abox["width"] * 0.5, abox["y"] + abox["height"] * 0.45)
        pa.wait_for_timeout(30)
    pa.locator("[data-testid=buy-apprentice]").click()
    pa.locator("[data-testid=open-saves]").click()
    pa.locator("[data-testid=save-now]").click()
    pa.wait_for_timeout(400)
    check("cloud status shows synced", "Synced" in pa.locator("[data-testid=cloud-status]").inner_text(), pa.locator("[data-testid=cloud-status]").inner_text())
    check("save stored under the player's private path", "data/users/u_test_player/forgemaster" in cloud, str(list(cloud)))
    pa.locator("[data-testid=download-save]").click()
    pa.wait_for_timeout(300)
    check("download goes through the artifact capability", len(downloads) == 1 and downloads[0][0].endswith(".json"), str([d[0] for d in downloads]))
    ca.close()

    cb = cloud_context()
    pb = cb.new_page()
    pb.goto(URL)
    pb.wait_for_timeout(1200)
    check("another browser restores the forge from the cloud",
          pb.locator("[data-testid=producer-apprentice] .producer__owned").inner_text() == "1",
          pb.locator("[data-testid=producer-apprentice] .producer__owned").inner_text())
    check("cloud restore is announced", pb.locator(".toast").filter(has_text="Cloud save loaded").count() == 1)
    check("header shows the cloud mark", pb.locator(".save-indicator__cloud--ready, .save-indicator__cloud--saving").count() == 1)
    pb.screenshot(path=OUT + "/cloud_restore.png")
    pb.locator("[data-testid=open-saves]").click()
    pb.wait_for_timeout(200)
    pb.locator(".modal").screenshot(path=OUT + "/save_menu.png")
    cb.close()

    # --- a friend on a view-only link: the platform refuses their writes
    friend_runtime = fake_runtime.replace(
        "set: async (data) => { await window.__cloudSet(path, JSON.stringify(data)); },",
        "set: async () => { throw { code: 'invalid_argument', message: 'below the minimum level' }; },")
    cf = b.new_context(viewport={"width": 1600, "height": 920})
    cf.expose_function("__cloudGet", lambda path: None)
    cf.expose_function("__cloudSet", lambda path, value: None)
    cf.expose_function("__download", lambda name, data: downloads.append((name, data)))
    cf.add_init_script(friend_runtime)
    pf = cf.new_page()
    friend_errors = []
    pf.on("console", lambda m: friend_errors.append(m.text) if m.type in ("error", "warning") else None)
    pf.goto(URL)
    pf.wait_for_timeout(900)
    fbox = pf.locator(".anvil-button").bounding_box()
    for _ in range(16):
        pf.mouse.click(fbox["x"] + fbox["width"] * 0.5, fbox["y"] + fbox["height"] * 0.45)
        pf.wait_for_timeout(30)
    pf.locator("[data-testid=buy-apprentice]").click()
    pf.wait_for_timeout(300)
    check("friend: no alarming cloud mark in the header", pf.locator(".save-indicator__cloud").count() == 0)
    pf.locator("[data-testid=open-saves]").click()
    pf.wait_for_timeout(150)
    check("friend: save menu explains their access", "Not available with your access" in pf.locator("[data-testid=cloud-status]").inner_text())
    check("friend: still saved in their browser", "Saved" in pf.locator("[data-testid=local-status]").inner_text())
    pf.keyboard.press("Escape")
    pf.reload()
    pf.wait_for_timeout(900)
    check("friend: progress survives a reload", pf.locator("[data-testid=producer-apprentice] .producer__owned").inner_text() == "1")
    check("friend: no console errors", not friend_errors, "; ".join(friend_errors)[:200])
    cf.close()

    # --- v0.2: a 0.1 save migrates, the armory pays Gold Coins, tools upgrade
    now_ms = int(time.time() * 1000)
    # v0.9: the armory opens at 20,000 ingots produced (it was 1,000).
    v1 = {"version": 1, "gameVersion": "0.1.0", "ingots": 6000, "totalProduced": 25000, "totalClicks": 400,
          "producers": {"apprentice": 8, "blacksmith": 3}, "purchasedUpgrades": ["steel_hammer"],
          "unlockedAchievements": ["first_strike", "apprentice"], "clickPower": 2, "productionPerSecond": 3.8,
          "lastSavedAt": now_ms}
    cv = b.new_context(viewport={"width": 1600, "height": 920})
    cv.add_init_script("""if (!sessionStorage.getItem('v')) { sessionStorage.setItem('v','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(v1)))
    pv = cv.new_page()
    v_errors = []
    pv.on("pageerror", lambda e: v_errors.append(str(e)))
    pv.goto(URL)
    pv.wait_for_timeout(900)
    check("0.1 save migrates: producers kept", pv.locator("[data-testid=producer-apprentice] .producer__owned").inner_text() == "8")
    check("0.1 save migrates: coins start at 0", pv.locator("[data-testid=gold-coins]").get_attribute("data-value") == "0")
    pv.locator("[data-testid=tab-armory]").click()
    pv.wait_for_timeout(200)
    check("armory opens with a first order", pv.locator("[data-testid=order]").count() == 1)
    pv.locator("[data-testid=order] button").first.click()
    pv.wait_for_timeout(200)
    check("delivering pays Gold Coins", int(pv.locator("[data-testid=gold-coins]").get_attribute("data-value")) > 0,
          pv.locator("[data-testid=gold-coins]").get_attribute("data-value"))
    check("next customer bar shown", "Next customer" in pv.locator(".order--empty").first.inner_text())
    rep_before = int(pv.locator("[data-testid=reputation]").inner_text().rstrip("%"))
    vbox = pv.locator(".anvil-button").bounding_box()
    for _ in range(40):
        pv.mouse.click(vbox["x"] + vbox["width"] * 0.5, vbox["y"] + vbox["height"] * 0.45)
        pv.wait_for_timeout(15)
    pv.wait_for_timeout(250)
    rep_after = int(pv.locator("[data-testid=reputation]").inner_text().rstrip("%"))
    check("striking brings the next customer closer", rep_after > rep_before, f"{rep_before}% -> {rep_after}%")
    # v0.9.1: the hammer has its own place, in Upgrades (the panel's Hammer tab on a wide screen).
    pv.locator("[data-testid=upgrades-part-hammer]").click()
    pv.wait_for_timeout(150)
    before_power = pv.locator("[data-testid=click-power]").inner_text()
    check("first order pays for the first hammer", not pv.locator("[data-testid=upgrade-tool-hammer]").is_disabled())
    pv.locator("[data-testid=upgrade-tool-hammer]").click()
    pv.wait_for_timeout(250)
    check("buying a hammer raises click power", pv.locator("[data-testid=tool-level-hammer]").inner_text().startswith("1/")
          and pv.locator("[data-testid=click-power]").inner_text() != before_power,
          before_power + " -> " + pv.locator("[data-testid=click-power]").inner_text())
    pv.locator("[data-testid=upgrades-part-forge]").click()
    pv.locator("[data-testid=tab-tools]").click()
    pv.wait_for_timeout(150)
    check("unaffordable tool is disabled", pv.locator("[data-testid=upgrade-tool-tongs]").is_disabled())
    check("the hammer is no longer in the Tools tab", pv.locator("#tab-tools [data-testid=upgrade-tool-hammer]").count() == 0)
    check("the Anvil is no longer a tool", pv.locator("[data-testid=upgrade-tool-anvil]").count() == 0)
    saved_v2 = pv.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    check("saved in the current format (8)", saved_v2.get("version") == 8 and saved_v2.get("armory", {}).get("delivered") == 1)
    check("a new save starts a line with no legacy", saved_v2.get("legacy", {}).get("retirements") == 0)
    # v0.12: the forges built from this save below are 0.11 forges: each finds the mine as an old save would
    # (open down to copper or quality iron for its total produced), not this young forge's small mine.
    saved_v2.pop("mine", None)

    # --- worker upgrades live under each worker card
    pv.locator("[data-testid=tab-armory]").click()
    pv.wait_for_timeout(150)
    check("Workers tab flags an affordable worker upgrade", pv.locator("[data-testid=tab-workers] .side-tab__dot").count() == 1)
    pv.locator("[data-testid=tab-workers]").click()
    pv.wait_for_timeout(150)
    app_card = pv.locator("[data-testid=producer-apprentice]")
    check("first apprentice upgrade offered under its card",
          app_card.locator("[data-testid=buy-upgrade-eager_apprentices]").count() == 1)
    check("worker upgrades are not in the bottom strip", pv.locator(".upgrades [data-testid=upgrade-eager_apprentices]").count() == 0)
    pps_before = num(pv.locator("[data-testid=per-second]").get_attribute("data-value"))
    app_card.locator("[data-testid=buy-upgrade-eager_apprentices]").click()
    pv.wait_for_timeout(200)
    check("bought tier shows as owned", "tier--owned" in (app_card.locator("[data-testid=tier-eager_apprentices]").get_attribute("class") or ""))
    # v0.11: the card names the next tier and what it does (it used to say "Next upgrade at 25 owned").
    check("next tier waits for 25 apprentices", "At 25:" in app_card.locator("[data-testid=worker-upgrades-apprentice]").inner_text(),
          app_card.locator("[data-testid=worker-upgrades-apprentice]").inner_text().replace("\n", " | ")[:120])
    check("apprentice upgrade raises production", num(pv.locator("[data-testid=per-second]").get_attribute("data-value")) > pps_before)
    pv.locator("[data-testid=producer-apprentice]").screenshot(path=OUT + "/worker_upgrade.png")

    # --- two tabs: only one plays
    pv2 = cv.new_page()
    pv2.goto(URL)
    pv2.wait_for_timeout(1200)
    check("second tab waits read-only", pv2.locator("[data-testid=play-here]").count() == 1)
    pv2.locator("[data-testid=play-here]").click()
    pv2.wait_for_timeout(1200)
    check("first tab steps aside after take-over", pv.locator("[data-testid=play-here]").count() == 1)
    check("second tab continues the same forge", pv2.locator("[data-testid=gold-coins]").get_attribute("data-value")
          == pv.locator("[data-testid=gold-coins]").get_attribute("data-value"))
    check("no errors with two tabs", not v_errors, "; ".join(v_errors)[:200])
    cv.close()

    # --- v0.4: a 0.3 save gets its Anvil tool coins back; the Anvil tab reforges the anvil
    v3 = dict(saved_v2)
    v3.pop("anvil", None)
    v3.update({"version": 4, "gameVersion": "0.3.0", "tools": {"hammer": 1, "anvil": 2}, "goldCoins": 10,
               "totalGoldCoins": 200, "ingots": 5_000_000, "totalProduced": 5_000_000,
               "materials": {"copper": 5000}, "lastSavedAt": int(time.time() * 1000)})
    ca = b.new_context(viewport={"width": 1600, "height": 920})
    ca.add_init_script("""if (!sessionStorage.getItem('a')) { sessionStorage.setItem('a','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(v3)))
    pa4 = ca.new_page()
    a_errors = []
    pa4.on("pageerror", lambda e: a_errors.append(str(e)))
    pa4.goto(URL)
    pa4.wait_for_timeout(900)
    check("0.3 save: Anvil tool coins refunded (5 + 18)", pa4.locator("[data-testid=gold-coins]").get_attribute("data-value") == "33",
          pa4.locator("[data-testid=gold-coins]").get_attribute("data-value"))
    check("Anvil tab flags a level to reforge", pa4.locator("[data-testid=tab-anvil] .side-tab__dot").count() == 1)
    pa4.locator("[data-testid=tab-anvil]").click()
    pa4.wait_for_timeout(200)
    check("anvil starts plain, level 0", "Level 0 of 40" in pa4.locator("[data-testid=anvil-level]").inner_text())
    power_before = pa4.locator("[data-testid=click-power]").inner_text()
    for _ in range(5):
        pa4.locator("[data-testid=anvil-upgrade]").click()
        pa4.wait_for_timeout(120)
    check("five reforges reach level 5", "Level 5 of 40" in pa4.locator("[data-testid=anvil-level]").inner_text())
    # v0.10.3: where you are in the form, and how far the next one is
    check("anvil: the current form shows 5/5", "5/5" in pa4.locator("[data-testid=anvil-progress]").inner_text(),
          pa4.locator("[data-testid=anvil-progress]").inner_text())
    coming_text = pa4.locator("[data-testid=anvil-coming-line]").inner_text()
    check("anvil: the next form is named, at the next level", "Copper-Banded" in coming_text and "next level" in coming_text, coming_text[:120])
    check("anvil: at the next level, the reshape card alone tells the new power", pa4.locator("[data-testid=anvil-coming]").count() == 0)
    check("anvil: the next level card says where it falls", "Copper-Banded 1/5" in pa4.locator("[data-testid=anvil-next-where]").inner_text(),
          pa4.locator("[data-testid=anvil-next-where]").inner_text())
    check("reforging raises the blow", pa4.locator("[data-testid=click-power]").inner_text() != power_before,
          power_before + " -> " + pa4.locator("[data-testid=click-power]").inner_text())
    check("next form asks for copper", "/ 300" in pa4.locator("[data-testid=anvil-cost-material]").inner_text(),
          pa4.locator("[data-testid=anvil-cost-material]").inner_text())
    check("the button says Reshape before a new form", pa4.locator("[data-testid=anvil-upgrade]").inner_text() == "Reshape")
    pa4.locator("[data-testid=anvil-upgrade]").click()
    pa4.wait_for_timeout(400)
    check("reshaped into the copper form", "Copper-Banded" in pa4.locator("[data-testid=anvil-current]").inner_text())
    check("the forge anvil turns copper", pa4.locator(".anvil-art").first.get_attribute("data-form") == "copper")
    check("a toast announces the new form", "Anvil reforged" in pa4.locator(".toasts").inner_text())
    check("copper and coins were spent", pa4.locator("[data-testid=gold-coins]").get_attribute("data-value") == "23")
    check("forms track marks copper as current",
          "anvil-form--current" in (pa4.locator("[data-testid=anvil-form-copper]").get_attribute("class") or ""))
    check("anvil: the copper power is shown, its figures stand out",
          pa4.locator("[data-testid=anvil-power] .figure").count() >= 2, pa4.locator("[data-testid=anvil-power]").inner_text())
    check("anvil: the powers list holds iron and copper",
          pa4.locator("[data-testid=anvil-power-iron]").count() == 1 and pa4.locator("[data-testid=anvil-power-copper]").count() == 1)
    coming_text = pa4.locator("[data-testid=anvil-coming-line]").inner_text()
    check("anvil: the steel anvil comes in 5 levels", "Steel" in coming_text and "in 5 levels" in coming_text, coming_text[:120])
    check("anvil: and what it will bring, at level 11", "level 11" in pa4.locator("[data-testid=anvil-coming]").inner_text(),
          pa4.locator("[data-testid=anvil-coming]").inner_text()[:120])
    pa4.locator("[data-testid=anvil-form-steel] button").click()
    pa4.wait_for_timeout(150)
    check("anvil: tapping a form tells its levels and power", "levels 11 to 15" in pa4.locator("[data-testid=anvil-form-detail]").inner_text(),
          pa4.locator("[data-testid=anvil-form-detail]").inner_text()[:120])
    pa4.locator("[data-testid=anvil-form-steel] button").click()
    pa4.wait_for_timeout(150)
    check("anvil: tapping it again closes the detail", pa4.locator("[data-testid=anvil-form-detail]").count() == 0)
    pa4.wait_for_timeout(1500)
    pa4.screenshot(path=OUT + "/anvil_tab.png")
    pa4.locator(".side-panel").screenshot(path=OUT + "/anvil_panel.png")
    saved_a = pa4.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    check("anvil level saved", saved_a.get("anvil") == 6 and "anvil" not in saved_a.get("tools", {}), str(saved_a.get("anvil")))
    check("no errors in the Anvil tab", not a_errors, "; ".join(a_errors)[:200])
    ca.close()

    # --- v0.4.1: coming back after two days pays the 2-hour limit, and says so
    away = dict(saved_v2)
    away.update({"producers": {"blacksmith": 10}, "lastSavedAt": int(time.time() * 1000) - 2 * 86_400_000 - 4 * 3_600_000})
    co = b.new_context(viewport={"width": 1280, "height": 860})
    co.add_init_script("""if (!sessionStorage.getItem('o')) { sessionStorage.setItem('o','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(away)))
    po = co.new_page()
    po.goto(URL)
    po.wait_for_timeout(900)
    check("offline modal after two days", po.locator("[data-testid=collect-offline]").count() == 1)
    plain = lambda sel: po.locator(sel).inner_text().replace("\xa0", " ")
    check("away time reads in days", "2 d 4 h" in plain(".modal"))
    # v0.10: 2 h at full fires, then 8 h of low fires, then the forge waits.
    check("2 hours at full fires, then 8 of low fires", plain("[data-testid=offline-counted]") == "2 h"
          and plain("[data-testid=offline-slow]") == "8 h", plain(".offline-stats"))
    check("the modal explains the limit", "stops after 10 h" in plain("[data-testid=offline-limit]"))
    po.screenshot(path=OUT + "/offline_limit.png")
    co.close()

    # --- v0.5: passing the forge on (Legacy tab, Embers, Old Masters, heirs-only worker)
    gen1 = dict(saved_v2)
    gen1.update({
        # v0.11: below 100 of each, so no worker is mastered (mastery has its own checks) and the Embers stay 46.
        "producers": {"apprentice": 99, "blacksmith": 99, "improved_furnace": 80, "mechanical_hammer": 60,
                      "industrial_workshop": 50, "master_blacksmith": 40, "forge_golem": 30, "enchanted_forge": 25,
                      "dwarven_foundry": 20, "volcanic_forge": 15, "titan_anvil": 10, "dragonfire_crucible": 5,
                      "celestial_foundry": 2},
        "ingots": 1e10, "totalProduced": 2e10, "goldCoins": 5, "totalGoldCoins": 60, "anvil": 4,
        "lastSavedAt": int(time.time() * 1000),
    })
    cl = b.new_context(viewport={"width": 1600, "height": 920})
    cl.add_init_script("""if (!sessionStorage.getItem('l')) { sessionStorage.setItem('l','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(gen1)))
    pl = cl.new_page()
    l_errors = []
    pl.on("pageerror", lambda e: l_errors.append(str(e)))
    pl.goto(URL)
    pl.wait_for_timeout(900)
    check("Legacy tab appears once the forge can be passed on", pl.locator("[data-testid=tab-legacy]").count() == 1)
    check("Legacy tab flags a chance to retire", pl.locator("[data-testid=tab-legacy] .side-tab__dot").count() == 1)
    teaser = pl.locator("[data-testid=producer-heir-teaser]")
    check("the heirs-only Phoenix Hearth is teased once every worker is found",
          teaser.count() == 1 and "Phoenix Hearth" in teaser.inner_text())
    teaser.scroll_into_view_if_needed()
    pl.wait_for_timeout(200)
    pl.locator(".side-panel").screenshot(path=OUT + "/legacy_heir_teaser.png")
    pl.locator("[data-testid=tab-legacy]").click()
    pl.wait_for_timeout(250)
    check("retiring now is worth 46 Embers (2e10 ingots)", "+46 Embers" in pl.locator("[data-testid=legacy-pending]").inner_text(),
          pl.locator("[data-testid=legacy-retire]").inner_text()[:120])
    check("the Ember rule is spelled out", "20 more each time" in pl.locator("[data-testid=legacy-rule]").inner_text())
    check("Old Masters can't be learned without Embers", pl.locator("[data-testid=learn-foreman]").is_disabled())
    pl.locator(".side-panel").screenshot(path=OUT + "/legacy_tab_gen1.png")
    pl.locator("[data-testid=open-retire]").click()
    pl.wait_for_timeout(250)
    check("a confirmation lists what starts over and what stays",
          "Starts over" in pl.locator(".modal").inner_text() and "Old Masters" in pl.locator(".modal").inner_text())
    pl.screenshot(path=OUT + "/legacy_confirm.png")
    pl.locator("[data-testid=confirm-retire]").click()
    pl.wait_for_timeout(700)
    check("a title card marks the new generation", "Generation 2" in pl.locator("[data-testid=ceremony]").inner_text())
    pl.screenshot(path=OUT + "/legacy_ceremony.png")
    pl.wait_for_timeout(2600)
    check("the title card goes away on its own", pl.locator("[data-testid=ceremony]").count() == 0)
    check("Embers show in the header", pl.locator("[data-testid=header-embers]").get_attribute("data-value") == "46")
    check("the header shows the generation", "generation 2" in pl.locator(".brand__version").inner_text())
    check("the run starts over at 0 ingots", pl.locator("[data-testid=ingots]").get_attribute("data-value") == "0")
    check("Gold Coins start over", pl.locator("[data-testid=gold-coins]").count() == 0
          or pl.locator("[data-testid=gold-coins]").get_attribute("data-value") == "0")
    check("strikes are stronger: 46 Embers × 3% = ×2.38", pl.locator("[data-testid=click-power]").inner_text() == "2.38",
          pl.locator("[data-testid=click-power]").inner_text())
    pl.locator("[data-testid=learn-foreman]").click()
    pl.wait_for_timeout(200)
    pl.locator("[data-testid=learn-iron_fist]").click()
    pl.wait_for_timeout(300)
    check("learning from Old Masters spends Embers", pl.locator("[data-testid=header-embers]").get_attribute("data-value") == "44")
    check("Aldric is level 1", pl.locator("[data-testid=master-level-foreman]").inner_text().startswith("1"))
    check("spent Embers keep their bonus: Brann's +50% on top of ×2.38 = 3.57",
          pl.locator("[data-testid=click-power]").inner_text() == "3.57", pl.locator("[data-testid=click-power]").inner_text())
    hero = pl.locator("[data-testid=legacy-hero]").inner_text()
    check("the Legacy tab shows Embers earned and Embers to spend",
          "46 Embers earned" in hero and "44 to spend" in hero and "×2.38" in hero, hero.replace("\n", " | "))
    pl.locator(".side-panel").screenshot(path=OUT + "/legacy_tab_gen2.png")
    saved_l = pl.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    lg = saved_l.get("legacy", {})
    check("the legacy is saved", lg.get("retirements") == 1 and lg.get("totalEmbers") == 46 and lg.get("embers") == 44
          and lg.get("masters") == {"foreman": 1, "iron_fist": 1}, json.dumps(lg)[:160])
    check("the run's progress is gone from the save", saved_l.get("producers") == {} and saved_l.get("anvil") == 0)
    pl.locator("[data-testid=tab-workers]").click()
    pl.wait_for_timeout(200)
    check("an heir starts with the first two workers again", pl.locator(".producer-list > li:not(.producer--hidden)").count() == 2)
    check("no errors while passing the forge on", not l_errors, "; ".join(l_errors)[:200])
    cl.close()

    # --- v0.5.2: armory tools in the workshop (Shop Sign, Display Rack, Coin Mold)
    shop = dict(saved_v2)
    shop.update({"producers": {"apprentice": 20, "blacksmith": 10}, "goldCoins": 500, "totalGoldCoins": 500,
                 "ingots": 5000, "totalProduced": 50_000, "lastSavedAt": int(time.time() * 1000)})
    cw = b.new_context(viewport={"width": 1600, "height": 920})
    cw.add_init_script("""if (!sessionStorage.getItem('w')) { sessionStorage.setItem('w','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(shop)))
    pw = cw.new_page()
    w_errors = []
    pw.on("pageerror", lambda e: w_errors.append(str(e)))
    pw.goto(URL)
    pw.wait_for_timeout(800)
    pw.locator("[data-testid=tab-tools]").click()
    pw.wait_for_timeout(200)
    check("the workshop has five tools (the hammer is in Upgrades)", pw.locator("#tab-tools [data-testid^=tool-level-]").count() == 5)
    for tool in ("shop_sign", "display_rack", "coin_mold"):
        pw.locator(f"[data-testid=upgrade-tool-{tool}]").click()
        pw.wait_for_timeout(120)
    plain = lambda sel: pw.locator(sel).inner_text().replace("\xa0", " ")
    check("Shop Sign: customers sooner, orders cheaper", "A customer every 4 min 15 s of production, orders 15% cheaper" in plain("[data-testid=tool-shop_sign]"),
          plain("[data-testid=tool-shop_sign]")[:160])
    check("Display Rack: four orders can wait", "4 orders can wait" in plain("[data-testid=tool-display_rack]"))
    check("Coin Mold: 1 strike in 500", "1 strike in 500 drops Gold Coins" in plain("[data-testid=tool-coin_mold]"))
    check("the three tools cost 8 + 40 + 15 coins", pw.locator("[data-testid=gold-coins]").get_attribute("data-value") == "437",
          pw.locator("[data-testid=gold-coins]").get_attribute("data-value"))
    pw.locator(".side-panel").screenshot(path=OUT + "/workshop_tools.png")
    pw.locator("[data-testid=tab-armory]").click()
    pw.wait_for_timeout(200)
    slots = pw.locator("[data-testid=order]").count() + pw.locator(".order--empty").count()
    check("the armory board has four slots", slots == 4, str(slots))
    check("the footnote counts four orders", "up to four orders" in pw.locator(".side-panel__footnote").inner_text()
          or pw.locator("[data-testid=order]").count() == 4)
    if DEV:
        # Force a lucky strike: the mold drops coins with a gold number over the anvil.
        pw.evaluate("window.__forgemaster.random = () => 0.0001")
        pw.locator(".anvil-button").click()
        pw.wait_for_timeout(150)
        check("a lucky strike drops Gold Coins", pw.locator(".floating-number--coin").count() >= 1
              and pw.locator("[data-testid=gold-coins]").get_attribute("data-value") == "438", pw.locator("[data-testid=gold-coins]").get_attribute("data-value"))
        pw.locator(".forge").screenshot(path=OUT + "/coin_drop.png")
    check("no errors in the workshop", not w_errors, "; ".join(w_errors)[:200])
    cw.close()

    # --- v0.6: production records, the wandering merchant, jackpot strikes
    rec = dict(saved_v2)
    # v0.12: a forge before the mine (its iron would already lift production past 1/s).
    rec.update({"producers": {"apprentice": 24}, "purchasedUpgrades": [], "ingots": 1000, "totalProduced": 5000,
                "mine": {"open": False, "depth": 0, "miners": {}, "lift": 1, "gear": {}, "strikes": 0},
                "lastSavedAt": int(time.time() * 1000),
                # The earlier forge's mine iron already crossed 1/s: start this one below it.
                "records": dict(saved_v2.get("records", {}), bestStep=0),
                "merchant": {"offer": ["bountiful_ore", "forge_frenzy", "guild_workers"], "nextVisitIn": 1800, "blessings": 0, "anvilDiscount": 0}})
    cr = b.new_context(viewport={"width": 1600, "height": 920})
    cr.add_init_script("""if (!sessionStorage.getItem('r')) { sessionStorage.setItem('r','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(rec)))
    pr = cr.new_page()
    r_errors = []
    pr.on("pageerror", lambda e: r_errors.append(str(e)))
    pr.goto(URL)
    pr.wait_for_timeout(800)
    check("no record stamp for what a save already had", pr.locator("[data-testid=record-stamp]").count() == 0)
    pr.locator("[data-testid=buy-apprentice]").click()
    pr.wait_for_timeout(300)
    stamp = pr.locator("[data-testid=record-stamp]")
    check("crossing 1 per second stamps a new record", stamp.count() == 1 and "1 per second" in stamp.inner_text(),
          stamp.inner_text() if stamp.count() else "none")
    check("a new power of ten gets the big stamp", "record-stamp--major" in (stamp.get_attribute("class") or ""))
    pr.locator(".forge").screenshot(path=OUT + "/record_stamp.png")
    check("the merchant waits at the forge", pr.locator("[data-testid=merchant-badge]").count() == 1)
    pr.locator("[data-testid=merchant-badge]").click()
    pr.wait_for_timeout(300)
    check("three scrolls on the table", pr.locator(".scroll-card").count() == 3)
    check("scrolls show real numbers", "ingots now (3 min of production)" in pr.locator("[data-testid=scroll-bountiful_ore]").inner_text())
    # v0.7.6: Guild Workers says what it adds to production (25 Apprentices: 2 more is +8%).
    check("Guild Workers shows the production it adds", "+2 Apprentices, free: production +8%" in pr.locator("[data-testid=scroll-guild_workers]").inner_text(),
          pr.locator("[data-testid=scroll-guild_workers]").inner_text())
    pr.screenshot(path=OUT + "/merchant_table.png")
    ing_before = float(pr.locator("[data-testid=ingots]").get_attribute("data-value").replace(",", ""))
    pr.locator("[data-testid=scroll-bountiful_ore]").click()
    pr.wait_for_timeout(300)
    ing_after = float(pr.locator("[data-testid=ingots]").get_attribute("data-value").replace(",", ""))
    check("Bountiful Ore pays 3 minutes of production", ing_after - ing_before >= 170, f"{ing_before} -> {ing_after}")
    check("the merchant leaves after one scroll", pr.locator("[data-testid=merchant-badge]").count() == 0
          and pr.locator(".scroll-card").count() == 0)
    saved_r = pr.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    check("saved in the current format (8) with the scroll counted", saved_r.get("version") == 8
          and saved_r.get("records", {}).get("scrolls") == 1 and saved_r.get("merchant", {}).get("offer") is None,
          json.dumps(saved_r.get("records")))
    if DEV:
        pr.evaluate("window.__forgemaster.random = () => 0.0005")
        bx = pr.locator(".anvil-button").bounding_box()
        pr.mouse.click(bx["x"] + bx["width"] * 0.5, bx["y"] + bx["height"] * 0.45)
        pr.wait_for_timeout(300)
        check("a Golden Spark shows its banner", pr.locator(".floating-number--jackpot").count() == 1)
        pr.locator(".forge").screenshot(path=OUT + "/golden_spark.png")
    check("no errors with records and the merchant", not r_errors, "; ".join(r_errors)[:200])
    cr.close()

    # --- v0.7: Guild Hall, relics, anvil powers
    g_save = dict(saved_v2)
    g_save.update({"producers": {"apprentice": 40, "blacksmith": 20}, "purchasedUpgrades": [], "ingots": 5e6, "totalProduced": 2e7,
                   "goldCoins": 2400, "totalGoldCoins": 9000, "lastSavedAt": int(time.time() * 1000)})
    cg = b.new_context(viewport={"width": 1600, "height": 920})
    cg.add_init_script("""if (!sessionStorage.getItem('g')) { sessionStorage.setItem('g','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(g_save)))
    # A patched save waiting in sessionStorage replaces the one the page writes as it unloads.
    cg.add_init_script("""const next = sessionStorage.getItem('g-next');
      if (next) { localStorage.setItem('forgemaster.save', next); sessionStorage.removeItem('g-next'); }""")
    pgv = cg.new_page()
    g_errors = []
    pgv.on("pageerror", lambda e: g_errors.append(str(e)))
    pgv.goto(URL)
    pgv.wait_for_timeout(900)
    # The save is now in the current format: patch it like a later game, then reload.
    cur = pgv.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    check("a 0.2 save migrates to format 8 with an empty Guild Hall and no relics",
          cur.get("version") == 8 and cur.get("guild") == {} and cur.get("legacy", {}).get("relics") == [], json.dumps({k: cur.get(k) for k in ("version", "guild")}))
    cur["tools"] = {"hammer": 6, "bellows": 5, "tongs": 5, "shop_sign": 5, "display_rack": 2, "coin_mold": 2}
    cur["anvil"] = 21
    cur["legacy"]["relics"] = ["wyrm_scale"]
    cur["lastSavedAt"] = int(time.time() * 1000)
    pgv.evaluate("(s) => sessionStorage.setItem('g-next', JSON.stringify(s))", cur)
    pgv.reload()
    pgv.wait_for_timeout(900)
    pgv.locator("[data-testid=tab-tools]").click()
    pgv.wait_for_timeout(200)
    check("Guild Hall: shut while one tool level is missing, says how close", pgv.locator("[data-testid=guild-locked]").count() == 1
          and "25 of 26" in pgv.locator("[data-testid=guild-locked]").inner_text(), pgv.locator("[data-testid=guild-locked]").inner_text() if pgv.locator("[data-testid=guild-locked]").count() else "none")
    pgv.locator("[data-testid=upgrade-tool-coin_mold]").click()
    pgv.wait_for_timeout(300)
    check("Guild Hall: opens once the workshop is complete", pgv.locator("[data-testid=guild]").count() == 1)
    coins_before = int(pgv.locator("[data-testid=gold-coins]").get_attribute("data-value").replace(",", ""))
    pgv.locator("[data-testid=buy-guild-charter]").click()
    pgv.wait_for_timeout(300)
    coins_after = int(pgv.locator("[data-testid=gold-coins]").get_attribute("data-value").replace(",", ""))
    check("Guild Hall: a level costs Gold Coins and shows", pgv.locator("[data-testid=guild-level-charter]").inner_text() == "Level 1"
          and coins_before - coins_after == 150, f"{coins_before} -> {coins_after}")
    pgv.locator("[data-testid=guild]").screenshot(path=OUT + "/guild_hall.png")
    check("Relics: the case shows what the lineage found", pgv.locator("[data-testid=relics-count]").inner_text() == "1 of 12"
          and "relic--found" in (pgv.locator("[data-testid=relic-wyrm_scale]").get_attribute("class") or "")
          and "relic--found" not in (pgv.locator("[data-testid=relic-fallen_crown]").get_attribute("class") or ""))
    pgv.locator("[data-testid=relic-wyrm_scale]").click()
    pgv.wait_for_timeout(150)
    check("Relics: tapping one reads it", "Wyrm Scale" in pgv.locator(".relic-note").inner_text())
    pgv.locator(".relics").screenshot(path=OUT + "/relics.png")
    check("Anvil powers: rhythm pips and the crystal are shown", pgv.locator("[data-testid=rhythm]").count() == 1
          and pgv.locator("[data-testid=crystal-charge]").count() == 1 and pgv.locator("[data-testid=crystal-gauge]").count() == 1)
    # v0.8.3: the anvil is drawn in its form, the hammer as the Hammer tool's level, in the forge and the tabs.
    # (v0.9.1: the hammer's card is in Upgrades > Hammer.)
    pgv.locator("[data-testid=upgrades-part-hammer]").click()
    pgv.wait_for_timeout(150)
    check("Anvil art: the hammer shows the Hammer tool's level, in the forge and in Upgrades",
          pgv.locator(".anvil-art").get_attribute("data-hammer") == "6"
          and pgv.locator("[data-testid=hammer-head] .hammer-mini").get_attribute("data-hammer") == "dragonbone")
    pgv.locator("[data-testid=upgrades-part-forge]").click()
    check("Anvil art: the Crystal-Veined form has glowing veins", pgv.locator(".anvil-art .anvil-glow--veins").count() == 1)
    pgv.locator("[data-testid=tab-anvil]").click()
    pgv.wait_for_timeout(200)
    check("Anvil tab: the forms are drawn as small anvils",
          pgv.locator("[data-testid=anvil-current-icon] .anvil-mini").get_attribute("data-form") == "crystal"
          and pgv.locator(".anvil-forms .anvil-mini").count() >= 5)
    pgv.locator(".side-panel").screenshot(path=OUT + "/anvil_tab_forms.png")
    pgv.locator("[data-testid=tab-tools]").click()
    pgv.wait_for_timeout(200)
    gb = pgv.locator(".anvil-button").bounding_box()
    burst = False
    rang = False
    for _ in range(40):
        pgv.mouse.click(gb["x"] + gb["width"] * 0.5, gb["y"] + gb["height"] * 0.45)
        rang = rang or pgv.locator(".floating-number--ring").count() > 0
        burst = burst or pgv.locator(".floating-number--song").count() > 0
    check("Anvil powers: the tenth strike rings true", rang)
    check("Anvil powers: forty strikes make the crystal sing", burst)
    # v0.7.4: the song doubles the workers for a while, shown on the gauge, in the buffs and in the header.
    check("Crystal song: the gauge glows with its multiplier", "crystal-gauge--singing" in (pgv.locator("[data-testid=crystal-gauge]").get_attribute("class") or "")
          and pgv.locator(".crystal-gauge__label").inner_text().startswith("×"))
    check("Crystal song: listed with the other effects", pgv.locator(".buff:has-text('Crystal Song')").count() == 1,
          pgv.locator(".buffs").inner_text())
    check("Crystal song: production shows as boosted", pgv.locator(".balance__rate--boosted").count() == 1)
    pgv.locator(".forge").screenshot(path=OUT + "/crystal_song.png")
    # v0.7.2: the combo meter reads what the tiers pay with the bellows, not the bare +25% / +50%.
    notches = pgv.locator(".combo__notch-label").all_inner_texts()
    hint = pgv.locator(".combo__hint").inner_text()
    check("Combo meter: the tiers show the bellows bonus", notches[-1].strip() != "+50%" and any(hint.endswith(n.strip()) for n in notches),
          f"{notches} / {hint}")
    pgv.locator(".forge").screenshot(path=OUT + "/anvil_powers.png")
    if DEV:
        pgv.evaluate("window.__forgemaster.random = () => 1e-6")
        pgv.mouse.click(gb["x"] + gb["width"] * 0.5, gb["y"] + gb["height"] * 0.45)
        pgv.evaluate("window.__forgemaster.random = Math.random")
        pgv.wait_for_timeout(900)
        check("Relics: a Starfall brings one, with its moment over the forge", pgv.locator("[data-testid=relic-banner]").count() == 1
              and pgv.locator("[data-testid=relics-count]").inner_text() == "2 of 12")
        pgv.locator(".forge").screenshot(path=OUT + "/relic_found.png")
    saved_g = pgv.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    check("Guild levels and relics are saved", saved_g.get("guild", {}).get("charter") == 1 and "wyrm_scale" in saved_g["legacy"]["relics"])
    check("no errors with the Guild Hall and relics", not g_errors, "; ".join(g_errors)[:200])
    cg.close()

    # --- corrupted save does not crash and is kept aside
    ctx2 = b.new_context(viewport={"width": 1366, "height": 768})
    ctx2.add_init_script("""
      if (!sessionStorage.getItem('c')) { sessionStorage.setItem('c','1');
        localStorage.clear(); localStorage.setItem('forgemaster.save', '{"version":1,"ingots":"NaN"'); }""")
    p2 = ctx2.new_page()
    p2_errors = []
    p2.on("pageerror", lambda e: p2_errors.append(str(e)))
    p2.goto(URL)
    p2.wait_for_timeout(600)
    check("corrupted save: game still starts", p2.locator(".anvil-button").count() == 1 and not p2_errors, str(p2_errors))
    check("corrupted save kept aside", p2.evaluate("localStorage.getItem('forgemaster.save.corrupt')") is not None)
    p2.screenshot(path=OUT + "/laptop_1366.png")

    # --- reduced motion: ambient animation off, game still works
    crm = b.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    prm = crm.new_page()
    rm_errors = []
    prm.on("pageerror", lambda e: rm_errors.append(str(e)))
    prm.goto(URL)
    prm.wait_for_timeout(900)
    flame_anim = prm.evaluate("getComputedStyle(document.querySelector('.fb-flame')).animationName")
    check("reduced motion: flames hold still", flame_anim == "none", flame_anim)
    rbox = prm.locator(".anvil-button").bounding_box()
    prm.mouse.click(rbox["x"] + rbox["width"] * 0.5, rbox["y"] + rbox["height"] * 0.45)
    prm.wait_for_timeout(200)
    check("reduced motion: striking still works", prm.locator("[data-testid=ingots]").get_attribute("data-value") == "1" and not rm_errors)
    crm.close()

    # --- small screens
    ctx3 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True)
    p3 = ctx3.new_page()
    p3.goto(URL)
    p3.wait_for_timeout(600)
    p3.screenshot(path=OUT + "/mobile.png")
    overflow = p3.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
    check("no horizontal overflow on mobile", not overflow)
    # v0.9.2: no zoom on a phone (pinch, double tap, or a small text field on an iPhone).
    dbox = p3.locator(".producer__desc").first.bounding_box()
    for _ in range(2):
        p3.touchscreen.tap(dbox["x"] + 20, dbox["y"] + 5)
        p3.wait_for_timeout(80)
    p3.wait_for_timeout(400)
    check("phone: a double tap does not zoom", p3.evaluate("visualViewport.scale") == 1, str(p3.evaluate("visualViewport.scale")))
    check("phone: a pinch does not zoom", p3.evaluate("""() => {
      const t = (id, x) => new Touch({ identifier: id, target: document.body, clientX: x, clientY: 300 })
      const e = new TouchEvent('touchmove', { touches: [t(1, 100), t(2, 200)], cancelable: true, bubbles: true })
      document.body.dispatchEvent(e); return e.defaultPrevented }""")
          and p3.evaluate("getComputedStyle(document.documentElement).touchAction") == "pan-x pan-y"
          and "maximum-scale=1.0" in p3.evaluate("document.querySelector('meta[name=viewport]').content"))
    ctx3.close()

    # --- v0.6.1: on a phone held upright the forge never leaves the screen
    ph_save = dict(saved_v2)
    ph_save.update({"producers": {"apprentice": 12}, "purchasedUpgrades": [], "ingots": 20000, "totalProduced": 40000,
                    "goldCoins": 5, "totalGoldCoins": 5, "lastSavedAt": int(time.time() * 1000)})
    cph = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    cph.add_init_script("""window.__vib = []; navigator.vibrate = (p) => { window.__vib.push(p); return true };
      if (!sessionStorage.getItem('ph')) { sessionStorage.setItem('ph','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(ph_save)))
    pp = cph.new_page()
    ph_errors = []
    pp.on("pageerror", lambda e: ph_errors.append(str(e)))
    pp.goto(URL)
    pp.wait_for_timeout(900)
    for t in pp.locator(".toast").all():
        try:
            t.click(timeout=500)
        except Exception:
            pass
    check("phone: the page itself never scrolls", pp.evaluate("document.documentElement.scrollHeight <= window.innerHeight + 1"),
          str(pp.evaluate("[document.documentElement.scrollHeight, window.innerHeight]")))
    check("phone: bottom bar shown, tab strip hidden", pp.locator(".phone-nav").is_visible()
          and not pp.locator(".side-panel__tabs").is_visible())
    forge_box = pp.locator(".forge").bounding_box()
    anvil_box = pp.locator(".anvil-button").bounding_box()
    track_box = pp.locator(".combo__track").bounding_box()
    check("phone: the anvil is big enough to hit", anvil_box["height"] >= 180, str(anvil_box))
    check("phone: the combo meter fits inside the forge", track_box["y"] + track_box["height"] <= forge_box["y"] + forge_box["height"],
          f"{track_box} / {forge_box}")
    side = pp.locator(".side-panel")
    pp.evaluate("document.querySelector('.side-panel').scrollTop = 99999")
    pp.wait_for_timeout(200)
    check("phone: the workers scroll under the forge, which stays put",
          pp.evaluate("document.querySelector('.side-panel').scrollTop") > 100
          and abs(pp.locator(".forge").bounding_box()["y"] - forge_box["y"]) < 1)
    seg = pp.locator(".segmented").bounding_box()
    check("phone: ×1 / ×10 / Max stays at the top of the list", seg is not None and seg["y"] >= side.bounding_box()["y"] - 1
          and seg["y"] < side.bounding_box()["y"] + 30, str(seg))
    pp.evaluate("document.querySelector('.side-panel').scrollTop = 0")
    pp.wait_for_timeout(150)
    ing_before = pp.locator("[data-testid=ingots]").get_attribute("data-value")
    pp.locator("[data-testid=buy-apprentice]").tap()
    pp.wait_for_timeout(60)
    ing_value = pp.locator("[data-testid=ingots]").get_attribute("data-value")
    check("phone: a purchase vibrates", 40 in pp.evaluate("window.__vib"), str(pp.evaluate("window.__vib")))
    pp.wait_for_timeout(700)
    check("rolling counter: the value changes at once, the text catches up",
          # Production keeps ticking between the two reads: within 2 ingots is caught up (a lagging roll is ~80 behind).
          ing_value != ing_before and abs(num(pp.locator("[data-testid=ingots]").inner_text()) - num(pp.locator("[data-testid=ingots]").get_attribute("data-value"))) <= 2,
          f"{ing_before} -> {ing_value} / {pp.locator('[data-testid=ingots]').inner_text()}")
    n = len(pp.evaluate("window.__vib"))
    pp.locator(".anvil-button").tap()
    pp.wait_for_timeout(100)
    check("phone: a strike gives a short tick", pp.evaluate(f"window.__vib.slice({n})") == [30], str(pp.evaluate(f"window.__vib.slice({n})")))
    pp.evaluate("document.querySelector('.side-panel').scrollTop = 300")
    # v0.8.6: five buttons at most; Upgrades holds Forge | Tools | Anvil at the top of the section.
    check("phone: the bottom bar has at most five buttons", pp.locator(".phone-nav__item").count() <= 5, str(pp.locator(".phone-nav__item").count()))
    for nav, shown, hidden in [("improve", ".upgrades", ".side-panel"), ("stock", ".resources", ".upgrades")]:
        pp.locator(f"[data-testid=nav-{nav}]").tap()
        pp.wait_for_timeout(200)
        check(f"phone: {nav} replaces the section under the forge", pp.locator(shown).is_visible() and not pp.locator(hidden).is_visible()
              and pp.locator(".forge").is_visible() and pp.locator(f"[data-testid=nav-{nav}]").get_attribute("aria-pressed") == "true")
    pp.locator("[data-testid=nav-improve]").tap()
    pp.wait_for_timeout(200)
    check("phone: Upgrades opens on the forge's upgrades, its tabs at the top",
          pp.locator(".upgrades .improve-tabs").is_visible() and pp.locator("[data-testid=improve-forge]").get_attribute("aria-selected") == "true")
    pp.locator("[data-testid=improve-tools]").tap()
    pp.wait_for_timeout(200)
    check("phone: Upgrades > Tools opens the workshop, Upgrades still lit",
          pp.locator("[data-testid^=tool-]").first.is_visible() and pp.locator(".side-panel .improve-tabs").is_visible()
          and pp.locator("[data-testid=improve-tools]").get_attribute("aria-selected") == "true"
          and pp.locator("[data-testid=nav-improve]").get_attribute("aria-pressed") == "true")
    check("phone: a new section starts at its top", pp.evaluate("document.querySelector('.side-panel').scrollTop") == 0)
    pp.locator("[data-testid=improve-anvil]").tap()
    pp.wait_for_timeout(200)
    check("phone: Upgrades > Anvil", pp.locator("[data-testid=anvil-level]").is_visible())
    pp.locator("[data-testid=improve-tools]").tap()
    pp.wait_for_timeout(200)
    pp.screenshot(path=OUT + "/phone_tools.png")
    pp.locator("[data-testid=nav-workers]").tap()
    pp.wait_for_timeout(200)
    check("phone: back to the workers", pp.locator("[data-testid=producer-apprentice]").is_visible()
          and pp.locator(".improve-tabs:visible").count() == 0)
    pp.locator("[data-testid=nav-improve]").tap()
    pp.wait_for_timeout(200)
    check("phone: Upgrades comes back to the part last opened", pp.locator("[data-testid=improve-tools]").get_attribute("aria-selected") == "true")
    pp.locator("[data-testid=nav-workers]").tap()
    pp.wait_for_timeout(200)
    pp.screenshot(path=OUT + "/phone_workers.png")
    # v0.10.1: on a phone the switches sit behind the Settings button.
    check("phone: sound, music, vibration and language behind one Settings button",
          pp.locator("[data-testid=open-settings]").is_visible() and pp.locator("[data-testid=toggle-sound]").count() == 0)
    pp.locator("[data-testid=open-settings]").tap()
    pp.wait_for_timeout(200)
    hbtn = pp.locator("[data-testid=toggle-haptics]")
    check("phone: a vibration switch where the phone can vibrate", hbtn.is_visible() and hbtn.get_attribute("aria-pressed") == "true")
    check("phone: the settings menu names each switch and its state",
          "Vibration" in hbtn.inner_text() and pp.locator("[data-testid=toggle-language]").is_visible())
    hbtn.tap()
    pp.wait_for_timeout(100)
    check("phone: the menu stays open while you switch things", pp.locator("[data-testid=toggle-haptics]").is_visible())
    # A tap on the forge, away from the menu (it lies over the top of the forge)
    stage = pp.locator(".anvil-button").bounding_box()
    pp.touchscreen.tap(stage["x"] + 24, stage["y"] + stage["height"] - 24)
    pp.wait_for_timeout(150)
    check("phone: a tap elsewhere closes the settings menu", pp.locator("[data-testid=toggle-haptics]").count() == 0)
    pp.wait_for_timeout(100)
    n = len(pp.evaluate("window.__vib"))
    for _ in range(3):
        pp.locator(".anvil-button").tap()
    pp.wait_for_timeout(100)
    check("phone: vibration off means no vibration", len(pp.evaluate("window.__vib")) == n)
    pp.reload()
    pp.wait_for_timeout(800)
    pp.locator("[data-testid=open-settings]").tap()
    pp.wait_for_timeout(200)
    check("phone: the vibration choice is remembered", pp.locator("[data-testid=toggle-haptics]").get_attribute("aria-pressed") == "false")
    pp.keyboard.press("Escape")
    pp.wait_for_timeout(150)
    if DEV:
        pp.evaluate("for (let i = 0; i < 3; i++) document.querySelector('[data-testid=buy-apprentice]').click()")
        check("quick purchases climb in pitch", pp.evaluate("window.__forgemasterSound.buyRun") == 2,
              str(pp.evaluate("window.__forgemasterSound.buyRun")))
        # Taps straight at the anvil: locator.tap() waits for the shaking stage to settle each time,
        # and on a busy machine the combo drained between taps (an unreliable check before v0.8).
        anvil_box = pp.locator(".anvil-button").bounding_box()
        for _ in range(40):
            pp.touchscreen.tap(anvil_box["x"] + anvil_box["width"] / 2, anvil_box["y"] + anvil_box["height"] * 0.45)
            pp.wait_for_timeout(30)
        pp.wait_for_timeout(150)
        heat = pp.evaluate("window.__forgemasterSound.heat")
        check("the music hears the combo", heat > 0.3, str(heat))

    # --- v0.7.2: the whole stage strikes, the forge gets the bigger share, texts stay inside
    stage_box = pp.locator(".forge__stage").bounding_box()
    hit_box = pp.locator(".anvil-button").bounding_box()
    check("phone: the whole forge stage strikes", abs(hit_box["width"] - stage_box["width"]) < 1
          and abs(hit_box["height"] - stage_box["height"]) < 1, f"{hit_box} / {stage_box}")
    section_box = pp.locator(".side-panel").bounding_box()
    check("phone: the forge has the bigger share of the screen", pp.locator(".forge").bounding_box()["height"] > section_box["height"],
          f"{pp.locator('.forge').bounding_box()['height']} vs {section_box['height']}")
    check("phone: the ×1 / ×10 / Max bar is compact", pp.locator(".side-panel__toolbar").bounding_box()["height"] <= 46,
          str(pp.locator(".side-panel__toolbar").bounding_box()))
    pp.wait_for_timeout(6500)  # let the combo drain
    escaped, tier_seen = [], False
    for _ in range(30):
        pp.touchscreen.tap(stage_box["x"] + 5, stage_box["y"] + stage_box["height"] * 0.3)
        pp.wait_for_timeout(40)
        escaped += pp.evaluate("""(st) => [...document.querySelectorAll('.forge__floats .floating-number')]
            .map(f => [f.dataset.variant, f.getBoundingClientRect()])
            .filter(([v, r]) => r.left < st.x - 1 || r.right > st.x + st.width + 1).map(([v]) => v)""", stage_box)
        tier_seen = tier_seen or pp.locator(".floating-number--tier").count() > 0
    check("phone: a tap at the very edge of the forge strikes", pp.locator(".combo__count strong").inner_text() == "30",
          pp.locator(".combo__count strong").inner_text())
    check("phone: strike numbers and banners stay inside the forge", tier_seen and not escaped, f"tier {tier_seen}, out: {escaped[:5]}")
    pp.locator(".forge").screenshot(path=OUT + "/phone_edge_strikes.png")
    check("no errors on the phone", not ph_errors, "; ".join(ph_errors)[:200])
    cph.close()

    # Shown inside another site's page (like an artifact inside Claude): browsers block vibration there.
    cfr = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    cfr.add_init_script("window.__vib = []; navigator.vibrate = (p) => { window.__vib.push(p); return true };")
    pfr = cfr.new_page()
    pfr.set_content(f'<iframe src="{URL}" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>')
    pfr.wait_for_timeout(1500)
    game = next(f for f in pfr.frames if f.url.startswith(URL))

    def open_game_settings():
        # The host page here has no viewport tag, so the game lays out wide: no Settings menu then.
        if game.locator("[data-testid=open-settings]").count():
            game.locator("[data-testid=open-settings]").tap()
            game.wait_for_timeout(200)

    open_game_settings()
    hb = game.locator("[data-testid=toggle-haptics]")
    check("inside another page: the vibration switch says it is blocked", hb.count() == 1 and hb.get_attribute("data-blocked") == "true")
    game.locator(".anvil-button").tap()
    game.wait_for_timeout(100)
    check("inside another page: no vibration is attempted", game.evaluate("window.__vib.length") == 0)
    open_game_settings()
    hb.tap()
    game.wait_for_timeout(200)
    check("inside another page: tapping the switch explains why", game.locator(".toast", has_text="Vibration is blocked here").count() == 1)
    cfr.close()

    # Nothing slides around while the ingots tick up: header counters past a million, Buy max on a card.
    still_save = dict(saved_v2)
    still_save.update({"producers": {"apprentice": 8, "blacksmith": 3, "forge_golem": 1500}, "purchasedUpgrades": [],
                       "ingots": 1_200_000, "totalProduced": 3_000_000, "lastSavedAt": int(time.time() * 1000)})
    cst = b.new_context(viewport={"width": 1600, "height": 920})
    cst.add_init_script("""if (!sessionStorage.getItem('st')) { sessionStorage.setItem('st','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(still_save)))
    pst = cst.new_page()
    pst.goto(URL)
    pst.wait_for_timeout(900)
    for t in pst.locator(".toast").all():
        try:
            t.click(timeout=300)
        except Exception:
            pass
    spots = "(() => [...document.querySelectorAll('.header .stat, .header .coins, .header__actions .icon-button')].map(e => Math.round(e.getBoundingClientRect().x)).join(','))()"
    texts, places = set(), set()
    for _ in range(16):
        texts.add(pst.locator("[data-testid=ingots]").inner_text())
        places.add(pst.evaluate(spots))
        pst.wait_for_timeout(150)
    check("header holds still while the ingots tick (past a million)", len(texts) > 3 and len(places) == 1,
          f"{len(texts)} values, {len(places)} layouts: {sorted(texts)[:3]}")
    cst.close()

    max_save = dict(saved_v2)
    max_save.update({"producers": {"apprentice": 8, "blacksmith": 3}, "purchasedUpgrades": [], "ingots": 40, "totalProduced": 400,
                     "lastSavedAt": int(time.time() * 1000)})
    cmx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    cmx.add_init_script("""if (!sessionStorage.getItem('mx')) { sessionStorage.setItem('mx','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(max_save)))
    pmx = cmx.new_page()
    pmx.goto(URL)
    pmx.wait_for_timeout(900)
    pmx.locator("[data-testid=mode-max]").tap()
    labels, boxes = set(), set()
    for _ in range(70):
        btn = pmx.locator("[data-testid=buy-apprentice]")
        labels.add(btn.inner_text())
        # Layout boxes (offset*), not the on-screen rect: the button's "now affordable" pop scales it briefly.
        boxes.add(tuple(pmx.evaluate("""(() => { const b = document.querySelector('[data-testid=buy-apprentice]');
          const r = document.querySelector('[data-testid=producer-apprentice] .producer__rate');
          return [b.offsetLeft, b.offsetWidth, r.offsetWidth, r.offsetHeight] })()""")))
        pmx.wait_for_timeout(150)
    check("Buy max: the button stays put as its quantity changes", len(labels) > 1 and len(boxes) == 1,
          f"{sorted(labels)} / {sorted(boxes)}")
    cmx.close()

    # Phone turned sideways: too short for the pinned forge, the page scrolls as before.
    cls = b.new_context(viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True)
    pls = cls.new_page()
    pls.goto(URL)
    pls.wait_for_timeout(600)
    check("phone sideways: no bottom bar, tabs and scrolling page instead", not pls.locator(".phone-nav").is_visible()
          and pls.locator(".side-panel__tabs").is_visible()
          and pls.evaluate("document.documentElement.scrollHeight > window.innerHeight"))
    cls.close()
    check("desktop: no bottom bar, no vibration switch", not page.locator(".phone-nav").is_visible()
          and page.locator("[data-testid=toggle-haptics]").count() == 0)

    # --- v0.7.2: the materials column keeps its height while the amounts grow past 10K, 100K…
    mt = dict(saved_v2)
    mt.update({"producers": {"apprentice": 56, "striker": 76, "improved_furnace": 50, "blacksmith": 52, "forge_golem": 16,
                             "industrial_workshop": 25, "master_blacksmith": 26, "mechanical_hammer": 30},
               "purchasedUpgrades": [], "totalProduced": 1.8e8, "ingots": 9.99e6, "goldCoins": 9990, "totalGoldCoins": 9990,
               "materials": {"copper": 99950, "steel": 9990, "gold": 9995, "magical_crystals": 9999},
               "lastSavedAt": int(time.time() * 1000)})
    cmt = b.new_context(viewport={"width": 1100, "height": 900})
    cmt.add_init_script("""if (!sessionStorage.getItem('mt')) { sessionStorage.setItem('mt','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(mt)))
    pmt = cmt.new_page()
    pmt.goto(URL)
    pmt.wait_for_timeout(800)
    names = [n for n in pmt.locator(".materials .material__name").all_inner_texts() if n != "Gold Coins"]
    check("no Coal: Iron leads straight to Copper", "Coal" not in names and len(names) > 1 and names[1] == "Copper", str(names[:3]))
    first = pmt.locator(".material__amount").all_inner_texts()
    heights = set()
    for _ in range(40):
        heights.add(round(pmt.locator(".materials").bounding_box()["height"], 1))
        pmt.wait_for_timeout(100)
    last = pmt.locator(".material__amount").all_inner_texts()
    check("materials: the column keeps its height as amounts grow", len(heights) == 1 and first != last,
          f"{sorted(heights)} {first} -> {last}")
    cmt.close()

    # --- v0.7.5: send the save from one device, paste it on another
    ctx_a = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    ctx_a.add_init_script("navigator.share = async (data) => { window.__shared = data.text }")
    pa = ctx_a.new_page()
    pa.goto(URL)
    pa.wait_for_timeout(600)
    for _ in range(12):
        pa.locator(".anvil-button").tap()
    pa.locator("[data-testid=open-saves]").tap()
    pa.locator("[data-testid=send-code]").tap()
    pa.wait_for_timeout(200)
    shared = pa.evaluate("window.__shared") or ""
    check("transfer: the save goes to the share sheet with how to load it", "Paste" in shared and "FORGEMASTER-1:" in shared)
    ctx_a.close()
    ctx_b = b.new_context(viewport={"width": 1280, "height": 900}, permissions=["clipboard-read", "clipboard-write"])
    pb = ctx_b.new_page()
    pb.goto(URL)
    pb.wait_for_timeout(600)
    pb.evaluate("(t) => navigator.clipboard.writeText(t)", shared + "\nSent from my phone")
    pb.locator("[data-testid=open-saves]").click()
    pb.locator("[data-testid=paste-code]").click()
    try:
        pb.locator("[data-testid=import-preview]").wait_for(timeout=4000)
    except Exception:
        pass
    check("transfer: Paste reads the whole message and previews the save", pb.locator("[data-testid=import-preview]").count() == 1)
    pb.locator("[data-testid=confirm-import]").click()
    pb.wait_for_timeout(300)
    clicks = pb.evaluate("JSON.parse(localStorage.getItem('forgemaster.save')).totalClicks")
    check("transfer: the other device gets the same forge", clicks == 12, str(clicks))
    ctx_b.close()

    # --- v0.7.8: What's new, once after an update, and on request
    notes_save = dict(saved_v2)
    notes_save.update({"producers": {"apprentice": 10}, "totalProduced": 5000, "ingots": 100, "lastSavedAt": int(time.time() * 1000),
                       "gameVersion": "0.7.7"})
    cn = raw_context(viewport={"width": 1280, "height": 860})
    cn.add_init_script("""if (!sessionStorage.getItem('n')) { sessionStorage.setItem('n','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(notes_save)))
    pn = cn.new_page()
    pn.goto(URL)
    pn.wait_for_timeout(800)
    shown = pn.locator("[data-testid=patch-notes]")
    shown_titles = pn.locator(".patch-note__title").all_inner_texts()
    check("What's new opens once, with the releases since the version played (0.7.7 included)",
          shown.count() == 1 and shown_titles[-1:] == ["The crystal sings"] and "What's new" in shown_titles and "Better on phones" not in shown_titles,
          str(shown_titles))
    pn.screenshot(path=OUT + "/patch_notes.png")
    pn.locator("[data-testid=close-notes]").click()
    pn.reload()
    pn.wait_for_timeout(800)
    check("…and not again once read", pn.locator("[data-testid=patch-notes]").count() == 0)
    pn.locator("[data-testid=open-notes]").click()
    check("the version in the header opens every release", pn.locator(".patch-note").count() >= 3)
    pn.locator("[data-testid=close-notes]").click()
    cn.close()
    fresh = raw_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pf = fresh.new_page()
    pf.goto(URL)
    pf.wait_for_timeout(800)
    check("a brand-new forge starts without What's new", pf.locator("[data-testid=patch-notes]").count() == 0)
    pf.locator("[data-testid=open-saves]").tap()
    pf.locator("[data-testid=open-notes-saves]").tap()
    check("on a phone, What's new is in Save & load", pf.locator("[data-testid=patch-notes]").count() == 1)
    pf.screenshot(path=OUT + "/patch_notes_phone.png")
    fresh.close()

    # --- v0.8: the workshop fills up as you hire
    ws = dict(saved_v2)
    ws.update({"producers": {"striker": 2, "apprentice": 3, "blacksmith": 1}, "totalProduced": 5e4, "ingots": 5e4,
               "lastSavedAt": int(time.time() * 1000)})
    cws = b.new_context(viewport={"width": 1280, "height": 800})
    cws.add_init_script("""if (!sessionStorage.getItem('ws')) { sessionStorage.setItem('ws','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(ws)))
    pws = cws.new_page()
    ws_errors = []
    pws.on("pageerror", lambda e: ws_errors.append(str(e)))
    pws.goto(URL)
    pws.wait_for_timeout(800)
    props = pws.locator("[data-testid=workshop-props]").get_attribute("data-props") or ""
    check("workshop: what the workers brought stands in the forge", props == "sledge,bellows,quench_tub", props)
    pws.locator("[data-testid=buy-improved_furnace]").click()
    pws.wait_for_timeout(250)
    props = pws.locator("[data-testid=workshop-props]").get_attribute("data-props") or ""
    check("workshop: a new kind of worker brings its piece, greeted by a glow",
          "hood" in props and pws.locator(".fb-arrival").count() == 1 and pws.locator(".fb-fire--hot").count() == 1, props)
    pws.locator(".forge__stage").screenshot(path=OUT + "/workshop.png")
    if DEV:
        # v0.8.1: bonuses you can see.
        def run_effects(spec):
            pws.evaluate("""(spec) => { const e = window.__forgemaster; const now = Date.now();
              e.effects = spec.map(([kind, name]) => ({ kind, name, multiplier: 3, startedAt: now, endsAt: now + 30000, icon: 'flame' })); }""", spec)
            pws.wait_for_timeout(400)
        run_effects([["clickFrenzy", "Rune Chalk"]])
        check("bonus: a strike bonus makes the hammer epic", pws.locator(".anvil-art").get_attribute("data-bonus") == "fire")
        run_effects([["productionFrenzy", "Forge Frenzy"]])
        backdrop = pws.locator("[data-testid=forge-backdrop]")
        check("bonus: a production bonus makes the fire roar", backdrop.get_attribute("data-roar") == "true"
              and pws.locator(".anvil-art").get_attribute("data-bonus") is None)
        run_effects([["productionFrenzy", "Crystal Song"]])
        check("bonus: the crystal's song turns the fire blue", backdrop.get_attribute("data-song") == "true")
        run_effects([])
        check("bonus: all back to normal after", backdrop.get_attribute("data-roar") is None and pws.locator(".anvil-art").get_attribute("data-bonus") is None)
    check("workshop: no errors", not ws_errors, "; ".join(ws_errors)[:200])
    cws.close()

    # --- v0.8.5: English or French, from the EN / FR button in the toolbar
    lang_save = dict(saved_v2)
    lang_save["lastSavedAt"] = int(time.time() * 1000)  # no offline report over the toolbar
    cl = b.new_context(viewport={"width": 1600, "height": 920})
    cl.add_init_script("""if (!sessionStorage.getItem('l')) { sessionStorage.setItem('l','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(lang_save)))
    pl = cl.new_page()
    l_errors = []
    pl.on("pageerror", lambda e: l_errors.append(str(e)))
    pl.goto(URL)
    pl.wait_for_timeout(900)
    lang_btn = pl.locator("[data-testid=toggle-language]")
    check("language: English by default", lang_btn.get_attribute("data-lang") == "en"
          and pl.locator("[data-testid=tab-workers]").inner_text().strip() == "Workers"
          and pl.evaluate("document.documentElement.lang") == "en")
    lang_btn.click()
    pl.wait_for_timeout(300)
    check("language: the button switches the whole game to French",
          lang_btn.get_attribute("data-lang") == "fr"
          and pl.locator("[data-testid=tab-workers]").inner_text().strip() == "Ouvriers"
          and "lingots par seconde" in pl.locator(".balance").inner_text()
          and pl.evaluate("document.documentElement.lang") == "fr",
          pl.locator("[data-testid=tab-workers]").inner_text())
    first_card = pl.locator(".producer").first.inner_text()
    check("language: game data is in French too (workers, buttons)", "Acheter" in first_card, first_card[:80])
    pl.locator("[data-testid=tab-tools]").click()
    pl.wait_for_timeout(200)
    tools_text = pl.locator("#tab-tools").inner_text()
    check("language: the Tools tab and its tools in French", "pièces d’or" in tools_text and "Des combos plus longs" in tools_text,
          tools_text[:120])
    pl.screenshot(path=OUT + "/language_fr.png")
    pl.reload()
    pl.wait_for_timeout(900)
    check("language: the choice is kept on this device", pl.locator("[data-testid=toggle-language]").get_attribute("data-lang") == "fr"
          and pl.locator("[data-testid=tab-workers]").inner_text().strip() == "Ouvriers")
    pl.locator("[data-testid=toggle-language]").click()
    pl.wait_for_timeout(300)
    check("language: and back to English", pl.locator("[data-testid=tab-workers]").inner_text().strip() == "Workers")
    check("language: no errors", not l_errors, "; ".join(l_errors)[:200])
    cl.close()

    # --- v0.9.1: the hammer, in Upgrades: head, weight, runes
    hm = dict(saved_v2)
    hm.update({"producers": {"apprentice": 40, "blacksmith": 20, "improved_furnace": 20, "industrial_workshop": 5},
               "purchasedUpgrades": [], "ingots": 1_500_000, "totalProduced": 2_000_000, "goldCoins": 50, "totalGoldCoins": 100,
               "tools": {"hammer": 4}, "materials": {"copper": 60000, "steel": 2000, "gold": 500},
               "hammer": {"weight": 0, "runes": [], "levels": {}, "slots": [None, None, None], "temper": 0},
               "lastSavedAt": int(time.time() * 1000)})
    chm = b.new_context(viewport={"width": 1440, "height": 860})
    chm.add_init_script("""if (!sessionStorage.getItem('hm')) { sessionStorage.setItem('hm','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(hm)))
    ph = chm.new_page()
    h_errors = []
    ph.on("pageerror", lambda e: h_errors.append(str(e)))
    ph.goto(URL)
    ph.wait_for_timeout(900)
    for t in ph.locator(".toast").all():
        try:
            t.click(timeout=300)
        except Exception:
            pass
    ph.locator("[data-testid=upgrades-part-hammer]").click()
    ph.wait_for_timeout(200)
    check("hammer: a tab of Upgrades, with the head, the weight and four runes",
          ph.locator("[data-testid=hammer-panel]").is_visible() and ph.locator("[data-testid^=rune-]").count() == 4
          and ph.locator(".sockets .socket:not(.socket--closed)").count() == 2)
    check("hammer: the weight says what it adds", "per strike" in ph.locator("[data-testid=gain-weight]").inner_text(),
          ph.locator("[data-testid=gain-weight]").inner_text())
    ph.locator("[data-testid=buy-weight]").click()
    ph.wait_for_timeout(150)
    check("hammer: weight bought", ph.locator("[data-testid=weight-level]").inner_text() == "level 1")
    ph.locator("[data-testid=buy-rune-elan]").click()
    ph.wait_for_timeout(150)
    check("hammer: a rune goes into the first socket, and shows on the forge's hammer",
          "In socket 1" in ph.locator("[data-testid=rune-elan]").inner_text()
          and ph.locator("[data-testid=hammer-runes] circle").count() >= 2)
    # v0.9.3: a rune improves, for a lot of materials.
    check("a rune shows its level and what the next one does", ph.locator("[data-testid=rune-level-elan]").inner_text() == "1/5"
          and "Level 2: 60% of the combo" in ph.locator("[data-testid=rune-elan]").inner_text().replace("\u202f", " "),
          ph.locator("[data-testid=rune-elan]").inner_text()[:200])
    ph.locator("[data-testid=upgrade-rune-elan]").click()
    ph.wait_for_timeout(150)
    check("a rune improves for its material", ph.locator("[data-testid=rune-level-elan]").inner_text() == "2/5"
          and "60% of your combo" in ph.locator("[data-testid=rune-elan]").inner_text().replace("\u202f", " ")
          and ph.locator("[data-testid=upgrade-rune-elan]").is_disabled())
    hb = ph.locator(".anvil-button").bounding_box()
    for _ in range(30):
        ph.mouse.click(hb["x"] + hb["width"] * 0.5, hb["y"] + hb["height"] * 0.3)
        ph.wait_for_timeout(20)
    check("Rune of Drive: the combo lifts the workers too", "workers" in ph.locator(".combo__hint").inner_text()
          and ph.locator(".balance__rate--boosted").count() == 1, ph.locator(".combo__hint").inner_text())
    ph.locator("[data-testid=buy-rune-finisher]").click()
    ph.wait_for_timeout(100)
    # Up to 70 strikes: the combo may have cooled while the rune was bought (50 reach White heat).
    finished = False
    for _ in range(70):
        ph.mouse.click(hb["x"] + hb["width"] * 0.5, hb["y"] + hb["height"] * 0.3)
        ph.wait_for_timeout(20)
        finished = finished or ph.locator(".floating-number--finisher").count() > 0
        if finished:
            break
    check("Rune of the Final Blow: White heat cashes in", finished)
    ph.screenshot(path=OUT + "/hammer.png")
    ph.locator("[data-testid=buy-rune-temper]").click()
    ph.wait_for_timeout(100)
    check("a third rune waits for a socket", ph.locator("[data-testid=set-rune-temper]").is_disabled())
    ph.locator("[data-testid=remove-rune-elan]").click()
    ph.locator("[data-testid=set-rune-temper]").click()
    ph.wait_for_timeout(150)
    check("runes swap for free", "In socket 1" in ph.locator("[data-testid=rune-temper]").inner_text()
          and "not set" in ph.locator("[data-testid=rune-elan]").inner_text())
    for _ in range(20):
        ph.mouse.click(hb["x"] + hb["width"] * 0.5, hb["y"] + hb["height"] * 0.3)
        ph.wait_for_timeout(20)
    ph.wait_for_timeout(200)
    check("Rune of Temper: strikes store heat", "Stored: 20 s" in ph.locator("[data-testid=temper-stored]").inner_text().replace("\xa0", " "),
          ph.locator("[data-testid=temper-stored]").inner_text())
    if DEV:
        ph.evaluate("window.__forgemaster.registerAway(120)")
        ph.wait_for_timeout(300)
        check("Rune of Temper: spent at full rate while away", ph.locator("[data-testid=offline-temper]").count() == 1
              and "20 s" in ph.locator("[data-testid=offline-temper]").inner_text().replace("\xa0", " "))
        ph.locator("[data-testid=collect-offline]").click()
    check("hammer: no errors", not h_errors, "; ".join(h_errors)[:200])
    chm.close()

    # --- v0.9: the first hour, step by step (tutorial bubbles, goals, what a purchase adds)
    ct = raw_context(viewport={"width": 1440, "height": 860})
    ct.add_init_script(NOTES_READ)
    pt = ct.new_page()
    t_errors = []
    pt.on("pageerror", lambda e: t_errors.append(str(e)))
    pt.goto(URL)
    pt.wait_for_timeout(900)
    coach = pt.locator("[data-testid=coach]")
    tip = lambda: coach.get_attribute("data-tip") if coach.count() else None
    goal = lambda: pt.locator("[data-testid=goal-line]").get_attribute("data-goal") if pt.locator("[data-testid=goal-line]").count() else None
    check("tutorial: a new forge starts with a note on the anvil", tip() == "strike", str(tip()))
    check("tutorial: the first goal is to strike 20 times", goal() == "strike"
          and pt.locator("[data-testid=goal-count]").inner_text().replace("\u202f", " ") == "0 / 20")
    pt.screenshot(path=OUT + "/tutorial_strike.png")
    tbox = pt.locator(".anvil-button").bounding_box()
    for _ in range(20):
        pt.mouse.click(tbox["x"] + tbox["width"] * 0.5, tbox["y"] + tbox["height"] * 0.3)
        pt.wait_for_timeout(30)
    pt.wait_for_timeout(400)
    check("tutorial: striking reads the note, the goal is ticked", tip() == "hire" and "goal-line--done" in (pt.locator("[data-testid=goal-line]").get_attribute("class") or ""),
          f"{tip()} / {pt.locator('[data-testid=goal-line]').get_attribute('class')}")
    check("tutorial: the note points at the Apprentice", "coach-target" in (pt.locator("[data-testid=buy-apprentice]").get_attribute("class") or ""))
    pt.screenshot(path=OUT + "/tutorial_hire.png")
    gain = pt.locator("[data-testid=gain-apprentice]").inner_text()
    check("a worker card says what hiring adds", gain == "+0.04/s", gain)
    pt.locator("[data-testid=buy-apprentice]").click()
    pt.wait_for_timeout(1900)
    check("tutorial: hiring reads the note, next goal", tip() is None and goal() == "apprentices", f"{tip()} / {goal()}")
    check("buying shows what it added by the production", pt.locator("[data-testid=rate-float]").count() <= 1)
    check("the production per second sits under the balance", pt.locator(".balance [data-testid=per-second]").get_attribute("data-value") == "0.04")
    pt.locator("[data-testid=open-production]").click()
    pt.wait_for_timeout(250)
    sheet = pt.locator("[data-testid=production-sheet]")
    check("tapping the balance opens the production sheet", sheet.count() == 1
          and "1 Apprentice" in pt.locator("[data-testid=sheet-worker-apprentice]").inner_text()
          and pt.locator("[data-testid=sheet-per-strike]").inner_text() == "1", sheet.inner_text()[:160] if sheet.count() else "none")
    pt.screenshot(path=OUT + "/production_sheet.png")
    pt.locator("[data-testid=close-production]").click()
    if DEV:
        # Jump past 200 ingots produced: the upgrades come into view, with a note.
        # (A save never holds more ingots than were produced: it would not be written.)
        pt.evaluate("() => { const e = window.__forgemaster; e.debugState.totalProduced = 460; e.debugState.ingots = 450; e.recalculate() }")
        pt.wait_for_timeout(600)
        check("tutorial: the upgrades appear with their note", pt.locator(".upgrades").count() == 1 and tip() == "upgrades", str(tip()))
        upgrade_gain = pt.locator("[data-testid=gain-upgrade-steel_hammer]").inner_text()
        check("an upgrade says what it adds now", upgrade_gain == "+1 per strike (+100%)", upgrade_gain)
        pt.locator("[data-testid=coach-ok]").click()
        pt.wait_for_timeout(400)
        check("tutorial: Got it reads a note", tip() is None and "upgrades" in pt.evaluate("JSON.parse(localStorage.getItem('forgemaster.save')).guide.tips"))
        # v0.12: no copper from ingots produced any more (it comes from the mine), so the armory comes first.
        pt.evaluate("() => { const e = window.__forgemaster; e.debugState.totalProduced = 12000; e.recalculate() }")
        pt.wait_for_timeout(600)
        check("tutorial: no materials yet at 12,000 ingots (copper is in the mine)", pt.locator(".resources").count() == 0 and tip() is None, str(tip()))
        pt.evaluate("() => { const e = window.__forgemaster; e.debugState.totalProduced = 20000; e.recalculate() }")
        pt.wait_for_timeout(600)
        check("tutorial: the armory tab appears at 20,000 ingots, pointed at", pt.locator("[data-testid=tab-armory]").count() == 1
              and tip() == "armory" and "coach-target" in (pt.locator("[data-testid=tab-armory]").get_attribute("class") or ""), str(tip()))
        pt.screenshot(path=OUT + "/tutorial_armory.png")
        pt.locator("[data-testid=tab-armory]").click()
        pt.wait_for_timeout(500)
        check("tutorial: opening the tab reads its note", tip() is None and pt.locator("#tab-armory").count() == 1, str(tip()))
        pt.evaluate("""() => { const e = window.__forgemaster; e.debugState.totalProduced = 25000
          e.debugState.mine = { open: true, depth: 40, miners: { raw_iron: 2, copper: 1 }, lift: 1, gear: {}, strikes: 3 }
          e.recalculate() }""")
        pt.wait_for_timeout(600)
        check("tutorial: the mine's copper brings the materials, with a note", tip() == "stock" and pt.locator(".resources").count() == 1, str(tip()))
    pt.locator("[data-testid=coach-skip]").count() and pt.locator("[data-testid=coach-skip]").click()
    pt.locator("[data-testid=open-saves]").click()
    pt.locator("[data-testid=replay-tips]").click()
    pt.wait_for_timeout(300)
    check("Save & load can show the tutorial again", pt.evaluate("JSON.parse(localStorage.getItem('forgemaster.save')).guide.tips") == [])
    check("tutorial: no errors", not t_errors, "; ".join(t_errors)[:200])
    ct.close()

    # A fresh phone: only the workers, no bottom bar until a second section opens.
    cpt = raw_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    cpt.add_init_script(NOTES_READ)
    ppt = cpt.new_page()
    ppt.goto(URL)
    ppt.wait_for_timeout(800)
    check("phone: no bottom bar while the workers are the only section", ppt.locator(".phone-nav").count() == 0
          and ppt.locator("[data-testid=producer-apprentice]").is_visible())
    check("phone: the tutorial's note fits the screen", ppt.locator("[data-testid=coach]").count() == 1
          and ppt.locator("[data-testid=coach]").bounding_box()["x"] >= 0
          and ppt.locator("[data-testid=coach]").bounding_box()["x"] + ppt.locator("[data-testid=coach]").bounding_box()["width"] <= 390)
    ppt.screenshot(path=OUT + "/tutorial_phone.png")
    cpt.close()

    # --- v0.10: the king's commissions, the smith's journal, the Legacy preview
    kc = dict(saved_v2)
    kc.update({
        "producers": {"apprentice": 60, "blacksmith": 40, "improved_furnace": 30, "mechanical_hammer": 20,
                      "industrial_workshop": 10, "master_blacksmith": 1},
        "ingots": 1e8, "totalProduced": 2e8, "goldCoins": 5, "totalGoldCoins": 40, "anvil": 3,
        "lastSavedAt": int(time.time() * 1000),
    })
    kc["guide"] = dict(kc["guide"], goal=11, commission=0, tips=["all"],
                       revealed=["upgrades", "stock", "armory", "hammer", "tools", "anvil"])
    ckc = b.new_context(viewport={"width": 1440, "height": 900})
    ckc.add_init_script("""if (!sessionStorage.getItem('kc')) { sessionStorage.setItem('kc','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(kc)))
    pk = ckc.new_page()
    k_errors = []
    pk.on("pageerror", lambda e: k_errors.append(str(e)))
    pk.goto(URL)
    pk.wait_for_timeout(1000)
    goal_line = pk.locator("[data-testid=goal-line]")
    check("commissions: the first one follows the first hour's goals", goal_line.get_attribute("data-goal") == "commission-master"
          and "1/10" in goal_line.inner_text(), goal_line.inner_text()[:120])
    check("commissions: done, it can be collected", pk.locator("[data-testid=collect-commission]").is_enabled())
    pk.screenshot(path=OUT + "/commission_ready.png")
    pk.locator("[data-testid=collect-commission]").click()
    pk.wait_for_timeout(400)
    saved_k = pk.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    check("commissions: collecting pays and shows the next one", saved_k["guide"]["commission"] == 1
          and saved_k["goldCoins"] == 30 and goal_line.get_attribute("data-goal") == "commission-orders",
          f"{saved_k['guide']['commission']} {saved_k['goldCoins']} {goal_line.get_attribute('data-goal')}")
    check("commissions: the next one counts", pk.locator("[data-testid=goal-count]").inner_text().replace(" ", " ").strip().endswith("/ 25"),
          pk.locator("[data-testid=goal-count]").inner_text())

    # Legacy: shown from a tenth of the way, with what the first heir would get.
    pk.locator("[data-testid=tab-legacy]").click()
    pk.wait_for_timeout(300)
    check("legacy preview: what passing on at 1 billion would give", pk.locator("[data-testid=legacy-preview]").is_visible()
          and any(ch.isdigit() for ch in pk.locator("[data-testid=legacy-preview]").inner_text()),
          pk.locator("[data-testid=legacy-preview]").inner_text()[:160] if pk.locator("[data-testid=legacy-preview]").count() else "none")

    # The journal: the guide (open parts only), the stats, the lineage.
    pk.locator("[data-testid=open-journal]").click()
    pk.wait_for_timeout(300)
    topics = [e.get_attribute("data-testid") for e in pk.locator(".journal__topic").all()]
    check("journal: the guide speaks of the open parts", "journal-topic-hammer" in topics and "journal-topic-armory" in topics
          and "journal-topic-relics" not in topics, ",".join(topics))
    pk.locator("[data-testid=journal-topic-away] summary").click()
    away_text = pk.locator("[data-testid=journal-topic-away]").inner_text().replace("\xa0", " ").replace("\u202f", " ")
    check("journal: the absence rule with the player's numbers", "2 h" in away_text and "8 h" in away_text and "15" in away_text, away_text[:200])
    pk.locator("[data-testid=journal-tab-stats]").click()
    pk.wait_for_timeout(200)
    check("journal: stats of the run and the lineage", pk.locator("[data-testid=stat-run-produced]").is_visible()
          and pk.locator("[data-testid=stat-clicks]").is_visible())
    pk.locator("[data-testid=journal-tab-lineage]").click()
    pk.wait_for_timeout(200)
    check("journal: the lineage shows the run in progress", pk.locator("[data-testid=lineage-now]").count() == 1
          and pk.locator("[data-testid=lineage-row]").count() == 0)
    pk.screenshot(path=OUT + "/journal_lineage.png")
    pk.keyboard.press("Escape")
    pk.wait_for_timeout(200)
    check("journal: Escape closes it", pk.locator("[data-testid=journal]").count() == 0)
    check("v0.10: no errors", not k_errors, "; ".join(k_errors)[:200])
    ckc.close()

    # --- v0.10.1: the phone header, the commission and a worker card fit a 390 px screen
    cph10 = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    long_kc = dict(kc)
    long_kc.update({"ingots": 123.45e9, "totalProduced": 2e11, "lastSavedAt": int(time.time() * 1000)})
    long_kc["producers"] = dict(kc["producers"], striker=25)
    cph10.add_init_script("""if (!sessionStorage.getItem('p10')) { sessionStorage.setItem('p10','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(long_kc)))
    p10 = cph10.new_page()
    p10.goto(URL)
    p10.wait_for_timeout(1200)
    val = p10.locator("[data-testid=ingots]").bounding_box()
    acts = p10.locator(".header__actions").bounding_box()
    check("phone: a long balance stays clear of the header's buttons", val["x"] + val["width"] <= acts["x"],
          f"{val['x'] + val['width']:.0f} vs {acts['x']:.0f}")
    check("phone: the long balance is really there", p10.locator("[data-testid=ingots]").inner_text().startswith("123"),
          p10.locator("[data-testid=ingots]").inner_text())
    gl = p10.locator("[data-testid=goal-line]")
    check("phone: a commission is on offer", (gl.get_attribute("data-goal") or "").startswith("commission-"), gl.get_attribute("data-goal") or "")
    one_line = p10.evaluate("""(() => {
      const one = (sel) => { const el = document.querySelector('[data-testid=goal-line] ' + sel);
        return el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) * 1.4 }
      return one('.goal-line__text') && one('.goal-line__meta')
    })()""")
    check("phone: the king's commission fits in two lines (the task, then the reward)", one_line, f"{gl.bounding_box()['height']:.0f}px")
    rate = p10.locator("[data-testid=producer-striker] .producer__rate").bounding_box()
    check("phone: a worker's figures take one line across the card", rate["height"] <= 24, f"{rate['height']:.0f}px")
    cph10.close()

    # --- v0.10.2: "Buy this?" before a purchase outside the Workers tab
    cc = dict(saved_v2)
    cc.update({"ingots": 5000, "totalProduced": 9000, "goldCoins": 30, "totalGoldCoins": 30, "purchasedUpgrades": [],
               "tools": {}, "lastSavedAt": int(time.time() * 1000)})
    cc["guide"] = dict(cc["guide"], goal=11, tips=["all"], revealed=["upgrades", "stock", "armory", "tools", "anvil"])
    ccx = b.new_context(viewport={"width": 1440, "height": 900})
    ccx.add_init_script("""if (!sessionStorage.getItem('cc')) { sessionStorage.setItem('cc','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s);
      localStorage.setItem('forgemaster.settings', JSON.stringify({ confirmBuys: true })); }""" % json.dumps(json.dumps(cc)))
    pc = ccx.new_page()
    c_errors = []
    pc.on("pageerror", lambda e: c_errors.append(str(e)))
    pc.goto(URL)
    pc.wait_for_timeout(1000)
    ingots_before = pc.evaluate("JSON.parse(localStorage.getItem('forgemaster.save')).ingots")
    pc.locator("[data-testid=buy-apprentice]").click()
    pc.wait_for_timeout(250)
    check("confirm: a worker is bought at once", pc.locator("[data-testid=purchase-dialog]").count() == 0
          and pc.locator("[data-testid=producer-apprentice] .producer__owned").inner_text().strip() != "0")
    pc.locator("[data-testid=buy-upgrade-steel_hammer]").click()
    pc.wait_for_timeout(250)
    dlg = pc.locator("[data-testid=purchase-dialog]")
    check("confirm: a forge upgrade asks first, with its name and price", dlg.count() == 1
          and "Steel Hammer" in dlg.inner_text() and "400 ingots" in dlg.inner_text().replace("\u202f", " "), dlg.inner_text()[:120] if dlg.count() else "none")
    pc.locator("[data-testid=purchase-cancel]").click()
    pc.wait_for_timeout(250)
    check("confirm: Cancel spends nothing", dlg.count() == 0 and pc.locator("[data-testid=buy-upgrade-steel_hammer]").count() == 1)
    pc.locator("[data-testid=buy-upgrade-steel_hammer]").click()
    pc.wait_for_timeout(200)
    pc.keyboard.press("Escape")
    pc.wait_for_timeout(200)
    check("confirm: Escape spends nothing", dlg.count() == 0 and pc.locator("[data-testid=buy-upgrade-steel_hammer]").count() == 1)
    pc.locator("[data-testid=buy-upgrade-steel_hammer]").click()
    pc.wait_for_timeout(200)
    pc.locator("[data-testid=purchase-confirm]").click()
    pc.wait_for_timeout(300)
    check("confirm: Buy buys", pc.locator("[data-testid=buy-upgrade-steel_hammer]").count() == 0 and dlg.count() == 0)
    pc.locator("[data-testid=tab-tools]").click()
    pc.wait_for_timeout(200)
    pc.locator("[data-testid=upgrade-tool-bellows]").click()
    pc.wait_for_timeout(200)
    check("confirm: a tool asks too, priced in Gold Coins", dlg.count() == 1 and "Gold Coin" in dlg.inner_text(), dlg.inner_text()[:120] if dlg.count() else "none")
    pc.locator("[data-testid=purchase-stop-asking]").check()
    pc.locator("[data-testid=purchase-confirm]").click()
    pc.wait_for_timeout(300)
    check("confirm: Don't ask again buys", pc.locator("[data-testid=tool-level-bellows]").inner_text().startswith("1/"))
    pc.locator("[data-testid=upgrade-tool-tongs]").click()
    pc.wait_for_timeout(300)
    check("confirm: then the next purchase goes through at once", dlg.count() == 0
          and pc.locator("[data-testid=tool-level-tongs]").inner_text().startswith("1/"))
    pc.locator("[data-testid=open-saves]").click()
    pc.wait_for_timeout(250)
    box = pc.locator("[data-testid=confirm-purchases]")
    check("confirm: Save & load shows the question is off", not box.is_checked())
    box.check()
    pc.wait_for_timeout(100)
    pc.keyboard.press("Escape")
    pc.wait_for_timeout(200)
    pc.reload()
    pc.wait_for_timeout(1000)
    pc.locator("[data-testid=tab-tools]").click()
    pc.wait_for_timeout(200)
    pc.locator("[data-testid=upgrade-tool-bellows]").click()
    pc.wait_for_timeout(250)
    check("confirm: turned back on, it asks again, after a reload too", dlg.count() == 1)
    pc.locator("[data-testid=purchase-cancel]").click()
    check("confirm: no errors", not c_errors, "; ".join(c_errors)[:200])
    ccx.close()

    # --- v0.11: each worker's next goal, mastery, and Embers given rather than earned
    mg = dict(saved_v2)
    mg.update({
        "producers": {"apprentice": 112, "blacksmith": 96, "improved_furnace": 30, "mechanical_hammer": 10},
        "purchasedUpgrades": ["eager_apprentices", "apprentice_aprons", "apprentice_papers", "apprentice_school",
                              "quality_tools", "blacksmith_anvils", "blacksmith_marks",
                              "optimized_combustion", "furnace_firebrick"],
        "ingots": 1e6, "totalProduced": 3e12, "lastSavedAt": int(time.time() * 1000),
    })
    mg["guide"] = dict(mg["guide"], goal=99, commission=None, tips=["all"],
                       revealed=["upgrades", "stock", "armory", "hammer", "tools", "anvil", "legacy"])
    # As a 0.10 save wrote it: no count of gifts, and 3 Embers beyond what production is worth (21).
    mg["legacy"] = {k: v for k, v in dict(mg["legacy"], embers=4, totalEmbers=24, pastProduced=1.2e9, retirements=1,
                                           runStartedAt=int(time.time() * 1000) - 3_600_000).items() if k != "bonusEmbers"}
    cmg = b.new_context(viewport={"width": 1440, "height": 900})
    cmg.add_init_script("""if (!sessionStorage.getItem('mg')) { sessionStorage.setItem('mg','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(mg)))
    pm = cmg.new_page()
    m_errors = []
    pm.on("pageerror", lambda e: m_errors.append(str(e)))
    pm.goto(URL)
    pm.wait_for_timeout(1200)
    for tid in ["offline-collect", "close-offline"]:
        if pm.locator(f"[data-testid={tid}]").count():
            pm.locator(f"[data-testid={tid}]").first.click()
            pm.wait_for_timeout(300)
    norm = lambda t: t.replace("\xa0", " ").replace("\u202f", " ")
    g_smith = norm(pm.locator("[data-testid=goal-blacksmith]").inner_text()) if pm.locator("[data-testid=goal-blacksmith]").count() else ""
    check("goal: the card names the next upgrade, at 100", "At 100:" in g_smith and "their production ×4" in g_smith, g_smith[:160])
    check("goal: and the Ember of mastery waiting there", pm.locator("[data-testid=goal-mastery-blacksmith]").count() == 1
          and "Ember of mastery" in g_smith, g_smith[:160])
    check("goal: a worker-only upgrade points to the next one for the whole forge", "then at 125: all production ×1.25" in g_smith, g_smith[:160])
    cost = norm(pm.locator("[data-testid=goal-cost-blacksmith]").inner_text())
    check("goal: the workers missing, in time of production", cost.startswith("4 more") and "of production" in cost, cost)
    g_app = norm(pm.locator("[data-testid=goal-apprentice]").inner_text()) if pm.locator("[data-testid=goal-apprentice]").count() else ""
    check("goal: past 100, the next tier and no more mastery", "At 125:" in g_app and "all production ×1.4" in g_app
          and pm.locator("[data-testid=goal-mastery-apprentice]").count() == 0, g_app[:160])
    check("goal: a mastered worker says so", pm.locator("[data-testid=mastered-apprentice]").is_visible()
          and pm.locator("[data-testid=mastered-blacksmith]").count() == 0)
    g_furn = norm(pm.locator("[data-testid=goal-improved_furnace]").inner_text()) if pm.locator("[data-testid=goal-improved_furnace]").count() else ""
    check("goal: early tiers too, without mastery", "At 50:" in g_furn and "mastery" not in g_furn, g_furn[:160])
    check("goal: an upgrade on offer replaces the goal", pm.locator("[data-testid=goal-mechanical_hammer]").count() == 0
          and pm.locator("[data-testid=worker-upgrades-mechanical_hammer] .worker-upgrades__offer").count() == 1)
    pm.screenshot(path=OUT + "/worker_goals.png")

    pm.locator("[data-testid=tab-legacy]").click()
    pm.wait_for_timeout(300)
    mast = norm(pm.locator("[data-testid=legacy-mastery]").inner_text())
    check("mastery: the Legacy counts the workers mastered", "Mastery: 1 of 15" in mast and "Apprentice" in mast, mast[:160])
    pend = norm(pm.locator("[data-testid=legacy-retire]").inner_text())
    # 1.2B + 3T over the line: 89 Embers of production, 21 already earned (the 3 extra were a gift), +1 of mastery.
    check("mastery: passing on now counts it, and the gift isn't taken back", "+69 Embers" in pend
          and pm.locator("[data-testid=legacy-pending-mastery]").count() == 1, pend[:200])
    pm.locator("[data-testid=open-retire]").click()
    pm.wait_for_timeout(250)
    check("mastery: the confirmation gives the same total", "69 Embers" in norm(pm.locator("[data-testid=confirm-retire]").inner_text()),
          pm.locator("[data-testid=confirm-retire]").inner_text())
    pm.locator("[data-testid=confirm-retire]").click()
    pm.wait_for_timeout(3200)
    saved_m = pm.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    lg = saved_m["legacy"]
    check("mastery: the heir gets them, and the gifts are counted apart", lg["totalEmbers"] == 93 and lg["bonusEmbers"] == 4
          and lg["retirements"] == 2, f"{lg.get('totalEmbers')} {lg.get('bonusEmbers')} {lg.get('retirements')}")
    check("v0.11: no errors", not m_errors, "; ".join(m_errors)[:200])
    cmg.close()

    # On a phone, the goal fits its card.
    cmp_ = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    cmp_.add_init_script("""if (!sessionStorage.getItem('mp')) { sessionStorage.setItem('mp','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(mg)))
    pmp = cmp_.new_page()
    pmp.goto(URL)
    pmp.wait_for_timeout(1200)
    for tid in ["offline-collect", "close-offline"]:
        if pmp.locator(f"[data-testid={tid}]").count():
            pmp.locator(f"[data-testid={tid}]").first.click()
            pmp.wait_for_timeout(300)
    pmp.locator("[data-testid=goal-blacksmith]").scroll_into_view_if_needed()
    gb = pmp.locator("[data-testid=goal-blacksmith]").bounding_box()
    cb = pmp.locator("[data-testid=producer-blacksmith]").bounding_box()
    check("phone: the worker's goal fits inside its card", gb["x"] >= cb["x"] and gb["x"] + gb["width"] <= cb["x"] + cb["width"] + 0.5
          and pmp.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), f"{gb} in {cb}")
    cmp_.close()

    # --- v0.12: grandfather's mine
    mn = dict(saved_v2)
    mn.update({
        "producers": {"apprentice": 12, "blacksmith": 6, "improved_furnace": 3},
        "purchasedUpgrades": ["steel_hammer"], "ingots": 50_000, "totalProduced": 60_000, "anvil": 1,
        "tools": {"bellows": 1}, "goldCoins": 5, "totalGoldCoins": 20, "totalClicks": 500, "materials": {},
        "lastSavedAt": int(time.time() * 1000),
    })
    mn["armory"] = dict(mn["armory"], delivered=2)
    mn["guide"] = dict(mn["guide"], goal=10, commission=0, tips=["all"], revealed=["upgrades", "armory", "tools", "anvil"])
    mn["mine"] = {"open": False, "depth": 0, "miners": {}, "lift": 1, "gear": {}, "strikes": 0}
    cmn = b.new_context(viewport={"width": 1440, "height": 900})
    cmn.add_init_script("""if (!sessionStorage.getItem('mn')) { sessionStorage.setItem('mn','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(mn)))
    pmn = cmn.new_page()
    mn_errors = []
    pmn.on("pageerror", lambda e: mn_errors.append(str(e)))
    pmn.goto(URL)
    pmn.wait_for_timeout(1200)
    gl = pmn.locator("[data-testid=goal-line]")
    check("mine: after the first reforge, the goal is grandfather's mine", gl.get_attribute("data-goal") == "mine", gl.get_attribute("data-goal") or "")
    sw = pmn.locator("[data-testid=place-mine]")
    check("mine: the switch shows the mine, still closed", sw.is_visible() and "place-switch__option--new" in (sw.get_attribute("class") or ""))
    sw.click()
    pmn.wait_for_timeout(500)
    check("mine: the first visit reopens it", pmn.locator("[data-testid=mine-view]").is_visible()
          and pmn.evaluate("JSON.parse(localStorage.getItem('forgemaster.save')).mine.open"))
    check("mine: next goal, the copper vein, counted in metres", gl.get_attribute("data-goal") == "copperVein"
          and "/ 40" in pmn.locator("[data-testid=goal-count]").inner_text().replace("\xa0", " "), pmn.locator("[data-testid=goal-line]").inner_text()[:80])
    # The metres left round to whole ones: the bar under them moves with every strike.
    dig_bar = "[data-testid=mine-dig] .mine-dig__bar > span"
    dig_before = pmn.locator(dig_bar).get_attribute("style")
    for _ in range(8):
        pmn.locator("[data-testid=mine-stage]").click(position={"x": 400, "y": 300})
        pmn.wait_for_timeout(40)
    pmn.wait_for_timeout(200)
    strikes = pmn.evaluate("JSON.parse(localStorage.getItem('forgemaster.save') || '{}').mine?.strikes ?? 0")
    check("mine: tapping the rock face digs", pmn.locator(dig_bar).get_attribute("style") != dig_before,
          f"{dig_before} -> {pmn.locator(dig_bar).get_attribute('style')}")
    pmn.locator("[data-testid=hire-miner-raw_iron]").click()
    pmn.wait_for_timeout(300)
    check("mine: a miner is hired at the iron seam", pmn.locator("[data-testid=mine-gallery-raw_iron] .producer__owned").inner_text().strip() == "2")
    check("mine: the better iron shows beside the production", pmn.locator("[data-testid=header-iron]").is_visible()
          and "Iron ×1" in pmn.locator("[data-testid=header-iron]").inner_text(), pmn.locator("[data-testid=header-iron]").inner_text() if pmn.locator("[data-testid=header-iron]").count() else "none")
    check("mine: the flow line says what reaches the artisans", "Artisans’ iron" in pmn.locator("[data-testid=mine-flow]").inner_text(),
          pmn.locator("[data-testid=mine-flow]").inner_text())
    pmn.locator("[data-testid=mine-tab-lift]").click()
    pmn.wait_for_timeout(200)
    pmn.locator("[data-testid=buy-lift]").click()
    pmn.wait_for_timeout(300)
    check("mine: the lift goes up a level", pmn.locator("[data-testid=mine-lift] .producer__owned").inner_text().strip() == "2")
    pmn.locator("[data-testid=mine-tab-gear]").click()
    pmn.wait_for_timeout(200)
    check("mine: the gear tab lists pickaxes, props and cable", pmn.locator("[data-testid^=mine-gear-level-]").count() == 3)
    check("mine: the lift carries a load from each gallery that sends ore", pmn.locator("[data-testid^=lift-load-]").count() >= 1)
    pmn.locator("[data-testid=place-forge]").click()
    pmn.wait_for_timeout(400)
    check("mine: back to the forge", pmn.locator(".anvil-button").is_visible() and pmn.locator("[data-testid=mine-view]").count() == 0)
    iron_line = pmn.locator("[data-testid=iron-apprentice]")
    check("mine: the Apprentice's card says what the raw iron does for it", iron_line.count() == 1 and "raw iron" in iron_line.inner_text(),
          iron_line.inner_text() if iron_line.count() else "none")
    check("v0.12: no errors", not mn_errors, "; ".join(mn_errors)[:200])
    cmn.close()

    # On a phone: the mine's bottom bar and a scene that fits.
    mnp = dict(mn)
    mnp["mine"] = {"open": True, "depth": 45, "miners": {"raw_iron": 6, "copper": 2}, "lift": 2, "gear": {}, "strikes": 3}
    mnp["guide"] = dict(mn["guide"], goal=12, revealed=["upgrades", "armory", "tools", "anvil", "mine", "stock"])
    mnp["lastSavedAt"] = int(time.time() * 1000)
    cmp2 = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    cmp2.add_init_script("""if (!sessionStorage.getItem('mp2')) { sessionStorage.setItem('mp2','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(mnp)))
    pm2 = cmp2.new_page()
    pm2.goto(URL)
    pm2.wait_for_timeout(1200)
    for tid in ["offline-collect", "close-offline"]:
        if pm2.locator(f"[data-testid={tid}]").count():
            pm2.locator(f"[data-testid={tid}]").first.click()
            pm2.wait_for_timeout(300)
    pm2.locator("[data-testid=place-mine]").click()
    pm2.wait_for_timeout(400)
    check("phone: the mine's bar shows its tabs", all(pm2.locator(f"[data-testid=nav-{i}]").count() == 1 for i in ("galleries", "lift", "gear", "stock")))
    pm2.locator("[data-testid=nav-lift]").click()
    pm2.wait_for_timeout(200)
    check("phone: the lift tab from the bar", pm2.locator("[data-testid=mine-lift]").is_visible())
    check("phone: the mine fits the screen", pm2.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
          and pm2.locator("[data-testid=gallery-copper]").count() == 1)
    cmp2.close()

    # A save from before the mine, well past copper: the mine is open, copper keeps coming.
    old = dict(saved_v2)
    old.update({"producers": {"apprentice": 40, "blacksmith": 20, "improved_furnace": 20, "industrial_workshop": 6},
                "ingots": 1e6, "totalProduced": 5e6, "anvil": 8, "lastSavedAt": int(time.time() * 1000)})
    old["guide"] = dict(old["guide"], goal=11, commission=0, tips=["all"], revealed=["upgrades", "stock", "armory", "tools", "anvil"])
    old.pop("mine", None)
    cold = b.new_context(viewport={"width": 1440, "height": 900})
    cold.add_init_script("""if (!sessionStorage.getItem('old')) { sessionStorage.setItem('old','1');
      localStorage.clear(); localStorage.setItem('forgemaster.save', %s); }""" % json.dumps(json.dumps(old)))
    pold = cold.new_page()
    pold.goto(URL)
    pold.wait_for_timeout(1200)
    for tid in ["offline-collect", "close-offline"]:
        if pold.locator(f"[data-testid={tid}]").count():
            pold.locator(f"[data-testid={tid}]").first.click()
            pold.wait_for_timeout(300)
    saved_old = pold.evaluate("JSON.parse(localStorage.getItem('forgemaster.save'))")
    check("old save: the mine is open down to the quality iron", saved_old["mine"]["open"] and saved_old["mine"]["depth"] == 120,
          json.dumps(saved_old.get("mine"))[:160])
    check("old save: copper still comes", "/s" in pold.locator("[data-testid=material-copper]").inner_text(), pold.locator("[data-testid=material-copper]").inner_text()[:80])
    check("old save: the goal line has moved past the mine", pold.locator("[data-testid=goal-line]").get_attribute("data-goal") not in ("mine", "copperVein"))
    cold.close()

    check("no console errors or warnings", not errors, "; ".join(errors)[:300])
    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\n{passed}/{len(results)} checks passed")
    b.close()
