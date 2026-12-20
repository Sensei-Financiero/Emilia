// PUENTE hacia el entorno común. Las pruebas congeladas de la V10.5 se escribieron pidiendo "./entorno.js";
// así quedan EXACTAMENTE como estaban (ni una letra cambiada) y este archivo las redirige a pruebas/entorno.js.
// Además vigila que no se lancen contra otra versión: una prueba de la V10.5 solo vale para la V10.5.
const E = require('../../entorno.js');
if (E.ACTIVA !== 'V10.5' && !process.env.EMILIA_DIR) {
  throw new Error('Esta prueba es de la V10.5 (congelada), pero VERSION_ACTIVA dice ' + E.ACTIVA + '. Lánzalas con: node pruebas/ejecutar.js');
}
module.exports = E;
