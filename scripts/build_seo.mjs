// Generate indexable model pages from the same HTML shell as the storefront.
import fs from 'node:fs';
import { runInNewContext } from 'node:vm';

const site = 'https://mobsvit.com.ua';
const template = fs.readFileSync('index.html', 'utf8');
const marker = '<!-- model-preview -->';
if (!template.includes(marker)) throw new Error('Missing model preview marker');

const ctx = { window: {} };
runInNewContext(fs.readFileSync('assets/js/catalog/models_data.js', 'utf8'), ctx);
const manifest = JSON.parse(fs.readFileSync('data/index.json', 'utf8'));
const edits = JSON.parse(fs.readFileSync('store-editor.json', 'utf8'));
const app = fs.readFileSync('assets/js/app.js', 'utf8');
const toUk = runInNewContext(app.slice(app.search(/(const|let) RU_UK/), app.indexOf('const ukLabel')) + ';toUk');
const productSlug = runInNewContext(app.slice(app.indexOf('const TR = {'), app.indexOf('const productHash')) + ';slugify');
// Ціни рахуємо тим самим кодом, що й сайт (принти на ці сторінки не потрапляють)
const defaultPrice = runInNewContext(fs.readFileSync('assets/js/catalog/store-prices.js', 'utf8')
  .replace(/^import .*$/gm, '').replace(/^export /gm, '') + ';defaultPrice', { endorphoneVariant: () => null });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slugify = (s) => String(s).normalize('NFKC').toLowerCase()
  .replace(/\(\s*\d+[.,]\d+(?:\s*\/\s*\d+[.,]\d+)?\s*["”'′″]*\s*\)/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
const used = new Set(['catalog', 'checkout', 'custom', 'custom-case', 'favorites', 'cart', 'power-bank', 'p',
  'assets', 'data', 'admin', 'scripts']);
const seen = new Set();
const models = [];

for (const [brand, groups] of Object.entries(ctx.window.MODELS_MENU || {})) {
  for (const group of groups) for (const name of group.models || []) {
    if (seen.has(name)) continue;
    seen.add(name);
    const label = brand === 'Apple' || slugify(name).startsWith(slugify(brand) + '-') ? name : `${brand} ${name}`;
    const base = slugify(label);
    if (!base) continue;
    let slug = base;
    for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
    used.add(slug);
    const dir = `models/${[...slug][0]}/${slug}`;
    const path = `/models/${encodeURIComponent([...slug][0])}/${encodeURIComponent(slug)}/`;
    models.push({ brand, group, name, label, dir, path });
  }
}

// Exact category names keep nearby variants (for example Pro and Pro Max) apart.
const modelKey = (value) => slugify(value.replace(/\+/g, ' plus ')).replace(/^apple-/, '');
const categories = new Map(manifest.categories.map(category => [category.id, category]));
const byKey = new Map();
for (const category of manifest.categories) {
  const parent = categories.get(category.parentId);
  if (!parent) continue;
  for (const key of new Set([modelKey(category.name), modelKey(`${parent.name} ${category.name}`)])) {
    const ids = byKey.get(key) || [];
    ids.push(category.id);
    byKey.set(key, ids);
  }
}
const samples = new Map();
for (const model of models) {
  model.categories = new Set(byKey.get(modelKey(model.label)) || []);
  for (const id of model.categories) samples.set(id, []);
}

const productTypes = [
  ['cases', 'Чохли', /чех[о]л|чохол|бампер|накладк|книжк/i],
  ['glass', 'Захисне скло', /скл[оа]|стекл/i],
  ['film', 'Плівки', /плівк|пленк/i],
];

function addProduct(row) {
  const group = samples.get(row[4]);
  if (!group) return;
  const edit = edits.products?.[row[0]] || {};
  if (edit.hidden || !(edit.available ?? row[8] === 1)) return;
  const name = edit.name || row[1];
  const type = productTypes.find(([, , pattern]) => pattern.test(name))?.[0];
  if (!type || group.filter(product => product.type === type).length >= 5) return;
  const key = String(row[0]).split('_')[0];
  if (group.some(product => product.key === key)) return;
  let image = '';
  try {
    const source = edit.image || row[7];
    const url = source && new URL(source, manifest.imgBase);
    if (url?.protocol === 'https:') image = url.href;
  } catch { /* Allow products without a valid photo. */ }
  if (!image) return;
  group.push({ id: row[0], name, image, type, key });
}

for (const file of [...manifest.parts, ...(manifest.printParts || [])]) {
  for (const row of JSON.parse(fs.readFileSync(`data/${file}`, 'utf8'))) addProduct(row);
}
for (const row of Object.values(edits.custom || {})) addProduct(row);

// Статичні сторінки товарів: найновіші в наявності (без масових принтів)
const PRODUCT_PAGES = 500;
const fresh = manifest.parts.flatMap(file => JSON.parse(fs.readFileSync(`data/${file}`, 'utf8')))
  .filter(r => (edits.products?.[r[0]]?.available ?? r[8] === 1) && r[7] && /^[\w-]+$/.test(r[0]) && !/^(itsprint|endorphone)$/i.test(r[2])
    && !edits.products?.[r[0]]?.hidden)
  .sort((a, b) => (b[9] || 0) - (a[9] || 0)).slice(0, PRODUCT_PAGES);
fs.rmSync('p', { recursive: true, force: true });
const feedItems = [];
const productUrls = fresh.map(r => {
  const name = edits.products?.[r[0]]?.name || toUk(r[1]);
  const path = `p/${r[0]}/${productSlug(name)}/`;
  const url = `${site}/${path}`;
  const image = esc(new URL(edits.products?.[r[0]]?.image || r[7], manifest.imgBase).href);
  const title = esc(`${name} — купити в Mobil Svit`);
  const desc = esc(`${name}. Доставка по Україні Новою поштою та Укрпоштою.`);
  const override = edits.prices?.[r[0]];
  const price = Number.isFinite(override?.price) ? override.price : defaultPrice(r).price;
  const ld = price > 0 ? `<script type="application/ld+json" id="ldProduct">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Product', name, sku: r[3] || r[0],
    image: new URL(edits.products?.[r[0]]?.image || r[7], manifest.imgBase).href,
    ...(r[2] && { brand: { '@type': 'Brand', name: r[2] } }),
    offers: { '@type': 'Offer', url, price, priceCurrency: 'UAH', availability: 'https://schema.org/InStock' },
  }).replace(/</g, '\\u003c')}</script>` : '';
  if (price > 0) feedItems.push({
    id: r[0], title: [...name].slice(0, 150).join(''),
    description: edits.products?.[r[0]]?.description || `${name}. Доставка по Україні Новою поштою та Укрпоштою.`,
    link: url, image_link: new URL(edits.products?.[r[0]]?.image || r[7], manifest.imgBase).href,
    availability: 'in_stock', price: `${price.toFixed(2)} UAH`, condition: 'new',
    ...(r[2] ? { brand: r[2] } : { identifier_exists: 'no' }),
  });
  const preview = `<section id="productPreview" class="model-preview"><h1>${esc(name)}</h1><img src="${image}" alt="${esc(name)}" width="300" height="300">${price > 0 ? `<p><b>${price} грн</b>. В наявності</p>` : ''}</section>
  <script>(() => { const me = document.getElementById('productPreview');
    const views = ['home', 'catalogView', 'customView', 'checkoutView'].map(i => document.getElementById(i));
    new MutationObserver(() => { if (views.some(v => v && !v.hidden)) me.hidden = true; })
      .observe(document.getElementById('main'), { attributes: true, subtree: true, attributeFilter: ['hidden'] }); })();</script>`;
  const html = template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + desc)
    .replace(/(<link rel="canonical" href=")[^"]*/, (_, a) => a + url)
    .replace(/(<meta property="og:url" content=")[^"]*/, (_, a) => a + url)
    .replace(/(<meta property="og:title" content=")[^"]*/, (_, a) => a + title)
    .replace(/(<meta property="og:image" content=")[^"]*/, (_, a) => a + image)
    .replace('<section id="home" ', '<section id="home" hidden ')
    .replace(marker, () => preview)
    .replace('</head>', () => ld + '\n</head>');
  fs.mkdirSync(path, { recursive: true });
  fs.writeFileSync(`${path}index.html`, html);
  return url;
});

function preview(model) {
  const products = [...model.categories].flatMap(id => samples.get(id));
  const unique = [...new Map(products.map(product => [product.key, product])).values()];
  const cards = productTypes.flatMap(([type]) => unique.filter(product => product.type === type).slice(0, 2)).slice(0, 4);
  const related = models.filter(other => other.group === model.group && other !== model)
    .sort((a, b) => Number(!a.categories.size) - Number(!b.categories.size)).slice(0, 5);
  const breadcrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Головна', item: `${site}/` },
    { '@type': 'ListItem', position: 2, name: 'Моделі телефонів', item: `${site}/models/` },
    { '@type': 'ListItem', position: 3, name: model.label, item: site + model.path },
  ] };
  const label = esc(model.label);
  return `<section id="modelPreview" class="model-preview" data-model="${esc(model.name)}" aria-labelledby="modelPreviewTitle">
    <div class="page-head">
      <nav class="crumbs" aria-label="Навігація"><a href="./">Головна</a><span aria-hidden="true">/</span><a href="models/">Моделі телефонів</a></nav>
      <h1 id="modelPreviewTitle">Чохли та скло для ${label}</h1>
      <p class="view-note">Аксесуари для ${label}. Доставка по Україні.</p>
    </div>
    ${cards.length ? `<h2>Добірка для ${label}</h2>
      <div class="grid">${cards.map(p => `<a class="model-preview-card" href="p/${encodeURIComponent(p.id)}">
        <img src="${esc(p.image)}" alt="" width="300" height="300" decoding="async" loading="lazy">
        <span>${esc(p.name)}</span>
      </a>`).join('')}</div>` : ''}
    <nav class="model-preview-links" aria-label="Категорії аксесуарів">${productTypes.map(([type, title]) =>
      `<a href="${esc(model.path.slice(1) + type)}">${title} для ${label}</a>`).join('')}</nav>
    ${related.length ? `<h2>Інші моделі серії</h2>
      <nav class="model-preview-links" aria-label="Інші моделі">${related.map(other =>
        `<a href="${esc(other.path.slice(1))}">${esc(other.label)}</a>`).join('')}</nav>` : ''}
    <script type="application/ld+json">${JSON.stringify(breadcrumb).replace(/</g, '\\u003c')}</script>
  </section>`;
}

