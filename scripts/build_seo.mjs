// Створює сторінки моделей (models/<літера>/<slug>/index.html) та sitemap.xml
import fs from 'node:fs';
import vm from 'node:vm';

const SITE = 'https://mobsvit.com.ua';
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync('assets/js/catalog/models_data.js', 'utf8'), ctx);
const template = fs.readFileSync('index.html', 'utf8');

// та сама логіка адрес, що в app.js
const slugify = (v) => String(v).normalize('NFKC').toLowerCase()
  .replace(/\(\s*\d+[.,]\d+(?:\s*\/\s*\d+[.,]\d+)?\s*["”'′″]*\s*\)/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
const used = new Set(['catalog', 'checkout', 'custom', 'custom-case', 'favorites', 'cart', 'power-bank', 'p',
  'assets', 'data', 'admin', 'scripts']);
const seen = new Set();
const urls = [`${SITE}/`];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

for (const [brand, groups] of Object.entries(ctx.window.MODELS_MENU || {})) {
  for (const group of groups) for (const name of group.models || []) {
    if (seen.has(name)) continue;
    seen.add(name);
    const label = brand === 'Apple' || slugify(name).startsWith(slugify(brand) + '-') ? name : `${brand} ${name}`;
    let slug = slugify(label);
    const base = slug;
    for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
    if (!slug) continue;
    used.add(slug);

    const dir = `models/${[...slug][0]}/${slug}`;
    const url = `${SITE}/models/${encodeURIComponent([...slug][0])}/${encodeURIComponent(slug)}/`;
    const title = esc(`Чохли та скло для ${label} — Mobil Svit`);
    const desc = esc(`Аксесуари для ${label}: чохли, захисне скло, плівки. Доставка по Україні.`);
    const html = template
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, (m, a) => a + desc)
      .replace(/(<link rel="canonical" href=")[^"]*/, (m, a) => a + url)
      .replace(/(<meta property="og:url" content=")[^"]*/, (m, a) => a + url)
      .replace(/(<meta property="og:title" content=")[^"]*/, (m, a) => a + title);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}/index.html`, html);
    urls.push(url);
  }
}

fs.writeFileSync('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n') + '\n</urlset>\n');
console.log('Сторінок у sitemap:', urls.length);
