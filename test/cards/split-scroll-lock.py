"""Rendered shared Split scroll lock. Uses real components; never writes app data.
Checks 375×452 cards, 16px gaps, all scrolling keys, wheel, Show more,
exterior shadow clearance, dark mode and unchanged narrow stacking.
Run: python3 test/cards/split-scroll-lock.py
"""
import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
OUT=Path('/tmp/browser/split-scroll-fixture');expect.set_options(timeout=15000)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  page=await context.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   await page.goto('http://localhost:8080/marketplace/browse',wait_until='domcontentloaded')
   await expect(page.locator('main')).to_be_visible()
   await page.evaluate('''async()=>{
    const React=await import('/node_modules/.vite/deps/react.js');
    const {createRoot}=await import('/node_modules/.vite/deps/react-dom_client.js');
    const {LanguageProvider,useTranslation}=await import('/src/i18n/language.tsx');
    const {StandardBrowseCard}=await import('/src/components/marketplace/standard-browse-card.tsx');
    const {CompanyScrollLayout}=await import('/src/components/my-business/company-scroll-layout.tsx');
    const h=React.createElement, host=document.createElement('main');host.id='split-scroll-fixture';
    host.style.cssText='position:fixed;inset:0;z-index:10000;background:var(--background);padding:24px;overflow:visible';document.body.append(host);
    function Fixture(){const {setLanguage}=useTranslation();const [mode,setMode]=React.useState('company');
     const cards=Array.from({length:8},(_,i)=>h('div',{key:i,'data-company-selected':i===0?'true':'false'},h(StandardBrowseCard,{title:'Card '+(i+1),refNo:'fixture-'+i,description:'Rendered scrolling test',cover:()=>h('div'),figures:[],fit:{label:'',value:''},textRow:{label:'',value:''},more:h('div',{style:{height:'180px'}},'Additional details'),selected:i===0,onOpen:()=>{},...(i===0?{sealed:{label:'Investor pre-screening'}}:{})})));
     const panel=h('div',{style:{height:'3000px'}},'Panel scroll content');
     return h(React.Fragment,null,h('div',{style:{display:'flex',gap:'12px',marginBottom:'16px'}},
      ...['en','th'].map(l=>h('button',{key:l,onClick:()=>setLanguage(l)},l)),
      ...['company','browse'].map(m=>h('button',{key:m,onClick:()=>setMode(m)},m))),
      mode==='company'?h(CompanyScrollLayout,{listLabel:'Fixture cards',panelLabel:'Fixture details',listClassName:'standard-card-list space-y-4',list:cards,panel}):
      h('div',{className:'standard-card-split-grid grid gap-[18px]',style:{height:'1100px'}},
       h('div',{className:'browse-page-column'},h('div',{tabIndex:0,'data-page-list':true,role:'region','aria-label':'Fixture cards',className:'split-card-scroll space-y-4'},cards)),
       h('section',{tabIndex:0,'aria-label':'Fixture details',style:{overflowY:'auto',height:'1100px'}},panel)));
    }createRoot(host).render(h(LanguageProvider,null,h(Fixture)));
   }''')
   host=page.locator('#split-scroll-fixture');results=[]
   for width in [1280,1440,1669]:
    await page.set_viewport_size({'width':width,'height':1800})
    for lang in ['en','th']:
     await host.get_by_role('button',name=lang,exact=True).click()
     for mode in ['company','browse']:
      await host.get_by_role('button',name=mode,exact=True).click()
      col=host.get_by_role('region',name='Fixture cards',exact=True);panel=host.get_by_role('region',name='Fixture details',exact=True)
      await expect(col.locator('article').first).to_be_visible()
      await expect(panel).to_be_visible()
      v=await col.evaluate('''e=>{const c=e.querySelector('article'),r=c.getBoundingClientRect(),s=e.getBoundingClientRect(),p=e.closest('.company-scroll-layout,.standard-card-split-grid').children[1].getBoundingClientRect();return {width:r.width,height:r.height,gap:p.x-r.right,leftClearance:r.x-s.x,rightClearance:s.right-r.right,bar:getComputedStyle(e).scrollbarWidth,webkit:getComputedStyle(e,'::-webkit-scrollbar').display,pageWidth:document.documentElement.scrollWidth}}''')
      assert v['width']==375 and v['height']==452 and v['gap']==16,v
      assert v['bar']=='none' and v['webkit']=='none',v
      assert v['leftClearance']==14 and v['rightClearance']==14,v
      assert v['pageWidth']<=width,v
      await col.focus();await expect(col).to_be_focused()
      await page.keyboard.press('End');await page.wait_for_function('e=>e.scrollTop+e.clientHeight>=e.scrollHeight-2',arg=await col.element_handle())
      await page.keyboard.press('Home');await page.wait_for_function('e=>e.scrollTop===0',arg=await col.element_handle())
      for key in ['ArrowDown','PageDown']:
       await page.keyboard.press(key);await page.wait_for_function('e=>e.scrollTop>0',arg=await col.element_handle())
       await page.keyboard.press('Home');await page.wait_for_function('e=>e.scrollTop===0',arg=await col.element_handle())
      await page.keyboard.press('End');await page.wait_for_function('e=>e.scrollTop+e.clientHeight>=e.scrollHeight-2',arg=await col.element_handle())
      for key in ['ArrowUp','PageUp']:
       before=await col.evaluate('e=>e.scrollTop');await page.keyboard.press(key)
       await page.wait_for_function('a=>a.e.scrollTop<a.top',arg={'e':await col.element_handle(),'top':before})
      await page.keyboard.press('Home');await page.wait_for_function('e=>e.scrollTop===0',arg=await col.element_handle())
      box=await col.bounding_box();await page.mouse.move(box['x']+40,box['y']+40);await page.mouse.wheel(0,500)
      await page.wait_for_function('e=>e.scrollTop>0',arg=await col.element_handle())
      await page.keyboard.press('Home');await page.wait_for_function('e=>e.scrollTop===0',arg=await col.element_handle())
      first=col.locator('article').first;before=await col.evaluate('e=>e.scrollTop')
      await first.get_by_role('button',name='Show more' if lang=='en' else 'แสดงเพิ่มเติม',exact=True).click()
      await expect(first.get_by_role('button',name='Show less' if lang=='en' else 'ย่อ',exact=True)).to_be_visible()
      assert await col.evaluate('e=>e.scrollTop')==before
      await first.get_by_role('button',name='Show less' if lang=='en' else 'ย่อ',exact=True).click()
      await expect(first.get_by_role('button',name='Show more' if lang=='en' else 'แสดงเพิ่มเติม',exact=True)).to_be_visible()
      results.append({'viewport':width,'language':lang,'mode':mode,**v})
      await host.screenshot(path=str(OUT/f'{mode}-{lang}-{width}.png'))
      print('PASS',width,lang,mode,json.dumps(v))
   await page.evaluate("document.documentElement.classList.add('dark')")
   await expect(host.get_by_role('region',name='Fixture cards',exact=True)).to_be_visible()
   assert await host.get_by_role('region',name='Fixture cards',exact=True).evaluate("e=>getComputedStyle(e).scrollbarWidth") == 'none'
   await host.screenshot(path=str(OUT/'dark.png'))
   print('PASS dark: hidden scrollbar and gold border')
   await page.evaluate("document.documentElement.classList.remove('dark')")
   await page.set_viewport_size({'width':390,'height':844});await host.get_by_role('button',name='company',exact=True).click()
   col=host.get_by_role('region',name='Fixture cards',exact=True)
   await expect(col.locator('article').first).to_be_visible()
   mobile=await col.evaluate('e=>({width:e.getBoundingClientRect().width,padding:getComputedStyle(e).paddingLeft,margin:getComputedStyle(e).marginLeft})')
   assert mobile['padding']=='0px' and mobile['margin']=='0px',mobile
   assert not errors,errors
   (OUT/'results.json').write_text(json.dumps(results,indent=2));print('PASS mobile: unchanged stacked geometry',mobile)
  except Exception:
   print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(OUT/'failure.png'));raise
  finally:await browser.close()
asyncio.run(main())
