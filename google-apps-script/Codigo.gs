/**
 * Base de datos de camioneros sobre una Hoja de Google.
 * Se pega en la hoja: Extensiones > Apps Script. Luego ejecutar `configurar` una vez.
 * La clave vive en las propiedades del proyecto, NUNCA en este código ni en GitHub.
 */
const HOJA = 'Camioneros';
const CAMPOS = ['fecha', 'nombre', 'rut', 'telefono', 'patenteCamion', 'patenteChasis',
  'sello', 'contenedor', 'empresa'];
const TITULOS = ['Fecha', 'Nombre y Apellido', 'RUT', 'Número de Teléfono', 'Patente Camión',
  'Patente Chasis', 'N° Sello', 'N° Contenedor', 'Empresa Transporte'];
const MAXIMO_LISTA = 200;

function configurar() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const hoja = libro.getSheetByName(HOJA) || libro.insertSheet(HOJA);
  hoja.getRange(1, 1, hoja.getMaxRows(), CAMPOS.length).setNumberFormat('@'); // todo como texto
  hoja.getRange(1, 1, 1, TITULOS.length).setValues([TITULOS])
    .setFontWeight('bold').setBackground('#1f4e79').setFontColor('#ffffff');
  hoja.setFrozenRows(1);
  const propiedades = PropertiesService.getScriptProperties();
  if (!propiedades.getProperty('CLAVE')) nuevaClave();
  else Logger.log('Tu clave: ' + propiedades.getProperty('CLAVE'));
}

/** Ejecutar si la clave se filtró: la anterior deja de funcionar. */
function nuevaClave() {
  const clave = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 32);
  PropertiesService.getScriptProperties().setProperty('CLAVE', clave);
  Logger.log('Tu clave: ' + clave);
}

function doPost(evento) {
  try {
    const pedido = JSON.parse(evento.postData.contents);
    const clave = PropertiesService.getScriptProperties().getProperty('CLAVE');
    if (!clave || pedido.clave !== clave) return responder({ ok: false, error: 'Clave incorrecta.' });

    if (pedido.accion === 'guardar') return responder({ ok: true, registro: guardar(pedido.datos) });
    if (pedido.accion === 'buscar') {
      const contenedor = normalizar(pedido.contenedor);
      const registro = leer().reverse().filter((r) => normalizar(r.contenedor) === contenedor)[0] || null;
      return responder({ ok: true, registro });
    }
    if (pedido.accion === 'listar') return responder({ ok: true, registros: leer().slice(-MAXIMO_LISTA) });
    return responder({ ok: false, error: 'Acción desconocida.' });
  } catch (error) {
    return responder({ ok: false, error: 'No se pudo procesar el pedido.' });
  }
}

const normalizar = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function leer() {
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA);
  return hoja.getDataRange().getDisplayValues().slice(1).map((fila) =>
    CAMPOS.reduce((r, campo, i) => { r[campo] = fila[i]; return r; }, {}));
}

function guardar(datos) {
  const registro = CAMPOS.reduce((r, campo) => {
    r[campo] = String((datos && datos[campo]) || '').trim().slice(0, 60);
    return r;
  }, {});
  registro.contenedor = normalizar(registro.contenedor);
  if (!registro.contenedor || !registro.nombre) throw new Error('Faltan datos');
  registro.fecha = Utilities.formatDate(new Date(), 'America/Santiago', 'dd-MM-yyyy');
  // Un texto que empieza con = + - @ se guardaría como fórmula: el apóstrofo lo evita.
  const fila = CAMPOS.map((c) => (/^[=+\-@]/.test(registro[c]) ? "'" + registro[c] : registro[c]));

  const candado = LockService.getScriptLock();
  candado.waitLock(10000);
  try {
    const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA);
    hoja.getRange(hoja.getLastRow() + 1, 1, 1, fila.length).setNumberFormat('@').setValues([fila]);
  } finally {
    candado.releaseLock();
  }
  return registro;
}

const responder = (objeto) => ContentService.createTextOutput(JSON.stringify(objeto))
  .setMimeType(ContentService.MimeType.JSON);
