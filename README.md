# Vote Record

Search the [Canadian House of Commons voting record on CoolCode](https://coolcode.ca/voterecord/) by MP, riding, bill number, motion subject or division date. Open any result to see the participants and the original division. This unofficial browser tool runs its filters against a saved snapshot. It needs no API key or external geocoding.

<!-- coolcode:guide -->
Try **Tako Van Popta** or browse MPs by province and riding. Follow the expense link to search Member Ledger for the same name and riding. Try Housing or C-5, then select Yea, Nay or Paired to open the matching decisions. Open a division and filter its roll call by name, riding, province or caucus. The split bar compares yea on the left with nay on the right. Pairing is counted separately. Check the motion before interpreting an amendment as a vote on the whole bill. Turn on divisions with no member entry to include questions where the House lists neither a vote nor a pairing for that MP. Choose a member and open their recent remarks in Hansard Lines, or follow the bill link on a division to check for matching debate.
<!-- /coolcode:guide -->

## Records and interpretation

Civic Lookup links by official person ID (`#mp=122428&q=C-5`) or by riding and province (`#riding=Halifax&province=Nova+Scotia`). Riding matches ignore case, accents and punctuation. Multiple distinct IDs require a choice. A single match opens that person’s full saved history. Neither case confirms current office. The address fragment follows selected members and issues.

The [House open-data catalogue](https://www.ourcommons.ca/en/open-data) links the [official votes](https://www.ourcommons.ca/members/en/votes). The collector reads the session index at `/members/en/votes/xml?parlSession=45-1` and the participant lists at `/members/en/votes/45/1/{division}/xml` on www.ourcommons.ca. All saved yea, nay and paired counts must agree with the House tally. The roll calls retain the official person ID and each participating member’s riding, province or territory and caucus as listed on that division.

Initial coverage includes the complete first session of the 45th Parliament through the latest captured vote. Routine refreshes add subsequent divisions as the House publishes them. Someone without an entry may not have held a seat on the vote date. The records cannot establish attendance, abstention or a member’s reasons. Voice votes do not supply a roll call. See the [Speaker’s reproduction terms](https://www.ourcommons.ca/en/important-notices).

## Expand or customize

Edit `config/coverage.json` to append an official session such as `44-1`; retain earlier sessions. Increase `recheck_recent` to reread a larger correction window, or set it above the number of divisions in a session for a full recheck. The collector also refetches changed division headers and all new divisions. It validates each roll call before replacing saved data and fails if a previously saved division goes missing from an index. Git history retains earlier captures. Visitors can search the entire snapshot without editing configuration.

The daily build publishes one linked summary per House person ID and session under `results/`. The newest recorded riding in each session determines its directory listing. Existing featured URLs remain stable. Totals use all session questions as the denominator. The interactive search spans the saved sessions and can narrow the questions. The expense links send only a public member name and riding when opened. Expense reporting periods are independent of vote dates and some members may lack matching disclosures.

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
Editing the motion search clears that restriction. Read each motion separately.
