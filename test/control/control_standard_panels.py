import asyncio,re
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/control-standard-panels/screenshots');OUT.mkdir(parents=True,exist_ok=True)
expect.set_options(timeout=15000)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  page=await context.new_page()
  page.on('pageerror',lambda e:print('PAGEERROR:',e))
  page.on('console',lambda m:m.type=='error' and print('CONSOLE ERROR:',m.text))
  try:
   await page.goto('http://localhost:8080/my-startups',wait_until='domcontentloaded')
   await expect(page.get_by_role('tab',name="I'm Buyer",exact=True)).to_be_visible()
   await expect(page.get_by_role('heading',name='My Company',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name='Profiles',exact=True)).to_be_visible()
   ready=await page.evaluate('async()=>{const {t:c}=await import("/@oj-start/client-DpnmqNZg.js");return !!(await c.auth.getSession()).data.session}')
   assert ready,'Browser client session not ready'
   for role in ['Advisor','Seller','Buyer']:
    tab=page.get_by_role('tab',name="I'm "+role,exact=True)
    if await page.get_by_role('button',name='PitchSnack · Open the menu',exact=True).is_visible():
     await page.get_by_role('button',name='PitchSnack · Open the menu',exact=True).click()
    await expect(tab).to_be_visible()
    await tab.click()
    await expect(page.get_by_role('combobox',name=re.compile('Active workspace: Control, role '+role))).to_be_visible()
    if not await page.get_by_role('tab',name="I'm "+role,exact=True).is_visible():
     await page.get_by_role('button',name='PitchSnack · Open the menu',exact=True).click()
    await page.get_by_role('button',name='Profiles',exact=True).click()
    sort=page.get_by_role('combobox').filter(has_text=re.compile('Group by client|Recently updated|Name A–Z'))
    await sort.click();await page.get_by_role('option',name='Recently updated',exact=True).click()
    for mode in ['profiles','split','grouped']:
     if mode=='split': await page.get_by_role('tab',name='Split view',exact=True).click()
     if mode=='grouped':
      await sort.click();await page.get_by_role('option',name='Group by client',exact=True).click()
      bar=page.get_by_role('button',name=re.compile('^No client yet [0-9]+'))
      await expect(bar).to_be_visible()
      if await bar.get_attribute('aria-expanded')!='true': await bar.click()
     right=page.get_by_role('region',name='Profile details',exact=True)
     left=page.get_by_role('region',name='Profiles',exact=True)
     shell=right.locator('[data-company-panel-shell]')
     await expect(shell).to_be_visible()
     await expect(shell.locator('[data-control-panel-header] h2')).to_be_visible()
     await expect(shell.get_by_role('tab',name='Listing view',exact=True)).to_be_visible()
     await expect(right.get_by_role('complementary',name='Client contact',exact=True)).to_be_attached()
     card=left.locator('[data-company-selected="true"]')
     await expect(card.get_by_role('tab',name=re.compile('^Listing view'))).to_be_visible()
     if await page.get_by_role('button',name='PitchSnack · Open the menu',exact=True).is_visible():
      await page.get_by_role('button',name='PitchSnack · Open the menu',exact=True).click()
     await expect(page.get_by_role('button',name='PitchSnack · Fold the menu',exact=True)).to_be_visible()
     dims=await page.locator('.control-company').evaluate("""e=>{let left=e.querySelector('.control-split-list'),right=e.querySelector('.control-split-panel'),card=left.querySelector('[data-company-selected=true] [role=tablist]'),box=right.querySelector('[data-company-panel-shell]'),filters=e.querySelector('.control-company-filters');return {card:card.getBoundingClientRect().top,box:box.getBoundingClientRect().top,filter:[...filters.children].map(x=>x.getBoundingClientRect().top),name:box.querySelector('h2').getBoundingClientRect().width,overflow:document.documentElement.scrollWidth>innerWidth}}""")
     assert abs(dims['card']-dims['box'])<=2,dims
     assert max(dims['filter'])-min(dims['filter'])<=2,dims
     assert not dims['overflow'],dims
     scroll=await right.evaluate('r=>{const l=r.previousElementSibling;const before=l.scrollTop;r.scrollTop=40;const right=r.scrollTop;const fixed=l.scrollTop===before;r.scrollTop=0;return {leftFixed:fixed,right,overflow:getComputedStyle(r).overflowY}}')
     assert scroll['leftFixed'] and scroll['overflow'] in ['auto','scroll'],scroll
     start=await shell.locator('[data-control-panel-header]').evaluate('e=>({top:e.getBoundingClientRect().top,height:e.getBoundingClientRect().height})')
     await page.screenshot(path=str(OUT/(role.lower()+'-'+mode+'-listing.png')))
     print(role,mode,'tabs/alignment/filter/contact OK',dims)
     if role=='Seller':
      cid=await card.get_attribute('data-client-profile')
      result=await page.evaluate('async id=>{const {i:f}=await import("/@oj-start/startups.functions-BBMt2_VZ.js");const r=await f({data:{id}});return !!r}',cid)
      assert result,'Existing authorized Seller read returned no data'
     if role in ['Seller','Buyer']:
      await card.get_by_role('tab',name=re.compile('^Exclusive view')).click()
      await expect(shell.get_by_role('tab',name='Exclusive view',exact=True)).to_have_attribute('aria-selected','true')
      await expect(shell.locator('[data-control-panel-header] h2')).to_be_visible()
      if role=='Seller': await expect(shell.locator('[id^="reports-"]')).to_be_attached()
      after=await shell.locator('[data-control-panel-header]').evaluate('e=>({top:e.getBoundingClientRect().top,height:e.getBoundingClientRect().height})')
      assert abs(start['top']-after['top'])<=2 and abs(start['height']-after['height'])<=2,(start,after)
      await page.screenshot(path=str(OUT/(role.lower()+'-'+mode+'-exclusive.png')))
      await shell.get_by_role('tab',name='Listing view',exact=True).click()
      await expect(card.get_by_role('tab',name=re.compile('^Listing view'))).to_have_attribute('aria-selected','true')
      print(role,mode,'two-way tab synchronization OK')
     if role=='Seller' and mode=='profiles':
      await shell.get_by_role('tab',name='Exclusive view',exact=True).click()
      for width in [1280,1440,1669]:
       await page.set_viewport_size({'width':width,'height':1800})
       name=shell.locator('[data-control-panel-header] h2')
       geo=await name.evaluate('e=>({width:e.getBoundingClientRect().width,white:getComputedStyle(e).whiteSpace})')
       assert geo['white']=='nowrap',geo  # the name may be cut with an ellipsis; no minimum width
       await expect(shell.locator('[data-control-panel-header]').get_by_role('button',name='Share Info',exact=True)).to_have_count(0)
       await expect(shell.locator('.control-panel-tab-actions').get_by_role('button',name='Share Info',exact=True)).to_be_visible()
       print('Seller Exclusive name width OK',width,geo)
      await page.set_viewport_size({'width':1280,'height':1800})
      await shell.get_by_role('tab',name='Listing view',exact=True).click()
    if role=='Buyer':
     await page.get_by_role('tab',name='Grid view',exact=True).click()
     bar=page.get_by_role('button',name=re.compile('^No client yet [0-9]+'))
     if await bar.get_attribute('aria-expanded')!='true': await bar.click()
     await page.locator('[data-client-profile]').first.get_by_role('heading',level=3).click()
     dialog=page.get_by_role('dialog')
     await expect(dialog.locator('[data-company-panel-shell]').get_by_role('tab',name='Listing view',exact=True)).to_be_visible()
     await page.screenshot(path=str(OUT/'buyer-grid-popup.png'))
     await page.keyboard.press('Escape')
     await expect(dialog).to_have_count(0)
     print('Buyer Grid popup tabs OK')

  except Exception:
   print('FAILED at',page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/'failure.png'));raise
  await browser.close()
asyncio.run(main())
