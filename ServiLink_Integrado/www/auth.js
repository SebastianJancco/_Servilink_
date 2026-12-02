/* ServiLink: autenticación LOCAL para demostración. No usar como backend productivo. */
window.Auth = (function () {
  'use strict';
  const KEYS = {cliente:'servilink_clientes', trabajador:'servilink_trabajadores', admin:'servilink_admins'};
  const DEMO = {
    cliente:{login:'70112233',pass:'Cliente2026',label:'DNI'},
    trabajador:{login:'43309875',pass:'Trabajo2026',label:'DNI'},
    admin:{login:'admin@servilink.pe',pass:'Admin2026!',label:'Correo'}
  };
  function get(role) { try { const a=JSON.parse(localStorage.getItem(KEYS[role])||'[]'); return Array.isArray(a)?a:[]; } catch(_){return [];} }
  function set(role, data) { localStorage.setItem(KEYS[role], JSON.stringify(data)); }
  async function hash(value) {
    try { const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('sl:'+value)); return Array.from(new Uint8Array(b)).map(n=>n.toString(16).padStart(2,'0')).join(''); }
    catch (_) {let h=5381; for(const ch of ('sl:'+value)) h=(h*33)^ch.charCodeAt(0); return 'f'+(h>>>0);}
  }
  const ready = (async()=>{
    const seed=[
      ['cliente',{id:'C-DEMO',nombre:'Cliente Demo',dni:DEMO.cliente.login,cel:'999888777',correo:'cliente@demo.pe',distrito:'Cusco',pass:await hash(DEMO.cliente.pass),demo:true}],
      ['trabajador',{id:'T-1043',nombre:'Jorge Apaza Mendoza',dni:DEMO.trabajador.login,cel:'984771122',oficio:'Carpintería',pass:await hash(DEMO.trabajador.pass),demo:true}],
      ['admin',{id:'A-1',nombre:'Administración',correo:DEMO.admin.login,pass:await hash(DEMO.admin.pass),demo:true}]
    ];
    for(const [role,user] of seed){const list=get(role); if(!list.some(a=>a.id===user.id)){list.unshift(user);set(role,list);} }
  })();
  function session(){try{const s=JSON.parse(sessionStorage.getItem('servilink_session')||'null'); return s&&s.role&&s.id&&s.t&&(Date.now()-s.t<12*3600*1000)?s:null;}catch(_){return null;} }
  function login(role,user){const s={role,id:user.id,nombre:user.nombre||'Usuario',dni:user.dni||'',t:Date.now()};sessionStorage.setItem('servilink_session',JSON.stringify(s));return s;}
  function logout(){
    const token=sessionStorage.getItem('sl_api_token');
    sessionStorage.removeItem('servilink_session');
    sessionStorage.removeItem('sl_api_token');
    sessionStorage.removeItem('sl_api_user');
    if(!token)return Promise.resolve();
    const base=window.ServiLinkAPIConfig?.baseURL||'http://127.0.0.1:8000/api';
    return fetch(base.replace(/\/+$/,'')+'/auth/logout',{
      method:'POST',headers:{Accept:'application/json',Authorization:'Bearer '+token},
      credentials:'omit',keepalive:true
    }).catch(()=>{});
  }
  function sendCode(key){const c=String(Math.floor(100000+Math.random()*900000));sessionStorage.setItem('sl_code_'+key,JSON.stringify({c,e:Date.now()+120000}));return c;}
  function checkCode(key,value){try{const d=JSON.parse(sessionStorage.getItem('sl_code_'+key)||'null');return !!d&&Date.now()<d.e&&d.c===value;}catch(_){return false;}}
  function toast(message){const box=document.getElementById('toasts');if(box){const e=document.createElement('div');e.className='toast';e.textContent=message;box.appendChild(e);setTimeout(()=>e.remove(),4000);} else alert(message);}
  function locked(key){return Math.max(0,Math.ceil(((+sessionStorage.getItem('sl_lock_'+key)||0)-Date.now())/1000));}
  function fail(key){let n=(+sessionStorage.getItem('sl_fail_'+key)||0)+1;if(n>=5){sessionStorage.setItem('sl_lock_'+key,String(Date.now()+60000));n=0;}sessionStorage.setItem('sl_fail_'+key,String(n));return n===0?0:5-n;}
  function clearFailures(key){sessionStorage.removeItem('sl_fail_'+key);sessionStorage.removeItem('sl_lock_'+key);}
  function workerStatus(dni){try{const data=JSON.parse(localStorage.getItem('servilink_admin_v2')||'null');const list=data&&data.act||[];const worker=list.find(w=>w.dni===dni||w.id==='T-1043'&&dni==='43309875');return worker?worker.estado:null;}catch(_){return null;}}
  async function authenticate(identifier,password){await ready;const v=identifier.trim();const digest=await hash(password);
    if(v.includes('@')){const user=get('admin').find(u=>u.correo&&u.correo.toLowerCase()===v.toLowerCase()&&u.pass===digest);return user?{role:'admin',user}:null;}
    if(!/^\d{8}$/.test(v)) return null;
    const worker=get('trabajador').find(u=>u.dni===v&&u.pass===digest);
    const client=get('cliente').find(u=>u.dni===v&&u.pass===digest);
    if(worker&&workerStatus(v)==='suspendido'&&!client) return {error:'Tu cuenta de trabajador está suspendida. Contacta con administración.'};
    if(worker&&workerStatus(v)!=='suspendido')return {role:'trabajador',user:worker};
    if(client)return {role:'cliente',user:client};
    return null;
  }
  function clientForSession(s){if(!s)return null;return get('cliente').find(u=>u.id===s.id||u.dni===s.dni)||null;}
  function switchRole(role){const s=session(),client=clientForSession(s);if(!s)return false;
    if(role==='cliente'&&client){login('cliente',client);location.href='cliente_solicitud.html';return true;}
    if(role==='trabajador'){const u=get('trabajador').find(x=>x.dni===s.dni);if(u&&workerStatus(s.dni)!=='suspendido'){login('trabajador',u);location.href='trabajador.html';return true;}}
    return false;
  }
  return {DEMO,ready,hash,get,set,session,login,logout,sendCode,checkCode,toast,locked,fail,clearFailures,authenticate,clientForSession,switchRole,workerStatus};
})();
window.SL = {
  escape(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));},
  list(key){try{const d=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(d)?d:[];}catch(_){return[];}},
  saveList(key,items){localStorage.setItem(key,JSON.stringify(items));},
  home(role){return ({cliente:'cliente_solicitud.html',trabajador:'trabajador.html',admin:'admin.html'})[role]||'login.html';},
  safeNext(value){return /^(?:[\w áéíóúñ().-]+\.html)(?:\?[\w=&%-]+)?$/.test(value||'')&&!/^login\.html/.test(value)?value:null;},
  requireRole(roles){const s=Auth.session();if(!s||!roles.includes(s.role)){location.replace('login.html?next='+encodeURIComponent(location.pathname.split('/').pop()+location.search));return null;}return s;},
  back(fallback){if(history.length>1&&document.referrer&&new URL(document.referrer).origin===location.origin){history.back();}else location.href=fallback;}
};
document.addEventListener('click',function(event){const b=event.target.closest('[data-back]');if(b){event.preventDefault();SL.back(b.dataset.back||'index.html');}const logout=event.target.closest('[data-logout]');if(logout){event.preventDefault();Auth.logout().finally(()=>{location.href='login.html';});}});

/* Aviso explícito: los paneles heredados siguen mostrando datos locales hasta su migración. */
document.addEventListener('DOMContentLoaded',()=>{
  if(!sessionStorage.getItem('sl_api_token'))return;
  const path=decodeURIComponent(location.pathname.split('/').pop());
  if(!/^(?:admin(?:-[\w]+)?|cliente_solicitud|trabajador)\.html$/.test(path))return;
  const aviso=document.createElement('div');
  aviso.setAttribute('role','status');
  aviso.style.cssText='padding:12px 20px;background:#fff4d6;color:#533b0d;border-bottom:2px solid #e4bb63;font:600 14px/1.5 system-ui;text-align:center';
  aviso.textContent='Acceso validado con Laravel. Este panel todavía utiliza datos locales de demostración: sus acciones aún no se guardan en la API.';
  const header=document.querySelector('header');
  if(header)header.insertAdjacentElement('afterend',aviso);
  else document.body.prepend(aviso);
});
