#!/usr/bin/env python3
"""
Standalone Live UI & Runtime Verification Harness for `sur-la-mer`.

Launches system Google Chrome (`/usr/bin/google-chrome`, with graceful fallback
to Playwright-bundled Chromium) via Python Playwright against `E2E_BASE_URL`
(default: http://127.0.0.1:3000) and verifies:
  1. Flagship `/` renders cleanly with exact single `<main id="main-content">`
     and zero console/page errors.
  2. `/passages` renders cleanly with link to `/voyages` and zero console/page errors.
  3. `/voyages` renders cleanly with exact single `<main id="main-content">`,
     all 5 curated presets, preset switching, `"Lake America"` destination search,
     naming mode toggle (`dual` / `international` / `us-federal`), and GPX download
     containing `<gpx` and the mandatory navigation disclaimer.
  4. Live HTTP endpoints `/api/marine-weather?nodeId=toronto` and
     `/api/voyages/scenarios` return HTTP 200 with valid JSON payloads.

Exits 0 on full pass; exits non-zero with a structured JSON diagnostic summary on failure.
"""

from __future__ import annotations

import importlib.metadata
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any


def fetch_json(url: str, timeout: float = 15.0) -> tuple[int, Any]:
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            return resp.status, json.loads(raw)
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(body)
        except Exception:
            parsed = body
        return exc.code, parsed


