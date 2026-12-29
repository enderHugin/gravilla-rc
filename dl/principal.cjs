// principal.cjs
// Gravilla RC para Windows: ventana propia, gráfica potente y todos los archivos incluidos, sin conexión obligatoria.
const { app, BrowserWindow, protocol, net, session, shell, Menu } = require('electron');
const fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const SITIO = 'appassets.androidplatform.net', INICIO = `https://${SITIO}/index.html`, { BASE, busca, version, act, buena } = global.GRAVILLA;
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg', woff2: 'font/woff2', png: 'image/png', jpg: 'image/jpeg', txt: 'text/plain; charset=utf-8' };
const LOCAL = /^(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}$/;
const nuestra = u => { try { const x = new URL(u); return x.protocol === 'https:' && x.host === SITIO || x.protocol === 'http:' && LOCAL.test(x.hostname); } catch { return false; } };

app.setAppUserModelId('com.gravillarc.pc');
let v = null;
app.on('second-instance', () => { if (v) { if (v.isMinimized()) v.restore(); v.focus(); } });

// Gráficas del ordenador, y anotar en Windows que este programa quiere la potente (Configuración > Pantalla > Gráficos). Solo si se pulsa el botón
const pide = (x, a) => new Promise(f => execFile(x, a, { windowsHide: true, timeout: 8000 }, (e, o) => f(e ? '' : String(o))));
async function grafica(q) {
  if (q.headers.get('x-gravilla') !== '1') return new Response('No', { status: 403 });
  if (q.method === 'POST') { if (process.platform === 'win32') await pide('reg.exe', ['add', 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences', '/v', process.execPath, '/t', 'REG_SZ', '/d', 'GpuPreference=2;', '/f']); setTimeout(() => { app.relaunch(); app.exit(0); }, 200); return new Response('{}'); }
  const o = process.platform === 'win32' ? await pide('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '(Get-CimInstance Win32_VideoController).Name']) : '';
  return new Response(JSON.stringify({ todas: o.split(/\r?\n/).map(x => x.replace(/\((R|TM)\)/g, '').trim()).filter(Boolean) }), { headers: { 'content-type': 'application/json' } });
}

// Los archivos del juego salen del propio programa; lo demás va a internet
function sirve(q) {
  const u = new URL(q.url); if (u.host !== SITIO) return net.fetch(q, { bypassCustomProtocolHandlers: true });
  if (u.pathname === '/_grafica') return grafica(q);
  if (u.pathname === '/_act') return q.method === 'POST' && q.headers.get('x-gravilla') === '1' ? q.json().then(d => act(String(d.op), d)).then(x => { if (!x.ok) anota('actualizar: ' + x.error); return new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } }); }) : new Response('No', { status: 403 });
  const f = /principal|update\.json/.test(u.pathname) ? null : busca(decodeURIComponent(u.pathname).replace(/^\/+/, '')); if (!f) return new Response('No existe', { status: 404 });
  const b = fs.readFileSync(f), h = { 'content-type': TIPOS[path.extname(f).slice(1)] || 'application/octet-stream', 'accept-ranges': 'bytes' }, r = /^bytes=(\d+)-(\d*)$/.exec(q.headers.get('range') || '');
  if (!r) return new Response(b, { headers: { ...h, 'content-length': String(b.length) } });
  const a = +r[1], z = Math.min(r[2] ? +r[2] : b.length - 1, b.length - 1); if (a > z) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${b.length}` } });
  return new Response(b.subarray(a, z + 1), { status: 206, headers: { ...h, 'content-length': String(z - a + 1), 'content-range': `bytes ${a}-${z}/${b.length}` } });
}

// Registro para encontrar fallos: registro.txt, junto al programa. Se empieza de nuevo en cada arranque y se guarda el anterior
const REG = path.join(app.isPackaged ? path.dirname(process.execPath) : app.getPath('temp'), 'registro.txt'); let largo = 0;
const anota = t => { if (largo > 2e6) return; const l = `${new Date().toISOString()} ${t}\r\n`; largo += l.length; fs.appendFile(REG, l, () => { }); };
try { if (fs.existsSync(REG)) fs.renameSync(REG, REG.replace('.txt', '-anterior.txt')); fs.writeFileSync(REG, '# registro.txt\r\n'); } catch { }
process.on('uncaughtException', e => anota('FALLO ' + (e.stack || e)));

function abre() {
  v = new BrowserWindow({ width: 1280, height: 760, minWidth: 640, minHeight: 400, show: false, backgroundColor: '#000000', title: 'Gravilla RC', icon: path.join(BASE, 'icono.png'), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: true } });
  const w = v.webContents; w.setUserAgent(w.getUserAgent().replace(/ (Electron|gravilla-rc|Gravilla RC)\/\S+/g, '') + ' GravillaApp/1 GravillaPC/1');
  global.GRAVILLA.abierto = true; global.GRAVILLA.cierraLetrero?.(); v.maximize(); // antes de cargar: si la ventana cambia de tamaño mientras se prepara la pista, el rótulo queda descolocado
  w.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.on('will-navigate', e => { if (!nuestra(e.url)) { e.preventDefault(); if (/^https:/.test(e.url)) shell.openExternal(e.url); } });
  w.on('did-fail-load', (e, cod, txt, url, principal) => { if (principal && cod !== -3 && !url.startsWith(INICIO)) v.loadURL(INICIO + '?sinred=1'); });
  w.on('render-process-gone', (e, d) => { anota('página caída ' + JSON.stringify(d)); if (d.reason !== 'clean-exit') v.loadURL(INICIO); });
  w.on('before-input-event', (e, t) => { if (t.type === 'keyDown' && t.key === 'F11') { e.preventDefault(); if (!t.isAutoRepeat) w.executeJavaScript("document.getElementById('bpc')?.click()", true).catch(() => {}); } });
  w.on('console-message', e => { if (e.level === 'warning' || e.level === 'error') anota(`${e.level}: ${e.message.slice(0, 600)}`); });
  w.on('did-finish-load', () => { anota(`Gravilla RC versión ${version()} (programa ${app.getVersion()})${global.GRAVILLA.error ? ' · actualización: ' + global.GRAVILLA.error : ''} · ${process.platform} ${require('os').release()} · ${require('os').cpus()[0]?.model}`); app.getGPUInfo('complete').then(g => anota('gráficas ' + JSON.stringify(g.gpuDevice) + ' ' + JSON.stringify(g.auxAttributes?.glRenderer || ''))).catch(() => { }); anota('aceleración ' + JSON.stringify(app.getGPUFeatureStatus())); });
  // Arrancó bien: esta versión se queda
  const listo = setInterval(() => w.executeJavaScript('!!(window.__g&&__g.P&&document.getElementById("carga").hidden)').then(x => { if (x) { clearInterval(listo); buena(); } }).catch(() => { }), 1500);
  v.on('closed', () => clearInterval(listo));
  const MIRA = `(()=>{const g=window.__g;if(!g||!g.P)return'';const d=g.r.domElement,o=g.op,G=g.G;const n=performance.now(),i=(window.__ff||(window.__ff=1,(function c(){window.__ff++;requestAnimationFrame(c)})()),window.__ff),a=window.__mi||[n,i];window.__mi=[n,i];return JSON.stringify({estado:g.estado,imagenes_s:+((i-a[1])/(n-a[0])*1000).toFixed(1),lienzo:d.width+'x'+d.height,ahorro:g.apuro,escala:g.escala,circuito:o.circuito,hora:o.hora,clima:o.clima,vr:g.vrAct,G:Object.values(G).join()})})()`;
  const reloj = setInterval(() => { if (v && !v.isMinimized()) w.executeJavaScript(MIRA).then(t => t && anota(t)).catch(() => { }); }, 5000);
  app.on('child-process-gone', (e, d) => anota('proceso caído ' + JSON.stringify(d)));
  v.on('closed', () => clearInterval(reloj)); v.on('closed', () => { v = null; });
  v.loadURL(INICIO);
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null); const s = session.defaultSession;
  protocol.handle('https', sirve);
  const vale = p => ['fullscreen', 'clipboard-sanitized-write', 'keyboardLock', 'pointerLock'].includes(p);
  s.setPermissionRequestHandler((w, p, f) => f(vale(p))); s.setPermissionCheckHandler((w, p) => vale(p));
  // Las partidas guardadas van a Descargas, sin pisar otras
  s.on('will-download', (e, d) => { const n = d.getFilename().replace(/[^\w.() -]/g, '_'), x = path.extname(n), b = path.basename(n, x), c = app.getPath('downloads'); let f = path.join(c, n); for (let i = 2; fs.existsSync(f); i++) f = path.join(c, `${b} (${i})${x}`); d.setSavePath(f); });
  abre();
});
