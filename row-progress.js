// Each Excel position owns half of each adjacent support interval.
// Lateral offsets are diagrammatic, never construction footprint polygons.
// SVG y grows south: the right normal toward increasing chainage is [-dy, dx].
export function buildRowTraces(supports, rowRecords, visibleRecords, {offset = 0, includeEmpty = false} = {}) {
  const records = new Map(rowRecords.map(r => [r.supportId, r]));
  const visible = new Set(visibleRecords.map(r => r.id));
  const ordered = supports.filter(s => !records.get(s.id)?.duplicateOf)
    .slice().sort((a, b) => Number.isFinite(a.meter)&&Number.isFinite(b.meter) ? a.meter-b.meter||a.columnIndex-b.columnIndex : a.columnIndex-b.columnIndex);
  const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  const normal=(a,b)=>{if(!a||!b)return null;const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);return length>1e-9?[-dy/length,dx/length]:null};
  const move=(p,n,d)=>[p[0]+n[0]*d,p[1]+n[1]*d];
  return ordered.flatMap((s, i) => {
    const r = records.get(s.id);
    if (!s.xy || !r || (!r.hasActivity && !includeEmpty) || !visible.has(r.id)) return [];
    const previous = ordered[i - 1], next = ordered[i + 1];
    // Do not skip supports without coordinates, or connect across such gaps.
    const start = previous?.xy ? mid(previous.xy, s.xy) : s.xy;
    const end = next?.xy ? mid(s.xy, next.xy) : s.xy;
    const centerPoints=[start,s.xy,end],direction=r.side==='Gibraltar'?-1:r.side==='Calle 72'?1:0;
    let points=centerPoints;
    if(offset>0){
      if(!direction)return [];
      const before=normal(previous?.xy,s.xy),after=normal(s.xy,next?.xy);
      if(!before&&!after)return []; // No fabricated heading for an isolated coordinate.
      const a=before||after,b=after||before,sum=[a[0]+b[0],a[1]+b[1]],length=Math.hypot(...sum);
      // Bounded join follows bends without long spikes at sharp reversals.
      const m=length>1e-6?sum.map(v=>v/length):b;
      const factor=Math.min(2,1/Math.max(.5,m[0]*b[0]+m[1]*b[1]));
      const distance=offset*direction;
      points=[move(start,a,distance),move(s.xy,m,distance*factor),move(end,b,distance)];
    }
    if(direction<0)points=points.slice().reverse();
    return [{record:r,support:s,points,centerPoints,direction,lateralOffset:offset*direction}];
  });
}
