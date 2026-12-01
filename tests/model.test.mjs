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
