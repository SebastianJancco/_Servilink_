/* ServiLink · Paso 34 — solicitudes reales con Laravel / Sanctum.
   Publica por POST multipart, edita por PUT JSON y nunca guarda publicaciones en localStorage.
   La API determina permisos, estados y propiedad de cada solicitud. */
document.addEventListener('DOMContentLoaded', async () => {
  'use strict';

  const api = window.ServiLinkAPI;
  const form = document.getElementById('formSolicitud');
  if (!form) return;
  const $ = id => document.getElementById(id);
  const fields = {
    category: $('servicio'), subcategory: $('subcategoria'), custom: $('subcategoriaOtro'),
    otherBox: $('grupoSubcategoriaOtro'), district: $('distrito'), title: $('tituloSolicitud'),
    reference: $('referencia'), startDate: $('fechaDesde'), endDate: $('fechaHasta'),
    startTime: $('horaDesde'), endTime: $('horaHasta'), description: $('descripcion'),
    phone: $('telefono'), budget: $('presupuestoSolicitud'), summary: $('resumenHorario'),
    images: $('fotosInput'), imageZone: $('zonaCarga'), imagePicker: $('btnSeleccionarFotos'),
    thumbnails: $('grillaMiniaturas'), imageCount: $('contadorFotos'), clearImages: $('btnLimpiarFotos'),
    submit: form.querySelector('[type="submit"]'), notice: $('solicitudApiEstado'),
  };
  const toastBox = $('toastContainer');
  const editingId = new URLSearchParams(location.search).get('editar');
  const MAX_IMAGES = 5;
  const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // El backend exige max:4096 (KiB)
  const ALLOWED_IMAGES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const allImages = [];
  let categories = [];
  let districts = [];
  let original = null;
  let submitting = false;

  function notify(message, bad = false) {
    if (fields.notice) {
      fields.notice.textContent = message;
      fields.notice.classList.toggle('is-error', bad);
      fields.notice.setAttribute('role', 'status');
    }
  }
  function toast(message, bad = false) {
    if (!toastBox) { notify(message, bad); return; }
    const node = document.createElement('div');
    node.className = 'toast toast-' + (bad ? 'error' : 'ok');
    node.setAttribute('role', 'status');
    node.textContent = message;
    toastBox.replaceChildren(node);
    setTimeout(() => node.remove(), 6500);
  }
  function errorFor(input, id, message) {
    if (input) {
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      input.classList.toggle('is-invalid', Boolean(message));
      input.setCustomValidity(message || '');
    }
    if (id && $(id)) {
      $(id).textContent = message || '';
      $(id).style.display = message ? 'block' : 'none';
    }
  }
  function list(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.items)) return payload.items;
    return [];
  }
  function person(payload) { return payload?.user || payload?.data?.user || payload?.data || payload; }
  function dateISO(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }
  const today = dateISO(new Date());
  fields.startDate.min = today;
  fields.endDate.min = today;
  function setOptions(select, records, placeholder) {
    select.replaceChildren(new Option(placeholder, ''));
    for (const item of records) select.add(new Option(String(item.name || item.nombre), String(item.id)));
    select.value = '';
  }
  function getSelectedCategory() { return categories.find(item => String(item.id) === fields.category.value); }
  function showCustom() {
    const isOther = fields.subcategory.value === 'otro';
    fields.otherBox.hidden = !isOther;
    fields.custom.required = isOther;
    if (!isOther) { fields.custom.value = ''; errorFor(fields.custom, 'errorSubcategoriaOtro', ''); }
  }
  function loadSubcategories() {
    const category = getSelectedCategory();
    let subs = category?.subcategories || category?.sub_categories || [];
    subs = list(subs);
    fields.subcategory.replaceChildren(new Option('Selecciona la subcategoría', ''));
    for (const sub of subs) fields.subcategory.add(new Option(String(sub.name || sub.nombre), String(sub.id)));
    fields.subcategory.add(new Option('Otro / Especificar mi problema', 'otro'));
    fields.subcategory.disabled = !category;
    fields.subcategory.value = '';
    showCustom();
    errorFor(fields.category, 'errorServicio', '');
    errorFor(fields.subcategory, 'errorSubcategoria', '');
  }
  fields.category.addEventListener('change', loadSubcategories);
  fields.subcategory.addEventListener('change', () => {
    showCustom(); errorFor(fields.subcategory, 'errorSubcategoria', '');
  });

  function redrawImages() {
    fields.thumbnails.replaceChildren();
    allImages.forEach((item, i) => {
      const card = document.createElement('div'); card.className = 'thumb-card';
      const wrap = document.createElement('div'); wrap.className = 'thumb-image-wrap';
      const image = document.createElement('img'); image.alt = 'Vista previa: ' + item.file.name;
      image.src = item.preview || '';
      const remove = document.createElement('button'); remove.type = 'button';
      remove.className = 'thumb-remove-btn'; remove.textContent = '×';
      remove.setAttribute('aria-label', 'Quitar foto ' + item.file.name);
      remove.addEventListener('click', () => {
        URL.revokeObjectURL(item.preview);
        allImages.splice(i, 1); redrawImages();
      });
      wrap.append(image, remove);
      const meta = document.createElement('div'); meta.className = 'thumb-meta';
      const name = document.createElement('span'); name.className = 'thumb-name'; name.textContent = item.file.name;
      const size = document.createElement('span'); size.className = 'thumb-size'; size.textContent = (item.file.size / (1024 * 1024)).toFixed(2) + ' MB';
      meta.append(name, size); card.append(wrap, meta); fields.thumbnails.append(card);
    });
    fields.imageCount.textContent = `${allImages.length} de ${MAX_IMAGES} fotos`;
    fields.clearImages.hidden = allImages.length === 0;
  }
  function addFiles(files) {
    let problem = '';
    for (const file of Array.from(files || [])) {
      if (allImages.length >= MAX_IMAGES) { problem = `Solo se permiten ${MAX_IMAGES} fotografías.`; break; }
      if (!ALLOWED_IMAGES.has(file.type)) { problem = 'Usa fotografías JPG, PNG o WEBP.'; continue; }
      if (file.size > MAX_IMAGE_BYTES) { problem = `«${file.name}» supera el máximo de 4 MB.`; continue; }
      if (allImages.some(item => item.file.name === file.name && item.file.size === file.size)) {
        problem = 'Esa fotografía ya fue agregada.'; continue;
      }
      allImages.push({file, preview: URL.createObjectURL(file)});
    }
    redrawImages();
    if ($('errorFotos')) {
      $('errorFotos').textContent = problem;
      $('errorFotos').style.display = problem ? 'block' : 'none';
    }
  }
  fields.imagePicker?.addEventListener('click', () => fields.images.click());
  fields.images?.addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
  fields.clearImages?.addEventListener('click', () => {
    allImages.forEach(item => URL.revokeObjectURL(item.preview)); allImages.length = 0; redrawImages();
  });
  for (const event of ['dragenter', 'dragover']) fields.imageZone?.addEventListener(event, e => {
    e.preventDefault(); fields.imageZone.classList.add('is-dragover');
  });
  for (const event of ['dragleave', 'drop']) fields.imageZone?.addEventListener(event, e => {
    e.preventDefault(); fields.imageZone.classList.remove('is-dragover');
  });
  fields.imageZone?.addEventListener('drop', e => addFiles(e.dataTransfer?.files));
  fields.imageZone?.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target === fields.imageZone) {
      e.preventDefault(); fields.images.click();
    }
  });

  fields.reference?.addEventListener('input', () => {
    $('contadorReferencia').textContent = fields.reference.value.length + ' / 120';
    errorFor(fields.reference, 'errorReferencia', '');
  });
  fields.description?.addEventListener('input', () => {
    $('contadorDescripcion').textContent = fields.description.value.length + ' / 500';
    errorFor(fields.description, 'errorDescripcion', '');
  });
  fields.phone?.addEventListener('input', () => {
    fields.phone.value = fields.phone.value.replace(/\D/g, '').slice(0, 9);
    errorFor(fields.phone, 'errorTelefono', '');
  });
  fields.title?.addEventListener('input', () => errorFor(fields.title, 'errorTituloSolicitud', ''));
  fields.district?.addEventListener('change', () => errorFor(fields.district, 'errorDistrito', ''));

  function updateSchedule() {
    const d1 = fields.startDate.value, d2 = fields.endDate.value;
    const t1 = fields.startTime.value, t2 = fields.endTime.value;
    if (d1) fields.endDate.min = d1;
    if (!d1 || !d2 || !t1 || !t2 || d2 < d1 || t2 <= t1) {
      fields.summary.textContent = 'Selecciona fechas y horarios para ver el resumen';
      return;
    }
    const format = iso => iso.split('-').slice(1).reverse().join('/');
    fields.summary.textContent = (d1 === d2 ? 'El ' + format(d1) : 'Del ' + format(d1) + ' al ' + format(d2)) + ' · de ' + t1 + ' a ' + t2;
  }
  for (const id of ['fechaDesde', 'fechaHasta', 'horaDesde', 'horaHasta']) $(id)?.addEventListener('change', () => {
    updateSchedule();
    errorFor(fields.startDate, 'errorFechaDesde', '');
    errorFor(fields.endDate, 'errorFechaHasta', '');
    errorFor(fields.endTime, 'errorHorarioRango', '');
  });
  function highlight(group, chosen) {
    document.querySelectorAll(group).forEach(button => button.classList.toggle('is-active', button === chosen));
  }
  document.querySelectorAll('[data-rango-dia]').forEach(button => button.addEventListener('click', () => {
    const range = button.dataset.rangoDia;
    const start = new Date(); const finish = new Date();
    if (range === '2-3-dias') finish.setDate(start.getDate() + 3);
    if (range === 'esta-semana') finish.setDate(start.getDate() + ((7 - start.getDay()) % 7));
    fields.startDate.value = dateISO(start); fields.endDate.value = dateISO(finish);
    highlight('[data-rango-dia]', button); updateSchedule();
  }));
  document.querySelectorAll('[data-rango-hora]').forEach(button => button.addEventListener('click', () => {
    const table = {manana:['08:00','12:00'], tarde:['14:00','18:00'], 'todo-el-dia':['08:00','18:00']};
    const range = table[button.dataset.rangoHora];
    if (range) { fields.startTime.value = range[0]; fields.endTime.value = range[1]; }
    else fields.startTime.focus();
    highlight('[data-rango-hora]', button); updateSchedule();
  }));

  function isValid() {
    const checks = [
      [fields.category, 'errorServicio', !fields.category.value && 'Selecciona un servicio.'],
      [fields.subcategory, 'errorSubcategoria', !fields.subcategory.value && 'Selecciona una subcategoría.'],
      [fields.custom, 'errorSubcategoriaOtro', fields.subcategory.value === 'otro' && !fields.custom.value.trim() && 'Explica el problema específico.'],
      [fields.title, 'errorTituloSolicitud', !fields.title.value.trim() && 'Escribe un título para la solicitud.'],
      [fields.district, 'errorDistrito', !fields.district.value && 'Selecciona un distrito.'],
      [fields.reference, 'errorReferencia', !fields.reference.value.trim() && 'Indica una referencia de ubicación.'],
      [fields.startDate, 'errorFechaDesde', (!fields.startDate.value || fields.startDate.value < today) && 'Selecciona una fecha de inicio válida.'],
      [fields.endDate, 'errorFechaHasta', (!fields.endDate.value || fields.endDate.value < fields.startDate.value) && 'La fecha final no puede ser anterior a la inicial.'],
      [fields.endTime, 'errorHorarioRango', (!fields.startTime.value || !fields.endTime.value || fields.endTime.value <= fields.startTime.value) && 'La hora final debe ser posterior a la inicial.'],
      [fields.description, 'errorDescripcion', fields.description.value.trim().length < 10 && 'Describe el problema con al menos 10 caracteres.'],
      [fields.phone, 'errorTelefono', !/^9\d{8}$/.test(fields.phone.value.trim()) && 'Ingresa un celular peruano de 9 dígitos.'],
      [fields.budget, 'errorPresupuestoSolicitud', fields.budget.value && !(Number(fields.budget.value) >= 0 && Number(fields.budget.value) <= 99999999) && 'Ingresa un presupuesto válido.'],
    ];
    let first = null;
    for (const [input, id, msg] of checks) {
      errorFor(input, id, msg || '');
      if (msg && !first) first = input;
    }
    if (first) {
      notify('Revisa los campos señalados antes de continuar.', true);
      first.focus(); first.scrollIntoView({behavior:'smooth',block:'center'});
      return false;
    }
    return true;
  }
  function dataForBackend(withPhotos) {
    const body = withPhotos ? new FormData() : {};
    const add = (key, value) => {
      if (value === undefined || value === null || value === '') return;
      if (withPhotos) body.append(key, value);
      else body[key] = value;
    };
    add('category_id', fields.category.value);
    if (fields.subcategory.value === 'otro') add('custom_subcategory', fields.custom.value.trim());
    else add('subcategory_id', fields.subcategory.value);
    add('title', fields.title.value.trim());
    add('description', fields.description.value.trim());
    add('district_id', fields.district.value);
    add('reference', fields.reference.value.trim());
    add('available_from', fields.startDate.value);
    add('available_to', fields.endDate.value);
    add('time_from', fields.startTime.value);
    add('time_to', fields.endTime.value);
    add('contact_phone', fields.phone.value.trim());
    if (fields.budget.value) add('budget', fields.budget.value);
    if (withPhotos) for (const item of allImages) body.append('photos[]', item.file, item.file.name);
    return body;
  }
  function serverErrors(error) {
    const errors = error?.details?.errors || {};
    const fieldMap = {category_id:['servicio','errorServicio'], subcategory_id:['subcategoria','errorSubcategoria'],
      custom_subcategory:['subcategoriaOtro','errorSubcategoriaOtro'],title:['tituloSolicitud','errorTituloSolicitud'],
      description:['descripcion','errorDescripcion'], district_id:['distrito','errorDistrito'],
      reference:['referencia','errorReferencia'],available_from:['fechaDesde','errorFechaDesde'],
      available_to:['fechaHasta','errorFechaHasta'],time_from:['horaDesde','errorHoraDesde'],
      time_to:['horaHasta','errorHorarioRango'],contact_phone:['telefono','errorTelefono'],
      budget:['presupuestoSolicitud','errorPresupuestoSolicitud']};
    let first = null;
    for (const [key, messages] of Object.entries(errors)) {
      if (key.startsWith('photos')) {
        $('errorFotos').textContent = (messages || []).join(' ');
        $('errorFotos').style.display = 'block'; continue;
      }
      if (!fieldMap[key]) continue;
      const [inputId, errorId] = fieldMap[key];
      errorFor($(inputId), errorId, Array.isArray(messages) ? messages.join(' ') : String(messages));
      if (!first) first = $(inputId);
    }
    if (first) first.scrollIntoView({behavior:'smooth',block:'center'});
    notify('Laravel rechazó el envío: ' + (error?.message || 'Revisa los datos.'), true);
    toast(error?.message || 'No se pudo guardar la solicitud.', true);
  }
  async function prefill(request) {
    const categoryId = request.category_id || request.category?.id;
    fields.category.value = String(categoryId || '');
    loadSubcategories();
    if (request.subcategory_id) fields.subcategory.value = String(request.subcategory_id);
    else { fields.subcategory.value = 'otro'; fields.custom.value = request.custom_subcategory || ''; }
    showCustom();
    fields.title.value = request.title || '';
    fields.description.value = request.description || '';
    fields.district.value = String(request.district_id || request.district?.id || '');
    fields.reference.value = request.reference || '';
    fields.startDate.value = (request.available_from || '').slice(0, 10);
    fields.endDate.value = (request.available_to || '').slice(0, 10);
    fields.startTime.value = (request.time_from || '').slice(0, 5);
    fields.endTime.value = (request.time_to || '').slice(0, 5);
    fields.phone.value = request.contact_phone || '';
    fields.budget.value = request.budget ?? '';
    $('contadorReferencia').textContent = fields.reference.value.length + ' / 120';
    $('contadorDescripcion').textContent = fields.description.value.length + ' / 500';
    updateSchedule();
    document.querySelector('h1').textContent = 'Editar solicitud';
    fields.submit.textContent = 'Guardar cambios en Laravel';
    // Este endpoint PUT no acepta nuevas fotos.
    fields.imageZone.hidden = true;
    fields.imageCount.textContent = 'Las fotografías existentes no se modifican al editar.';
    notify('Editando una solicitud existente. Laravel determina si todavía puede modificarse.');
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting || !isValid()) return;
    submitting = true; fields.submit.disabled = true;
    fields.submit.textContent = editingId ? 'Guardando cambios…' : 'Publicando solicitud…';
    notify('Enviando la solicitud a Laravel…');
    try {
      const body = dataForBackend(!editingId);
      const result = editingId ? await api.updateRequest(editingId, body) : await api.publishRequest(body);
      notify('Solicitud ' + (editingId ? 'actualizada' : 'publicada') + ' correctamente en Laravel (#' + (result?.id || editingId) + ').');
      toast('¡Solicitud guardada en Laravel! Volviendo a tu panel.');
      fields.submit.textContent = 'Guardado ✓';
      setTimeout(() => { location.href = 'cliente_solicitud.html#mis-solicitudes'; }, 1100);
    } catch (error) {
      if (error?.status === 401) {
        notify('La sesión expiró. Inicia sesión nuevamente.', true);
        setTimeout(() => { location.href = 'login.html?next=registro%20de%20formulario.html'; }, 900);
      } else serverErrors(error);
      submitting = false; fields.submit.disabled = false;
      fields.submit.textContent = editingId ? 'Guardar cambios' : 'Registrar solicitud';
    }
  });

  // El formulario solo se habilita cuando la cuenta y los catálogos son válidos.
  fields.submit.disabled = true;
  notify('Validando tu sesión y cargando las categorías desde Laravel…');
  if (!api || !sessionStorage.getItem('sl_api_token')) {
    location.replace('login.html?next=registro%20de%20formulario.html'); return;
  }
  try {
    // Validar el acceso con una ruta real protegida por Laravel.
    // No deducir permisos de la forma o capitalización de user.roles.
    // Un trabajador aprobado puede mantener también el rol de cliente.
    const [rawUser, rawCategories, rawDistricts] = await Promise.all([
      api.me(), api.categories(), api.districts()
    ]);
    const user = person(rawUser);
    if (!user?.id) throw new Error('Laravel no devolvió una cuenta autenticada.');
    // Solo lectura: comprueba el permiso real antes de permitir completar el formulario.
    await api.clientRequests();
    categories = list(rawCategories);
    districts = list(rawDistricts);
    if (!categories.length || !districts.length) throw new Error('Laravel no devolvió categorías o distritos.');
    setOptions(fields.category, categories, 'Selecciona el servicio que necesitas');
    setOptions(fields.district, districts, 'Selecciona el distrito');
    fields.subcategory.disabled = true;
    if (user.phone) fields.phone.value = user.phone;
    if (user.district_id) fields.district.value = String(user.district_id);
    if (editingId) {
      const rawRequest = await api.get('/service-requests/' + encodeURIComponent(editingId));
      original = rawRequest?.data || rawRequest;
      if (Number(original?.client_id) !== Number(user.id)) throw new Error('No puedes modificar una solicitud ajena.');
      await prefill(original);
    } else {
      notify('Catálogos cargados desde Laravel. Completa el formulario para publicar tu solicitud.');
    }
    fields.submit.disabled = false;
  } catch (error) {
    if (error?.status === 403) {
      notify('Laravel no autorizó a esta sesión a publicar como cliente (403). ' +
        'Si tu cuenta también es de trabajador, revisa los permisos del token al iniciar sesión. ' +
        'Cierra sesión y vuelve a ingresar; no necesitas crear otra cuenta.', true);
    } else {
      notify('No se pudo preparar el formulario: ' + (error?.message || 'Error de API'), true);
    }
    if (error?.status === 401) {
      setTimeout(() => location.replace('login.html?next=registro%20de%20formulario.html'), 1000);
    }
  }
});
