"""Render public, crawlable examples directly from the validated vote snapshot."""
from collections import Counter, defaultdict
from html import escape
from urllib.parse import urlencode


def member_pages(data, featured):
    """One record per person and session. Newest appearance supplies the display riding."""
    named = {(r["session"], r["member"]): r for r in featured if "member" in r}
    pages = {}
    for vote in data["votes"]:
        session = vote["session"]
        for group in vote["roll"]:
            for i in group:
                member, name, riding, province, _ = data["profiles"][i]
                key = session, member
                if key in pages:
                    continue
                record = named.get(key, dict(session=session, member=member,
                    slug=f"mp-{member}-{session}", title=f"How {name} voted · {riding} · {session}"))
                pages[key] = dict(record, name=name, riding=riding, province=province)
    return sorted(pages.values(), key=lambda r: (r["province"], r["riding"], r["name"], r["session"]))


def riding_links(members):
    """Use published record slugs and the same House session as each comparison."""
    groups = defaultdict(list)
    for member in members:
        groups[member["session"], member["province"]].append(member)
    links = {}
    for (session, province), group in groups.items():
        group.sort(key=lambda r: (r["riding"].casefold(), r["name"].casefold(), r["member"]))
        for i, member in enumerate(group):
            items = []
            for other in group[max(0, i-1):i] + group[i+1:i+2]:
                query = urlencode(dict(mp=member["member"], compare=other["member"], session=session))
                name = escape(other["name"])
                label = escape(other["riding"]) + " · " + name
                items.append(f'<li><a href="../{escape(other["slug"])}/">{label}</a> · '
                             f'<a href="../../#{escape(query)}">Compare votes with {name}</a></li>')
            if items:
                links[member["slug"]] = (
                    f'<nav class="riding-links" aria-label="Other MPs by riding"><h2>More voting records in {escape(province)}</h2>'
                    f'<p>Session {escape(session)} · Alphabetical by riding</p><ul>{"".join(items)}</ul></nav>')
    return links


def profile_links(record, selected, total):
    if "member" not in record:
        return ""
    params = urlencode({k:record[k] for k in ("name","riding")})
    bars = []
    for label in ("Yea","Nay","Paired","No entry"):
        count = total-len(selected) if label=="No entry" else sum(label in choice for _,choice in selected)
        query = urlencode(dict(mp=record["member"], vote=label, session=record["session"]))
        text = f'<a href="../../#{escape(query)}">{label}</a>' if count else label
        bars.append(f'<div><span>{text}</span><span class="track"><i style="width:{100*count/total:.3f}%"></i></span><b>{count}</b></div>')
    return (f'<section class="score"><h2>What the House recorded</h2>'
            f'<p>Each full bar represents all {total} questions in session {escape(record["session"])}. '
            'Choose a label to explore that response in this session. Paired MPs arrange to sit out a vote. The House sometimes flags a pairing alongside a vote. A missing entry alone cannot establish attendance.</p>'
            + ''.join(bars) + '</section>'
            + f'<p><a href="https://coolcode.ca/memberledger/?{escape(params)}">Search this MP’s expenses in Member Ledger</a>'
              ' · <a href="../">Browse MPs by riding</a></p>')


def house_url(vote):
    return f"https://www.ourcommons.ca/members/en/votes/{vote['session'].replace('-', '/')}/{vote['number']}"


