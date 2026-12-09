const { spawn } = require('node:child_process');
const { copyFileSync, linkSync, mkdtempSync, rmdirSync, statSync, unlinkSync } = require('node:fs');
const { createRequire } = require('node:module');
const { networkInterfaces, tmpdir } = require('node:os');
const { dirname, resolve } = require('node:path');

const port = 8765;
const apkName = 'app-debug.apk';

function localAddress() {
  const interfaces = Object.entries(networkInterfaces())
    .filter(([name]) => !/loopback|vethernet|virtualbox|vmware|docker|wsl/i.test(name));
  const wifi = interfaces.filter(([name]) => /wi-?fi|wlan|wireless/i.test(name));
  return [...wifi, ...interfaces].flatMap(([, addresses]) => addresses)
    .find(({ family, internal, address }) => family === 'IPv4' && !internal && !address.startsWith('169.254.'))?.address;
}

function qrCode(url) {
  // Use the QR encoder already bundled with the installed Expo CLI.
  const fromExpo = createRequire(require.resolve('expo/package.json'));
  const fromCli = createRequire(fromExpo.resolve('@expo/cli/package.json'));
  const { toQR } = fromCli('toqr');
  const pixels = toQR(url);
  const size = Math.sqrt(pixels.length);
  const margin = 4;
  const lines = [];
  for (let y = -margin; y < size + margin; y++) {
    let line = '';
    for (let x = -margin; x < size + margin; x++) {
      const dark = x >= 0 && x < size && y >= 0 && y < size && pixels[y * size + x];
      line += dark ? '\x1b[40m  ' : '\x1b[107m  ';
    }
    lines.push(`${line}\x1b[0m`);
  }
  return lines.join('\n');
}

const apk = ['b', 'build']
  .map(folder => resolve('android/app', folder, 'outputs/apk/debug', apkName))
  .map(path => ({ path, stat: statSync(path, { throwIfNoEntry: false }) }))
  .filter(({ stat }) => stat?.isFile())
  .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs)[0];
const publicLink = process.argv.includes('--public');
const host = publicLink ? '127.0.0.1' : process.env.APK_HOST || localAddress();

function showLink(url) {
  console.log(`\nScannez ce QR code pour télécharger l’APK.\n\n${qrCode(url)}\n\n${url}\n\nCtrl+C pour arrêter le serveur.\n`);
}

function publicDirectory(apkPath) {
  const folder = mkdtempSync(resolve(tmpdir(), 'goododo-apk-'));
  const target = resolve(folder, apkName);
  process.once('exit', () => {
    if (statSync(target, { throwIfNoEntry: false })) unlinkSync(target);
    rmdirSync(folder);
  });
  try {
    linkSync(apkPath, target);
  } catch {
    copyFileSync(apkPath, target);
  }
  return folder;
}

function openTunnel(origin, server) {
  const tunnel = spawn('cloudflared', ['tunnel', '--url', origin], { stdio: ['ignore', 'ignore', 'pipe'] });
  let pending = '';
  function readUrl(chunk) {
    pending = `${pending}${chunk}`.slice(-8192);
    const url = pending.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
    if (url) {
      tunnel.stderr.off('data', readUrl);
      showLink(`${url}/${apkName}`);
    }
  }
  tunnel.stderr.on('data', readUrl);
  tunnel.stderr.pipe(process.stderr);
  tunnel.on('error', error => {
    console.error(error.code === 'ENOENT'
      ? 'Installez cloudflared et vérifiez qu’il est disponible dans le terminal.'
      : `Impossible de démarrer cloudflared. ${error.message}`);
    process.exitCode = 1;
    server.kill();
  });
  tunnel.on('exit', code => {
    if (code) process.exitCode = code;
    if (server.exitCode === null) server.kill();
  });
  server.once('exit', () => tunnel.kill());
  process.once('SIGINT', () => tunnel.kill());
}

if (!apk || !host) {
  console.error(!apk ? 'APK introuvable. Lancez npm run build:dev.' : 'Adresse IPv4 locale introuvable. Définissez APK_HOST.');
  process.exitCode = 1;
} else {
  const origin = `http://${host}:${port}`;
  const directory = publicLink ? publicDirectory(apk.path) : dirname(apk.path);
  const server = spawn('python', ['-u', '-m', 'http.server', String(port), '--bind', host, '--directory', directory],
    { stdio: ['inherit', 'pipe', 'inherit'] });
  server.stdout.once('data', () => {
    if (publicLink) openTunnel(origin, server);
    else showLink(`${origin}/${apkName}`);
  });
  server.stdout.resume();
  server.on('error', error => {
    console.error(`Impossible de démarrer Python. ${error.message}`);
    process.exitCode = 1;
  });
  process.once('SIGINT', () => server.kill());
  server.on('exit', code => { if (code) process.exitCode = code; });
}
