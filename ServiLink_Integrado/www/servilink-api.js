/*
 * Cliente HTTP centralizado para la API Laravel/Sanctum de ServiLink.
 * Preparado según el README recibido. NO sustituye la implementación ausente.
 * Las formas exactas de los JSON de solicitudes/admin requieren routes/api.php y controladores.
 */
(function () {
  'use strict';
  const config = window.ServiLinkAPIConfig || {baseURL: 'http://127.0.0.1:8000/api', timeoutMs: 12000};
  const BASE = String(config.baseURL).replace(/\/+$/, '');
  const TOKEN_KEY = 'sl_api_token';
  const SESSION_KEY = 'sl_api_user';

  class ApiError extends Error {
    constructor(message, status, details) {
      super(message);
      this.name = 'ServiLinkApiError';
      this.status = status || 0;
      this.details = details || {};
    }
  }

  async function request(path, opts = {}) {
    if (!path || path.charAt(0) !== '/' || path.startsWith('//')) {
      throw new ApiError('La ruta de API debe comenzar con / y ser relativa.', 0);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.timeoutMs || 12000);
    const headers = Object.assign({ Accept: 'application/json' }, opts.headers || {});
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (opts.auth !== false) {
      if (!token) {
        clearSession();
        clearTimeout(timeout);
        throw new ApiError('Inicia sesión para continuar.', 401);
      }
      headers.Authorization = `Bearer ${token}`;
    }
    let body = opts.body;
    if (body != null && !(body instanceof FormData) && !(body instanceof Blob) && typeof body !== 'string') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    try {
      const response = await fetch(BASE + path, {
        method: opts.method || 'GET', headers, body,
        signal: controller.signal, credentials: 'omit', cache: 'no-store'
      });
      const contentType = response.headers.get('content-type') || '';
      let data;
      if (contentType.includes('application/json')) {
        data = await response.json().catch(() => null);
      } else {
        const raw = await response.text();
        data = raw ? { message: raw.slice(0, 300) } : {};
      }
      if (!response.ok) {
        if (response.status === 401 && opts.auth !== false) clearSession();
        const firstValidationError = data?.errors && Object.values(data.errors).flat()[0];
        throw new ApiError(firstValidationError || data?.message || ('Error HTTP ' + response.status), response.status, data);
      }
      return data;
    } catch (err) {
      if (err instanceof ApiError) throw err;
      if (err.name === 'AbortError') throw new ApiError('La API tardó demasiado en responder.', 0);
      throw new ApiError('No se pudo conectar con Laravel. Revisa que el servidor esté encendido, la URL y CORS.', 0, {cause: String(err)});
    } finally {
      clearTimeout(timeout);
    }
  }

  function saveSession(token, user) {
    if (typeof token !== 'string' || !token) throw new ApiError('La API no entregó un token válido.', 0);
    sessionStorage.setItem(TOKEN_KEY, token);
    if (user) sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
  }
  function currentUser() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (_) { return null; }
  }
  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }
  function list(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.data?.data)) return data.data.data;
    return [];
  }
  async function startLogin(identifier, password, role) {
    const payload = { login: String(identifier || '').trim(), password };
    if (role) payload.role = role;
    // El AuthController actualizado acepta el rol omitido y DNI/correo.
    return request('/auth/login', { method: 'POST', body: payload, auth: false });
  }
  async function verifyLogin(challenge, code, role) {
    const payload = { challenge, code };
    if (role) payload.role = role;
    const result = await request('/auth/login/verify', { method: 'POST', body: payload, auth: false });
    const token = result?.token || result?.data?.token || result?.access_token || result?.data?.access_token;
    if (!token) throw new ApiError('El servidor confirmó el código, pero falta el token en la respuesta.', 0, result);
    saveSession(token, result?.user || result?.data?.user || null);
    const user = await request('/auth/me');
    const profile = user?.user || user?.data?.user || user?.data || user;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(profile));
    return {token, user: profile, raw: result};
  }
  async function logout() {
    try { if (sessionStorage.getItem(TOKEN_KEY)) await request('/auth/logout', {method:'POST'}); }
    finally { clearSession(); }
  }
  const get = (path, opts = {}) => request(path, opts);
  const post = (path, body) => request(path, {method:'POST', body});
  const put = (path, body) => request(path, {method:'PUT', body});
  const patch = (path, body) => request(path, {method:'PATCH', body});
  const del = path => request(path, {method:'DELETE'});
  window.ServiLinkAPI = Object.freeze({
    baseURL: BASE, ApiError, request, get, post, put, patch, del,
    list, startLogin, verifyLogin, logout, clearSession, currentUser, saveSession,
    districts: () => get('/districts', {auth:false}),
    categories: () => get('/categories', {auth:false}),
    providers: query => get('/providers'+(query?'?'+new URLSearchParams(query):''), {auth:false}),
    checkAvailability: data => request('/auth/check-availability', {method:'POST',body:data,auth:false}),
    sendCode: data => request('/auth/send-code', {method:'POST',body:data,auth:false}),
    verifyCode: data => request('/auth/verify-code', {method:'POST',body:data,auth:false}),
    registerClient: data => request('/auth/register/client', {method:'POST',body:data,auth:false}),
    me: () => get('/auth/me'),
    profile: data => patch('/profile',data),
    profileAvatar: file => {const fd=new FormData();fd.set('avatar',file);return post('/profile/avatar',fd);},
    providerApplication: () => get('/provider/application'),
    submitProviderApplication: fd => post('/provider/application',fd),
    clientDashboard: () => get('/client/dashboard'),
    clientRequests: () => get('/client/service-requests'),
    publishRequest: fd => post('/client/service-requests',fd),
    updateRequest: (id,data) => put('/client/service-requests/'+encodeURIComponent(id),data),
    cancelRequest: id => post('/client/service-requests/'+encodeURIComponent(id)+'/cancel',{}),
    requestApplications: id => get('/client/service-requests/'+encodeURIComponent(id)+'/applications'),
    acceptApplication: id => post('/client/applications/'+encodeURIComponent(id)+'/accept',{}),
    completeAssignment: id => post('/client/assignments/'+encodeURIComponent(id)+'/complete',{}),
    reviewAssignment: (id,data) => post('/client/assignments/'+encodeURIComponent(id)+'/review',data),
    providerDashboard: () => get('/provider/dashboard'),
    providerFeed: () => get('/provider/feed'),
    providerApplications: () => get('/provider/applications'),
    applyToRequest: (id,data) => post('/provider/service-requests/'+encodeURIComponent(id)+'/apply',data),
    startAssignment: id => post('/provider/assignments/'+encodeURIComponent(id)+'/start',{})
  });
})();
