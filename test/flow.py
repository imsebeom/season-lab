"""아홉 묶음을 처음부터 끝까지 눌러 보고 화면 크기별 배치를 확인한다.

실행: python test/flow.py          전체
      python test/flow.py lessons  활동만
      python test/flow.py layout   배치만
"""

import asyncio
import io
import sys

import serve
from PIL import Image, ImageChops, ImageStat
from playwright.async_api import async_playwright

sys.stdout.reconfigure(encoding="utf-8")
SIZES = [(1440, 810), (1920, 1080), (1024, 768), (768, 1024), (390, 844), (844, 390)]
IDS = ["story", "measure", "day", "path", "energy", "cause", "festival", "solar", "hanok"]
SEASONS = ["spring", "summer", "autumn", "winter"]
BASE = ""


class Page:
    """오류를 모으면서 화면을 누르는 얇은 도우미"""

    def __init__(self, page):
        self.page = page
        self.errors = []
        page.set_default_timeout(8000)
        page.on("console", lambda m: self.errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: self.errors.append(str(e)))

    async def open(self, path):
        await self.page.goto(f"{BASE}/{path}")
        await self.page.wait_for_selector("html[data-ready], .fail", state="attached", timeout=20000)
        if await self.page.locator(".fail").count():
            raise RuntimeError(f"{path} 장면이 열리지 않음: {self.errors[:3]}")

    async def click(self, *selectors):
        for s in selectors:
            await self.page.click(s)
            broken = await self.page.evaluate("document.body.innerText.match(/.{0,20}(\\[object|undefined|NaN|false).{0,20}/)?.[0]")
            if broken:
                self.errors.append(f"{s}를 누른 뒤 깨진 글: {broken}")

    async def slide(self, selector, value):
        await self.page.evaluate(
            "([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('input')); }", [selector, value]
        )

    async def text(self, selector):
        return await self.page.inner_text(selector)

    async def rows(self):
        rows = await self.page.locator(".record tbody tr").all_inner_texts()
        return [[c.strip() for c in r.split("\t")] for r in rows]

    async def wrap(self, words, answers):
        for i, word in enumerate(words):
            await self.page.locator(".blank").nth(i).select_option(word)
        await self.click(".page >> text=확인하기")
        done = "문장을 완성했어요" in await self.text(".page")
        return done and await self.quiz(answers)

    async def quiz(self, answers):
        for i, yes in enumerate(answers):
            await self.page.locator(".quiz").nth(i).locator("button").nth(0 if yes else 1).click()
        return await self.page.locator(".quiz .message.good").count() == len(answers)


async def story(p):
    await p.click(".answers button:nth-child(2)", "text=실험으로 확인하기")
    for i, s in enumerate(SEASONS):
        await p.click(f"[data-place={s}]")
        for k in range(2):
            await p.page.locator(".blank").nth(k).select_option(str(i))
    await p.click("text=관찰한 것 모아 보기")
    rows = await p.rows()
    yield "정오의 태양 고도", [r[3] for r in rows] == ["53.0°", "76.5°", "53.0°", "29.5°"]
    await p.click("text=정리하기")
    yield "정리와 문제", await p.wrap(["여름", "겨울", "길고", "짧아요"], [False, True])


async def view_works(p):
    """끌기, 당기기, 처음 시점 단추가 장면을 바꾸는지 그림으로 비교한다."""
    canvas = p.page.locator(".space canvas")
    box = await canvas.bounding_box()
    x, y = box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.75

    async def shot():
        await p.page.wait_for_timeout(250)
        return await canvas.screenshot()

    first = await shot()
    await p.click("[data-zoom=in]")
    near = await shot()
    await p.page.mouse.move(x, y)
    await p.page.mouse.down()
    await p.page.mouse.move(x + 90, y - 25, steps=4)
    await p.page.mouse.up()
    turned = await shot()
    await p.click("[data-zoom=reset]")
    await p.page.mouse.move(5, 5)
    back = await shot()
    return first != near and near != turned and turned != back and likeness(first, back) < 2


def likeness(a, b):
    """두 그림의 평균 밝기 차이(0~255)"""
    a, b = (Image.open(io.BytesIO(x)).convert("L").resize((160, 90)) for x in (a, b))
    return ImageStat.Stat(ImageChops.difference(a, b)).mean[0]


