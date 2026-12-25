"""Spec section 7 in a real browser. Run: python3 tests/browser.py (needs Playwright with Chromium)."""
import datetime, functools, http.server, pathlib, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{server.server_port}/"
failures = []


def check(name, ok, detail=""):
    print(("ok   " if ok else "FAIL ") + name + ("" if ok else f"  {detail}"))
    if not ok:
        failures.append(name)


def text(page, sel):
    return page.inner_text(sel).strip()


def table(page, sel="#result"):
    page.wait_for_function(f"document.querySelectorAll('{sel} tbody tr').length >= 3")
    page.wait_for_timeout(50)
    return [r.split("\t")[1:] for r in page.locator(f"{sel} tbody tr").all_inner_texts()]


def layout(page, tag):
    check(f"{tag}: no horizontal scroll", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    small = page.evaluate("""[...document.querySelectorAll('body *')].filter(e => e.checkVisibility() &&
        [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || e.matches('input,select'))
        .filter(e => e.checkVisibility() && parseFloat(getComputedStyle(e).fontSize) < 14).map(e => e.outerHTML.slice(0, 80))""")
    check(f"{tag}: no text under 14px", not small, small)


def save(page, left):
    page.fill("#left", str(left))
    page.click("#close button.main")


def price(page, p, c):
    page.fill("#price", str(p))
    page.fill("#cost", str(c))
    page.locator("#cost").blur()


try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width, height in ((390, 844), (1280, 800)):
            tag = f"{width}x{height}"
            page = browser.new_page(viewport={"width": width, "height": height})
            errors, outside = [], []
            page.on("console", lambda m: m.type == "error" and errors.append(m.text))
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: r.url.startswith((BASE, "data:")) or outside.append(r.url))
            page.goto(BASE, wait_until="networkidle")

            box = page.locator("#num").bounding_box()
            check(f"{tag} 1: 26 visible without scrolling", text(page, "#num") == "26" and box["y"] + box["height"] <= height, box)
            low = page.locator("#cost").bounding_box()
            check(f"{tag} 1: left count and price fit the first screen", low["y"] + low["height"] <= height, low)
            layout(page, tag)

            save(page, 0)
            check(f"{tag} 2: sold out gives 32 Monday", (text(page, "#num"), text(page, "#on")) == ("32", "on Monday 9 November"), text(page, "#answer"))
            check(f"{tag} 2: moved line", text(page, "#moved") == "Sunday sold out at 26.")
            page.click("#undo")
            check(f"{tag} 2: undo gives 26", text(page, "#num") == "26")
            save(page, 9)
            check(f"{tag} 2: 9 left gives 30", text(page, "#num") == "30", text(page, "#num"))
            page.click("#undo")

            price(page, 10, 7)
            check(f"{tag} 3: price 10/7 gives 23", text(page, "#num") == "23", text(page, "#num"))
            for n, want in ((0, "28"), (9, "25")):
                save(page, n)
                check(f"{tag} 3: at 10/7, {n} left gives {want}", text(page, "#num") == want, text(page, "#num"))
                page.click("#undo")
            price(page, 7, 10)
            check(f"{tag} 3: bad price keeps answer", text(page, "#price-error") == "The price must be higher than the ingredient cost." and text(page, "#num") == "23")
            price(page, 20, 10)

            count = page.locator("#chart-text li").all_text_contents()
            page.fill("#made", "26")
            save(page, 40)
            check(f"{tag} 4: left 40 of 26 refused", text(page, "#error") == "More left than you made. Check both numbers."
                  and page.locator("#chart-text li").all_text_contents() == count and text(page, "#num") == "26")

            started = time.monotonic()
            page.click("#replay")
            page.wait_for_function("document.querySelectorAll('#result tbody tr').length === 3")
            ms = 1000 * (time.monotonic() - started)
            check(f"{tag} 5: replay table", table(page) == [["2,390", "1,543", "1,566"], ["1,917", "3,550", "3,104"], ["43,070", "50,930", "46,700"]], table(page))
            check(f"{tag} 5: replay under 2 s ({ms:.0f} ms)", ms < 2000)
            price(page, 10, 7)
            check(f"{tag} 5: replay at 10/7", table(page) == [["1,235", "1,543", "1,566"], ["3,266", "3,550", "3,104"], ["18,443", "21,451", "20,274"]], table(page))
            layout(page, f"{tag} with table")

            page.select_option("#set", "frn")
            check(f"{tag} 5: another set of records lists its own series",
                  page.locator("#item option").count() == 13 and text(page, "#all-n") == "13", page.locator("#item option").count())
            started = time.monotonic()
            page.click("#runall")
            page.wait_for_selector("#all tbody tr", timeout=60000)
            rows = table(page, "#all")
            check(f"{tag} 5: run all 13 series in the browser ({time.monotonic() - started:.1f} s)",
                  rows == [["0.3", "+0.3 % (6 of 13)", "-4.5 % (10 of 13)", "103 %", "99 %"],
                           ["0.5", "-9.6 % (12 of 13)", "-12.8 % (13 of 13)", "228 %", "72 %"],
                           ["0.3", "+1.1 % (5 of 13)", "-4.2 % (11 of 13)", "93 %", "105 %"],
                           ["0.5", "-1.7 % (8 of 13)", "-7.1 % (11 of 13)", "155 %", "84 %"]], rows)
            check(f"{tag} 5: run all says how long it took", "seconds" in text(page, "#progress"), text(page, "#progress"))
            layout(page, f"{tag} with every series")
            page.select_option("#set", "yaz")

            page.click("#own")
            check(f"{tag} 6: empty shop", text(page, "#answer") == "No record yet. Make your usual number, then save the day at closing time.", text(page, "#answer"))
            price(page, 10, 7)
            page.fill("#made", "40")
            save(page, 0)
            check(f"{tag} 6: own shop gives 51", text(page, "#num") == "51", text(page, "#answer"))
            check(f"{tag} 6: first answer says what it rests on", text(page, "#early") == "Based on 1 saved day. It learns your weekdays as you save more.", text(page, "#early"))
            page.reload(wait_until="networkidle")
            check(f"{tag} 6: reload keeps 51", text(page, "#num") == "51" and text(page, "#shop") == "My shop")
            page.click("#example")
            check(f"{tag} 6: example gives 26", text(page, "#num") == "26" and not page.is_visible("#early"))

            page.evaluate("localStorage.setItem('hmt.v1', '{broken')")
            page.reload(wait_until="networkidle")
            check(f"{tag} storage: broken JSON message", page.is_visible("#storage") and text(page, "#num") == "26")
            page.click("#own")
            page.fill("#made", "40")
            save(page, 0)
            page.reload(wait_until="networkidle")
            check(f"{tag} storage: saves again after broken JSON", text(page, "#shop") == "My shop" and not page.is_visible("#storage")
                  and page.evaluate("localStorage.getItem('hmt.v1.unreadable')") == "{broken")
            page.click("#undo")
            check(f"{tag} 6: undo still works after a reload", page.locator("#chart-text li").count() == 0)
            earlier = str(datetime.date.today() - datetime.timedelta(3))
            page.fill("#date", earlier)
            page.fill("#made", "40")
            page.fill("#left", "00")
            check(f"{tag} 6: 00 left shows the sold-out note", page.is_visible("#sold-out"))
            page.click("#close button.main")
            check(f"{tag} 6: a missed day is saved on its own date", f'"date":"{earlier}"' in page.evaluate("localStorage.getItem('hmt.v1')"))
            page.evaluate("""localStorage.setItem('hmt.v1', '{"records":[{"date":"abc","made":10,"left":0}],"price":20,"cost":10,"next":null}')""")
            page.reload(wait_until="networkidle")
            check(f"{tag} storage: bad date is refused", page.is_visible("#storage") and text(page, "#num") == "26")
            layout(page, f"{tag} end")
            check(f"{tag} 7: no console error", not errors, errors)
            check(f"{tag} 7: no request to another host", not outside, outside)
            page.set_viewport_size({"width": 320, "height": 640})
            for made in (24, 700, 3000, 9999):
                page.evaluate("""m => localStorage.setItem('hmt.v1', JSON.stringify({records: [{date: '2026-11-02', made: m, left: 0}], price: 20, cost: 10, next: null}))""", made)
                page.reload(wait_until="networkidle")
                layout(page, f"{tag} at 320 px, {made} sold out")
            page.close()
        browser.close()
finally:
    server.shutdown()
print(f"{len(failures)} failed")
raise SystemExit(1 if failures else 0)
