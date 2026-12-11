#!/usr/bin/env python3
"""Headless check of the built app: screenshots + console errors."""
import os
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "shots")
PORT = 3100
BASE = f"http://localhost:{PORT}"

os.makedirs(SHOTS, exist_ok=True)
os.environ["LD_LIBRARY_PATH"] = "/workspace/.tools/chromelibs/usr/lib/x86_64-linux-gnu:/workspace/.tools/chromelibs/lib/x86_64-linux-gnu"

env = dict(os.environ)
env["PATH"] = "/workspace/.tools/node-v22.23.4-linux-x64/bin:" + env["PATH"]
env["LD_LIBRARY_PATH"] = "/workspace/.tools/chromelibs/usr/lib/x86_64-linux-gnu:/workspace/.tools/chromelibs/lib/x86_64-linux-gnu"

server = None

def wait_up(timeout=60):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(BASE + "/", timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False

errors = []

def main():
    # the server is started by the caller and checked with curl
    pass

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/workspace/.tools/cft/chrome-headless-shell-linux64/chrome-headless-shell", args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 1440, "height": 980}, device_scale_factor=2)
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type in ("error",) else None)
        page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))

        def shot(name):
            page.screenshot(path=os.path.join(SHOTS, name), full_page=True)
            print("shot:", name)

        page.goto(BASE + "/", wait_until="load")
        page.wait_for_selector("h1", timeout=15000)
        page.wait_for_timeout(700)
        shot("01-dashboard.png")
        print("h1:", page.inner_text("h1"))

        page.goto(BASE + "/inbox", wait_until="load")
        page.wait_for_timeout(300)
        shot("02-inbox.png")

        page.goto(BASE + "/inquiry/inq-dubai", wait_until="load")
        page.wait_for_timeout(400)
        shot("03-inquiry-unread.png")

        page.get_by_role("button", name="Read offline").click()
        page.wait_for_timeout(800)
        shot("04-inquiry-read.png")

        page.get_by_role("button", name="Build the quote").click()
        page.wait_for_timeout(1200)
        shot("05-quote-ledger.png")
        print("ledger price:", page.locator(".stat .value").first.inner_text())

        print("quantity read:", page.locator('label:has-text("Pieces in this order") input').input_value())

        # negotiate down to a price under the floor
        price = page.locator('label:has-text("Your price (₩)") input')
        price.fill("20000000")
        price.press("Enter")
        page.wait_for_timeout(900)
        shot("06-quote-floor-block.png")
        print("checks:", page.locator(".check.block .t").all_inner_texts())

        # back to a sane price
        price.fill("45200000")
        price.press("Enter")
        page.wait_for_timeout(900)
        shot("07-quote-healthy.png")

        page.get_by_role("tab", name="Letter").click()
        page.wait_for_timeout(700)
        shot("08-letter-en.png")

        # Arabic
        page.get_by_role("button", name="العربية").click()
        page.wait_for_timeout(1200)
        shot("09-letter-ar.png")

        # buyer page
        page.get_by_role("link", name="Buyer page ↗").click()
        page.wait_for_timeout(1200)
        shot("10-offer.png")

        page.goto(BASE + "/catalog", wait_until="load")
        page.wait_for_timeout(300)
        shot("11-catalog.png")

        page.goto(BASE + "/p/the-primal-axis", wait_until="load")
        page.wait_for_timeout(400)
        shot("12-public-piece.png")

        page.goto(BASE + "/orders", wait_until="load")
        page.wait_for_timeout(300)
        shot("13-orders.png")

        page.goto(BASE + "/orders/order-paris-1", wait_until="load")
        page.wait_for_timeout(300)
        shot("14-order-detail.png")

        page.goto(BASE + "/settings", wait_until="load")
        page.wait_for_timeout(300)
        shot("15-settings.png")

        # mobile
        mobile = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        mp = mobile.new_page()
        mp.goto(BASE + "/", wait_until="load")
        mp.wait_for_timeout(500)
        mp.screenshot(path=os.path.join(SHOTS, "16-mobile.png"), full_page=True)
        print("shot: 16-mobile.png")

        browser.close()

    if errors:
        print("\nCONSOLE ERRORS:")
        for e in errors:
            print(" ", e)
    else:
        print("\nno console errors")
    return 0

code = main()

sys.exit(code)
