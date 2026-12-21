import {ballot, review, rosterForSession} from "./bench-model.mjs";
import {debateLink, fold, source} from "./model.mjs?v=compare";

const node = (tag, text, className) => {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
};

function link(label, url) {
  const item = node("a", label + " →");
  item.href = url;
  item.target = "_blank";
  item.rel = "noopener noreferrer";
  return item;
}

function resultCard(row, language) {
  const {vote, choice, entry, profile, comparable, stage, topic, casting} = row;
  const card = node("article");
  const [yea, nay, paired] = vote.totals;
  const prompt = node("p", row[language][0], "bench-recap");
  prompt.lang = language;
  card.append(node("p", `${vote.date} · #${vote.number} · ${stage}`, "byline"), node("h4", topic), prompt);

  const grid = node("div", null, "side-by-side");
  const result = comparable ? choice === entry ? "Same vote" : "Different votes" : "Excluded";
  const personal = node("div", null, "member-vote");
  personal.append(node("span", "You"), node("strong", choice));
  const mp = node("div", null, "member-vote");
  mp.append(node("span", profile?.[1] || "Selected MP"), node("strong", entry || "No entry"));
  grid.append(personal, mp);
  const detail = profile ? `${profile[2]} · ${profile[4]}` : "A missing entry cannot establish attendance or whether the MP held a seat.";
  card.append(grid, node("p", `${result} · ${detail}`, "bench-party"));

  const bar = node("div", null, "split");
  bar.setAttribute("aria-hidden", "true");
  bar.style.setProperty("--yea", (100 * yea / (yea + nay)) + "%");
  card.append(node("strong", `House · ${vote.outcome}`),
    node("div", `${yea} yea (solid) · ${nay} nay (striped) · ${paired} paired`, "split-key"), bar);
  if (casting) {
    const note = node("p", "After the tie the Speaker cast a deciding vote against the motion. ");
    note.append(link("Speaker’s ruling", casting));
    card.append(note);
  }
  const links = node("div", null, "bench-links");
  links.append(link(`House division #${vote.number}`, source(vote)), link(row.background[0], row.background[2]));
  if (profile && vote.bill) links.append(link("Check remarks on " + vote.bill, debateLink(profile[0], vote)));
  card.append(links);
  return card;
}

export function setupBench(profiles, votes, lookupMember) {
  const rows = ballot(votes);
  if (!rows.length) return;
  const section = document.getElementById("you-be-the-mp");
  const get = id => document.getElementById("bench-" + id);
  const start = get("start"), body = get("body"), search = get("search"), member = get("member");
  const roster = rosterForSession(profiles, votes);
  const answers = [];
  let language = "en";

  function updateResults() {
    const id = Number(member.value);
    const selected = roster.find(item => item.id === id);
    const resultsBox = get("results");
    resultsBox.replaceChildren();
    if (!selected) {
      get("score").textContent = member.disabled ? "No matches. Try a shorter name or riding." : "Choose a matching MP to compare votes.";
      return;
    }
    const {results, counted, agreed} = review(rows, answers, profiles, id);
    get("score").textContent = counted
      ? `You and ${selected.name} agreed on ${agreed} of ${counted} comparable votes.`
      : `No comparable votes with ${selected.name}.`;
    resultsBox.append(node("p", "Only a Yea or Nay from each side counts. Skips, pairings (even alongside a vote) and missing entries stay out of the comparison. These selected motions cover just part of the session."));
    for (const row of results) resultsBox.append(resultCard(row, language));
    resultsBox.append(link("Check recent remarks by " + selected.name + " in Hansard Lines", debateLink(id)));
  }

  function updateMembers(preferred) {
    const terms = fold(search.value).split(/\s+/);
    const options = roster.filter(mp => {
      const label = fold([mp.name, ...mp.ridings].join(" "));
      return terms.every(term => label.includes(term));
    });
    member.disabled = !options.length;
    const label = options.length ? `Choose a matching MP (${options.length})` : "No matches";
    member.replaceChildren(new Option(label, ""));
    for (const mp of options) member.add(new Option(`${mp.name} — ${[...mp.ridings].join(" / ")}`, mp.id));
    if (options.length === 1) member.selectedIndex = 1;
    else if (options.some(mp => mp.id === preferred)) member.value = String(preferred);
    updateResults();
  }

  function showQuestion() {
    const fr = language === "fr";
    const i = answers.length;
    const row = rows[i];
    get("step").textContent = `Question ${i + 1} ${fr ? "sur" : "of"} ${rows.length}`;
    get("step").lang = language;
    get("track").replaceChildren(...rows.map((_, n) => node("span", null, n <= i ? "filled" : "")));
    get("language").lang = fr ? "en" : "fr";
    get("language").textContent = fr ? "Question in English" : "Question en français";
    get("motion").lang = language;
    get("stamp").textContent = `Session ${row.vote.session} · ${fr ? "Vote nº" : "Division #"}${row.number} · ${row.date}`;
    const [question, detail] = row[language];
    get("question").textContent = question;
    get("detail").textContent = detail;
    const actions = get("actions");
    actions.replaceChildren();
    for (const [answer, translation] of [["Yea", "Pour"], ["Nay", "Contre"], ["Skip", "Passer"]]) {
      const button = node("button", fr ? translation : answer, "bench-" + answer.toLowerCase());
      button.type = "button";
      button.addEventListener("click", () => {
        answers.push(answer === "Skip" ? "Skipped" : answer);
        display();
      });
      actions.append(button);
    }
    if (i) {
      const back = node("button", fr ? "← Retour" : "← Back", "back");
      back.type = "button";
      back.addEventListener("click", () => {answers.pop(); display();});
      actions.append(back);
    }
    const [label, labelFr, url, urlFr] = row.background;
    const sources = node("div", null, "bench-links");
    sources.append(link(fr ? labelFr : label, fr && urlFr ? urlFr : url),
      link(fr ? "Vote officiel (anglais)" : "House division", source(row.vote)));
    get("sources").replaceChildren(sources, node("small", fr
      ? "Résumé non officiel. Les sources peuvent révéler le résultat."
      : "Unofficial summary. The original sources may reveal the result."));
  }

  function display() {
    const done = answers.length === rows.length;
    get("ballot").hidden = done;
    get("review").hidden = !done;
    if (done) {
      if (!member.options.length) updateMembers(Number(lookupMember.value) || 105811);
    } else showQuestion();
    get(done ? "review-title" : "question").focus({preventScroll:true});
    section.scrollIntoView({block: "start"});
  }
  function toggle(open) {
    body.hidden = !open;
    start.setAttribute("aria-expanded", String(open));
    start.textContent = open ? "Close" : answers.length ? "Resume →" : "Take your seat →";
    if (open) display();
    else if (location.hash === "#you-be-the-mp") history.replaceState(null, "", location.pathname + location.search);
  }
  search.addEventListener("input", () => updateMembers(Number(member.value)));
  member.addEventListener("change", updateResults);
  get("language").addEventListener("click", () => {
    language = language === "fr" ? "en" : "fr";
    showQuestion();
  });
  get("restart").addEventListener("click", () => {
    answers.length = 0;
    get("results").replaceChildren();
    get("score").textContent = "";
    search.value = "";
    member.replaceChildren();
    display();
  });
  start.addEventListener("click", () => toggle(body.hidden));
  section.hidden = false;
  function openFromLink() {
    if (location.hash === "#you-be-the-mp") toggle(true);
  }
  window.addEventListener("hashchange", openFromLink);
  openFromLink();
}
