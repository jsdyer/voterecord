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
