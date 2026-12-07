#!/usr/bin/env python3
"""Export KORIN logo assets: PNG marks + horizontal lockup, transparent."""
import asyncio
import os

from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)
LOGO = os.path.join(FILM, "public", "korin", "logo")
OUT = LOGO

MARK_SVG = open(os.path.join(LOGO, "korin-mark.svg"), encoding="utf-8").read()

LOCKUP = f"""
<!doctype html><html><head><meta charset="utf-8"/>
<style>
  @font-face {{ font-family: "Instrument Serif"; src: url("file://{FILM}/public/fonts/instrument-serif-italic.woff2") format("woff2"); font-style: italic; }}
  @font-face {{ font-family: "IBM Plex Mono"; src: url("file://{FILM}/public/fonts/ibm-plex-mono-600-normal-latin.woff2") format("woff2"); font-weight: 600; }}
  * {{ margin:0; padding:0; }}
  body {{ background: transparent; }}
  .lockup {{ display:flex; align-items:center; gap:22px; padding:24px; }}
  .wm {{ font-family:"Instrument Serif", serif; font-style:italic; font-size:54px; line-height:1; color:#e8eaed; letter-spacing:.015em; }}
  .tag {{ font-family:"IBM Plex Mono", monospace; font-weight:600; font-size:10.5px; letter-spacing:.32em; color:#8b93a1; text-transform:uppercase; margin-top:10px; }}
  .mark svg {{ display:block; width:84px; height:84px; }}
</style></head>
<body><div class="lockup"><div class="mark">{MARK_SVG}</div><div><div class="wm">KORIN</div><div class="tag">escrow for agent work</div></div></div></body></html>
"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={"width": 1200, "height": 320}, device_scale_factor=2)

        for px in (512, 256, 128, 64, 32):
            mark_page = await browser.new_page(viewport={"width": px, "height": px}, device_scale_factor=1)
            await mark_page.set_content(
                f"<html><body style='margin:0;background:transparent'>{MARK_SVG}</body></html>"
            )
            el = await mark_page.query_selector("svg")
            await el.evaluate(f"el => {{ el.style.width='{px}px'; el.style.height='{px}px'; }}")
            await el.screenshot(path=os.path.join(OUT, f"korin-mark-{px}.png"), omit_background=True)
            await mark_page.close()

        await page.set_content(LOCKUP)
        await page.wait_for_timeout(500)
        el = await page.query_selector(".lockup")
        await el.screenshot(path=os.path.join(OUT, "korin-logo.png"), omit_background=True)
        await browser.close()
    print("exported to", OUT)
    for f in sorted(os.listdir(OUT)):
        print("  ", f)


if __name__ == "__main__":
    asyncio.run(main())
