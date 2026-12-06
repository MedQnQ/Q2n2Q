import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backupRoot = __dirname;
const repoRoot = path.resolve(backupRoot, '..');

function copyDirFiltered(src, dest, shouldSkip = () => false) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    const relFromRepo = path.relative(repoRoot, srcPath).replace(/\\/g, '/');
    if (shouldSkip(relFromRepo, entry)) continue;
    if (entry.isDirectory()) {
      copyDirFiltered(srcPath, destPath, shouldSkip);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function cleanDir(dirPath) {
  if (fs.existsSync(dirPath)) {
    fs.rmSync(dirPath, { recursive: true, force: true });
  }
}

const hasParentRepo =
  fs.existsSync(path.join(repoRoot, 'components')) &&
  fs.existsSync(path.join(repoRoot, 'lib')) &&
  fs.existsSync(path.join(repoRoot, 'app'));

if (!hasParentRepo) {
  console.log('[vercel-backup] Standalone mode detected; using bundled frontend files.');
  process.exit(0);
}

console.log('[vercel-backup] Syncing latest frontend files from repository root...');

// 1. Sync components/
cleanDir(path.join(backupRoot, 'components'));
copyDirFiltered(path.join(repoRoot, 'components'), path.join(backupRoot, 'components'));

// 2. Sync frontend & runtime-helper lib/ files (exclude preview-backend and test files)
const libDest = path.join(backupRoot, 'lib');
cleanDir(libDest);
fs.mkdirSync(libDest, { recursive: true });
for (const file of ['i18n.ts', 'qnq-context.tsx', 'qnq-utils.ts', 'server-mode.ts', 'types.ts', 'upstream-fetch.ts']) {
  const srcFile = path.join(repoRoot, 'lib', file);
  if (fs.existsSync(srcFile)) {
    fs.copyFileSync(srcFile, path.join(libDest, file));
  }
}

// 3. Sync app/ pages, layout, and globals.css while preserving backup's production-only app/api/* routes
const appDest = path.join(backupRoot, 'app');
fs.mkdirSync(appDest, { recursive: true });
for (const entry of fs.readdirSync(appDest, { withFileTypes: true })) {
  if (entry.name === 'api') continue; // Keep vercel-backup/app/api/proxy & panel-gate untouched
  fs.rmSync(path.join(appDest, entry.name), { recursive: true, force: true });
}
copyDirFiltered(
  path.join(repoRoot, 'app'),
  appDest,
  (rel) =>
    rel === 'app/api' ||
    rel.startsWith('app/api/') ||
    rel === 'app/admin-panel' ||
    rel.startsWith('app/admin-panel/') ||
    rel === 'app/admin' ||
    rel.startsWith('app/admin/')
);

// 4. Sync public/ static assets (fonts, icons, css, pwa) while skipping unused aistudio preview images
const pubDest = path.join(backupRoot, 'public');
cleanDir(pubDest);
copyDirFiltered(
  path.join(repoRoot, 'public'),
  pubDest,
  (rel) => rel === 'public/assets/aistudio' || rel.startsWith('public/assets/aistudio/')
);
for (const staticName of ['fonts', 'icons', 'css', 'fonts.css', 'manifest.webmanifest', 'sw.js']) {
  const srcItem = path.join(repoRoot, staticName);
  const destItem = path.join(pubDest, staticName);
  if (fs.existsSync(srcItem) && !fs.existsSync(destItem)) {
    const st = fs.statSync(srcItem);
    if (st.isDirectory()) copyDirFiltered(srcItem, destItem);
    else fs.copyFileSync(srcItem, destItem);
  }
}

console.log('[vercel-backup] Frontend sync complete (production proxy & secret ADMIN_PATH gate preserved, zero demo routes).');