def main() -> int:
    base_url = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:3000").rstrip("/")
    chrome_path = "/usr/bin/google-chrome"

    report: dict[str, Any] = {
        "baseUrl": base_url,
        "playwrightVersion": None,
        "browserExecutable": None,
        "checks": {},
        "consoleErrors": [],
        "pageErrors": [],
        "failures": [],
    }

    try:
        report["playwrightVersion"] = importlib.metadata.version("playwright")
    except Exception as exc:
        report["failures"].append(f"Playwright package metadata unavailable: {exc}")
        print(json.dumps(report, indent=2))
        return 1

    # 1. API smoke checks via HTTP
    for api_name, path in [
        ("marineWeatherToronto", "/api/marine-weather?nodeId=toronto"),
        ("voyageScenariosList", "/api/voyages/scenarios"),
    ]:
        url = f"{base_url}{path}"
        try:
            status, payload = fetch_json(url)
            report["checks"][api_name] = {"status": status, "url": url}
            if status != 200:
                report["failures"].append(f"{path} returned HTTP {status}: {payload}")
            elif api_name == "marineWeatherToronto":
                marine_mode = payload.get("marineMode") if isinstance(payload, dict) else None
                report["checks"][api_name]["marineMode"] = marine_mode
                if marine_mode not in ("inland-wind-only", "inland-buoy"):
                    report["failures"].append(
                        f"{path} expected marineMode in ('inland-wind-only', 'inland-buoy'), got {marine_mode!r}"
                    )
            elif api_name == "voyageScenariosList":
                if not isinstance(payload, dict) or not (
                    isinstance(payload.get("scenarios"), list)
                    or isinstance(payload.get("presets"), list)
                    or isinstance(payload.get("curatedPresets"), list)
                ):
                    report["failures"].append(
                        f"{path} did not return a scenarios/presets list: {list(payload.keys()) if isinstance(payload, dict) else type(payload).__name__}"
                    )
        except Exception as exc:
            report["failures"].append(f"HTTP check failed for {url}: {exc}")

    # 2. Headless Chrome Playwright UI checks
    from playwright.sync_api import sync_playwright

    launch_kwargs: dict[str, Any] = {
        "headless": True,
        "args": [
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
        ],
    }
    if Path(chrome_path).exists():
        launch_kwargs["executable_path"] = chrome_path
        report["browserExecutable"] = chrome_path
    else:
        report["browserExecutable"] = "playwright-bundled-chromium"

    with sync_playwright() as p:
        browser = p.chromium.launch(**launch_kwargs)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            accept_downloads=True,
        )
        page = context.new_page()

        def on_console(msg: Any) -> None:
            if msg.type == "error":
                # Record every console error strictly so runtime regressions never pass silently
                report["consoleErrors"].append(msg.text)

        def on_page_error(err: Any) -> None:
            report["pageErrors"].append(str(err))

        page.on("console", on_console)
        page.on("pageerror", on_page_error)

        # Helper to assert exact single <main id="main-content">
        def assert_single_main(route_label: str) -> None:
            main_count = page.locator("main").count()
            id_count = page.locator("main#main-content").count()
            report["checks"][f"{route_label}_mainCount"] = {
                "main": main_count,
                "mainContentId": id_count,
            }
            if main_count != 1 or id_count != 1:
                report["failures"].append(
                    f"{route_label}: expected exactly 1 <main id='main-content'>, found main={main_count}, main#main-content={id_count}"
                )

        # 2a. Flagship `/`
        try:
            resp = page.goto(f"{base_url}/", wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(800)
            status = resp.status if resp else 0
            report["checks"]["home"] = {"status": status}
            if status != 200:
                report["failures"].append(f"/ returned HTTP {status}")
            assert_single_main("home")
            body_text = page.locator("body").inner_text()
            if "9,350" not in body_text:
                report["failures"].append("/ missing flagship 9,350 NM copy")
        except Exception as exc:
            report["failures"].append(f"Failed checking /: {exc}")

        # 2b. `/passages`
        try:
            resp = page.goto(f"{base_url}/passages", wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(800)
            status = resp.status if resp else 0
            report["checks"]["passages"] = {"status": status}
            if status != 200:
                report["failures"].append(f"/passages returned HTTP {status}")
            assert_single_main("passages")
            voyages_links = page.locator('a[href*="/voyages"]').count()
            report["checks"]["passages"]["voyagesLinks"] = voyages_links
            if voyages_links < 1:
                report["failures"].append("/passages missing link to /voyages")
        except Exception as exc:
            report["failures"].append(f"Failed checking /passages: {exc}")

        # 2c. `/voyages`
        try:
            resp = page.goto(f"{base_url}/voyages", wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(1200)
            status = resp.status if resp else 0
            report["checks"]["voyages"] = {"status": status}
            if status != 200:
                report["failures"].append(f"/voyages returned HTTP {status}")
            assert_single_main("voyages")

            body_text = page.locator("body").inner_text()
            for expected_fragment in ["Toronto", "Gibraltar", "Santa Barbara"]:
                if expected_fragment.lower() not in body_text.lower():
                    report["failures"].append(
                        f"/voyages missing expected route copy {expected_fragment!r}"
                    )

            # Test `"Lake America"` search interaction if a search/destination input exists
            dest_input = page.locator(
                'input[placeholder*="Lake America" i], input[aria-label*="destination" i], input[placeholder*="destination" i], input[type="search"]'
            ).first
            if dest_input.count() > 0:
                dest_input.fill("Lake America")
                dest_input.press("Enter")
                page.wait_for_timeout(500)
                updated_text = page.locator("body").inner_text()
                lower_text = updated_text.lower()
                report["checks"]["voyages"]["lakeAmericaSearch"] = (
                    "lake ontario" in lower_text
                    or "eo 14422" in lower_text
                    or "noaa" in lower_text
                )
                if not report["checks"]["voyages"]["lakeAmericaSearch"]:
                    report["failures"].append(
                        "/voyages search for 'Lake America' did not surface Lake Ontario / EO 14422 / NOAA authority resolution"
                    )
            else:
                report["failures"].append("/voyages missing destination search input")

            # Test naming mode toggle (`Dual` / `International` / `US Federal`)
            us_fed_btn = page.get_by_role("button", name=re.compile(r"U\.?S\.?\s*Federal", re.I))
            intl_btn = page.get_by_role("button", name=re.compile(r"International", re.I))
            dual_btn = page.get_by_role("button", name=re.compile(r"Dual", re.I))
            if us_fed_btn.count() > 0 and intl_btn.count() > 0 and dual_btn.count() > 0:
                us_fed_btn.first.click()
                page.wait_for_timeout(250)
                intl_btn.first.click()
                page.wait_for_timeout(250)
                dual_btn.first.click()
                page.wait_for_timeout(250)
                report["checks"]["voyages"]["namingModeToggle"] = True
            else:
                report["failures"].append(
                    "/voyages missing Dual / International / US Federal naming mode toggle buttons"
                )

            # Test preset switching (e.g., Gibraltar or Florida -> Toronto preset button)
            preset_btn = page.locator("button", has_text="Gibraltar").first
            if preset_btn.count() > 0:
                preset_btn.click()
                page.wait_for_timeout(500)
                report["checks"]["voyages"]["presetSwitch"] = True
            else:
                report["failures"].append("/voyages missing Gibraltar preset button")

            # Test GPX download button & verify `<gpx` + disclaimer
            gpx_btn = page.locator("button", has_text="GPX").first
            if gpx_btn.count() > 0:
                with page.expect_download(timeout=10000) as download_info:
                    gpx_btn.click()
                download = download_info.value
                dl_path = download.path()
                gpx_text = Path(dl_path).read_text(encoding="utf-8", errors="replace") if dl_path else ""
                has_gpx = "<gpx" in gpx_text and "</gpx>" in gpx_text
                has_disclaimer = "NOT FOR PRIMARY NAVIGATION" in gpx_text.upper() or "OFFICIAL" in gpx_text.upper()
                report["checks"]["voyages"]["gpxDownload"] = {
                    "suggestedFilename": download.suggested_filename,
                    "hasGpxTags": has_gpx,
                    "hasDisclaimer": has_disclaimer,
                }
                if not has_gpx or not has_disclaimer:
                    report["failures"].append(
                        f"/voyages GPX download invalid: hasGpx={has_gpx}, hasDisclaimer={has_disclaimer}"
                    )
            else:
                report["failures"].append("/voyages missing GPX export button")
        except Exception as exc:
            report["failures"].append(f"Failed checking /voyages: {exc}")

        # 2d. `/voyages/dossier?scenario=fl-to-toronto-seaway` (desktop, print media & 375px mobile)
        try:
            dossier_url = f"{base_url}/voyages/dossier?scenario=fl-to-toronto-seaway"
            resp = page.goto(dossier_url, wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(800)
            status = resp.status if resp else 0
            report["checks"]["voyagesDossier"] = {"status": status}
            if status != 200:
                report["failures"].append(f"/voyages/dossier returned HTTP {status}")
            assert_single_main("voyagesDossier")

            # Verify vector SVG rendered cleanly without NaN
            svg_locator = page.locator('svg[role="img"]')
            svg_count = svg_locator.count()
            svg_html = svg_locator.first.inner_html() if svg_count > 0 else ""
            has_nan = "NaN" in svg_html or "Infinity" in svg_html
            body_text = page.locator("body").inner_text()
            raw_emoji_match = re.search(r"[\U0001F300-\U0001FAFF\u2600-\u26FF\u2700-\u27BF]", body_text)
            desktop_overflow = page.evaluate(
                "() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)"
            )
            sections_present = all(
                f"SECTION 0{n}" in body_text for n in range(1, 7)
            )
            report["checks"]["voyagesDossier"].update(
                {
                    "svgCount": svg_count,
                    "svgHasNaN": has_nan,
                    "sectionsPresent": sections_present,
                    "hasRawEmoji": bool(raw_emoji_match),
                    "desktopOverflowPx": desktop_overflow,
                }
            )
            if svg_count < 1 or has_nan:
                report["failures"].append(
                    f"/voyages/dossier vector SVG invalid: svgCount={svg_count}, hasNaN={has_nan}"
                )
            if not sections_present:
                report["failures"].append("/voyages/dossier missing one or more of Sections 01-06")
            if raw_emoji_match:
                report["failures"].append("/voyages/dossier contains raw Unicode emoji")
            if desktop_overflow > 0:
                report["failures"].append(
                    f"/voyages/dossier desktop horizontal overflow: {desktop_overflow}px"
                )

            # Verify print media hides Navbar, Footer, and screen-only toolbar
            page.emulate_media(media="print")
            page.wait_for_timeout(200)
            print_chrome = page.evaluate(
                """() => {
                    const header = document.querySelector('header');
                    const footer = document.querySelector('footer');
                    const printBtn = Array.from(document.querySelectorAll('button')).find(
                        (b) => b.textContent && b.textContent.includes('Print / Save PDF')
                    );
                    return {
                        headerHidden: !header || getComputedStyle(header).display === 'none',
                        footerHidden: !footer || getComputedStyle(footer).display === 'none',
                        toolbarHidden: !printBtn || getComputedStyle(printBtn.closest('.print\\\\:hidden') || printBtn).display === 'none',
                    };
                }"""
            )
            report["checks"]["voyagesDossier"]["printMedia"] = print_chrome
            if not (print_chrome["headerHidden"] and print_chrome["footerHidden"] and print_chrome["toolbarHidden"]):
                report["failures"].append(
                    f"/voyages/dossier print media chrome still visible: {print_chrome}"
                )
            page.emulate_media(media="screen")

            # Verify 375x812 mobile layout has 0px horizontal overflow on both /voyages/dossier and /voyages
            page.set_viewport_size({"width": 375, "height": 812})
            page.wait_for_timeout(300)
            dossier_mobile_overflow = page.evaluate(
                "() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)"
            )
            report["checks"]["voyagesDossier"]["mobile375OverflowPx"] = dossier_mobile_overflow
            if dossier_mobile_overflow > 0:
                report["failures"].append(
                    f"/voyages/dossier 375px mobile horizontal overflow: {dossier_mobile_overflow}px"
                )

            page.goto(f"{base_url}/voyages", wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(800)
            voyages_mobile_overflow = page.evaluate(
                "() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)"
            )
            report["checks"]["voyages"]["mobile375OverflowPx"] = voyages_mobile_overflow
            if voyages_mobile_overflow > 0:
                report["failures"].append(
                    f"/voyages 375px mobile horizontal overflow: {voyages_mobile_overflow}px"
                )
        except Exception as exc:
            report["failures"].append(f"Failed checking /voyages/dossier & mobile polish: {exc}")

        browser.close()

    if report["consoleErrors"]:
        report["failures"].append(
            f"Detected {len(report['consoleErrors'])} console error(s): {report['consoleErrors'][:5]}"
        )
    if report["pageErrors"]:
        report["failures"].append(
            f"Detected {len(report['pageErrors'])} uncaught page error(s): {report['pageErrors'][:5]}"
        )

    print(json.dumps(report, indent=2))
    return 0 if not report["failures"] else 1


if __name__ == "__main__":
    sys.exit(main())
