import test from 'node:test';
import assert from 'node:assert/strict';
import {indexDistricts,districtAt} from '../web/election.mjs';
import {districts} from '../web/election-map.mjs';

test('The April 2025 map has one district per code and matches only 45-1 roll participants',()=>{
  const profiles=[
    [101,'A','Halifax','Nova Scotia'],
    [102,'B','Halifax','Nova Scotia'],
    [103,'C','Halifax','Ontario'],
    [104,'D','Halifax West','Nova Scotia'],
    [105,'E','Halifax','Nova Scotia']
  ];
  const votes=[{session:'44-1',roll:[[1]]},{session:'45-1',roll:[[0,2],[3],[4]]}];
  const map=indexDistricts(districts,profiles,votes);
  assert.equal(map.byCode.size,343);
  assert.deepEqual(map.byCode.get('12006').members,new Set([101,105]));
  assert.equal(map.byCode.get('12006').margin,22947);
  assert.deepEqual(map.byMember.get(105),new Set([map.byCode.get('12006')]));
  assert.ok(!map.byMember.has(102));
  assert.ok(!map.byMember.has(103));
});

test('Riding names can differ by accents or dashes but ambiguous names are never guessed',()=>{
  const profiles=[[101,'A','Chateau--Nord','Quebec']];
  const votes=[{session:'45-1',roll:[[0]]}];
  const rows=[['24001','Château—Nord','Québec',84,56]];
  assert.ok(indexDistricts(rows,profiles,votes).byMember.has(101));
  assert.throws(()=>indexDistricts([...rows,...rows],profiles,votes));
  rows.push(['24002','Chateau Nord','Québec',125,45]);
  assert.equal(indexDistricts(rows,profiles,votes).byMember.size,0);
});

test('Only a single known district, scoped to House session 45-1, can select an election',()=>{
  const map=indexDistricts(districts,[],[]);
  const parse=fragment=>districtAt(new URLSearchParams(fragment),map);
  const sample='district=12006&session=45-1';
  assert.equal(parse(sample+'&q=C-5').name,'Halifax');
  for(const q of ['district=12006','district=99999&session=45-1','district=12006&session=44-1',
    sample+'&district=12006',sample+'&session=45-1',sample+'&mp=101',sample+'&province=Ontario',
    sample+'&riding=Halifax'])assert.equal(parse(q),null,q);
});
