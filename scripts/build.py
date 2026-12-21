#!/usr/bin/env python3
"""Build a browser tool using Python's standard library; no network required."""
from html import escape
import json
from pathlib import Path
import re
import shutil
import tempfile
from xml.etree import ElementTree
from urllib.parse import urlsplit, urlencode

from search_metadata import add_search_metadata
from records import member_pages, riding_links, directory_html, entry, example, record_html, snapshot_line

ROOT = Path(__file__).resolve().parents[1]
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def metadata(root=ROOT):
    tool = json.loads((root / "tool.json").read_text(encoding="utf-8"))
    required = {"id", "title", "description", "category", "tags", "icon", "url", "source", "hosting", "access", "data_info"}
    if not isinstance(tool, dict) or not required <= set(tool) <= required | {"result_directory", "use_cases"}:
        raise ValueError("tool.json has missing or unknown fields")
    for key in required - {"tags", "data_info"}:
        if not isinstance(tool[key], str) or not tool[key].strip():
            raise ValueError(f"tool.json: {key} must be a nonempty string")
    if not SLUG.fullmatch(tool["id"]) or tool["url"] != f'/{tool["id"]}/' or tool["hosting"] != "project":
        raise ValueError("Use a lowercase tool ID, matching /id/ URL and project hosting")
    if not isinstance(tool["tags"], list) or not all(isinstance(t, str) and t.strip() for t in tool["tags"]):
        raise ValueError("tags must be an array of nonempty strings")
    if tool["access"] != "browser":
        raise ValueError("This starter produces an immediately usable browser tool; use access: browser")
    info = tool["data_info"]
    if (not isinstance(info, dict) or info.get("mode") not in ("snapshot", "live", "local", "reference", "mixed")
            or not isinstance(info.get("detail"), str) or not info["detail"].strip()):
        raise ValueError("Describe the tool's inputs for its homepage card in data_info")
    guide = (root / "README.md").read_text(encoding="utf-8")
    begin, end = "<!-- coolcode:guide -->", "<!-- /coolcode:guide -->"
    if guide.count(begin) != 1 or guide.count(end) != 1 or not guide.partition(begin)[2].partition(end)[0].strip() or guide.index(begin) > guide.index(end):
        raise ValueError("Include a practical README note between the coolcode:guide markers")
    source = urlsplit(tool["source"])
    if source.scheme != "https" or not source.hostname or source.username is not None or any(c.isspace() for c in tool["source"]) or "\\" in tool["source"]:
        raise ValueError("source must be an HTTPS URL without credentials or whitespace")
    return tool


def render_page(page, tool, asset_prefix, datasets=()):
    page = page.replace("{{ASSET_PREFIX}}", asset_prefix)
    for token, key in {"TITLE": "title", "DESCRIPTION": "description", "TOOL_ID": "id", "SOURCE_URL": "source"}.items():
        placeholder = "{{" + token + "}}"
        if placeholder not in page:
            raise ValueError(f"Missing template placeholder: {placeholder}")
        page = page.replace(placeholder, escape(tool[key], quote=True))
    slug = tool["id"]
    on_coolcode = (
        slug != "coolcode-tool-template"
        and tool["source"].rstrip("/") == f"https://github.com/jsdyer/{slug}"
    )
    site_markup = {
        "{{COMMITMENTS}}": ('<p data-coolcode-commitments><small>No CoolCode account · No ads · '
                            '<a href="/about/#our-commitments">How CoolCode works</a></small></p>'),
        "{{VISIT_COUNTER}}": '<script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script>',
        "{{ISSUE_LINK}}": f'<a href="https://coolcode.ca/report/?tool={slug}" referrerpolicy="no-referrer">Report an issue</a>',
    }
    for placeholder, markup in site_markup.items():
        if placeholder not in page:
            raise ValueError(f"Missing template placeholder: {placeholder}")
        page = page.replace(placeholder, markup if on_coolcode else "")
    if re.search(r"\{\{[A-Z_]+\}\}", page):
        raise ValueError("Unresolved template placeholder in web/index.html")
    return add_search_metadata(page, tool, category="ReferenceApplication", datasets=datasets)


def division_highlights(votes):
    chosen = {
        94: 'The House split evenly on a Public Accounts committee report.',
        50: 'The budgetary policy motion passed by two votes.',
        26: 'Every recorded vote favoured Motion 7, an amendment to Bill C-5. This was a separate vote from final passage.',
    }
    by_number = {v['number']: v for v in votes if v['session'] == '45-1'}
    cards = []
    for number, text in chosen.items():
        vote = by_number.get(number)
        if not vote:
            continue
        yea, nay, paired = vote['totals']
        target = '#' + urlencode(dict(q=f"45-1 #{number}", roll=1))
        cards.append(f'<a href="{escape(target)}"><strong>{yea} yea, {nay} nay</strong> {text}'
                     f'<small>{escape(vote["date"])} · Vote {number} · {paired} paired · Open roll call</small></a>')
    return ('<section class="finds"><h2>Three House votes up close</h2><div>' + ''.join(cards) +
            '</div></section>') if cards else ''


