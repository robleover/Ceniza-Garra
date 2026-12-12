// Cada script del cliente debe compilar: un error de sintaxis (por ejemplo, declarar dos veces la misma constante)
// deja muerta toda esa pantalla sin que ninguna otra prueba lo note.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const carpeta = path.join(__dirname, '..', 'juego');
for (const archivo of fs.readdirSync(carpeta).filter((f) => f.endsWith('.js'))) {
  test(`${archivo} compila`, () => {
    assert.doesNotThrow(() => new Function(fs.readFileSync(path.join(carpeta, archivo), 'utf8')), `${archivo} tiene un error de sintaxis`);
  });
}
