/* ServiLink · Paso 21: postulación REAL de trabajador mediante Laravel/Sanctum.
   Requiere config.js y servilink-api.js del paso 16. No usa localStorage.
   Contrato: ProviderOnboardingController::store() recibido el 03/11/2026.
*/
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const API = window.ServiLinkAPI;
  const $ = id => document.getElementById(id);
  const form = $('formPostulacion');
  const submit = $('postulacionEnviar');
  const estado = $('postulacionEstado');
  const message = $('postulacionMensaje');
  const catSelect = $('categoria_oficio');
  const districtSelect = $('distrito');
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const FILE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf'];
  let busy = false;
  let ready = false;
  let user = null;

  function setStatus(text, kind = '') {
    estado.textContent = text;
    estado.className = 'sl-estado' + (kind ? ' ' + kind : '');
  }
  function setError(text) {
    message.textContent = text || '';
    if (text) message.scrollIntoView({behavior:'smooth', block:'nearest'});
  }
  function isSessionError(err) { return Number(err?.status) === 401; }
  function requireLogin() {
    const next = encodeURIComponent('pantallaregistro_trabajador.html');
    window.location.replace('login.html?next=' + next);
  }
  function collection(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    return [];
  }
  function normalized(v) {
    return String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
  function fillSelect(select, rows, prompt, selectedId, selectedName) {
    select.replaceChildren();
    select.add(new Option(prompt, ''));
    const seen = new Set();
    rows.forEach(row => {
      if (row?.id === undefined || row?.id === null || !row?.name) return;
      if (row.is_active === false || row.active === false || row.enabled === false) return;
      const id = String(row.id);
      if (seen.has(id)) return;
      seen.add(id);
      select.add(new Option(row.name, id));
    });
    select.disabled = select.options.length === 1;
    const wanted = String(selectedId ?? '');
    if (wanted && [...select.options].some(o => o.value === wanted)) {
      select.value = wanted;
    } else if (selectedName) {
      const desired = normalized(selectedName).replace(/\s+centro$/, '');
      const match = [...select.options].find(o => normalized(o.textContent) === desired);
      if (match) select.value = match.value;
    }
  }
  function field(id) { return String($(id)?.value ?? '').trim(); }
  function file(id) { return $(id)?.files?.[0] || null; }
  function validateFile(f, label, required = false) {
    if (!f) {
      if (required) throw new Error('Debes adjuntar: ' + label + '.');
      return;
    }
    const extension = f.name.split('.').pop().toLowerCase();
    if (!FILE_EXTENSIONS.includes(extension)) throw new Error(label + ': solamente JPG, PNG o PDF.');
    if (f.size <= 0 || f.size > MAX_FILE_BYTES) throw new Error(label + ': el archivo debe medir entre 1 byte y 5 MB.');
  }
  function validAge(value) {
    const birth = new Date(value + 'T12:00:00');
    if (!value || Number.isNaN(birth.getTime())) return false;
    const limit = new Date();
    limit.setFullYear(limit.getFullYear() - 18);
    return birth < limit; // Laravel: before:-18 years
  }
  function buildPayload() {
    if (!form.reportValidity()) throw new Error('Completa los campos obligatorios antes de enviar.');
    if (!/^\d{8}$/.test(field('doc_num_trabajador'))) throw new Error('Tu DNI debe tener 8 dígitos.');
    if (user?.dni && field('doc_num_trabajador') !== String(user.dni)) {
      throw new Error('El DNI de la postulación debe ser el de tu cuenta registrada.');
    }
    if (!validAge(field('fecha_nacimiento'))) throw new Error('Debes ser mayor de 18 años.');
    if (!/^9\d{8}$/.test(field('telefono_movil'))) throw new Error('Ingresa un teléfono de trabajo peruano válido.');
    if (!/^9\d{8}$/.test(field('telefono_emergencia'))) throw new Error('Ingresa un teléfono alternativo peruano válido.');
    for (let i = 1; i <= 2; i++) {
      if (!field('ref_nombre_' + i) || !field('ref_telefono_' + i)) throw new Error('Completa el nombre y teléfono de las dos referencias.');
    }
    const requiredDocs = [
      ['adjunto_dni', 'DNI anverso'],
      ['adjunto_dni_reverso', 'DNI reverso'],
      ['selfie_validacion', 'Selfie'],
      ['adjunto_antecedentes', 'Antecedentes'],
      ['fotos_portafolio', 'Foto de portafolio']
    ];
    const optionalDocs = [
      ['cert_file_input', 'Certificado de capacitación'],
      ['adjunto_licencia_riesgo', 'Licencia de riesgo']
    ];
    requiredDocs.forEach(([id, label]) => validateFile(file(id), label, true));
    optionalDocs.forEach(([id, label]) => validateFile(file(id), label));
    const fd = new FormData();
    fd.set('document_type', field('doc_type_trabajador'));
    fd.set('document_number', field('doc_num_trabajador'));
    fd.set('birthdate', field('fecha_nacimiento'));
    fd.set('district_id', field('distrito'));
    fd.set('address', field('direccion'));
    fd.set('work_phone', field('telefono_movil'));
    fd.set('emergency_phone', field('telefono_emergencia'));
    fd.set('years_experience', field('anios_experiencia'));
    fd.set('certification_type', field('cert_option'));
    fd.set('has_epp', $('epp_check').checked ? '1' : '0');
    fd.set('bio', field('biografia'));
    // El formulario visual permite un oficio y una zona, pero la API espera arreglos.
    fd.append('categories[]', field('categoria_oficio'));
    fd.append('zones[]', field('distrito'));
    for (let i = 1; i <= 2; i++) {
      fd.set(`references[${i-1}][name]`, field('ref_nombre_' + i));
      fd.set(`references[${i-1}][phone]`, field('ref_telefono_' + i));
    }
    const files = {
      dni_front: file('adjunto_dni'),
      dni_back: file('adjunto_dni_reverso'),
      selfie: file('selfie_validacion'),
      background: file('adjunto_antecedentes'),
      training: file('cert_file_input'),
      risk_license: file('adjunto_licencia_riesgo'),
      portfolio: file('fotos_portafolio')
    };
    for (const [type, selected] of Object.entries(files)) {
      if (selected) fd.append(`documents[${type}]`, selected, selected.name);
    }
    return fd;
  }
  function existingMessage(profile) {
    const labels = {
      pendiente: 'Tu postulación está pendiente de revisión administrativa.',
      aprobado: 'Ya eres trabajador aprobado. No necesitas volver a postular.',
      suspendido: 'Tu perfil está suspendido. Comunícate con administración.',
      info_solicitada: 'La administración solicitó información adicional. Puedes corregir y reenviar la postulación.',
      rechazado: 'Tu postulación fue rechazada. Puedes presentar una versión corregida.'
    };
    const status = String(profile?.status || '').toLowerCase();
    const note = profile?.rejection_reason ? ' Observación: ' + String(profile.rejection_reason) : '';
    setStatus((labels[status] || 'Estado de tu postulación: ' + status) + note,
      status === 'rechazado' ? 'error' : status === 'aprobado' ? 'success' : '');
    if (['pendiente', 'aprobado', 'suspendido'].includes(status)) {
      ready = false;
      submit.disabled = true;
    }
  }
  async function initialize() {
    if (!API || !sessionStorage.getItem('sl_api_token')) { requireLogin(); return; }
    try {
      setStatus('Verificando tu cuenta y cargando opciones desde Laravel…');
      const [me, districts, categories] = await Promise.all([
        API.me(), API.districts(), API.categories()
      ]);
      user = me?.user || me?.data?.user || me?.data || me;
      if (!user || !user.id) throw new Error('Laravel no devolvió tu cuenta de usuario.');
      const roles = Array.isArray(user.roles) ? user.roles.map(r => String(r?.name || r)) : [];
      if (roles.includes('administrador') && !roles.some(r => ['cliente','trabajador'].includes(r))) {
        throw new Error('La cuenta administradora no puede postular como trabajador. Ingresa con una cuenta de cliente.');
      }
      const fullName = [user.name, user.last_name].filter(Boolean).join(' ') || user.nombre || '';
      $('nombre_completo').value = fullName;
      $('nombre_completo').readOnly = true;
      if (user.dni) {
        $('doc_type_trabajador').value = 'DNI';
        window.updateDocValidation('doc_type_trabajador', 'doc_num_trabajador');
        $('doc_num_trabajador').value = String(user.dni);
        $('doc_num_trabajador').readOnly = true;
        $('doc_type_trabajador').disabled = true;
      }
      $('telefono_movil').value = String(user.phone || user.cel || '').replace(/\D/g,'').slice(-9);
      $('fecha_nacimiento').value = String(user.birthdate || '').slice(0,10);
      $('direccion').value = user.address || '';
      fillSelect(districtSelect, collection(districts), '-- Selecciona distrito --', user.district_id, user.district?.name || user.distrito);
      fillSelect(catSelect, collection(categories), '-- Selecciona categoría --');
      if (districtSelect.disabled || catSelect.disabled) {
        throw new Error('Laravel no devolvió categorías o distritos disponibles.');
      }
      // GET /provider/application devuelve 404 si aún no existe ninguna postulación.
      let existing = null;
      try { existing = await API.providerApplication(); }
      catch (err) { if (err?.status !== 404) throw err; }
      ready = true;
      submit.disabled = false;
      setStatus('Conectado con Laravel. Los documentos se guardarán en el servidor para revisión del administrador.');
      if (existing) existingMessage(existing?.data || existing);
    } catch (err) {
      ready = false;
      submit.disabled = true;
      if (isSessionError(err)) { requireLogin(); return; }
      setStatus(err?.message || 'No se pudo cargar la información de Laravel.', 'error');
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!ready || busy) return;
    setError('');
    let fd;
    try { fd = buildPayload(); }
    catch (err) { setError(err.message); return; }
    busy = true;
    submit.disabled = true;
    submit.textContent = 'Enviando documentos a Laravel…';
    setStatus('Subiendo tus archivos al servidor. No cierres esta página.');
    try {
      const result = await API.submitProviderApplication(fd);
      const saved = result?.data || result;
      setStatus(`Postulación registrada en Laravel (expediente #${saved?.id ?? 'creado'}). Estado: ${saved?.status || 'pendiente'}. Ya puede consultarse en la bandeja del administrador.`, 'success');
      setError('');
      ready = false;
      submit.textContent = 'Solicitud enviada correctamente';
    } catch (err) {
      if (isSessionError(err)) { requireLogin(); return; }
      const details = err?.details?.errors;
      const validation = details && Object.entries(details).slice(0,4).map(([name, arr]) =>
        String(name) + ': ' + (Array.isArray(arr) ? arr.join('; ') : String(arr))).join('\n');
      const message = validation || err?.message || 'No se pudo enviar la postulación.';
      setStatus('No se guardó la postulación. Revisa los campos y vuelve a intentar.', 'error');
      setError(message);
      submit.disabled = false;
      submit.textContent = 'Reintentar envío a Laravel';
    } finally { busy = false; }
  });
  initialize();
});
