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
            page.set_viewport_size({'width':1280,'height':900})
            page.screenshot(path=str(shots/'desktop.png'))
            assert not errors,errors
            browser.close()
        print('Verified the mobile MP lookup, motion search, recorded votes, saved result and canonical project path')
    finally:
        server.shutdown()
