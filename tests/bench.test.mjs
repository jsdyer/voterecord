import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ballot, motions, review, rosterForSession} from "../web/bench-model.mjs";

const {votes, profiles} = JSON.parse(readFileSync(new URL("../web/data/divisions.json", import.meta.url)));
const rows = ballot(votes);
const answers = ["Yea", "Nay", "Skipped", "Yea", "Nay"];

test("motions bind to one session, number and date, including separate C-5 questions", () => {
  assert.deepEqual(rows.map(r => r.vote.number), [94, 50, 25, 33, 34]);
  assert.deepEqual(rows[0].vote.totals, [164,164,10]);
  assert.ok(rows[0].casting.endsWith("/sitting-100/journals"));
  assert.deepEqual(rows[1].vote.totals, [170,168,0]);
  assert.match(rows[2].vote.subject, /report stage amendment.*Motion 5/);
  assert.match(rows[3].vote.subject, /3rd reading.*Part 1/);
  assert.match(rows[4].vote.subject, /3rd reading.*Part 2/);
  for (const row of rows) {
    assert.equal(row.vote.session, "45-1");
    assert.ok(row.en[0].endsWith("?") && row.fr[0].endsWith("?"));
    assert.ok(row.en[1] && row.fr[1] && row.background[2].startsWith("https://"));
  }
  const other = votes.filter(v => v !== rows[0].vote);
  assert.deepEqual(ballot([...other, {...rows[0].vote, session: "44-1"}]), []);
  assert.deepEqual(ballot([...other, {...rows[0].vote, date: "2025-02-03"}]), []);
  const extra = votes.find(v => v.number === 26 && v.session === "45-1");
  assert.equal(ballot(votes, [...motions, extra]).length, 6);
});

test("skips, missing entries and pairings do not count as differences", () => {
  const popta = review(rows, answers, profiles, 105811);
  assert.equal(popta.counted, 4);
  assert.equal(popta.agreed, 3);
  assert.equal(popta.results[2].entry, "Yea");
  const miedema = review(rows, answers, profiles, 122428);
  assert.equal(miedema.agreed, 1);
  assert.equal(miedema.results[0].profile[2], "Halifax");
  assert.equal(review(rows, answers, profiles, 96081).results[0].entry, "Paired");
  assert.equal(review(rows, answers, profiles, 88961).results[0].entry, "");
  assert.equal(review(rows, Array(5).fill("Skipped"), profiles, 105811).counted, 0);
});

test("use only the dated roll profile for caucus and keep combined pairing flags", () => {
  const people = [[1,"M","A","BC","Before"], [1,"M","B","BC","After"], [2,"N","C","BC","Other"]];
  const v = [
    {session:"45-1", roll:[[0],[],[0]]},
    {session:"45-1", roll:[[],[1],[]]},
    {session:"44-1", roll:[[],[2],[]]}
  ];
  const roster = rosterForSession(people, v);
  assert.deepEqual(roster.map(m => m.id), [1]);
  assert.deepEqual([...roster[0].ridings], ["A","B"]);
  const r = review(v.map(vote => ({vote})), ["Yea","Nay","Yea"], people, 1);
  assert.equal(r.counted, 1);
  assert.equal(r.agreed, 1);
  assert.equal(r.results[0].entry, "Yea + Paired");
  assert.equal(r.results[0].profile[4], "Before");
  assert.equal(r.results[1].profile[4], "After");
  assert.equal(r.results[2].profile, undefined);
});