// The storefront owns navigation after it reveals a dynamic view.
const handoff = `<script>
  (() => {
    const preview = document.getElementById('modelPreview');
    const views = ['home', 'catalogView', 'customView', 'checkoutView']
      .map(id => document.getElementById(id)).filter(Boolean);
    const observer = new MutationObserver(sync);
    function sync() {
      if (views.some(view => !view.hidden)) {
        preview.hidden = true;
        observer.disconnect();
      }
    }
    for (const view of views) observer.observe(view, { attributes: true, attributeFilter: ['hidden'] });
    sync();
  })();
</script>`;

for (const model of models) {
  const url = site + model.path;
  const title = esc(`Чохли та скло для ${model.label} — Mobil Svit`);
  const desc = esc(`Аксесуари для ${model.label}: чохли, захисне скло, плівки. Доставка по Україні.`);
  const html = template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + desc)
    .replace(/(<link rel="canonical" href=")[^"]*/, (_, a) => a + url)
    .replace(/(<meta property="og:url" content=")[^"]*/, (_, a) => a + url)
    .replace(/(<meta property="og:title" content=")[^"]*/, (_, a) => a + title)
    .replace(/(<meta property="og:description" content=")[^"]*/, (_, a) => a + desc)
    .replace('<section id="home" ', '<section id="home" hidden ')
    .replace(marker, () => preview(model))
    .replace('</head>', '  <link rel="stylesheet" href="assets/css/model-seo.css">\n</head>')
    .replace('</body>', () => handoff + '\n</body>');
  fs.mkdirSync(model.dir, { recursive: true });
  fs.writeFileSync(`${model.dir}/index.html`, html);
}

