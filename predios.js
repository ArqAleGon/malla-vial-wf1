const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const fieldNames={LotCodigo:'Código de lote',PreChip:'CHIP',PreClase:'Clase',PreDirecc:'Dirección',Matricula:'Matrícula',PH:'Propiedad horizontal',Propietari:'Propietario (fuente)',BIC:'BIC',Plan_Parci:'Plan parcial',Tramo:'Tramo de la fuente',Sentido:'Sentido de la fuente',Areas_Espe:'Áreas especiales',OBSERVACIO:'Observaciones',RT:'RT',Gerente:'Gerente (fuente)',Estado:'Estado predial'};
export async function mountPredios({setView,getView,info,fresh=false}){
 const response=await fetch('data/predios-adicionales.json',{cache:fresh?'no-store':'default',signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw Error('No se pudieron cargar los predios adicionales');
 const data=await response.json(),group=$('territory-predios');group.replaceChildren();let selected=null,visible=data.items;
 const nodes=new Map();
 const box=items=>[Math.min(...items.map(i=>i.bbox[0])),Math.min(...items.map(i=>i.bbox[1])),Math.max(...items.map(i=>i.bbox[2])),Math.max(...items.map(i=>i.bbox[3]))];
 function fit(items=visible){
  if(!items.length){$('predios-status').textContent='Sin registros para estos filtros';return}
  const b=box(items);$('layers-close').click();$('territorio').dataset.pane='map';
  const rect=$('map').getBoundingClientRect(),ratio=rect.width/rect.height||1;
  let w=Math.max(5,b[2]-b[0]+4),h=Math.max(5,b[3]-b[1]+4);if(w/h<ratio)w=h*ratio;else h=w/ratio;
  $('layer-predios').checked=true;group.style.display='';setView([(b[0]+b[2]-w)/2,(b[1]+b[3]-h)/2,w,h]);refresh();
 }
 function detail(item){
  selected=item.id;for(const [id,node] of nodes)node.classList.toggle('predio-selected',id===selected);
  const a=item.attrs;
  info(`Predio adicional · ${a.LotCodigo||item.id}`,`<p><b>${esc(a.Estado||'Sin estado reportado')}</b> · ${esc(a.Tramo||'Sin tramo reportado')}</p><table class="predio-attributes"><tbody>${Object.entries(a).map(([key,value])=>`<tr><th>${esc(fieldNames[key]||key)}</th><td>${esc(value||'Sin dato')}</td></tr>`).join('')}</tbody><p class="predio-source">${esc(item.id)} · Shape, registro ${item.sourceRecord} · KMZ, ${esc(item.kmlId)}.<br>Atributos coincidentes en ambas fuentes. Geometría WGS84 del KMZ, contrastada con el Shape.<br>Estado de gestión predial; independiente del avance de obra del Excel. Sentido A/D conservado sin asignar equivalencia.</p>`);
 }
 for(const item of data.items){
  const path=document.createElementNS(NS,'path');
  for(const [key,value] of Object.entries({d:item.path,class:'additional-parcel geo-interactive','fill-rule':'evenodd','vector-effect':'non-scaling-stroke',tabindex:0,role:'button','data-predio':item.id,'aria-label':`Predio adicional ${item.attrs.LotCodigo||item.id} · ${item.attrs.Estado||'Sin estado reportado'}`}))path.setAttribute(key,value);
  const title=document.createElementNS(NS,'title');title.textContent=`${item.attrs.LotCodigo||item.id} · ${item.attrs.PreDirecc||'Sin dirección'}\n${item.attrs.Tramo||'Sin tramo'} · ${item.attrs.Estado||'Sin estado reportado'}\nClic para consultar atributos`;path.append(title);
  path.onclick=e=>{e.stopPropagation();detail(item)};path.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();detail(item)}};
  group.append(path);nodes.set(item.id,path);
 }
 for(const [id,key,label] of [['predios-tramo','Tramo','Todos los tramos'],['predios-estado','Estado','Todos los estados']]){
  $(id).innerHTML=`<option value="">${label}</option>`+[...new Set(data.items.map(i=>i.attrs[key]))].sort().map(v=>`<option value="${esc(v||'__empty__')}">${esc(v||'Sin dato reportado')}</option>`).join('');
  $(id).onchange=filter;
 }
 function filter(){
  const q=norm($('predios-search').value.trim()),tramo=$('predios-tramo').value,estado=$('predios-estado').value;
  visible=data.items.filter(i=>(!tramo||(i.attrs.Tramo||'__empty__')===tramo)&&(!estado||(i.attrs.Estado||'__empty__')===estado)&&(!q||norm([i.id,i.attrs.LotCodigo,i.attrs.PreChip,i.attrs.PreDirecc,i.attrs.Matricula,i.attrs.RT].join(' ')).includes(q)));
  const ids=new Set(visible.map(i=>i.id));for(const [id,node] of nodes)node.style.display=ids.has(id)?'':'none';
  $('predios-results').innerHTML=visible.slice(0,12).map(i=>`<button data-locate-predio="${i.id}" title="${esc(i.attrs.Estado)}">${esc(i.attrs.LotCodigo||i.id)} · ${esc(i.attrs.PreDirecc||i.attrs.Tramo||'Sin dirección')}</button>`).join('');
  $('predios-results').querySelectorAll('button').forEach(e=>e.onclick=()=>{const item=visible.find(i=>i.id===e.dataset.locatePredio);selected=item.id;for(const [id,node] of nodes)node.classList.toggle('predio-selected',id===selected);fit([item]);detail(item)});
  $('predios-results-note').textContent=visible.length>12?`Primeros 12 de ${visible.length}. Filtra por código, dirección, CHIP, matrícula o RT.`:'';
  refresh();
 }
 function refresh(){
  const [x,y,w,h]=getView(),inView=visible.filter(i=>i.bbox[0]<=x+w&&i.bbox[2]>=x&&i.bbox[1]<=y+h&&i.bbox[3]>=y).length;
  group.style.display=$('layer-predios').checked?'':'none';
  $('predios-status').textContent=`${visible.length} de ${data.items.length} registros · ${inView} en la vista${$('layer-predios').checked?'':' · capa oculta'}`;
 }
 $('layer-predios').onchange=refresh;$('predios-search').oninput=filter;$('fit-predios').onclick=()=>fit();
 $('predios-reset').onclick=()=>{for(const id of ['predios-tramo','predios-estado','predios-search'])$(id).value='';filter()};
 $('predios-source').onclick=()=>info('Predios adicionales · fuentes',sourcePages().join(''));
 function sourcePages(){return [`<h3>Predios adicionales · Shape y KMZ</h3><p>${esc(data.meta.note)}</p><p>149 registros; no se suman dos veces por estar en ambos formatos. La capa utiliza filtros propios por tramo y estado predial. No se asignan UE ni avances de obra por proximidad.</p><p><a href="data/${esc(data.meta.download)}" download>Descargar GeoJSON con geometría y atributos</a></p><table class="predio-attributes"><tbody>${Object.entries(data.meta.states).map(([k,v])=>`<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}</tbody></table>`,...data.meta.sources.map(s=>`<h3>${esc(s.file)}</h3><p>${s.count} registros · ${esc(s.shape||s.entry)}</p><p>SHA-256:<br><code>${esc(s.sha256)}</code></p><p>Coordenadas: ${s.file.endsWith('.kmz')?'WGS84, longitud / latitud.':'PCS_CartMAGBOG, según el archivo .prj. Correspondencia geométrica con KMZ verificada.'}</p><p>Fecha de corte predial: no declarada en los archivos; se conserva el estado aportado.</p>`)];}
 filter();return {data,refresh,sourcePages,get visible(){return visible},dispose(){group.replaceChildren()}};
}
