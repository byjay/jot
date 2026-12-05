"""스테이징 실화면 검증: 1440×900 / 390×800, 콘솔 에러 0, 가로 오버플로 0."""
import json
import os
import sys
import time
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "https://jot-staging.pages.dev"
PASSWORD = os.environ.get("STAGING_ADMIN_PASSWORD", "")
OUT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(OUT, "screenshots")
os.makedirs(SHOTS, exist_ok=True)

TABS = [
    ("home", "홈"),
    ("ledger", "입출금 장부"),
    ("stats", "자산 분석"),
    ("community", "공지 · 영수증"),
    ("settlement", "모임 정산"),
    ("calendar", "일정 달력"),
    ("menu", "전체 메뉴"),
    ("admin", "관리자 콘솔"),
]

results = []

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--single-process", "--no-zygote", "--disable-gpu", "--disable-dev-shm-usage"])
    target = sys.argv[2] if len(sys.argv) > 2 else "desktop"
    sizes = [(1440, 900, "desktop-1440")] if target == "desktop" else [(390, 800, "mobile-390")]
    for width, height, label in sizes:
        context = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1, locale="ko-KR")
        page = context.new_page()
        console_errors = []
        page_errors = []
        failed = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))
        page.on("requestfailed", lambda req: failed.append(f"{req.url} {req.failure}"))

        page.goto(f"{BASE}/", wait_until="networkidle", timeout=90000)
        page.wait_for_timeout(1200)
        page.screenshot(path=os.path.join(SHOTS, f"{label}-01-login.png"))

        # 관리자 비밀번호 입장
        page.get_by_role("button", name="총무(관리자) 비밀번호로 입장").click()
        page.get_by_placeholder("비밀번호를 입력해 주세요").fill(PASSWORD)
        page.get_by_role("button", name="입장하기").click()
        page.wait_for_selector("text=최근 거래내역", timeout=30000)
        page.wait_for_timeout(1500)
        page.screenshot(path=os.path.join(SHOTS, f"{label}-02-home.png"), full_page=False)

        per_tab = {}
        for index, (tab, title) in enumerate(TABS, start=3):
            page.goto(f"{BASE}/?tab={tab}", wait_until="networkidle", timeout=90000)
            page.wait_for_timeout(1400)
            overflow = page.evaluate(
                "() => ({scroll: document.scrollingElement.scrollWidth, client: document.scrollingElement.clientWidth, bodyScroll: document.body.scrollWidth})"
            )
            has_title = page.evaluate("(t) => document.body.innerText.includes(t)", title)
            page.screenshot(path=os.path.join(SHOTS, f"{label}-{index:02d}-{tab}.png"), full_page=False)
            per_tab[tab] = {
                "title_visible": has_title,
                "scrollWidth": overflow["scroll"],
                "clientWidth": overflow["client"],
                "overflow_x": max(0, overflow["scroll"] - overflow["client"]),
            }

        results.append(
            {
                "viewport": label,
                "console_errors": console_errors,
                "page_errors": page_errors,
                "failed_requests": failed,
                "tabs": per_tab,
            }
        )
        context.close()
    browser.close()

print(json.dumps(results, ensure_ascii=False, indent=2))
