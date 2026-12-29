import asyncio,re,json
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/control-split/screenshots');OUT.mkdir(parents=True,exist_ok=True)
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
   await expect(page.get_by_role('heading',name='My Company',exact=True)).to_be_visible()
   await expect(page.get_by_role('tab',name='Split view',exact=True)).to_be_visible()
   for role in ['Buyer','Seller','Advisor']:
    if not await page.get_by_role('tab',name="I'm "+role,exact=True).is_visible():
     await page.get_by_role('button',name='PitchSnack · Open the menu',exact=True).click()
    await page.get_by_role('tab',name="I'm "+role,exact=True).click()
    await expect(page.get_by_role('combobox',name=re.compile('Active workspace:.*role '+role))).to_be_visible()
    await page.get_by_role('tab',name='Split view',exact=True).click()
    bars=page.locator('.control-group-toggle')
    await expect(bars.filter(has_text='No client yet')).to_be_visible()
    if await bars.filter(has_text='No client yet').get_attribute('aria-expanded')!='true':
     await bars.filter(has_text='No client yet').click()
    left=page.get_by_role('region',name='Profiles',exact=True)
    right=page.get_by_role('region',name='Profile details',exact=True)
    await expect(left.get_by_text('Listing view',exact=True).first).to_be_visible()
    await expect(right.locator('[data-control-preview]')).to_be_visible()
    await expect(right.get_by_text('Loading profile…',exact=True)).to_have_count(0)
    await expect(right.locator('[data-control-preview] h2').first).to_be_visible()
    await expect(right.get_by_role('tab')).to_have_count(0)
    dims=await page.locator('.control-split-body').evaluate('(el)=>{let a=el.children[0],b=el.children[1];return {a:a.getBoundingClientRect().top,b:b.getBoundingClientRect().top,ha:a.clientHeight,hb:b.clientHeight,oa:getComputedStyle(a).overflowY,ob:getComputedStyle(b).overflowY}}')
    assert abs(dims['a']-dims['b'])<1 and dims['ha']==dims['hb'] and dims['oa']==dims['ob']=='scroll',dims
    await expect(right.get_by_text("This profile has no client yet, so there's no contact to show.",exact=True)).to_be_visible()
    await page.screenshot(path=str(OUT/(role.lower()+'-split.png')))
    print(role+' alignment/scroll/contact ok',dims)
    scroll=await page.locator('.control-split-body').evaluate('(e)=>{let a=e.children[0],b=e.children[1];a.scrollTop=100;let before=b.scrollTop;let moved=a.scrollTop;b.scrollTop=50;return {moved,before,leftAfter:a.scrollTop,rightAfter:b.scrollTop}}')
    assert scroll['moved']==scroll['leftAfter'],scroll
    print(role+' independent scroll exercise ok',scroll)
    if role=='Buyer':
     await left.get_by_text('Exclusive view',exact=True).first.click()
     await expect(right.get_by_text('EXCLUSIVE VIEW · AFTER NDA',exact=True)).to_be_visible()
     await page.screenshot(path=str(OUT/'buyer-exclusive.png'))
     await right.get_by_role('complementary',name='Client contact',exact=True).scroll_into_view_if_needed()
     await page.screenshot(path=str(OUT/'buyer-no-client-contact.png'))
     await bars.filter(has_text='Other').click()
     await expect(page.locator('.control-group-toggle[aria-expanded=true]')).to_have_count(1)
     await expect(right.get_by_role('complementary',name='Client contact',exact=True)).to_be_visible()
     await expect(right.locator('[data-control-preview] h2').first).to_be_visible()
     await page.screenshot(path=str(OUT/'buyer-lower-contact.png'))
     await right.get_by_role('complementary',name='Client contact',exact=True).scroll_into_view_if_needed()
     await page.screenshot(path=str(OUT/'buyer-client-contact.png'))
     await bars.filter(has_text='Other').click()
     await expect(page.locator('.control-split-body')).to_have_count(0)
     print('Buyer lower group and close ok')
   await page.set_viewport_size({'width':768,'height':1800})
   await page.get_by_role('tab',name='Split view',exact=True).click()
   await expect(page.get_by_role('region',name='Profiles',exact=True)).to_be_visible()
   narrow=await page.locator('.control-split-body').evaluate('(e)=>{let a=e.children[0],b=e.children[1];return {a:a.getBoundingClientRect().top,b:b.getBoundingClientRect().top,oa:getComputedStyle(a).overflowY,ob:getComputedStyle(b).overflowY,overflow:document.documentElement.scrollWidth>innerWidth}}')
   assert narrow['b']>narrow['a'] and narrow['oa']==narrow['ob']=='visible' and not narrow['overflow'],narrow
   print('narrow stacked normal scrolling ok',narrow)
  except Exception:
   print('FAILED at',page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/'failure.png'));raise
  await browser.close()
asyncio.run(main())
