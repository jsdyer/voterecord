#!/usr/bin/env python3
"""Collect recorded divisions and their voting lists from the House's public XML."""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
import time
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://www.ourcommons.ca/members/en/votes'
KINDS = ('Yea', 'Nay', 'Paired')
COUNT_FIELDS = ('Yeas', 'Nays', 'Paired')


def get_xml(url):
    for attempt in range(3):
        try:
            req = Request(url, headers={'User-Agent': 'CoolCode-VoteRecord/1.0 (+https://coolcode.ca/voterecord/)'})
            with urlopen(req, timeout=45) as response:
                return ET.fromstring(response.read())
        except (OSError, ET.ParseError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def text(row, field):
    value = row.findtext(field)
    if not value or not value.strip():
        raise ValueError(f'Missing {field}')
    return value.strip()


def identity(row):
    return (f"{int(text(row, 'ParliamentNumber'))}-{int(text(row, 'SessionNumber'))}",
            int(text(row, 'DecisionDivisionNumber')))


def parse_summary(root, session):
    if root.tag != 'ArrayOfVote' or not len(root):
        raise ValueError(f'Empty or invalid vote index for {session}')
    votes = {}
    for row in root:
        sid, number = identity(row)
        if sid != session or number in votes or number <= 0:
            raise ValueError(f'Division identity mismatch in {session}')
        totals = [int(text(row, 'DecisionDivisionNumberOf' + f)) for f in COUNT_FIELDS]
        votes[number] = dict(session=sid, number=number, date=text(row, 'DecisionEventDateTime')[:10],
                             subject=text(row, 'DecisionDivisionSubject'), outcome=text(row, 'DecisionResultName'),
                             bill=(row.findtext('BillNumberCode') or '').strip(), totals=totals)
    return votes


def read_participants(root, vote):
    if root.tag != 'ArrayOfVoteParticipant':
        raise ValueError('Unexpected roll-call file')
    participants, counts, people = [], Counter(), set()
    for row in root:
        member = int(text(row, 'PersonId'))
        choice = text(row, 'VoteValueName')
        if identity(row) != (vote['session'], vote['number']) or member in people or choice not in KINDS:
            raise ValueError('Invalid division, duplicate participant, or unknown vote value')
        if text(row,'DecisionEventDateTime')[:10] != vote['date']:
            raise ValueError('Mismatched division date')
        people.add(member)
        labels = tuple(k for k in KINDS if text(row, 'IsVote' + k) == 'true')
        if choice not in labels or ('Yea' in labels and 'Nay' in labels):
            raise ValueError('Inconsistent participant flags')
        counts.update(labels)
        name = text(row, 'PersonOfficialFirstName') + ' ' + text(row, 'PersonOfficialLastName')
        profile = (member, name, text(row, 'ConstituencyName'), text(row, 'ConstituencyProvinceTerritoryName'),
                   text(row, 'CaucusShortName'))
        participants.append((profile, labels))
    if [counts[k] for k in KINDS] != vote['totals'] or not participants:
        raise ValueError(f"Roll call disagrees with published tally in {vote['session']} #{vote['number']}")
    return participants


def atomic_json(path, document):
    with NamedTemporaryFile(mode='w', dir=path.parent, encoding='utf-8', delete=False) as stream:
        json.dump(document, stream, separators=(',', ':'), ensure_ascii=False)
        stream.write('\n')
    Path(stream.name).replace(path)


def refresh(cache=None):
    data = ROOT / 'web/data'
    path = data / 'divisions.json'
    old = json.loads(path.read_text()) if path.exists() else {'profiles': [], 'votes': []}
    profiles = old['profiles'].copy()
    indexes = {tuple(p): i for i,p in enumerate(profiles)}
    saved = {(v['session'],v['number']):v for v in old['votes']}
    config = json.loads((ROOT / 'config/coverage.json').read_text())
    sessions = list(dict.fromkeys([*config['sessions'], *(v['session'] for v in old['votes'])]))
    window = int(config['recheck_recent'])
    if not sessions or window < 1:
        raise ValueError('Configure a session and a positive correction window')
    for session in sessions:
        if not re.fullmatch(r'[1-9]\d*-[1-9]\d*', session):
            raise ValueError('Use a Parliament-session number such as 45-1')
        items = parse_summary(get_xml(f'{BASE}/xml?parlSession={session}'), session)
        if any(n not in items for s,n in saved if s == session):
            raise ValueError(f'Upstream index lost saved divisions for {session}')
        recent = set(sorted(items, reverse=True)[:window])
        todo = []
        for n,v in items.items():
            old_vote = saved.get((session,n), {})
            if n in recent or not all(old_vote.get(k)==value for k,value in v.items()):
                todo.append(v)

        def collect(v):
            number = v['number']
            f = cache / f'{session}-{number}.xml' if cache else None
            if f and f.exists():
                xml = ET.parse(f).getroot()
            else:
                xml = get_xml(f"{BASE}/{session.replace('-', '/')}/{number}/xml")
            return v, read_participants(xml,v)

        with ThreadPoolExecutor(max_workers=4) as pool:
            for v, rows in pool.map(collect, sorted(todo, key=lambda vote: vote['number'])):
                choices = {k:[] for k in KINDS}
                for profile, labels in rows:
                    if profile not in indexes:
                        indexes[profile] = len(profiles)
                        profiles.append(list(profile))
                    for label in labels:
                        choices[label].append(indexes[profile])
                v['roll'] = [choices[k] for k in KINDS]
                saved[session,v['number']] = v

    votes = sorted(saved.values(), key=lambda v: (v['date'], *map(int, v['session'].split('-')), v['number']), reverse=True)
    atomic_json(path, {'profiles':profiles,'votes':votes})
    counts = sum(len(set().union(*v['roll'])) for v in votes)
    atomic_json(data / 'status.json', {'checked_at':datetime.now(timezone.utc).isoformat(timespec='seconds'),
                'latest_vote_date':votes[0]['date'],'vote_count':len(votes),'participant_entries':counts,
                'unique_members':len({p[0] for p in profiles}),'sessions':sessions})
    print(f"Verified {len(votes)} divisions and {counts:,} participant entries")


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, help='Optional directory of original per-division XML files')
    refresh(parser.parse_args().cache)
