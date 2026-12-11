#!/usr/bin/env python3
"""Click-through of the approve path: quote → approve → order → share snapshot.

Run against a server started with `npm run start` (port 3100), like visual-check.py.
"""
import os

os.environ["LD_LIBRARY_PATH"] = (
    "/workspace/.tools/chromelibs/usr/lib/x86_64-linux-gnu:"
    "/workspace/.tools/chromelibs/lib/x86_64-linux-gnu"
)
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3100"
CHROME = "/workspace/.tools/cft/chrome-headless-shell-linux64/chrome-headless-shell"
errs: list[str] = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1440, "height": 980})
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)

    pg.goto(BASE + "/inquiry/inq-seoul", wait_until="load")
    pg.wait_for_selector("h1")
    pg.get_by_role("button", name="Read offline").click()
    pg.wait_for_timeout(700)
    pg.get_by_role("button", name="Build the quote").click()
    pg.wait_for_timeout(1000)
    print("seoul price:", pg.locator(".stat .value").first.inner_text())

    pg.get_by_role("button", name="Approve & issue").click()
    pg.wait_for_timeout(1200)
    link = pg.get_by_role("link", name="Open the order")
    print("order link present:", link.count())
    link.first.click()
    pg.wait_for_timeout(1000)
    print("order h1:", pg.inner_text("h1"))
    pg.screenshot(path="shots/17-order-from-approval.png", full_page=True)

    pg.locator(".step input").first.check()
    pg.wait_for_timeout(400)

    pg.goto(BASE + "/orders", wait_until="load")
    pg.wait_for_selector("h1")
    print("orders on the bench:", pg.locator(".card h3").all_inner_texts()[:4])
    pg.screenshot(path="shots/18-orders-two.png", full_page=True)

    shares = pg.evaluate(
        "() => Object.keys(JSON.parse(localStorage.getItem('somssi.shares.v1') || '{}'))"
    )
    print("share snapshots stored:", len(shares))
    if shares:
        pg.goto(BASE + f"/offer/{shares[0]}", wait_until="load")
        pg.wait_for_timeout(600)
        print("offer h1:", pg.inner_text("h1"))
        pg.screenshot(path="shots/19-offer-share.png", full_page=True)

    b.close()

print("errors:", errs)
