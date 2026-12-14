import {debateLink, choices, fold, decision, matches, memberProfiles, members, ridingMembers, source} from "./model.mjs";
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
  const roster = members(profiles);
  let billSession="", found, limit = 8, filter = "", linked = null, invalid = false;
  const context = byId("context"), panel = byId("breakdown");
  function options() {
    const needle = fold(memberSearch.value);
    const rows = roster.filter(m => linked ? linked.has(m.id) : fold([m.name, ...m.ridings].join(" ")).includes(needle));
    found = rows.length;
    memberSelect.replaceChildren(new Option(needle || linked ? `Choose a matching MP (${found})` : "All members", ""));
    for (const m of rows) memberSelect.add(new Option(`${m.name} — ${[...m.ridings].join(" / ")}`, m.id));
    if ((needle || linked) && found === 1) memberSelect.selectedIndex = 1;
  }
  motion.disabled = memberSelect.disabled = memberSearch.disabled = false;
  function restore() {
    const params = new URLSearchParams(location.hash.slice(1));
    const riding = params.get("riding"), province = params.get("province");
    linked = params.has("riding") && !params.has("mp") ? ridingMembers(profiles,riding,province) : null;
    memberSearch.value = linked ? riding : "";
    options();
    if (params.has("mp")) memberSelect.value = params.get("mp");
    invalid = params.has("mp") && !memberSelect.value;
    context.hidden = !linked && !invalid;
    context.textContent = invalid || !found
      ? "No matching MP in these House records. Type a name above or reset the filters. Some representatives have no recorded entry here."
      : `${riding}, ${province} · ${found} ${found === 1 ? "MP appears" : "MPs appear"} in the saved rolls for this riding. Selecting a person follows their record across riding changes. Check Civic Lookup for current representation.`;
    motion.value = params.get("q") || "";
    billSession = params.has("session") && /^[CS]-\d+$/.test(motion.value) ? params.get("session") : "";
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
    if (linked && !memberSelect.value) {
      params.set("riding",previous.get("riding") || "");
      params.set("province",previous.get("province") || "");
    }
    if (memberSelect.value) params.set("mp",memberSelect.value);
    if (billSession) params.set("session",billSession);
    if (motion.value) params.set("q",motion.value);
    if (filter) params.set("vote",filter);
    if (unlisted.checked && memberSelect.value) params.set("all","1");
    history.replaceState(null,"",location.pathname + location.search + (params.size ? "#" + params : ""));
  }
  function button(parent,action) {
    const b = make("button"); b.type = "button";
    b.addEventListener("click", () => {action(); limit=8; sync(); render();});
    parent.append(b); return b;
  }
  const topics = ["Housing","Budget","Immigration","Tariff","C-5",""].map(term => {
    const b = button(byId("topics"), () => {motion.value=term; billSession=""; filter="";});
    b.textContent = term || "All topics"; return [term,b];
  });
  const counts = ["",...choices,"No entry"].map(label => {
    const b = button(panel.querySelector(".picks"), () => {
      filter = label === filter ? "" : label;
      if (filter === "No entry") unlisted.checked=true;
    });
    return [label,b];
  });
  function card(v, keys) {
    const item = make("article");
    item.append(make("p", `${v.date} · Division ${v.number} · Session ${v.session}`, "byline"), make("h3", v.subject));
    if (keys) item.append(make("div", `Selected member · ${roster.find(m=>String(m.id)===memberSelect.value).name} · ${decision(v,keys) || "No entry in this division"}`, "member-vote"));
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
    if (keys && /^[CS]-\d+$/.test(v.bill)) {
      const debate = make("a","Check this MP’s recent remarks on "+v.bill);
      debate.href=debateLink(memberSelect.value,v);
      item.append(" · ",debate);
    }
    return item;
  }
  function render() {
    const keys = memberSelect.value ? memberProfiles(profiles, Number(memberSelect.value)) : null;
    unlisted.disabled = !keys;
    const pending = Boolean((linked || memberSearch.value.trim()) && found && !keys);
    const rows = invalid || !found || pending ? [] : matches(votes,motion.value,null,true).filter(v => !billSession || (v.session===billSession && v.bill===motion.value));
    for (const [term,b] of topics) b.setAttribute("aria-pressed",String(fold(term)===fold(motion.value)));
    panel.hidden = !keys;
    let selected = rows;
    if (keys) {
      const results = rows.map(v => decision(v,keys) || "No entry");
      const visible = results.map(value => unlisted.checked || value !== "No entry");
      panel.querySelector("h3").textContent = memberSelect.selectedOptions[0].text;
      const expenses = byId("expenses");
      const speech = make("a","Read this MP’s recent speeches in Hansard Lines");
      speech.href=debateLink(memberSelect.value);
      expenses.replaceChildren();
      if (billSession) expenses.append(make("small",motion.value+" · Session "+billSession+" only. Change the motion search to clear this restriction."));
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
    byId("status").textContent = invalid || !found ? "No matching member. Try another name or reset filters." : pending ? "Choose a matching MP from the member list." : selected.length ? `Showing ${shown.length} of ${selected.length} matching divisions` : "No matching divisions. Try another bill, motion or member.";
    byId("matches").replaceChildren(...shown.map(v => card(v,keys)));
    byId("more").hidden = selected.length <= limit;
  }
  byId("filters").addEventListener("input", event => {
    if(event.target===motion)billSession="";
    if (event.target === memberSelect && linked && memberSelect.value) {linked=null; context.hidden=true;}
    if (event.target === memberSearch || (event.target === memberSelect && invalid)) {
      linked=null; invalid=false; context.hidden=true;
      if (event.target === memberSearch) options();
    }
    filter=""; limit=8; sync(); render();
  });
  byId("filters").addEventListener("reset", event => {
    event.preventDefault(); memberSearch.value=""; motion.value=""; unlisted.checked=false;
    billSession=""; linked=null; invalid=false; context.hidden=true; filter=""; limit=8; options(); sync(); render();
  });
  byId("filters").addEventListener("submit", event => event.preventDefault());
  byId("more").addEventListener("click", () => {limit+=16; render();});
  window.addEventListener("hashchange", () => {if (!location.hash || /^#(?:mp|riding|q)=/.test(location.hash)) restore();});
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
}
load().catch(() => {byId("status").textContent="The search data could not be loaded. The saved voting records below remain available.";});
