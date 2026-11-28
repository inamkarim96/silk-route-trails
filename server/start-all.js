require('dotenv').config();
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');

const API_PORT = parseInt(process.env.PORT || '5000', 10);
const CLIENT_PORT = 3000;
const URL = `http://localhost:${CLIENT_PORT}`;
const API_URL = `http://localhost:${API_PORT}`;

function openBrowser(targetUrl) {
  const platform = process.platform;
  if (platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', targetUrl], { detached: true, stdio: 'ignore' }).unref();
  } else if (platform === 'darwin') {
    spawn('open', [targetUrl], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('xdg-open', [targetUrl], { detached: true, stdio: 'ignore' }).unref();
  }
}

console.log('🏔️ Starting Silk Route Trails Pakistan (Full-Stack Next.js + Express + MongoDB)...');

// 1. Spawn backend server
const rootDir = path.join(__dirname, '..');
const serverProc = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
  cwd: rootDir,
  stdio: 'inherit',
  env: process.env,
});

// 2. Spawn Next.js client
const isWin = process.platform === 'win32';
const clientProc = isWin
  ? spawn('cmd.exe', ['/c', 'npm', 'run', 'dev'], {
      cwd: path.join(rootDir, 'client'),
      stdio: 'inherit',
      env: {
        ...process.env,
        PORT: String(CLIENT_PORT),
        INTERNAL_API_URL: `${API_URL}/api`,
      },
    })
  : spawn('npm', ['run', 'dev'], {
      cwd: path.join(rootDir, 'client'),
      stdio: 'inherit',
      env: {
        ...process.env,
        PORT: String(CLIENT_PORT),
        INTERNAL_API_URL: `${API_URL}/api`,
      },
    });

let opened = false;
function checkReadiness(attempts = 0) {
  if (opened) return;
  const req = http.get(`${URL}`, (res) => {
    if (res.statusCode < 500 && !opened) {
      opened = true;
      console.log(`\n============================================================`);
      console.log(`✅ Silk Route Trails Platform Ready!`);
      console.log(`🌐 Frontend (Next.js + PWA): http://localhost:3000`);
      console.log(`📊 Admin Dashboard:          http://localhost:3000/admin`);
      console.log(`🎒 Staff Dashboard:          http://localhost:3000/staff`);
      console.log(`👤 Customer Portal:          http://localhost:3000/customer`);
      console.log(`⚙️ Backend API (Express.js): ${API_URL}/api`);
      console.log(`============================================================\n`);
      openBrowser(URL);
    } else if (attempts < 60) {
      setTimeout(() => checkReadiness(attempts + 1), 1000);
    }
  });
  req.on('error', () => {
    if (attempts < 60) {
      setTimeout(() => checkReadiness(attempts + 1), 1000);
    }
  });
}

// Start polling for Next.js to be ready
setTimeout(() => checkReadiness(), 1500);

function cleanup() {
  try { serverProc.kill(); } catch (e) {}
  try { clientProc.kill(); } catch (e) {}
  process.exit(0);
}

serverProc.on('exit', (code) => {
  console.log(`Backend server exited with code ${code}`);
  cleanup();
});

clientProc.on('exit', (code) => {
  console.log(`Next.js client exited with code ${code}`);
  cleanup();
});

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
