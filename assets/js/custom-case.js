import { xiaomiProfile, drawXiaomi } from './catalog/xiaomi-cameras.js';
import { samsungProfile, drawSamsung } from './catalog/samsung-cameras.js';
/* =====================================================================
   Mobil Svit — конструктор «Свій дизайн чохлів» (сторінка /custom)

   Як це працює:
   • клієнт вибирає модель, завантажує фото, рухає/масштабує його на макеті чохла;
   • «Додати в кошик» створює віртуальний товар (id: custom-...), мініатюра й параметри
     лежать у localStorage, великі зображення (макет + оригінал) — в IndexedDB;
   • під час оформлення app.js бере макети через getDesigns() і шле в Google Apps Script,
     який зберігає їх на Google Диску й пише посилання в таблицю та Telegram.
   ===================================================================== */
import { CUSTOM_CASE } from './config.js';

const META_KEY = 'customItems';
const W = 540, H = 1080;           // логічний розмір полотна (співвідношення 1 : 2)
const PRINT_W = 1080, PRINT_H = 2160;   // розмір макета для друку
const MAX_SRC = 2400;              // оригінал стискаємо до цієї довшої сторони
const MAX_FILE = 25 * 1024 * 1024;
const SWATCHES = ['#ffffff', '#111111', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#f48fb1', '#8d6e63'];

/* ---------------- сховище: метадані + IndexedDB ---------------- */
const mem = new Map();
let dbp = null;
const db = () => dbp || (dbp = new Promise((res) => {
  try {
    const r = indexedDB.open('mobsvit-designs', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('d');
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
    r.onblocked = () => res(null);
  } catch { res(null); }
}));
async function idbPut(id, val) {
  const d = await db();
  if (!d) return false;
  return new Promise((res) => {
    try {
      const t = d.transaction('d', 'readwrite');
      t.objectStore('d').put(val, id);
      t.oncomplete = () => { mem.set(id, val); res(true); };
      t.onabort = () => res(false);
    } catch { res(false); }
  });
}
async function idbGet(id) {
  if (mem.has(id)) return mem.get(id);
  const d = await db();
  if (!d) return null;
  return new Promise((res) => {
    try {
      const q = d.transaction('d').objectStore('d').get(id);
      q.onsuccess = () => res(q.result || null);
      q.onerror = () => res(null);
    } catch { res(null); }
  });
}
async function idbDel(id) {
  mem.delete(id);
  const d = await db();
  if (!d) return;
  await new Promise((res) => {
    try {
      const t = d.transaction('d', 'readwrite');
      t.objectStore('d').delete(id);
      t.oncomplete = res; t.onerror = res; t.onabort = res;
    } catch { res(); }
  });
}
const readMeta = () => { try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; } catch { return {}; } };
const writeMeta = (m) => { try { localStorage.setItem(META_KEY, JSON.stringify(m)); return true; } catch { return false; } };
const toProduct = (id, m) => ({ id, u: m.u, name: m.u, sku: 'CUSTOM', price: m.price, img: m.thumb, available: true, custom: true, editable: !!m.layout });

/** Повертає збережені макети в byId (щоб кошик їх не відфільтрував) і чистить сміття. */
export function registerSaved(byId, cart) {
  const meta = readMeta(), inCart = new Set(cart.map((i) => i.id));
  let changed = false;
  for (const id of Object.keys(meta)) {
    if (!inCart.has(id)) { delete meta[id]; idbDel(id); changed = true; continue; }
    byId.set(id, toProduct(id, meta[id]));
  }
  if (changed) writeMeta(meta);
}

/** Макети для відправки замовлення. null — якщо якогось уже немає в памʼяті браузера. */
export async function getDesigns(ids) {
  const meta = readMeta(), out = [];
  for (const id of ids) {
    const full = await idbGet(id), m = meta[id];
    if (!full || !m) return null;
    out.push({ id, model: m.model, material: m.material, color: m.color, preview: full.preview, original: full.original });
  }
  return out;
}

export function forgetDesigns(ids) {
  if (!ids || !ids.length) return;
  const meta = readMeta();
  ids.forEach((id) => { delete meta[id]; idbDel(id); });
  writeMeta(meta);
}


/* ---------------- розташування камер за моделлю (орієнтовне, лише для макета) ---------------- */
const BLOCK = (c, x, y, w, h, r) => {
  c.fillStyle = 'rgba(12, 14, 20, 0.82)';
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 3; c.stroke();
};
const LENS = (c, x, y, r) => {
  c.fillStyle = 'rgba(255,255,255,0.14)';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 3; c.stroke();
};
const DOT = (c, x, y, r) => { BLOCK(c, x - r, y - r, r * 2, r * 2, r); LENS(c, x, y, r * 0.58); };   // окремий об'єктив у кільці
const CAMS = {
  'tri-square': (c) => { BLOCK(c, 30, 30, 168, 188, 46); [[78, 78], [78, 160], [152, 118]].forEach(([x, y]) => LENS(c, x, y, 26)); },
  'dual-diag': (c) => { BLOCK(c, 30, 30, 152, 152, 44); LENS(c, 76, 76, 26); LENS(c, 136, 136, 26); },
  'dual-vert': (c) => { BLOCK(c, 30, 30, 110, 200, 55); LENS(c, 85, 86, 28); LENS(c, 85, 172, 28); },
  'dual-horiz': (c) => { BLOCK(c, 30, 30, 252, 112, 56); LENS(c, 86, 86, 28); LENS(c, 192, 86, 28); },
  single: (c) => { BLOCK(c, 30, 30, 104, 104, 52); LENS(c, 82, 82, 28); },
  'air-bar': (c) => { BLOCK(c, 24, 30, 492, 112, 56); LENS(c, 100, 86, 30); },
  plateau: (c) => {
    BLOCK(c, 24, 30, 492, 236, 48);
    [[100, 90], [100, 180], [186, 135]].forEach(([x, y]) => LENS(c, x, y, 32));
    LENS(c, 430, 80, 14);
  },
  'tri-vert': (c) => { BLOCK(c, 30, 30, 112, 270, 56); [86, 166, 246].forEach((y) => LENS(c, 86, y, 28)); },
  sep3: (c) => { [80, 166, 252].forEach((y) => DOT(c, 78, y, 34)); },
  bar: (c) => {
    BLOCK(c, -6, 150, 552, 132, 0);
    LENS(c, 120, 216, 38); LENS(c, 232, 216, 38); LENS(c, 360, 200, 12);
  },
  circle: (c) => {
    c.fillStyle = 'rgba(12, 14, 20, 0.82)';
    c.beginPath(); c.arc(140, 140, 108, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 3; c.stroke();
    [[100, 104], [100, 180], [176, 142]].forEach(([x, y]) => LENS(c, x, y, 30));
  }
};
// Reference positions are measured on a back view, in the preview's 540 × 1080 coordinate system.
CAMS.pova2 = c => {
  BLOCK(c, 32, 26, 116, 270, 22);
  [[85,66],[85,125],[85,184]].forEach(([x,y])=>LENS(c,x,y,20));
  LENS(c,62,234,12);
  c.fillStyle='#e7ddbb'; c.fillRect(105,216,13,35);
};
CAMS.dualSquare = c => {
  BLOCK(c,31,31,148,150,36);
  LENS(c,75,73,28); LENS(c,75,138,28);
  LENS(c,140,103,12);
};
// Rear-view diagrams scaled to the existing 540 × 1080 preview.
// Samsung user guides: SM-S921/S926/S928 pp. 5–7 and SM-A166 p. 5.
const samsungLayouts = {
  'galaxy a16': { x:74, centers:[90,189,289], radius:37, flash:[156,146,15] },
  'galaxy s24': { x:70, centers:[81,177,274], radius:44, flash:[143,134,14] },
  'galaxy s24+': { x:68, centers:[82,169,259], radius:40, flash:[137,132,13] },
  'galaxy s24 ultra': { x:69, centers:[86,180,274], radius:43, flash:[157,135,14],
    lens:[157,182,29], sensor:[157,85,26] }
};
function circle(c,x,y,r,color){
  c.fillStyle=color;
  c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fill();
}
function samsungLens(c,x,y,r){
  circle(c,x,y,r,'#797d85');
  circle(c,x,y,r*0.90,'#292c32');
  circle(c,x,y,r*0.68,'#0b0e15');
  circle(c,x-r*.12,y-r*.12,r*.21,'#242b3a');
}
for(const [name,layout] of Object.entries(samsungLayouts)){
  CAMS[name] = c => {
    for(const y of layout.centers) samsungLens(c,layout.x,y,layout.radius);
    if(layout.lens) samsungLens(c,...layout.lens);
    if(layout.sensor) circle(c,...layout.sensor,'#17191d');
    circle(c,...layout.flash,'#e8d9b6');
  };
}
function modelKey(label){
  return String(label || '').toLowerCase().replace(/^apple\s+/,'')
    .replace(/\s*\(\d+(?:[.,]\d+)?\s*["″”]\)\s*$/,'').trim();
}
function cameraKind(label){
  const key=modelKey(label);
  const galaxy = key.replace(/^samsung +/,'').replace(/^galaxy s24 plus$/,'galaxy s24+')
    .replace(/^galaxy a16(?: (?:4g|5g|lte|4g\s*\/\s*5g))?$/,'galaxy a16');
  if(Object.hasOwn(samsungLayouts,galaxy)) return galaxy;
  if (/^(?:tecno )?pova 2$/.test(key)) return 'pova2';
  if (/^iphone (11|12)( mini)?$/.test(key)) return 'dualSquare';
  if (/^iphone (13|14|15)( plus| mini)?$/.test(key)) return 'dual-diag';
  if (/^iphone (11|12|13|14|15|16) pro( max)?$/.test(key)) return 'tri-square';
  if (/^iphone (16( plus)?|17|x|xs( max)?)$/.test(key)) return 'dual-vert';
  if (/^iphone (16e|xr|se \(2020\))$/.test(key)) return 'single';
  if (/^iphone 17 pro( max)?$/.test(key)) return 'plateau';
  if (/^iphone (17 )?air$/.test(key)) return 'air-bar';
  if (/^(?:samsung )?galaxy s(23|24|25)( plus|\+)?$/.test(key)) return 'sep3';
  return null;
}

/* ---------------- інтерфейс конструктора ---------------- */
export function initCustomCase(ctx) {
  const { $, esc, money, byId, finderSearch, addToCart, replaceDesign, goToEditor, finishEdit } = ctx;
  const cv = $('#cuCanvas');
  if (!cv) return;
  const g = cv.getContext('2d');

  const S = {
    model: '',            // назва моделі (як у меню)
    img: null,            // Canvas зі стиснутим оригіналом
    nw: 0, nh: 0,         // розмір оригіналу
    fileName: '',
    z: 1, ox: 0, oy: 0,   // масштаб (1 = «заповнити»), зсув у логічних одиницях
    bg: '#ffffff',
    mat: CUSTOM_CASE.materials[0].id
  };
  let editing = null;
  let draft = null;
  let saving = false;
  let loading = false;
  let loadId = 0;
  const matOf = (id) => CUSTOM_CASE.materials.find((m) => m.id === id) || CUSTOM_CASE.materials[0];

  /* --- малювання --- */
  const cover = () => Math.max(W / S.nw, H / S.nh);
  function paint(c, k, overlay) {
    c.save();
    c.scale(k, k);
    c.beginPath();
    c.roundRect(0, 0, W, H, 76);
    c.clip();
    c.fillStyle = S.bg;
    c.fillRect(0, 0, W, H);
    if (S.img) {
      const s = cover() * S.z, w = S.nw * s, h = S.nh * s;
      c.imageSmoothingQuality = 'high';
      c.drawImage(S.img, W / 2 - w / 2 + S.ox, H / 2 - h / 2 + S.oy, w, h);
    }
    const profile = overlay && samsungProfile(S.model);
    if (profile) drawSamsung(c,profile,{block:BLOCK,lens:samsungLens,circle});
    const xiaomi = overlay && xiaomiProfile(S.model);
    if (xiaomi) drawXiaomi(c, xiaomi, BLOCK);
    const camera = overlay && !xiaomi && !profile && CAMS[cameraKind(S.model)];
    if (camera) camera(c);
    c.restore();
  }
  function draw() {
    g.clearRect(0, 0, W, H);
    paint(g, 1, true);
  }

  function clampPos() {
    if (!S.img) return;
    const s = cover() * S.z, w = S.nw * s, h = S.nh * s;
    const mx = w / 2 + W / 2 - 70, my = h / 2 + H / 2 - 70;
    S.ox = Math.max(-mx, Math.min(mx, S.ox));
    S.oy = Math.max(-my, Math.min(my, S.oy));
  }

  /* --- якість --- */
  function quality() {
    if (!S.img) return null;
    const across = W / (cover() * S.z);              // скільки пікселів оригіналу припадає на ширину чохла
    const n = Math.round(across);
    return across >= 540 ? { ok: true, t: `Якість друку: добра (${n} px по ширині чохла).` }
      : across >= 380 ? { ok: true, t: `Якість друку: прийнятна (${n} px по ширині чохла).` }
        : { ok: false, t: `Фото сильно збільшене (${n} px по ширині чохла) — друк може вийти нечітким. Зменште масштаб або візьміть більше фото.` };
  }

  /* --- стан інтерфейсу --- */
  const price = () => matOf(S.mat).price;
  const cameraNote = $('#cuStage').querySelector('.cu-hint:not([id])');
  const casePhoto = document.createElement('img');
  casePhoto.width = 150;
  casePhoto.hidden = true;
  casePhoto.alt = 'Фото чохла для вибраної моделі';
  cameraNote.after(casePhoto);
  casePhoto.onerror = ()=>{casePhoto.hidden=true;};
  let lastModel;
  function updateCameraNote(){
    if(lastModel===S.model) return;
    lastModel=S.model;
    casePhoto.hidden=true;
    casePhoto.removeAttribute('src');
    const xiaomi = xiaomiProfile(S.model);
    cameraNote.textContent = xiaomi === 'pending' ? 'Форму вирізу для цієї моделі ще не підтверджено.' :
      xiaomi ? 'Орієнтовна зона камер. Форма вирізу залежить від чохла.' : !S.model ? 'Оберіть модель для попереднього перегляду.' :
      (samsungProfile(S.model) || cameraKind(S.model)) ? 'Схема камер моделі. Розміри вирізу орієнтовні.' : 'Для цієї моделі контур камер ще не розмічено.';
    if(!S.model) return;
    const key=modelKey(S.model);
    for(const p of byId.values()){
      if(!p.img || !/(чохол|чехол|case)/i.test(p.name || '')) continue;
      const target=(p.name || '').split(/\s(?:для|for)\s/i)[1];
      if(!target) continue;
      const candidate=modelKey(target.replace(/\s*\((?:black|clear|transparent|white|прозрачный|чорний|черный)\)\s*$/i,''));
      if(candidate!==key && !(xiaomi && key.replace(/^xiaomi +/,'') === candidate.replace(/^xiaomi +/,''))) continue;
      casePhoto.src=p.img;
      casePhoto.hidden=false;
      break;
    }
  }
  const uploadHint = `Формати JPG, PNG, WebP. Розмір — не менше ${CUSTOM_CASE.minW}×${CUSTOM_CASE.minH}.`;
  function sync() {
    updateCameraNote();
    draw();
    cv.tabIndex = S.img ? 0 : -1;
    $('#cuEmpty').hidden = !!S.img;
    $('#cuZoomBox').hidden = !S.img;
    $('#cuHint').hidden = !S.img;
    $('#cuRemove').hidden = !S.img;
    $('#cuPick').textContent = S.img ? 'Замінити зображення' : 'Завантажити зображення';
    $('#cuPrice').textContent = money(price());
    zoom.value = String(Math.round(S.z * 100));
    const percent = zoom.value + '%';
    zoom.setAttribute('aria-valuetext', percent);
    if (zoomValue.textContent !== percent) zoomValue.textContent = percent;
    zoomOut.disabled = zoom.valueAsNumber <= Number(zoom.min);
    zoomIn.disabled = zoom.valueAsNumber >= Number(zoom.max);
    $('#cuChosen').hidden = !S.model;
    $('#cuChosen').innerHTML = S.model ? `Модель: <b>${esc(S.model)}</b> <button type="button" class="link-btn" id="cuChange">Змінити</button>` : '';
    $('#cuSwatches').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c.toLowerCase() === S.bg.toLowerCase())));
    $('#cuMats').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === S.mat)));
    const q = quality();
    const note = $('#cuNote');
    if (q) { note.textContent = `${S.fileName ? S.fileName + ' · ' : ''}${S.nw}×${S.nh}. ${q.t}`; note.className = 'cu-note ' + (q.ok ? 'ok' : 'warn'); }
    else setNote(uploadHint);
    $('#cuColor').value = S.bg;
    $('#cuAdd').textContent = editing ? 'Зберегти зміни' : 'Додати в кошик';
    $('#cuCancelEdit').hidden = !editing;
    $('#cuCancelEdit').disabled = saving;
    const need = loading ? 'Завантажую зображення…' : !S.model ? 'Оберіть модель телефону' : !S.img ? 'Завантажте зображення' : '';
    $('#cuAdd').disabled = saving || !!need;
    $('#cuWhy').textContent = need;
  }

  /* --- завантаження файлу --- */
  function setNote(t, cls = '') { const n = $('#cuNote'); n.textContent = t; n.className = 'cu-note ' + cls; }
  async function loadFile(file) {
    if (!file) return;
    const request = ++loadId;
    loading = true;
    sync();
    let bmp;
    let error;
    try {
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type) &&
          (file.type || !/\.(jpe?g|png|webp)$/i.test(file.name))) {
        error = 'Підтримуються лише JPG, PNG та WebP.';
        return;
      }
      if (file.size > MAX_FILE) { error = 'Файл завеликий — максимум 25 МБ.'; return; }
      bmp = await createImageBitmap(file);
      if (request !== loadId) return;
      const { minW, minH } = CUSTOM_CASE;
      const big = Math.max(bmp.width, bmp.height), small = Math.min(bmp.width, bmp.height);
      if (big < Math.max(minW, minH) || small < Math.min(minW, minH)) {
        error = `Зображення замале: ${bmp.width}×${bmp.height}. Потрібно не менше ${minW}×${minH}.`;
        return;
      }
      const k = Math.min(1, MAX_SRC / big);
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      const cc = c.getContext('2d');
      cc.imageSmoothingQuality = 'high';
      cc.drawImage(bmp, 0, 0, c.width, c.height);
      S.img = c; S.nw = c.width; S.nh = c.height;
      S.fileName = file.name.length > 28 ? file.name.slice(0, 25) + '…' : file.name;
      S.z = 1; S.ox = 0; S.oy = 0;
    } catch {
      error = 'Не вдалося відкрити це зображення. Спробуйте інший файл.';
    } finally {
      bmp?.close();
      if (request === loadId) {
        loading = false;
        sync();
        if (error) setNote(error, 'warn');
      }
    }
  }
  $('#cuPick').addEventListener('click', () => $('#cuFile').click());
  $('#cuFile').addEventListener('change', (e) => { loadFile(e.target.files[0]); e.target.value = ''; });
  $('#cuRemove').addEventListener('click', () => { ++loadId; loading = false; S.img = null; S.nw = S.nh = 0; S.fileName = ''; sync(); $('#cuPick').focus(); });

  const stage = $('#cuStage');
  ['dragenter', 'dragover'].forEach((t) => stage.addEventListener(t, (e) => { e.preventDefault(); stage.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((t) => stage.addEventListener(t, (e) => { e.preventDefault(); stage.classList.remove('drag'); }));
  stage.addEventListener('drop', (e) => loadFile(e.dataTransfer.files[0]));
  $('#cuEmpty').addEventListener('click', () => $('#cuFile').click());

  /* --- переміщення й масштаб (миша, дотик, колесо) --- */
  $('#cuHint').append(' На клавіатурі переміщуйте фото стрілками, а для більшого кроку утримуйте Shift.');
  cv.setAttribute('aria-describedby', 'cuHint');
  cv.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown');
  const moves = new Map([
    ['ArrowLeft', [-1, 0]], ['ArrowRight', [1, 0]],
    ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]]
  ]);
  cv.addEventListener('keydown', (e) => {
    const move = moves.get(e.key);
    if (!S.img || !move || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    const step = e.shiftKey ? 20 : 2;
    S.ox += move[0] * step;
    S.oy += move[1] * step;
    clampPos();
    draw();
  });
  const ptr = new Map();
  let pinch0 = 0, z0 = 1;
  const unit = () => W / cv.clientWidth;
  cv.addEventListener('pointerdown', (e) => {
    if (!S.img || ptr.size >= 2) return;
    cv.setPointerCapture(e.pointerId);
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); z0 = S.z; }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId);
    if (!p || !S.img) return;
    if (ptr.size === 1) {
      S.ox += (e.clientX - p.x) * unit();
      S.oy += (e.clientY - p.y) * unit();
    }
    p.x = e.clientX; p.y = e.clientY;
    if (ptr.size === 2 && pinch0) {
      const [a, b] = [...ptr.values()];
      S.z = Math.max(0.5, Math.min(4, z0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch0));
    }
    clampPos(); sync();
  });
  const up = (e) => { ptr.delete(e.pointerId); pinch0 = 0; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('lostpointercapture', up);
  cv.addEventListener('wheel', (e) => {
    if (!S.img || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    S.z = Math.max(0.5, Math.min(4, S.z * Math.exp(-e.deltaY * 0.0015)));
    clampPos(); sync();
  }, { passive: false });
  const zoom = $('#cuZoom');
  const zoomValue = document.createElement('span');
  zoomValue.id = 'cuZoomValue';
  zoomValue.setAttribute('aria-live', 'polite');
  zoomValue.setAttribute('aria-atomic', 'true');
  const zoomButton = (id, text, label, delta) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = id;
    button.textContent = text;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-controls', 'cuZoom cuCanvas');
    button.addEventListener('click', () => {
      zoom.valueAsNumber += delta;
      zoom.dispatchEvent(new Event('input', { bubbles: true }));
      if (button.disabled) zoom.focus({ preventScroll: true });
    });
    return button;
  };
  const zoomOut = zoomButton('cuZoomOut', '−', 'Зменшити масштаб', -10);
  const zoomIn = zoomButton('cuZoomIn', '+', 'Збільшити масштаб', 10);
  $('#cuReset').before(zoomValue);
  $('#cuZoomBox').append(zoomOut, zoom, zoomIn);
  zoom.addEventListener('input', () => { S.z = zoom.valueAsNumber / 100; clampPos(); sync(); });
  $('#cuReset').addEventListener('click', () => { S.z = 1; S.ox = 0; S.oy = 0; sync(); });

  /* --- колір фону та матеріал --- */
  $('#cuSwatches').innerHTML = SWATCHES.map((c) => `<button type="button" data-c="${c}" style="--c:${c}" aria-label="Колір ${c}" aria-pressed="false"></button>`).join('')
    + '<label class="cu-custom-color" title="Свій колір"><input type="color" id="cuColor" value="#ffffff"><span>+</span></label>';
  $('#cuSwatches').addEventListener('click', (e) => { const b = e.target.closest('button[data-c]'); if (b) { S.bg = b.dataset.c; sync(); } });
  $('#cuColor').addEventListener('input', (e) => { S.bg = e.target.value; sync(); });
  $('#cuMats').innerHTML = CUSTOM_CASE.materials.map((m) => `<button type="button" class="pill" data-m="${m.id}" aria-pressed="false">${esc(m.name)}</button>`).join('');
  $('#cuMats').addEventListener('click', (e) => { const b = e.target.closest('button[data-m]'); if (b) { S.mat = b.dataset.m; sync(); } });

  /* --- вибір моделі --- */
  const list = $('#cuList'), inp = $('#cuModel');
  let hits = [], sel = -1;
  function drawList() {
    const v = inp.value.trim();
    list.hidden = !v;
    inp.setAttribute('aria-expanded', String(!list.hidden));
    list.innerHTML = hits.length
      ? hits.map((m, i) => `<li role="option" data-i="${i}"${i === sel ? ' class="on" aria-selected="true"' : ''}>${esc(m.label)}</li>`).join('')
      : (v ? '<li class="none">Такої моделі не знайдено — спробуйте інакше</li>' : '');
  }
  function pickModel(m) {
    S.model = m.label;
    inp.value = ''; hits = []; sel = -1; list.hidden = true;
    $('.cu-model').hidden = true;
    sync();
  }
  inp.addEventListener('input', () => { hits = finderSearch(inp.value);
    const query = modelKey(inp.value);
    if (/^(?:tecno )?pova 2$/.test(query) && !hits.some(m=>cameraKind(m.label)==='pova2')) {
      hits = [{ label:'Tecno Pova 2', name:'Pova 2', brand:'Tecno' }, ...hits];
    }
    sel = -1; drawList(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!hits.length) return;
      e.preventDefault();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      drawList();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const m = hits[sel >= 0 ? sel : 0];
      if (m) pickModel(m);
    } else if (e.key === 'Escape') { hits = []; inp.value = ''; drawList(); }
  });
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) { e.preventDefault(); pickModel(hits[+li.dataset.i]); }
  });
  inp.addEventListener('blur', () => { list.hidden = true; });
  $('#cuChosen').addEventListener('click', (e) => {
    if (!e.target.closest('#cuChange')) return;
    S.model = ''; $('.cu-model').hidden = false; sync(); inp.focus();
  });
  function useSelectedModel() {
    if (S.model || editing) return;
    try {
      const my = JSON.parse(localStorage.getItem('myPhone') || 'null');
      if (my?.label) {
        S.model = my.label;
        $('.cu-model').hidden = true;
        sync();
      }
    } catch { /* ignore */ }
  }

  /* --- умови --- */
  $('#cuFacts').innerHTML = [
    ['Термін виготовлення', `${CUSTOM_CASE.days} дні`],
    ['Зображення', `не менше ${CUSTOM_CASE.minW}×${CUSTOM_CASE.minH}`],
    ['Форм-фактор', 'накладка'],
    ['Матеріал', CUSTOM_CASE.materials.map((m) => m.name).join(', ')]
  ].map(([k, v]) => `<li><b>${esc(k)}</b> — ${esc(v)}</li>`).join('');

  function closeEditor() {
    const { source } = editing;
    editing = null;
    ++loadId;
    loading = false;
    Object.assign(S, draft);
    draft = null;
    $('.cu-model').hidden = !!S.model;
    sync();
    finishEdit(source);
  }

  async function openDesign(id, source) {
    if (saving) return false;
    const meta = readMeta()[id];
    const full = await idbGet(id);
    if (!meta?.layout || !full?.source) return false;
    try {
      const img = await createImageBitmap(full.source);
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d').drawImage(img, 0, 0);
      img.close();
      if (!editing) draft = { ...S };
      editing = { id, source };
      ++loadId;
      loading = false;
      Object.assign(S, meta.layout, {
        model: meta.model, bg: meta.color, img: canvas, nw: canvas.width, nh: canvas.height
      });
      inp.value = ''; hits = []; sel = -1; drawList();
      $('.cu-model').hidden = true;
      sync();
      goToEditor();
      return true;
    } catch { return false; }
  }

  $('#cuCancelEdit').addEventListener('click', closeEditor);
  $('#cuAdd').addEventListener('click', async () => {
    if (!S.model || !S.img || loading || saving) return;
    saving = true;
    sync();
    const id = 'custom-' + crypto.randomUUID();
    try {
      const toURL = (w, h, q, overlay) => {
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        paint(canvas.getContext('2d'), w / W, overlay);
        return canvas.toDataURL('image/jpeg', q);
      };
      const preview = toURL(PRINT_W, PRINT_H, 0.92, false);
      const thumb = toURL(150, 300, 0.75, true);
      const originalCanvas = document.createElement('canvas');
      originalCanvas.width = S.nw;
      originalCanvas.height = S.nh;
      const originalContext = originalCanvas.getContext('2d');
      originalContext.fillStyle = '#fff';
      originalContext.fillRect(0, 0, S.nw, S.nh);
      originalContext.drawImage(S.img, 0, 0);
      const original = originalCanvas.toDataURL('image/jpeg', 0.92);
      const mat = matOf(S.mat);
      const { z, ox, oy, mat: materialId, fileName } = S;
      const item = {
        u: `Чохол зі своїм дизайном — ${S.model} (${mat.name})`,
        price: mat.price, thumb, model: S.model, material: mat.name, color: S.bg,
        layout: { z, ox, oy, mat: materialId, fileName }
      };
      const source = await new Promise((resolve) => S.img.toBlob(resolve, 'image/png'));
      if (!source || !await idbPut(id, { preview: preview.split(',')[1], original: original.split(',')[1], source })) {
        throw new Error('Design storage unavailable');
      }
      if (!writeMeta({ ...readMeta(), [id]: item })) throw new Error('Design metadata unavailable');
      byId.set(id, toProduct(id, item));
      if (editing) {
        replaceDesign(editing.id, id);
        forgetDesigns([editing.id]);
        closeEditor();
      } else addToCart(id);
    } catch {
      byId.delete(id);
      forgetDesigns([id]);
      setNote('Не вдалося зберегти макет. Спробуйте ще раз.', 'warn');
      return;
    } finally {
      saving = false;
      $('#cuCancelEdit').disabled = false;
      $('#cuAdd').disabled = loading || !S.model || !S.img;
    }
  });

  sync();
  return { openDesign, useSelectedModel };
}
