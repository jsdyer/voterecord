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
