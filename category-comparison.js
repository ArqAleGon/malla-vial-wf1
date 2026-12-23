import {buildRowTraces} from './row-progress.js';
export function categoryCondition(record){
 if(!record.hasActivity)return 'none';
 if(record.state==='Terminado')return 'released';
 if(['En Ejecución','Sin Iniciar'].includes(record.state))return 'pending';
 return 'unclear';
}
export function compareSupport(records){
 const result={released:[],pending:[],unclear:[],none:[]};
 for(const r of records)if(!r.duplicateOf)result[categoryCondition(r)].push(r);
 return result;
}
export function buildCategoryTraces(supports,records,via,unit=1){
 const rowIds=[...new Set(records.map(r=>r.row))].sort((a,b)=>a-b);
 const lanes=new Map();
 for(const side of ['Gibraltar','Calle 72']){
  const ordered=rowIds.filter(row=>records.some(r=>r.row===row&&r.side===side)).sort((a,b)=>Math.abs(a-via)-Math.abs(b-via));
  ordered.forEach((row,index)=>lanes.set(row,index));
 }
 return rowIds.flatMap(row=>{
  const rr=records.filter(r=>r.row===row),visible=rr.filter(r=>!r.duplicateOf),rank=lanes.get(row);
  return buildRowTraces(supports,rr,visible,{offset:(14+rank*11)*unit,includeEmpty:true}).map(t=>({...t,lane:rank,condition:categoryCondition(t.record)}));
 });
}