def build(root=ROOT):
    tool = metadata(root)
    output = root / "dist"
    if output.is_symlink():
        raise ValueError("dist must not be a symlink")
    web = root / "web"
    if web.is_symlink() or any(p.is_symlink() for p in web.rglob("*")):
        raise ValueError("web/ must not contain symlinks")
    with tempfile.TemporaryDirectory(prefix="coolcode-tool-") as temporary:
        stage = Path(temporary) / "site"
        shutil.copytree(web, stage)
        index = stage / "index.html"
        page = index.read_text(encoding="utf-8")
        data = json.loads((web / "data/divisions.json").read_text())
        status = json.loads((web / "data/status.json").read_text())
        common = json.loads((root / "config/coverage.json").read_text())["examples"]
        if len(data["votes"]) != status["vote_count"] or not data["votes"]:
            raise ValueError("Invalid snapshot count")
        result_dir = stage / "results"
        result_dir.mkdir()
        links = []
        result_path = tool["url"] + "results/"
        urls = [result_path]
        # Member Ledger can match a name and riding without downloading every roll call.
        (stage / "data/members.json").write_text(json.dumps({"profiles": data["profiles"]},
            ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        members = member_pages(data, common)
        neighbours = riding_links(members)
        by_key = {(m["member"], m["session"]): m for m in members}
        featured = {r["slug"] for r in common}
        pages = [dict(by_key[r["member"],r["session"]], **r) if "member" in r else r for r in common]
        pages.extend(m for m in members if m["slug"] not in featured)
        if len({p["slug"] for p in pages}) != len(pages) or not all(m in pages for m in members):
            raise ValueError("Conflicting saved voting record paths")
        for spec in pages:
            slug = spec["slug"]
            if not SLUG.fullmatch(slug):
                raise ValueError("Invalid example slug")
            directory = result_dir / slug
            directory.mkdir()
            description, _, _ = example(spec, data)
            preset = dict(tool, title=spec["title"], description=description,
                          url=f'{result_path}{slug}/')
            (directory / "index.html").write_text(render_page(record_html(spec, data, status, neighbours.get(slug, '')), preset, "../../"), encoding="utf-8")
            urls.append(preset["url"])
            if slug in featured:
                links.append(f'<a href="./results/{slug}/">{escape(spec["title"])}</a>')
        directory = tool["result_directory"]
        if directory["path"] != "results/":
            raise ValueError("The result-directory manifest path must match the published route")
        case_paths = [tool["url"] + case["path"] for case in tool["use_cases"]]
        if not set(case_paths) <= set(urls[1:]) or len(set(case_paths)) != len(case_paths):
            raise ValueError("Each featured use case must link to one distinct published result page")
        directory_tool = dict(tool, title=directory["title"], url=result_path,
                              description="Browse Canadian MPs’ published voting records and bill-by-bill division totals, with links to the original House decisions.")
        (result_dir / "index.html").write_text(render_page(directory_html(common, data, status, members), directory_tool, "../"), encoding="utf-8")
        sitemap = ElementTree.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
        for relative in urls:
            item = ElementTree.SubElement(sitemap,"url")
            ElementTree.SubElement(item,"loc").text = "https://coolcode.ca" + relative
        ElementTree.ElementTree(sitemap).write(stage / "sitemap.xml", encoding="utf-8", xml_declaration=True)
        links.append('<a href="./results/">Browse saved voting records</a>')
        page = page.replace("<!-- common-use-links -->", '<nav aria-label="Saved voting records">' + "".join(links) + "</nav>")
        page = page.replace("<!-- divisions to explore -->", division_highlights(data["votes"]))
        page = page.replace("<!-- coverage -->", snapshot_line(data,status))
        page = page.replace("<!-- recent -->", "".join(entry(v) for v in data["votes"][:4]))
        dataset = {
            "@type": "Dataset", "@id": "https://coolcode.ca/voterecord/#recorded-divisions",
            "name": "Canadian House of Commons recorded divisions and participant votes",
            "description": tool["data_info"]["detail"],
            "creator": {"@type":"Organization", "name":"House of Commons of Canada", "url":"https://www.ourcommons.ca/"},
            "license": "https://www.ourcommons.ca/en/important-notices",
            "isBasedOn": "https://www.ourcommons.ca/members/en/votes",
            "temporalCoverage": data["votes"][-1]["date"] + "/" + data["votes"][0]["date"],
        }
        index.write_text(render_page(page, tool, "./", [dataset]), encoding="utf-8")
        (stage / ".nojekyll").touch()
        if output.exists():
            shutil.rmtree(output)
        shutil.copytree(stage, output)
    print(f'Built dist/ for {tool["id"]}')


if __name__ == "__main__":
    try:
        build()
    except (OSError, ValueError) as exc:
        raise SystemExit(f"Build failed: {exc}")
