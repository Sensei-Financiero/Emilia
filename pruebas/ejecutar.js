// Lanza las pruebas de la VERSIÓN ACTIVA (la que dice el archivo VERSION_ACTIVA), una detrás de otra, y dice si alguna falló.
//   node pruebas/ejecutar.js              -> todas
//   node pruebas/ejecutar.js --solo=node  -> solo las de lógica (rápidas, sin navegador)
//   node pruebas/ejecutar.js --solo=navegador
// Sale con código 1 si algo falla, y eso es lo que pone el ❌ en GitHub.
//
// CADA VERSIÓN TIENE SUS PRUEBAS (así se puede volver atrás cambiando solo VERSION_ACTIVA):
//   · La versión en la que se está trabajando usa las pruebas "vivas": los archivos sueltos de esta carpeta.
//   · Las versiones selladas usan una copia CONGELADA de las pruebas tal como estaban al sellarlas (carpeta congeladas/Vn),
//     porque las vivas se van editando para la versión nueva y ya no valen para las viejas.
// Al abrir una versión nueva hay que congelar las vivas: pasos en pruebas/LEEME.md.
const { spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ENT = require('./entorno.js');

// Pruebas que no dependen de la versión de la app (prueban la web de la guía, carpeta web/): se lanzan siempre, desde la carpeta viva.
const COMUNES = ['web-guia.js'];
// Archivos de cada carpeta que NO son pruebas: ayudas y herramientas (no se lanzan solos).
const AYUDAS = ['ejecutar.js', 'entorno.js', 'h8.js', 'gen8.js', 'webkit-humo.js'];

const NODE_V8 = ['unit.js', 'unit6.js', 'unit7.js', 'unit8.js', 'unit8b.js', 'unit8c.js', 'unit8d.js', 'testpdf.js', 'testinforme.js'];
const NAVEGADOR_V8 = ['browser7v8.js', 'browser8a.js', 'browser8b.js', 'browser8c.js', 'browser8d.js', 'browser8e.js', 'browser8f.js'];
const NODE_V9 = [...NODE_V8, 'unit9b.js', 'unit9c.js'];
const NAVEGADOR_V9 = [...NAVEGADOR_V8, 'browser9a.js', 'browser9b.js', 'browser9c.js'];
const NODE_V10 = [...NODE_V9, 'unit10a.js', 'unit10b.js', 'unit10c.js'];
const NAVEGADOR_V10 = [...NAVEGADOR_V9, 'browser10a.js', 'browser10b.js'];
const NODE_V105 = [...NODE_V10, 'unit105a.js', 'unit105b.js'];
const NAVEGADOR_V105 = [...NAVEGADOR_V10, 'browser105a.js', 'browser105b.js'];

// El catálogo: para cada versión, en qué carpeta están sus pruebas y cuáles son.
// V10.8 es la versión en construcción: usa las pruebas VIVAS (archivos sueltos de pruebas/). La V10 y la V10.5 quedaron congeladas
// (pruebas/congeladas/V10 y V10.5).
const SUITES = {
  V8: { carpeta: 'congeladas/V8', node: NODE_V8, navegador: NAVEGADOR_V8 },
  V9: { carpeta: 'congeladas/V9', node: NODE_V9, navegador: NAVEGADOR_V9 },
  V10: { carpeta: 'congeladas/V10', node: NODE_V10, navegador: NAVEGADOR_V10 },
  'V10.5': { carpeta: 'congeladas/V10.5', node: NODE_V105, navegador: NAVEGADOR_V105 },
  'V10.8': { carpeta: '.', viva: true, node: [...NODE_V105, 'unit108a.js'], navegador: [...NAVEGADOR_V105, 'browser108a.js', 'browser108b.js'] },
};

// ───────── Elegir las pruebas que tocan y comprobar que el catálogo está en orden ─────────
const suite = SUITES[ENT.ACTIVA];
if (!suite) {
  console.log(`❌ VERSION_ACTIVA dice ${ENT.ACTIVA} y no hay pruebas registradas para esa versión.`);
  console.log(`   Versiones con pruebas: ${Object.keys(SUITES).join(', ')}. Para una versión nueva, añade su línea en SUITES (ver pruebas/LEEME.md).`);
  process.exit(1);
}
const dirSuite = path.join(__dirname, suite.carpeta);
const nombreCarpeta = suite.viva ? 'pruebas/' : 'pruebas/' + suite.carpeta + '/';   // para los mensajes
{
  const problemas = [];
  const nombres = [...suite.node, ...suite.navegador];
  for (const f of nombres) if (!fs.existsSync(path.join(dirSuite, f))) problemas.push(`la lista de la ${ENT.ACTIVA} nombra ${f} y no existe en ${nombreCarpeta}`);
  for (const f of COMUNES) if (!fs.existsSync(path.join(__dirname, f))) problemas.push(`falta la prueba común ${f}`);
  // Una prueba que no esté en la lista NUNCA se ejecutaría y nadie se enteraría: se avisa en rojo.
  const conocidos = new Set([...nombres, ...AYUDAS, ...(suite.viva ? COMUNES : [])]);
  for (const f of fs.readdirSync(dirSuite)) if (f.endsWith('.js') && !conocidos.has(f)) problemas.push(`${nombreCarpeta}${f} no está en la lista de pruebas de la ${ENT.ACTIVA} (sin registrar nunca se ejecutaría)`);
  if (problemas.length) { console.log('❌ El catálogo de pruebas (SUITES en pruebas/ejecutar.js) no está en orden:\n   ' + problemas.join('\n   ')); process.exit(1); }
}
const solo = (process.argv.find(a => a.startsWith('--solo=')) || '').slice(7);
// Cada elemento: ruta completa de la prueba + el nombre con que se muestra
const de = nombres => nombres.map(f => ({ f, ruta: path.join(dirSuite, f) }));
const comunes = COMUNES.map(f => ({ f, ruta: path.join(__dirname, f) }));
const NODE = de(suite.node), NAVEGADOR = [...de(suite.navegador), ...comunes];
const lista = solo === 'node' ? NODE : solo === 'navegador' ? NAVEGADOR : [...NODE, ...NAVEGADOR];
console.log(`Versión activa: ${ENT.ACTIVA} → pruebas ${suite.viva ? 'vivas (carpeta pruebas/)' : 'congeladas (' + nombreCarpeta + ')'}: ${NODE.length} de lógica + ${NAVEGADOR.length} de navegador${solo ? ' (se lanzan solo las de ' + solo + ')' : ''}\n`);

// Las pruebas escriben PDFs de ejemplo en "pdf8/" (ruta relativa): se ejecutan en una carpeta temporal.
const trabajo = fs.mkdtempSync(path.join(os.tmpdir(), 'emilia-pruebas-'));
fs.mkdirSync(path.join(trabajo, 'pdf8'));

// Cada prueba cuenta sus fallos a su manera; aquí se reconocen todas las formas.
function veredicto(salida, codigo) {
  const motivos = [];
  if (codigo !== 0) motivos.push('código de salida ' + codigo);
  if (/^FALLO\b/m.test(salida)) motivos.push('línea FALLO');
  if (/^HAY FALLOS/m.test(salida)) motivos.push('HAY FALLOS');
  if (/EXCEPCI[OÓ]N/.test(salida)) motivos.push('excepción');
  for (const m of salida.matchAll(/(\d+) FALLOS/g)) if (+m[1] > 0) motivos.push(m[0]);
  for (const m of salida.matchAll(/(\d+) fallos/gi)) if (+m[1] > 0) motivos.push(m[0]);
  for (const m of salida.matchAll(/"fallos":(\d+)/g)) if (+m[1] > 0) motivos.push(m[0]);
  if (!salida.trim()) motivos.push('no imprimió nada');
  return motivos;
}

let rojas = 0;
const resumen = [];
for (const { f, ruta } of lista) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [ruta], { cwd: trabajo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 10 * 60 * 1000 });
  const salida = (r.stdout || '') + (r.stderr || '');
  const motivos = veredicto(salida, r.status === null ? -1 : r.status);
  const lineas = salida.trim().split('\n').filter(Boolean);
  const ultima = lineas[lineas.length - 1] || '';
  const pasan = (salida.match(/^OK\b/gm) || []).length;
  const seg = ((Date.now() - t0) / 1000).toFixed(1);
  if (motivos.length) {
    rojas++;
    console.log(`❌ ${f} (${seg}s): ${motivos.join('; ')}`);
    console.log(lineas.filter(l => /FALLO|EXCEPCI|Error|->/.test(l)).slice(0, 25).map(l => '     ' + l).join('\n'));
  } else console.log(`✅ ${f} (${seg}s): ${pasan ? pasan + ' líneas OK; ' : ''}${ultima.slice(0, 110)}`);
  resumen.push({ prueba: f, ok: !motivos.length });
}
console.log(`\n${rojas ? '❌ ' + rojas + ' de ' + lista.length + ' pruebas con fallos' : '✅ Las ' + lista.length + ' pruebas pasan'} (versión ${ENT.ACTIVA})`);
fs.rmSync(trabajo, { recursive: true, force: true });
process.exit(rojas ? 1 : 0);
