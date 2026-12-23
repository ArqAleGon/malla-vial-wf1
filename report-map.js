const num=n=>(Math.round(n*100)/100).toString();
const hex=h=>{const n=parseInt(String(h).replace('#','').padEnd(6,'0').slice(0,6),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
let geoPromise;
export function loadGeo(json){return geoPromise??=Promise.all([json('data/territory-layers.json.gz'),json('data/cadastre.json')]).then(([t,c])=>({t,c}))}

const ringCache=new Map();
function rings(d){let r=ringCache.get(d);if(r)return r;r=[];let cur=null;for(const m of d.matchAll(/([MLZ])|(-?[\d.]+(?:e-?\d+)?),(-?[\d.]+(?:e-?\d+)?)/g)){if(m[1]==='M'){cur=[];r.push(cur)}else if(m[1]==='Z'){if(cur)cur.closed=true}else if(cur)cur.push([+m[2],+m[3]])}
  for(const c of r){let a=Infinity,b=Infinity,x=-Infinity,y=-Infinity;for(const p of c){if(p[0]<a)a=p[0];if(p[0]>x)x=p[0];if(p[1]<b)b=p[1];if(p[1]>y)y=p[1]}c.bb=[a,b,x,y]}
  ringCache.set(d,r);return r}
export const bboxPts=pts=>{let a=Infinity,b=Infinity,x=-Infinity,y=-Infinity;for(const p of pts){if(p[0]<a)a=p[0];if(p[0]>x)x=p[0];if(p[1]<b)b=p[1];if(p[1]>y)y=p[1]}return a===Infinity?null:[a,b,x,y]};
export const unionBox=(...bs)=>{bs=bs.filter(Boolean);return bs.length?[Math.min(...bs.map(b=>b[0])),Math.min(...bs.map(b=>b[1])),Math.max(...bs.map(b=>b[2])),Math.max(...bs.map(b=>b[3]))]:null};
const hit=(a,v)=>a[0]<=v[2]&&a[2]>=v[0]&&a[1]<=v[3]&&a[3]>=v[1];

// Segmentos de eje por soporte: agrupa apoyos contiguos de un WF en polilíneas
export function axisSegments(axis,ids){const list=[...ids].map(id=>({id,s:axis.supports[id]})).filter(o=>o.s).sort((a,b)=>a.s.start-b.s.start),segs=[];let cur=null,prevEnd=null;for(const{s}of list){if(!cur||s.start-prevEnd>40){cur=[];segs.push(cur)}cur.push(...s.centerPoints);prevEnd=s.end}return segs}
export function metersPerUnit(axis){const by=new Map();for(const[id,s]of Object.entries(axis.supports)){const wf=id.split(':')[0];if(!by.has(wf))by.set(wf,[]);by.get(wf).push(s)}let len=0;for(const list of by.values()){list.sort((a,b)=>a.start-b.start);const pts=list.flatMap(s=>s.centerPoints);for(let i=1;i<pts.length;i++)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])}return len?axis.meta.cadAxisLengthM/len:13}

export function fitView(box,w,{hMax=300,hMin=190,pad=.12,minSpan=34}={}){let[x0,y0,x1,y1]=box;let bw=Math.max(x1-x0,minSpan),bh=Math.max(y1-y0,minSpan);const cx=(x0+x1)/2,cy=(y0+y1)/2;bw*=1+2*pad;bh*=1+2*pad;let h=Math.min(hMax,Math.max(hMin,w*bh/bw));const ratio=w/h;if(bw/bh<ratio)bw=bh*ratio;else bh=bw/ratio;return{h,view:[cx-bw/2,cy-bh/2,cx+bw/2,cy+bh/2]}}

const PAL={bg:'#f3f6f8',manzana:'#e6eaee',manzanaLine:'#cdd5db',lote:'#d7dde2',road:'#b4bec6',roadText:'#6c7983',limit:'#c13a86',station:'#ead6b6',stationLine:'#a8793b',ueFaintEP:'#dff3f1',ueFaintEPLine:'#7cc5be',ueFaintMV:'#e8b36a',epFill:'#38cdbd',epLine:'#00695f',mvLine:'#e07a00',axis:'#2b3943',focus:'#e4002b',ink:'#142a3b'};
export const WF_COLORS={WF1:'#e4002b',WF2:'#f08a00',WF3:'#e6c200',WF4:'#00a651',WF5:'#0082c8',WF6:'#7a3fb8'};

