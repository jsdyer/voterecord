import {setupBench} from './bench.mjs';
import {districts} from './election-map.mjs';
import {indexDistricts,districtAt} from './election.mjs';
import {
  compareDivisions, comparisonTotals, debateLink, choices, fold, decision, memberProfiles, members,
  ridingMembers, searchScope, source, stageOf
} from "./model.mjs?v=compare";
const byId = id => document.getElementById(id);
const make = (tag, value, cls) => {
  const e = document.createElement(tag);
  if (value !== undefined) e.textContent = value;
  if (cls) e.className = cls;
  return e;
};
async function load() {
  const response = await fetch(new URL("./data/divisions.json", import.meta.url));
  if (!response.ok) throw new Error("Snapshot unavailable");
  const {profiles, votes} = await response.json();
  const memberSelect = byId("district"), motion = byId("motion"), unlisted = byId("unlisted");
  const memberSearch = byId("member-search");
  const session = byId("session"), related = byId("related"), scope = byId("bill-scope");
  const compare = byId("compare"), partner = byId("partner"), secondSearch = byId("second-search");
  const comparison = byId("comparison"), stage = byId("stage");
  const roster = members(profiles);
  const geography = indexDistricts(districts,profiles,votes);
  let incoming = null;
  function showElections() {
    const panel=byId("elections");
    panel.replaceChildren();
    panel.hidden=true;
    if(invalid || compare.checked || (session.value && session.value!=="45-1"))return;
    const matches=incoming ? [incoming] : geography.byMember.get(Number(memberSelect.value));
    if(!matches)return;
    for(const d of matches) {
      const box=make("div");
      const votes=d.margin.toLocaleString("en-CA")+(d.margin===1?" vote":" votes");
      box.append(make("strong",d.name+" · "+d.province+" · "+d.id));
      box.append(make("p","April 2025 election · "+d.turnout.toFixed(1)+"% turnout · Lead of "+votes+"."));
      const links=make("div");
      const profile=make("a","Candidates, turnout and census →");
      profile.href="https://coolcode.ca/civiclookup/#riding="+d.id;
      const comparison=make("a","Compare 2021 and 2025 on the same map →");
      comparison.href="https://coolcode.ca/ballothistory/boundaries/?id="+d.id;
      for(const a of [profile,comparison])a.referrerPolicy="no-referrer";
      links.append(profile,comparison);
      box.append(links);
      if(d.id==="24073") {
        const warning=make("a","This result was annulled. Read the Elections Canada notice.");
        warning.href="https://www.elections.ca/content.aspx?dir=pre&document=feb1326&lang=e&section=med";
        warning.referrerPolicy="no-referrer";
        box.prepend(warning);
      }
      panel.append(box);
    }
    panel.append(make("small","Figures from Elections Canada. MP matching uses riding name and province in House session 45-1. Members can change between elections."));
    panel.hidden=false;
  }
  const member = select => roster.find(m => String(m.id) === select.value);
  const sessions = new Set(votes.map(v => v.session));
  for (const id of sessions) session.add(new Option(id, id));
  let found, limit = 8, filter = "", linked = null, invalid = false;
  let stageName = "", result = "";
  const context = byId("context"), panel = byId("breakdown");
  function options(second = false) {
    const select = second ? partner : memberSelect;
    const needle = fold(second ? secondSearch.value : memberSearch.value);
    const riding = !second && linked;
    const rows = roster.filter(m => riding ? riding.has(m.id) : fold([m.name, ...m.ridings].join(" ")).includes(needle));
    if (!second) found = rows.length;
    const prompt = needle || riding ? `Choose a matching MP (${rows.length})` : second ? "Choose another MP" : "All members";
    select.replaceChildren(new Option(prompt, ""));
    for (const m of rows) select.add(new Option(`${m.name} — ${[...m.ridings].join(" / ")}`, m.id));
    if ((needle || riding) && rows.length === 1) select.selectedIndex = 1;
  }
  motion.disabled = memberSelect.disabled = memberSearch.disabled = session.disabled = compare.disabled = false;
  function restore() {
    const params = new URLSearchParams(location.hash.slice(1));
    const districtLink=params.has("district");
    incoming=districtAt(params,geography);
    const riding = incoming?.name || params.get("riding"), province = incoming?.province || params.get("province");
    linked = districtLink ? (incoming?.members || new Set())
      : params.has("riding") && !params.has("mp") ? ridingMembers(profiles,riding,province) : null;
    memberSearch.value = linked ? riding || "" : "";
    options();
    if (params.has("mp")) memberSelect.value = params.get("mp");
    invalid = districtLink ? !incoming : params.has("mp") && !memberSelect.value;
    context.hidden = !linked && !invalid;
    context.textContent = districtLink && !incoming
      ? "This link needs one known 2025 federal district and House session 45-1. Reset the filters to search."
      : districtLink && !found
      ? riding+" · No matching member entry for this riding in session 45-1. A renamed district or a missing roll call can prevent a match."
      : invalid || !found
      ? "No matching MP in these House records. Type a name above or reset the filters. Some representatives have no recorded entry here."
      : `${riding}, ${province} · ${found} ${found === 1 ? "MP appears" : "MPs appear"} in the saved rolls for this riding. Selecting a person follows their record across riding changes. Check Civic Lookup for current representation.`;
    motion.value = params.get("q") || "";
    const requested = params.get("session") || "";
    // A link to a session outside this capture must never silently show others.
    if (session.options.length > sessions.size + 1) session.remove(session.options.length - 1);
    if (requested && !sessions.has(requested)) session.add(new Option("Session unavailable", requested));
    session.value = requested;
    related.checked = params.get("related") === "1";
    compare.checked = params.has("compare");
    secondSearch.value = "";
    options(true);
    partner.value = params.get("compare") || "";
    result = ["agree","split","excluded"].includes(params.get("result")) ? params.get("result") : "";
    stageName = params.get("stage") || "";
    filter = [...choices,"No entry"].includes(params.get("vote")) ? params.get("vote") : "";
    unlisted.checked = params.has("all") || filter === "No entry";
    limit = 8; render();
    if (params.get("roll") === "1") {
      const roll = byId("matches").querySelector("details.roll");
      if (roll) {
        roll.open = true;
        roll.querySelector("summary").focus({preventScroll:true});
        roll.closest("article").scrollIntoView();
      }
    }
  }
  function sync() {
    // Only put public identifiers and explicit motion filters in a shareable fragment.
    if (invalid) return;
    const previous = new URLSearchParams(location.hash.slice(1));
    const params = new URLSearchParams();
    if (incoming && linked) {
      params.set("district",incoming.id);
    } else if (linked && !memberSelect.value) {
      params.set("riding",previous.get("riding") || "");
      params.set("province",previous.get("province") || "");
    }
    if (memberSelect.value && !incoming) params.set("mp",memberSelect.value);
    if (compare.checked) params.set("compare", partner.value);
    if (motion.value) params.set("q",motion.value);
    if (!compare.checked && filter) params.set("vote",filter);
    if (session.value) params.set("session",session.value);
    if (related.checked) params.set("related","1");
    if (compare.checked && stageName) params.set("stage",stageName);
    if (compare.checked && result) params.set("result",result);
    if (!compare.checked && unlisted.checked && memberSelect.value) params.set("all","1");
    history.replaceState(null,"",location.pathname + location.search + (params.size ? "#" + params : ""));
  }
  function refresh() { limit=8; render(); sync(); }
  function button(parent,action) {
    const b = make("button"); b.type = "button";
    b.addEventListener("click", () => {action(); refresh();});
    parent.append(b); return b;
  }
  const topics = ["Housing","Budget","Immigration","Tariff","C-5",""].map(term => {
    const b = button(byId("topics"), () => {
      motion.value=term; filter=""; stageName=""; related.checked=false;
    });
    b.textContent = term || "All topics"; return [term,b];
  });
  const counts = ["",...choices,"No entry"].map(label => {
    const b = button(panel.querySelector(".picks"), () => {
      filter = label === filter ? "" : label;
      if (filter === "No entry") unlisted.checked=true;
    });
    return [label,b];
  });
  const outcomes = {agree: "Agreements", split: "Disagreements", excluded: "Excluded"};
  const comparisons = ["", ...Object.keys(outcomes)].map(key => {
    const b = button(comparison.querySelector(".picks"), () => {result = key === result ? "" : key;});
    return [key, b];
  });
  function compareRows(search, keys) {
    const stages = new Map();
    for (const v of search.rows) {
      const name = stageOf(v, search.related.has(v));
      stages.set(name,(stages.get(name) || 0) + 1);
    }
    stage.replaceChildren(new Option(`All questions (${search.rows.length})`, ""));
    for (const [name,n] of stages) stage.add(new Option(`${name} (${n})`, name));
    if (!stages.has(stageName)) stageName = "";
    stage.value = stageName;
    const rows = search.rows.filter(v => !stageName || stageOf(v,search.related.has(v)) === stageName);
    const records = compareDivisions(rows, keys, memberProfiles(profiles,Number(partner.value)));
    const totals = comparisonTotals(records);
    byId("agreement").textContent = totals.joint
      ? `Agreed on ${totals.agree} of ${totals.joint} joint votes`
      : "No joint Yea or Nay votes";
    byId("joint-count").textContent = `${totals.bothYea} both Yea · ${totals.bothNay} both Nay · ${totals.split} split · ${totals.excluded} excluded`;
    for (const [key,b] of comparisons) {
      b.textContent = `${outcomes[key] || "All"} · ${key ? totals[key] : rows.length}`;
      b.setAttribute("aria-pressed", String(key === result));
    }
    const links = byId("pair-links");
    links.replaceChildren();
    const billSession = session.value || (sessions.size === 1 && sessions.values().next().value);
    const bill = search.bill && billSession ? {bill:search.bill, session:billSession} : null;
    for (const [i,mp] of [member(memberSelect), member(partner)].entries()) {
      const stats = totals.members[i];
      const box = make("div");
      const speech = make("a", bill ? `Check remarks on ${bill.bill} · ${bill.session}` : "Check recent remarks in Hansard Lines");
      speech.href = debateLink(mp.id,bill);
      speech.setAttribute("aria-label", speech.textContent + " · " + mp.name);
      box.append(make("strong", mp.name),make("span", `${stats.paired} paired · ${stats.missing} no entry`),speech);
      links.append(box);
    }
    return records.filter(row => !result || result === row.result);
  }
  function card(v, keys, pair, isRelated) {
    const item = make("article");
    item.append(make("p", `${v.date} · Division ${v.number} · Session ${v.session}`, "byline"));
    const stageLabel = stageOf(v, isRelated);
    if (pair || isRelated || v.bill) item.append(make("p", stageLabel + (isRelated ? " · Title match only" : "") +
      (pair ? " · " + ({agree:"Agreed",split:"Disagreed",excluded:"Excluded"})[pair.result] : ""), "motion-kind"));
    item.append(make("h3", v.subject));
    if (pair) {
      const group = make("div", undefined, "side-by-side" + (pair.result === "split" ? " split-votes" : ""));
      for (const [i, mp] of [member(memberSelect), member(partner)].entries()) {
        const box = make("div",undefined,"member-vote");
        box.append(make("span",mp.name),make("strong",pair.entries[i] || "No entry"));
        if (/^[CS]-\d+$/.test(v.bill)) {
          const debate = make("a", "Check remarks on " + v.bill);
          debate.setAttribute("aria-label", `Check remarks on ${v.bill} · ${mp.name} · Session ${v.session}`);
          debate.href = debateLink(mp.id,v);
          box.append(debate);
        }
        group.append(box);
      }
      item.append(group);
    } else if (keys) item.append(make("div", `Selected member · ${member(memberSelect).name} · ${decision(v,keys) || "No entry in this division"}`, "member-vote"));
    item.append(make("p", `House result · ${v.outcome} · ${v.totals[0]} yea · ${v.totals[1]} nay · ${v.totals[2]} paired`, "tally"));
    // Pairing is a separate flag and may overlap a vote.
    const [yea,nay] = v.totals;
    if (yea+nay) {
      const split = make("div",undefined,"split");
      split.setAttribute("aria-hidden","true");
      split.style.setProperty("--yea",100*yea/(yea+nay)+"%");
      item.append(make("small","Yea (solid) and nay (striped) · Pairings counted separately","split-key"),split);
    }
    const roll = make("details",undefined,"roll");
    roll.append(make("summary","See how members voted"));
    roll.addEventListener("toggle", () => {
      if (!roll.open || roll.childElementCount > 1) return;
      const label = make("label","Find a name, riding, province or caucus in this division");
      const input = make("input");
      input.type = "search";
      label.append(input);
      const status = make("small");
      status.setAttribute("role","status");
      roll.append(label,status);
      const groups = v.roll.map((group,i) => {
        const heading = make("strong");
        const ul = make("ul");
        roll.append(heading,ul);
        const entries = group.map(index => {
          const [,name,riding,province,caucus] = profiles[index];
          const li = make("li",name+" — "+riding+", "+province+" ("+caucus+")");
          ul.append(li);
          return {li,search:fold(li.textContent)};
        });
        return {heading,entries,ul,choice:choices[i]};
      });
      function filterRoll() {
        const terms = fold(input.value).split(/\s+/);
        let any = false;
        for (const {heading,entries,ul,choice} of groups) {
          let count = 0;
          for (const {li,search} of entries) {
            li.hidden = !terms.every(term => search.includes(term));
            if (!li.hidden) count++;
          }
          heading.textContent = choice+" ("+count+" of "+entries.length+")";
          ul.hidden = !count;
          any ||= count > 0;
        }
        status.textContent = any ? "" : "No matching entry in this division.";
      }
      input.addEventListener("input",filterRoll);
      filterRoll();
    });
    const link = make("a","Official House division"); link.href = source(v);
    item.append(roll,link);
    if (keys && !pair && /^[CS]-\d+$/.test(v.bill)) {
      const debate = make("a","Check this MP’s recent remarks on "+v.bill);
      debate.href=debateLink(memberSelect.value,v);
      item.append(" · ",debate);
    }
    return item;
  }
  function render() {
    showElections();
    const keys = memberSelect.value ? memberProfiles(profiles, Number(memberSelect.value)) : null;
    const second = compare.checked;
    unlisted.disabled = !keys || second;
    byId("single-only").hidden = second;
    byId("second").hidden = !second;
    let warning = "";
    if (invalid || !found) warning = "No matching member. Try another name or reset filters.";
    else if (!keys && (linked || memberSearch.value.trim() || second)) warning = "Choose a matching MP from the member list.";
    else if (second && !partner.value) warning = "Choose a second MP in the saved records.";
    else if (second && partner.value === memberSelect.value) warning = "Choose two different MPs to compare.";
    const search = searchScope(votes,motion.value,session.value,related.checked);
    const {rows,bill} = search;
    scope.hidden = !bill;
    if (bill) {
      scope.querySelector("strong").textContent = `${bill} · ${search.official} with this House bill code`;
      scope.querySelector("label").hidden = !search.related.size;
      const procedure = [...search.related].every(v => stageOf(v,true) === "Related procedure");
      scope.querySelector("span").textContent = procedure
        ? `Include related procedural votes (${search.related.size} title matches)`
        : `Include other motions mentioning ${bill} (${search.related.size})`;
    }
    for (const [term,b] of topics) b.setAttribute("aria-pressed",String(fold(term)===fold(motion.value)));
    panel.hidden = !keys || second;
    comparison.hidden = !second || Boolean(warning);
    let selected = rows;
    if (warning) selected = [];
    else if (second) selected = compareRows(search, keys);
    else if (keys) {
      const results = rows.map(v => decision(v,keys) || "No entry");
      const visible = results.map(value => unlisted.checked || value !== "No entry");
      panel.querySelector("h3").textContent = memberSelect.selectedOptions[0].text;
      const expenses = byId("expenses");
      const speech = make("a","Read this MP’s recent speeches in Hansard Lines");
      speech.href=debateLink(memberSelect.value);
      expenses.replaceChildren();
      const seen = new Set();
      for (const index of keys) {
        const [, name, riding] = profiles[index];
        const params = new URLSearchParams({name,riding});
        if (seen.has(String(params))) continue;
        seen.add(String(params));
        const link = make("a", "Search expenses in Member Ledger · " + name + " · " + riding);
        link.href = "https://coolcode.ca/memberledger/?" + params;
        expenses.append(link);
      }
      expenses.append(speech);
      for (const [label,b] of counts) {
        const total = label ? results.filter(value => value.includes(label)).length : visible.filter(Boolean).length;
        b.textContent = `${label || "All shown"} · ${total}`;
        b.style.setProperty("--share", (label && rows.length ? 100*total/rows.length : 0) + "%");
        b.setAttribute("aria-pressed",String(label===filter));
      }
      selected = rows.filter((v,i)=>visible[i] && results[i].includes(filter));
    }
    const shown = selected.slice(0,limit);
    byId("status").textContent = warning || (selected.length ? `Showing ${shown.length} of ${selected.length} matching divisions`
      : second && result && rows.length ? "No divisions match this comparison filter. Choose All to see every result."
      : "No matching divisions. Try another bill, motion or member.");
    byId("matches").replaceChildren(...shown.map(row => {
      const v = second ? row.v : row;
      return card(v, keys, second ? row : null, search.related.has(v));
    }));
    byId("more").hidden = selected.length <= limit;
  }
  stage.addEventListener("change", () => {stageName = stage.value; refresh();});
  byId("filters").addEventListener("input", event => {
    const field = event.target;
    if (field === motion || field === session) related.checked = false;
    if ([motion,session,related].includes(field)) stageName = "";
    if(field===session && incoming && session.value!=="45-1"){
      incoming=null; linked=null; context.hidden=true;
      const keep=memberSelect.value;
      memberSearch.value=""; options(); memberSelect.value=keep;
    }
    if (field === memberSelect && linked && memberSelect.value) {
      incoming=null;linked=null;context.hidden=true;
    }
    if (field === memberSearch || (field === memberSelect && invalid)) {
      incoming=null; linked=null; invalid=false; context.hidden=true;
      if (field === memberSearch) options();
    }
    if (field === secondSearch) options(true);
    if (field === compare) { result = ""; stageName = ""; }
    filter=""; refresh();
  });
  byId("filters").addEventListener("reset", event => {
    event.preventDefault();
    history.replaceState(null,"",location.pathname + location.search);
    restore();
  });
  byId("filters").addEventListener("submit", event => event.preventDefault());
  byId("more").addEventListener("click", () => {limit+=16; render();});
  window.addEventListener("hashchange", () => {
    if (!location.hash || /^#(?:district|mp|riding|q|session|compare)=/.test(location.hash)) restore();
  });
  byId("compare-example").addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    location.hash = event.currentTarget.hash;
    restore();
    stage.focus();
  });
  for (const link of document.querySelectorAll(".finds a")) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.hash !== location.hash) return;
      event.preventDefault();
      restore();
    });
  }
  for (const link of document.querySelectorAll(".jump a[data-mp]")) {
    link.href = "#mp=" + link.dataset.mp;
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      location.hash = link.hash;
      restore();
      panel.tabIndex = -1;
      panel.focus();
    });
  }
  restore();
  setupBench(profiles, votes, memberSelect);
}
load().catch(() => {byId("status").textContent="The search data could not be loaded. The saved voting records below remain available.";});