const brands = [...new Set(models.map(model => model.brand))].sort((a, b) => a.localeCompare(b, 'uk'));
fs.mkdirSync('models', { recursive: true });
fs.writeFileSync('models/index.html', `<!doctype html>
<html lang="uk">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Аксесуари за моделлю телефона — Mobil Svit</title>
  <meta name="description" content="Знайдіть чохли, скло та плівки для своєї моделі телефона в каталозі Mobil Svit.">
  <link rel="canonical" href="${site}/models/">
  <link rel="icon" href="../favicon.ico" sizes="any">
  <style>
    body{max-width:68rem;margin:auto;padding:1.25rem;font:1rem/1.5 system-ui,sans-serif;background:#fcf9ff;color:#24112f}
    a{color:#59347b} nav{display:flex;gap:.75rem;flex-wrap:wrap} li{break-inside:avoid} ul{columns:14rem auto;padding-left:1.2em}
    @media(max-width:600px){a{display:inline-block;padding:6px 0}}
  </style>
</head>
<body>
  <header><a href="../">Mobil Svit</a></header>
  <main><h1>Аксесуари за моделлю телефона</h1>
    <nav aria-label="Виробники">${brands.map(brand => `<a href="#${esc(slugify(brand))}">${esc(brand)}</a>`).join('')}</nav>
    ${brands.map(brand => `<section><h2 id="${esc(slugify(brand))}">${esc(brand)}</h2><ul>${models
      .filter(model => model.brand === brand).map(model => `<li><a href="${esc(model.path.slice('/models/'.length))}">${esc(model.label)}</a></li>`).join('')}</ul></section>`).join('')}
  </main>
</body>
</html>
`);

const urls = [`${site}/`, `${site}/models/`, ...models.map(model => site + model.path), ...productUrls];
fs.writeFileSync('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(url => `  <url><loc>${esc(url)}</loc></url>`).join('\n') + '\n</urlset>\n');
console.log('Сторінок у sitemap:', urls.length);

// Фід для Google Merchant Center (папку data workflow уже комітить)
fs.writeFileSync('data/merchant.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>\n' +
  `<title>Mobil Svit</title><link>${site}/</link><description>Аксесуари для смартфонів</description>\n` +
  feedItems.map(item => `<item>${Object.entries(item).map(([k, v]) => `<g:${k}>${esc(v)}</g:${k}>`).join('')}</item>`).join('\n') +
  '\n</channel></rss>\n');
console.log('Товарів у фіді Merchant:', feedItems.length);
