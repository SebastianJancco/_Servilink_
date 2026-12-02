/* ServiLink – Revisión real de prestadores, Laravel/Sanctum.
   Fuente de contratos: ProviderReviewController.php del backend recibido.
   No escribe en localStorage ni crea expedientes o archivos ficticios. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const API = window.ServiLinkAPI;
  const type = document.body.dataset.providerPage;
  if (!['applications','workers'].includes(type)) return;

  const state = {items:[], raw:[], current:null, page:1, lastPage:1, total:0, selectedDoc:null, previewUrl:null, busy:false, workerPages:{aprobado:1,suspendido:1}, workerLast:{aprobado:1,suspendido:1}};
  const statusLabel = value => ({pendiente:'Pendiente',info_solicitada:'Información solicitada',informacion_solicitada:'Información solicitada',aprobado:'Aprobado',aprobada:'Aprobado',rechazado:'Rechazado',rechazada:'Rechazado',suspendido:'Suspendido',activo:'Activo'})[String(value || '').toLowerCase()] || (value || 'No informado');
  const isActive = value => /^(aprobado|aprobada|approved|activo)$/i.test(String(value||''));
  const isSuspended = value => /^(suspendido|suspendida|suspended)$/i.test(String(value||''));
  const isPending = value => /^(pendiente|info_solicitada|informacion_solicitada|suspendido)$/i.test(String(value||''));
  const esc = v => String(v ?? '—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const txt = v => v === undefined || v === null || v === '' ? 'No registrado' : String(v);
  const num = v => Number.isSafeInteger(Number(v)) && Number(v)>0 ? Number(v) : null;
  const name = p => { const u=p.user||{}; return [u.name,u.last_name].filter(Boolean).join(' ').trim() || p.name || `Expediente #${p.id}`; };
  const initials = s => String(s).split(/\s+/).slice(0,2).map(t=>t.charAt(0)).join('').toUpperCase();
  const date = v => {if(!v)return '—';const d=new Date(v);return isNaN(d)?String(v):d.toLocaleDateString('es-PE',{year:'numeric',month:'short',day:'2-digit'});};
  const cats = p => Array.isArray(p.categories) ? p.categories.map(c=>c.name).filter(Boolean).join(', ')||'No registrado' : 'No registrado';
  const district = p => p.district?.name || p.district_name || 'Ver expediente';
  const statusTag = s => {
    const key = isActive(s) ? 'activo' : isSuspended(s) ? 'suspendido' : /rechaz/i.test(String(s))?'rechazada': /pend/i.test(String(s))?'pendiente':/info/i.test(String(s))?'info':'pendiente';
    return `<span class="tag t-${key}">${esc(statusLabel(s))}</span>`;
  };
  const paged = data => {
    if (Array.isArray(data)) return {items:data,page:1,last:1,total:data.length};
    const result = data?.data && !Array.isArray(data.data) ? data.data : data;
    const items = Array.isArray(result?.data)?result.data:(Array.isArray(data?.data)?data.data:[]);
    return {items,page:Number(result?.current_page||1),last:Number(result?.last_page||1),total:Number(result?.total??items.length)};
  };
  const el = (tag,className,text) => {let n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
  const notice = (message,error=false) => {const n=$('provider-api-status');if(!n)return;n.textContent=message;n.style.color=error?'#a52212':'#1e6853';n.setAttribute('role',error?'alert':'status');};
  const toast = message => {const t=el('div','toast',message);t.setAttribute('role','status');$('toasts')?.appendChild(t);setTimeout(()=>t.remove(),5000);};
  const loading = (yes,msg='Consultando Laravel…') => {state.busy=yes;if(yes)notice(msg); document.querySelectorAll('[data-api-action],#api-refresh').forEach(b=>b.disabled=yes);};
  const authError = err => {
    if(err?.status===401){notice('Tu sesión de Laravel expiró. Vuelve a iniciar sesión.',true);return;}
    if(err?.status===403){notice('Tu usuario no tiene permiso para consultar este módulo.',true);return;}
    notice(err?.message||'No se pudo consultar Laravel.',true);
  };
  const rowEmpty = (tbody,label) => {tbody.innerHTML='';const tr=el('tr');const td=el('td','empty',label);td.colSpan=6;tr.appendChild(td);tbody.appendChild(tr);};
  const profileId = p => num(p.id);
  const createButton = (label,action,id,cls='btn btn-sm') => `<button type="button" class="${cls}" data-api-action="${esc(action)}" data-id="${esc(id)}">${esc(label)}</button>`;

  function renderApps() {
    const body=$('sol-body'); if(!body)return;
    const search=String($('f-q')?.value||'').trim().toLowerCase();
    const category=String($('f-of')?.value||'');
    const arr=state.items.filter(p=>(!category||p.categories?.some(c=>String(c.id)===category))&&(!search||[name(p),p.user?.dni,p.user?.email,cats(p)].some(x=>String(x||'').toLowerCase().includes(search))));
    if(!arr.length)rowEmpty(body,state.items.length?'No hay coincidencias en esta página.':'No hay postulaciones con los filtros actuales.');
    else body.innerHTML=arr.map(p=>`<tr><td><div class="who"><span class="av" aria-hidden="true">${esc(initials(name(p)))}</span><div>${esc(name(p))}<small>Expediente #${esc(p.id)}</small></div></div></td><td>${esc(cats(p))}</td><td>${esc(district(p))}</td><td>${esc(date(p.created_at))}</td><td>${statusTag(p.status)}</td><td>${createButton('Revisar expediente','open',p.id)}</td></tr>`).join('');
    $('sol-count').textContent=`${state.total} postulaciones en Laravel · página ${state.page} de ${state.lastPage}${search||category?' · búsqueda aplicada solo a esta página':''}`;
    renderPager();
  }
  function renderWorkers() {
    const body=$('act-body');if(!body)return;
    const arr=state.items.filter(p=>isActive(p.status)||isSuspended(p.status));
    if(!arr.length)rowEmpty(body,'Todavía no existen trabajadores aprobados o suspendidos en Laravel.');
    else body.innerHTML=arr.map(p=>`<tr><td><div class="who"><span class="av" aria-hidden="true">${esc(initials(name(p)))}</span>${esc(name(p))}</div></td><td>${esc(cats(p))}</td><td>${esc(district(p))}</td><td>${esc(date(p.verified_at||p.created_at))}</td><td>${statusTag(p.status)}</td><td><div class="worker-actions">${createButton('Ver perfil','open',p.id,'btn btn-line btn-sm')} ${isActive(p.status)?createButton('Suspender','suspend',p.id,'btn btn-hot btn-sm'):createButton('Reactivar','approve',p.id,'btn btn-line btn-sm')}</div></td></tr>`).join('');
    const active=arr.filter(p=>isActive(p.status)).length;
    $('active-count').textContent=`${active} aprobados cargados · ${arr.length} perfiles mostrados`;
    renderWorkerPager();
  }
  function renderPager() {
    const box=$('api-pages');if(!box)return;
    box.innerHTML=`<button class="btn btn-line btn-sm" data-api-action="prev" ${state.page<=1?'disabled':''}>← Anterior</button><span>Página ${state.page} de ${state.lastPage}</span><button class="btn btn-line btn-sm" data-api-action="next" ${state.page>=state.lastPage?'disabled':''}>Siguiente →</button>`;
  }
  function renderWorkerPager() {
    const box=$('api-pages');if(!box)return;
    const more=['aprobado','suspendido'].some(s=>state.workerPages[s]<state.workerLast[s]);
    box.innerHTML=more?'<button class="btn btn-line btn-sm" data-api-action="more-workers">Cargar más perfiles</button>':'<span>Todos los resultados obtenidos para los estados consultados.</span>';
  }
  async function loadApplications(page=1){
    loading(true);
    try {
      const status=$('f-es')?.value||'';
      const query=new URLSearchParams({page:String(page)});
      if(status)query.set('status',status);
      const data=await API.get('/admin/providers?'+query);
      const r=paged(data);state.items=r.items;state.page=r.page;state.lastPage=r.last;state.total=r.total;
      renderApps();notice('Postulaciones consultadas directamente de Laravel. Los filtros de nombre y oficio se aplican solo a la página actual.');
    } catch(e){state.items=[];state.total=0;rowEmpty($('sol-body'),'Error al consultar las postulaciones.');authError(e);} finally{loading(false);}
  }
  async function loadWorkers(reset=true){
    loading(true);
    try {
      if(reset){state.items=[];state.workerPages={aprobado:0,suspendido:0};state.workerLast={aprobado:1,suspendido:1};}
      const results=await Promise.all(['aprobado','suspendido'].map(async s=>{
        const page=state.workerPages[s]+1;
        if(page>state.workerLast[s])return {s,r:null};
        const r=paged(await API.get('/admin/providers?'+new URLSearchParams({status:s,page:String(page)})));
        return {s,r};
      }));
      for(const {s,r} of results){if(!r)continue;state.workerPages[s]=r.page;state.workerLast[s]=r.last;state.items.push(...r.items);}
      const seen=new Set();state.items=state.items.filter(p=>{if(seen.has(p.id))return false;seen.add(p.id);return true;});
      renderWorkers();notice('Directorio consultado desde Laravel. Solo incluye estados aprobado y suspendido.');
    } catch(e){if(reset){state.items=[];rowEmpty($('act-body'),'Error al consultar trabajadores.');}authError(e);} finally{loading(false);}
  }
  function fillCategoryOptions(){
    const select=$('f-of');if(!select)return;
    const old=select.value;
    const categories=new Map();state.items.forEach(p=>(p.categories||[]).forEach(c=>{if(c?.id!=null&&c.name)categories.set(String(c.id),c.name);}));
    select.innerHTML='<option value="">Todos los oficios de esta página</option>'+[...categories].map(([id,label])=>`<option value="${esc(id)}">${esc(label)}</option>`).join('');
    if([...categories.keys()].includes(old))select.value=old;
  }
  function renderFilterOptions(){
    const f=$('f-es');if(!f)return;
    const common=['pendiente','info_solicitada','aprobado','rechazado','suspendido'];
    const statuses=[...new Set([...common,...state.items.map(p=>p.status).filter(Boolean)])];
    const selected=f.value;f.innerHTML='<option value="">Todos los estados</option>'+statuses.map(v=>`<option value="${esc(v)}">${esc(statusLabel(v))}</option>`).join('');f.value=selected;
  }
  const dlRow = (label,value) => `<div><dt>${esc(label)}</dt><dd>${esc(txt(value))}</dd></div>`;
  const detail = p => {
    const u=p.user||{};const fields=[['Nombre',name(p)],['DNI',u.dni],['Correo',u.email],['Celular',u.phone],['Dirección',u.address],['Distrito',p.district?.name],['Estado',statusLabel(p.status)]];
    const professional=[['Oficios',cats(p)],['Experiencia',p.experience_years??p.years_experience??p.experience],['Descripción',p.bio??p.description],['Verificado',p.verified_at?date(p.verified_at):null]];
    const zones=Array.isArray(p.zones)?p.zones.map(z=>z.district?.name||z.name||z.zone_name).filter(Boolean).join(', '):'';
    if(zones)professional.push(['Zonas',zones]);
    const references=Array.isArray(p.references)?p.references:[];
    return `<div class="kyc-layout"><section class="kyc-column"><h4>Datos declarados</h4><h5>Datos personales</h5><dl class="dl">${fields.map(x=>dlRow(...x)).join('')}</dl><h5>Datos profesionales</h5><dl class="dl">${professional.map(x=>dlRow(...x)).join('')}</dl><h5>Referencias declaradas</h5>${references.length?references.map(r=>`<div class="reference-card"><b>${esc(r.name||r.contact_name||'Referencia sin nombre')}</b><span>${esc(r.phone||r.contact_phone||'Número no registrado')}</span></div>`).join(''):'<p class="note">No hay referencias registradas.</p>'}${p.rejection_reason?`<p class="reference-card"><b>Nota anterior:</b> ${esc(p.rejection_reason)}</p>`:''}</section><section class="kyc-column"><h4>Documentos del expediente</h4><p class="note">Se descargan únicamente desde Laravel con la sesión del administrador. No se generan imágenes ficticias.</p><div id="document-list" class="document-list"></div><section id="real-document-viewer" class="document-viewer" aria-label="Visor de documento"><p class="note" style="padding:1rem">Selecciona «Ver documento» para abrir un archivo auténtico.</p></section></section><section class="kyc-column resolution-column"><h4>Resolución del expediente</h4><p class="note">La revisión de un archivo registra su estado en Laravel. El administrador debe verificar la identidad y los antecedentes antes de aprobar.</p><div id="resolution-content"></div></section></div>`;
  };
  const documentId = d => num(d.id);
  const documentName = d => d.original_name||d.name||d.type||d.document_type||`Documento #${d.id}`;
  function renderDocuments() {
    const box=$('document-list');if(!box)return;
    const docs=state.current?.documents||[];
    if(!docs.length){box.innerHTML='<p class="note">No hay documentos adjuntos a este expediente.</p>';return;}
    box.innerHTML=docs.map(d=>`<article class="document-item"><div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap"><b>${esc(documentName(d))}</b><small>${esc(statusLabel(d.status||'Sin revisar'))}</small></div><div class="doc-controls"><button class="btn btn-line btn-sm" data-api-action="view-document" data-id="${esc(d.id)}">Ver documento</button><button class="btn btn-line btn-sm" data-api-action="download-document" data-id="${esc(d.id)}">Descargar</button><button class="btn btn-line btn-sm" data-api-action="valid-document" data-id="${esc(d.id)}">✓ Válido</button><button class="btn btn-line btn-sm" data-api-action="invalid-document" data-id="${esc(d.id)}">✕ Inválido</button></div>${d.review_note?`<p class="note">Nota: ${esc(d.review_note)}</p>`:''}</article>`).join('');
  }
  function renderActions() {
    const area=$('resolution-content');if(!area)return;
    const p=state.current,canApprove=isPending(p.status);
    area.innerHTML=`<div class="reference-card"><b>Estado actual: ${esc(statusLabel(p.status))}</b><span>Los cambios se guardan en Laravel.</span></div><div class="resolution-actions">${canApprove?createButton('Aprobar trabajador','approve',p.id,'btn btn-sm') : ''}${createButton('Solicitar información','info',p.id,'btn btn-info btn-sm')}${createButton('Rechazar solicitud','reject',p.id,'btn btn-hot btn-sm')}${isActive(p.status)?createButton('Suspender trabajador','suspend',p.id,'btn btn-line btn-sm'):''}</div><p class="note">Antes de aprobar, abre y revisa los documentos. La identidad no se verifica automáticamente.</p>`;
  }
  function clearPreview() {if(state.previewUrl) URL.revokeObjectURL(state.previewUrl);state.previewUrl=null;}
  function closeDialog(){clearPreview();$('dlg')?.close();state.current=null;}
  async function openProfile(id){
    if(!id) return;
    loading(true,'Abriendo expediente real…');
    try{
      const p=await API.get(`/admin/providers/${encodeURIComponent(id)}`);
      state.current=p?.data||p;
      if(!state.current||!Array.isArray(state.current.documents))throw new Error('La API no devolvió las relaciones esperadas del expediente.');
      $('d-name').textContent=name(state.current);$('d-av').textContent=initials(name(state.current));$('d-sub').textContent=`Expediente #${state.current.id} · ${date(state.current.created_at)}`;
      $('d-tag').textContent=statusLabel(state.current.status);$('d-body').innerHTML=detail(state.current);
      renderDocuments();renderActions();$('dlg').showModal();notice('Expediente cargado desde Laravel.');
    }catch(e){authError(e);}finally{loading(false);}
  }
  async function getDocument(id){
    const token=sessionStorage.getItem('sl_api_token');if(!token)throw new Error('Sesión vencida; vuelve a ingresar.');
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
    try{
      const url=`${API.baseURL}/admin/provider-documents/${encodeURIComponent(id)}/download`;
      const resp=await fetch(url,{headers:{Authorization:`Bearer ${token}`,Accept:'application/octet-stream'},signal:controller.signal,cache:'no-store',credentials:'omit'});
      if(!resp.ok){if(resp.status===404)throw new Error('El archivo no existe en el almacenamiento privado del servidor.');throw new Error(`Laravel rechazó el archivo (HTTP ${resp.status}).`);}
      return await resp.blob();
    }finally{clearTimeout(timer);}
  }
  async function showDocument(id,download=false){
    const d=state.current?.documents?.find(x=>String(x.id)===String(id));if(!d)return;
    const blob=await getDocument(id);if(blob.size===0)throw new Error('El documento está vacío.');
    const url=URL.createObjectURL(blob);
    const fileName=documentName(d);
    if(download){const a=document.createElement('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);toast('Descarga solicitada.');return;}
    clearPreview();state.previewUrl=url;
    const box=$('real-document-viewer');box.innerHTML='';
    const title=el('div','preview-caption');title.append(el('strong','',fileName));box.appendChild(title);
    const kind=(blob.type||'').toLowerCase();const ext=fileName.split('.').pop().toLowerCase();
    if(kind.startsWith('image/')||['jpg','jpeg','png','gif','webp','bmp'].includes(ext)){
      const im=el('img','preview-image');im.src=url;im.alt=`Documento ${fileName}`;box.appendChild(im);
    } else if(kind.includes('pdf')||ext==='pdf'){
      const frame=el('iframe');frame.title=`Vista de ${fileName}`;frame.src=url;frame.style.cssText='width:100%;height:460px;border:0;background:white';box.appendChild(frame);
    } else {box.appendChild(el('p','note','Este formato no se puede visualizar aquí. Usa «Descargar».'));}
    box.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  async function reviewDocument(id,valid){
    const note=valid?'':prompt('Indica por qué el documento es inválido (opcional):');
    if(note===null)return;
    const d=await API.patch(`/admin/provider-documents/${encodeURIComponent(id)}`,{status:valid?'valido':'invalido',review_note:note||null});
    state.current.documents=state.current.documents.map(x=>String(x.id)===String(id)?{...x,...(d.data||d)}:x);
    renderDocuments();toast('Revisión de documento guardada en Laravel.');
  }
  async function decision(action,id){
    const p=state.current?.id==id?state.current:null;
    if(action==='approve'){
      if(!confirm('¿Confirmas que revisaste los datos y documentos de este trabajador y deseas aprobarlo?'))return;
      await API.post(`/admin/providers/${encodeURIComponent(id)}/approve`,{});
    }else{
      const labels={reject:'Motivo del rechazo',info:'Información adicional solicitada',suspend:'Motivo de suspensión'};
      const text=prompt(labels[action]+' (obligatorio, hasta 1000 caracteres):');if(text===null)return;
      if(!text.trim()){toast('Debes escribir un motivo.');return;}
      if(text.length>1000){toast('Máximo 1000 caracteres.');return;}
      const suffix={reject:'reject',info:'request-info',suspend:'suspend'}[action];
      await API.post(`/admin/providers/${encodeURIComponent(id)}/${suffix}`,{[action==='info'?'note':'reason']:text.trim()});
    }
    toast('Decisión guardada en Laravel.');
    if(p){closeDialog();}
    if(type==='applications')await loadApplications(state.page);else await loadWorkers(true);
  }
  async function init(){
    if(!API){notice('No se cargó la conexión con Laravel. Revisa config.js y servilink-api.js.',true);return;}
    if(!sessionStorage.getItem('sl_api_token')){location.replace('login.html?next='+encodeURIComponent(location.pathname.split('/').pop()));return;}
    // Reemplaza el aviso de datos ficticios heredado de auth.js.
    document.querySelectorAll('[role="status"]').forEach(n=>{
      if((n.textContent||'').includes('datos locales de demostración')) n.textContent='Este módulo consulta y actualiza expedientes reales en Laravel. El resumen también está conectado; Categorías aún requiere integración.';
    });
    try {await API.get('/admin/dashboard');} catch(e){authError(e);return;}
    if(type==='applications')await loadApplications();else await loadWorkers();
    if(type==='applications'){fillCategoryOptions();renderFilterOptions();}
  }
  document.addEventListener('click',async e=>{
    if(e.target.closest('#d-x')){closeDialog();return;}
    if(e.target.closest('#f-clear')){$('f-q').value='';$('f-of').value='';$('f-es').value='';await loadApplications();fillCategoryOptions();renderFilterOptions();return;}
    if(e.target.closest('#api-refresh')){if(type==='applications'){await loadApplications();fillCategoryOptions();renderFilterOptions();}else await loadWorkers();return;}
    const b=e.target.closest('[data-api-action]');if(!b||state.busy)return;
    const action=b.dataset.apiAction,id=b.dataset.id;
    try{
      if(action==='next'||action==='prev'){await loadApplications(state.page+(action==='next'?1:-1));fillCategoryOptions();return;}
      if(action==='more-workers'){await loadWorkers(false);return;}
      if(action==='open'){await openProfile(id);return;}
      if(action==='view-document'||action==='download-document'){await showDocument(id,action==='download-document');return;}
      if(action==='valid-document'||action==='invalid-document'){await reviewDocument(id,action==='valid-document');return;}
      if(['approve','reject','info','suspend'].includes(action))await decision(action,id);
    }catch(error){authError(error);toast(error.message||'La operación no pudo completarse.');}
  });
  document.addEventListener('change',e=>{if(e.target.matches('#f-es'))loadApplications(1).then(()=>fillCategoryOptions());});
  document.addEventListener('input',e=>{if(e.target.matches('#f-q,#f-of'))renderApps();});
  document.addEventListener('DOMContentLoaded',()=>{
    $('dlg')?.addEventListener('close',clearPreview);
    $('dlg')?.addEventListener('click',e=>{if(e.target===$('dlg'))closeDialog();});
    init();
  });
})();
