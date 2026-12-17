from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from election_map import SOURCE, TABLES, extract


class ElectionMap(unittest.TestCase):
    def test_checked_edition_candidate_order_and_turnout(self):
        row = dict(name='Example', province='Province', candidates=[['A','One',351],['B','Two',302]],
                   valid=653, rejected=3, electors=1000, turnout=65.6)
        doc = dict(election='2025-04-28', districts={str(i): row for i in range(10000,10343)},
                   sources=[dict(url=SOURCE.format(k),sha256=v) for k,v in TABLES.items()])
        self.assertEqual(extract(doc)[0], ['10000','Example','Province',49,65.6])
        for wrong in [dict(turnout=65.3),dict(valid=651),dict(candidates=row['candidates'][::-1])]:
            doc['districts']['10000'] = dict(row, **wrong)
            with self.assertRaises(ValueError):
                extract(doc)
        doc['districts']['10000'] = row
        for wrong in [dict(sources=[]), dict(election='2021-09-20'), dict(districts={})]:
            with self.assertRaises(ValueError):
                extract(dict(doc, **wrong))
