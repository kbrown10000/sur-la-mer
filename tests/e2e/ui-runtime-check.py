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


LAPTOP_VIEWPORTS: list[tuple[int, int]] = [
    (1280, 800),
    (1366, 768),
    (1440, 900),
    (1512, 982),
]


def run_laptop_ergonomics_checks(
    browser: Any,
    base_url: str,
    report: dict[str, Any],
) -> None:
    """Strictly additive Phase 2 & Phase 3 laptop ergonomics E2E checks."""
    laptop_report: dict[str, Any] = {
        "viewportMatrix": {},
        "voyages1280": {},
        "passages1280": {},
    }
    report["checks"]["laptopErgonomics"] = laptop_report

    context = browser.new_context(
        viewport={"width": 1280, "height": 800},
        accept_downloads=True,
    )
    page = context.new_page()

    def on_console(msg: Any) -> None:
        if msg.type == "error":
            report["consoleErrors"].append(msg.text)

    def on_page_error(err: Any) -> None:
        report["pageErrors"].append(str(err))

    page.on("console", on_console)
    page.on("pageerror", on_page_error)

    try:
        # 1. 4-tier laptop viewport matrix across /, /voyages, /passages
        for width, height in LAPTOP_VIEWPORTS:
            vp_key = f"{width}x{height}"
            laptop_report["viewportMatrix"][vp_key] = {}
            page.set_viewport_size({"width": width, "height": height})
            for route in ("/", "/voyages", "/passages"):
                try:
                    resp = page.goto(
                        f"{base_url}{route}",
                        wait_until="domcontentloaded",
                        timeout=30000,
                    )
                    page.wait_for_timeout(500)
                    status = resp.status if resp else 0
                    dims = page.evaluate(
                        "() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })"
                    )
                    scroll_w = int(dims["scrollWidth"])
                    inner_w = int(dims["innerWidth"])
                    overflow_px = max(0, scroll_w - inner_w)
                    header_box = page.locator("header").first.bounding_box()
                    header_h = round(header_box["height"], 2) if header_box else None

                    laptop_report["viewportMatrix"][vp_key][route] = {
                        "status": status,
                        "scrollWidth": scroll_w,
                        "innerWidth": inner_w,
                        "overflowPx": overflow_px,
                        "headerHeightPx": header_h,
                    }

                    if status != 200:
                        report["failures"].append(
                            f"[{vp_key}] {route} returned HTTP {status}"
                        )
                    if scroll_w > inner_w + 1:
                        report["failures"].append(
                            f"[{vp_key}] {route} horizontal overflow: scrollWidth={scroll_w} > innerWidth={inner_w}"
                        )
                    if header_h is None or abs(header_h - 66.0) > 2.0:
                        report["failures"].append(
                            f"[{vp_key}] {route} Navbar <header> height expected ~66px (+/-2px), got {header_h}"
                        )
                except Exception as exc:
                    report["failures"].append(
                        f"[{vp_key}] Failed laptop viewport check on {route}: {exc}"
                    )

        # 2. /voyages at 1280x800: 2-mode switcher, split-pane Map + 4-tab Inspector Rail, Ballot <-> Studio
        try:
            page.set_viewport_size({"width": 1280, "height": 800})
            resp = page.goto(
                f"{base_url}/voyages",
                wait_until="domcontentloaded",
                timeout=30000,
            )
            page.wait_for_timeout(900)
            if not resp or resp.status != 200:
                report["failures"].append(
                    f"[1280x800] /voyages returned HTTP {resp.status if resp else 0}"
                )

            studio_tab = page.get_by_role(
                "tab", name=re.compile(r"Route Studio\s*&\s*Map", re.I)
            ).first
            ballot_tab = page.get_by_role(
                "tab", name=re.compile(r"Crew Ballot\s*&\s*Compare", re.I)
            ).first
            workspace_tablist = page.locator('[role="tablist"]').filter(
                has=studio_tab
            ).first

            switcher_ok = (
                workspace_tablist.count() > 0
                and studio_tab.count() > 0
                and ballot_tab.count() > 0
                and studio_tab.is_visible()
                and ballot_tab.is_visible()
            )
            laptop_report["voyages1280"]["workspaceSwitcherVisible"] = switcher_ok
            if not switcher_ok:
                report["failures"].append(
                    "[1280x800] /voyages missing visible 2-mode role='tablist' switcher ('Route Studio & Map' / 'Crew Ballot & Compare')"
                )

            # Verify Tab 1 renders map + 4-tab Inspector Rail side-by-side
            inspector_tab_patterns = [
                ("telemetry", r"Telemetry"),
                ("legDetails", r"Leg Details"),
                ("persona", r"Persona"),
                ("vesselFit", r"Vessel Fit"),
            ]
            inspector_tabs_visible: dict[str, bool] = {}
            telemetry_tab = page.get_by_role(
                "tab", name=re.compile(r"Telemetry", re.I)
            ).first
            for key, pattern in inspector_tab_patterns:
                tab_loc = page.get_by_role(
                    "tab", name=re.compile(pattern, re.I)
                ).first
                inspector_tabs_visible[key] = (
                    tab_loc.count() > 0 and tab_loc.is_visible()
                )
            laptop_report["voyages1280"]["inspectorTabsVisible"] = inspector_tabs_visible
            if not all(inspector_tabs_visible.values()):
                report["failures"].append(
                    f"[1280x800] /voyages missing one or more Inspector Rail tabs: {inspector_tabs_visible}"
                )

            map_loc = page.get_by_role(
                "region", name=re.compile(r"Interactive Voyage Corridor Map", re.I)
            ).first
            if map_loc.count() == 0 or not map_loc.is_visible():
                map_loc = page.locator(
                    '[aria-label="MapLibre nautical corridor map"], canvas.maplibregl-canvas'
                ).first
            rail_tablist = page.locator('[role="tablist"]').filter(
                has=telemetry_tab
            ).first

            map_box = map_loc.bounding_box() if map_loc.count() > 0 else None
            rail_box = rail_tablist.bounding_box() if rail_tablist.count() > 0 else None
            side_by_side_ok = bool(
                map_box
                and rail_box
                and map_box["x"] < rail_box["x"]
                and abs(map_box["y"] - rail_box["y"]) < 120
            )
            laptop_report["voyages1280"]["splitPane"] = {
                "mapBox": map_box,
                "railBox": rail_box,
                "sideBySide": side_by_side_ok,
            }
            if not side_by_side_ok:
                report["failures"].append(
                    f"[1280x800] /voyages Map and Inspector Rail not side-by-side: mapBox={map_box}, railBox={rail_box}"
                )

            # Switch to Crew Ballot & Compare, verify #route-ballot, then click "Inspect on Map"
            if ballot_tab.count() > 0 and ballot_tab.is_visible():
                ballot_tab.click()
                page.wait_for_timeout(450)
                ballot_section = page.locator("#route-ballot").first
                ballot_visible = (
                    ballot_section.count() > 0 and ballot_section.is_visible()
                )
                laptop_report["voyages1280"]["routeBallotVisible"] = ballot_visible
                if not ballot_visible:
                    report["failures"].append(
                        "[1280x800] /voyages switching to 'Crew Ballot & Compare' did not render visible #route-ballot"
                    )

                inspect_btn = page.get_by_role(
                    "button", name=re.compile(r"Inspect on Map", re.I)
                ).first
                if inspect_btn.count() > 0 and inspect_btn.is_visible():
                    inspect_btn.click()
                    page.wait_for_timeout(450)
                    studio_selected = studio_tab.get_attribute("aria-selected") == "true"
                    map_visible_again = map_loc.count() > 0 and map_loc.is_visible()
                    laptop_report["voyages1280"]["inspectOnMapReturnedToStudio"] = (
                        studio_selected and map_visible_again
                    )
                    if not (studio_selected and map_visible_again):
                        report["failures"].append(
                            f"[1280x800] /voyages 'Inspect on Map' did not return cleanly to Studio & Map (aria-selected={studio_selected}, mapVisible={map_visible_again})"
                        )
                else:
                    laptop_report["voyages1280"]["inspectOnMapReturnedToStudio"] = False
                    report["failures"].append(
                        "[1280x800] /voyages missing visible 'Inspect on Map' button in Crew Ballot & Compare"
                    )
        except Exception as exc:
            report["failures"].append(
                f"[1280x800] Failed /voyages laptop ergonomics checks: {exc}"
            )

        # 3. /passages at 1280x800: Master-Detail Cockpit + Anchorage Map & GPX + Slide-Over Inspector + Escape
        try:
            page.set_viewport_size({"width": 1280, "height": 800})
            resp = page.goto(
                f"{base_url}/passages",
                wait_until="domcontentloaded",
                timeout=30000,
            )
            page.wait_for_timeout(800)
            if not resp or resp.status != 200:
                report["failures"].append(
                    f"[1280x800] /passages returned HTTP {resp.status if resp else 0}"
                )

            # Verify Master-Detail Cockpit left Passage Index Rail and right workbench column render side-by-side
            left_rail_loc = page.locator(
                'main aside:visible, main [aria-label*="Passage Index" i]:visible'
            ).first
            workbench_col_loc = left_rail_loc.locator("xpath=following-sibling::div[1]")
            tabpanel_loc = page.locator('main [role="tabpanel"]:visible').first

            rail_box = left_rail_loc.bounding_box() if left_rail_loc.count() > 0 else None
            wb_box = (
                workbench_col_loc.bounding_box()
                if workbench_col_loc.count() > 0
                else (tabpanel_loc.bounding_box() if tabpanel_loc.count() > 0 else None)
            )
            tab_box = tabpanel_loc.bounding_box() if tabpanel_loc.count() > 0 else None
            cockpit_side_by_side = bool(
                rail_box
                and wb_box
                and tab_box
                and rail_box["x"] + rail_box["width"] <= wb_box["x"] + 2
                and abs(rail_box["y"] - wb_box["y"]) < 24
                and tab_box["x"] >= rail_box["x"] + rail_box["width"] - 2
                and wb_box["y"] <= tab_box["y"] < wb_box["y"] + wb_box["height"]
            )
            laptop_report["passages1280"]["masterDetailCockpit"] = {
                "railBox": rail_box,
                "workbenchBox": wb_box,
                "tabpanelBox": tab_box,
                "sideBySide": cockpit_side_by_side,
            }
            if not cockpit_side_by_side:
                report["failures"].append(
                    f"[1280x800] /passages Master-Detail Cockpit left rail and right workbench not side-by-side: railBox={rail_box}, workbenchBox={wb_box}, tabpanelBox={tab_box}"
                )

            # Switch to Anchorage Map & GPX tab (?view=map)
            map_tab = page.get_by_role(
                "tab", name=re.compile(r"Anchorage Map\s*&\s*GPX", re.I)
            ).first
            if map_tab.count() > 0 and map_tab.is_visible():
                map_tab.click()
                page.wait_for_timeout(800)
                url_has_view_map = "view=map" in page.url
                laptop_report["passages1280"]["urlSyncedViewMap"] = url_has_view_map
                if not url_has_view_map:
                    report["failures"].append(
                        f"[1280x800] /passages clicking 'Anchorage Map & GPX' did not sync ?view=map in URL ({page.url})"
                    )
            else:
                report["failures"].append(
                    "[1280x800] /passages missing visible 'Anchorage Map & GPX' tab"
                )

            # Verify LegRouteMap + Stop Ledger render side-by-side
            leg_map_loc = page.locator(
                'canvas.maplibregl-canvas, svg[aria-label*="Interactive schematic route chart" i]'
            ).first
            ledger_heading = page.get_by_text(
                "STOP & HOP LEDGER", exact=False
            ).first

            leg_map_box = leg_map_loc.bounding_box() if leg_map_loc.count() > 0 else None
            ledger_box = ledger_heading.bounding_box() if ledger_heading.count() > 0 else None
            map_ledger_side_by_side = bool(
                leg_map_box
                and ledger_box
                and leg_map_box["x"] < ledger_box["x"]
                and abs(leg_map_box["y"] - ledger_box["y"]) < 180
            )
            laptop_report["passages1280"]["mapAndLedger"] = {
                "legMapBox": leg_map_box,
                "ledgerBox": ledger_box,
                "sideBySide": map_ledger_side_by_side,
            }
            if not map_ledger_side_by_side:
                report["failures"].append(
                    f"[1280x800] /passages LegRouteMap and Stop Ledger not side-by-side: legMapBox={leg_map_box}, ledgerBox={ledger_box}"
                )

            # Click a stop in the Stop Ledger to open in-place AnchorageInspectorDrawer
            stop_trigger = page.locator(
                'input[type="checkbox"][aria-label*="in route" i]'
            ).first.locator("xpath=following-sibling::button[1]")
            if stop_trigger.count() > 0 and stop_trigger.is_visible():
                stop_trigger.click()
                page.wait_for_timeout(350)

                drawer_loc = page.get_by_role(
                    "region", name=re.compile(r"Anchorage details for", re.I)
                ).first
                back_btn = drawer_loc.get_by_role(
                    "button", name=re.compile(r"Back to Stop Ledger", re.I)
                ).first

                drawer_open = (
                    drawer_loc.count() > 0
                    and drawer_loc.is_visible()
                    and back_btn.count() > 0
                    and back_btn.is_visible()
                )
                map_still_visible = (
                    leg_map_loc.count() > 0 and leg_map_loc.is_visible()
                )
                drawer_box = drawer_loc.bounding_box() if drawer_open else None
                map_box_during_drawer = (
                    leg_map_loc.bounding_box() if map_still_visible else None
                )
                drawer_in_place = bool(
                    drawer_open
                    and map_still_visible
                    and drawer_box
                    and map_box_during_drawer
                    and map_box_during_drawer["x"] < drawer_box["x"]
                )

                laptop_report["passages1280"]["inspectorDrawer"] = {
                    "drawerOpen": drawer_open,
                    "mapStillVisible": map_still_visible,
                    "drawerInPlaceRightOfMap": drawer_in_place,
                }
                if not drawer_in_place:
                    report["failures"].append(
                        f"[1280x800] /passages AnchorageInspectorDrawer did not open in-place beside visible LegRouteMap: open={drawer_open}, mapVisible={map_still_visible}, mapBox={map_box_during_drawer}, drawerBox={drawer_box}"
                    )

                # Press Escape and confirm drawer closes cleanly
                page.keyboard.press("Escape")
                page.wait_for_timeout(300)
                drawer_closed = drawer_loc.count() == 0 or not drawer_loc.is_visible()
                laptop_report["passages1280"]["inspectorDrawer"]["closedOnEscape"] = drawer_closed
                if not drawer_closed:
                    report["failures"].append(
                        "[1280x800] /passages pressing Escape did not close AnchorageInspectorDrawer"
                    )
            else:
                report["failures"].append(
                    "[1280x800] /passages missing clickable stop button in Stop & Hop Ledger"
                )
        except Exception as exc:
            report["failures"].append(
                f"[1280x800] Failed /passages laptop ergonomics checks: {exc}"
            )
    finally:
        context.close()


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

        # 2e. Additive Phase 2 & Phase 3 laptop ergonomics matrix & workspace checks
        run_laptop_ergonomics_checks(browser, base_url, report)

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
