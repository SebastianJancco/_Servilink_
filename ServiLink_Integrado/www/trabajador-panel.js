/* ServiLink · Paso 37: oportunidades y postulaciones reales desde Laravel.
 * No utiliza cuentas ni propuestas del almacenamiento local.
 */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const api = window.ServiLinkAPI;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const state = { opportunities: [], applications: [], active: null, sending: false };
  const feedback = $('trabajadorApiEstado');
  const refresh = $('actualizarTrabajador');
  const modal = $('propuestaModal');
  const form = $('formNuevaPropuesta');
  const submit = $('enviarPropuesta');
  const alert = $('propuestaMensaje');

  function tell(message, error = false) {
    if (feedback) {
      feedback.textContent = message;
      feedback.classList.toggle('error', error);
    }
  }
  function informModal(message, error = true) {
    if (!alert) return;
    alert.textContent = message;
    alert.classList.toggle('error', error);
  }
  function unwrap(payload) {
    return payload?.user || payload?.data?.user || payload?.data || payload;
  }
  function rows(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.items)) return payload.items;
    return [];
  }
  function total(payload, fallback) {
    const n = payload?.total ?? payload?.meta?.total ?? payload?.data?.total;
    return n !== undefined && n !== null && Number.isFinite(Number(n)) ? Number(n) : fallback;
  }
  function name(user) {
    return [user?.name, user?.last_name].filter(Boolean).join(' ') || user?.nombre || 'Trabajador';
  }
  function label(value) {
    const key = String(value ?? '').toLowerCase();
    return ({pendiente:'Pendiente',aceptada:'Aceptada',rechazada:'Rechazada',
      retirada:'Retirada',aprobado:'Aprobado',con_postulaciones:'Con propuestas',
      publicada:'Publicada',asignada:'Asignada',finalizada:'Finalizada'})[key] || String(value || 'Registrada');
  }
  function rolesOf(user) {
    return Array.isArray(user?.roles) ? user.roles.map(r => String(r?.name || r).toLowerCase()) : [];
  }
  function requestTitle(item) {
    return item?.title || item?.subcategory?.name || item?.category?.name || 'Solicitud de servicio';
  }
  function applicationFor(requestId) {
    return state.applications.find(a => String(a.service_request_id) === String(requestId));
  }

  function renderOpportunities(payload, canApply = true) {
    const items = rows(payload);
    state.opportunities = items;
    $('nDisponibles').textContent = String(total(payload, items.length));
    $('oportunidades').innerHTML = items.length ? items.map(item => {
      const category = item.category?.name || item.category_name || 'Servicio';
      const district = item.district?.name || item.district_name || '';
      const date = item.published_at || item.created_at;
      const niceDate = date ? new Date(date).toLocaleDateString('es-PE') : '';
      const previous = applicationFor(item.id);
      const budget = item.budget != null ? `<p class="s-sub">Presupuesto referencial: S/ ${esc(item.budget)}</p>` : '';
      const action = previous
        ? `<span class="s-chip ok">Ya postulaste · ${esc(label(previous.status))}</span>`
        : `<button class="s-btn sun" type="button" data-apply-id="${esc(item.id)}" ${canApply ? '' : 'disabled'}>Enviar propuesta</button>`;
      return `<article class="s-item">
        <span class="s-chip">${esc(category)}</span>
        <h3>${esc(requestTitle(item))}</h3>
        ${item.description ? `<p>${esc(item.description)}</p>` : ''}
        <p class="s-sub">${esc([district, niceDate].filter(Boolean).join(' · '))}</p>
        ${budget}<div class="s-actions">${action}</div>
      </article>`;
    }).join('') : '<div class="s-empty">Por ahora no hay solicitudes disponibles para tu especialidad y zona en Laravel.</div>';
  }

  function renderApplications(payload) {
    const items = rows(payload);
    state.applications = items;
    $('nEnviadas').textContent = String(total(payload, items.length));
    $('nElegidas').textContent = '—'; // Las asignaciones se integrarán por separado.
    $('propuestasEnviadas').innerHTML = items.length ? items.map(item => {
      const sr = item.service_request || item.serviceRequest || {};
      const title = sr.title || 'Solicitud #' + (item.service_request_id || '');
      const district = sr.district?.name || '';
      const proposed = item.proposed_price != null ? `<p><strong>S/ ${esc(item.proposed_price)}</strong></p>` : '';
      const note = item.message ? `<p class="s-muted">${esc(item.message)}</p>` : '';
      return `<article class="s-item"><strong>${esc(title)}</strong>
        <p class="s-sub">${esc(district)}</p>${proposed}${note}
        <span class="s-chip">${esc(label(item.status))}</span></article>`;
    }).join('') : '<div class="s-empty">Aún no has enviado propuestas de servicio.</div>';
  }

  async function load() {
    if (!api || !sessionStorage.getItem('sl_api_token')) {
      location.replace('login.html?next=trabajador.html'); return;
    }
    if (refresh) refresh.disabled = true;
    tell('Consultando tu cuenta de trabajador en Laravel…');
    try {
      const user = unwrap(await api.me());
      if (!user?.id) throw new Error('Laravel no devolvió la cuenta de usuario.');
      const profile = user.provider_profile || user.providerProfile || {};
      const approved = String(profile.status || '').toLowerCase() === 'aprobado';
      $('trabajadorNombre').textContent = name(user).split(' ')[0];
      const district = user.district?.name || profile.district?.name || '';
      $('datosTrabajador').textContent = [name(user), user.dni ? 'DNI ' + user.dni : '', district].filter(Boolean).join(' · ');

      if (!rolesOf(user).includes('trabajador') || !approved) {
        $('estadoTrabajador').textContent = 'Tu cuenta aún no tiene un perfil de trabajador aprobado.';
        $('oportunidades').textContent = 'Las propuestas requieren tener el rol de trabajador aprobado.';
        $('propuestasEnviadas').textContent = 'Sin postulaciones disponibles.';
        $('nDisponibles').textContent = '—';
        $('nEnviadas').textContent = '—';
        $('nElegidas').textContent = '—';
        tell('Laravel todavía no confirma el acceso como trabajador aprobado.', true);
        return;
      }
      $('estadoTrabajador').innerHTML = '<span class="s-chip ok">Trabajador aprobado en Laravel</span>';
      const available = profile.is_available !== false && profile.is_available !== 0;
      const [feed, applications] = await Promise.allSettled([api.providerFeed(), api.providerApplications()]);
      if (applications.status === 'fulfilled') renderApplications(applications.value);
      else {
        state.applications = [];
        $('nEnviadas').textContent = '—';
        $('propuestasEnviadas').textContent = 'No se pudieron consultar tus propuestas: ' + (applications.reason?.message || 'Error de API');
      }
      if (feed.status === 'fulfilled') renderOpportunities(feed.value, available);
      else {
        $('nDisponibles').textContent = '—';
        $('oportunidades').textContent = 'No se pudieron consultar las oportunidades: ' + (feed.reason?.message || 'Error de API');
      }
      if (!available) {
        tell('Tu perfil está aprobado, pero no está marcado como disponible para postular. Verifica tu disponibilidad.', true);
      } else {
        const partial = feed.status === 'rejected' || applications.status === 'rejected';
        tell(partial ? 'Tu cuenta está validada, pero algunas consultas fallaron.' :
          'Cuenta de trabajador verificada. Oportunidades y propuestas cargadas desde Laravel.', partial);
      }
    } catch (e) {
      if (e?.status === 401) {
        api.clearSession(); location.replace('login.html?next=trabajador.html'); return;
      }
      tell('No se pudo consultar tu perfil: ' + (e?.message || 'Error inesperado'), true);
    } finally {
      if (refresh) refresh.disabled = false;
    }
  }

  function openProposal(id) {
    const item = state.opportunities.find(o => String(o.id) === String(id));
    if (!item || !modal || !form) return;
    if (applicationFor(id)) { tell('Ya registraste una propuesta para esta solicitud.', true); return; }
    state.active = String(id);
    form.reset();
    $('propuestaServicio').textContent = requestTitle(item);
    informModal('Describe tu propuesta y/o indica un precio en soles.', false);
    modal.showModal();
    $('propuestaTexto').focus();
  }
  $('oportunidades')?.addEventListener('click', event => {
    const btn = event.target.closest('button[data-apply-id]');
    if (btn && !btn.disabled) openProposal(btn.dataset.applyId);
  });
  $('cancelarPropuesta')?.addEventListener('click', () => { if (!state.sending) modal?.close(); });
  modal?.addEventListener('cancel', event => { if (state.sending) event.preventDefault(); });

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    if (state.sending || !state.active) return;
    const message = $('propuestaTexto').value.trim();
    const rawPrice = $('propuestaPrecio').value.trim();
    if (!message && !rawPrice) return informModal('Escribe un mensaje o indica el precio propuesto.');
    if (message.length > 1000) return informModal('El mensaje no debe superar los 1000 caracteres.');
    if (rawPrice && (!Number.isFinite(Number(rawPrice)) || Number(rawPrice) < 0 || Number(rawPrice) > 99999999)) {
      return informModal('Indica un precio válido entre S/ 0 y S/ 99 999 999.');
    }
    const payload = {};
    if (message) payload.message = message;
    if (rawPrice !== '') payload.proposed_price = Number(rawPrice);

    state.sending = true;
    submit.disabled = true;
    $('cancelarPropuesta').disabled = true;
    informModal('Enviando propuesta a Laravel…', false);
    try {
      await api.applyToRequest(state.active, payload);
      modal.close();
      state.active = null;
      await load();
      tell('Propuesta enviada y registrada en Laravel. Ya puedes verla en «Mis postulaciones».');
    } catch (e) {
      informModal('No se pudo registrar la propuesta: ' + (e?.message || 'Error inesperado') +
        (e?.status === 422 ? ' Actualiza el panel para comprobar si ya existe una postulación.' : ''));
    } finally {
      state.sending = false;
      submit.disabled = false;
      $('cancelarPropuesta').disabled = false;
    }
  });

  $('modoCliente')?.addEventListener('click', () => { location.href = 'cliente_solicitud.html'; });
  refresh?.addEventListener('click', load);
  load();
});