async def loops(p, slider="#hour"):
    """하루 보내기가 끝까지 간 뒤 처음으로 돌아가 이어지는지 본다."""
    await p.click("#play")
    end = float(await p.page.get_attribute(slider, "max"))
    await p.slide(slider, end)  # 끝까지 옮기면 재생이 멈추므로 다시 누른다
    await p.click("#play")
    await p.page.wait_for_timeout(700)
    value = float(await p.page.input_value(slider))
    going = await p.text("#play") == "멈추기"
    await p.click("#play")
    return going and value < end - 5


async def measure(p):
    await p.click(".answers button:nth-child(2)", "text=실험으로 확인하기")

    async def now():
        return await p.page.get_attribute(".choice [data-step][aria-pressed=true]", "data-step")

    async def bad(words):
        return words in await p.text(".guide.bad")

    await p.click("#fix-turn")
    yield "자가 어긋나면 다음 단계로 가지 않는다", await bad("벗어났어요") and await now() == "1" and await p.page.is_disabled("[data-step='2']")
    for k, (turn, move, read) in enumerate([(205, 10.4, 44), (130, 15.7, 44), (250, 7.5, 53)]):
        await p.slide("#turn", turn)
        await p.click("#fix-turn")
        if k == 0:
            await p.slide("#move", 8)
            await p.click("#fix-move")
            yield "각도기가 어긋나면 다음 단계로 가지 않는다", await bad("빨간 점") and await now() == "2"
        await p.slide("#move", move)
        await p.click("#fix-move", "#link")
        if k == 0:
            await p.click("[data-step='2']")
            yield "앞 단계로 돌아가 다시 맞출 수 있다", await now() == "2" and await p.page.is_disabled("[data-step='3']")
            await p.click("#fix-move", "#link")
            await p.page.fill("#read", "60")
            await p.click("#fix-read")
            yield "잘못 읽은 각도를 막는다", await bad("눈금과 달라요") and await now() == "4"
        await p.page.fill("#read", str(read))
        await p.click("#fix-read")
        if k == 0:
            yield "네 단계를 마치면 태양 고도가 나온다", await p.page.is_visible(".cheer") and await p.text("#r-alt") == "44°"
        await p.click(".button-row .primary")
    yield "막대가 달라도 고도가 같다", [r[3] for r in await p.rows()] == ["44°", "44°", "53°"]
    await p.click("#practice")
    yield "다른 태양으로 첫 단계부터 연습한다", await now() == "1" and await p.text("#r-alt") == "재기 전"
    await p.click("text=정리하기")
    yield "정리와 문제", await p.wrap(["지표면", "그림자 끝", "달라지고", "그대로예요"], [True, False])


async def hanok(p):
    await p.click("[data-place=spring]")
    seen = []
    for t in [8, 10, 12, 16]:
        await p.slide("#hour", t)
        labels = [await p.text(f"{box} .label-angle") for box in (".space", ".ground")]
        seen.append((labels, await p.text("#r-alt"), await p.page.locator(".ground canvas").screenshot()))
    same = all(a == b == f"태양 고도 {alt}" for (a, b), alt, _ in seen)
    yield "봄에도 시각에 따라 태양 고도가 그림에 나타난다", same and len({s[2] for s in seen}) == 4
    await p.click("[data-place=summer]")
    await p.slide("#hour", 12)
    await p.click(".answers button:nth-child(1)", "text=실험으로 확인하기")
    await p.click("[data-weather=rain]", "text=지금 값 기록하기")
    yield "비가 오면 햇빛을 재지 않는다", "맑은 날" in await p.text(".message") and "막아" in await p.text(".eaves-note")
    await p.slide("#eave", 0)
    yield "처마가 없으면 비가 들이친다", "들이쳐요" in await p.text(".eaves-note")
    await p.click("[data-weather=sun]")
    for _ in range(6):
        await p.click("text=지금 값 기록하기")
    yield "처마 길이별 한낮의 햇빛", [r[1:] for r in await p.rows()] == [["0.6m", "4.3m"], ["0.0m", "3.0m"], ["0.0m", "1.8m"]]
    await p.click("text=집의 방향 알아보기")
    for f in ["0", "-90", "90", "180"]:
        await p.click(f'[data-facing="{f}"]', "#way")
    rows = await p.rows()
    yield "남향집은 여름에 들지 않고 겨울에 오래 든다", rows[0][1] == "들지 않음" and rows[0][2].startswith("9시간") and rows[3][2] == "들지 않음"
    await p.click("[data-camera=room]", "[data-camera=yard]", "text=정리하기")
    yield "정리와 문제", await p.wrap(["높아", "막아요", "아래로", "남쪽"], [False, True])
    yield "하루가 되풀이된다", await loops(p)


