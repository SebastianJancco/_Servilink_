/* ServiLink · Paso 22: registro REAL de clientes con Laravel.
   Endpoints: GET /districts; POST /auth/check-availability,
   /auth/send-code, /auth/verify-code, /auth/register/client.
   No almacena contraseñas ni códigos de verificación en localStorage.
*/
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const API = window.ServiLinkAPI;
  const $ = id => document.getElementById(id);
  const steps = ['registroDatos','registroClave','registroCodigo','registroCompletado'];
  const pages = steps.map($);
  const error = $('registroError');
  const status = $('registroEstado');
  const stepper = $('registroPasos');
  let currentStep = 0;
  let busy = false;
  let verifiedPhone = false;
  let codePhone = '';

  function showError(message) {
    error.textContent = message || '';
    if (message) error.scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  function setStatus(message, kind = '') {
    status.textContent = message || '';
    status.className = 'sl-info' + (kind ? ' sl-' + kind : '');
    status.classList.toggle('sl-oculto', !message || currentStep === 3);
  }
  function setStep(n) {
    currentStep = n;
    pages.forEach((page,i) => page.classList.toggle('sl-oculto', i !== n));
    stepper.classList.toggle('sl-oculto', n === 3);
    [...stepper.children].forEach((li,i) => {
      li.className = i < n ? 'done' : i === n ? 'on' : '';
      if (i === n) li.setAttribute('aria-current','step');
      else li.removeAttribute('aria-current');
    });
    showError('');
    setStatus(n === 0 ? 'Completa tus datos personales. Se comprobarán en Laravel antes de continuar.' :
      n === 1 ? 'Crea una contraseña segura para tu cuenta.' :
      n === 2 ? 'Verifica el código recibido para crear tu cuenta.' : '', '');
    const focusTarget = [ 'nombres','clave','codigo',null ][n];
    if (focusTarget) $(focusTarget).focus();
  }
  function loading(button, on, defaultText) {
    button.disabled = on;
    if (on) { button.dataset.previousLabel = defaultText || button.textContent; button.textContent = 'Procesando…'; }
    else button.textContent = button.dataset.previousLabel || defaultText || button.textContent;
  }
  function values() {
    return {
      name: $('nombres').value.trim(), last_name: $('apellidos').value.trim(),
      dni: $('dni').value.trim(), birthdate: $('nacimiento').value,
      phone: $('celular').value.trim(), email: $('correo').value.trim().toLowerCase(),
      district_id: Number($('distrito').value), address: $('direccion').value.trim(),
      password: $('clave').value, password_confirmation: $('claveConfirmacion').value
    };
  }
  function ageValid(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const dob = new Date(date + 'T12:00:00');
    const limit = new Date(); limit.setFullYear(limit.getFullYear() - 18);
    return !Number.isNaN(dob.getTime()) && dob < limit;
  }
  function collection(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    return [];
  }
  function validationMessage(err) {
    const errors = err?.details?.errors;
    if (errors && typeof errors === 'object') {
      const first = Object.values(errors).flat().find(x => typeof x === 'string');
      if (first) return first;
    }
    return err?.message || 'No se pudo completar la operación. Comprueba la conexión con Laravel.';
  }
 function localDevCode(data) {
    const codigo = data?.debug_code;
    $('codigoDesarrollo').textContent = codigo ? 'Código de prueba: ' + codigo : '';
    $('codigoDesarrollo').classList.toggle('sl-oculto', !codigo);
  }
  async function loadDistricts() {
    if (!API) { setStatus('Falta servilink-api.js o config.js. Revisa los archivos del paso 16.', 'error'); return; }
    try {
      const response = await API.districts();
      const rows = collection(response).filter(d => d && d.id != null && d.name);
      const input = $('distrito');
      input.replaceChildren(new Option('Selecciona un distrito', ''));
      rows.forEach(row => input.add(new Option(row.name, String(row.id))));
      input.disabled = rows.length === 0;
      $('continuarDatos').disabled = rows.length === 0;
      if (rows.length === 0) throw new Error('La API no devolvió distritos disponibles.');
      setStep(0);
    } catch (err) {
      $('continuarDatos').disabled = true;
      setStatus('No se pudieron cargar los distritos: ' + validationMessage(err), 'error');
    }
  }
  $('registroDatos').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    showError('');
    if (!$('registroDatos').reportValidity()) return showError('Completa todos los campos obligatorios.');
    const d = values();
    if (!/^\d{8}$/.test(d.dni)) return showError('El DNI debe tener exactamente ocho dígitos.');
    if (!/^9\d{8}$/.test(d.phone)) return showError('El celular debe tener 9 dígitos y empezar con 9.');
    if (!ageValid(d.birthdate)) return showError('Debes ser mayor de 18 años.');
    if (!d.district_id) return showError('Selecciona un distrito de la lista.');
    busy = true;
    loading($('continuarDatos'), true);
    try {
      await API.checkAvailability({email:d.email,phone:d.phone,dni:d.dni});
      verifiedPhone = false;
      setStep(1);
    } catch (err) { showError(validationMessage(err)); }
    finally { loading($('continuarDatos'), false, 'Continuar'); busy = false; }
  });
  $('registroClave').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    showError('');
    const d = values();
    if (!$('registroClave').reportValidity()) return showError('Completa y confirma tu contraseña.');
    if (d.password.length < 8 || !/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(d.password) || !/\d/.test(d.password)) {
      return showError('La contraseña debe tener mínimo 8 caracteres, letras y números.');
    }
    if (d.password !== d.password_confirmation) return showError('Las contraseñas no coinciden.');
    busy = true;
    loading($('enviarCodigo'), true);
    try {
      const reply = await API.sendCode({destination:d.email,channel:'email'});
      codePhone = d.email;
      verifiedPhone = false;
      $('textoCelular').textContent = 'Introduce el código de seis dígitos que enviamos a ' + d.email + '. Revisa también la carpeta de spam.';
      localDevCode(reply);
      $('codigo').value = '';
      setStep(2);
    } catch (err) { showError(validationMessage(err)); }
    finally { loading($('enviarCodigo'), false, 'Enviar código de verificación'); busy = false; }
  });
  async function completeRegistration() {
    const d = values();
    const reply = await API.registerClient(d);
    if (!reply?.user?.id || !reply?.token) throw new Error('Laravel no devolvió la nueva cuenta y su token. Comprueba si la cuenta se creó antes de reintentar.');
    API.saveSession(reply.token, reply.user);
    // El token de Laravel permite postular. No se crea una cuenta ficticia
    // en localStorage ni se finge que el panel heredado está integrado.
    $('clave').value = '';
    $('claveConfirmacion').value = '';
    $('codigo').value = '';
    setStep(3);
    $('registroCompletado').querySelector('h2')?.focus?.();
  }
  $('registroCodigo').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    showError('');
    const code = $('codigo').value.trim();
    if (!verifiedPhone && !/^\d{6}$/.test(code)) return showError('Introduce exactamente seis dígitos.');
    if (codePhone !== values().email) return showError('El correo cambió. Vuelve al paso anterior y solicita otro código.');
    busy = true;
    loading($('registrar'), true);
    try {
      if (!verifiedPhone) {
        const verified = await API.verifyCode({destination:codePhone,channel:'email',code});
        if (!verified?.verified) throw new Error('No se pudo confirmar la verificación del correo.');
        verifiedPhone = true;
      }
      await completeRegistration();
    } catch (err) {
      showError(validationMessage(err));
      if (verifiedPhone) $('registrar').dataset.previousLabel = 'Reintentar creación de cuenta';
    } finally { loading($('registrar'), false, 'Verificar y crear cuenta'); busy = false; }
  });
  $('reenviarCodigo').addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    loading($('reenviarCodigo'), true);
    showError('');
    try {
      const email = values().email;
      const reply = await API.sendCode({destination:email,channel:'email'});
      codePhone = email;
      verifiedPhone = false;
      $('codigo').value = '';
      localDevCode(reply);
      setStatus('Se generó un código nuevo. Solo el último código solicitado será válido.');
    } catch (err) { showError(validationMessage(err)); }
    finally { loading($('reenviarCodigo'), false, 'Solicitar otro código'); busy = false; }
  });
  $('volverDatos').addEventListener('click', () => { if (!busy) setStep(0); });
  $('volverClave').addEventListener('click', () => { if (!busy) setStep(1); });
  $('mostrarClave').addEventListener('click', () => {
    const input = $('clave');
    input.type = input.type === 'password' ? 'text' : 'password';
    $('mostrarClave').textContent = input.type === 'password' ? 'Mostrar' : 'Ocultar';
  });
  loadDistricts();
});
