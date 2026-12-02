/* ServiLink – Resumen administrativo real (Laravel/Sanctum)
 * API: GET /api/admin/dashboard
 * Solo lectura. Nunca escribe en localStorage ni muestra datos ficticios.
 */
(function () {
  'use strict';
  const CAMPOS = [
    'providers_pending', 'providers_approved', 'requests_open',
    'requests_total', 'reports_pending', 'clients'
  ];

  function mensaje(texto, error = false) {
    const el = document.getElementById('api-status');
    if (!el) return;
    el.textContent = texto;
    el.style.color = error ? '#ffe0b9' : '#d5e8e4';
  }

  function reemplazarAvisoDemostracion() {
    const cabecera = document.querySelector('header.top');
    const aviso = cabecera?.nextElementSibling;
    if (aviso && aviso.getAttribute('role') === 'status' && /datos locales de demostraci[oó]n/.test(aviso.textContent || '')) {
      aviso.textContent = 'El resumen muestra datos reales de Laravel. Solicitudes, Trabajadores y Categorías todavía requieren integración con la API.';
    }
  }

  async function cargarDashboard() {
    const btn = document.getElementById('actualizar-dashboard');
    if (btn) btn.disabled = true;
    mensaje('Consultando los indicadores reales de Laravel…');
    try {
      if (!sessionStorage.getItem('sl_api_token')) {
        location.replace('login.html?next=admin.html');
        return;
      }
      if (!window.ServiLinkAPI) throw new Error('Falta servilink-api.js o config.js.');
      const data = await window.ServiLinkAPI.get('/admin/dashboard');
      if (!data || typeof data !== 'object') throw new Error('Laravel devolvió un resumen vacío o inválido.');
      // No reemplazar cifras por cero cuando el servidor no envía un campo.
      for (const key of CAMPOS) {
        const el = document.querySelector('[data-metric="' + key + '"]');
        if (!el) continue;
        const value = data[key];
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          throw new Error('El resumen de Laravel no incluye un valor numérico para ' + key + '.');
        }
        el.textContent = new Intl.NumberFormat('es-PE').format(value);
      }
      const ahora = new Date().toLocaleString('es-PE', {dateStyle:'short',timeStyle:'short'});
      mensaje('Datos actualizados desde Laravel: ' + ahora + '.');
    } catch (e) {
      for (const el of document.querySelectorAll('[data-metric]')) el.textContent = '—';
      if (e.status === 401 || e.status === 403) {
        mensaje('Sesión vencida o sin permiso de administrador. Vuelve a iniciar sesión.', true);
      } else {
        mensaje('No se pudo cargar el resumen: ' + (e.message || 'Error de conexión'), true);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    reemplazarAvisoDemostracion();
    document.getElementById('actualizar-dashboard')?.addEventListener('click', cargarDashboard);
    cargarDashboard();
  });
})();