async def day(p):
    drawn = "[...document.querySelectorAll('.side-chart polyline')].map(e => e.getAttribute('points').split(' ').length)"
    await p.slide("#hour", 9)
    early = await p.page.evaluate(drawn)
    await p.slide("#hour", 15)
    late = await p.page.evaluate(drawn)
    yield "기록하기 전에도 시각을 옮기면 세 그래프가 그려진다", len(early) == len(late) == 3 and all(a > b for a, b in zip(late, early)) and await p.page.locator(".cursor-dot").count() == 3
    await p.slide("#hour", 9)
    await p.click(".answers button:nth-child(2)", "text=실험으로 확인하기")
    for _ in range(8):
        await p.click("text=지금 값 기록하기")
    await p.click("text=그래프로 비교하기")
    yield "가장 높은 때와 짧은 때", [r[1] for r in await p.rows()][:2] == ["12시", "12시"]
    yield "기온은 더 늦게 가장 높다", (await p.rows())[2][1] in ("14시", "15시")
    yield "그래프 점 24개", await p.page.locator(".side-chart circle:not(.cursor-dot)").count() == 24
    await p.click("text=정리하기")
    yield "정리와 문제", await p.wrap(["짧아지고", "높아져요", "늦어요"], [True, False])
    yield "하루가 되풀이된다", await loops(p)


async def path(p):
    await p.click(".answers button:nth-child(1)", "text=실험으로 확인하기")
    for s in SEASONS:
        await p.click(f"[data-place={s}]", "text=지금 계절 기록하기")
    rows = await p.rows()
    yield "남중 고도", [r[1] for r in rows] == ["53.0°", "76.5°", "53.0°", "29.5°"]
    yield "여름에는 방에 해가 들지 않는다", rows[1][3] == "0.0m" and float(rows[3][3][:-1]) > 2
    await p.click("text=기록 비교하기", "text=정리하기")
    yield "정리와 문제", await p.wrap(["여름", "겨울", "길어요", "비슷해요"], [False, True])
    yield "하루가 되풀이된다", await loops(p)


async def energy(p):
    sizes = await p.page.evaluate("[...document.querySelectorAll('.cells .cell')].map(e => [e.offsetWidth, e.offsetHeight])")
    yield "비교하는 두 칸의 크기가 같다", len(sizes) == 2 and sizes[0] == sizes[1] and sizes[0][0] > 60
    await p.click(".answers button:nth-child(3)", "text=실험으로 확인하기")
    for s in ["spring", "summer", "winter"]:
        await p.click(f"[data-place={s}]", "text=지금 값 기록하기")
    yield "한 칸이 받는 빛", [r[3] for r in await p.rows()] == ["80%", "97%", "49%"]
    await p.click("text=기록 비교하기", "text=정리하기")
    yield "정리와 문제", await p.wrap(["좁아져", "많아져요", "여름"], [False, True])
    color = "getComputedStyle(document.querySelector('.cells figure:last-child .cell')).backgroundColor.match(/\\d+/g).reduce((a, b) => a + +b, 0)"
    for w in ["torch", "sun"]:
        await p.click(f"[data-world={w}]", "[data-place=summer]")
        summer = await p.page.evaluate(color)
        await p.click("[data-place=winter]")
        yield f"{w}: 겨울에 한 칸이 더 어둡다", await p.page.evaluate(color) < summer * 0.75


