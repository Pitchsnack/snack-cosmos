"""Live layout lock: Control My Company cards stay 375px in Profiles and Split.

Run against the dev server while signed in as a Control account. Fails when any change
alters the card column width, cuts the card's "Exclusive view" tab label or squeezes the card.
"""
import asyncio,json,re
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/card-column/screenshots');OUT.mkdir(parents=True,exist_ok=True)
expect.set_options(timeout=15000)
COLUMN=375
CARD=375
MEASURE="""()=>{
 const layout=document.querySelector('.control-company .company-scroll-layout');
 const left=layout.children[0],right=layout.children[1];
 const wrap=left.querySelector('[data-company-selected="true"]');
 const card=wrap.querySelector('.standard-card')||wrap;
 const tabs=[...wrap.querySelectorAll('[role="tab"]')].map(t=>{const e=t.querySelector('span > span:first-child')||t;
  return {text:e.textContent.trim(),need:e.scrollWidth,room:e.clientWidth}});
 const cs=getComputedStyle(left),tabRow=wrap.querySelector('[data-card-tabs]');
 return {template:getComputedStyle(layout).gridTemplateColumns,left:parseFloat(getComputedStyle(layout).gridTemplateColumns),
  right:right.getBoundingClientRect().width,inner:left.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),
  card:card.getBoundingClientRect().width,cardHeight:card.getBoundingClientRect().height,
  wrapHeight:wrap.getBoundingClientRect().height,tabHeight:tabRow?.getBoundingClientRect().height??0,tabs}}"""
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  page=await context.new_page()
  menu=page.get_by_role('button',name='PitchSnack · Open the menu',exact=True)
  async def sidebar_open():
   if await menu.is_visible(): await menu.click()
   await expect(page.get_by_role('button',name='PitchSnack · Fold the menu',exact=True)).to_be_visible()
   await page.wait_for_function("()=>Math.abs(document.querySelector('main').getBoundingClientRect().width-(window.innerWidth-256))<=1")
  try:
   await page.goto('http://localhost:8080/my-startups',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='My Company',exact=True)).to_be_visible()
   await sidebar_open()
   await page.get_by_role('tab',name="I'm Seller",exact=True).click()
   await expect(page.get_by_role('combobox',name=re.compile('Active workspace: Control, role Seller'))).to_be_visible()
   await sidebar_open()
   await page.get_by_role('button',name='Profiles',exact=True).click()
   sort=page.get_by_role('combobox').filter(has_text=re.compile('Group by client|Recently updated|Name A–Z'))
   await sort.click();await page.get_by_role('option',name='Recently updated',exact=True).click()
   left=page.get_by_role('region',name='Profiles',exact=True)
   right=page.get_by_role('region',name='Profile details',exact=True)
   for mode in ['profiles','split','grouped']:
    if mode=='split': await page.get_by_role('tab',name='Split view',exact=True).click()
    if mode=='grouped':
     await sort.click();await page.get_by_role('option',name='Group by client',exact=True).click()
     bar=page.get_by_role('button',name=re.compile('^No client [0-9]+'))
     await expect(bar).to_be_visible()
     if await bar.get_attribute('aria-expanded')!='true': await bar.click()
    card=left.locator('[data-company-selected="true"]')
    await expect(card.get_by_role('tab',name=re.compile('^Exclusive view'))).to_be_visible()
    await expect(right.locator('[data-company-panel-shell]')).to_be_visible()
    for width in [1280,1440,1669]:
     await page.set_viewport_size({'width':width,'height':1800})
     await sidebar_open()
     await expect(card.get_by_role('tab',name=re.compile('^Exclusive view'))).to_be_visible()
     g=await page.evaluate(MEASURE)
     assert abs(g['left']-COLUMN)<=0.5,(mode,width,'card column must be 375px',g)
     assert abs(g['card']-CARD)<=0.5,(mode,width,'card must be 375px',g)
     assert abs(g['cardHeight']-452)<=0.5,(mode,width,'closed card must be 452px',g)
     assert abs(g['tabHeight']-60)<=0.5,(mode,width,'standalone tabs must be 60px',g)
     assert abs(g['wrapHeight']-512)<=0.5,(mode,width,'tabbed card must total 512px',g)
     assert g['right']>g['left'],(mode,width,'panel takes the rest',g)
     assert g['card']>=g['inner']-1,(mode,width,'card squeezed inside its column',g)
     labels=[t['text'] for t in g['tabs']]
     assert labels==['Listing view','Exclusive view'],(mode,width,labels)
     for t in g['tabs']: assert t['need']<=t['room'],(mode,width,'tab label cut off',t)
     print(mode,width,'OK',json.dumps({k:g[k] for k in ['template','left','right','card']}))
    await page.set_viewport_size({'width':1280,'height':1800})
    await sidebar_open()
    if mode=='grouped':
     await page.screenshot(path=str(OUT/'seller-split-grouped-listing-1280.png'))
     await right.get_by_role('tab',name='Exclusive view',exact=True).click()
     await expect(card.get_by_role('tab',name=re.compile('^Exclusive view'))).to_have_attribute('aria-selected','true')
     g=await page.evaluate(MEASURE)
     assert abs(g['left']-COLUMN)<=0.5,g
     for t in g['tabs']: assert t['need']<=t['room'],('exclusive selected',t)
     await page.screenshot(path=str(OUT/'seller-split-grouped-exclusive-1280.png'))
     await right.get_by_role('tab',name='Listing view',exact=True).click()
   print('ALL OK')
  except Exception:
   print(await page.locator('body').aria_snapshot())
   raise
  finally:
   await browser.close()
asyncio.run(main())
