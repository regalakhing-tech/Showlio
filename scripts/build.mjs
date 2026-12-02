import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';

for (const [input, output] of [['src/styles/app.css','public/assets/css/app.css'],['src/styles/workspace.css','public/assets/css/workspace.css'],['src/styles/auth.css','public/assets/css/auth.css'],['src/styles/portfolio.css','public/assets/css/portfolio.css'],['src/styles/portfolio-public.css','public/assets/css/portfolio-public.css']]) {
  const result = spawnSync(process.execPath, ['node_modules/@tailwindcss/cli/dist/index.mjs','-i',input,'-o',output,'--minify'], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
// On Vercel, each stylesheet link gets ?v=<content hash>, so browsers keep CSS for a year (see vercel.json)
// and still fetch the new file the moment it changes. Local builds leave the HTML files untouched.
if (process.env.VERCEL) {
  const { createHash } = await import('node:crypto');
  const { readFileSync, writeFileSync, readdirSync } = await import('node:fs');
  const version = (file) => createHash('sha256').update(readFileSync(`public${file}`)).digest('hex').slice(0, 10);
  const pages = readdirSync('public', { recursive: true }).filter((file) => String(file).endsWith('.html')).map((file) => `public/${String(file).replaceAll('\\', '/')}`);
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    const next = html.replace(/(<link rel="(?:stylesheet|prefetch)" href=")(\/assets\/css\/[a-z-]+\.css)(?:\?v=[a-f0-9]+)?"/g, (_, start, file) => `${start}${file}?v=${version(file)}"`);
    if (next !== html) writeFileSync(page, next);
  }
}
mkdirSync('public/assets/vendor', { recursive: true });
copyFileSync('node_modules/qrcode-generator/dist/qrcode.mjs', 'public/assets/vendor/qrcode.js');
copyFileSync('node_modules/sweetalert2/dist/sweetalert2.esm.all.min.js', 'public/assets/vendor/sweetalert2.js');
copyFileSync('node_modules/canvas-confetti/dist/confetti.module.mjs', 'public/assets/vendor/confetti.js');
