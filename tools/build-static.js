/* Build only files intended for public distribution. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'public');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output);
fs.copyFileSync(path.join(root, 'index.html'), path.join(output, 'index.html'));
for (const directory of ['assets', 'css', 'js']) {
  fs.cpSync(path.join(root, directory), path.join(output, directory), { recursive: true });
}
for (const entry of fs.readdirSync(path.join(root, 'audio'), { recursive: true })) {
  if (!entry.endsWith('.mp3')) continue;
  const destination = path.join(output, 'audio', entry);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(root, 'audio', entry), destination);
}
console.log('Жария сайт public бумасына дайындалды.');
