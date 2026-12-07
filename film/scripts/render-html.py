#!/usr/bin/env python3
"""Render an HTML file to PNG with Playwright/Chromium (for design review)."""
import asyncio
import os
import sys

from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.dirname(HERE)


async def main(html, png, width=1440, height=900, scale=2):
    url = "file://" + os.path.abspath(html)
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=scale)
        await page.goto(url, wait_until="networkidle")
        await page.wait_for_timeout(600)
        os.makedirs(os.path.dirname(os.path.abspath(png)), exist_ok=True)
        await page.screenshot(path=png, full_page=True)
        await browser.close()
    print("wrote", png)


if __name__ == "__main__":
    html = sys.argv[1]
    png = sys.argv[2]
    w = int(sys.argv[3]) if len(sys.argv) > 3 else 1440
    h = int(sys.argv[4]) if len(sys.argv) > 4 else 900
    asyncio.run(main(html, png, w, h))
