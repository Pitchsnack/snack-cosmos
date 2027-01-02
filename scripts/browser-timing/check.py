"""Manual authenticated timing check. Never signs in or creates an account.
Run: python3 scripts/browser-timing/check.py
Optional: --storage-state /private/existing-state.json or --cdp-url http://localhost:9222
Output stays outside the project; no credentials or request bodies are recorded.
"""
import argparse
import asyncio
import json
import re
import statistics
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright, expect

LABELS = {
    'Client': 'ลูกค้า', 'Team member': 'สมาชิกทีม', 'Everyone': 'ทุกคน',
    'All clients': 'ลูกค้าทั้งหมด', 'Seller': 'ผู้ขาย', 'Buyer': 'ผู้ซื้อ',
    'Advisor': 'ที่ปรึกษา', 'Marketplace': 'มาร์เก็ตเพลส', 'Admin': 'ผู้ดูแลระบบ',
}
# Links are read from the current role's rendered sidebar, including translated names.
DESTINATIONS = {
    'seller': ['/marketplace/businesses-wanted', '/businesses-wanted', '/marketplace/browse',
               '/marketplace/advisors', '/marketplace/favourites', '/my-startups',
               '/marketplace/my-company', '/my-reports', '/marketplace/my-company/team',
               '/marketplace/pipeline/overview', '/marketplace/my-contact', '/marketplace/messages'],
    'buyer': ['/marketplace/businesses-wanted', '/businesses-wanted', '/marketplace/browse',
              '/marketplace/advisors', '/marketplace/favourites', '/marketplace/my-company',
              '/marketplace/my-company/team', '/marketplace/advertisement',
              '/marketplace/pipeline/overview', '/marketplace/my-contact', '/marketplace/messages'],
    'advisor': ['/marketplace/businesses-wanted', '/businesses-wanted', '/marketplace/browse',
                '/marketplace/favourites', '/marketplace/my-company', '/marketplace/my-company/team',
                '/advisor/pipeline', '/advisor/contacts', '/advisor/messages'],
}

# Installs measurement-only observers; no application state or storage writes.
OBSERVER = r"""() => {
 if(window.__timingStop) window.__timingStop();
 const visible=e=>!!(e.getClientRects().length && getComputedStyle(e).visibility!=='hidden');
 const content=()=>{const main=document.querySelector('main'); if(!main)return '';
 const copy=main.cloneNode(true); copy.querySelectorAll('header,[data-keep-sidebar]').forEach(e=>e.remove());
 return copy.textContent.trim();};
 const loading=()=>Array.from(document.querySelectorAll('main [data-profile-placeholder],main [aria-busy="true"],main .animate-pulse,main [role="status"]'))
 .some(e=>visible(e) && (e.matches('[data-profile-placeholder],[aria-busy="true"],.animate-pulse') || /Loading|กำลังโหลด/.test(e.textContent)))
 || Array.from(document.querySelectorAll('main p')).some(e=>visible(e)&&/^\s*(Loading[^\n]*|กำลังโหลด[^\n]*)\s*$/.test(e.textContent));
 const s=window.__timing={start:null,A:null,B:null,C:null,before:content(),url:location.href,
 gate:false,changed:false,stable:0,signature:'',ready:false};
 let frame;
 const check=()=>{if(s.start!==null){const now=performance.now()-s.start;
 const busy=loading(); if(busy && s.B===null)s.B=now;
 if(Array.from(document.querySelectorAll('main [aria-busy="true"]')).some(e=>visible(e)&&/Loading client data|กำลังโหลดข้อมูลลูกค้า/.test(e.textContent)))s.gate=true;
 const text=content(); s.changed ||= text!==s.before;
 const pick=s.pick;
 let responds=location.href!==s.url;
 if(s.role) responds=Array.from(document.querySelectorAll('[role="tab"],button')).some(e=>visible(e)&&e.textContent.trim()===s.role&&e.getAttribute('aria-selected')==='true');
 if(pick){const b=Array.from(document.querySelectorAll('button')).find(e=>e.getAttribute('aria-label')===pick.label);
 responds=!!b&&!!b.querySelector('b')&&b.querySelector('b').textContent.trim()===pick.name&&b.getAttribute('aria-expanded')!=='true';}
 if(responds&&s.A===null)s.A=now;
 const proved=pick?s.gate:s.changed||location.href!==s.url||!!s.role;
 if(s.A!==null&&!busy&&text&&proved){s.stable=text===s.signature?s.stable+1:0;s.signature=text;
 if(s.stable>=2&&s.C===null){s.C=now;s.ready=true;}}
 else s.stable=0;
 } frame=requestAnimationFrame(check);};
 const click=()=>{if(s.start===null)s.start=performance.now();};
 document.addEventListener('click',click,true);frame=requestAnimationFrame(check);
 window.__timingStop=()=>{cancelAnimationFrame(frame);document.removeEventListener('click',click,true);};
}"""

