// The House publishes riding names, not Elections Canada codes. Restrict
// matches to an unambiguous district in the 2025 map and the actual roll.
const key = (name,province) => [name,province].map(s => s.normalize('NFD')
  .replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'')).join('/');
export function indexDistricts(rows,profiles,votes) {
  const byCode=new Map(), byName=new Map(), byMember=new Map();
  for(const [id,name,province,margin,turnout] of rows) {
    if(!/^\d{5}$/.test(id) || byCode.has(id)) throw Error('Invalid district code');
    const k=key(name,province);
    const d={id,name,province,margin,turnout,members:new Set()};
    byName.set(k,byName.has(k)?null:d);
    byCode.set(id,d);
  }
  const seen=new Set();
  for(const vote of votes) {
    if(vote.session!=='45-1')continue;
    for(const group of vote.roll)for(const index of group) {
      if(seen.has(index))continue;
      seen.add(index);
      const [mp,,name,province]=profiles[index];
      const district=byName.get(key(name,province));
      if(!district)continue;
      district.members.add(mp);
      if(!byMember.has(mp))byMember.set(mp, new Set());
      byMember.get(mp).add(district);
    }
  }
  return {byCode,byMember};
}

export function districtAt(params,index) {
  if(params.getAll('district').length!==1 || params.getAll('session').length!==1 ||
     params.get('session')!=='45-1' || ['mp','riding','province'].some(k=>params.has(k))) return null;
  return index.byCode.get(params.get('district')) || null;
}
