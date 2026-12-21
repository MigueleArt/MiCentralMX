import { spawn } from 'node:child_process';

const esWindows = process.platform === 'win32';
const npmCmd = esWindows ? 'npm.cmd' : 'npm';

const servicios = [
  { nombre: 'backend', color: '\x1b[36m', args: ['run', 'dev', '--workspace', 'backend'] },
  { nombre: 'frontend', color: '\x1b[32m', args: ['run', 'dev', '--workspace', 'frontend'] },
];

const reset = '\x1b[0m';
const hijos = [];
let cerrando = false;

function escribirConPrefijo(prefijo, destino, datos) {
  const lineas = datos.toString().split(/\r?\n/);
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    if (i === lineas.length - 1 && linea === '') continue;
    destino.write(`${prefijo} ${linea}\n`);
  }
}

function detenerTodo(codigoSalida = 0) {
  if (cerrando) return;
  cerrando = true;
  for (const hijo of hijos) {
    if (!hijo.pid || hijo.killed) continue;
    if (esWindows) {
      spawn('taskkill', ['/pid', String(hijo.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      hijo.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(codigoSalida), 250);
}

console.log('Iniciando MiCentralMX (backend + frontend)... Presiona Ctrl+C para detener ambos.\n');

for (const svc of servicios) {
  const prefijo = `${svc.color}[${svc.nombre}]${reset}`;
  const hijo = esWindows
    ? spawn('cmd.exe', ['/d', '/s', '/c', 'npm', ...svc.args], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, FORCE_COLOR: '1' },
      })
    : spawn(npmCmd, svc.args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, FORCE_COLOR: '1' },
      });

  hijos.push(hijo);
  hijo.stdout.on('data', (d) => escribirConPrefijo(prefijo, process.stdout, d));
  hijo.stderr.on('data', (d) => escribirConPrefijo(prefijo, process.stderr, d));
  hijo.on('exit', (code) => {
    if (!cerrando) {
      console.error(`${prefijo} terminó inesperadamente (código ${code ?? 0}). Deteniendo el resto...`);
      detenerTodo(code ?? 1);
    }
  });
}

process.on('SIGINT', () => detenerTodo(0));
process.on('SIGTERM', () => detenerTodo(0));
