document.addEventListener('DOMContentLoaded', async () => {
  const selector = document.getElementById('filtroOficio');
  const lista = document.getElementById('listaTrabajadores');

  const configuracion = window.ServiLinkAPIConfig;

  if (!selector || !lista) return;

  function mensaje(texto) {
    lista.replaceChildren();

    const elemento = document.createElement('div');
    elemento.className = 's-empty';
    elemento.textContent = texto;

    lista.appendChild(elemento);
  }

  function mostrarTrabajadores(trabajadores) {
    const oficioSeleccionado = selector.value;

    const oficios = [...new Set(
      trabajadores.flatMap(t => t.oficios)
    )].sort();

    selector.replaceChildren();

    const opcionTodos = new Option('Todos los oficios', '');
    selector.appendChild(opcionTodos);

    oficios.forEach(oficio => {
      selector.appendChild(new Option(oficio, oficio));
    });

    selector.value = oficioSeleccionado;

    const filtrados = trabajadores.filter(trabajador =>
      !oficioSeleccionado ||
      trabajador.oficios.includes(oficioSeleccionado)
    );

    lista.replaceChildren();

    if (filtrados.length === 0) {
      mensaje('No hay trabajadores disponibles para este filtro.');
      return;
    }

    filtrados.forEach(trabajador => {
      const articulo = document.createElement('article');
      articulo.className = 's-item';

      const etiqueta = document.createElement('span');
      etiqueta.className = 's-chip ok';
      etiqueta.textContent = 'Disponible';

      const nombre = document.createElement('h3');
      nombre.textContent = trabajador.nombre;

      const detalle = document.createElement('p');
      detalle.className = 's-sub';
      detalle.textContent =
        trabajador.oficios.join(', ') + ' · ' + trabajador.distrito;

      articulo.append(etiqueta, nombre, detalle);
      lista.appendChild(articulo);
    });
  }

  mensaje('Cargando trabajadores desde Laravel...');

  if (!configuracion || !configuracion.baseURL) {
    mensaje('No se encontró la configuración de la API.');
    return;
  }

  const controlador = new AbortController();

  const temporizador = setTimeout(() => {
    controlador.abort();
  }, configuracion.timeoutMs || 12000);

  try {
    const base = configuracion.baseURL.replace(/\/+$/, '');
    const url = base.endsWith('/api') ? base + '/providers' : base + '/api/providers/api';

    const respuesta = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      },
      cache: 'no-store',
      signal: controlador.signal
    });

    if (!respuesta.ok) {
      throw new Error('Error HTTP ' + respuesta.status);
    }

    const resultado = await respuesta.json();

    if (!Array.isArray(resultado.data)) {
      throw new Error('La API devolvió un formato inesperado.');
    }

    const trabajadores = resultado.data
      .filter(proveedor => proveedor.is_available === true)
      .map(proveedor => ({
        nombre: [
          proveedor.user?.name,
          proveedor.user?.last_name
        ].filter(Boolean).join(' ') || 'Trabajador',

        distrito: proveedor.district?.name || 'No especificado',

        oficios: Array.isArray(proveedor.categories)
          ? proveedor.categories.map(categoria => categoria.name)
          : []
      }));

    selector.addEventListener('change', () => {
      mostrarTrabajadores(trabajadores);
    });

    mostrarTrabajadores(trabajadores);

    console.log(
      'ServiLink: trabajadores obtenidos desde Laravel:',
      trabajadores.length
    );

  } catch (error) {
    console.error('Error al consultar trabajadores:', error);

    mensaje(
      'No se pudieron cargar los trabajadores. ' +
      'Comprueba la conexión con Laravel e inténtalo nuevamente.'
    );
  } finally {
    clearTimeout(temporizador);
  }
});
