/* ServiLink · Paso 24: panel de cliente conectado a la sesión real de Laravel.
 * Corrige la redirección errónea a registro-cliente.html de clientes reales.
 * Lee perfil y solicitudes desde Laravel. NO guarda cambios en localStorage.
 * Publicar, consultar y aceptar propuestas están conectados a Laravel.
 */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const api = window.ServiLinkAPI;
  const $ = id => document.getElementById(id);
  const html = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const status = $('clienteApiEstado');
  const btnActualizar = $('clienteActualizar');

  function updateStatus(text, error = false) {
    if (!status) return;
    status.textContent = text;
    status.style.color = error ? '#9f2828' : '#175d4a';
  }
  function redirectToLogin() {
    window.location.replace('login.html?next=cliente_solicitud.html');
  }
  function unpackUser(payload) {
    return payload?.user || payload?.data?.user || payload?.data || payload;
  }
  function unpackList(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    return [];
  }
  function countTotal(payload, fallback) {
    const n = payload?.total ?? payload?.meta?.total ?? payload?.data?.total;
    return Number.isInteger(Number(n)) && n !== undefined && n !== null ? Number(n) : fallback;
  }
  function customerName(user) {
    return [user.name, user.last_name].filter(Boolean).join(' ') || user.nombre || 'Cliente';
  }
  function renderProfile(user) {
    const name = customerName(user);
    $('clienteNombre').textContent = name.split(' ')[0];
    $('perfilNombre').textContent = name;
    $('perfilDni').textContent = user.dni ? 'DNI: ' + user.dni : 'DNI no disponible';
    const district = user.district?.name || user.distrito || '';
    $('perfilContacto').textContent = [user.phone || user.cel, user.email || user.correo, district].filter(Boolean).join(' · ');
  }
  function statusLabel(v) {
    const labels = {
      abierta:'Abierta', publicado:'Publicada', publicada:'Publicada', pendiente:'Pendiente', con_postulaciones:'Con propuestas',
      en_proceso:'En proceso', asignada:'Asignada', contratada:'Contratada',
      completada:'Completada', completado:'Completado', finalizada:'Finalizada',
      cancelada:'Cancelada', cerrado:'Cerrada', cerrada:'Cerrada'
    };
    return labels[String(v ?? '').toLowerCase()] || String(v || 'Registrada');
  }
  function renderRequests(payload) {
    const list = unpackList(payload);
    $('nSolicitudes').textContent = String(countTotal(payload, list.length));
    $('nFinalizadas').textContent = String(list.filter(r => ['completada','completado','finalizada'].includes(String(r.status || r.estado || '').toLowerCase())).length);
    // applications_count proviene de Laravel; sumar la página actual sin inventar métricas globales.
    const visibleCount = list.reduce((sum, r) => sum + Number(r.applications_count || 0), 0);
    $('nPropuestas').textContent = list.length ? String(visibleCount) : '0';
    if (!list.length) {
      $('listaSolicitudes').innerHTML = '<div class="s-empty">Todavía no has publicado solicitudes. Utiliza «Nueva solicitud» para crear una en Laravel.</div>';
    } else {
      $('listaSolicitudes').innerHTML = list.map(request => {
        const title = request.title || request.titulo || request.category?.name || request.description || 'Solicitud de servicio';
        const district = request.district?.name || request.distrito || '';
        const state = statusLabel(request.status || request.estado);
        const date = request.created_at || request.fechaCreacion;
        const shortDate = date ? new Date(date).toLocaleDateString('es-PE') : '';
        const description = request.description || request.descripcion || '';
        const canEdit = String(request.status || '').toLowerCase() === 'publicada' && Number(request.applications_count || 0) === 0;
        const editLink = canEdit ? `<a class="s-btn outline" href="registro%20de%20formulario.html?editar=${encodeURIComponent(request.id)}">Editar solicitud</a>` : '';
        const viewButton = `<button type="button" class="s-btn" data-view-proposals="${html(request.id)}">Ver propuestas${Number(request.applications_count || 0) ? ` (${Number(request.applications_count)})` : ''}</button>`;
        return `<article class="s-item"><span class="s-chip ok">${html(state)}</span><h3>${html(title)}</h3>${description && description !== title ? `<p>${html(description)}</p>` : ''}<p class="s-sub">${html([district, shortDate].filter(Boolean).join(' · '))}</p><div class="s-actions">${editLink}${viewButton}</div></article>`;
      }).join('');
    }
    $('listaPropuestas').innerHTML = '<div class="s-empty">Pulsa «Ver propuestas» en una solicitud para consultar las ofertas reales recibidas desde Laravel.</div>';
  }
  function renderProvider(profile, user) {
    const target = $('estadoPostulacion');
    const action = $('accionTrabajador');
    const state = String(profile?.status || '').toLowerCase();
    const labels = {
      pendiente:'Tu postulación está pendiente de revisión',
      info_solicitada:'La administración solicitó información adicional',
      aprobado:'¡Tu perfil de trabajador fue aprobado!',
      rechazado:'Tu postulación fue rechazada',
      suspendido:'El perfil de trabajador está suspendido'
    };
    const text = labels[state] || (state ? 'Estado de tu postulación: ' + state : 'Aún no tienes una postulación de trabajador');
    target.textContent = text;
    if (profile?.rejection_reason) {
      const note = document.createElement('p');
      note.className = 's-muted';
      note.textContent = 'Observación: ' + profile.rejection_reason;
      target.appendChild(note);
    }
    if (state === 'aprobado') {
      action.innerHTML = '<a class="s-btn" href="trabajador.html">Ir a mi panel de trabajador</a>';
    } else if (['pendiente','suspendido'].includes(state)) {
      action.innerHTML = '<span class="s-chip">Consulta el estado desde tu cuenta</span>';
    } else {
      action.innerHTML = '<a class="s-btn" href="pantallaregistro_trabajador.html">' +
        (state ? 'Corregir y reenviar postulación' : 'Postular como trabajador') + '</a>';
    }
  }
  async function loadPanel() {
    if (!api || !sessionStorage.getItem('sl_api_token')) {
      redirectToLogin(); return;
    }
    if (btnActualizar) btnActualizar.disabled = true;
    updateStatus('Consultando tu cuenta en Laravel…');
    try {
      const me = unpackUser(await api.me());
      if (!me || !me.id) throw new Error('Laravel no devolvió tu usuario.');
      const roles = Array.isArray(me.roles) ? me.roles.map(r => String(r.name || r)) : [];
      if (roles.includes('administrador') && !roles.some(r => ['cliente','trabajador'].includes(r))) {
        window.location.replace('admin.html'); return;
      }
      renderProfile(me);
      const [requests, provider] = await Promise.allSettled([api.clientRequests(), api.providerApplication()]);
      if (requests.status === 'fulfilled') {
        renderRequests(requests.value);
      } else {
        $('nSolicitudes').textContent = '—';
        $('nFinalizadas').textContent = '—';
        $('nPropuestas').textContent = '—';
        $('listaSolicitudes').textContent = 'No se pudieron consultar las solicitudes: ' + (requests.reason?.message || 'Error desconocido');
        $('listaPropuestas').textContent = 'No se pueden cargar las propuestas si falla la consulta de solicitudes.';
      }
      if (provider.status === 'fulfilled') renderProvider(provider.value?.data || provider.value, me);
      else if (provider.reason?.status === 404) renderProvider(null, me);
      else {
        $('estadoPostulacion').textContent = 'No se pudo consultar el estado de tu postulación: ' + (provider.reason?.message || 'Error de conexión');
      }
      const hasErrors = requests.status === 'rejected' || (provider.status === 'rejected' && provider.reason?.status !== 404);
      updateStatus(hasErrors ? 'Cuenta autenticada. Algunas consultas no pudieron completarse.' : 'Sesión y perfil cargados desde Laravel.', hasErrors);
    } catch (error) {
      if (error?.status === 401) { api.clearSession(); redirectToLogin(); return; }
      updateStatus('No fue posible verificar tu cuenta: ' + (error?.message || 'Error inesperado'), true);
    } finally {
      if (btnActualizar) btnActualizar.disabled = false;
    }
  }

  // Quita el aviso amarillo que añade auth.js (pensado para paneles antiguos).
  const notice = Array.from(document.querySelectorAll('[role="status"]'))
    .find(el => /datos locales de demostraci[oó]n/.test(el.textContent || ''));
  if (notice) notice.remove();

  // Consultar propuestas de una solicitud de la sesión actual, sin revelar teléfonos privados.
  $('listaSolicitudes')?.addEventListener('click', async event => {
    const btn = event.target.closest('button[data-view-proposals]');
    if (!btn) return;
    const id = btn.dataset.viewProposals;
    const panel = $('listaPropuestas');
    btn.disabled = true;
    panel.innerHTML = '<p class="s-muted">Consultando las propuestas desde Laravel…</p>';
    try {
      const result = await api.requestApplications(id);
      const list = unpackList(result);
      if (!list.length) {
        panel.innerHTML = `<p class="s-empty">La solicitud #${html(id)} todavía no ha recibido propuestas.</p>`;
      } else {
        panel.innerHTML = `<p class="s-muted">${list.length} propuesta(s) consultada(s) para la solicitud #${html(id)}.</p>` + list.map(app => {
          const provider = app.provider || {};
          const profile = provider.provider_profile || provider.providerProfile || {};
          const fullName = [provider.name, provider.last_name].filter(Boolean).join(' ') || 'Trabajador';
          const price = app.proposed_price == null ? 'Precio por coordinar' : 'S/ ' + html(app.proposed_price);
          const exp = profile.years_experience == null ? '' : `<p class="s-sub">Experiencia: ${html(profile.years_experience)} año(s)</p>`;
          const bio = profile.bio ? `<p class="s-muted">${html(profile.bio)}</p>` : '';
          const rating = profile.rating_count && profile.rating_avg != null
            ? `<p class="s-sub">Calificación: ${html(profile.rating_avg)} (${html(profile.rating_count)} reseñas)</p>` : '';
          const boton = app.status === 'pendiente'
            ? `<button type="button" class="s-btn sun" data-accept-app="${html(app.id)}">Aceptar propuesta</button>`
            : '';
          return `<article class="s-item s-proposal-card"><h3>${html(fullName)}</h3>
            <span class="s-chip">${html(statusLabel(app.status))}</span>
            <p><strong>${price}</strong></p>${app.message ? `<p>${html(app.message)}</p>` : ''}
            ${exp}${bio}${rating}
            <div class="s-actions">${boton}</div></article>`;
        }).join('');
      }
    } catch (e) {
      panel.textContent = 'No se pudieron consultar las propuestas: ' + (e?.message || 'Error de Laravel');
    } finally {
      btn.disabled = false;
      $('propuestas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  // Aceptar una propuesta: el API asigna la solicitud y rechaza las demás.
  $('listaPropuestas')?.addEventListener('click', async event => {
    const btn = event.target.closest('button[data-accept-app]');
    if (!btn) return;
    if (!confirm('¿Aceptar esta propuesta? Las demás propuestas de esta solicitud se rechazarán.')) return;
    btn.disabled = true;
    btn.textContent = 'Aceptando…';
    try {
      await api.acceptApplication(btn.dataset.acceptApp);
      $('listaPropuestas').innerHTML = '<p class="s-muted">Propuesta aceptada. La solicitud quedó asignada.</p>';
      loadPanel();
    } catch (e) {
      btn.disabled = false;
      btn.textContent = 'Aceptar propuesta';
      alert('No se pudo aceptar la propuesta: ' + (e?.message || 'Error de Laravel'));
    }
  });

  btnActualizar?.addEventListener('click', loadPanel);
  loadPanel();
});
