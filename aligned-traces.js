export function alignedTraces(geometry,supports,records){
 const supportMap=new Map(supports.map(s=>[s.id,s]));
 return records.flatMap(record=>{const band=geometry?.bands[record.id],anchor=geometry?.supports[record.supportId],support=supportMap.get(record.supportId);if(!band||!anchor||!support||record.duplicateOf)return [];
  return [{...band,record,support:{...support,xy:anchor.xy},centerPoints:anchor.centerPoints,direction:record.side==='Gibraltar'?-1:1,lateralOffset:band.offsetM}];
 });
}
