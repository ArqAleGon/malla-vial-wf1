const NS='http://www.w3.org/2000/svg';
const $=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat('es-CO',{maximumFractionDigits:1});
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function svg(tag,attrs,parent){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent?.append(el);return el}
function bounds(items){return [Math.min(...items.map(b=>b[0])),Math.min(...items.map(b=>b[1])),Math.max(...items.map(b=>b[2])),Math.max(...items.map(b=>b[3]))]}
export async function mountTerritory({setView,getView,supports,selectSupport,fresh=false}){
 const response=await fetch('data/territory-layers.json.gz'+(fresh?'?sync='+Date.now():''),{cache:fresh?'no-store':'default',signal:AbortSignal.timeout(45000)});if(!response.ok)throw Error('No se pudieron cargar las capas territoriales');
 const layers=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
 const map=$('map'),sources=new Map(layers.meta.sources.map(s=>[s.key,s])),matches=new Map(layers.matches.map(m=>[m.column,m]));
 const state={};for(const key of ['roads','stations','limit','piles','names'])state[key]=$('layer-'+key).checked;let frame=0,active=null;
 const groups={};for(const key of ['roads','limit','piles','stations','names']){groups[key]=$('territory-'+key);groups[key].replaceChildren();groups[key].style.display=state[key]?'':'none'}
 const annotations=$('territory-text');
 function frameBox(b,padding=4){const rect=map.getBoundingClientRect(),ratio=rect.width/rect.height||1;let w=Math.max(16,b[2]-b[0]+padding*2),h=Math.max(16,b[3]-b[1]+padding*2);if(w/h<ratio)w=h*ratio;else h=w/ratio;setView([(b[0]+b[2]-w)/2,(b[1]+b[3]-h)/2,w,h])}
 function info(title,body){$('territorial-detail').innerHTML=`<strong>${escape(title)}</strong><p>${body}</p>`}
 function highlight(el){if(active)active.classList.remove('geo-selected');active=el;el?.classList.add('geo-selected')}
 function geometry(layer,item,attrs,handler){const el=svg('path',{d:item.path,...attrs,'data-record':item.id??'','vector-effect':'non-scaling-stroke'},groups[layer]);svg('title',{},el).textContent=attrs['aria-label']||'';if(handler){el.classList.add('geo-interactive');el.addEventListener('click',event=>{event.stopPropagation();highlight(el);handler()})}return el}
 for(const item of layers.limit)geometry('limit',item,{class:'intervention-line','aria-label':'Límite de intervención L1MB · Limite PLMB.shp'},()=>info('Límite de intervención L1MB',`${escape(layers.meta.limitNote)}<br>Fuente: ${escape(sources.get('limit').shape)} · registro ${item.id} · capa «${escape(item.sourceLayer)}».`));
 const roadNodes=new Map(),pileNodes=new Map();
 function renderGeometry(){const [x,y,w,h]=getView(),over=b=>b[0]<x+w&&b[2]>x&&b[1]<y+h&&b[3]>y;
  const roads=state.roads&&w<500?layers.roads.filter(r=>over([r.xy[0]-r.length,r.xy[1]-r.length,r.xy[0]+r.length,r.xy[1]+r.length])):[],piles=state.piles&&w<240?layers.piles.filter(p=>over(p.bbox)):[];
  for(const [items,nodes,layer] of [[roads,roadNodes,'roads'],[piles,pileNodes,'piles']]){const ids=new Set(items.map(i=>i.id));for(const [id,node] of nodes)if(!ids.has(id)){node.remove();nodes.delete(id)}for(const item of items)if(!nodes.has(item.id)){const node=layer==='roads'?geometry('roads',item,{class:'road-context','pointer-events':'none'}):geometry('piles',item,{class:'pile-geometry','aria-label':`Pilas 2022 · registro ${item.id}`},()=>info(`Pilas · registro ${item.id}`,`PLMB_PILAS_062022.shp · ${escape(layers.meta.pilesNote)}`));nodes.set(item.id,node)}}
 }
 for(const station of layers.stations){
  for(const [i,part] of station.parts.entries())geometry('stations',{...part,id:`${station.code}-${i}`},{class:'station-footprint','data-station':station.code,'data-part':part.role,'data-source':station.source,'fill-rule':'evenodd','aria-label':`${station.code} · ${part.name} · ${station.source}`},()=>info(`${station.code} · ${station.name}`,`Huella Documental / Predial · ${escape(part.name)} · fuente ${escape(station.source)}.${part.areaM2?` Área declarada del componente: ${fmt.format(part.areaM2)} m².`:''}`));
 }
 const nameElements=[];
 for(const item of layers.names){const dot=svg('circle',{cx:item.xy[0],cy:item.xy[1],r:.3,class:'pile-name-point','data-pile-name':item.name,'vector-effect':'non-scaling-stroke'},groups.names);svg('title',{},dot).textContent=`${item.name} · Nombre Pilas PLMB.shp · registro ${item.id}`;dot.addEventListener('click',event=>{event.stopPropagation();showName(item);highlight(dot)});nameElements.push([item,dot])}
 function showName(item){const links=layers.matches.filter(m=>m.pointId===item.id);info(`Pila ${item.name}`,`Nombre Pilas PLMB.shp · registro ${item.id}.<br>Este / Norte: ${fmt.format(item.native[0])} / ${fmt.format(item.native[1])} m.${links.length?`<br>${links.map(m=>`WF1!${escape(m.column)}33 · diferencia entre fuentes: ${fmt.format(m.distanceMeters)} m. <button type="button" data-wf1-column="${escape(m.column)}">Ver apoyo WF1</button>`).join('<br>')}`:'<br>Sin correspondencia nominal única con los apoyos de WF1.'}`);$('territorial-detail').querySelectorAll('[data-wf1-column]').forEach(b=>b.onclick=()=>selectSupport(b.dataset.wf1Column))}
 function describeSupport(column){const m=matches.get(column);if(!m)return;info(`Cruce territorial · ${m.support}`,m.pointId?`Coincidencia exacta con Nombre Pilas PLMB.shp, registro ${m.pointId}. Distancia entre el punto aportado y la posición WF1 calculada sobre el DWG: <b>${fmt.format(m.distanceMeters)} m</b>. Se conservan ambas posiciones y sus fuentes.`:'No hay coincidencia nominal única con Nombre Pilas PLMB.shp. Se conserva la posición WF1 calculada sobre el DWG.');}
 function refresh(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;renderGeometry();renderLabels()})}
 function renderLabels(){
  const matrix=map.getScreenCTM(),rect=map.getBoundingClientRect();if(!matrix||!rect.width||!rect.height)return;
  annotations.replaceChildren();const unit=1/matrix.a,occupied=[],labelsByName=new Map();let roadCount=0;
  const screen=p=>[matrix.a*p[0]+matrix.e,matrix.d*p[1]+matrix.f];
  const inside=(p,margin=20)=>p[0]>=rect.left+margin&&p[0]<=rect.right-margin&&p[1]>=rect.top+margin&&p[1]<=rect.bottom-margin;
  function place(text,xy,angle,className,size=12,force=false){
   const p=screen(xy),w=text.length*size*.57+10,h=size+6,r=angle*Math.PI/180,bw=Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r)),bh=Math.abs(w*Math.sin(r))+Math.abs(h*Math.cos(r));
   if(!inside(p))return false;const box=[p[0]-bw/2,p[1]-bh/2,p[0]+bw/2,p[1]+bh/2];
   if(!force&&occupied.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1]))return false;
   occupied.push(box);const el=svg('text',{x:xy[0],y:xy[1],transform:`rotate(${angle} ${xy[0]} ${xy[1]})`,class:className,'text-anchor':'middle','dominant-baseline':'central','font-size':size*unit,'stroke-width':3*unit},annotations);el.textContent=text;return el;
  }
  if(state.stations)for(const s of layers.stations){const pos=[s.center[0],s.bbox[1]-12*unit];place(s.code,pos,0,'station-name',14)}
  // Reserva espacio para los apoyos del seguimiento, que conservan sus propios rótulos.
  for(const el of $('map-labels').children){if(el.parentNode.style.display==='none')break;const b=el.getBoundingClientRect();if(b.width)occupied.push([b.left-3,b.top-2,b.right+3,b.bottom+2])}
  if(state.roads)for(const r of layers.roads){
   const p=screen(r.xy);if(!inside(p)||r.length/unit<38)continue;
   const seen=labelsByName.get(r.text)||[];if(seen.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<220))continue;
   const el=place(r.text,r.xy,r.angle,'street-name',12);if(el){svg('title',{},el).textContent=`${r.label}${r.alternate?' · '+r.alternate:''} · MVIETIQUET · OBJECTID ${r.objectId}`;seen.push(p);labelsByName.set(r.text,seen);roadCount++}
   if(roadCount>=150)break;
  }
  const near=getView()[2]<180;
  for(const [item,dot] of nameElements){dot.setAttribute('r',2.6*unit);dot.style.display=state.names&&near?'':'none';if(!state.names||!near)continue;
   const match=layers.matches.find(m=>m.pointId===item.id),wf=supports.find(s=>s.column===match?.column);
   if(wf&&Math.hypot(...[item.xy[0]-wf.xy[0],item.xy[1]-wf.xy[1]])/unit<15)continue;
   place(item.name,[item.xy[0]+8*unit,item.xy[1]-8*unit],0,'pile-name',11);
  }
  $('road-label-status').textContent=state.roads?(roadCount?`${roadCount} rótulos viales visibles`:'Acerca el mapa para leer la nomenclatura'):'Nomenclatura desactivada';
 }
 for(const key of Object.keys(state)){$('layer-'+key).onchange=e=>{state[key]=e.target.checked;groups[key].style.display=state[key]?'':'none';refresh()}}
 $('station-opacity').oninput=e=>{$('territory-stations').style.setProperty('--footprint-opacity',e.target.value/100);$('station-opacity-value').textContent=e.target.value+' %'};
 $('fit-l1').onclick=()=>frameBox(bounds([...layers.limit.map(x=>x.bbox),...layers.stations.map(x=>x.bbox)]),12);
 $('pile-search-form').onsubmit=e=>{e.preventDefault();const q=$('pile-search').value.trim().toUpperCase(),item=layers.names.find(n=>n.name.toUpperCase()===q);if(!item){info('Buscar pila',`No se encontró «${escape(q)}» en los 745 nombres aportados.`);return}state.names=$('layer-names').checked=true;groups.names.style.display='';frameBox([item.xy[0],item.xy[1],item.xy[0],item.xy[1]],12);showName(item);$('layers-close').click()};
 $('territory-source-table').innerHTML='<table><thead><tr><th>Capa / archivo</th><th>Contenido incorporado</th><th>Procedencia</th><th>Descarga</th></tr></thead><tbody>'+layers.meta.sources.map(s=>`<tr><td><b>${escape(s.title)}</b><small>${escape(s.archive||s.shape)}</small></td><td>${fmt.format(s.count)} ${s.key==='stations'?'estaciones':s.key==='roads'?'segmentos con rótulo':'registros'}${s.parts?`<small>${fmt.format(s.parts)} partes</small>`:''}</td><td>${s.key==='stations'?'Documental / Predial':s.key==='roads'?'MapaBaseBogota · campo MVIETIQUET':'Carpeta EspacioPublico'}<small>${s.fileDate?`Fecha del archivo: ${s.fileDate.slice(0,10)}`:''}</small></td><td>${s.download?`<a href="data/${escape(s.download)}" download>GeoJSON${s.download.endsWith('.gz')?' comprimido':''}</a>`:'En el mapa'}</td></tr>`).join('')+'</tbody></table>';
 $('territory-source-notes').innerHTML=`<p>${escape(layers.meta.limitNote)}</p><p>${escape(layers.meta.stationNote)}</p><p>${escape(layers.meta.pilesNote)}</p><p>Nomenclatura: MVIETIQUET y nombre alterno de Malla_Vial_Integral_Bogota_D_C.shp, entorno de 450 m del límite aportado. Los textos se distribuyen según el zoom. La fecha de vigencia catastral no está declarada.</p><p>${escape(layers.meta.matchNote)} Se encontraron ${layers.matches.filter(m=>m.pointId).length} coincidencias únicas entre 129 apoyos; la distancia máxima entre fuentes es ${fmt.format(Math.max(...layers.matches.map(m=>m.distanceMeters||0)))} m.</p><details><summary>Ver trazabilidad y huellas digitales</summary>${layers.meta.sources.map(s=>`<p><b>${escape(s.shape)}</b><br>SHA-256: <code>${escape(s.shapeSha256)}</code>${s.sha256?`<br>SHA-256 del RAR: <code>${escape(s.sha256)}</code>`:''}</p>`).join('')}</details>`;
 const observer=new ResizeObserver(refresh);observer.observe(map);refresh();
 return {refresh,describeSupport,layers,state,dispose(){observer.disconnect();cancelAnimationFrame(frame)}};
}
