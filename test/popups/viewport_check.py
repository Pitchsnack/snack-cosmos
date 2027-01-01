import asyncio, re
from pathlib import Path
from playwright.async_api import async_playwright, expect
import urllib.request
BASE='http://localhost:8080'
source=urllib.request.urlopen(BASE+'/src/components/company-verification/report-window.tsx').read().decode()
react=re.search(r'from "([^"]+react__oj_named[^\"]+)"',source).group(1)
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><script>window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>x=>x;</script></head><body><div id="root"></div><script type="module">
import React, {useEffect,useState} from "REACT";
import {createRoot} from "/@oj-deps/react-dom_client__oj_named.mjs";
import "/src/styles.css";
import {AppPageLayout} from "/src/components/app-page-layout.tsx";
import {VerificationDialogHost} from "/src/components/company-verification/dialog-host.tsx";
import {useVerificationDialogHost} from "/src/components/company-verification/dialog-context.ts";
import {VERIFICATION_SAMPLE} from "/src/components/company-verification/sample.ts";
const h=React.createElement;
function Launch(){const show=useVerificationDialogHost();return h('button',{onClick:()=>show({kind:'sample',state:{...VERIFICATION_SAMPLE,price:4900},canPay:true})},'View sample');}
function Test(){const [width,setWidth]=useState(window.innerWidth);useEffect(()=>{const f=()=>setWidth(window.innerWidth);window.addEventListener('resize',f);return()=>window.removeEventListener('resize',f)},[]);return h(AppPageLayout,{mobile:width<=960,sidebarWidth:'16rem',header:h('header',null,'Menu'),tour:null,navigation:width<=960?h('div',null,'Drawer'):h('aside',null,'Sidebar'),loading:null,workspace:null,breadcrumbs:null},h(VerificationDialogHost,null,width>=1100?h(Launch):null));}
createRoot(document.getElementById('root')).render(h(Test));
</script></body></html>'''.replace('REACT',BASE+react)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await browser.new_context(viewport={'width':1180,'height':820},reduced_motion='reduce')
  page=await context.new_page(); errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('response',lambda r:errors.append('HTTP '+str(r.status)+' '+r.url) if r.status>=400 and r.url.startswith(BASE) else None)
  page.on('requestfailed',lambda r:errors.append('Request failed '+r.url) if 'ERR_ABORTED' not in (r.failure or '') and r.url.startswith(BASE) else None)
  page.on('console',lambda m: print('CONSOLE:',m.text[:250]) if m.type=='error' else None)
  await page.route(BASE+'/__rotation_test__', lambda route:route.fulfill(body=html,content_type='text/html'))
  try:
   await page.goto(BASE+'/__rotation_test__',wait_until='domcontentloaded')
   await expect(page.get_by_role('button',name='View sample',exact=True)).to_be_visible()
   await page.get_by_role('button',name='View sample',exact=True).click()
   dialog=page.get_by_role('dialog')
   await expect(dialog).to_be_visible()
   await dialog.get_by_role('tab',name='Registration',exact=True).click()
   await expect(dialog.get_by_role('tab',name='Registration',exact=True)).to_have_attribute('aria-selected','true')
   await dialog.locator('.cv-window-body').evaluate('(e)=>{e.scrollTop=150; window.savedBody=e; window.savedDialog=e.closest("[role=dialog]")}')
   for width,height in [(1024,768),(768,1024),(900,1024),(1000,768),(900,1024),(1180,820),(390,844)]:
    await page.set_viewport_size({'width':width,'height':height})
    await expect(dialog.get_by_role('tab',name='Registration',exact=True)).to_have_attribute('aria-selected','true')
    await expect(dialog.get_by_role('button',name='Pay · ฿4,900',exact=True)).to_be_visible()
    await expect(page.get_by_text('Drawer' if width<=960 else 'Sidebar',exact=True)).to_be_visible()
    result=await dialog.evaluate('''e=>{const b=e.querySelector('.cv-window-body'),h=e.querySelector('.cv-window-header').getBoundingClientRect(),f=e.querySelector('.cv-window-footer').getBoundingClientRect(),t=e.querySelector('[role=tablist]').getBoundingClientRect();return {same:e===window.savedDialog&&b===window.savedBody,scroll:b.scrollTop,header:[h.top,h.bottom],footer:[f.top,f.bottom],tabs:[t.top,t.bottom],viewport:innerHeight,width:e.getBoundingClientRect().width}}''')
    assert result['same'],result
    assert abs(result['width']-(min(1184,width-48) if width>760 else width))<1,result
    assert result['scroll']==150,result
    assert result['header'][0]>=0 and result['footer'][1]<=height+1,result
    assert result['tabs'][0]>=result['header'][1]-1,result
    print('PASS',width,height,result)
   await dialog.get_by_role('button',name='Pay · ฿4,900',exact=True).click()
   checkout=page.get_by_role('dialog')
   await checkout.get_by_role('tab',name='Bank transfer',exact=True).click()
   for width,height in [(1024,768),(768,1024),(1180,820)]:
    await page.set_viewport_size({'width':width,'height':height})
    await expect(checkout.get_by_role('tab',name='Bank transfer',exact=True)).to_have_attribute('aria-selected','true')
    bounds=await checkout.locator('.cv-actions').evaluate('(e)=>{const r=e.getBoundingClientRect();return [r.top,r.bottom]}')
    assert bounds[0]>=0 and bounds[1]<=height+1,bounds
    print('PASS checkout rotation',width,height,bounds)
   assert not errors,errors
  except Exception:
   print('FAILED',page.url);print(await page.locator('body').aria_snapshot()); print('ERRORS',errors);raise
  finally: await browser.close()
asyncio.run(main())