class Check:
    def __init__(self, page, output, remaining_only=False):
        self.page, self.output = page, output
        self.remaining_only = remaining_only
        self.rows, self.requests, self.errors = [], [], []
        self.pending = {}
        page.on('request', lambda r: self.pending.__setitem__(r, {'name':urlsplit(r.url).path,'started':time.time()*1000,'method':r.method,'resource':r.resource_type}))
        self.initial = None
        self.restored = False
        page.on('requestfinished', self.finished)
        page.on('pageerror', lambda e: self.errors.append(str(e)))
        page.on('requestfailed', lambda r: self.errors.append('request failed: '+urlsplit(r.url).path)
                if 'ERR_ABORTED' not in (r.failure or '') else None)
        page.on('response', lambda r: self.errors.append(f'HTTP {r.status}: '+urlsplit(r.url).path)
                if r.status >= 400 else None)

    def finished(self, request):
        self.pending.pop(request,None)
        t = request.timing
        start = t.get('startTime', 0)
        end = t.get('responseEnd', -1)
        if end >= 0:
            path = urlsplit(request.url).path
            self.requests.append({'name': path, 'start_ms': start, 'duration_ms': end,
                                  'ttfb_ms': t.get('responseStart', -1),
                                  'resource': request.resource_type,'method':request.method})

    def main_content(self):
        # Some report pages contain a nested <main>; measure the outer app page.
        return self.page.get_by_role('main').filter(has=self.page.get_by_role('navigation', name='Breadcrumb', exact=True))

    def button(self, en):
        return self.page.get_by_role('button', name=re.compile('^('+re.escape(en)+'|'+re.escape(LABELS.get(en,en))+')$')).filter(visible=True)

    def role(self, name):
        # Persona buttons use aria-selected. Area controls have role=tab.
        return self.page.get_by_role('tablist', name='Persona', exact=True).get_by_role('tab', name="I'm "+name, exact=True).filter(visible=True)

    async def snapshot(self):
        p = self.page
        workspace = await p.get_by_role('combobox', name=re.compile('^Active workspace:')).get_attribute('aria-label')
        client = await self.button('Client').locator('b').inner_text()
        member = await self.button('Team member').locator('b').inner_text()
        role = None
        for candidate in ('Seller', 'Buyer', 'Advisor'):
            if await self.role(candidate).get_attribute('aria-selected') == 'true':
                role = candidate
        if role is None:
            raise AssertionError('Cannot confirm the active role; no selections changed.')
        return {'workspace': workspace, 'client': client, 'member': member, 'role': role,
                'url': p.url, 'viewport': p.viewport_size}

    async def pick_options(self, kind):
        await self.button(kind).click()
        if kind == 'Client':
            opts = self.page.get_by_role('option').filter(visible=True)
            await expect(opts.filter(has_text=re.compile('All clients|ลูกค้าทั้งหมด'))).to_be_visible()
            values = await opts.evaluate_all('(es)=>es.map(e=>({name:(e.querySelector("b")||e).textContent.trim(),text:e.textContent.trim()}))')
            values = [v for v in values if not re.search(r'^\+|All clients|ลูกค้าทั้งหมด|No client yet|ยังไม่มีลูกค้า', v['name'])]
        else:
            everyone = self.button('Everyone')
            await expect(everyone).to_be_visible()
            popup = everyone.locator('..')
            values = await popup.get_by_role('button').evaluate_all('(es)=>es.map(e=>({name:(e.querySelector("span")?.childNodes[0]?.textContent||e.textContent).trim(),text:e.textContent.trim()}))')
            values = [v for v in values if not re.search('Everyone|ทุกคน',v['name'])]
        await self.button(kind).click()
        return values

    async def select(self, kind, name, measured=True, round_no=0, fast=False):
        await self.button(kind).click()
        if kind == 'Client':
            target = self.page.get_by_role('option').filter(has_text=name).filter(visible=True)
        else:
            target = self.page.get_by_role('button', name=re.compile('^'+re.escape(name))).filter(visible=True)
        await expect(target).to_have_count(1)
        label = await self.button(kind).get_attribute('aria-label')
        if measured:
            return await self.measure(target, kind, name, round_no, pick={'label':label,'name':name}, fast=fast)
        await target.click()
        await expect(self.button(kind).locator('b')).to_have_text(name)
        # Confirm the saved choice through a fresh page in a subsequent verification run;
        # a page-loading stall must not prevent restoring the original role.

    async def measure(self, locator, category, name, round_no, pick=None, role=None, fast=False, race_start=None):
        p = self.page
        before = p.url
        selected=p.get_by_role('tablist',name='Persona',exact=True).get_by_role('tab',selected=True)
        persona=await selected.get_attribute('aria-label') if await selected.count()==1 else 'Admin'
        start_wall = time.time()*1000
        await p.evaluate(OBSERVER)
        await p.evaluate('(x)=>Object.assign(window.__timing,x)', {'pick':pick,'role':role})
        await locator.click()
        try:
            # Observer-only timestamps have no corresponding DOM locator.
            await p.wait_for_function('window.__timing.ready === true', timeout=30000)
            await expect(self.main_content()).to_be_visible()
            state = await p.evaluate('({A:window.__timing.A,B:window.__timing.B,C:window.__timing.C,gate:window.__timing.gate,start:window.__timing.start})')
            if pick:
                await expect(self.button(category).locator('b')).to_have_text(pick['name'])
            row = {'category':category,'persona':persona,'page':urlsplit(before).path,'pick_or_to':name,'round':round_no,
                   **{k: None if state[k] is None else round(state[k]/1000,3) for k in ('A','B','C')},
                   'fast':fast,'scope_evidence':'old content removed by loading gate' if state['gate'] else 'content changed after selection/navigation'}
            if race_start is not None:
                delta=state['start']-race_start
                row['actual_click_gap_ms']=round(delta,2)
                row['within_300ms']=delta<=300
                row['C_from_first_click']=round((delta+state['C'])/1000,3)
            if row['C'] > 2:
                reqs = [r for r in self.requests if r['start_ms']>=start_wall and r['start_ms']<=time.time()*1000]
                row['slow_requests'] = sorted(reqs,key=lambda r:r['duration_ms'],reverse=True)[:5]
                # Browser timing shows overlap, not server dependency causality.
                row['dependency_note']='Start/end times show overlap; server-side dependency is not proven.'
            self.rows.append(row)
            print(json.dumps(row,ensure_ascii=False),flush=True)
            self.save()
            return row
        except Exception as error:
            state=await p.evaluate('({A:window.__timing.A,B:window.__timing.B,C:window.__timing.C})')
            self.rows.append({'category':category,'page':before,'pick_or_to':name,'round':round_no,
                'result':'Check failed; no C timing claimed',
                'failure':str(error).splitlines()[0],
                'observed':{k:None if state[k] is None else round(state[k]/1000,3) for k in ('A','B','C')},
                'slow_requests':sorted([r for r in self.requests if r['start_ms']>=start_wall],key=lambda r:r['duration_ms'],reverse=True)[:5],
                'pending_requests':[{'name':v['name'],'method':v['method'],'elapsed_s':round((time.time()*1000-v['started'])/1000,3)} for v in self.pending.values()]})
            self.save()
            raise
        finally:
            await p.evaluate('window.__timingStop?.()')

    async def nav(self, path, measured=False, round_no=0, opened=False):
        p=self.page
        if measured and path=='/marketplace/pipeline/overview' and urlsplit(p.url).path==path:
            await self.nav('/marketplace/pipeline/all-deals')
            return await self.nav(path,measured,round_no)
        # Locate only actual navigation controls; never click data-changing actions.
        links=p.get_by_role('link').filter(visible=True)
        matches=[]
        for link in await links.all():
            href=await link.get_attribute('href')
            if href and urlsplit(href).path.rstrip('/')==path.rstrip('/'):
                matches.append(link)
        if not matches:
            if opened: raise AssertionError('No allowed menu link to '+path)
            # Seller My Company uses a legacy link that redirects to this page.
            if path=='/marketplace/my-company':
                for link in await links.all():
                    if await link.get_attribute('href')=='/my-startups':
                        await link.click()
                        await expect(p).to_have_url(re.compile(r'/(?:my-startups|marketplace/my-company)(?:\?|$)'))
                        return
            parent='My Company' if path in ['/my-startups','/marketplace/my-company','/my-reports','/marketplace/my-company/team'] else 'Deal Management'
            names={'My Company':'บริษัทของฉัน','Deal Management':'การจัดการดีล'}
            button=p.get_by_role('button',name=re.compile('^('+parent+'|'+names[parent]+')'+r'(?:\s+\d+)?$')).filter(visible=True)
            await expect(button).to_have_count(1)
            if await button.get_attribute('aria-expanded')!='true':
                # A non-current Deal Management parent opens Overview itself.
                # Measure that opening click, never a subsequent link to the already-open page.
                if path=='/marketplace/pipeline/overview' and measured and not urlsplit(p.url).path.startswith('/marketplace/pipeline'):
                    return await self.measure(button,'Menu','Overview',round_no)
                await button.click()
            return await self.nav(path,measured,round_no,True)
        # Several visible links to an identical destination are equivalent menu actions.
        target=matches[0]
        name=(await target.inner_text()).strip()
        if measured: return await self.measure(target,'Menu',name,round_no)
        await target.click()
        await expect(p).to_have_url(re.compile(re.escape(path)+r'(?:\?|$)'))
        await expect(self.main_content()).to_be_visible()

    async def switch_role(self, name, round_no=None):
        target=self.role(name)
        await expect(target).to_have_count(1)
        actual=(await target.inner_text()).strip()
        if round_no is not None:
            return await self.measure(target,'Role',name,round_no,role=actual)
        await target.click()
        await expect(target).to_have_attribute('aria-selected','true')

    def save(self):
        groups={}
        for row in self.rows:
            if 'C' in row and not row.get('fast'):
                k=(row['category'],row.get('persona'),row['page'],row['pick_or_to'])
                groups.setdefault(k,[]).append(row)
        summary=[]
        for (category,persona,page,name), rows in groups.items():
            first=next((r for r in rows if r['round']==0),None)
            repeats=[r for r in rows if r['round']>0]
            summary.append({'category':category,'persona':persona,'page':page,'pick_or_to':name,'first':first,
                'repeat_median':{key:statistics.median([r[key] for r in repeats if r[key] is not None])
                if any(r[key] is not None for r in repeats) else None for key in ('A','B','C')}})
        self.output.write_text(json.dumps({'initial':self.initial,'restored':self.restored,
              'rows':self.rows,'summary':summary,'errors':self.errors,'requests':self.requests},ensure_ascii=False,indent=2))

    async def run(self):
        p=self.page
        await expect(self.button('Client')).to_be_visible()
        self.initial=await self.snapshot()
        print('Initial selections:',json.dumps(self.initial,ensure_ascii=False),flush=True)
        self.save()
        # Refuse before changing anything if the original selection cannot be restored.
        client_options=await self.pick_options('Client')
        member_options=await self.pick_options('Team member')
        known_clients=[v['name'] for v in client_options]+['All clients',LABELS['All clients'],'No client yet','ยังไม่มีลูกค้า']
        known_members=[v['name'] for v in member_options]+['Everyone',LABELS['Everyone']]
        if self.initial['client'] not in known_clients or self.initial['member'] not in known_members:
            raise AssertionError('Original selection has no matching restoration control; no selections changed.')
        try:
            await self.switch_role('Seller')
            clients=await self.pick_options('Client')
            print('Available clients:',[v['name'] for v in clients],flush=True)
            if len(clients)<3:
                self.rows.append({'category':'Coverage','result':f'Only {len(clients)} named client(s) available; three-client and fast-two-client cases cannot be run.'})
            client_names=[v['name'] for v in clients[:3]]
            all_name=LABELS['All clients'] if await self.button('Client').get_attribute('aria-label')==LABELS['Client'] else 'All clients'
            if self.remaining_only:
                # The earlier run completed My Company, All deals and Messages.
                # Only the remaining My reports client measurements are new.
                await self.nav('/my-reports')
                for round_no in range(3):
                    for name in client_names+[all_name]:
                        await self.select('Client',name,round_no=round_no)
            else:
                pages=['/marketplace/my-company','/marketplace/pipeline/all-deals','/marketplace/messages','/my-reports']
                for path in pages:
                    await self.nav(path)
                    for round_no in range(3):
                        for name in client_names+[all_name]:
                            await self.select('Client',name,round_no=round_no)
                    if len(client_names)>=2:
                        # End-to-end race: actual second click must be <=300ms after the first.
                        await self.button('Client').click()
                        first=p.get_by_role('option').filter(has_text=client_names[0]).filter(visible=True)
                        await p.evaluate(OBSERVER)
                        await first.click()
                        await self.button('Client').click()
                        second=p.get_by_role('option').filter(has_text=client_names[1]).filter(visible=True)
                        race_start=await p.evaluate('window.__timing.start')
                        await p.evaluate('window.__timingStop?.()')
                        row=await self.measure(second,'Client',client_names[1],0,
                            pick={'label':await self.button('Client').get_attribute('aria-label'),'name':client_names[1]},fast=True,race_start=race_start)
                        if not row['within_300ms']: row['race_result']='Not a valid <=300ms race; not claimed as passed.'
                        self.save()
            if not self.remaining_only:
                await self.nav('/marketplace/pipeline/all-deals')
                members=await self.pick_options('Team member')
                print('Available team members:',[v['name'] for v in members],flush=True)
                if len(members)<2:
                    self.rows.append({'category':'Coverage','result':f'Only {len(members)} team members available; two-member cases cannot be run.'})
                everyone=LABELS['Everyone'] if await self.button('Team member').get_attribute('aria-label')==LABELS['Team member'] else 'Everyone'
                for round_no in range(3):
                    for name in [v['name'] for v in members[:2]]+[everyone]:
                        await self.select('Team member',name,round_no=round_no)
            for role in ('Seller','Buyer','Advisor'):
                await self.switch_role(role)
                # Actual rendered role menu is the source of available destinations.
                available=await p.get_by_role('link').filter(visible=True).evaluate_all('(es)=>es.map(e=>new URL(e.href).pathname)')
                # Submenu links may be folded, but nav opens only their menu parents.
                folded=['/marketplace/pipeline/overview'] if role!='Advisor' else []
                paths=[x for x in DESTINATIONS[role.lower()] if x in available or x in folded]
                for x in DESTINATIONS[role.lower()]:
                    if x not in paths and x!='/businesses-wanted':
                        self.rows.append({'category':'Menu availability','role':role,'path':x,'result':'not visible in this role menu; not measured'})
                for round_no in range(3):
                    for path in paths: await self.nav(path,True,round_no)
            for round_no in range(3):
                for role in ('Buyer','Advisor','Seller'): await self.switch_role(role,round_no)
                for area in ('Admin','Marketplace'):
                    target=p.get_by_role('tablist',name='Area').get_by_role('tab').filter(has_text=re.compile(area+'|'+LABELS[area]))
                    await self.measure(target,'Area',area,round_no)
            if self.errors: raise AssertionError('Browser/network errors were recorded; check output.')
        finally:
            # Team selection resets Client, so restore Team first. Workspace is never changed.
            if '/admin/' in p.url or urlsplit(p.url).path=='/dashboard':
                await p.get_by_role('tablist',name='Area').get_by_role('tab').filter(has_text=re.compile('Marketplace|'+LABELS['Marketplace'])).click()
            await self.switch_role('Seller')
            if (await self.button('Team member').locator('b').inner_text()).strip()!=self.initial['member']:
                await self.select('Team member',self.initial['member'],False)
            if (await self.button('Client').locator('b').inner_text()).strip()!=self.initial['client']:
                await self.select('Client',self.initial['client'],False)
            await self.switch_role(self.initial['role'])
            # Restore original page by navigation controls only; never force a route/write.
            await self.nav(urlsplit(self.initial['url']).path)
            current=await self.snapshot()
            for key in ('workspace','client','member','role'):
                if current[key]!=self.initial[key]: raise AssertionError('Restoration mismatch: '+key)
            self.restored=True
            self.save()
            print('Original Workspace, Client, Team member and role restored.',flush=True)