export function drawMap(doc,geo,spec){
  const{x,y,w,h,view,ueLayers,axis,supportsMap,hl={},wfBands=null,detail=false,box=null,labelSupports=false,labelUEs=true,mpu}=spec,vw=view[2]-view[0],vh=view[3]-view[1],k=Math.min(w/vw,h/vh),ox=x+(w-vw*k)/2,oy=y+(h-vh*k)/2;
  const X=sx=>ox+(sx-view[0])*k,Y=sy=>oy+(sy-view[1])*k,P=p=>[X(p[0]),Y(p[1])];
  const ring=(r,o)=>{if(!hit(r.bb,view))return;const pts=[];let last=null;for(const p of r){const q=P(p);if(!last||Math.hypot(q[0]-last[0],q[1]-last[1])>.35){pts.push(q);last=q}}if(pts.length>1)doc.poly(pts,{...o,close:o.close??r.closed})};
  const path=(d,o)=>{for(const r of rings(d))ring(r,o)};
  doc.rect(x,y,w,h,hex(PAL.bg),null);
  doc.clip(x,y,w,h);
  const t=geo.t;
  if(detail){
    for(const [d] of geo.c.layers.MANZANA||[])path(d,{fill:hex(PAL.manzana),stroke:hex(PAL.manzanaLine),width:.25,close:true});
    if(k>1.6)for(const [d] of geo.c.layers.LOTE||[])path(d,{stroke:hex(PAL.lote),width:.15,close:true});
    for(const r of t.roads)path(r.path,{stroke:hex(PAL.road),width:r.major?.9:.5});
  }
  for(const l of t.limit)path(l.path,{stroke:hex(PAL.limit),width:detail?.9:.6,dash:[3,2]});
  for(const s of t.stations){const stBox=s.bbox;if(!hit(stBox,view))continue;for(const p of s.parts)path(p.path,{fill:hex(PAL.station),stroke:hex(PAL.stationLine),width:.5,close:true})}
  // UE no resaltadas
  for(const l of ueLayers.layers){if(hl.ueIds?.has(l.ue)||!hit(l.bbox,view))continue;if(l.kind==='EP')path(l.path,{fill:hex(PAL.ueFaintEP),stroke:hex(PAL.ueFaintEPLine),width:.4,close:true});else path(l.path,{stroke:hex(PAL.ueFaintMV),width:.9,dash:[2.5,1.5]})}
  // eje
  const bandsByWf=new Map();for(const id of Object.keys(axis.supports)){const wf=id.split(':')[0];if(!bandsByWf.has(wf))bandsByWf.set(wf,[]);bandsByWf.get(wf).push(id)}
  for(const[wf,ids]of bandsByWf)for(const seg of axisSegments(axis,ids))doc.poly(seg.map(P),{stroke:hex(wfBands?.[wf]||PAL.axis),width:wfBands?2.4:detail?1.4:1.1});
  // UE resaltadas
  doc.alpha(true);for(const l of ueLayers.layers)if(hl.ueIds?.has(l.ue)&&l.kind==='EP'&&hit(l.bbox,view))path(l.path,{fill:hex(PAL.epFill),close:true});doc.alpha(false);
  for(const l of ueLayers.layers){if(!hl.ueIds?.has(l.ue)||!hit(l.bbox,view))continue;if(l.kind==='EP')path(l.path,{stroke:hex(PAL.epLine),width:detail?1.2:.9,close:true});else path(l.path,{stroke:hex(PAL.mvLine),width:detail?2.2:1.6,dash:[4,2]})}
  for(const f of hl.free||[])if(f.ids?.size)for(const seg of axisSegments(axis,f.ids))doc.poly(seg.map(P),{stroke:hex(f.color),width:detail?6:4.5,cap:0});
  // tramo resaltado
  if(hl.supportIds?.size)for(const seg of axisSegments(axis,hl.supportIds))doc.poly(seg.map(P),{stroke:hex(PAL.focus),width:detail?3:2.6,cap:1});
  // apoyos
  const placed=[];
  let lastDot=null;if(hl.supportIds?.size)for(const id of [...hl.supportIds].sort((a,b)=>(supportsMap.get(a)?.meter||0)-(supportsMap.get(b)?.meter||0))){const s=supportsMap.get(id);if(!s?.xy||s.xy[0]<view[0]||s.xy[0]>view[2]||s.xy[1]<view[1]||s.xy[1]>view[3])continue;const[px,py]=P(s.xy);if(lastDot&&Math.hypot(lastDot[0]-px,lastDot[1]-py)<4.5)continue;lastDot=[px,py];if(detail||labelSupports)doc.circle(px,py,1.7,hex('#ffffff'),hex(PAL.focus));}
  // etiquetas UE
  if(labelUEs&&hl.ueIds?.size&&(detail||hl.ueIds.size<=4))for(const l of ueLayers.layers){if(!hl.ueIds.has(l.ue)||!hit(l.bbox,view))continue;const c=[(l.bbox[0]+l.bbox[2])/2,(l.bbox[1]+l.bbox[3])/2],[px,py]=P(c);if(px<x+14||px>x+w-14||py<y+8||py>y+h-8||placed.some(q=>Math.hypot(q[0]-px,q[1]-py)<30))continue;placed.push([px,py]);doc.label(px,py,l.ue,{size:detail?8:6,bold:true,color:hex(l.kind==='EP'?'#004f48':'#8a4a00'),center:true,halo:true})}
  if(detail&&labelSupports&&hl.supportIds){const items=[...hl.supportIds].map(id=>supportsMap.get(id)).filter(s=>s?.xy&&s.xy[0]>=view[0]&&s.xy[0]<=view[2]&&s.xy[1]>=view[1]&&s.xy[1]<=view[3]).sort((a,b)=>a.meter-b.meter);for(const s of items){const[px,py]=P(s.xy);if(placed.some(q=>Math.hypot(q[0]-px,q[1]-py)<30))continue;placed.push([px,py]);doc.label(px+3,py-4,s.support,{size:5.5,bold:true,color:hex(PAL.ink),halo:true})}}
  // nombres de vías
  if(detail)for(const r of t.roads){if(!r.major||!r.xy||r.xy[0]<view[0]||r.xy[0]>view[2]||r.xy[1]<view[1]||r.xy[1]>view[3])continue;const[px,py]=P(r.xy);if(placed.some(q=>Math.hypot(q[0]-px,q[1]-py)<40))continue;placed.push([px,py]);let a=r.angle||0;if(a>90)a-=180;if(a<=-90)a+=180;doc.label(px,py,r.text||r.label,{size:5.2,color:hex(PAL.roadText),angle:a,center:true,halo:true})}
  // estaciones
  for(const s of t.stations){if(!hit(s.bbox,view))continue;const[px,py]=P(s.center);if(!detail){doc.rect(px-2,py-2,4,4,hex(PAL.stationLine),null);doc.label(px+3,py+7,s.code,{size:4.6,color:hex(PAL.stationLine),bold:true,halo:true})}else doc.label(px,py,s.code,{size:7,bold:true,color:hex('#6b4a1c'),center:true,halo:true})}
  // recuadro del detalle (mapa general)
  if(box&&!(box[0]<=view[0]&&box[2]>=view[2]))doc.poly([[box[0],box[1]],[box[2],box[1]],[box[2],box[3]],[box[0],box[3]]].map(P),{stroke:hex(PAL.focus),width:1,close:true,dash:[3,2]});
  doc.unclip();
  doc.rect(x,y,w,h,null,hex('#7e8e9a'));
  // escala y norte
  const metersPerPt=mpu/k,nice=[20,50,100,200,500,1000,2000,5000],target=w*.22*metersPerPt,len=nice.filter(n=>n<=target).pop()||nice[0],lenPt=len/metersPerPt,ink=hex('#142a3b'),sy=y+h-8;
  doc.rect(x+6,y+h-18,lenPt+Math.max(20,String(len).length*5+14),13,[1,1,1],null);doc.poly([[x+10,sy],[x+10+lenPt,sy]],{stroke:ink,width:1});doc.poly([[x+10,sy-3],[x+10,sy+1]],{stroke:ink,width:1});doc.poly([[x+10+lenPt,sy-3],[x+10+lenPt,sy+1]],{stroke:ink,width:1});doc.text(x+14+lenPt,sy+1.5,len>=1000?`${len/1000} km`:`${len} m`,{size:5.5,bold:true});
  doc.rect(x+w-20,y+5,15,20,[1,1,1],null);doc.poly([[x+w-12.5,y+7],[x+w-16,y+17],[x+w-12.5,y+14.5],[x+w-9,y+17]],{fill:hex('#142a3b'),close:true});doc.text(x+w-20,y+23.5,'N',{size:6,bold:true,align:'center',w:15});
  return{k,view}
}