async def cause(p):
    await p.click("text=여름과 겨울이 같다", "text=실험으로 확인하기")
    await p.slide("#hour", 9)
    await p.click("text=지금 자리 기록하기")
    yield "정오가 아니면 기록을 막는다", "정오로 맞춰요" in await p.text(".message")
    await p.click("#noon")
    for tilt in ("23.5", "0"):
        await p.click(f'[data-tilt="{tilt}"]')
        for s in SEASONS:
            await p.click(f"[data-place={s}]", "text=지금 자리 기록하기")
    rows = [[c.split("°")[0] for c in r[1:]] for r in await p.rows()]
    yield "기울인 값과 곧게 세운 값", rows == [["53.0", "76.5", "53.0", "29.5"], ["53.0"] * 4]
    await p.click("text=기록 비교하기")
    yield "그래프 점 8개", await p.page.locator(".page .graph circle").count() == 8
    await p.click("text=까닭 정리하기")
    yield "정리와 문제", await p.wrap(["기울어진", "공전", "많고", "길어서"], [False, True, False])
    for mode, moves in [("orbit", (True, False)), ("spin", (False, True)), ("both", (True, True)), ("stop", (False, False))]:
        read = "[...document.querySelectorAll('#orbit, #hour')].sort((a, b) => (a.id < b.id ? 1 : -1)).map((e) => +e.value)"
        await p.click(f"[data-motion={mode}]")
        if mode == "both":
            yield "함께는 현실의 0.5만 배에서 시작한다", "현실의 0.5만 배" in await p.text(".long-name")
            await p.slide("#speed", 60)
        before = await p.page.evaluate(read)
        await p.page.wait_for_timeout(1100)  # 함께 돌 때의 하루(0.79초)와 겹치면 제자리로 돌아와 보인다
        after = await p.page.evaluate(read)
        yield f"움직이기 {mode}", tuple(a != b for a, b in zip(before, after)) == moves
        if mode == "both":
            seen = set()
            for _ in range(8):
                seen.add((await p.text("#r-alt"), await p.text("#r-shadow")))
                await p.page.wait_for_timeout(500)
            await p.click('[data-tilt="23.5"]')
            gap = await p.page.evaluate("""async () => {
                const { altitude } = await import("/js/core/astro.js");
                const read = (s) => document.querySelector(s);
                let worst = 0, day = 0;
                for (let i = 0; i < 90; i++) {
                    await new Promise(requestAnimationFrame);
                    const alt = parseFloat(read("#r-alt").textContent);
                    if (Number.isNaN(alt)) continue;
                    day++;
                    worst = Math.max(worst, Math.abs(alt - altitude(+read("#orbit").value, +read("#hour").value)));
                }
                return [worst, day];
            }""")
            yield "함께 돌 때 땅의 태양 고도가 지구의 시각과 맞는다", gap[0] < 3 and gap[1] > 10
            yield "함께 돌 때 태양 고도와 그림자가 하루 동안 변한다", len(seen) >= 4 and "현실의 11만 배" in await p.text(".long-name") and "365번" in await p.text(".field-note")
    await p.open("lessons/cause.html")
    await p.click("text=2 실험")
    yield "새로고침해도 기록이 남는다", await p.page.locator(".record td small").count() == 8


async def festival(p):
    await p.click("[data-season=winter]", "text=축제 계획하기")
    await p.page.fill("#title", "눈 축제")
    for t in ["연날리기", "팽이치기", "태양의 남중 고도가 가장 높아", "태양의 남중 고도가 가장 낮아"]:
        await p.click(f"label:has-text('{t}')")
    yield "맞지 않는 과학 내용을 알려 준다", "맞지 않는 내용" in await p.text(".page")
    await p.click("label:has-text('태양의 남중 고도가 가장 높아')", "label:has-text('낮의 길이가 짧고')", "text=포스터 만들기")
    yield "포스터가 그려진다", await p.page.evaluate("(() => { const c = document.querySelector('.poster'); const d = c.getContext('2d').getImageData(600, 400, 1, 1).data; return c.width === 1200 && d[3] === 255; })()")
    async with p.page.expect_download() as d:
        await p.click("text=그림으로 저장하기")
    yield "그림으로 저장된다", (await d.value).suggested_filename == "눈 축제 포스터.png"


async def solar(p):
    await p.click(".answers button:nth-child(3)", "text=실험으로 확인하기")
    for m in ["flat", "fixed", "track"]:
        await p.click(f"[data-mode={m}]", "text=지금 방법 기록하기")
    values = [float(r[1].replace("시간분", "")) for r in await p.rows()]
    yield "따라가기가 가장 많이 만든다", values[0] < values[1] < values[2]
    await p.click("text=기록 비교하기")
    for s, tilt in [("summer", 10), ("winter", 60)]:
        await p.click(f"[data-place={s}]")
        await p.slide("#tilt", tilt)
        await p.click("text=지금 각도 적기")
    yield "계절마다 알맞은 각도", [r[1] for r in await p.rows()] == ["10°", "60°"]
    await p.click("text=단원 정리하기")
    yield "단원 정리 6문제", await p.quiz([True, False, True, False, False, True])
    yield "하루가 되풀이된다", await loops(p)


