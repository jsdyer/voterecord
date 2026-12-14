import assert from "node:assert/strict";
import test from "node:test";
import {decision, matches, memberProfiles, members, source} from "../web/model.mjs";
const profiles=[[9,"René Exemple","Québec","Quebec","A"],[9,"René Exemple","Québec","Quebec","B"],[11,"A. Other","Halifax West","Nova Scotia","C"]];
const votes=[
  {session:"45-1",number:54,date:"2026-01-22",subject:"An amendment to Bill C-5",bill:"C-5",roll:[[1],[2],[1]]},
  {session:"45-1",number:58,date:"2026-02-03",subject:"Étude du budget",bill:"",roll:[[],[2],[]]}
];
test("join by person ID retains historical caucus variants and simultaneous pairing",()=>{
  const ids=memberProfiles(profiles,9);
  assert.deepEqual([...ids],[0,1]); assert.equal(decision(votes[0],ids),"Yea + Paired");
  assert.equal(members(profiles).length,2);
  assert.equal(decision(votes[1],ids),"");
  assert.deepEqual(matches(votes,"",ids,false),[votes[0]]);
  assert.deepEqual(matches(votes,"",ids,true),votes);
});
test("search accents, bill, motion and newly supplied division",()=>{
  assert.deepEqual(matches(votes,"ETUDE",null,false),[votes[1]]);
  assert.deepEqual(matches(votes,"C‑5 2026",null,false),[votes[0]]);
  assert.equal(source(votes[1]),"https://www.ourcommons.ca/members/en/votes/45/1/58");
});
import {ridingMembers} from "../web/model.mjs";
test("match whole riding and province across accents, punctuation and changes of member",()=>{
  const rows=[...profiles,[12,"B","Halifax—West","Nova Scotia","C"]];
  assert.deepEqual([...ridingMembers(rows,"Halifax West","Nova Scotia")],[11,12]);
  assert.deepEqual([...ridingMembers(rows,"Quebec","Québec")],[9]);
  assert.equal(ridingMembers(rows,"Halifax","Nova Scotia").size,0);
  assert.equal(ridingMembers(rows,"Halifax West","Ontario").size,0);
});
test("C-5 and #5 do not match C-50 or #54",()=>{
  assert.equal(matches(votes,"#5",null,false).length,0);
  assert.equal(matches([{...votes[0],subject:"Bill C-50",bill:"C-50"}],"C-5",null,false).length,0);
});

import {debateLink} from "../web/model.mjs";
test("member and bill links keep session and reject prose",()=>{
  assert.equal(debateLink(30552,{bill:"C-39",session:"45-1"}),"https://coolcode.ca/hansardlines/#mp=30552&bill=C-39&session=45-1");
  assert.equal(debateLink(30552,{bill:"Budget",session:"45-1"}),"https://coolcode.ca/hansardlines/#mp=30552");
});

import {readFileSync} from "node:fs";
import {compareDivisions, comparisonTotals, searchScope, stageOf} from "../web/model.mjs";
test("exact codes retain session and distinguish motion mentions from bill fields", () => {
  const mention = {...votes[0], number:55, bill:"", subject:"Proceedings on Bill C-5"};
  const extra = {...votes[0], session:"46-1"};
  const all = [...votes, mention, extra, {...mention, number:56, subject:"Bill C-50"}];
  const narrow = searchScope(all, " c‑5 ", "45-1", false);
  assert.deepEqual(narrow.rows, [votes[0]]);
  assert.deepEqual([...narrow.related], [mention]);
  assert.deepEqual(searchScope(all, "C-5", "45-1", true).rows, [votes[0],mention]);
  assert.deepEqual(searchScope(all, "C-5", "", false).rows, [votes[0],extra]);
  assert.deepEqual(searchScope(all, "C-5 proceedings", "", false).rows, [mention]);
  assert.equal(stageOf(mention,true),"Related procedure");
  assert.equal(stageOf({subject:"2nd reading of Bill C-43 (reasoned amendment)"}),"Other amendment");
});
test("paired flags and missing entries never contribute to joint decisions", () => {
  const rows = [...votes,{...votes[0],session:"46-1",roll:[[0],[2],[]]}];
  const results = compareDivisions(rows,memberProfiles(profiles,9),memberProfiles(profiles,11));
  assert.deepEqual(results.map(r => r.result), ["excluded","excluded","split"]);
  assert.deepEqual(comparisonTotals(results), {
    agree:0, split:1, excluded:2, joint:1, bothYea:0, bothNay:0,
    members:[{paired:1,missing:1},{paired:0,missing:0}]
  });
  assert.equal(comparisonTotals(results.slice(0,2)).joint,0);
});
test("Van Popta and Miedema on C-5 and the first 250 divisions of 45-1", () => {
  const data = JSON.parse(readFileSync(new URL("../web/data/divisions.json",import.meta.url)));
  const sample = data.votes.filter(v => v.session === "45-1" && v.number <= 250);
  const compare = rows => compareDivisions(rows, memberProfiles(data.profiles,105811), memberProfiles(data.profiles,122428));
  const exact = compare(searchScope(sample,"C-5","45-1",false).rows);
  assert.deepEqual(comparisonTotals(exact), {
    agree:10, split:3, joint:13, excluded:0, bothYea:7, bothNay:3,
    members:[{paired:0,missing:0},{paired:0,missing:0}]
  });
  const splits = exact.filter(r => r.result === "split");
  assert.deepEqual(splits.map(r => r.v.number), [29,25,24]);
  assert.ok(splits.every(r => stageOf(r.v) === "Report-stage amendment"));
  assert.deepEqual(exact.filter(r => stageOf(r.v)==="Third reading").map(r => r.entries), [["Yea","Yea"],["Yea","Yea"]]);
  const all = searchScope(sample,"C-5","45-1",true);
  assert.deepEqual([...all.related].map(r => r.number), [12,11]);
  assert.equal(comparisonTotals(compare(all.rows)).agree,12);
  assert.deepEqual(comparisonTotals(compare(sample)), {
    agree:63, split:184, joint:247, excluded:3, bothYea:39, bothNay:24,
    members:[{paired:3,missing:0},{paired:0,missing:0}]
  });
});
