// Copia el motor y los héroes del juego a la función del servidor, envueltos como módulos ES (Deno).
// Ejecutar antes de desplegar:  node herramientas/preparar-servidor.js
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const destino = path.join(raiz, 'supabase', 'functions', 'juego');
const archivos = [['mazmorra-motor.js', 'motor.mjs'], ['heroes.js', 'heroes.mjs'], ['duelo-motor.js', 'duelo-motor.mjs'], ['coleccion-datos.js', 'coleccion-datos.mjs']];

for (const [origen, nombre] of archivos) {
  const codigo = fs.readFileSync(path.join(raiz, 'juego', origen), 'utf8');
  const envuelto = `// GENERADO por herramientas/preparar-servidor.js a partir de juego/${origen}. No editar a mano.\n`
    + `const module = { exports: {} };\n${codigo}\nexport default module.exports;\n`;
  fs.writeFileSync(path.join(destino, nombre), envuelto);
  console.log(`${origen} -> supabase/functions/juego/${nombre}`);
}
