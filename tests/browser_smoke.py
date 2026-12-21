"""Open the built tool at its project subpath and exercise search on mobile."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass


with tempfile.TemporaryDirectory() as temp:
    shutil.copytree(ROOT/'dist',Path(temp)/'voterecord')
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=temp))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        base=f'http://127.0.0.1:{server.server_port}/voterecord/'
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None)
            page=browser.new_page(viewport={'width':390,'height':844})
            errors=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(base)
            expect(page.locator('#district')).to_be_enabled()
            for i, tally in enumerate(['164 yea · 164 nay', '170 yea · 168 nay', '337 yea · 0 nay']):
                page.locator('.finds a').nth(i).click()
                # Hash navigation updates the roll call after the click returns.
                expect(page.locator('#matches .tally')).to_have_count(1)
                expect(page.locator('#matches .tally')).to_contain_text(tally)
                expect(page.locator('#matches details[open] input')).to_be_visible()
            page.goto(base)
            expect(page.locator('#district')).to_be_enabled()
            assert page.locator('#member-search').bounding_box()['y'] < 844
            page.locator('[data-mp="105811"]').click()
            expect(page.locator('#district')).to_have_value('105811')
            assert page.locator('#expenses a[href$="/hansardlines/#mp=105811"]').count()==1
            assert 'memberledger/?name=Tako+Van+Popta' in page.locator('#expenses a').first.get_attribute('href')
            page.goto(base+'results/tako-van-popta-votes/')
            compare = page.locator('.riding-links a[href*="compare="]').first
            paired = compare.get_attribute("href").split("compare=")[1].split("&")[0]
            compare.click()
            expect(page.locator("#district")).to_have_value("105811")
            expect(page.locator("#partner")).to_have_value(paired)
            expect(page.locator("#compare")).to_be_checked()
            page.goto(base+'results/tako-van-popta-votes/')
            page.locator('.score a',has_text='Nay').click()
            expect(page.locator('#matches article').first).to_contain_text('Tako Van Popta · Nay')
            page.locator('#clear').click()
            page.locator('#member-search').fill('Halifax West')
            expect(page.locator('#district option:checked')).to_contain_text('Lena Metlege Diab')
            page.locator('#motion').fill('C-5')
            expect(page.locator('#matches article').first).to_contain_text('C-5')
            expect(page.locator('#matches article').first).to_contain_text('Selected member')
            page.locator('summary').first.click()
            expect(page.locator('.roll ul').first).to_be_visible()
            roll = page.locator('.roll').first
            roll.locator('input').fill('no such member')
            expect(roll.get_by_role('status')).to_contain_text('No matching entry')
            roll.locator('input').fill('diab')
            expect(roll.locator('li:visible').first).to_contain_text('Diab')
            assert page.locator('.split').count()
            page.locator('#motion').fill('no such motion <img>')
            expect(page.locator('#status')).to_contain_text('No matching')
            page.locator('#clear').click()
            expect(page.locator('#district')).to_have_value('')
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            page.goto(base+"#district=12006&session=45-1")
            expect(page.locator("#district")).to_have_value("122428")
            expect(page.locator("#elections")).to_contain_text("72.6% turnout")
            expect(page.locator('#elections a[href$="/civiclookup/#riding=12006"]')).to_be_visible()
            expect(page.locator('#elections a[href$="/ballothistory/boundaries/?id=12006"]')).to_be_visible()
            page.goto(base+"#district=48002&session=45-1")
            expect(page.locator("#context")).to_contain_text("2 MPs appear")
            expect(page.locator("#district")).to_have_value("")
            page.goto(base+"#district=24073&session=45-1")
            expect(page.locator("#elections")).to_contain_text("annulled")
            page.goto(base+"#district=12006&session=44-1")
            expect(page.locator("#context")).to_contain_text("This link needs")
            expect(page.locator("#elections")).to_be_hidden()
            expect(page.locator("#matches article")).to_have_count(0)
            page.goto(base+"#riding=Halifax&province=Nova+Scotia")
            expect(page.locator("#district")).to_have_value("122428")
            page.get_by_role("button",name="C-5",exact=True).click()
            page.locator("#breakdown button").nth(1).click()
            assert "mp=122428&q=C-5&vote=Yea" in page.url
            page.reload()
            expect(page.locator("#breakdown button").nth(1)).to_have_attribute("aria-pressed","true")
            page.goto(base+"#mp=invalid")
            expect(page.locator("#matches article")).to_have_count(0)
            page.goto(base+"#riding=Battle+River—Crowfoot&province=Alberta")
            expect(page.locator("#status")).to_contain_text("Choose a matching MP")
            page.locator("#clear").click()
            shots=ROOT/'browser-checks';shots.mkdir(exist_ok=True)
            page.screenshot(path=str(shots/'mobile.png'))
            page.goto(base+'results/bill-c5-building-canada-act-votes/')
            expect(page.locator('h1')).to_contain_text('Bill C-5')
            page.get_by_text('Open this search in Vote Record').click()
            expect(page.locator('#motion')).to_have_value('C-5')
            expect(page.locator('#session')).to_have_value('45-1')
            expect(page.locator('#bill-scope')).to_contain_text('13 with this House bill code')
            expect(page.locator('#bill-scope')).to_contain_text('Include related procedural votes (2 title matches)')
            expect(page.locator('#status')).to_contain_text('8 of 13')
            page.locator('#more').click()
            expect(page.locator('#matches article')).to_have_count(13)
            page.locator('#member-search').fill('Van Popta')
            page.locator('#compare').check()
            page.locator('#second-search').fill('Miedema')
            expect(page.locator('#agreement')).to_have_text('Agreed on 10 of 13 joint votes')
            for mp in ('105811','122428'):
                assert page.locator(f'#pair-links a[href="https://coolcode.ca/hansardlines/#mp={mp}&bill=C-5&session=45-1"]').count()==1
            page.locator('#comparison').screenshot(path=str(shots/'comparison-mobile.png'))
            page.get_by_role('button',name='Disagreements · 3').click()
            page.reload()
            expect(page.locator('#matches article')).to_have_count(3)
            expect(page.locator('#matches .motion-kind')).to_have_text(['Report-stage amendment · Disagreed']*3)
            assert [a.get_attribute('href').split('/')[-1] for a in page.get_by_text('Official House division',exact=True).all()]==['29','25','24']
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            page.get_by_role('button',name='All · 13').click()
            page.locator('#related').check()
            expect(page.locator('#agreement')).to_have_text('Agreed on 12 of 15 joint votes')
            page.locator('#stage').select_option('Related procedure')
            page.reload()
            expect(page.locator('#matches article')).to_have_count(2)
            expect(page.locator('#related')).to_be_checked()
            page.locator('#related').uncheck()
            page.locator('#stage').select_option('Third reading')
            expect(page.locator('#matches .side-by-side strong')).to_have_text(['Yea']*4)
            page.locator('#second-search').fill('Van Popta')
            expect(page.locator('#status')).to_contain_text('two different MPs')
            expect(page.locator('#matches article')).to_have_count(0)
            page.locator('#clear').click()
            page.set_viewport_size({'width':1280,'height':900})
            page.locator('#compare-example').click()
            expect(page.locator('#agreement')).to_have_text('Agreed on 10 of 13 joint votes')
            page.screenshot(path=str(shots/'desktop.png'))
            page.locator('#motion').fill('budget')
            expect(page.locator('#district')).to_have_value('105811')
            expect(page.locator('#partner')).to_have_value('122428')
            expect(page.locator('#matches article').first).to_contain_text('budget',ignore_case=True)
            page.goto(base+'#mp=105811&compare=122428&session=45-1&result=excluded')
            expect(page.locator('#matches .side-by-side strong',has_text='Paired').first).to_be_visible()
            page.goto(base+'#q=C-5&session=999-9')
            expect(page.locator('#status')).to_contain_text('No matching divisions')
            for width in (390, 1280):
                page.set_viewport_size({"width":width,"height":900})
                page.goto(base + "#you-be-the-mp")
                page.reload()
                bench = page.locator("#you-be-the-mp")
                expect(bench.locator("#bench-question")).to_contain_text("inquiry")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.screenshot(path=str(shots/f"bench-{width}.png"))
                bench.locator("#bench-language").click()
                expect(bench.locator("#bench-question")).to_contain_text("enquête")
                bench.get_by_role("button",name="Contre",exact=True).click()
                bench.get_by_role("button",name="← Retour").click()
                bench.locator("#bench-language").click()
                for division, choice in zip((94,50,25,33,34),("Yea","Nay","Skip","Yea","Nay")):
                    expect(bench.locator("#bench-sources a").last).to_have_attribute(
                        "href",f"https://www.ourcommons.ca/members/en/votes/45/1/{division}")
                    expect(bench.locator("#bench-review")).to_be_hidden()
                    expect(bench.locator("article")).to_have_count(0)
                    assert "Liberal" not in bench.inner_text() and "Conservative" not in bench.inner_text()
                    bench.get_by_role("button",name=choice,exact=True).click()
                expect(bench.locator("#bench-score")).to_contain_text("3 of 4")
                expect(bench.locator("article")).to_have_count(5)
                first = bench.locator("article").first
                expect(first).to_contain_text("Speaker")
                expect(first).to_contain_text("164 yea")
                expect(bench.locator("article").nth(2)).to_contain_text("Skipped")
                expect(bench.locator("article").last).to_contain_text("Third reading, part 2")
                bench.locator("#bench-search").fill("Miedema")
                expect(bench.locator("#bench-score")).to_contain_text("1 of 4")
                expect(first).to_contain_text("Halifax · Liberal")
                assert page.url == base + "#you-be-the-mp"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                first.screenshot(path=str(shots/f"bench-reveal-{width}.png"))
                bench.locator("#bench-search").fill("Anand")
                expect(bench.locator("#bench-score")).to_contain_text("Choose a matching MP")
                bench.locator("#bench-member").select_option("96081")
                expect(first).to_contain_text("Paired")
                bench.locator("#bench-search").fill("Bill Blair")
                expect(first).to_contain_text("No entry")
                bench.locator("#bench-search").fill("<img>")
                expect(bench.locator("#bench-score")).to_contain_text("No matches")
                bench.locator("#bench-restart").click()
                expect(bench.locator("#bench-step")).to_have_text("Question 1 of 5")
                bench.get_by_role("button",name="Yea",exact=True).click()
                page.reload()
                expect(bench.locator("#bench-step")).to_have_text("Question 1 of 5")
                bench.locator("#bench-start").click()
                expect(bench.locator("#bench-body")).to_be_hidden()
            assert not errors,errors
            browser.close()
        print('Verified the mobile MP lookup, motion search, recorded votes, saved result and canonical project path')
    finally:
        server.shutdown()
