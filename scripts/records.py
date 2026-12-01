"""Render public, crawlable examples directly from the validated vote snapshot."""
from collections import Counter
from html import escape
from urllib.parse import urlencode


def house_url(vote):
    return f"https://www.ourcommons.ca/members/en/votes/{vote['session'].replace('-', '/')}/{vote['number']}"


def entry(v, choice=''):
    verdict = f'<p class="member-vote">Member recorded as {escape(choice)}</p>' if choice else ''
    return (f'<article><p class="byline">{escape(v["date"])} · Division {v["number"]} · Session {escape(v["session"])}</p>'
            f'<h3>{escape(v["subject"])}</h3>{verdict}<p class="tally">{escape(v["outcome"])} · '
            f'{v["totals"][0]} yea · {v["totals"][1]} nay · {v["totals"][2]} paired</p>'
            f'<a href="{house_url(v)}">Official House division</a></article>')


def snapshot_line(data, status):
    votes = data['votes']
    return (f'{len(votes):,} recorded divisions · {escape(votes[-1]["date"])} to {escape(votes[0]["date"])} · '
            f'House files checked {escape(status["checked_at"][:10])} UTC')


def example(record, data):
    session = record['session']
    votes = [v for v in data['votes'] if v['session'] == session]
    if 'bill' in record:
        bill = record['bill']
        selected = [(v,'') for v in votes if v['bill'] == bill]
        outcomes = Counter(v['outcome'] for v,_ in selected)
        total = ', '.join(f'{n} {k.lower()}' for k,n in sorted(outcomes.items()))
        summary = f'The House recorded {len(selected)} divisions on {bill} in session {session}, from {selected[-1][0]["date"]} to {selected[0][0]["date"]} ({total}). Each entry shows the question put to the House and its own tally.'
        query = urlencode({'q':bill})
    else:
        member = record['member']
        indexes = {i for i,profile in enumerate(data['profiles']) if profile[0] == member}
        counts = Counter()
        selected = []
        for v in votes:
            labels = [name for name, roll in zip(('Yea','Nay','Paired'), v['roll'])
                      if any(i in indexes for i in roll)]
            if labels:
                counts.update(labels)
                selected.append((v, ' + '.join(labels)))
        if not selected:
            raise ValueError(f'Example member {member} has no entries')
        name = data['profiles'][next(iter(indexes))][1]
        missing = len(votes) - len(selected)
        summary = (f'In House session {session}, {name} appears in {len(selected)} of {len(votes)} recorded divisions '
                   f'from {votes[-1]["date"]} to {votes[0]["date"]}. The House lists {counts["Yea"]} yea, '
                   f'{counts["Nay"]} nay and {counts["Paired"]} paired entries. The other {missing} divisions have no entry for this MP.')
        query = urlencode({'mp':member})
    return summary, query, selected


def record_html(record, data, status):
    description, query, selected = example(record, data)
    cards = ''.join(entry(v,choice) for v,choice in selected[:12])
    section = 'Recorded divisions' if len(selected) <= 12 else 'Latest 12 matching divisions'
    return f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="{{{{DESCRIPTION}}}}"><title>{{{{TITLE}}}} · CoolCode</title><link rel="stylesheet" href="{{{{ASSET_PREFIX}}}}style.css">{{{{VISIT_COUNTER}}}}</head>
<body data-tool-id="{{{{TOOL_ID}}}}"><a class="skip" href="#main">Skip to content</a><header><a href="../../">← Vote Record</a><a href="{{{{SOURCE_URL}}}}">Source code</a></header>
<main id="main"><div class="intro"><p class="eyebrow">House of Commons voting record</p><h1>{{{{TITLE}}}}</h1><p class="summary">{escape(description)}</p>{{{{COMMITMENTS}}}}</div>
<section><h2>{section}</h2><p>{snapshot_line(data,status)}</p><p><a href="../../#{escape(query)}">Open this search in Vote Record</a></p>{cards}</section>
<section class="guide"><h2>About this record</h2><p>Each entry links to the official division. A yea or nay applies to the question as worded, which may be an amendment or a procedural motion. Pairing is a separate flag and can accompany a vote in the House files. A missing entry does not establish absence or abstention.</p>
<p><a href="https://coolcode.ca/civiclookup/">Find an MP by riding</a> · <a href="https://coolcode.ca/billclock/">Trace a bill’s stages</a> · <a href="https://coolcode.ca/ask/#recorded-votes">Ask the Record</a></p></section></main>
<footer>Unofficial · <a href="https://www.ourcommons.ca/en/open-data">House open data</a> · <a href="https://www.ourcommons.ca/en/important-notices">Reproduction terms</a> · {{{{ISSUE_LINK}}}}</footer></body></html>'''


def directory_html(records, data, status):
    cards = []
    for record in records:
        summary, _, _ = example(record,data)
        cards.append(f'<article><h2><a href="./{record["slug"]}/">{escape(record["title"])}</a></h2><p>{escape(summary)}</p></article>')
    return f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="{{{{DESCRIPTION}}}}"><title>{{{{TITLE}}}} · CoolCode</title><link rel="stylesheet" href="{{{{ASSET_PREFIX}}}}style.css">{{{{VISIT_COUNTER}}}}</head>
<body data-tool-id="{{{{TOOL_ID}}}}"><header><a href="../">← Vote Record</a><a href="{{{{SOURCE_URL}}}}">Source code</a></header>
<main><div class="intro"><p class="eyebrow">House of Commons of Canada</p><h1>{{{{TITLE}}}}</h1><p class="summary">{{{{DESCRIPTION}}}}</p>{{{{COMMITMENTS}}}}</div>
<p>{snapshot_line(data,status)}</p>{''.join(cards)}<p><a href="../">Search all members and motions</a></p></main>
<footer>Unofficial · <a href="https://www.ourcommons.ca/members/en/votes">Original House divisions</a> · {{{{ISSUE_LINK}}}}</footer></body></html>'''
