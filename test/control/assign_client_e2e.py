"""End-to-end Playwright test for Control › My Company 'Assign to client' flow."""
import asyncio
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

BASE_URL = "http://localhost:8080"
OUT_DIR = Path("/tmp/browser/assign-client-e2e")
SHOTS = OUT_DIR / "screenshots"
RESULTS_PATH = OUT_DIR / "results.json"

CLIENT_IDS = [f"e2e00001-0000-4000-8000-00000000000{i}" for i in range(1, 9)]
ALPHA_ID = "e2e00002-0000-4000-8000-000000000001"
BETA_ID = "e2e00002-0000-4000-8000-000000000002"
GAMMA_ID = "e2e00002-0000-4000-8000-000000000003"
DELTA_ID = "e2e00002-0000-4000-8000-000000000004"
BUYER_ID = "e2e00003-0000-4000-8000-000000000001"
ADVISOR_ID = "e2e00004-0000-4000-8000-000000000001"
ALL_TEST_IDS = CLIENT_IDS + [ALPHA_ID, BETA_ID, GAMMA_ID, DELTA_ID, BUYER_ID, ADVISOR_ID]

FORBIDDEN_RE = re.compile(r"\b(reassign|move)\b", re.IGNORECASE)


def db_query(sql: str) -> list[dict]:
    proc = subprocess.run(
        ["lovable", "supabase", "query", "--json", sql],
        capture_output=True,
        text=True,
        check=True,
    )
    data = json.loads(proc.stdout)
    if isinstance(data, list):
        return data
    if isinstance(data, dict) and isinstance(data.get("rows"), list):
        return data["rows"]
    return []


async def rpc_assign(page, kind: str, pid: str, target_kind=None, target_id=None, new=False):
    res = await page.evaluate(
        """async ({ kind, pid, targetKind, targetId, isNew }) => {
          let token = null;
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || !k.includes('auth-token')) continue;
            try {
              const parsed = JSON.parse(localStorage.getItem(k) || '{}');
              if (parsed?.access_token) { token = parsed.access_token; break; }
            } catch {}
          }
          const url = 'https://fvgiqbcwabopkwlhswcf.supabase.co/rest/v1/rpc/control_group_assign';
          const apikey = 'sb_publishable_7aQ3AErkWoewpgmhhbHZZA_dE87vX4w';
          const r = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': apikey,
              'Authorization': 'Bearer ' + token,
            },
            body: JSON.stringify({
              _kind: kind,
              _id: pid,
              _target_kind: targetKind,
              _target_id: targetId,
              _new: isNew,
            }),
          });
          return { ok: r.ok, status: r.status, text: await r.text() };
        }""",
        {
            "kind": kind,
            "pid": pid,
            "targetKind": target_kind,
            "targetId": target_id,
            "isNew": new,
        },
    )
    if not res["ok"]:
        raise RuntimeError(f"RPC control_group_assign failed for {kind}:{pid}: {res}")


async def ensure_lang(page, lang: str):
    btn = (
        page.get_by_role("group", name="Language")
        .get_by_role("button", name=("TH" if lang == "th" else "EN"), exact=True)
        .first
    )
    await btn.wait_for(state="visible", timeout=10000)
    await btn.click()
    await page.wait_for_timeout(500)


async def expand_group(page, label: str):
    hdr = page.locator("button.control-group-toggle").filter(has_text=label).first
    await hdr.wait_for(state="visible", timeout=15000)
    expanded = await hdr.get_attribute("aria-expanded")
    if expanded != "true":
        await hdr.scroll_into_view_if_needed()
        await hdr.click()
        await page.wait_for_timeout(300)


async def check_no_forbidden(dialog, seen_forbidden: list[str], label: str):
    txt = await dialog.inner_text()
    m = FORBIDDEN_RE.search(txt)
    if m:
        seen_forbidden.append(f"{label}: found '{m.group(0)}'")


