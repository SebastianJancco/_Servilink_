(function () {
  'use strict';

  var KEY = 'servilink_admin_v2';
  var OFICIOS = ['Gasfitería', 'Electricidad', 'Carpintería', 'Pintura', 'Limpieza', 'Cerrajería', 'Soporte tecnológico'];
  var $ = function (id) { return document.getElementById(id); };
  var storageWarning = false;
  var categories = OFICIOS.map(function (name) { return { n: name, on: true }; });

  function applicant(data) {
    return Object.assign({ docChecks: {} }, data);
  }

  var seed = {
    sol: [
      applicant({ id: 'S-1048', nombre: 'Rosa Mamani Condori', dni: '45872316', cel: '984112233', correo: 'rosa.mamani@gmail.com', direccion: 'Av. de la Cultura 1200', oficio: 'Electricidad', exp: 6, distrito: 'Wanchaq', zonas: 'Wanchaq, Cusco', fecha: '2026-10-05', desc: 'Instalaciones eléctricas residenciales, tableros y cambio de cableado. Atiendo emergencias.', refNombre: 'Ing. Carlos Huallpa', refTel: '984556120', documentos: ['dni-front', 'dni-back', 'selfie', 'background', 'training', 'work-1', 'work-2', 'work-3'], estado: 'pendiente' }),
      applicant({ id: 'S-1047', nombre: 'Luis Ccahuana Puma', dni: '41230987', cel: '973445566', correo: 'luis.ccahuana@outlook.com', direccion: 'Jr. Túpac Amaru 345', oficio: 'Gasfitería', exp: 3, distrito: 'San Sebastián', zonas: 'San Sebastián, San Jerónimo', fecha: '2026-10-04', desc: 'Detección de fugas, instalación de termas y mantenimiento de redes de agua.', refNombre: 'Elena Torres', refTel: '962118240', documentos: ['dni-front', 'dni-back', 'selfie', 'work-1'], estado: 'pendiente' }),
      applicant({ id: 'S-1045', nombre: 'Mónica Quispe Huamán', dni: '47561203', cel: '951889900', correo: 'monica.quispe@gmail.com', direccion: 'Calle Nueva Alta 505', oficio: 'Limpieza', exp: 4, distrito: 'Cusco', zonas: 'Cusco, Santiago', fecha: '2026-10-03', desc: 'Limpieza profunda de casas, oficinas y locales después de obra.', refNombre: 'María Paredes', refTel: '984332211', documentos: ['dni-front', 'dni-back', 'selfie', 'background', 'work-1', 'work-2'], estado: 'info', nota: 'Se pidió un segundo contacto de referencia.' }),
      applicant({ id: 'S-1043', nombre: 'Jorge Apaza Mendoza', dni: '43309875', cel: '984771122', correo: 'jorge.apaza@gmail.com', direccion: 'Prolongación Grau 210', oficio: 'Carpintería', exp: 10, distrito: 'Santiago', zonas: 'Santiago, Wanchaq, Cusco', fecha: '2026-10-02', desc: 'Muebles a medida, puertas, closets y reparación de techos de madera.', refNombre: 'Arq. Paola Ríos', refTel: '987450321', documentos: ['dni-front', 'dni-back', 'selfie', 'background', 'training', 'work-1', 'work-2', 'work-3', 'work-4', 'work-5'], estado: 'aprobada', nota: 'Verificación completa.' }),
      applicant({ id: 'S-1040', nombre: 'Diego Flores Sullca', dni: '72189455', cel: '932100456', correo: 'diego.flores@gmail.com', direccion: 'Av. Manco Cápac 890', oficio: 'Soporte tecnológico', exp: 2, distrito: 'San Jerónimo', zonas: 'San Jerónimo', fecha: '2026-09-29', desc: 'Mantenimiento de computadoras y redes Wi-Fi para hogares.', refNombre: 'Sin referencia', refTel: '', documentos: ['dni-back', 'selfie', 'work-1'], estado: 'rechazada', nota: 'Documentos de identidad ilegibles y no se pudo validar la experiencia.' })
    ],
    act: [
      { id: 'T-001', nombre: 'Wilber Quispe Huamán', oficio: 'Gasfitería', distrito: 'Cusco', desde: '2026-03-12', estado: 'activo' },
      { id: 'T-002', nombre: 'Juan Pérez', oficio: 'Gasfitería', distrito: 'Cusco', desde: '2026-04-20', estado: 'activo' },
      { id: 'T-003', nombre: 'María Gómez', oficio: 'Soporte tecnológico', distrito: 'Santiago', desde: '2026-05-08', estado: 'activo' },
      { id: 'T-1043', nombre: 'Jorge Apaza Mendoza', oficio: 'Carpintería', distrito: 'Santiago', desde: '2026-10-06', estado: 'activo' }
    ],
    cats: categories
  };

  var state = JSON.parse(JSON.stringify(seed));
  try {
    var stored = localStorage.getItem(KEY);
    if (stored) {
      var parsed = JSON.parse(stored);
      if (parsed && Array.isArray(parsed.sol) && Array.isArray(parsed.act) && Array.isArray(parsed.cats)) state = parsed;
      else storageWarning = true;
    }
  } catch (error) {
    storageWarning = true;
  }

  try {
    var incoming = JSON.parse(localStorage.getItem('servilink_postulaciones_trabajador') || '[]');
    if (Array.isArray(incoming) && incoming.length) {
      incoming.forEach(function (item) {
        var exists = state.sol.some(function (current) { return current.id === item.id; });
        if (!exists) state.sol.unshift(applicant(item));
      });
      localStorage.removeItem('servilink_postulaciones_trabajador');
      localStorage.setItem(KEY, JSON.stringify(state));
    }
  } catch (error) {
    storageWarning = true;
  }

  var LABELS = { pendiente: 'Pendiente', info: 'Info solicitada', aprobada: 'Aprobada', rechazada: 'Rechazada', activo: 'Activo', suspendido: 'Suspendido' };
  var current = null;
  var selectedDoc = null;
  var dialog = $('dlg');

  function esc(value) {
    if (value == null) return '';
    return String(value).replace(/[&<>"']/g, function (match) {
      if (match === '&') return '&amp;';
      if (match === '<') return '&lt;';
      if (match === '>') return '&gt;';
      if (match === '"') return '&quot;';
      if (match === "'") return '&#39;';
      return match;
    });
  }

  function initials(name) {
    return name.split(' ').slice(0, 2).map(function (word) { return word.charAt(0); }).join('').toUpperCase();
  }

  function formatDate(date) {
    return new Date(date + 'T12:00:00').toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function toast(message) {
    var item = document.createElement('div');
    item.className = 'toast';
    item.setAttribute('role', 'status');
    item.textContent = message;
    $('toasts').appendChild(item);
    window.setTimeout(function () { item.remove(); }, 4000);
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (error) {
      toast('No se pudieron guardar los cambios en este navegador.');
    }
  }

  function statusTag(status) {
    return '<span class="tag t-' + esc(status) + '">' + esc(LABELS[status] || status) + '</span>';
  }

  function makeDocImage(title, subtitle, initialsText) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="840" height="560" viewBox="0 0 840 560"><rect width="840" height="560" fill="#F2F5F2"/><rect x="120" y="58" width="600" height="444" rx="22" fill="#FFFFFF" stroke="#D5DEDA" stroke-width="4"/><rect x="152" y="94" width="116" height="116" rx="58" fill="#E4ECF8"/><text x="210" y="165" text-anchor="middle" font-family="Arial" font-size="34" font-weight="700" fill="#2F5DA8">' + esc(initialsText) + '</text><text x="298" y="134" font-family="Arial" font-size="29" font-weight="700" fill="#102A30">' + esc(title) + '</text><text x="298" y="174" font-family="Arial" font-size="19" fill="#4D6469">' + esc(subtitle) + '</text><rect x="152" y="244" width="536" height="16" rx="8" fill="#F2F5F2"/><rect x="152" y="283" width="460" height="16" rx="8" fill="#F2F5F2"/><rect x="152" y="322" width="500" height="16" rx="8" fill="#F2F5F2"/><rect x="152" y="390" width="536" height="54" rx="10" fill="#FDE9E4"/><text x="420" y="424" text-anchor="middle" font-family="Arial" font-size="19" font-weight="700" fill="#D8442A">MUESTRA FICTICIA · NO ES UN DOCUMENTO REAL</text></svg>';
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function docsFor(person) {
    var catalog = {
      'dni-front': ['DNI · Anverso', 'Identidad', 'DNI'],
      'dni-back': ['DNI · Reverso', 'Identidad', 'DNI'],
      selfie: ['Foto de perfil', 'Selfie', initials(person.nombre)],
      background: ['Antecedentes policiales', 'Certificado', 'PDF'],
      training: ['Capacitación / estudios', 'Certificado opcional', 'CURSO']
    };
    return person.documentos.map(function (id) {
      var parts = catalog[id] || ['Trabajo previo ' + id.slice(-1), 'Fotografía de trabajo', 'FOTO'];
      return { id: id, name: parts[0], type: parts[1], img: makeDocImage(parts[0], 'Archivo de prueba para ' + person.nombre, parts[2]) };
    });
  }

  function toastStorageIssue() {
    if (storageWarning) {
      toast('No se pudo leer el estado guardado. Se muestran datos de demostración.');
      storageWarning = false;
    }
  }

  function render() {
    if ($('f-q') && $('sol-body')) {
      var query = $('f-q').value.trim().toLowerCase();
      var trade = $('f-of').value;
      var status = $('f-es').value;
      var list = state.sol.filter(function (person) {
        if (trade && person.oficio !== trade) return false;
        if (status === 'abiertas' && person.estado !== 'pendiente' && person.estado !== 'info') return false;
        if (status !== 'abiertas' && status !== 'todas' && person.estado !== status) return false;
        return !query || (person.nombre + ' ' + person.dni).toLowerCase().indexOf(query) !== -1;
      });

      $('sol-count').textContent = list.length + (list.length === 1 ? ' solicitud encontrada' : ' solicitudes encontradas');
      $('sol-body').innerHTML = list.length ? list.map(function (person) {
        return '<tr><td><div class="who"><span class="av" aria-hidden="true">' + initials(person.nombre) + '</span><div>' + esc(person.nombre) + '<small>DNI ' + esc(person.dni) + '</small></div></div></td><td>' + esc(person.oficio) + '</td><td>' + esc(person.distrito) + '</td><td>' + formatDate(person.fecha) + '</td><td>' + statusTag(person.estado) + '</td><td><button class="btn btn-sm" data-open="' + esc(person.id) + '">Revisar expediente</button></td></tr>';
      }).join('') : '<tr><td colspan="6" class="empty">No hay solicitudes con estos filtros. Prueba con otro estado u oficio.</td></tr>';
    }

    var activeWorkers = state.act.filter(function (worker) { return worker.estado === 'activo'; });
    if ($('act-body')) {
      var listWorkers = state.act;
      $('act-body').innerHTML = listWorkers.map(function (worker) {
        return '<tr><td><div class="who"><span class="av" aria-hidden="true">' + initials(worker.nombre) + '</span>' + esc(worker.nombre) + '</div></td><td>' + esc(worker.oficio) + '</td><td>' + esc(worker.distrito) + '</td><td>' + formatDate(worker.desde) + '</td><td>' + statusTag(worker.estado) + '</td><td><div class="worker-actions"><button class="btn btn-line btn-sm" data-view-worker="' + esc(worker.id) + '">Ver perfil</button><button class="btn btn-sm ' + (worker.estado === 'activo' ? 'btn-hot' : 'btn-line') + '" data-toggle-worker="' + esc(worker.id) + '">' + (worker.estado === 'activo' ? 'Suspender' : 'Reactivar') + '</button></div></td></tr>';
      }).join('') || '<tr><td colspan="6" class="empty">Todavía no hay trabajadores registrados.</td></tr>';
    }

    var pending = state.sol.filter(function (person) { return person.estado === 'pendiente'; }).length;
    var info = state.sol.filter(function (person) { return person.estado === 'info'; }).length;
    var rejected = state.sol.filter(function (person) { return person.estado === 'rechazada'; }).length;
    [['m-open', pending], ['m-info', info], ['m-act', activeWorkers.length], ['m-no', rejected]].forEach(function (metric) {
      if ($(metric[0])) $(metric[0]).textContent = metric[1];
    });
    if ($('shortcut-pending')) $('shortcut-pending').textContent = pending + (pending === 1 ? ' pendiente' : ' pendientes');
    if ($('active-count')) $('active-count').textContent = activeWorkers.length + (activeWorkers.length === 1 ? ' trabajador activo' : ' trabajadores activos');
    
    if ($('cats')) {
      var descriptions = {
        'Gasfitería': 'Instalación y reparación de redes de agua, desagüe y sanitarios.',
        'Electricidad': 'Instalaciones, mantenimiento y reparaciones eléctricas.',
        'Carpintería': 'Fabricación, instalación y reparación de muebles y estructuras.',
        'Pintura': 'Pintura de interiores, exteriores y acabados.',
        'Limpieza': 'Limpieza residencial, comercial y posterior a obra.',
        'Cerrajería': 'Apertura, instalación y reparación de cerraduras.',
        'Soporte tecnológico': 'Asistencia técnica, computadoras, dispositivos y redes.'
      };
      var enabled = state.cats.filter(function (category) { return category.on; }).length;
      if ($('category-count')) $('category-count').textContent = enabled + '/' + state.cats.length;
      
      $('cats').innerHTML = state.cats.map(function (category, index) {
        var categoryWorkers = state.act.filter(function (worker) { return worker.oficio === category.n && worker.estado === 'activo'; }).length;
        var categoryApplicants = state.sol.filter(function (person) { return person.oficio === category.n && person.estado === 'pendiente'; }).length;
        
        return '<article class="category-card' + (category.on ? '' : ' category-disabled') + '">' +
          '<div class="category-card-top">' +
            '<span class="category-icon" aria-hidden="true">' + esc(category.n.split(' ').map(function (word) { return word.charAt(0); }).join('').slice(0, 2).toUpperCase()) + '</span>' +
            '<span class="category-status ' + (category.on ? 'status-enabled' : 'status-disabled') + '">' + (category.on ? 'Recibiendo postulaciones' : 'Pausada') + '</span>' +
          '</div>' +
          '<h2>' + esc(category.n) + '</h2>' +
          '<p>' + esc(descriptions[category.n] || 'Servicios profesionales de ' + category.n.toLowerCase() + '.') + '</p>' +
          
          '<div class="category-card-meta" style="display: flex; flex-direction: column; gap: 0.35rem; margin: 0.75rem 0;">' +
            '<a href="admin-trabajadores.html?oficio=' + encodeURIComponent(category.n) + '" style="text-decoration: none; color: inherit; display: flex; justify-content: space-between; align-items: center; padding: 4px 6px; border-radius: 6px; transition: background 0.2s;" onmouseover="this.style.background=\'rgba(0,0,0,0.04)\'" onmouseout="this.style.background=\'transparent\'">' +
              '<span><strong>' + categoryWorkers + '</strong> ' + (categoryWorkers === 1 ? 'trabajador activo' : 'trabajadores activos') + '</span>' +
              '<span aria-hidden="true">→</span>' +
            '</a>' +
            '<a href="admin-solicitudes.html?oficio=' + encodeURIComponent(category.n) + '" style="text-decoration: none; color: inherit; display: flex; justify-content: space-between; align-items: center; padding: 4px 6px; border-radius: 6px; transition: background 0.2s;" onmouseover="this.style.background=\'rgba(0,0,0,0.04)\'" onmouseout="this.style.background=\'transparent\'">' +
              '<span><strong>' + categoryApplicants + '</strong> ' + (categoryApplicants === 1 ? 'solicitud pendiente' : 'solicitudes pendientes') + '</span>' +
              '<span aria-hidden="true">→</span>' +
            '</a>' +
          '</div>' +

          '<button type="button" class="category-toggle" data-cat="' + index + '" aria-pressed="' + category.on + '">' +
            '<span class="switch-track" aria-hidden="true"><span></span></span>' +
            '<span>' + (category.on ? 'Desactivar oficio' : 'Activar oficio') + '</span>' +
          '</button>' +
        '</article>';
      }).join('');
    }
  }

  function renderDocumentViewer() {
    var docs = docsFor(current);
    var selected = docs.filter(function (doc) { return doc.id === selectedDoc; })[0] || docs[0];
    if (!selected) {
      $('document-viewer').innerHTML = '<p class="empty">No hay documentos adjuntos.</p>';
      $('document-list').innerHTML = '';
      return;
    }

    $('document-viewer').innerHTML = '<img class="preview-image" src="' + selected.img + '" alt="' + esc(selected.name) + ', muestra ficticia de prueba"><div class="preview-caption"><strong>' + esc(selected.name) + '</strong><span>' + esc(selected.type) + ' · Muestra ficticia. Archivos reales no almacenados en este prototipo.</span></div>';
    $('document-list').innerHTML = docs.map(function (doc) {
      var review = current.docChecks[doc.id] || '';
      return '<article class="document-item' + (doc.id === selected.id ? ' is-selected' : '') + '" data-select-doc="' + esc(doc.id) + '"><button type="button" class="document-thumb" data-select-doc="' + esc(doc.id) + '" aria-pressed="' + (doc.id === selected.id) + '"><img src="' + doc.img + '" alt=""><span>' + esc(doc.name) + '</span></button><div class="doc-controls"><button type="button" class="doc-state valid' + (review === 'valid' ? ' chosen' : '') + '" data-doc-review="' + esc(doc.id) + '" data-review="valid" aria-pressed="' + (review === 'valid') + '">Legible y válido</button><button type="button" class="doc-state invalid' + (review === 'invalid' ? ' chosen' : '') + '" data-doc-review="' + esc(doc.id) + '" data-review="invalid" aria-pressed="' + (review === 'invalid') + '">Ilegible / inválido</button></div></article>';
    }).join('');
  }

  function checklistMarkup(person) {
    var checks = [
      'La foto selfie coincide visualmente con el rostro en el DNI.',
      'El DNI está vigente y los datos coinciden con el formulario.',
      'El Certificado de Antecedentes es auténtico y no registra delitos graves.',
      'Se llamó a la referencia laboral y validó la experiencia del trabajador.'
    ];
    return '<div class="checklist">' + checks.map(function (label, index) {
      return '<label><input type="checkbox" class="verification-check" data-check="' + index + '"' + (person.checks && person.checks[index] ? ' checked' : '') + '><span>' + label + '</span></label>';
    }).join('') + '</div>';
  }

  function requiredDocumentsPresent(person) {
    return ['dni-front', 'dni-back', 'selfie', 'background'].every(function (id) { return person.documentos.indexOf(id) !== -1; });
  }

  function refreshApproval() {
    if (!$('approve-worker')) return;
    var checked = [].slice.call(document.querySelectorAll('.verification-check')).every(function (input) { return input.checked; });
    var invalid = Object.keys(current.docChecks).some(function (id) { return current.docChecks[id] === 'invalid'; });
    var requiredPresent = requiredDocumentsPresent(current);
    $('approve-worker').disabled = !(checked && !invalid && requiredPresent);
    var message = !requiredPresent ? 'No se puede aprobar: falta DNI (anverso/reverso), selfie o certificado de antecedentes.' :
      (invalid ? 'No se puede aprobar mientras haya documentos marcados como ilegibles o inválidos.' :
        (checked ? 'Verificación completa. Ya puedes aprobar.' : 'Marca los cuatro puntos de verificación para habilitar la aprobación.'));
    $('approval-help').textContent = message;
  }

  function renderResolution(person) {
    if (person.estado === 'aprobada' || person.estado === 'rechazada') {
      return '<div class="resolution-result ' + (person.estado === 'aprobada' ? 'result-ok' : 'result-hot') + '"><strong>' + (person.estado === 'aprobada' ? 'Solicitud aprobada' : 'Solicitud rechazada') + '</strong><p>' + esc(person.nota || 'Sin observaciones.') + '</p><button class="btn btn-line" id="reopen-request">Reabrir solicitud</button></div>';
    }
    return '<h4>Checklist de verificación</h4>' + checklistMarkup(person) +
      '<p class="note" id="approval-help"></p><div class="resolution-actions">' +
      '<button class="btn btn-ok" id="approve-worker" disabled>Aprobar trabajador</button>' +
      '<button class="btn btn-info" id="show-info-form">Solicitar subsanación</button>' +
      '<button class="btn btn-hot" id="show-reject-form">Rechazar solicitud</button></div>' +
      '<form class="decision-form" id="info-form" hidden><label for="info-note">¿Qué información o documento debe corregir?</label><textarea id="info-note" required placeholder="Ej. La foto del DNI reverso está borrosa, vuelve a subirla."></textarea><button class="btn btn-info" type="submit">Enviar solicitud de subsanación</button></form>' +
      '<form class="decision-form" id="reject-form" hidden><label for="reject-reason">Motivo del rechazo</label><select id="reject-reason" required><option value="">Selecciona un motivo</option><option>Antecedentes penales</option><option>Documentación falsa</option><option>No pasó verificación laboral</option><option>Identidad no verificable</option><option>Documentación inválida o ilegible</option><option>Fuera de las categorías habilitadas</option></select><label for="reject-note">Notas internas</label><textarea id="reject-note" required placeholder="Registra el motivo y los datos de la verificación."></textarea><button class="btn btn-hot" type="submit">Confirmar rechazo</button></form>';
  }

  function openRequest(id) {
    current = state.sol.filter(function (person) { return person.id === id; })[0];
    if (!current) return;
    if (!current.docChecks) current.docChecks = {};
    if (!current.checks) current.checks = [];
    selectedDoc = docsFor(current)[0] && docsFor(current)[0].id;
    $('d-av').textContent = initials(current.nombre);
    $('d-name').textContent = current.nombre;
    $('d-sub').textContent = 'Solicitud ' + current.id + ' · recibida el ' + formatDate(current.fecha);
    $('d-tag').className = 'tag t-' + current.estado;
    $('d-tag').textContent = LABELS[current.estado];

    var phone = current.cel.replace(/\D/g, '');
    $('d-body').innerHTML = '<div class="kyc-layout">' +
      '<section class="kyc-column declared-column"><h4>Datos declarados</h4><h5>Datos personales</h5><dl class="dl">' +
      [['Nombre completo', current.nombre], ['DNI', current.dni], ['Celular', '+51 ' + current.cel], ['Correo electrónico', current.correo], ['Dirección', current.direccion], ['Distrito', current.distrito]].map(function (row) { return '<div><dt>' + row[0] + '</dt><dd>' + esc(row[1]) + '</dd></div>'; }).join('') +
      '</dl><h5>Datos profesionales</h5><dl class="dl">' +
      [['Oficio principal', current.oficio], ['Experiencia', current.exp + ' años'], ['Zonas de atención', current.zonas]].map(function (row) { return '<div><dt>' + row[0] + '</dt><dd>' + esc(row[1]) + '</dd></div>'; }).join('') +
      '</dl><p class="desc">' + esc(current.desc) + '</p><div class="contact-actions"><a class="btn btn-line" href="tel:+51' + esc(phone) + '">Llamar al postulante</a><a class="btn btn-line" target="_blank" rel="noopener noreferrer" href="https://wa.me/51' + esc(phone) + '">WhatsApp</a></div>' +
      '<aside class="reference-card"><h5>Referencia laboral</h5><strong>' + esc(current.refNombre) + '</strong>' + (current.refTel ? '<a href="tel:+51' + esc(current.refTel.replace(/\D/g, '')) + '">' + esc(current.refTel) + '</a>' : '<span>Sin teléfono disponible</span>') + '<span>Marca el cuarto punto después de llamar y validar su experiencia.</span></aside></section>' +
      '<section class="kyc-column documents-column"><h4>Visor de documentos</h4><div id="document-viewer" class="document-viewer"></div><div id="document-list" class="document-list"></div></section>' +
      '<section class="kyc-column resolution-column"><h4>Resolución del expediente</h4><div id="resolution-content">' + renderResolution(current) + '</div></section></div>';
    renderDocumentViewer();
    refreshApproval();
    if (dialog && !dialog.open) dialog.showModal();
  }

  function openWorker(id) {
    var worker = state.act.filter(function (item) { return item.id === id; })[0];
    if (!worker) return;
    var application = state.sol.filter(function (person) { return person.nombre === worker.nombre; })[0];
    var details = [
      ['Nombre completo', worker.nombre],
      ['Oficio principal', worker.oficio],
      ['Distrito', worker.distrito],
      ['Miembro desde', formatDate(worker.desde)],
      ['Estado de la cuenta', LABELS[worker.estado]],
      ['DNI', application ? application.dni : 'No registrado en estos datos de demostración'],
      ['Celular', application ? '+51 ' + application.cel : 'No registrado en estos datos de demostración'],
      ['Correo', application ? application.correo : 'No registrado en estos datos de demostración'],
      ['Dirección', application ? application.direccion : 'No registrado en estos datos de demostración'],
      ['Experiencia', application ? application.exp + ' años' : 'No registrada en estos datos de demostración']
    ];
    $('d-av').textContent = initials(worker.nombre);
    $('d-name').textContent = worker.nombre;
    $('d-sub').textContent = 'Perfil de trabajador · ' + worker.id;
    $('d-tag').className = 'tag t-' + worker.estado;
    $('d-tag').textContent = LABELS[worker.estado];
    $('d-body').innerHTML = '<section class="profile-view"><h4>Perfil del trabajador</h4><dl class="dl">' + details.map(function (row) {
      return '<div><dt>' + row[0] + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('') + '</dl>' + (application ? '<p class="desc">' + esc(application.desc) + '</p>' : '') + '</section>';
    if (!dialog.open) dialog.showModal();
  }

  function closeDialog() {
    if (!dialog) return;
    dialog.close();
    current = null;
  }

  function finish(message) {
    save();
    render();
    closeDialog();
    toast(message);
  }

  function setDecisionForm(id) {
    $('info-form').hidden = id !== 'info-form';
    $('reject-form').hidden = id !== 'reject-form';
    var target = $(id);
    if (!target.hidden) target.querySelector('textarea, select').focus();
  }

  function toggleWorker(id) {
    var worker = state.act.filter(function (item) { return item.id === id; })[0];
    if (!worker) return;
    worker.estado = worker.estado === 'activo' ? 'suspendido' : 'activo';
    save();
    render();
    toast(worker.nombre + (worker.estado === 'activo' ? ' fue reactivado.' : ' fue suspendido.'));
  }

  document.addEventListener('click', function (event) {
    var target = event.target.closest('button');
    if (!target) return;

    if (target.dataset.open) return openRequest(target.dataset.open);
    if (target.dataset.viewWorker) return openWorker(target.dataset.viewWorker);
    if (target.dataset.toggleWorker) return toggleWorker(target.dataset.toggleWorker);
    if (target.dataset.cat != null) {
      var category = state.cats[Number(target.dataset.cat)];
      category.on = !category.on;
      save();
      render();
      return toast('Categoría ' + category.n + (category.on ? ' activada.' : ' desactivada.'));
    }
    if (target.dataset.selectDoc) {
      selectedDoc = target.dataset.selectDoc;
      return renderDocumentViewer();
    }
    if (target.dataset.docReview) {
      current.docChecks[target.dataset.docReview] = target.dataset.review;
      save();
      renderDocumentViewer();
      refreshApproval();
      return;
    }
    if (target.id === 'show-info-form') return setDecisionForm('info-form');
    if (target.id === 'show-reject-form') return setDecisionForm('reject-form');
    if (target.id === 'approve-worker') {
      if (target.disabled) return;
      current.estado = 'aprobada';
      current.nota = '';
      if (!state.act.some(function (worker) { return worker.id === 'T-' + current.id.slice(2); })) {
        state.act.unshift({ id: 'T-' + current.id.slice(2), nombre: current.nombre, dni: current.dni, oficio: current.oficio, distrito: current.distrito, desde: new Date().toISOString().slice(0, 10), estado: 'activo' });
      }
      // Al aprobar, habilitar el mismo DNI y contraseña para el perfil trabajador.
      var customer = Auth.get('cliente').find(function (u) { return u.dni === current.dni; });
      if (customer) {
        var workers = Auth.get('trabajador');
        var existing = workers.find(function (u) { return u.dni === customer.dni; });
        var workerAccount = Object.assign({}, existing || {}, {id:'T-' + current.id.slice(2), nombre:customer.nombre, dni:customer.dni, cel:customer.cel, correo:customer.correo, oficio:current.oficio, pass:customer.pass});
        workers = workers.filter(function (u) { return u.dni !== customer.dni; });
        workers.unshift(workerAccount);
        Auth.set('trabajador', workers);
      }
      return finish('Expediente de ' + current.nombre + ' aprobado.');
    }
    if (target.id === 'reopen-request') {
      if (current.estado === 'aprobada') {
        state.act = state.act.filter(function (worker) { return worker.id !== 'T-' + current.id.slice(2); });
      }
      current.estado = 'pendiente';
      save();
      render();
      return openRequest(current.id);
    }
    if (target.id === 'd-x') return closeDialog();
    if (target.id === 'f-clear') {
      if ($('f-q')) $('f-q').value = '';
      if ($('f-of')) $('f-of').value = '';
      if ($('f-es')) $('f-es').value = 'abiertas';
      return render();
    }
  });

  document.addEventListener('change', function (event) {
    var target = event.target;
    if (target.matches('.verification-check')) {
      current.checks[Number(target.dataset.check)] = target.checked;
      save();
      refreshApproval();
    }
  });

  document.addEventListener('submit', function (event) {
    if (event.target.id === 'info-form') {
      event.preventDefault();
      var note = $('info-note').value.trim();
      if (!note) return $('info-note').focus();
      current.estado = 'info';
      current.nota = note;
      return finish('Se solicitó una subsanación a ' + current.nombre + '.');
    }
    if (event.target.id === 'reject-form') {
      event.preventDefault();
      var reason = $('reject-reason').value;
      var note = $('reject-note').value.trim();
      if (!reason) return $('reject-reason').focus();
      if (!note) return $('reject-note').focus();
      current.estado = 'rechazada';
      current.nota = reason + '. ' + note;
      return finish('Solicitud de ' + current.nombre + ' rechazada.');
    }
  });

  ['f-q', 'f-of', 'f-es'].forEach(function (id) {
    if ($(id)) $(id).addEventListener('input', render);
  });
  if ($('f-clear')) $('f-clear').addEventListener('click', function () {
    if ($('f-q')) $('f-q').value = '';
    if ($('f-of')) $('f-of').value = '';
    if ($('f-es')) $('f-es').value = 'abiertas';
    render();
  });
  if (dialog) {
    dialog.addEventListener('click', function (event) { if (event.target === dialog) closeDialog(); });
    dialog.addEventListener('close', function () { current = null; });
  }
  if ($('f-of')) state.cats.forEach(function (category) {
    var option = document.option ? null : document.createElement('option');
    if (option) {
      option.value = category.n;
      option.textContent = category.n;
      $('f-of').appendChild(option);
    }
  });

  render();
  toastStorageIssue();

  document.addEventListener("DOMContentLoaded", function () {
    var params = new URLSearchParams(window.location.search);
    var filtroOficio = params.get("oficio");

    if (filtroOficio && $('f-of')) {
      $('f-of').value = filtroOficio;
      $('f-of').dispatchEvent(new Event("change"));
      render();
    }
  });
})();