import asyncio, json
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

BASE = 'http://localhost:8080'
OUT = Path('/tmp/browser/card-size-lock')
OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=15000)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox'])
        context = await signed_in_context(browser)
        page = await context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto(BASE + '/marketplace/browse', wait_until='domcontentloaded')
        await expect(page.locator('main')).to_be_visible()
        await page.evaluate("""async () => {
          const React = await import('/node_modules/.vite/deps/react.js');
          const {createRoot} = await import('/node_modules/.vite/deps/react-dom_client.js');
          const {LanguageProvider, useTranslation} = await import('/src/i18n/language.tsx');
          const {StandardBrowseCard} = await import('/src/components/marketplace/standard-browse-card.tsx');
          const {StandardCardOwnerExtras} = await import('/src/components/marketplace/standard-card-owner-extras.ts');
          const {FavViewCard} = await import('/src/components/marketplace/fav-view-card.tsx');
          const {CompanyScrollLayout} = await import('/src/components/my-business/company-scroll-layout.tsx');
          const h = React.createElement;
          const host = document.createElement('div');
          host.id = 'card-size-lock-fixture';
          host.style.cssText = 'position:fixed;inset:0;z-index:10000;overflow:auto;background:#f8fafc;padding:16px;';
          document.body.append(host);
          const cover = children => h('div', null, children);
          const more = h('div', {style: {minHeight: '180px'}}, 'Additional details for the open state, with enough content to exercise the expanded card.');
          const card = (key, props = {}) => h(StandardBrowseCard, {
            key, title: 'PS-1043 · ' + (props.title || 'A normal company'), refNo: 'PS-1043',
            description: props.description || 'A concise company description.',
            cover, figures: [{label: 'Revenue', value: 'THB 10M – 20M'}, {label: 'Deal type', value: 'Full acquisition'}],
            fit: {label: 'Asking price', value: 'THB 20M – 30M'}, textRow: {label: 'Sector', value: 'Technology'},
            more, onOpen: () => {}, ...props,
          });
          const tabbed = (key, props = {}) => h(FavViewCard, {
            key, listingRef: 'PS-1043', listingId: 'fixture-' + key, side: 'seller', hasPrivate: false,
            view: 'public', open: false, onView: () => {}, ndaTabs: true,
            publicBody: card('public-' + key, props), ...props,
          });
          function Fixture() {
            const {setLanguage} = useTranslation();
            const [selected, setSelected] = React.useState(false);
            return h('div', {className: 'space-y-8'},
              h('div', {className: 'flex gap-2'},
                h('button', {type: 'button', onClick: () => setLanguage('en')}, 'EN'),
                h('button', {type: 'button', onClick: () => setLanguage('th')}, 'TH')),
              h('section', {id: 'fixture-grid'},
                h('h2', null, 'Grid'),
                h('div', {className: 'standard-card-grid'},
                  card('short'),
                  card('long-title', {title: 'A two-line company name that wraps onto the second line', description: 'A longer description that keeps the fixed text block stable across cards and languages.'}),
                  card('selected', {selected: true}),
                  card('opened', {viewed: '2026-12-31'}),
                  tabbed('tabbed'),
                  h(StandardCardOwnerExtras.Provider, {value: {footer: h('button', {type: 'button', className: 'control-assign-button', 'data-client-action': 'fixture'}, 'Assign to client')}},
                    card('black', {sealed: {label: 'Investor pre-screening'}, description: 'A sealed investor pre-screening card with a client action.'})),
                  h(StandardCardOwnerExtras.Provider, {value: {footer: h('button', {type: 'button', className: 'control-assign-button', 'data-client-action': 'fixture-remove'}, 'Remove from portfolio')}},
                    card('remove', {sealed: {label: 'Investor pre-screening'}, description: 'A sealed investor pre-screening card with a remove action.'})))),
              h('section', {id: 'fixture-split'},
                h('h2', null, 'Split'),
                h(CompanyScrollLayout, {mode: 'split', listLabel: 'Cards', panelLabel: 'Details', listClassName: 'standard-card-list',
                  list: h('div', {className: 'space-y-4'}, tabbed('split'), card('split-plain')), panel: h('div', null, 'Details')})),
              h('section', {id: 'fixture-profiles'},
                h('h2', null, 'Profiles'),
                h(CompanyScrollLayout, {mode: 'profiles', listLabel: 'Cards', panelLabel: 'Details', listClassName: 'standard-card-list',
                  list: h('div', {className: 'space-y-4'}, card('profiles'), tabbed('profiles-tabs')), panel: h('div', null, 'Details')})),
            );
          }
          createRoot(host).render(h(LanguageProvider, null, h(Fixture)));
        }""")
        fixture = page.locator('#card-size-lock-fixture')
        await expect(fixture.locator('#fixture-grid article[data-standard-card]').first).to_be_visible()
        results = []
        for width in [1280, 1440, 1669]:
            await page.set_viewport_size({'width': width, 'height': 1800})
            for lang in ['en', 'th']:
                await fixture.get_by_role('button', name=lang.upper(), exact=True).click()
                await expect(fixture.locator('#fixture-grid article[data-standard-card]').first).to_be_visible()
                for section in ['fixture-grid', 'fixture-split', 'fixture-profiles']:
                    values = await fixture.locator('#' + section).evaluate("""section => {
                      const cards = [...section.querySelectorAll('article[data-standard-card]')].filter(e => e.getBoundingClientRect().width > 0);
                      const rect = e => { const r = e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; };
                      const grid = section.querySelector('.standard-card-grid');
                      const layout = section.querySelector('.company-scroll-layout');
                      return {cards: cards.map(rect), classes: cards.map(e => e.className), hosts: cards.map(e => rect(e.closest('.standard-nda-tabs,.discovery-listing,.standard-card-frame') || e)), grid: grid ? {rect:rect(grid), columns:getComputedStyle(grid).gridTemplateColumns} : null,
                        layout: layout ? {rect:rect(layout), columns:getComputedStyle(layout).gridTemplateColumns} : null,
                        tabs: [...section.querySelectorAll('[data-card-tabs]')].map(rect)};
                    }""")
                    results.append({'width': width, 'language': lang, 'section': section, **values})
                    cards = values['cards']
                    hosts = values['hosts']
                    assert len(cards) == len(hosts), values
                    assert all(abs(card['h'] - 452) < 0.1 for card in cards), values
                    if section == 'fixture-grid':
                        columns = [float(x.removesuffix('px')) for x in values['grid']['columns'].split()]
                        assert len(columns) == 3, values
                        assert max(columns) - min(columns) < 0.05, values
                        assert max(host['w'] for host in hosts) - min(host['w'] for host in hosts) < 0.05, values
                        assert all(abs(host['h'] - (512 if index == 4 else 452)) < 0.1 for index, host in enumerate(hosts)), values
                        assert 'standard-card-selected' in values['classes'][2], values
                        assert 'standard-card-viewed' in values['classes'][3], values
                    else:
                        assert values['layout']['columns'].startswith('416px '), values
                        assert all(abs(host['w'] - 375) < 0.1 for host in hosts), values
                        assert all(abs(host['h'] - (512 if host['h'] > 452 else 452)) < 0.1 for host in hosts), values
        black = fixture.locator('#fixture-grid article[data-standard-card]').filter(has_text='Assign to client')
        await expect(black.locator('.er-prescreening-crown')).to_be_visible()
        await expect(black.locator('[data-client-action="fixture"]')).to_be_visible()
        remove = fixture.locator('#fixture-grid article[data-standard-card]').filter(has_text='Remove from portfolio')
        await expect(remove.locator('.er-prescreening-crown')).to_be_visible()
        await expect(remove.locator('[data-client-action="fixture-remove"]')).to_be_visible()
        await fixture.get_by_role('button', name='EN', exact=True).click()
        plain = fixture.locator('#fixture-grid article[data-standard-card]').first
        await plain.get_by_role('button', name='Show more', exact=True).click()
        await expect(plain.get_by_role('button', name='Show less', exact=True)).to_have_attribute('aria-expanded', 'true')
        open_height = await plain.evaluate('(e) => e.getBoundingClientRect().height')
        assert open_height > 452, open_height
        await plain.get_by_role('button', name='Show less', exact=True).click()
        await expect(plain.get_by_role('button', name='Show more', exact=True)).to_have_attribute('aria-expanded', 'false')
        closed_height = await plain.evaluate('(e) => e.getBoundingClientRect().height')
        assert abs(closed_height - 452) < 0.1, closed_height
        assert not errors, errors
        (OUT / 'results.json').write_text(json.dumps(results, ensure_ascii=False, indent=2))
        print(f'PASS: {len(results)} rendered measurements; open state {open_height}px -> {closed_height}px')
        await browser.close()

asyncio.run(main())