async def switch_persona(page, name: str):
    tab = page.locator('[data-control-persona]').get_by_role("tab", name=re.compile(name, re.I)).first
    await tab.wait_for(state="visible", timeout=15000)
    await tab.click()
    await page.wait_for_timeout(600)


async def run_control():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SHOTS.mkdir(parents=True, exist_ok=True)
    started_at = datetime.now(timezone.utc).isoformat()
    steps: list[dict] = []
    screenshots: dict[str, str] = {}
    forbidden_hits: list[str] = []

    def record(step: int, name: str, ok: bool, detail: str):
        steps.append({"step": step, "name": name, "ok": ok, "detail": detail})
        print(f"[Step {step:02d}] {'PASS' if ok else 'FAIL'} — {name}: {detail}", flush=True)
        if not ok:
            raise AssertionError(f"Step {step} ({name}) failed: {detail}")

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        page.set_default_timeout(20000)
        try:
            await page.goto(f"{BASE_URL}/my-startups", wait_until="domcontentloaded")
            await page.locator('[data-control-persona]').wait_for(state="visible", timeout=30000)

            # Promote TEST · Client 01..08 to client roots via authenticated RPC
            for cid in CLIENT_IDS:
                await rpc_assign(page, "seller", cid, "seller", cid, True)
            # Ensure unassigned test profiles start unassigned
            for pid in [ALPHA_ID, BETA_ID, GAMMA_ID, DELTA_ID]:
                await rpc_assign(page, "seller", pid, None, None, False)
            await rpc_assign(page, "buyer", BUYER_ID, None, None, False)
            await rpc_assign(page, "advisor", ADVISOR_ID, None, None, False)

            await page.reload(wait_until="domcontentloaded")
            await page.locator('[data-control-persona]').wait_for(state="visible", timeout=30000)
            await switch_persona(page, "Seller")

            # Switch to Grid view
            grid_btn = page.get_by_role("tab", name="Grid view").first
            await grid_btn.wait_for(state="visible", timeout=20000)
            await grid_btn.click()
            await page.wait_for_timeout(500)

            # Expand "No client yet" group
            await expand_group(page, "No client yet")

            # STEP 1: Card button
            alpha_btn = page.locator(f'[data-client-action="{ALPHA_ID}"]')
            await alpha_btn.scroll_into_view_if_needed()
            await alpha_btn.wait_for(state="visible", timeout=15000)
            btn_text = (await alpha_btn.inner_text()).strip()
            btn_bg = await alpha_btn.evaluate("el => getComputedStyle(el).backgroundColor")
            has_amber_cls = await alpha_btn.evaluate("el => el.classList.contains('control-assign-button')")
            record(
                1,
                "Card button",
                btn_text == "Assign to client" and has_amber_cls,
                f"text='{btn_text}', amberClass={has_amber_cls}, bg={btn_bg}",
            )

            # STEP 2: Pick pop-up
            await alpha_btn.click()
            dialog = page.locator(".control-assignment-dialog")
            await dialog.wait_for(state="visible", timeout=10000)
            await check_no_forbidden(dialog, forbidden_hits, "step2-pick")
            dlg_title = (await dialog.locator("h2").inner_text()).strip()
            dlg_desc = (await dialog.locator("p").first.inner_text()).strip()
            list_metrics = await dialog.locator(".control-portfolio-list").evaluate(
                """el => {
                  const row = el.querySelector('button');
                  return {
                    clientHeight: el.clientHeight,
                    scrollHeight: el.scrollHeight,
                    rowHeight: row ? row.getBoundingClientRect().height : 0,
                    rowCount: el.querySelectorAll('button').length,
                    overflowY: getComputedStyle(el).overflowY,
                  };
                }"""
            )
            visible_rows = round(list_metrics["clientHeight"] / max(list_metrics["rowHeight"], 1))
            has_scroll = list_metrics["scrollHeight"] > list_metrics["clientHeight"]

            add_btn = dialog.get_by_role("button", name="Add", exact=True)
            add_disabled_before = await add_btn.is_disabled()

            search_input = dialog.get_by_label("Search clients")
            await search_input.fill("Client 01")
            clear_btn = dialog.get_by_label("Clear search")
            clear_visible = await clear_btn.is_visible()
            await clear_btn.click()
            cleared_val = await search_input.input_value()

            shot2 = str(SHOTS / "step2.png")
            await page.screenshot(path=shot2)
            screenshots["step2"] = shot2

            record(
                2,
                "Pick",
                dlg_title == "Add business to portfolio"
                and dlg_desc == "Add a company that does not currently belong to any client portfolio."
                and visible_rows == 7
                and has_scroll
                and clear_visible
                and cleared_val == ""
                and add_disabled_before,
                f"title='{dlg_title}', rows={visible_rows} (scroll={has_scroll}, total={list_metrics['rowCount']}), clearX={clear_visible}, cleared='{cleared_val}', addDisabled={add_disabled_before}",
            )

            # STEP 3: Review + DB unchanged + Back keeps choice
            client01_btn = dialog.locator(".control-portfolio-list button").filter(has_text="TEST · Client 01").first
            await client01_btn.click()
            await add_btn.click()
            await dialog.get_by_role("heading", name="Review company assignment").wait_for(state="visible")
            await check_no_forbidden(dialog, forbidden_hits, "step3-review")
            dl_text = await dialog.locator("dl.control-assignment-review").inner_text()
            db_before = db_query(
                f"SELECT client_profile_kind, client_profile_id FROM public.startups WHERE id = '{ALPHA_ID}'"
            )
            db_unchanged = len(db_before) == 1 and db_before[0].get("client_profile_id") is None

            shot3 = str(SHOTS / "step3.png")
            await page.screenshot(path=shot3)
            screenshots["step3"] = shot3

            await dialog.get_by_role("button", name="Back").click()
            pressed_after_back = await dialog.locator(".control-portfolio-list button").filter(
                has_text="TEST · Client 01"
            ).first.get_attribute("aria-pressed")

            record(
                3,
                "Review",
                "Profile" in dl_text
                and "From" in dl_text
                and "To" in dl_text
                and "Lead" in dl_text
                and "TEST · Alpha Co" in dl_text
                and "TEST · Client 01" in dl_text
                and db_unchanged
                and pressed_after_back == "true",
                f"dbUnchanged={db_unchanged}, choiceKeptAfterBack={pressed_after_back}",
            )

            # STEP 4: Confirm -> Completed + New tag
            await dialog.get_by_role("button", name="Add", exact=True).click()
            await dialog.get_by_role("button", name="Confirm", exact=True).click()
            try:
                await dialog.get_by_role("heading", name="Completed", exact=True).wait_for(
                    state="visible", timeout=30000
                )
            except Exception:
                print("DEBUG step4 dialog count:", await dialog.count(), flush=True)
                if await dialog.count() > 0:
                    print("DEBUG step4 dialog text:", await dialog.inner_text(), flush=True)
                raise
            await check_no_forbidden(dialog, forbidden_hits, "step4-completed")
            comp_title = (await dialog.locator("h2").inner_text()).strip()
            comp_text = await dialog.inner_text()
            first_row = dialog.locator(".control-portfolio-list > div").first
            first_row_text = await first_row.inner_text()
            first_row_is_new = await first_row.evaluate("el => el.classList.contains('control-portfolio-new')")
            has_undo_link = "Undo" in comp_text

            shot4 = str(SHOTS / "step4.png")
            await page.screenshot(path=shot4)
            screenshots["step4"] = shot4

            record(
                4,
                "Confirm",
                comp_title == "Completed"
                and "Assigned to TEST · Client 01." in comp_text
                and "Click Continue to assign more businesses." in comp_text
                and not has_undo_link
                and "TEST · Alpha Co" in first_row_text
                and "New" in first_row_text
                and first_row_is_new,
                f"title='{comp_title}', firstRow='{first_row_text.strip()}', undoLink={has_undo_link}",
            )

            # STEP 5: Assign more (Beta + Gamma)
            await dialog.get_by_role("button", name="Continue", exact=True).click()
            await check_no_forbidden(dialog, forbidden_hits, "step5-more")
            await dialog.locator(".control-portfolio-list label").filter(has_text="TEST · Beta Co").locator("input").check()
            await dialog.locator(".control-portfolio-list label").filter(has_text="TEST · Gamma Co").locator("input").check()
            await dialog.get_by_role("button", name="Assign", exact=True).click()
            await dialog.get_by_role("heading", name="Review company assignment").wait_for(state="visible")
            await check_no_forbidden(dialog, forbidden_hits, "step5-review")
            dts = await dialog.locator("dl.control-assignment-review dt").all_inner_texts()
            has_p1_p2 = "Profile 1" in dts and "Profile 2" in dts

            await dialog.get_by_role("button", name="Confirm", exact=True).click()
            await dialog.get_by_role("heading", name="Completed", exact=True).wait_for(
                state="visible", timeout=15000
            )
            comp5_text = await dialog.inner_text()
            new_rows = await dialog.locator(".control-portfolio-list > div.control-portfolio-new").all_inner_texts()
            only_two_new = (
                len(new_rows) == 2
                and any("TEST · Beta Co" in t for t in new_rows)
                and any("TEST · Gamma Co" in t for t in new_rows)
                and not any("TEST · Alpha Co" in t for t in new_rows)
            )

            shot5 = str(SHOTS / "step5.png")
            await page.screenshot(path=shot5)
            screenshots["step5"] = shot5

            record(
                5,
                "Assign more",
                has_p1_p2
                and "Assigned 2 more to TEST · Client 01." in comp5_text
                and only_two_new,
                f"dts={dts}, newRows={len(new_rows)}",
            )

            # STEP 6: Remove from the list (Gamma)
            await dialog.get_by_label("Remove TEST · Gamma Co from portfolio").click()
            await dialog.get_by_role("heading", name="Review company removal").wait_for(state="visible")
            await check_no_forbidden(dialog, forbidden_hits, "step6-remove-review")
            rem_desc = await dialog.inner_text()
            has_rem_copy = (
                "This company will be removed from the client’s portfolio. Please review the details before saving."
                in rem_desc
            )
            shot6 = str(SHOTS / "step6.png")
            await page.screenshot(path=shot6)
            screenshots["step6"] = shot6

            await dialog.get_by_role("button", name="Remove", exact=True).click()
            await dialog.get_by_role("heading", name="Completed", exact=True).wait_for(
                state="visible", timeout=15000
            )
            comp6_text = await dialog.inner_text()
            gamma_gone = "TEST · Gamma Co" not in (
                await dialog.locator(".control-portfolio-list").inner_text()
            )
            record(
                6,
                "Remove from the list",
                has_rem_copy
                and "Company removed from the portfolio." in comp6_text
                and gamma_gone,
                f"copy={has_rem_copy}, gammaGone={gamma_gone}",
            )

            # STEP 7: Done -> Toast with Undo all
            await dialog.get_by_role("button", name="Done", exact=True).click()
            toast = page.locator("[data-sonner-toast]").filter(has_text="TEST · Client 01").first
            await toast.wait_for(state="visible", timeout=10000)
            await page.wait_for_timeout(400)
            toast_text = await toast.inner_text()
            has_undo_all = await toast.get_by_role("button", name="Undo all").is_visible()
            shot7 = str(SHOTS / "step7.png")
            await page.screenshot(path=shot7)
            screenshots["step7"] = shot7
            record(
                7,
                "Done",
                "✓" in toast_text
                and "businesses assigned to TEST · Client 01." in toast_text
                and has_undo_all,
                f"toast='{toast_text.strip()}', undoAll={has_undo_all}",
            )

            # STEP 8: The page (groups, cards, counts, Client header box)
            await page.locator(f'#client-group-seller-{CLIENT_IDS[0]} [data-client-profile="{GAMMA_ID}"]').wait_for(
                state="detached", timeout=15000
            )
            await page.wait_for_timeout(400)
            await expand_group(page, "TEST · Client 01")
            alpha_card = page.locator(f'[data-client-profile="{ALPHA_ID}"]')
            beta_card = page.locator(f'[data-client-profile="{BETA_ID}"]')
            await alpha_card.scroll_into_view_if_needed()
            alpha_card_text = await alpha_card.inner_text()
            beta_btn_text = (await page.locator(f'[data-client-action="{BETA_ID}"]').inner_text()).strip()
            summary_text = await page.locator("p").filter(has_text="without a client").first.inner_text()

            # Open header Client box and confirm TEST · Client 01 is listed
            client_box = page.locator("header").get_by_role("button", name=re.compile("Client", re.I)).first
            await client_box.click()
            await page.wait_for_timeout(400)
            client_in_header = await page.locator("[role='dialog'], [data-radix-popper-content-wrapper]").filter(
                has_text="TEST · Client 01"
            ).count() > 0
            await page.keyboard.press("Escape")
            await page.wait_for_timeout(300)

            shot8 = str(SHOTS / "step8.png")
            await page.screenshot(path=shot8)
            screenshots["step8"] = shot8

            record(
                8,
                "The page",
                "TEST · Client 01" in alpha_card_text
                and "Remove from portfolio" in alpha_card_text
                and beta_btn_text == "Remove from portfolio"
                and "without a client" in summary_text
                and client_in_header,
                f"summary='{summary_text.strip()}', clientInHeader={client_in_header}",
            )

            # STEP 9: Remove from the card (Beta)
            beta_action = page.locator(f'[data-client-action="{BETA_ID}"]')
            await beta_action.scroll_into_view_if_needed()
            await beta_action.click()
            await dialog.get_by_role("heading", name="Review company removal").wait_for(state="visible")
            await check_no_forbidden(dialog, forbidden_hits, "step9-remove-card")
            await dialog.get_by_role("button", name="Remove", exact=True).click()
            await dialog.get_by_role("heading", name="Completed", exact=True).wait_for(
                state="visible", timeout=15000
            )
            await dialog.get_by_role("button", name="Done", exact=True).click()
            await dialog.wait_for(state="hidden", timeout=10000)
            await page.wait_for_timeout(1200)
            await expand_group(page, "No client yet")
            beta_after = page.locator(f'#client-group-none [data-client-action="{BETA_ID}"]')
            await beta_after.wait_for(state="visible", timeout=20000)
            await beta_after.scroll_into_view_if_needed()
            beta_after_text = (await beta_after.inner_text()).strip()
            shot9 = str(SHOTS / "step9.png")
            await page.screenshot(path=shot9)
            screenshots["step9"] = shot9
            record(
                9,
                "Remove from the card",
                beta_after_text == "Assign to client",
                f"betaButtonAfter='{beta_after_text}'",
            )

            # STEP 10: Undo all (assign Beta -> Done -> Undo all)
            await beta_after.click()
            await dialog.wait_for(state="visible")
            await dialog.locator(".control-portfolio-list button").filter(has_text="TEST · Client 01").first.click()
            await dialog.get_by_role("button", name="Add", exact=True).click()
            await dialog.get_by_role("button", name="Confirm", exact=True).click()
            await dialog.get_by_role("heading", name="Completed", exact=True).wait_for(state="visible", timeout=15000)
            await dialog.get_by_role("button", name="Done", exact=True).click()
            undo_toast = page.locator("[data-sonner-toast]").filter(
                has_text="1 businesses assigned to TEST · Client 01."
            ).first
            await undo_toast.wait_for(state="visible", timeout=10000)
            await undo_toast.get_by_role("button", name="Undo all").click(force=True)
            await page.locator("[data-sonner-toast]").filter(has_text="Undone.").last.wait_for(
                state="visible", timeout=35000
            )
            await page.wait_for_timeout(600)
            db_beta_undone = db_query(
                f"SELECT client_profile_id FROM public.startups WHERE id = '{BETA_ID}'"
            )
            beta_reverted = len(db_beta_undone) == 1 and db_beta_undone[0].get("client_profile_id") is None
            record(
                10,
                "Undo all",
                beta_reverted,
                f"dbBetaClientId={db_beta_undone[0].get('client_profile_id') if db_beta_undone else 'missing'}",
            )

            # STEP 11: No Reassign or Move anywhere
            record(
                11,
                "No Reassign or Move",
                len(forbidden_hits) == 0,
                "none found" if not forbidden_hits else "; ".join(forbidden_hits),
            )

            # STEP 12: Failure (force serverFn POST to return 500 once)
            failed_once = {"hit": False}

            async def fail_assign(route):
                if route.request.method == "POST" and not failed_once["hit"]:
                    failed_once["hit"] = True
                    await route.fulfill(status=500, content_type="application/json", body='{"error":"forced"}')
                else:
                    await route.continue_()

            await page.route("**/_serverFn/**", fail_assign)
            await expand_group(page, "No client yet")
            await page.locator(f'[data-client-action="{BETA_ID}"]').click()
            await dialog.wait_for(state="visible")
            await dialog.locator(".control-portfolio-list button").filter(has_text="TEST · Client 01").first.click()
            await dialog.get_by_role("button", name="Add", exact=True).click()
            await dialog.get_by_role("button", name="Confirm", exact=True).click()
            alert = dialog.locator('[role="alert"]')
            await alert.wait_for(state="visible", timeout=10000)
            alert_text = (await alert.inner_text()).strip()
            still_review = await dialog.get_by_role("heading", name="Review company assignment").is_visible()
            await page.unroute("**/_serverFn/**", fail_assign)
            db_beta_after_fail = db_query(
                f"SELECT client_profile_id FROM public.startups WHERE id = '{BETA_ID}'"
            )
            await dialog.get_by_role("button", name="Back").click()
            await dialog.get_by_role("button", name="Cancel").click()
            record(
                12,
                "Failure",
                failed_once["hit"]
                and still_review
                and alert_text == "Couldn't save. Try again."
                and db_beta_after_fail[0].get("client_profile_id") is None,
                f"alert='{alert_text}', reviewOpen={still_review}, dbUnchanged={db_beta_after_fail[0].get('client_profile_id') is None}",
            )

            # Also exercise '+ New client' on Delta Co so audit_logs has CLIENT_CREATED from UI
            await page.locator(f'[data-client-action="{DELTA_ID}"]').scroll_into_view_if_needed()
            await page.locator(f'[data-client-action="{DELTA_ID}"]').click()
            await dialog.wait_for(state="visible")
            await dialog.get_by_role("button", name=re.compile(r"\+ New client")).click()
            await dialog.get_by_role("button", name="Add", exact=True).click()
            await dialog.get_by_role("button", name="Confirm new client", exact=True).click()
            await dialog.get_by_role("heading", name="Completed", exact=True).wait_for(state="visible", timeout=15000)
            await dialog.get_by_role("button", name="Done", exact=True).click()
            await page.wait_for_timeout(500)

            # STEP 13: Audit log
            id_list = ",".join(f"'{x}'" for x in ALL_TEST_IDS)
            audit_rows = db_query(
                f"""SELECT id, created_at, action, performed_by, entity_type, entity_id, old_value, new_value
                    FROM public.audit_logs
                    WHERE entity_id IN ({id_list})
                      AND created_at >= '{started_at}'
                    ORDER BY created_at ASC"""
            )
            actions = [r.get("action") for r in audit_rows]
            has_created = "CLIENT_CREATED" in actions
            has_assigned = "CLIENT_ASSIGNED" in actions
            has_removed = any(
                r.get("action") == "CLIENT_MOVED"
                and isinstance(r.get("new_value"), dict)
                and r["new_value"].get("id") is None
                for r in audit_rows
            )
            all_have_who = all(bool(r.get("performed_by")) and bool(r.get("entity_id")) for r in audit_rows)
            record(
                13,
                "Audit log",
                has_created and has_assigned and has_removed and all_have_who and len(audit_rows) >= 8,
                f"rows={len(audit_rows)}, created={has_created}, assigned={has_assigned}, removed/undo={has_removed}",
            )

            # STEP 14: Thai (steps 2-4 and 6 on Gamma Co)
            await ensure_lang(page, "th")
            await page.wait_for_timeout(500)
            await expand_group(page, "ยังไม่มีลูกค้า")
            gamma_btn = page.locator(f'[data-client-action="{GAMMA_ID}"]')
            await gamma_btn.scroll_into_view_if_needed()
            await gamma_btn.click()
            await dialog.wait_for(state="visible")
            th_pick = (await dialog.locator("h2").inner_text()).strip()
            await dialog.locator(".control-portfolio-list button").filter(has_text="TEST · Client 01").first.click()
            await dialog.get_by_role("button", name="เพิ่ม", exact=True).click()
            th_review = (await dialog.locator("h2").inner_text()).strip()
            await dialog.get_by_role("button", name="ยืนยัน", exact=True).click()
            await dialog.get_by_role("heading", name="เสร็จแล้ว", exact=True).wait_for(state="visible", timeout=15000)
            th_done = (await dialog.locator("h2").inner_text()).strip()
            await dialog.get_by_label("นำ TEST · Gamma Co ออกจากพอร์ต").click()
            await dialog.get_by_role("heading", name="ยืนยันการนำบริษัทออกจากพอร์ตลูกค้า").wait_for(state="visible")
            th_remove = (await dialog.locator("h2").inner_text()).strip()

            shot14 = str(SHOTS / "step14.png")
            await page.screenshot(path=shot14)
            screenshots["step14"] = shot14

            await dialog.get_by_role("button", name="นำออก", exact=True).click()
            await dialog.get_by_role("heading", name="เสร็จแล้ว", exact=True).wait_for(state="visible", timeout=15000)
            await dialog.get_by_role("button", name="เสร็จสิ้น", exact=True).click()
            await ensure_lang(page, "en")
            await page.wait_for_timeout(400)
            record(
                14,
                "Thai",
                th_pick == "เพิ่มธุรกิจเข้าพอร์ต"
                and th_review == "ยืนยันการเพิ่มบริษัทเข้าพอร์ต"
                and th_done == "เสร็จแล้ว"
                and th_remove == "ยืนยันการนำบริษัทออกจากพอร์ตลูกค้า",
                f"pick='{th_pick}', review='{th_review}', done='{th_done}', remove='{th_remove}'",
            )

            # STEP 15: Buyer and Advisor (steps 1-4 once on each tab)
            await switch_persona(page, "Buyer")
            await page.get_by_role("tab", name="Grid view").first.click()
            await page.wait_for_timeout(500)
            await expand_group(page, "No client yet")
            buyer_btn = page.locator(f'[data-client-action="{BUYER_ID}"]')
            await buyer_btn.scroll_into_view_if_needed()
            await buyer_btn.click()
            await dialog.wait_for(state="visible")
            buyer_pick = (await dialog.locator("h2").inner_text()).strip()
            await dialog.locator(".control-portfolio-list button").filter(has_text="TEST · Client 01").first.click()
            await dialog.get_by_role("button", name="Add", exact=True).click()
            await dialog.get_by_role("heading", name="Review company assignment").wait_for(state="visible")
            await dialog.get_by_role("button", name="Confirm", exact=True).click()
            await dialog.get_by_role("heading", name="Completed", exact=True).wait_for(state="visible", timeout=15000)
            buyer_done = "Assigned to TEST · Client 01." in (await dialog.inner_text())
            await dialog.get_by_role("button", name="Done", exact=True).click()
            await page.wait_for_timeout(400)

            await switch_persona(page, "Advisor")
            await page.get_by_role("tab", name="Grid view").first.click()
            await page.wait_for_timeout(500)
            await expand_group(page, "No client yet")
            adv_btn = page.locator(f'[data-client-action="{ADVISOR_ID}"]')
            await adv_btn.scroll_into_view_if_needed()
            await adv_btn.click()
            await dialog.wait_for(state="visible")
            adv_pick = (await dialog.locator("h2").inner_text()).strip()
            await dialog.locator(".control-portfolio-list button").filter(has_text="TEST · Client 01").first.click()
            await dialog.get_by_role("button", name="Add", exact=True).click()
            await dialog.get_by_role("heading", name="Review company assignment").wait_for(state="visible")
            await dialog.get_by_role("button", name="Confirm", exact=True).click()
            await dialog.get_by_role("heading", name="Completed", exact=True).wait_for(state="visible", timeout=15000)
            adv_done = "Assigned to TEST · Client 01." in (await dialog.inner_text())
            await dialog.get_by_role("button", name="Done", exact=True).click()
            record(
                15,
                "Buyer and Advisor",
                buyer_pick == "Add business to portfolio"
                and buyer_done
                and adv_pick == "Add business to portfolio"
                and adv_done,
                f"buyerDone={buyer_done}, advisorDone={adv_done}",
            )

            # Re-fetch full audit rows after Thai/Buyer/Advisor too
            audit_rows = db_query(
                f"""SELECT id, created_at, action, performed_by, entity_type, entity_id, old_value, new_value
                    FROM public.audit_logs
                    WHERE entity_id IN ({id_list})
                      AND created_at >= '{started_at}'
                    ORDER BY created_at ASC"""
            )

            RESULTS_PATH.write_text(
                json.dumps(
                    {
                        "steps": steps,
                        "screenshots": screenshots,
                        "auditRows": audit_rows,
                    },
                    indent=2,
                )
            )
        finally:
            # Ungroup all test profiles in reverse (members first, roots last) so SQL cleanup never hits triggers
            try:
                for kind, pid in [
                    ("buyer", BUYER_ID),
                    ("advisor", ADVISOR_ID),
                    ("seller", ALPHA_ID),
                    ("seller", BETA_ID),
                    ("seller", GAMMA_ID),
                    ("seller", DELTA_ID),
                ] + [("seller", cid) for cid in CLIENT_IDS]:
                    try:
                        await rpc_assign(page, kind, pid, None, None, False)
                    except Exception as exc:
                        print(f"Cleanup ungroup warning ({kind}:{pid}): {exc}", file=sys.stderr)
            except Exception as exc:
                print(f"Cleanup ungroup warning: {exc}", file=sys.stderr)
            await browser.close()


async def run_normal_user():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        try:
            await page.goto(f"{BASE_URL}/my-startups", wait_until="domcontentloaded")
            await page.wait_for_timeout(3000)
            body = await page.locator("body").inner_text()
            has_assign = "Assign to client" in body or "กำหนดลูกค้า" in body
            has_remove = "Remove from portfolio" in body or "นำออกจากพอร์ต" in body
            ok = not has_assign and not has_remove
            step16 = {
                "step": 16,
                "name": "Normal user",
                "ok": ok,
                "detail": f"url={page.url}, hasAssign={has_assign}, hasRemove={has_remove}",
            }
            print(f"[Step 16] {'PASS' if ok else 'FAIL'} — Normal user: {step16['detail']}", flush=True)
            if RESULTS_PATH.exists():
                data = json.loads(RESULTS_PATH.read_text())
                data["steps"] = [s for s in data.get("steps", []) if s["step"] != 16] + [step16]
                RESULTS_PATH.write_text(json.dumps(data, indent=2))
            if not ok:
                raise AssertionError(f"Step 16 failed: {step16['detail']}")
        finally:
            await browser.close()


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "control"
    if mode == "normal":
        asyncio.run(run_normal_user())
    else:
        asyncio.run(run_control())