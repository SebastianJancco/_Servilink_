/* ServiLink: centraliza la URL de la API. Reemplazar por la URL HTTPS real al publicar.
   NO contiene secretos ni credenciales de usuarios. */
window.ServiLinkAPIConfig = Object.freeze({
  baseURL: 'https://servilink-production.up.railway.app/api',
  timeoutMs: 12000,
  // Estado de integración: frontend actual sigue en demostración hasta completar el backend.
  integrationReady: false
});
