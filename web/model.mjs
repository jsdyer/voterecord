export const choices = ["Yea", "Nay", "Paired"];
export const fold = value => String(value).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const place = value => fold(value || "").replace(/[^a-z0-9]/g, "");
export function ridingMembers(profiles, riding, province) {
  const district = place(riding), region = place(province);
  return new Set(profiles.filter(([, , r, p]) => district && region &&
    place(r) === district && place(p) === region).map(([id]) => id));
}
export function members(profiles) {
  const byId = new Map();
  for (const [id, name, riding] of profiles) {
    if (!byId.has(id)) byId.set(id, {id, name, ridings: new Set()});
    const member = byId.get(id);
    member.ridings.add(riding);
    member.name = name;
  }
  return [...byId.values()].sort((a,b) => a.name.localeCompare(b.name, "en-CA"));
}
export function memberProfiles(profiles, member) {
  return new Set(profiles.flatMap((p,index) => p[0] === member ? [index] : []));
}
export function decision(vote, keys) {
  return choices.filter((_, i) => vote.roll[i].some(index => keys.has(index))).join(" + ");
}
export function matches(votes, phrase, keys, includeUnlisted) {
  const words = fold(phrase).replace(/[‐‑–—]/g, "-").split(/\s+/).filter(Boolean);
  return votes.filter(v => {
    const text = fold(`${v.subject} ${v.bill} ${v.date} ${v.session} #${v.number}`).replace(/[‐‑–—]/g, "-");
    return words.every(word => /^(?:[cs]-|#)\d+$/.test(word)
      ? new RegExp(`(^|[^a-z0-9])${word}(?![a-z0-9])`).test(text)
      : text.includes(word)) && (!keys || includeUnlisted || decision(v, keys));
  });
}
export function source(v) {
  return `https://www.ourcommons.ca/members/en/votes/${v.session.replace("-", "/")}/${v.number}`;
}

export function debateLink(member, division) {
  const params = new URLSearchParams({mp:member});
  if (division && /^[CS]-\d+$/.test(division.bill) && /^\d+-\d+$/.test(division.session)) {
    params.set('bill',division.bill);
    params.set('session',division.session);
  }
  return 'https://coolcode.ca/hansardlines/#'+params;
}

// A bill code on its own uses the published bill field. A longer query remains
// a full-text search, including dates, division numbers and other motion words.
export function searchScope(votes, phrase, session, includeRelated) {
  const code = fold(phrase).replace(/[‐‑–—]/g, "-").toUpperCase();
  const bill = /^[CS]-\d+$/.test(code) ? code : "";
  const hits = matches(votes, phrase, null, true).filter(v => !session || v.session === session);
  const related = new Set(bill ? hits.filter(v => v.bill !== bill) : []);
  return {
    bill, related, official: hits.length - related.size,
    rows: includeRelated ? hits : hits.filter(v => !related.has(v))
  };
}

// These are browsing labels derived from House wording, not an official stage
// field. In particular, a reasoned amendment can start with “2nd reading”.
export function stageOf(v, related = false) {
  const text = v.subject;
  if (/proceedings on bill/i.test(text)) return related ? "Related procedure" : "Bill proceedings";
  if (related) return "Other title match";
  if (/\(report stage amendment\)/i.test(text)) return "Report-stage amendment";
  if (/\([^)]*\b(?:sub)?amendment\b[^)]*\)/i.test(text)) return "Other amendment";
  if (/^2nd reading/i.test(text)) return "Second reading";
  if (/^3rd reading/i.test(text)) return "Third reading";
  if (/^Concurrence at report stage/i.test(text)) return "Report-stage concurrence";
  if (/^Time allocation/i.test(text)) return "Time allocation";
  if (/^Motion respecting Senate amendments/i.test(text)) return "Senate amendments";
  if (/\(recommittal to a committee\)/i.test(text)) return "Recommittal";
  return "Other question";
}

// Both choices come from the same division object, even when another session
// reuses its number or another motion has the same title.
export function compareDivisions(rows, first, second) {
  return rows.map(v => {
    const entries = [decision(v, first), decision(v, second)];
    const joint = entries.every(value => value === "Yea" || value === "Nay");
    const result = !joint ? "excluded" : entries[0] === entries[1] ? "agree" : "split";
    return {v, entries, result};
  });
}

export function comparisonTotals(records) {
  const count = predicate => records.filter(predicate).length;
  const agree = count(r => r.result === "agree");
  const split = count(r => r.result === "split");
  return {
    agree, split, joint: agree + split, excluded: records.length - agree - split,
    bothYea: count(r => r.result === "agree" && r.entries[0] === "Yea"),
    bothNay: count(r => r.result === "agree" && r.entries[0] === "Nay"),
    members: [0, 1].map(i => ({
      paired: count(r => r.entries[i].includes("Paired")),
      missing: count(r => !r.entries[i])
    }))
  };
}
