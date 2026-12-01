import {choices, fold, decision, matches, memberProfiles, members, source} from "./model.mjs";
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
  function options() {
    const needle = fold(memberSearch.value);
    const found = roster.filter(m => fold([m.name, ...m.ridings].join(" ")).includes(needle));
    memberSelect.replaceChildren(new Option(needle ? `Select a matching member (${found.length})` : "All members", ""));
    for (const m of found) memberSelect.add(new Option(`${m.name} — ${[...m.ridings].join(" / ")}`, m.id));
    if (needle && found.length === 1) memberSelect.selectedIndex = 1;
    return found.length;
  }
  let found = options();
  motion.disabled = memberSelect.disabled = memberSearch.disabled = false;
  const params = new URLSearchParams(location.hash.slice(1));
  memberSelect.value = params.get("mp") || "";
  motion.value = params.get("q") || "";
  let limit = 8;
  function card(v, keys) {
    const item = make("article");
    item.append(make("p", `${v.date} · Division ${v.number} · Session ${v.session}`, "byline"), make("h3", v.subject));
    if (keys) item.append(make("div", `Selected member · ${decision(v,keys) || "No entry in this division"}`, "member-vote"));
    item.append(make("p", `${v.outcome} · ${v.totals[0]} yea · ${v.totals[1]} nay · ${v.totals[2]} paired`, "tally"));
    const roll = make("details",undefined,"roll");
    roll.append(make("summary","See how members voted"));
    roll.addEventListener("toggle", () => {
      if (!roll.open || roll.childElementCount > 1) return;
      v.roll.forEach((group,i) => {
        roll.append(make("strong", `${choices[i]} (${group.length})`));
        if (!group.length) return;
        const ul = make("ul");
        for (const index of group) {
          const [,name,riding,province,caucus] = profiles[index];
          ul.append(make("li",`${name} — ${riding}, ${province} (${caucus})`));
        }
        roll.append(ul);
      });
    });
    const link = make("a","Official House division"); link.href = source(v);
    item.append(roll,link);
    return item;
  }
  function render() {
    const keys = memberSelect.value ? memberProfiles(profiles, Number(memberSelect.value)) : null;
    unlisted.disabled = !keys;
    const pending = Boolean(memberSearch.value.trim() && found && !keys);
    const selected = !found || pending ? [] : matches(votes, motion.value, keys, unlisted.checked);
    const shown = selected.slice(0,limit);
    byId("status").textContent = pending ? "Choose a matching MP from the member list." : selected.length ? `Showing ${shown.length} of ${selected.length} matching divisions` : "No matching divisions. Try another bill, motion or member.";
    byId("matches").replaceChildren(...shown.map(v => card(v,keys)));
    byId("more").hidden = selected.length <= limit;
  }
  byId("filters").addEventListener("input", event => {
    if (event.target === memberSearch) found = options();
    limit=8; render();
  });
  byId("filters").addEventListener("reset", () => {limit=8; requestAnimationFrame(() => {found=options(); render();});});
  byId("filters").addEventListener("submit", event => event.preventDefault());
  byId("more").addEventListener("click", () => {limit+=16; render();});
  render();
}
load().catch(() => {byId("status").textContent="The search data could not be loaded. The saved voting records below remain available.";});
