// PUENTE hacia el entorno común. Las pruebas congeladas de la V8 se escribieron pidiendo "./entorno.js";
// así quedan EXACTAMENTE como estaban (ni una letra cambiada) y este archivo las redirige a pruebas/entorno.js.
// Además vigila que no se lancen contra otra versión: una prueba de la V8 solo vale para la V8.
const E = require('../../entorno.js');
if (E.ACTIVA !== 'V8' && !process.env.EMILIA_DIR) {
  throw new Error('Esta prueba es de la V8 (congelada), pero VERSION_ACTIVA dice ' + E.ACTIVA + '. Lánzalas con: node pruebas/ejecutar.js');
}
module.exports = E;