async def self_check():
    # Synthetic measurement fixture, not app data or timings.
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(headless=True)
        page=await browser.new_page(viewport={'width':1440,'height':900})
        await page.set_content('''<main><header><button aria-label="Client" aria-expanded="true"><b>First</b></button></header><section>First content</section></main><button id="pick">Second</button><script>document.getElementById('pick').onclick=()=>{const b=document.querySelector('[aria-label=Client]');b.querySelector('b').textContent='Second';b.setAttribute('aria-expanded','false');const s=document.querySelector('section');s.innerHTML='<div role="status" aria-busy="true">Loading client data…</div>';requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{s.textContent='Second content';})));};</script>''')
        await page.evaluate(OBSERVER)
        await page.evaluate('window.__timing.pick={label:"Client",name:"Second"}')
        await page.get_by_role('button',name='Second',exact=True).click()
        await page.wait_for_function('window.__timing.ready===true')
        await expect(page.get_by_text('Second content',exact=True)).to_be_visible()
        await page.set_content('<main><nav aria-label="Breadcrumb">My reports</nav><section><main>Company verification</main></section></main>')
        await expect(page.get_by_role('main')).to_have_count(2)
        await expect(page.get_by_role('main').filter(has=page.get_by_role('navigation', name='Breadcrumb', exact=True))).to_have_count(1)
        await expect(page.get_by_role('main').filter(has=page.get_by_role('navigation', name='Breadcrumb', exact=True))).to_be_visible()
        state=await page.evaluate('window.__timing')
        assert state['gate'] and state['A'] is not None and state['B'] is not None
        assert state['C']>=state['B'] and state['C']>=state['A']
        await page.evaluate('window.__timingStop()')
        await browser.close()
        print('Synthetic observer check passed: click timestamps, placeholder gate, and new content readiness. Not an app timing.')
        return 0

