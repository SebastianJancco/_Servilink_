/* ServiLink · Login real contra Laravel. No compara contraseñas en el navegador. */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('loginForm'), formCodigo = $('codigoForm');
  const identificador = $('identificador'), clave = $('clave'), codigo = $('codigo');
  const error = $('loginError'), errorCodigo = $('codigoError');
  const btn = $('entrar'), btnCodigo = $('confirmar');
  const etapaCredenciales = $('etapaCredenciales'), etapaCodigo = $('etapaCodigo');
  let challenge = null;
  let enviando = false;

  function mostrarError(target, msg) { target.textContent = msg || ''; }
  function cambiarEtapa(verCodigo) {
    etapaCredenciales.classList.toggle('sl-oculto', verCodigo);
    etapaCodigo.classList.toggle('sl-oculto', !verCodigo);
    (verCodigo ? codigo : identificador).focus();
  }
  function bloquear(button, bloqueado, textoOriginal, textoCarga) {
    button.disabled = bloqueado;
    button.textContent = bloqueado ? textoCarga : textoOriginal;
  }
  $('verClave').addEventListener('click', () => {
    const visible = clave.type === 'text';
    clave.type = visible ? 'password' : 'text';
    $('verClave').textContent = visible ? 'Mostrar' : 'Ocultar';
  });
  $('volverDatos').addEventListener('click', () => {
    challenge = null;
    codigo.value = '';
    mostrarError(errorCodigo, '');
    cambiarEtapa(false);
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (enviando) return;
    mostrarError(error, '');
    const login = identificador.value.trim();
    if (!/^(?:[0-9]{8}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(login)) {
      mostrarError(error, 'Escribe un DNI de 8 números o un correo válido.'); return;
    }
    if (!clave.value) { mostrarError(error, 'Escribe tu contraseña.'); return; }
    enviando = true;
    bloquear(btn, true, 'Continuar', 'Comprobando...');
    try {
      const resultado = await ServiLinkAPI.startLogin(login, clave.value);
      if (!Number.isInteger(Number(resultado.challenge))) throw new Error('El servidor no entregó un desafío válido.');
      challenge = resultado.challenge;
      $('canalTexto').textContent = 'Introduce el código enviado al correo de tu cuenta. Revisa también la carpeta de spam.';
      // Sólo se enseña el código de pruebas cuando el backend lo entrega y la web es local.
      const enLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
      const demo = enLocal ? resultado.debug_code : null;
      $('codigoDemo').classList.toggle('sl-oculto', !demo);
      $('codigoDemo').textContent = demo ? 'Modo de desarrollo: código de prueba ' + demo : '';
      codigo.value = '';
      clave.value = '';
      cambiarEtapa(true);
    } catch (ex) {
      mostrarError(error, ex.message || 'No se pudo conectar con Laravel.');
    } finally {
      enviando = false;
      bloquear(btn, false, 'Continuar', 'Comprobando...');
    }
  });

  formCodigo.addEventListener('submit', async e => {
    e.preventDefault();
    if (enviando) return;
    mostrarError(errorCodigo, '');
    const valor = codigo.value.trim();
    if (!/^[0-9]{6}$/.test(valor)) {
      mostrarError(errorCodigo, 'El código debe tener exactamente seis dígitos.'); return;
    }
    if (challenge == null) {
      mostrarError(errorCodigo, 'Debes volver al paso anterior e iniciar sesión otra vez.'); return;
    }
    enviando = true;
    bloquear(btnCodigo, true, 'Verificar e ingresar', 'Verificando...');
    try {
      const resultado = await ServiLinkAPI.verifyLogin(challenge, valor);
      const raw = resultado.raw || {};
      const usuario = resultado.user || {};
      const roles = Array.isArray(raw.available_roles) ? raw.available_roles : [raw.role];
      const backendRole = raw.role || (roles.includes('administrador') ? 'administrador' :
        (roles.includes('trabajador') ? 'trabajador' : 'cliente'));
      const rol = ({administrador:'admin', trabajador:'trabajador', cliente:'cliente'})[backendRole];
      if (!rol || usuario.id == null) {
        ServiLinkAPI.clearSession();
        throw new Error('La API no entregó el usuario o rol esperado.');
      }
      // Puente transitorio para que el frontend heredado reconozca la navegación.
      // No reemplaza la autorización del servidor ni conecta los datos de los paneles.
      Auth.login(rol, {
        id: usuario.id,
        nombre: [usuario.name, usuario.last_name].filter(Boolean).join(' ') || usuario.nombre || 'Usuario',
        dni: usuario.dni || ''
      });
      const solicitado = SL.safeNext(new URLSearchParams(location.search).get('next'));
      const accesoAdmin = solicitado && /^admin(?:-[\w]+)?\.html/.test(solicitado);
      const accesoWorker = solicitado && /^trabajador\.html/.test(solicitado);
      const accesoClient = solicitado && /^(?:cliente_solicitud|registro de formulario|pantallaregistro_trabajador)\.html/.test(solicitado);
      const permitido = solicitado && (!accesoAdmin || rol === 'admin') &&
        (!accesoWorker || rol === 'trabajador') && (!accesoClient || rol !== 'admin');
      location.assign(permitido ? solicitado : SL.home(rol));
    } catch (ex) {
      mostrarError(errorCodigo, ex.message || 'No se pudo completar la verificación.');
    } finally {
      enviando = false;
      bloquear(btnCodigo, false, 'Verificar e ingresar', 'Verificando...');
    }
  });
});
