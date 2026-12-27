"""첫 화면에 쓰는 차시별 축소 그림을 다시 만든다. 장면을 고친 뒤 실행한다.

실행: python tools/shots.py
"""

import asyncio
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "test"))
import serve  # noqa: E402

# 차시마다 특징이 잘 드러나는 상태: 누를 단추, 옮길 슬라이더
SCENES = {
    "story": (["[data-place=spring]"], {}),
    "measure": ([("#turn", 205), "#fix-turn", ("#move", 10.4), "#fix-move", "#link"], {}),
    "day": ([], {"#hour": 10.5}),
    "path": (["[data-place=summer]"], {"#hour": 13}),
    "energy": (["[data-place=winter]"], {}),
    "cause": (["[data-place=summer]", "[data-camera=earth]"], {}),
    "festival": (["[data-place=autumn]"], {}),
    "hanok": (["[data-place=summer]"], {"#hour": 14.5}),
    "solar": (["[data-place=winter]", "[data-mode=track]"], {"#hour": 11}),
}
SLIDE = "([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('input')); }"


async def shoot(browser, base, name):
    clicks, slides = SCENES[name]
    page = await browser.new_page(viewport={"width": 1440, "height": 810}, reduced_motion="reduce")
    await page.goto(f"{base}/lessons/{name}.html")
    await page.wait_for_selector("html[data-ready]", state="attached", timeout=12000)
    for c in clicks:
        await (page.click(c) if isinstance(c, str) else page.evaluate(SLIDE, c))
    for s, v in slides.items():
        await page.evaluate(SLIDE, [s, v])
    await page.add_style_tag(content=".note-scale, .camera, .thermo, .labels, .plan { display: none !important; }")
    await page.wait_for_timeout(1200)
    image = Image.open(io.BytesIO(await page.locator(".space").screenshot())).convert("RGB")
    w, h = image.size
    if w * 9 > h * 16:
        cut = h * 16 // 9
        image = image.crop(((w - cut) // 2, 0, (w + cut) // 2, h))
    else:
        cut = w * 9 // 16
        image = image.crop((0, (h - cut) // 2, w, (h + cut) // 2))
    image.resize((640, 360), Image.LANCZOS).save(ROOT / f"assets/thumbs/{name}.webp", quality=84)
    await page.close()


async def main():
    base = serve.background()
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chromium", args=["--enable-gpu", "--ignore-gpu-blocklist"])
        names = list(SCENES)
        for i in range(0, len(names), 4):
            await asyncio.gather(*(shoot(browser, base, n) for n in names[i : i + 4]))
        await browser.close()


asyncio.run(main())
