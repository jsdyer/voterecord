import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from xml.etree import ElementTree as ET
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build import ROOT, build
from refresh import read_participants
from records import example, riding_links


class RecordTests(unittest.TestCase):
    def test_links_follow_riding_order_in_one_session_and_province(self):
        members = [dict(member=i, name="Name & Co", slug=f"saved-{i}", riding=riding,
                        session=session, province=province)
                   for i, (riding, session, province) in enumerate([
                       ("B", "45-1", "BC"), ("A", "45-1", "BC"), ("C", "45-1", "BC"),
                       ("A", "44-1", "BC"), ("A", "45-1", "ON")], 1)]
        links = riding_links(members)
        self.assertEqual(set(links), {"saved-1", "saved-2", "saved-3"})
        middle = links["saved-1"]
        self.assertIn('href="../saved-2/"', middle)
        self.assertIn('#mp=1&amp;compare=3&amp;session=45-1', middle)
        self.assertIn("Name &amp; Co", middle)
        self.assertNotIn("compare=1", middle)
        self.assertNotIn("saved-4", middle)
        self.assertNotIn("saved-5", middle)

    def test_source_matches_each_of_three_categories_and_unique_entries(self):
        data=json.loads((ROOT/'web/data/divisions.json').read_text())
        status=json.loads((ROOT/'web/data/status.json').read_text())
        for vote in data['votes']:
            self.assertEqual(list(map(len,vote['roll'])),vote['totals'])
            self.assertFalse(set(vote['roll'][0]) & set(vote['roll'][1]))
            for group in vote['roll']:
                self.assertEqual(len(group),len(set(data['profiles'][i][0] for i in group)))
        self.assertEqual(status['participant_entries'],sum(len(set().union(*v['roll'])) for v in data['votes']))
        self.assertEqual(len(data['votes']),status['vote_count'])

    def test_refuse_empty_roll_or_wrong_identity(self):
        vote={'session':'45-1','number':1,'date':'2026-01-01','totals':[1,0,0]}
        for doc in ['<ArrayOfVoteParticipant/>','<html/>']:
            with self.assertRaises(ValueError): read_participants(ET.fromstring(doc),vote)

    def test_adding_example_builds_canonical_summary_with_sources(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            for name in ('web','config'): shutil.copytree(ROOT/name,root/name)
            for name in ('tool.json','README.md'): shutil.copyfile(ROOT/name,root/name)
            path=root/'config/coverage.json';cfg=json.loads(path.read_text())
            raw=json.loads((root/'web/data/divisions.json').read_text())
            extra=dict(slug='another-member',title='Another record',session='45-1',member=raw['profiles'][0][0])
            cfg['examples'].append(extra);path.write_text(json.dumps(cfg))
            build(root)
            self.assertEqual(json.loads((root/'dist/data/members.json').read_text()), {'profiles':raw['profiles']})
            pages=list((root/'dist/results').glob('*/index.html'))
            keys={(raw['profiles'][i][0],v['session']) for v in raw['votes'] for roll in v['roll'] for i in roll}
            self.assertGreaterEqual(len(pages),len(keys))
            tako=(root/'dist/results/tako-van-popta-votes/index.html').read_text()
            self.assertIn('memberledger/?name=Tako+Van+Popta&amp;riding=Langley+Township',tako)
            self.assertIn('#mp=105811&amp;vote=Nay&amp;session=45-1',tako)
            self.assertIn('#mp=105811&amp;session=45-1',tako)
            self.assertIn('class="riding-links"',tako)
            self.assertIn('#mp=105811&amp;compare=',tako)
            bill=(root/'dist/results/bill-c5-building-canada-act-votes/index.html').read_text()
            self.assertIn('#q=C-5&amp;session=45-1',bill)
            home=(root/'dist/index.html').read_text()
            self.assertIn('href="./results/another-member/"',home)
            self.assertIn('rel="canonical" href="https://coolcode.ca/voterecord/"',home)
            page=(root/'dist/results/another-member/index.html').read_text()
            self.assertIn('rel="canonical" href="https://coolcode.ca/voterecord/results/another-member/"',page)
            self.assertIn('Official House division',page)
            self.assertIn('appears in',page)
            self.assertNotIn('{{',page)
            self.assertIn('https://coolcode.ca/voterecord/results/another-member/',(root/'dist/sitemap.xml').read_text())
            self.assertIn('href="./another-member/"',(root/'dist/results/index.html').read_text())
            self.assertEqual(page.count('data-coolcode-commitments'),1)

    def test_member_with_two_source_flags_counts_once_as_a_division(self):
        votes=[dict(session='45-1',number=1,date='2026-01-01',roll=[[0],[],[0]])]
        desc,_,selected=example(dict(session='45-1',member=99),dict(profiles=[[99,'Test Member']],votes=votes))
        self.assertIn('1 of 1',desc)
        self.assertEqual(selected[0][1],'Yea + Paired')


if __name__=='__main__':unittest.main()
