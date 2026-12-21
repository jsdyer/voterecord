# Vote Record

Search the [Canadian House of Commons voting record on CoolCode](https://coolcode.ca/voterecord/) by MP, riding, bill number, motion subject or division date. Open any result to see the participants and the original division. This unofficial browser tool runs its filters against a saved snapshot. It needs no API key or external geocoding.

<!-- coolcode:guide -->
Compare **Tako Van Popta** and **Shannon Miedema** on C-5 in session 45-1. Choose **Disagreements** to see three report-stage amendments. They both voted Yea on each part at third reading. The bill code selects 13 divisions. Include the two related procedural votes to see how the count changes. Agreement requires a Yea or Nay from each MP. Pairings and missing entries are separate and cannot establish attendance. Open the roll call to search by riding or caucus, check recent tagged remarks in Hansard Lines or switch to one MP for their Member Ledger expense link.
Open **Candidates, turnout and census** below a matched MP for the riding’s April 2025 result. Compare elections on the same map in Ballot History. When two MPs appear in a riding, choose a person before reading the votes.
Try **You be the MP** in English or French. Answer or skip five motions before seeing party labels. Compare the C-5 amendment about who chairs a review committee with the separate third-reading votes. Your choices stay in this tab.
<!-- /coolcode:guide -->

## Records and interpretation

Civic Lookup links by official person ID (`#mp=122428&q=C-5`) or by a 2025 district scoped to session 45-1 (`#district=12006&session=45-1`). Older links still work by riding and province (`#riding=Halifax&province=Nova+Scotia`). Riding matches ignore case, accents and punctuation. Multiple distinct IDs require a choice. A single match opens that person’s full saved history. Neither case confirms current office. The address fragment follows selected members and issues.

The [House open-data catalogue](https://www.ourcommons.ca/en/open-data) links the [official votes](https://www.ourcommons.ca/members/en/votes). The collector reads the session index at `/members/en/votes/xml?parlSession=45-1` and the participant lists at `/members/en/votes/45/1/{division}/xml` on www.ourcommons.ca. All saved yea, nay and paired counts must agree with the House tally. The roll calls retain the official person ID and each participating member’s riding, province or territory and caucus as listed on that division.

Initial coverage includes the complete first session of the 45th Parliament through the latest captured vote. Routine refreshes add subsequent divisions as the House publishes them. Someone without an entry may not have held a seat on the vote date. The records cannot establish attendance, abstention or a member’s reasons. Voice votes do not supply a roll call. See the [Speaker’s reproduction terms](https://www.ourcommons.ca/en/important-notices).

## You be the MP

[Take your seat](https://coolcode.ca/voterecord/#you-be-the-mp) and choose **Yea**, **Nay** or **Skip** for each motion. The English and French questions are unofficial paraphrases. The original documents linked beside them can reveal outcomes. The comparison starts with the MP selected in search or, by default, Tako Van Popta. You can change that selection without redoing the questions. **Start over** or reload to clear your answers. They stay in memory, outside the address, browser storage and source links.

The five questions come from session 45-1. Compare the [committee request for an inquiry](https://www.ourcommons.ca/DocumentViewer/en/45-1/PACP/report-8) with [division 94](https://www.ourcommons.ca/members/en/votes/45/1/94) and the [Speaker’s deciding vote in the Journals](https://www.ourcommons.ca/documentviewer/en/45-1/house/sitting-100/journals). [Division 50](https://www.ourcommons.ca/members/en/votes/45/1/50) covered overall budget policy. The [Budget 2025 overview](https://budget.canada.ca/2025/report-rapport/overview-apercu-en.html) gives the projections at that time.

The [June 20 Journals](https://www.ourcommons.ca/documentviewer/en/45-1/house/sitting-20/journals) give the exact wording of motion 5 on the parliamentary review committee chair (division 25). An MP could favour that amendment but oppose either part of [Bill C-5 at third reading](https://www.parl.ca/DocumentViewer/en/45-1/bill/C-5/third-reading). The House voted on part 1 with the short title (division 33) and part 2 with the schedule (division 34). Only unpaired Yea or Nay decisions on both sides count. The exercise does not measure agreement with a party or represent all parliamentary business.

## Compare two MPs

Individual MP records link to the previous and next entries in riding order within the same province or territory and session, when available. Follow the riding to open the other record or choose the comparison link to load both House member IDs.

Open [Van Popta and Miedema on C-5](https://coolcode.ca/voterecord/#mp=105811&compare=122428&q=C-5&session=45-1) or choose **Compare two MPs** and select two different names. Each selection follows a House person ID across all its profiles. Change the topic, date, bill or session while keeping both members. The shareable address fragment carries IDs, search text and filters. Searches run locally. Sharing the address also shares the query.

Each row reads both MPs from the same session and division. A joint vote requires an unpaired Yea or Nay from both MPs. Agreement counts two Yeas or two Nays. A pairing flag, including one alongside a vote, or a missing entry puts that division in **Excluded** once. The per-member counts can overlap. **Stage or question** groups the House wording using English patterns in `web/model.mjs`, with unmatched subjects under **Other question**. Read the full motion and check the official source. Agreement gives no evidence of motives.

A bill number alone matches the official bill field. The optional title matches add other motions mentioning that exact code in the selected session or sessions. A longer phrase searches the motion, bill, date, session and division number. The 45-1 C-5 example has seven joint Yeas, three joint Nays and three disagreements (divisions [24](https://www.ourcommons.ca/members/en/votes/45/1/24), [25](https://www.ourcommons.ca/members/en/votes/45/1/25) and [29](https://www.ourcommons.ca/members/en/votes/45/1/29)). Adding the two votes on proceedings, 11 and 12, changes agreement from 10 of 13 to 12 of 15.

## Expand or customize

To change the exercise, edit the questions in `web/bench-model.mjs`. Check both languages against the House motion and linked primary documents, including the Journals for divided questions. Set the division number and date within the configured session, keep outcomes out of prompts, and update the fixtures and browser sequence. A missing division or mismatched date hides the exercise while preserving the ordinary search. Run the checks and build below before publishing.

Edit `config/coverage.json` to append an official session such as `44-1`; retain earlier sessions. Increase `recheck_recent` to reread a larger correction window, or set it above the number of divisions in a session for a full recheck. The collector also refetches changed division headers and all new divisions. It validates each roll call before replacing saved data and fails if a previously saved division goes missing from an index. Git history retains earlier captures. Visitors can search the entire snapshot without editing configuration.

The daily build publishes one linked summary per House person ID and session under `results/`. The newest recorded riding in each session determines its directory listing. Existing featured URLs remain stable. Totals use all session questions as the denominator. Links from saved results retain the session. Choose All saved sessions to widen the search. The expense links send only a public member name and riding when opened. Expense reporting periods are independent of vote dates and some members may lack matching disclosures.

The same build writes `data/members.json` with a `profiles` array of [numeric House person ID, name, riding, province or territory, caucus], copied from the validated division snapshot. One ID can have several profiles. Member Ledger uses this compact directory for matching. Never assume names alone identify a unique MP.

To feature a saved record, add an entry under `examples` with a unique lowercase slug, title, session and either an official numeric `member` ID or a `bill` code. Saved pages use the same captured records as search. To feature the example in the hub, add its title and existing results path to the use_cases list in tool.json, then synchronize the hub catalogue. The child sitemap includes every generated example.

Run the following from the repository root.

```sh
python3 scripts/refresh.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server --directory dist 8000
```

The offline build writes to `dist/`. The refresh workflow runs daily at 08:41 UTC and supports manual dispatch. It commits verified data, then dispatches the Pages build; failed collections leave the previous site available. The source edition is the date of the latest division. The independent freshness probe uses `data/status.json` and its UTC `checked_at`. Enable GitHub Pages with GitHub Actions as the source; a successful main-branch Pages workflow deploys the validated build.

## From motions to speeches

Choose an MP, then follow their Hansard Lines link. A bill-specific link carries
the House PersonId, session and published bill number, e.g.
[Bill C-39](https://coolcode.ca/hansardlines/#mp=30552&bill=C-39&session=45-1).
Hansard Lines only checks tagged interventions in its recent English window.
Returning with `#mp=30552&q=C-39&session=45-1&all=1` narrows results to exact
bill and session fields and includes divisions with no entry for the MP.
Editing the motion search keeps the session selection. Each bill-coded comparison row offers separate links to check both speakers. An empty recent window cannot establish that a member never addressed the bill.

## From the House to the ballot

[Halifax](https://coolcode.ca/voterecord/#district=12006&session=45-1) links federal district 12006 to House session 45-1. The House lists riding names and provinces. Each saved participant must match exactly one district after folding accents, case and punctuation. A district with no matching member still offers the election profile. Ambiguous links, unknown district codes and unsupported sessions never select another riding. Each election card links to Civic Lookup for candidates and census figures and Ballot History for estimated 2021 votes on the 2025 boundaries.

The April 28, 2025 turnout and lead in votes come from [Elections Canada tables 11 and 12](https://www.elections.ca/content.aspx?dir=rep%2Foff%2F45gedata&document=summary&lang=e&section=res) via Civic Lookup’s checked election snapshot. The lead is the difference between the two largest candidate counts. Terrebonne’s original count carries an annulment warning. Results describe the general election and exclude later by-elections.

Run `python3 scripts/election_map.py ../civiclookup/web/data/election-2025.json --check` with the two projects side by side. Omit `--check` to regenerate the compact district module after reviewing a source change. Check the 343 codes, pinned table checksums, valid vote totals and any new House district names before adopting another edition.