async def main(args):
    if args.self_check: return await self_check()
    output=Path(args.output);output.parent.mkdir(parents=True,exist_ok=True)
    expect.set_options(timeout=15000)
    async with async_playwright() as pw:
        if args.cdp_url:
            browser=await pw.chromium.connect_over_cdp(args.cdp_url)
            context=browser.contexts[0]
            pages=[p for p in context.pages if p.url.startswith(args.url)]
            if len(pages)!=1: raise AssertionError('Expected exactly one existing app tab; no session changed.')
            page=pages[0]
        else:
            browser=await pw.chromium.launch(headless=True)
            if args.storage_state:
                context=await browser.new_context(storage_state=args.storage_state,viewport={'width':1440,'height':900})
            elif Path('/root/.cache/lovable-auth/session.json').exists():
                from lovable_playwright_defaults import signed_in_context
                context=await signed_in_context(browser,viewport={'width':1440,'height':900})
            else:
                print('Browser:',browser.version)
                output.write_text(json.dumps({'status':'blocked','reason':'No existing signed-in test-browser session. No sign-in attempted.','browser':browser.version,'rows':[]},indent=2))
                await browser.close()
                return 2
            page=await context.new_page()
        print('Browser: Chromium',browser.version,flush=True)
        old_viewport=page.viewport_size
        await page.set_viewport_size({'width':1440,'height':900})
        check=Check(page,output,args.remaining_only)
        try:
            if not args.cdp_url: await page.goto(args.url+'/marketplace/my-company',wait_until='domcontentloaded')
            await check.run()
        except Exception:
            print('FAILED at',page.url,flush=True)
            print(await page.locator('body').aria_snapshot(),flush=True)
            check.save()
            raise
        finally:
            if args.cdp_url:
                if old_viewport: await page.set_viewport_size(old_viewport)
                # Disconnect only: never close the user's browser or tab.
            else: await browser.close()
            if args.discard_session and not args.cdp_url:
                Path('/root/.cache/lovable-auth/session.json').unlink(missing_ok=True)
                print('Temporary sandbox session discarded; the preview account was not signed out.',flush=True)
        return 0

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--self-check',action='store_true',help='Check the measurement observer on a synthetic page without signing in.')
    parser.add_argument('--discard-session',action='store_true',help='Discard the sandbox session after this run without signing out the preview.')
    parser.add_argument('--remaining-only',action='store_true',help='Measure only My reports, menu, role-tab and Marketplace/Admin timings; skip completed picker pages and Team member.')
    parser.add_argument('--url',default='http://localhost:8080')
    parser.add_argument('--storage-state',help='An existing signed-in Playwright state; never generated by this test.')
    parser.add_argument('--cdp-url',help='Connect to an existing Chromium tab instead of creating a session.')
    parser.add_argument('--output',default='/tmp/browser/client-menu-timing/results.json')
    raise SystemExit(asyncio.run(main(parser.parse_args())))