def entry(v, choice=''):
    yea, nay, _ = v["totals"]
    split = ('<small class="split-key">Yea (solid) and nay (striped) · Pairings counted separately</small>'
             f'<div class="split" aria-hidden="true" style="--yea:{100*yea/(yea+nay):.3f}%"></div>'
             if yea+nay else "")
    verdict = f'<p class="member-vote">MP’s entry · {escape(choice)}</p>' if choice else ''
    return (f'<article><p class="byline">{escape(v["date"])} · Division {v["number"]} · Session {escape(v["session"])}</p>'
            f'<h3>{escape(v["subject"])}</h3>{verdict}<p class="tally">House result · {escape(v["outcome"])} · '
            f'{v["totals"][0]} yea · {v["totals"][1]} nay · {v["totals"][2]} paired</p>{split}'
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
        query = urlencode({'q': bill, 'session': session})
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
        name = record.get('name') or data['profiles'][min(indexes)][1]
        missing = len(votes) - len(selected)
        summary = (f'In House session {session}, {name} appears in {len(selected)} of {len(votes)} recorded divisions '
                   f'from {votes[-1]["date"]} to {votes[0]["date"]}. The House lists {counts["Yea"]} yea, '
                   f'{counts["Nay"]} nay and {counts["Paired"]} paired entries.'
                   + (f' {missing} divisions have no entry for this MP.' if missing else ''))
        query = urlencode({'mp': member, 'session': session})
    return summary, query, selected


def record_html(record, data, status, related=""):
    description, query, selected = example(record, data)
    cards = ''.join(entry(v,choice) for v,choice in selected[:12])
    profile = profile_links(record, selected, sum(v["session"] == record["session"] for v in data["votes"]))
    section = 'Recorded divisions' if len(selected) <= 12 else 'Latest 12 matching divisions'
    return f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="{{{{DESCRIPTION}}}}"><title>{{{{TITLE}}}} · CoolCode</title><link rel="icon" type="image/svg+xml" href="{{{{ASSET_PREFIX}}}}division.svg"><meta name="theme-color" content="#103c35"><link rel="stylesheet" href="{{{{ASSET_PREFIX}}}}style.css?v=division">{{{{VISIT_COUNTER}}}}</head>
<body data-tool-id="{{{{TOOL_ID}}}}"><a class="skip" href="#main">Skip to content</a><header><a href="../../">← Vote Record</a><a href="{{{{SOURCE_URL}}}}">Source code</a></header>
<main id="main"><div class="intro"><p class="eyebrow">House of Commons voting record</p><h1>{{{{TITLE}}}}</h1><p class="summary">{escape(description)}</p>{{{{COMMITMENTS}}}}</div>
{profile}{related}<section><h2>{section}</h2><p>{snapshot_line(data,status)}</p><p><a href="../../#{escape(query)}">Open this search in Vote Record</a></p>{cards}</section>
<section class="guide"><h2>About this record</h2><p>Each entry links to the official division. A yea or nay applies to the question as worded, which may be an amendment or a procedural motion. Pairing is a separate flag and can accompany a vote in the House files. A missing entry does not establish absence or abstention.</p>
<p><a href="https://coolcode.ca/civiclookup/">Find an MP by riding</a> · <a href="https://coolcode.ca/billclock/">Trace a bill’s stages</a> · <a href="https://coolcode.ca/ask/#recorded-votes">Ask the Record</a></p></section></main>
<footer>Unofficial · <a href="https://www.ourcommons.ca/en/open-data">House open data</a> · <a href="https://www.ourcommons.ca/en/important-notices">Reproduction terms</a> · {{{{ISSUE_LINK}}}}</footer></body></html>'''


def directory_html(records, data, status, members):
    regions = {}
    for row in members:
        label = escape(f'{row["riding"]} · {row["name"]} · {row["session"]}')
        regions.setdefault(row["province"], []).append(f'<li><a href="./{row["slug"]}/">{label}</a></li>')
    directory = ''.join(f'<details><summary>{escape(region)} ({len(links)})</summary><ul>{"".join(links)}</ul></details>'
                        for region, links in regions.items())
    cards = []
    for record in records:
        summary, _, _ = example(record,data)
        cards.append(f'<article><h2><a href="./{record["slug"]}/">{escape(record["title"])}</a></h2><p>{escape(summary)}</p></article>')
    return f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="{{{{DESCRIPTION}}}}"><title>{{{{TITLE}}}} · CoolCode</title><link rel="icon" type="image/svg+xml" href="{{{{ASSET_PREFIX}}}}division.svg"><meta name="theme-color" content="#103c35"><link rel="stylesheet" href="{{{{ASSET_PREFIX}}}}style.css?v=division">{{{{VISIT_COUNTER}}}}</head>
<body data-tool-id="{{{{TOOL_ID}}}}"><header><a href="../">← Vote Record</a><a href="{{{{SOURCE_URL}}}}">Source code</a></header>
<main><div class="intro"><p class="eyebrow">House of Commons of Canada</p><h1>{{{{TITLE}}}}</h1><p class="summary">{{{{DESCRIPTION}}}}</p>{{{{COMMITMENTS}}}}</div>
<p>{snapshot_line(data,status)}</p><section id="members"><h2>Browse MPs by province and riding</h2><p>Each link covers one MP in one parliamentary session. Ridings come from the member’s latest entry in that session. Former MPs can appear here.</p>{directory}</section><h2>Featured records</h2>{''.join(cards)}<p><a href="../">Search all members and motions</a></p></main>
<footer>Unofficial · <a href="https://www.ourcommons.ca/members/en/votes">Original House divisions</a> · {{{{ISSUE_LINK}}}}</footer></body></html>'''