async def home(p):
    yield "차시 아홉 묶음이 연결된다", await p.page.locator(".lessons a").count() == 9
    page = p.page
    scale = "Math.round(document.querySelector('canvas').width / document.querySelector('canvas').clientWidth * 10) / 10"
    seen = []
    for level in ("0", "1", "2"):
        await page.click(f"[data-quality='{level}']")
        await page.wait_for_function(f"document.documentElement.dataset.ready && document.querySelector('[data-quality=\"{level}\"]')?.ariaPressed === 'true'")
        await p.open("lessons/story.html")
        seen.append(await page.evaluate(scale))
        await p.open("index.html")
    yield f"고른 화질이 차시에도 쓰인다 {seen}", seen == [0.8, 1, 1.5]
    await page.click("[data-quality='auto']")
    await page.wait_for_function("document.querySelector('[data-quality=auto]')?.textContent.startsWith('자동(')")
    yield "자동으로 되돌린다", await page.evaluate("localStorage.length") == 0
    yield "그림이 모두 뜬다", await p.page.evaluate("Promise.all([...document.images].map(i => (i.loading = 'eager', i.decode().then(() => true, () => false)))).then(a => a.every(Boolean))")


FLOWS = {"story": story, "measure": measure, "day": day, "path": path, "energy": energy, "cause": cause, "festival": festival, "solar": solar, "hanok": hanok, "index": home}
results = []


def report(ok, *text):
    results.append(bool(ok))
    print("통과" if ok else "실패", *text)


async def run_flow(context, name):
    p = Page(await context.new_page())
    try:
        await p.open("index.html" if name == "index" else f"lessons/{name}.html")
        if name != "index":
            report(await p.page.get_attribute(".bar a", "href") == "../index.html" and await p.page.locator(".bar a").count() == 1, name, "홈으로 단추")
            report(await view_works(p), name, "시점 돌리기, 당기기, 되돌리기")
        async for title, ok in FLOWS[name](p):
            report(ok, name, title)
    except Exception as error:
        report(False, name, str(error)[:300])
    report(not p.errors, name, "오류 없음", p.errors[:3] or "")
    await p.page.close()


async def run_layout(context, name):
    """장면과 조작판이 겹치거나 화면 밖으로 넘치지 않는지 본다."""
    p = Page(await context.new_page())
    bad = []
    await p.open("index.html" if name == "index" else f"lessons/{name}.html")
    for w, hgt in SIZES:
        await p.page.set_viewport_size({"width": w, "height": hgt})
        await p.page.wait_for_timeout(150)
        r = await p.page.evaluate("""() => {
          const box = (s) => document.querySelector(s).getBoundingClientRect();
          const wide = document.documentElement.scrollWidth - innerWidth;
          if (!document.querySelector('.lab')) return { wide, overlap: false, scene: 999, cut: [] };
          const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
          const compact = getComputedStyle(document.querySelector('.views')).display !== 'none';
          const cut = [...document.querySelectorAll('.controls button, .camera button, .bar a, .readings dd')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map((e) => e.textContent);
          return { wide, cut, scene: Math.round(box('.space').height),
            overlap: (compact ? ['.scroll'] : ['.controls', '.notebook']).some((s) => hit(box('.space'), box(s)) || hit(box('.ground'), box(s))) };
        }""")
        if r["wide"] > 0 or r["overlap"] or r["scene"] < 200 or r["cut"]:
            bad.append((w, hgt, r))
    report(not bad and not p.errors, name, "화면 크기 6종", bad or "", p.errors[:3] or "")
    await p.page.close()


async def main():
    global BASE
    BASE = serve.background()
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    names = list(FLOWS)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chromium", args=["--enable-gpu", "--ignore-gpu-blocklist"])
        jobs = asyncio.Semaphore(4)  # 그래픽 장치에 무리를 주지 않게 네 화면씩 연다

        async def limited(work, name):
            async with jobs:
                context = await browser.new_context(viewport={"width": 1440, "height": 810}, reduced_motion="reduce")
                await work(context, name)
                await context.close()

        work = [limited(run_flow, n) for n in names if what in ("all", "lessons")] + [limited(run_layout, n) for n in names if what in ("all", "layout")]
        for done in await asyncio.gather(*work, return_exceptions=True):
            if isinstance(done, Exception):
                report(False, str(done)[:300])
        await browser.close()
    print(f"\n{sum(results)}/{len(results)} 통과")
    sys.exit(0 if all(results) else 1)


asyncio.run(main())
