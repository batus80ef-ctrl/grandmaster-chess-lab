const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WWW = path.join(ROOT, 'www');
const REPO = 'batus80ef-ctrl/grandmaster-chess-lab';

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(WWW, { recursive: true });

for (const item of ['index.html', 'css', 'js', 'vendor', 'assets']) {
  const srcPath = path.join(ROOT, item);
  if (fs.existsSync(srcPath)) {
    copyRecursive(srcPath, path.join(WWW, item));
  }
}

const buildNum = Math.max(14, parseInt(process.env.GITHUB_RUN_NUMBER || '14', 10) || 14);
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const versionStr = pkg.version || `2.0.${buildNum}`;

const metaJs = `/**\n * Build metadata stamped during CI build.\n */\nwindow.APP_META = {\n  version: '${versionStr}',\n  build: ${buildNum}\n};\n`;
fs.writeFileSync(path.join(WWW, 'js', 'app-version.js'), metaJs, 'utf8');

const versionJson = {
  version: versionStr,
  build: buildNum,
  bundleUrl: `https://github.com/${REPO}/releases/latest/download/www-bundle.zip`,
  apkUrl: `https://github.com/${REPO}/releases/latest/download/grandmaster-chess-lab.apk`
};
fs.writeFileSync(path.join(WWW, 'version.json'), JSON.stringify(versionJson, null, 2) + '\n', 'utf8');

console.log(`Copied web assets to www/ (v${versionStr}, build ${buildNum})`);
