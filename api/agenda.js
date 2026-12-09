// Función de servidor (Vercel): lee los calendarios de Google por su dirección
// secreta iCal y devuelve los eventos ya normalizados, con las recurrencias
// expandidas (las juntas semanales, quincenales y mensuales).
//
// Las direcciones secretas NO van en el código (el repositorio es público).
// Se guardan en la variable de entorno GCAL_FUENTES de Vercel, como JSON:
//   [{"nombre":"Operaciones","color":"#0066cc","url":"https://calendar.google.com/.../basic.ics"},
//    {"nombre":"Paco","color":"#1d6f42","url":"..."}]

const ical = require('node-ical');

const TIPOS = [
  { tipo: 'visita',        emoji: '🔍', re: /visita|levantamiento|prospecto/i },
  { tipo: 'instalacion',   emoji: '🔧', re: /instalaci[oó]n/i },
  { tipo: 'mantenimiento', emoji: '🔬', re: /mantenimiento/i },
  { tipo: 'garantia',      emoji: '⚡', re: /garant[ií]a|falla|correcci[oó]n/i },
  { tipo: 'junta',         emoji: '🗓', re: /junta|reuni[oó]n/i },
  { tipo: 'bloqueo',       emoji: '⛔', re: /bloqueo|no disponible/i },
];

function tipoDeEvento(titulo) {
  const t = titulo || '';
  for (const x of TIPOS) if (t.includes(x.emoji)) return x.tipo;
  for (const x of TIPOS) if (x.re.test(t)) return x.tipo;
  return 'otro';
}

function texto(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'object' && 'val' in v) return String(v.val || '');
  return String(v);
}

function soloFecha(d) {
  const f = new Date(d);
  const dos = (n) => String(n).padStart(2, '0');
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
}

// Convierte el texto iCal de un calendario en eventos dentro de [desde, hasta]
async function eventosDeIcs(contenido, fuente, desde, hasta) {
  const datos = await ical.async.parseICS(contenido);
  const salida = [];
  for (const clave of Object.keys(datos)) {
    const ev = datos[clave];
    if (!ev || ev.type !== 'VEVENT') continue;
    const instancias = ical.expandRecurringEvent(ev, {
      from: desde,
      to: hasta,
      includeOverrides: true,
      excludeExdates: true,
      expandOngoing: true,
    });
    for (const inst of instancias) {
      const e = inst.event || ev;
      const titulo = texto(inst.summary || e.summary) || '(sin título)';
      // Eventos de todo el día: se guardan como fecha pura (YYYY-MM-DD) para que
      // no cambien de día según la zona horaria del servidor o del navegador.
      // El fin de Google es exclusivo (día siguiente al último día del evento).
      const todoDia = !!inst.isFullDay;
      salida.push({
        id: `${fuente.nombre}:${e.uid || clave}:${new Date(inst.start).toISOString()}`,
        titulo,
        inicio: todoDia ? soloFecha(inst.start) : new Date(inst.start).toISOString(),
        fin: inst.end ? (todoDia ? soloFecha(inst.end) : new Date(inst.end).toISOString()) : null,
        todoDia,
        lugar: texto(e.location),
        descripcion: texto(e.description),
        calendario: fuente.nombre,
        color: fuente.color || '#555555',
        tipo: tipoDeEvento(titulo),
      });
    }
  }
  return salida;
}

async function descargar(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const t = await r.text();
    if (!t.includes('BEGIN:VCALENDAR')) throw new Error('La respuesta no es un calendario iCal');
    return t;
  } finally {
    clearTimeout(timer);
  }
}

function leerFuentes() {
  try {
    const f = JSON.parse(process.env.GCAL_FUENTES || '[]');
    return Array.isArray(f) ? f.filter(x => x && x.nombre && x.url) : [];
  } catch (e) {
    return [];
  }
}

module.exports = async function handler(req, res) {
  const ahora = new Date();
  const desde = new Date(req.query && req.query.from ? req.query.from : ahora.getTime() - 14 * 864e5);
  const hasta = new Date(req.query && req.query.to ? req.query.to : ahora.getTime() + 120 * 864e5);
  if (isNaN(desde) || isNaN(hasta)) {
    return res.status(400).json({ error: 'Parámetros from/to inválidos' });
  }

  const fuentes = leerFuentes();
  if (!fuentes.length) {
    return res.status(200).json({ eventos: [], errores: [{ calendario: '(config)', error: 'Falta la variable GCAL_FUENTES en Vercel' }] });
  }

  const eventos = [];
  const errores = [];
  await Promise.all(fuentes.map(async (f) => {
    try {
      const contenido = await descargar(f.url);
      eventos.push(...(await eventosDeIcs(contenido, f, desde, hasta)));
    } catch (e) {
      // No se devuelve la URL (es secreta), solo el nombre del calendario
      errores.push({ calendario: f.nombre, error: e.message });
    }
  }));

  eventos.sort((a, b) => a.inicio.localeCompare(b.inicio));
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
  res.status(200).json({ eventos, errores });
};

module.exports.eventosDeIcs = eventosDeIcs;
module.exports.tipoDeEvento = tipoDeEvento;
