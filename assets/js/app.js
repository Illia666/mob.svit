import { installItsellModels } from './catalog/itsell-models.js';
import { readBanners } from './catalog/banner-list.js';
import { POSTERS, SIDEBAR, BRAND_STRIP, OTHER_BRANDS, NEW_DAYS, ARRIVAL_DAYS, BUNDLE_DISCOUNT, PROMO_3FOR2, SHOP, INFO, ORDER_ENDPOINT, NOVA_POSHTA_KEY } from './config.js';
import { initCustomCase, registerSaved, getDesigns, forgetDesigns } from './custom-case.js?v=editor-v6';

/* ====================================================================
   Допоміжне
   ==================================================================== */
const $ = (s, r = document) => r.querySelector(s);

/* ====================================================================
   Проста власна аналітика → Google Таблиця («Візити») → щоденний звіт у Telegram.
   Без cookies і персональних даних: лише випадковий анонімний id у браузері.
   Свої власні візити не рахуємо: відкрийте сайт один раз з адресою  ...?notrack=1
   ==================================================================== */
const VID_KEY = 'ms_vid', NOTRACK_KEY = 'ms_notrack';
const trackingOff = () => {
  try {
    if (/[?&]notrack=1/.test(location.search)) localStorage.setItem(NOTRACK_KEY, '1');
    return localStorage.getItem(NOTRACK_KEY) === '1' || navigator.webdriver || /bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent);
  } catch { return true; }
};
function visitorId() {
  try {
    let v = localStorage.getItem(VID_KEY);
    if (!v) { v = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem(VID_KEY, v); }
    return v;
  } catch { return ''; }
}
function hit(ev, detail = '') {
  try {
    if (!ORDER_ENDPOINT || trackingOff()) return;
    const body = JSON.stringify({ type: 'hit', ev, detail: String(detail || '').slice(0, 120), vid: visitorId(), src: trafficSource() });
    if (!(navigator.sendBeacon && navigator.sendBeacon(ORDER_ENDPOINT, new Blob([body], { type: 'text/plain;charset=UTF-8' })))) {
      fetch(ORDER_ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body }).catch(() => {});
    }
  } catch { /* аналітика ніколи не має ламати сайт */ }
}
function trafficSource() {
  try {
    const u = new URLSearchParams(location.search).get('utm_source');
    if (u) return u;
    const h = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
    return !h || h === location.hostname ? 'direct' : h;
  } catch { return 'direct'; }
}
try { if (!sessionStorage.getItem('ms_session')) { sessionStorage.setItem('ms_session', '1'); hit('visit'); } } catch { /* ignore */ }
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => Number(n || 0).toLocaleString('uk-UA') + ' грн';
const plural = (n, f) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return f[a > 10 && a < 20 ? 2 : b > 1 && b < 5 ? 1 : b === 1 ? 0 : 2];
};
const heartSVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
let favorites = new Set();
try { favorites = new Set(JSON.parse(localStorage.getItem('ms_favorites')||'[]').map(String)); } catch {}
function favoriteHTML(p) { const on=favorites.has(String(p.id)); return `<button type="button" class="fav-toggle${on?' selected':''}" data-fav="${esc(p.id)}" aria-pressed="${on}" aria-label="${on?'Видалити з обраного':'Додати до обраного'}">${heartSVG}</button>`; }
function syncFavorites(){ $('#favCount').textContent=favorites.size; $('#favBtn').setAttribute('aria-label', `Обране, ${favorites.size}`); document.querySelectorAll('[data-fav]').forEach(b=>{const on=favorites.has(b.dataset.fav);b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',on?'Видалити з обраного':'Додати до обраного');}); }
$('#favBtn').addEventListener('click',()=>openCatalog({special:'favorites'}));
document.addEventListener('click', e => {
  const button = e.target.closest('[data-fav]');
  if (!button) return;
  e.preventDefault();
  e.stopPropagation();
  const id = button.dataset.fav;
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  try { localStorage.setItem('ms_favorites', JSON.stringify([...favorites])); } catch {}
  syncFavorites();
  if (st.special !== 'favorites' || st.view !== 'catalog') return;
  const index = [...document.querySelectorAll('#grid [data-fav]')].indexOf(button);
  refresh(st.page);
  if (index < 0) return;
  const remaining = document.querySelectorAll('#grid [data-fav]');
  const next = remaining[Math.min(index, remaining.length - 1)] || $('#browseFavorites');
  next?.focus({ preventScroll: true });
}, true);
$('#grid').addEventListener('click', e => {
  if (e.target.closest('#retrySearch')) {
    queryInput.focus();
    queryInput.select();
    return;
  }
  if (e.target.closest('#resetSearchFilters')) {
    FACET_RESET();
    st.pBrand = st.pModel = st.type = '';
    refresh();
  } else if (e.target.closest('#browseFavorites, #browseCatalog')) {
    openCatalog();
  } else return;
  const title = $('#viewTitle');
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
});
syncFavorites();
function nearWord(a,b){ if(a===b)return true; if(Math.abs(a.length-b.length)>1)return false; if(a.length===b.length){const d=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i])d.push(i);return d.length===1||(d.length===2&&d[1]===d[0]+1&&a[d[0]]===b[d[1]]&&a[d[1]]===b[d[0]]);} if(a.length>b.length)[a,b]=[b,a];let i=0;while(i<a.length&&a[i]===b[i])i++;return a.slice(i)===b.slice(i+1); }
const smartWords=new WeakMap();
function smartMatches(pool,q){const tokens=q.toLowerCase().trim().split(/\s+/).filter(Boolean);const exact=pool.filter(p=>tokens.every(t=>p.s.includes(t)));if(exact.length||!tokens.length)return exact;return pool.filter(p=>tokens.every(t=>{if(p.s.includes(t))return true;if(t.length<4||/\d/.test(t))return false;let words=smartWords.get(p);if(!words){words=String(p.u+' '+(p.name||'')).toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];smartWords.set(p,words);}return words.some(w=>nearWord(t,w));}));}
const PAGE = 36;
const DAY = Math.floor(Date.now() / 864e5);
const canHover = matchMedia('(hover: hover)').matches;
const isDesktop = () => matchMedia('(min-width: 961px)').matches;

const st = {
  view: 'home',
  q: '', cat: '', stock: true, sort: '', page: 1,
  f: null,            // фільтр з меню каталогу
  title: '',          // заголовок сторінки для f
  special: '',        // '' | 'new' | 'arrivals'
  exactModel: '', type: '', typeCounts: null, typeAll: 0,
  fBrand: '', fColor: '', fForm: '', fConn: '', fLen: '', fPower: '', fCap: '', fFeat: '', pBrand: '', pModel: '',
  facets: null,   // опції фільтрів за поточним набором товарів
  activeBrand: null, menuSort: 'default', menuFilter: ''
};

let cart = JSON.parse(localStorage.getItem('cart') || '[]');
const save = () => {
  localStorage.setItem('cart', JSON.stringify(cart));
  const n = cart.reduce((a, i) => a + i.qty, 0);
  const el = $('#cartCount');
  if (el) { el.textContent = n; el.parentElement.classList.toggle('has', n > 0); }
};

// Змінні, які потрібні ще до завантаження даних (щоб не було помилок ініціалізації)
let slideIdx = 0, slideTimer = null, ready = false;
let DB = { categories: [], products: [], printParts: [] };
const mounts = [];

/* ====================================================================
   Іконки бокового меню
   ==================================================================== */
const ICONS = {
  puzzle: '<path d="M9 4h3a2 2 0 1 1 4 0h3v4a2 2 0 1 0 0 4v4h-4a2 2 0 1 1-4 0H5v-4a2 2 0 1 0 0-4V4z" transform="translate(0 1)"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.4"/><path d="M10.5 5.5h3"/>',
  glass: '<rect x="6" y="2.5" width="12" height="19" rx="2.4"/><path d="m9 15 5-6M11 16.5l4.5-5.2"/>',
  watch: '<rect x="7" y="7" width="10" height="10" rx="3"/><path d="M9 7l.6-4h4.8L15 7M9 17l.6 4h4.8L15 17M12 10v2.4l1.5 1"/>',
  charger: '<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="m12.8 7-2.3 4h3l-2.3 4"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6" rx="1.6"/><rect x="16.5" y="14" width="4" height="6" rx="1.6"/>',
  car: '<path d="M4 15v-3l2-5h12l2 5v3zM4 15v3h3v-3M17 15v3h3v-3"/><circle cx="8" cy="13" r=".6"/><circle cx="16" cy="13" r=".6"/>',
  cable: '<path d="M7 3v6M12 3v6M17 3v6M5 9h4v5H5zM10 9h4v5h-4zM15 9h4v5h-4zM7 14v7M12 14v7M17 14v7"/>',
  bag: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  tag: '<path d="m3 12 9-9h7a2 2 0 0 1 2 2v7l-9 9z"/><circle cx="16" cy="8" r="1.3"/>'
};
const icon = (k) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ''}</svg>`;

/* ====================================================================
   Кольори варіантів
   ==================================================================== */
const COLOR_DEFS = [
  ['Білий', '#ffffff', 'белый білий white'],
  ['Чорний', '#15171c', 'черный чорний black'],
  ['Червоний', '#e03131', 'красный червоний red'],
  ['Синій', '#1c63d6', 'синий синій blue'],
  ['Темно-синій', '#16264f', 'темно-синий темно-синій navy midnight midnight-blue dark-blue'],
  ['Блакитний', '#5fb7f2', 'голубой блакитний light-blue sky-blue lilac-blue'],
  ['Зелений', '#2f9e55', 'зеленый зелений green'],
  ['Темно-зелений', '#1f5a3a', 'темно-зеленый темно-зелений dark-green pine cyprus forest'],
  ['Жовтий', '#f6c224', 'желтый жовтий yellow'],
  ['Помаранчевий', '#f58220', 'оранжевый помаранчевий orange'],
  ['Рожевий', '#f39ab6', 'розовый рожевий pink'],
  ['Фіолетовий', '#7a52c7', 'фиолетовый фіолетовий purple violet'],
  ['Бузковий', '#b9a3e3', 'сиреневый бузковий lilac lavender dasheen'],
  ['Сірий', '#8a9099', 'серый сірий grey gray'],
  ['Сріблястий', '#c9ced6', 'серебристый сріблястий silver'],
  ['Золотий', '#d6ad3c', 'золотой золотий gold'],
  ['Рожеве золото', '#e3a898', 'rose-gold'],
  ['Коричневий', '#7a4a2d', 'коричневый коричневий brown chocolate'],
  ['Бежевий', '#e2d2b0', 'бежевый бежевий beige sand antique'],
  ['Бордовий', '#7b1f3f', 'бордовый бордовий burgundy plum wine marsala'],
  ['Бірюзовий', '#20b4ac', 'бирюзовый бірюзовий turquoise teal marine'],
  ['М’ятний', '#9fe3c3', 'мятный м\'ятній mint'],
  ['Прозорий', 'clear', 'прозрачный прозорий transparent clear']
];
const CMAP = new Map();
COLOR_DEFS.forEach(([uk, hex, keys]) => {
  CMAP.set(uk.toLowerCase(), { uk, hex });
  keys.split(' ').forEach((k) => {
    CMAP.set(k.replace(/-/g, ' '), { uk, hex });
    CMAP.set(k, { uk, hex });
  });
});

function colorOf(label) {
  const l = String(label || '').toLowerCase().trim();
  const parts = [l, ...l.split('/').map((x) => x.trim()), ...l.split(/[\s/]+/)];
  for (const k of parts) if (CMAP.has(k)) return CMAP.get(k).hex;
  // два слова підряд: «rose gold», «midnight blue»
  const w = l.split(/[\s/]+/);
  for (let i = 0; i < w.length - 1; i++) {
    const k = `${w[i]} ${w[i + 1]}`;
    if (CMAP.has(k)) return CMAP.get(k).hex;
  }
  return '';
}

/* Переклад назв із прайсу (російською) на українську — по словах */
const RU_UK = {};
`чехол чохол|чехла чохла|чехлы чохли|чехлов чохлів|чехлу чохлу|защитное захисне|защитная захисна|защитный захисний|защитные захисні|защитного захисного|
стекло скло|стекла скла|пленка плівка|пленки плівки|пленку плівку|плёнка плівка|гидрогелевая гідрогелева|гидрогелевые гідрогелеві|гидрогелевая гідрогелева|
бронированная броньована|бронированные броньовані|броня броня|кожаный шкіряний|кожаная шкіряна|кожаные шкіряні|кожа шкіра|силиконовый силіконовий|
силиконовая силіконова|силиконовые силіконові|силикон силікон|прозрачный прозорий|прозрачная прозора|прозрачное прозоре|матовый матовий|матовая матова|матовое матове|
глянцевый глянцевий|противоударный протиударний|противоударная протиударна|магнитный магнітний|магнитная магнітна|магнитное магнітне|магнитные магнітні|
с з|и і|или або|карманом кишенею|карман кишеня|карточек карток|визиток візиток|визитки візитки|камеры камери|камеру камеру|камера камера|
зарядное зарядний|зарядный зарядний|устройство пристрій|устройства пристрої|беспроводное бездротовий|беспроводной бездротовий|беспроводная бездротова|
наушники навушники|наушников навушників|наушниках навушниках|ремешок ремінець|ремешки ремінці|ремешка ремінця|ремень ремінь|
подставка підставка|держатель тримач|держатели тримачі|автомобильный автомобільний|автомобильное автомобільне|автомобильная автомобільна|
универсальный універсальний|универсальная універсальна|цветной кольоровий|цветная кольорова|цвет колір|цвета кольори|набор набір|
микрофиброй мікрофіброю|микрофибра мікрофібра|гибкий гнучкий|гибкая гнучка|тонкий тонкий|тонкая тонка|усиленный посилений|усиленная посилена|
экран екран|экрана екрана|экрану екрану|дисплей дисплей|задняя задня|задня задня|накладка накладка|рамкой рамкою|рамка рамка|рамки рамки|без без|
полная повна|полный повний|полное повне|полным повним|клей клей|всей всією|поверхністю поверхнею|поверхність поверхня|
защита захист|защиты захисту|защитой захистом|зарядка зарядка|зарядки зарядки|кабель кабель|шнур шнур|провод дріт|
белый білий|черный чорний|красный червоний|синий синій|голубой блакитний|зеленый зелений|желтый жовтий|оранжевый помаранчевий|розовый рожевий|
фиолетовый фіолетовий|сиреневый бузковий|серый сірий|серебристый сріблястий|серебряный срібний|золотой золотий|коричневый коричневий|бежевий бежевий|
бордовый бордовий|бирюзовый бірюзовий|мятный м’ятній|светло світло|темно темно|салатовый салатовий|лимонный лимонний|малиновый малиновий|
персиковый персиковий|песочный пісочний|лавандовый лавандовий|арбузный кавуновий|черничный чорничний|прозрачный прозорий|разноцветный різнокольоровий|
хаки хакі|кофейный кавовий|шоколадный шоколадний|мраморный мармуровий|градиент градієнт|красочный яскравий|яркий яскравий|ярка яскрава|
мужской чоловічий|женский жіночий|детский дитячий|детская дитяча|детские дитячі|детей дітей|мини міні|большой великий|маленький маленький|
игровой ігровий|игровая ігрова|игровые ігрові|игровой ігровий|игры гри|игра гра|игрушка іграшка|игрушки іграшки|
лампа лампа|фонарь ліхтар|фонарик ліхтарик|ночник нічник|колонка колонка|микрофон мікрофон|мышь миша|клавиатура клавіатура|подарок подарунок|
упаковка упаковка|упаковки упаковки|белая біла|черная чорна|красная червона|синяя синя|зеленая зелена|желтая жовта|розова рожева|серая сіра|
голубая блакитна|фиолетовая фіолетова|коричневая коричнева|золотая золота|серебристая сріблиста|прозрачные прозорі|темный темний|светлый світлий|
темная темна|светлая світла|холодный холодний|теплый теплий|кристалл кристал|жидкий рідкий|жидкие рідкі|жидкая рідка|блестки блискітки|блестящий блискучий|
стразы стрази|стразами стразами|принт принт|рисунком малюнком|рисунок малюнок|рисунки малюнки|узор візерунок|узором візерунком|
бесцветный безбарвний|ударопрочный ударостійкий|ударопрочная ударостійка|ударопрочные ударостійкі|усиленные посилені|усиленными посиленими|углы кути|углами кутами|
беспроводные бездротові|беспроводных бездротових|автодержатель автотримач|накладные накладні|интерактивная інтерактивна|интерактивный інтерактивний|
полимерная полімерна|полимерных полімерних|настольная настільна|настольный настільний|оливковый оливковий|лиловый ліловий|портативное портативне|портативный портативний|
портативная портативна|переходник перехідник|переходников перехідників|часы годинник|радиоуправлении радіокеруванні|телефона телефону|светильник світильник|
шнурок шнурок|шнурков шнурків|пистолет пістолет|фисташковый фісташковий|движения руху|проектор проєктор|карбоновая карбонова|инерционной інерційній|
машинкой машинкою|коралловый кораловий|аппликатор аплікатор|селфи селфі|сенсорный сенсорний|сенсорные сенсорні|накопитель накопичувач|проводная провідна|
сетевой мережевий|мыльными мильними|мыльных мильних|пузырями бульбашками|пузырей бульбашок|петличный петличний|плоттера плотера|воздуха повітря|воздушный повітряний|
аудио аудіо|гидрогелевых гідрогелевих|гидрогелевая гідрогелева|шариках кульках|шарики кульки|орбизах орбізах|орбизы орбізи|кольцо кільце|кольцевая кільцева|кольцевой кільцевий|
увлажнитель зволожувач|увлажнителем зволожувачем|управления керування|подсветкой підсвічуванням|подсветка підсвічування|светодиодная світлодіодна|съемный знімний|
сменный змінний|сменные змінні|лодка човен|сливовый сливовий|ментоловый ментоловий|настенный настінний|настенная настінна|электрическая електрична|электрический електричний|
электрической електричної|электронный електронний|водяным водяним|водяной водяний|водный водний|охлаждением охолодженням|охлаждающий охолоджувальний|охлаждающая охолоджувальна|
памяти пам’яті|подставкой підставкою|пылесос пилосос|волос волосся|аккумулятор акумулятор|аккумуляторный акумуляторний|аккумуляторные акумуляторні|развивающая розвивальна|
видеорегистратор відеореєстратор|штатива штатива|широкий широкий|широкая широка|металлическое металеве|крепление кріплення|креплениями кріпленнями|под під|автомобиля автомобіля|
массажер масажер|ловушка пастка|насекомых комах|самолет літак|самолета літака|поклейки наклеювання|коврик килимок|очистки очищення|гаджетов гаджетів|двумя двома|солнечная сонячна|солнечной сонячній|
серебряная срібна|серия серія|скрытых прихованих|черно чорно|расходник розхідник|зубная зубна|зубной зубної|щетка щітка|щетки щітки|рисования малювання|дюймов дюймів|удлинитель подовжувач|
отверстий отворів|видеонаблюдения відеоспостереження|лазерная лазерна|держателем тримачем|питания живлення|охлаждающий охолоджувальний|мобильного мобільного|змей змій|автовизитка автовізитка|
термогигрометр термогігрометр|зеркало дзеркало|узкая вузька|карабином карабіном|подголовник підголівник|подголовника підголівника|мышки миші|стабилизатор стабілізатор|гарнитура гарнітура|
электробритва електробритва|разборным розбірним|чехле чохлі|уникальный унікальний|пластиковая пластикова|пластиковый пластиковий|пленок плівок|набором набором|перчатки рукавички|
вязаная в’язана|отверток викруток|встроенный вбудований|встроенной вбудованій|белое біле|винтовка гвинтівка|фитнес фітнес|сиденья сидіння|сиденье сидіння|обучающая навчальна|
рация рація|экшн екшн|шеи шиї|зажимом затискачем|напольная підлогова|угловая кутова|солнцезащитный сонцезахисний|солнцезащитная сонцезахисна|со зі|стальной сталевий|
пропеллером пропелером|заднего заднього|вида виду|амфибия амфібія|багажный багажний|лампой лампою|картридер картрідер|корпуса корпусу|запястья зап’ястя|гейминга геймінгу|
модульный модульний|заваривания заварювання|выпрямитель випрямляч|триммер тример|восьмиколесный восьмиколісний|круглая кругла|хирургическая хірургічна|слойная шарова|фиксатором фіксатором|
отрицательной негативною|ионизацией іонізацією|микрофона мікрофона|заказ замовлення|антискользящий протиковзкий|смартфонов смартфонів|смартфона смартфона|преобразователем перетворювачем|
картонная картонна|освежитель освіжувач|водонепроницаемый водонепроникний|водонепроницаемая водонепроникна|ручной ручний|переднего переднього|плеч плечей|погружной занурювальний|
козырек козирок|присоске присосці|игрушечный іграшковий|антистресс антистрес|звуковым звуковим|эффектом ефектом|музыкальная музична|складная складна|складной складний|мельница млинок|
перца перцю|специй спецій|стикеры стікери|беруши беруші|зонтик парасолька|удаления видалення|катышков катишків|ногтей нігтів|сублимации сублімації|автомобильные автомобільні|
животных тварин|веревкой мотузкою|лента стрічка|клейкая клейка|обложка обкладинка|сигнальная сигнальна|вибросигнализация вібросигналізація|соковыжималка соковижималка|мойки мийки|
триногой триногою|мишень мішень|мышц м’язів|ирригатор іригатор|полости порожнини|рта рота|кофеварка кавоварка|насадки насадки|электрочайник електрочайник|женская жіноча|повязка пов’язка|
подложка підкладка|обогреватель обігрівач|плетенный плетений|динамиком динаміком|ночником нічником|внедорожник позашляховик|скалолаз скелелаз|батарее батареї|видеодомофон відеодомофон|
напитков напоїв|электретный електретний|всенаправленный всенаправлений|поясницы попереку|перкуссионный перкусійний|педикюра педикюру|проекционная проєкційна|крюк гак|вешалка вішак|
пудровый пудровий|компаньон компаньйон|пулемет кулемет|насадкой насадкою|диффузором дифузором|расческа гребінець|многофункциональное багатофункціональне|домашнего домашнього|ухода догляду|
кожей шкірою|лица обличчя|магитное магнітне|велосипедный велосипедній|спасательный рятувальний|конденсаторный конденсаторний|кардиоидный кардіоїдний|мусора сміття|подстаканник підстаканник|
дисплеем дисплеєм|лобовое лобове|из з|птица птах|грузовик вантажівка|боди боді|пусковое пускове|контроллер контролер|экскаватор екскаватор|разветвителем розгалужувачем|прикуривателя прикурювача|
порта порту|соты стільники|управление керування|пультом пультом|
космические космічні|коты коти|котенок кошеня|украинский український|влюбленные закохані|випуклые опуклі|капибары капібари|сердца серця|викторианская вікторіанська|нежность ніжність|
нежностях ніжностях|нравиться подобається|удачи удачі|плетение плетіння|
сзу мзп|бзу бзп|азу азп|зу зп|машины машини|микрофоном мікрофоном|колонкой колонкою|универсальные універсальні|уникальный унікальний|бесцветная безбарвна|бесцветное безбарвне|бежевый бежевий|гидрогелевой гідрогелевої`
  .replace(/\n/g, '|').split('|').forEach((pair) => {
    const [ru, uk] = pair.trim().split(' ');
    if (ru && uk) RU_UK[ru] = uk;
  });
const RU_WORD = /[А-Яа-яЁёІіЇїЄє]+/g;
function toUk(str) {
  return String(str || '').replace(RU_WORD, (w) => {
    const u = RU_UK[w.toLowerCase()];
    if (!u) return w;
    if (w === w.toUpperCase() && w.length > 1) return u.toUpperCase();
    return w[0] === w[0].toLowerCase() ? u : u[0].toUpperCase() + u.slice(1);
  });
}
const ukLabel = toUk;

/* ====================================================================
   Завантаження даних
   ==================================================================== */
async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url);
  return res.json();
}

// Формат: data/index.json + data/products-N.json (компактні рядки).
// Рядок: [id, name, brand, sku, category, price, oldPrice, img, available, firstSeenDay, restockDay]
// Один товар. Переклад (u) і рядок пошуку (s) рахуються лише при першому зверненні.
// Клас замість Object.setPrototypeOf на 150 тис. обʼєктів — так сторінка стартує значно швидше.
// Акційні ціни Mobil Svit: точна назва серії перед моделлю телефону.
import { defaultPrice } from './catalog/store-prices.js?v=endorphone-cases';
import { endorphoneName, endorphoneSupplementRows, endorphoneVariant } from './catalog/endorphone.js';
const edits = await fetch(new URL('../../store-editor.json', import.meta.url), {cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
POSTERS.splice(0, POSTERS.length, ...readBanners(POSTERS, edits));
Object.assign(SHOP, edits.shop || {});
for (const block of INFO) Object.assign(block, edits.info?.[block.id] || {});
const productEdits = edits.products || {};
const hiddenProduct = row => productEdits[row[0]]?.hidden === true;
class Product {
  constructor(r, base, categories) {
    const detail = productEdits[r[0]] || {};
    const id = String(r[0]), brand = r[2];
    const variant = endorphoneVariant(id, brand);
    const category = variant && categories?.get(r[4]);
    const model = category?.name?.replace(/\s+/g, ' ').trim();
    const phoneBrand = category && categories.get(category.parentId)?.name?.replace('Huawei / Honor', 'Huawei');
    const name = detail.name || (variant ? endorphoneName(r[1], model, phoneBrand) : r[1]);
    let sku = String(r[3] || '');
    if (sku.includes('<')) sku = sku.replace(/<.*$/s, '');
    this.id = id;
    this.name = name;
    this.brand = brand;
    this.sku = sku || (variant ? id : '');
    this.material = variant?.label;
    this.category = r[4];
    Object.assign(this, defaultPrice(r));
    const override = edits.prices?.[id];
    if (override && Number.isFinite(override.price)) {
      this.price = override.price;
      this.oldPrice = override.oldPrice || 0;
    }
    this.img = r[7] && !/^https?:/.test(r[7]) ? base + r[7] : r[7];
    this.img = detail.image || this.img;
    this.description = detail.description || "";
    this.available = detail.available ?? (r[8] === 1);
    this.fs = r[9] || 0;
    this.ra = r[10] || 0;
    this.o = r[12];   // порядок у повному списку (для злиття основного набору й itsPrint)
    this.br = cleanBrand(brand, name);
    this.n = parseInt(id, 10) || 0;
    const u = id.indexOf('_');
    this.k = variant?.group || (u > 0 ? id.slice(0, u) : id);
  }
  get u() { return (this._u ??= toUk(this.name)); }
  get orderName() { return this.material ? `${this.u} — ${this.material}` : this.u; }
  get s() { return (this._s ??= `${this.name} ${this.u} ${this.br} ${this.sku} ${this.material || ''}`.toLowerCase()); }
}

async function loadDB() {
  try {
    const supplementPromise = getJSON('assets/data/endorphone-huawei.json').catch(() => null);
    const idx = await getJSON('data/index.json');
    const base = idx.imgBase || '';
    const chunks = await Promise.all(idx.parts.map(f => getJSON('data/' + f)));
    const supplement = await supplementPromise;
    const categories = new Map(idx.categories.map(category => [category.id, category]));
    const products = [];
    if (supplement) {
      if (!categories.has('8888811')) {
        categories.set('8888811', { id: '8888811', name: 'Huawei', parentId: categories.has('5044') ? '5044' : '29101' });
      }
      for (const [model, name] of Object.entries(supplement.categories)) {
        const id = '99999' + model;
        if (!categories.has(id)) categories.set(id, { id, name, parentId: '8888811' });
      }
      const knownIds = new Set();
      for (const rows of chunks) for (const row of rows) {
        if (row[2] === 'EndorPhone') knownIds.add(row[0]);
      }
      chunks.push(endorphoneSupplementRows(supplement).filter(row => !knownIds.has(row[0])));
    }

    for (const ch of chunks) {
      for (const row of ch) {
        if (!hiddenProduct(row)) products.push(new Product(row, base, categories));
      }
    }

    for (const row of Object.values(edits.custom || {})) {
      if (!hiddenProduct(row)) products.push(new Product(row, base, categories));
    }

    return {
      categories: [...categories.values()],
      categoryIndex: categories,
      endorphoneModels: Object.values(supplement?.categories || {}),
      products: products.filter(p => Number.isFinite(p.price) && p.price > 0),
      updated: idx.updated,
      base,
      printParts: idx.printParts || [],
      printSummary: idx.printSummary || null,
    };
  } catch {
    // Каталог не завантажився: показуємо порожній стан.
  }
  return { categories: [], products: [], printParts: [] };
}


/* ====================================================================
   Верстка-каркас, що не залежить від даних (щоб сторінка не була порожньою)
   ==================================================================== */
const posterImgs = POSTERS.map(() => []);
buildSlider();
buildBrandStrip();
mountCatalog($('#heroCat'), 'overlay');
mountCatalog($('#catDrop'), 'inline');
$('#newGrid').innerHTML = skeletons(10);

DB = await loadDB();
if (DB.endorphoneModels?.length) {
  const menu = (window.MODELS_MENU ||= {});
  const groups = (menu['Huawei / Honor'] ||= []);
  const key = name => name.toLowerCase().replace(/^(?:huawei|honor)\s+/, '').replace(/\s+/g, ' ').trim();
  const existing = new Set(groups.flatMap(group => group.models.map(key)));
  const added = DB.endorphoneModels.filter(model => !existing.has(key(model)));
  if (added.length) groups.push({ title: 'ДОДАТКОВІ МОДЕЛІ', models: added.sort((a, b) => a.localeCompare(b, 'uk')) });
}

const itsellModels = installItsellModels(window.MODELS_MENU ||= {}, DB.categories);

/* ====================================================================
   Індекси
   ==================================================================== */
const byId = new Map(), kids = new Map(), groupIndex = new Map();
const ownA = new Map(), ownN = new Map(), ownR = new Map();   // за категоріями: в наявності / новинки / надходження
const brandCnt = new Map(), catBrand = new Map();

const inc = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
const isNewP = (p) => p.fs > 0 && DAY - p.fs <= NEW_DAYS;
const isArrP = (p) => p.ra > 0 && DAY - p.ra <= ARRIVAL_DAYS;

function cleanBrand(b, name) {
  let v = String(b || '');
  if (v.includes('<')) v = v.replace(/<.*$/s, '');
  v = v.trim();
  if (!v || /^\d+$/.test(v)) return /itsprint/i.test(name || '') ? 'itsPrint' : '';
  return v;
}

let realNew = 0;

// Підрахунки по категоріях / брендах. Викликається для всього списку (і ще раз після підвантаження itsPrint).
function countAll(list) {
  [ownA, ownN, ownR, brandCnt, catBrand].forEach((m) => m.clear());
  realNew = 0;
  list.forEach((p) => {
    if (p.available) {
      inc(ownA, p.category);
      if (p.br) {
        inc(brandCnt, p.br);
        let m = catBrand.get(p.category);
        if (!m) catBrand.set(p.category, (m = new Map()));
        inc(m, p.br);
      }
    }
    if (p.available && isNewP(p)) { inc(ownN, p.category); realNew++; }
    if (p.available && isArrP(p)) inc(ownR, p.category);
  });
}
function rebuildGroups(list) {
  groupIndex.clear();
  list.forEach((p) => {
    if (p.k === p.id) return;
    const arr = groupIndex.get(p.k);
    arr ? arr.push(p) : groupIndex.set(p.k, [p]);
  });
}

DB.products.forEach((p) => byId.set(p.id, p));
rebuildGroups(DB.products);
countAll(DB.products);

// Чохли itsPrint підвантажуються у фоні після першого показу сторінки; до того додаємо їхні підсумки,
// щоб лічильники в меню були такими самими, як після повного завантаження.
if (DB.printSummary) {
  const S = DB.printSummary;
  Object.entries(S.ownA).forEach(([c, n]) => inc(ownA, c, n));
  Object.entries(S.brand).forEach(([b, n]) => inc(brandCnt, b, n));
  Object.entries(S.catBrand).forEach(([c, m]) => {
    let t = catBrand.get(c);
    if (!t) catBrand.set(c, (t = new Map()));
    Object.entries(m).forEach(([b, n]) => inc(t, b, n));
  });
}

let printDone = !DB.printParts.length;
let printPromise = null;
const ensurePrint = () => (printPromise ||= loadPrint());
const whenFull = (fn) => (printDone ? fn() : ensurePrint().then(fn));
// Телефон: для вибраної моделі не вантажимо принти (економія пам'яті)
const lite = matchMedia('(max-width:768px)').matches;

function mergeProducts(add) {
  const a = DB.products, out = new Array(a.length + add.length);
  let i = 0, j = 0, k = 0;
  while (i < a.length && j < add.length) out[k++] = a[i].o <= add[j].o ? a[i++] : add[j++];
  while (i < a.length) out[k++] = a[i++];
  while (j < add.length) out[k++] = add[j++];
  DB.products = out;
  add.forEach((p) => byId.set(p.id, p));
  rebuildGroups(out);
  countAll(out);
  freshCache = null;
}

function loadPrint() {
  return (async () => {
    let chunks = null;
    for (let t = 0; t < 3 && !chunks; t++) {
      try { chunks = await Promise.all(DB.printParts.map((f) => getJSON('data/' + f))); }
      catch { await new Promise((r) => setTimeout(r, 1500 * (t + 1))); }
    }
    if (chunks) {
      const add = [];
      for (const ch of chunks) for (let n = 0; n < ch.length; n++) if (!hiddenProduct(ch[n])) add.push(new Product(ch[n], DB.base, DB.categoryIndex));
      mergeProducts(add);
    }
    printDone = true;
    if (lite) renderRecent();
  })();
}

DB.categories.forEach((c) => { c.name = toUk(c.name); });   // назви категорій із прайсу теж українською
const catById = new Map(DB.categories.map((c) => [c.id, c]));
DB.categories.forEach((c) => {
  if (c.parentId) kids.set(c.parentId, [...(kids.get(c.parentId) || []), c.id]);
});

const branchCache = new Map();
const branch = (id) => {
  let r = branchCache.get(id);
  if (!r) branchCache.set(id, (r = [id, ...(kids.get(id) || []).flatMap(branch)]));
  return r;
};
const sumBranch = (map, id) => branch(id).reduce((a, i) => a + (map.get(i) || 0), 0);
const depth = (c) => {
  let d = 0, cur = c;
  while (cur && cur.parentId && catById.get(cur.parentId)) { cur = catById.get(cur.parentId); d++; }
  return d;
};

if ($('#cat')) {
  const opts = DB.categories
    .map((c) => ({ id: c.id, name: c.name, d: depth(c), cnt: sumBranch(ownA, c.id) }))
    .filter((c) => c.cnt > 0 && c.d < 2);
  $('#cat').insertAdjacentHTML('beforeend', opts
    .map((c) => `<option value="${esc(c.id)}">${'— '.repeat(c.d)}${esc(c.name)} (${c.cnt})</option>`).join(''));
}
if ($('#sort') && !$('#sort').querySelector('option[value="cat"]')) {
  $('#sort').insertAdjacentHTML('beforeend', '<option value="cat">За категорією</option>');
}

/* ====================================================================
   Матчер моделей (для вибору моделі в меню брендів)
   ==================================================================== */
// <matcher>
const VARIANTS = new Set(['pro', 'max', 'plus', 'ultra', 'lite', 'fe', 'mini', 'air', 'neo', 'gt', 'se', 'fiveg', 'fourg', 'threeg', 'edge', 'turbo', 'speed', 'power', 'prime', 'core', 'go', 'nfc']);
const BRAND_WORDS = new Set(['apple', 'samsung', 'galaxy', 'xiaomi', 'iphone', 'redmi', 'poco', 'motorola', 'google', 'oppo', 'realme', 'huawei', 'honor', 'tecno', 'infinix', 'oneplus']);

function tokens(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\(\s*\d+[.,]\d+(?:\s*\/\s*\d+[.,]\d+)?\s*["”'′″]*\s*\)/g, ' ')
    .replace(/\b([345])\s?g\b/g, (_, n) => ` ${['', '', '', 'threeg', 'fourg', 'fiveg'][n]} `)
    .replace(/\+/g, ' plus ')
    .replace(/[\/,;]+/g, ' | ')
    .replace(/([a-zа-яіїєґ])(\d)/g, '$1 $2')
    .replace(/(\d)([a-zа-яіїєґ])/g, '$1 $2')
    .replace(/[^a-zа-яіїєґ0-9|]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

const targetCache = new WeakMap();
function target(p) {
  let t = targetCache.get(p);
  if (!t) {
    const n = p.name || '';
    const i = p.material ? n.lastIndexOf(' для ') : n.search(/\sдля\s/i);
    t = tokens(i >= 0 ? n.slice(i + 5) : n);
    targetCache.set(p, t);
  }
  return t;
}

function buildBranchObj(w) {
  let k = 0;
  while (k < w.length - 1 && BRAND_WORDS.has(w[k])) k++;
  const s = k ? w.slice(k) : [];
  const num = [...w].reverse().find((x) => /^\d+$/.test(x)) || '';
  const key = w.reduce((a, b) => (b.length > a.length ? b : a), '');
  return { w, s, set: new Set(w), key, num };
}

function parseModelBranches(raw) {
  const cleaned = String(raw || '').replace(/\(\s*\d+[.,]\d+(?:\s*\/\s*\d+[.,]\d+)?\s*["”'′″]*\s*\)/g, ' ');
  const parts = cleaned.split('/').map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return [buildBranchObj([])];
  if (parts.length === 1) {
    return [buildBranchObj(tokens(parts[0]).filter((x) => x !== '|'))];
  }

  const firstToks = tokens(parts[0]).filter((x) => x !== '|');
  let bIdx = 0;
  while (bIdx < firstToks.length - 1 && BRAND_WORDS.has(firstToks[bIdx])) bIdx++;
  const leadingBrands = firstToks.slice(0, bIdx);

  const lastToks = tokens(parts[parts.length - 1]).filter((x) => x !== '|');
  const trailingVariants = [];
  for (let i = lastToks.length - 1; i >= 0; i--) {
    const t = lastToks[i];
    if (VARIANTS.has(t) && t !== 'fourg' && t !== 'fiveg' && t !== 'threeg') {
      trailingVariants.unshift(t);
    } else {
      break;
    }
  }

  const coreWithoutVariant = [...firstToks];
  while (
    coreWithoutVariant.length > bIdx + 1 &&
    (VARIANTS.has(coreWithoutVariant[coreWithoutVariant.length - 1]) ||
      (coreWithoutVariant[coreWithoutVariant.length - 1].length === 1 && /^[a-z]$/.test(coreWithoutVariant[coreWithoutVariant.length - 1])))
  ) {
    coreWithoutVariant.pop();
  }

  const coreWithoutNum = [...coreWithoutVariant];
  if (coreWithoutNum.length > bIdx && /^\d+$/.test(coreWithoutNum[coreWithoutNum.length - 1])) {
    coreWithoutNum.pop();
  }

  const rawBranches = [];
  parts.forEach((part, idx) => {
    const pt = tokens(part).filter((x) => x !== '|');
    if (!pt.length) return;
    if (idx === 0) {
      if (trailingVariants.length && !trailingVariants.some((tv) => pt.includes(tv))) {
        rawBranches.push([...pt, ...trailingVariants]);
      } else {
        rawBranches.push(pt);
      }
    } else if (pt.every((t) => VARIANTS.has(t) || (t.length === 1 && /^[a-z]$/.test(t)))) {
      rawBranches.push([...coreWithoutVariant, ...pt]);
    } else if (/^\d/.test(pt[0])) {
      rawBranches.push([...coreWithoutNum, ...pt]);
    } else if (leadingBrands.length && !BRAND_WORDS.has(pt[0])) {
      rawBranches.push([...leadingBrands, ...pt]);
    } else {
      rawBranches.push(pt);
    }
  });

  for (const b of [...rawBranches]) {
    const noG = b.filter((t) => t !== 'fourg' && t !== 'fiveg' && t !== 'threeg');
    if (noG.length < b.length && noG.length >= 2) {
      rawBranches.push(noG);
    }
  }

  const seen = new Set();
  const out = [];
  for (const b of rawBranches) {
    const k = b.join(' ');
    if (b.length && !seen.has(k)) {
      seen.add(k);
      out.push(buildBranchObj(b));
    }
  }
  return out.length ? out : [buildBranchObj([])];
}

function parseModel(raw) {
  const branches = parseModelBranches(raw);
  const primary = branches[0];
  const allW = branches.flatMap((b) => b.w);
  return {
    w: primary.w,
    s: primary.s,
    set: new Set(allW),
    key: primary.key,
    branches
  };
}

function matchesBranch(pw, m, strict) {
  const run = (qw, needStart) => {
    if (!qw.length) return false;
    for (let i = 0; i + qw.length <= pw.length; i++) {
      if (needStart && i > 0 && pw[i - 1] !== '|') continue;
      let ok = true;
      for (let j = 0; j < qw.length; j++) if (pw[i + j] !== qw[j]) { ok = false; break; }
      if (!ok) continue;
      const nx = pw[i + qw.length];
      if (nx === undefined || nx === '|' || m.set.has(nx)) return true;
      if (/^\d/.test(nx)) continue;
      if (strict && (VARIANTS.has(nx) || (nx.length === 1 && /[a-z]/.test(nx)))) continue;
      return true;
    }
    return false;
  };
  return run(m.w, false) || (m.s.length > 0 && run(m.s, true));
}

function matchesModel(p, m, strict) {
  const pw = target(p);
  const branches = m.branches || [m];
  return branches.some((b) => matchesBranch(pw, b, strict));
}
// </matcher>

const TYPES = [
  ['cases', 'Чохли', /чех[о]л|чохол|бампер|накладк|книжк/i],
  ['glass', 'Захисне скло', /скл[оа]|стекл/i],
  ['film', 'Плівки', /плівк|пленк/i],
  ['cables', 'Кабелі та зарядки', /кабел|заряд|адаптер|шнур|usb|lightning|type-c/i],
  ['other', 'Інше', /./]
];
const typeOf = (p) => (p._t ??= TYPES.find(([, , re]) => re.test(p.name || ''))[0]);
const typeLabel = (k) => TYPES.find((t) => t[0] === k)[1];
const typeIdx = (p) => TYPES.findIndex((t) => t[0] === typeOf(p));
// Кількість карток (груп) за типами + загальна кількість для вкладки «Усі»
function countTypes(r) {
  const ks = {}, all = new Set();
  r.forEach((p) => { (ks[typeOf(p)] ||= new Set()).add(p.k); all.add(p.k); });
  st.typeAll = all.size;
  return Object.fromEntries(Object.entries(ks).map(([k, s]) => [k, s.size]));
}

/* ====================================================================
   Фільтри за категорією: колір, бренд, тип, розʼєми, довжина, потужність…
   Атрибути витягуються з назви товару (у прайсі немає окремих полів).
   ==================================================================== */
const BOOK_RE = /книжк|\bbook\b|\bflip\b|гаманець|гаманец|wallet/i;
const CASE_FORMS = [
  ['Книжка', BOOK_RE],
  ['Накладка (задня панель)', (n) => !BOOK_RE.test(n) && /чех|чохол|бампер|накладк|case|cover/i.test(n)],
  ['Протиударний', /ударопроч|противоудар|протиудар|camshield|army|defender|armor|armour|shockproof|rugged/i],
  ['З MagSafe / Magnetic', /magnetic|magsafe|магнит|магніт/i],
  ['Силіконовий', /силикон|силікон|silicone|liquid/i],
  ['Прозорий', /прозрач|прозор|transparent|\bclear\b|space case/i],
  ['Ультратонкий', /ультратонк|ultra ?thin|\bslim\b/i],
  ['З кишенею для карток', /карман|кишен|визитк|візитк|card ?holder|картхолд/i],
  ['Блискітки / Стрази', /блест|стразы|стрази|глиттер|glitter|shining/i],
  ['З принтом', /itsprint|принт|\bprint\b/i]
];
const GLASS_FORMS = [
  ['9D / 11D / повне покриття', /\b9d\b|\b10d\b|\b11d\b|\b5d\b|full.?glue|full.?cover|повн/i],
  ['Кераміка', /ceramic|керам/i],
  ['Полімерна плівка', /полимер|полімер|polymer/i],
  ['PET плівка', /\bpet\b/i],
  ['Гідрогель', /гидрогел|гідрогел|hydrogel/i],
  ['Матова', /мат pro|matte|антиотпечат|anti.?glare|матове|матова/i],
  ['Прозора', /прозрач|прозор|transparent|\bclear\b/i],
  ['На камеру', /камер|camera.?lens|lens.?protect/i],
  ['Приватність (Privacy)', /privacy|антишпион|антишпигун/i]
];
const CABLE_FORMS = [
  ['Дата-кабель', /дата.?кабел|data.?cable|кабель/i],
  ['Магнітний', /магнит|магніт|magnetic/i],
  ['Силіконовий', /силикон|силікон|silicone/i],
  ['Плоский', /плоск|flat/i],
  ['Спіральний', /спірал|спирал|coiled|spring/i],
  ['З підсвіткою', /подсвет|підсвіт|lighting|led/i]
];
const CHARGER_FORMS = [
  ['Мережевий (СЗУ)', /\bсзу\b|wall.?charger|network|мереж/i],
  ['Автомобільний (АЗУ)', /\bазу\b|car.?charger|автомобільн|автомобильн/i],
  ['Бездротовий', /беспровод|бездрот|wireless|\bbi\b|magsafe.?charg/i],
  ['З кабелем у комплекті', /\+ ?кабел|with cable|\+ cable/i]
];
const PB_FORMS = [
  ['З бездротовою зарядкою', /с бзу|з бзу|бездрот|беспровод|wireless|magsafe/i],
  ['Магнітний / MagSafe', /magsafe|магнит|магніт|magnetic/i],
  ['Сонячна панель', /solar|соняч|солнеч/i],
  ['З ліхтариком', /фонар|ліхтар|lighting|flashlight/i],
  ['З вбудованим кабелем', /with cable|вбудован|встроен|cable/i]
];
const FORM_SETS = {
  cases: CASE_FORMS,
  glass: GLASS_FORMS,
  film: GLASS_FORMS,
  cables: CABLE_FORMS
};
const FORM_ORDER = [...new Set([
  ...CASE_FORMS, ...GLASS_FORMS, ...CABLE_FORMS, ...CHARGER_FORMS, ...PB_FORMS
].map((f) => f[0]))];

function formsOf(p) {
  if (p._fm) return p._fm;
  const n = p.name || '';
  const t = typeOf(p);
  let rules = FORM_SETS[t] || [];
  if (t === 'cables') {
    if (/power ?bank|повербанк|павербанк|портативн/i.test(n)) rules = PB_FORMS;
    else if (/\bсзу\b|\bазу\b|charger|зарядн(?!.*кабел)/i.test(n) && !/дата.?кабел/i.test(n)) rules = CHARGER_FORMS;
  }
  p._fm = rules.filter(([, x]) => (typeof x === 'function' ? x(n) : x.test(n))).map((f) => f[0]);
  return p._fm;
}

function connsOf(p) {
  if (p._cn) return p._cn;
  const n = p.name || '';
  const out = [];
  const add = (v) => { if (!out.includes(v)) out.push(v); };
  if (/type-?c\s*to\s*type-?c|usb-?c\s*to\s*usb-?c|c to c/i.test(n)) add('Type-C → Type-C');
  if (/type-?c\s*to\s*lightning|usb-?c\s*to\s*lightning/i.test(n)) add('Type-C → Lightning');
  if (/usb\s*to\s*type-?c|usb-?a\s*to\s*(type-?c|usb-?c)/i.test(n)) add('USB-A → Type-C');
  if (/usb\s*to\s*lightning/i.test(n)) add('USB-A → Lightning');
  if (/usb\s*to\s*micro|micro.?usb/i.test(n)) add('USB-A → MicroUSB');
  if (/lightning/i.test(n) && !out.some((x) => /Lightning/.test(x))) add('Lightning');
  if (/type-?c|usb-?c/i.test(n) && !out.some((x) => /Type-C/.test(x))) add('Type-C');
  if (/micro.?usb/i.test(n) && !out.some((x) => /MicroUSB/.test(x))) add('MicroUSB');
  if (/\baux\b|3\.5/i.test(n)) add('AUX 3.5 мм');
  return (p._cn = out);
}

function lensOf(p) {
  if (p._ln) return p._ln;
  const n = p.name || '';
  const m = n.match(/(\d+(?:[.,]\d+)?)\s*m\b/i) || n.match(/\((\d+(?:[.,]\d+)?)\s*m\)/i);
  if (!m) return (p._ln = []);
  const v = parseFloat(String(m[1]).replace(',', '.'));
  if (v <= 0.5) return (p._ln = ['до 0,5 м']);
  if (v <= 1.1) return (p._ln = ['1 м']);
  if (v <= 2.1) return (p._ln = ['2 м']);
  return (p._ln = ['3 м і більше']);
}

function powerOf(p) {
  if (p._pw) return p._pw;
  const n = p.name || '';
  const out = [];
  const add = (v) => { if (!out.includes(v)) out.push(v); };
  const watts = [...n.matchAll(/(\d+(?:[.,]\d+)?)\s*w\b/gi)].map((x) => parseFloat(x[1].replace(',', '.')));
  const maxW = watts.length ? Math.max(...watts) : 0;
  if (maxW) {
    if (maxW <= 18) add('до 18W');
    else if (maxW <= 30) add('20–30W');
    else if (maxW <= 45) add('35–45W');
    else if (maxW <= 65) add('60–65W');
    else add('67W+');
  }
  if (/\bqc\s*3/i.test(n)) add('QC 3.0');
  if (/\bpd\b|power.?delivery/i.test(n)) add('Power Delivery (PD)');
  if (/\b20w\b|\b25w\b|\b30w\b|\b45w\b|\b65w\b|\b100w\b/i.test(n) && !maxW) {
    /* already covered by watts */
  }
  return (p._pw = out);
}

function capOf(p) {
  if (p._cp) return p._cp;
  const n = p.name || '';
  const m = n.match(/(\d{4,6})\s*mAh/i);
  if (!m) return (p._cp = []);
  const mah = +m[1];
  if (mah < 5000) return (p._cp = ['до 4999 mAh']);
  if (mah < 10000) return (p._cp = ['5 000 – 9 999 mAh']);
  if (mah < 20000) return (p._cp = ['10 000 – 19 999 mAh']);
  if (mah < 30000) return (p._cp = ['20 000 – 29 999 mAh']);
  return (p._cp = ['30 000+ mAh']);
}

function featsOf(p) {
  if (p._ft) return p._ft;
  const n = p.name || '';
  const rules = [
    ['MagSafe / Magnetic', /magsafe|magnetic|магнитн|магнітн/i],
    ['Бездротова зарядка', /беспровод|бездрот|wireless|\bбзу\b|\bbi\b/i],
    ['Швидка зарядка', /qc\s*3|pd\d|fast.?charg|швидк|быстр/i],
    ['Протиударний', /ударопроч|противоудар|протиудар|shockproof|rugged|armor/i],
    ['З підставкою', /kickstand|підставк|подставк|stand/i],
    ['З кільцем', /ring|кільц|кольц/i],
    ['Вбудований кабель', /with cable|\+ ?кабел|вбудован|встроен/i],
    ['Гаманець / картки', /wallet|гаманець|card.?holder|кишен|карман/i]
  ];
  return (p._ft = rules.filter(([, re]) => re.test(n)).map(([l]) => l));
}

const canonColor = (w) => CMAP.get(String(w).toLowerCase().replace(/-/g, ' ').trim())?.uk
  || CMAP.get(String(w).toLowerCase().trim())?.uk || '';
function colorsOf(p) {
  if (p._cl) return p._cl;
  const out = [];
  const add = (c) => { if (c && !out.includes(c)) out.push(c); };
  const t = String(p.name || '').toLowerCase().split(/[\s/,]+/).filter(Boolean).slice(-4);
  for (let i = 0; i < t.length; i++) {
    const two = i + 1 < t.length ? canonColor(`${t[i]} ${t[i + 1]}`) : '';
    if (two) { add(two); i++; continue; }
    add(canonColor(t[i]));
  }
  if (!out.length && Array.isArray(p.colors)) p.colors.forEach((c) => add(canonColor(c)));
  return (p._cl = out);
}
const colorHex = (uk) => COLOR_DEFS.find((c) => c[0] === uk)?.[1] || '';

/* types: для яких типів показувати фасет; null = завжди */
const FACETS = {
  brand: { st: 'fBrand', label: 'Бренд', get: (p) => (p.br ? [p.br] : []), types: null },
  color: { st: 'fColor', label: 'Колір', get: colorsOf, types: null },
  form:  { st: 'fForm',  label: 'Тип', get: formsOf, types: null, order: FORM_ORDER },
  conn:  { st: 'fConn',  label: 'Розʼєми', get: connsOf, types: ['cables'] },
  len:   { st: 'fLen',   label: 'Довжина', get: lensOf, types: ['cables'] },
  power: { st: 'fPower', label: 'Потужність', get: powerOf, types: ['cables', 'other'] },
  cap:   { st: 'fCap',   label: 'Ємність', get: capOf, types: ['cables', 'other'] },
  feat:  { st: 'fFeat',  label: 'Особливості', get: featsOf, types: null }
};
const facetKeys = Object.keys(FACETS);
const FACET_RESET = () => {
  st.fBrand = ''; st.fColor = ''; st.fForm = '';
  st.fConn = ''; st.fLen = ''; st.fPower = ''; st.fCap = ''; st.fFeat = '';
};

function facetAllowed(key) {
  const t = FACETS[key].types;
  if (!t) return true;
  if (st.type && t.includes(st.type)) return true;
  // без вибраного type — показуємо, якщо в наборі є релевантні товари
  return !st.type;
}

function applyFacets(base) {
  const opts = {};
  const activeKeys = facetKeys.filter(facetAllowed);
  for (const key of facetKeys) {
    if (!activeKeys.includes(key)) {
      opts[key] = [];
      if (st[FACETS[key].st]) st[FACETS[key].st] = '';
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    for (const key of activeKeys) {
      const F = FACETS[key];
      const m = new Map();
      for (const p of base) {
        if (!activeKeys.every((o) => o === key || !st[FACETS[o].st] || FACETS[o].get(p).includes(st[FACETS[o].st]))) continue;
        for (const v of F.get(p)) {
          let s = m.get(v);
          if (!s) m.set(v, (s = new Set()));
          s.add(p.k);
        }
      }
      let arr = [...m].map(([v, s]) => [v, s.size]);
      if (F.order) arr.sort((a, b) => {
        const ia = F.order.indexOf(a[0]), ib = F.order.indexOf(b[0]);
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || b[1] - a[1];
      });
      else arr.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'uk'));
      opts[key] = arr;
      if (st[F.st] && !m.has(st[F.st])) st[F.st] = '';
    }
  }
  st.facets = opts;
  return base.filter((p) => activeKeys.every((k) => !st[FACETS[k].st] || FACETS[k].get(p).includes(st[FACETS[k].st])));
}

function modelProducts(base, raw, allowFallback = true) {
  const entry = itsellModels.get(raw);
  if (entry && !entry.existing) {
    // Use the supplier's compatibility category even when a product title is abbreviated.
    const brands = entry.brand === 'Huawei / Honor' ? ['huawei', 'honor'] : [entry.brand.toLowerCase()];
    const brand = entry.brand === 'Huawei / Honor' ? 'Huawei' : entry.brand;
    const branches = [...entry.names].flatMap(name => {
      const qualified = /^(?:huawei|honor)\s/i.test(name) || name.toLowerCase().startsWith(brand.toLowerCase() + ' ')
        ? name : brand + ' ' + name;
      return parseModel(qualified).branches.map(branch => ({ ...branch, s: [] }));
    });
    return base.filter(product => {
      if (entry.ids.has(product.category)) return true;
      const targetWords = target(product);
      if (!brands.some(brand => targetWords.includes(brand))) return false;
      return branches.some(branch => matchesBranch(targetWords, branch, true));
    });
  }
  const m = parseModel(raw);
  const branches = m.branches || [m];
  const pre = base.filter((p) => branches.some((b) => {
    const last = b.s[b.s.length - 1] || b.key;
    return (b.key && p.s.includes(b.key)) || (last && p.s.includes(last)) || (b.num && p.s.includes(b.num));
  }));
  const strictRes = pre.filter((p) => matchesModel(p, m, true));
  const matched = strictRes.length || !allowFallback ? strictRes : pre.filter((p) => matchesModel(p, m, false));
  if (!entry?.ids.size) return matched;
  const selected = new Set(matched);
  return base.filter(product => selected.has(product) || entry.ids.has(product.category));
}

/* ====================================================================
   Фільтри з меню: {cats, scope, re, brand}
   ==================================================================== */
const scopeOk = (p, sc) => {
  const t = typeOf(p);
  return sc === 'glassfilm' ? t === 'glass' || t === 'film' : t === sc;
};
const predCache = new WeakMap();
function makePred(f) {
  let fn = predCache.get(f);
  if (fn) return fn;
  const ids = f.cats && f.cats.length ? new Set(f.cats.flatMap(branch)) : null;
  const res = f.re ? [].concat(f.re) : null;
  const sc = f.scope || '', br = f.brand || '';
  fn = (p) => {
    if (sc && !scopeOk(p, sc)) return false;
    if (ids && !ids.has(p.category)) return false;
    if (br && p.br !== br) return false;
    if (res) for (const re of res) if (!re.test(p.name)) return false;
    return true;
  };
  predCache.set(f, fn);
  return fn;
}

/* ====================================================================
   Групування варіантів (колір / дизайн) в одну картку
   ==================================================================== */
function makeGroups(prods, full = false) {
  const m = new Map();
  for (const p of prods) {
    let g = m.get(p.k);
    if (!g) m.set(p.k, (g = { k: p.k, v: [] }));
    g.v.push(p);
  }
  const out = [];
  for (const g of m.values()) {
    if ((full || (g.v[0].material && st.special === 'favorites')) && groupIndex.has(g.k)) {
      g.v = groupIndex.get(g.k).filter((p) => !st.stock || p.available);
    }
    if (!g.v.length) continue;
    if (g.v.length > 1) g.v = [...g.v].sort((a, b) =>
      Number(b.available) - Number(a.available) || (a.material && b.material ? a.price - b.price : 0));
    g.i = g.v[0].material && st.special === 'favorites'
      ? Math.max(0, g.v.findIndex(p => favorites.has(p.id))) : 0;
    out.push(g);
  }
  return out;
}

function ensureNames(g) {
  if (g.nm !== undefined) return;
  const v = g.v;
  if (v[0].material) { g.nm = v[0].u; g.lb = v.map(p => p.material); return; }
  if (v.length === 1) { g.nm = v[0].u; g.lb = null; return; }
  const toks = v.map((p) => p.u.split(/\s+/));
  const min = Math.min(...toks.map((t) => t.length));
  let n = 0;
  while (n < min && toks.every((t) => t[n] === toks[0][n])) n++;
  if (n < 3) { g.nm = v[0].u; g.lb = v.map((p) => p.u); return; }
  g.nm = toks[0].slice(0, n).join(' ').replace(/[\s/\-–,]+$/, '');
  g.lb = toks.map((t, i) => t.slice(n).join(' ').replace(/^[\s/\-–,]+|[\s/\-–,]+$/g, '') || `Варіант ${i + 1}`);
}
const gPrice = (g) => g.v[0].price;

/* ====================================================================
   Список товарів за поточними фільтрами
   ==================================================================== */
const score = (p) => (isNewP(p) ? 1e12 + p.fs * 1e6 : 0) + (p.n % 1e9);
const design = (p) => p.name.split(/\sдля\s/i)[0];

let freshCache = null;
function freshPool() {
  if (!freshCache) {
    freshCache = DB.products.filter((p) => p.available && (isNewP(p) || (!p.material && p.k !== p.id)));
    freshCache.sort((a, b) => score(b) - score(a));
  }
  return freshCache;
}

function list() {
  st.typeCounts = null;
  if (st.special === "favorites") return makeGroups(DB.products.filter(p => favorites.has(String(p.id))));
  if (st.special === 'new') return makeGroups(freshPool().slice(0, 600), true);
  if (st.special === 'arrivals') return makeGroups(DB.products.filter((p) => p.available && isArrP(p)).sort((a, b) => b.ra - a.ra), true);

  const ids = st.cat ? new Set(branch(st.cat)) : null;
  const fp = st.f ? makePred(st.f) : null;
  let r = DB.products.filter((p) => (!st.stock || p.available) && (!ids || ids.has(p.category)) && (!fp || fp(p)));
  // Сторінка акції 1+1=3: лише чохли, що беруть участь в акції (до maxPrice грн, в наявності)
  if (st.f && st.f.promo) r = r.filter(promoOk);

  st.facets = null;
  // Фільтр за телефоном (бренд / модель) з панелі фільтрів
  if (st.pModel) r = modelProducts(r, st.pModel);
  else if (st.pBrand) { const bs = brandProducts(st.pBrand); r = r.filter((p) => bs.has(p)); }
  if (st.exactModel) {
    r = modelProducts(r, st.exactModel);
    st.typeCounts = countTypes(r);
    if (st.type && !st.typeCounts[st.type]) st.type = '';   // немає такого типу — показуємо «Усі»
    if (st.type) r = r.filter((p) => typeOf(p) === st.type);
    else r = [...r].sort((a, b) => typeIdx(a) - typeIdx(b));  // «Усі»: спочатку чохли, потім скло, плівки…
    r = applyFacets(r);
  } else {
    const toks = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (toks.length) {
      r = smartMatches(r, st.q);
      if (toks.some((t) => /\d/.test(t))) {
        const m = parseModel(st.q);
        const hit = new Set(r.filter((p) => matchesModel(p, m, true)));
        if (hit.size) r = [...hit, ...r.filter((p) => !hit.has(p))];
      }
    }
    // Чіпи типів + фасети для будь-якого зрізу каталогу (меню, пошук, категорія)
    if (st.f || st.q || st.cat || st.special) {
      st.typeCounts = countTypes(r);
      if (st.type && st.typeCounts[st.type]) r = r.filter((p) => typeOf(p) === st.type);
      else if (!st.typeCounts[st.type]) st.type = '';
      r = applyFacets(r);
    } else if (st.type) {
      r = r.filter((p) => typeOf(p) === st.type);
      r = applyFacets(r);
    }
  }

  if (!st.stock && !st.sort) {
    r = [...r].sort((a, b) => Number(b.available) - Number(a.available));
  }

  let groups = makeGroups(r);
  if (st.sort === 'asc') groups.sort((a, b) => gPrice(a) - gPrice(b));
  else if (st.sort === 'desc') groups.sort((a, b) => gPrice(b) - gPrice(a));
  else if (st.sort === 'cat') groups.sort((a, b) => (catById.get(a.v[0].category)?.name || '').localeCompare(catById.get(b.v[0].category)?.name || '', 'uk'));
  return groups;
}

/* ====================================================================
   Картка товару
   ==================================================================== */
function skeletons(n) {
  return Array.from({ length: n }, () => '<div class="card sk" aria-hidden="true"><div class="thumb"></div><i></i><i class="s"></i></div>').join('');
}

function swatchesHTML(g, max = 5) {
  const n = g.v.length;
  if (g.v.some((_, i) => !colorOf(g.lb[i]))) max = 3;
  let idx = g.v.map((_, i) => i);
  if (n > max) {
    idx = idx.slice(0, max);
    if (g.i >= max) idx[max - 1] = g.i;
  }
  const html = idx.map((i) => {
    const p = g.v[i], lb = ukLabel(g.lb[i]), hex = p.material ? '' : colorOf(g.lb[i]);
    const cls = `sw${i === g.i ? ' on' : ''}${p.available ? '' : ' off'}${hex === 'clear' ? ' clear' : ''}${hex ? '' : ' txt'}`;
    const style = hex && hex !== 'clear' ? ` style="--c:${hex}"` : '';
    const text = hex ? '' : esc(p.material ? lb : lb.length > 9 ? lb.slice(0, 8) + '…' : lb);
    return `<button type="button" class="${cls}" data-i="${i}"${style} title="${esc(lb)}${p.available ? '' : ' — немає'}" aria-label="${esc(lb)}"${p.material ? ` aria-pressed="${i === g.i}"` : ''}>${text}</button>`;
  }).join('');
  return html + (n > max ? `<button type="button" class="sw-more" aria-label="Усі варіанти">+${n - max}</button>` : '');
}

// Акція 1+1=3: чохол до maxPrice грн, не індивідуальний дизайн
const promoOk = (p) => !!p && PROMO_3FOR2.enabled && !p.custom && p.available && p.price > 0 && p.price <= PROMO_3FOR2.maxPrice && typeOf(p) === 'cases';
function badgesHTML(p) {
  const disc = p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  let html = '';
  if (disc) html += `<span class="b sale">−${disc}%</span>`;
  if (promoOk(p)) html += `<span class="b promo">${esc(PROMO_3FOR2.badge)}</span>`;
  if (isNewP(p)) html += '<span class="b new">Новинка</span>';
  // «Хіт» — помітна знижка або топ-ціна в популярних категоріях
  if (disc >= 15 || (p.available && p.price > 0 && p.price <= 199 && /чохол|чехол|скло|кабел/i.test(p.name || ''))) {
    html += '<span class="b hit">Хіт</span>';
  }
  return html;
}

function priceHTML(p) {
  const old = p.oldPrice && p.oldPrice > p.price ? `<span class="old">${money(p.oldPrice)}</span>` : '';
  return `${money(p.price)}${old}`;
}

function cardHTML(g) {
  ensureNames(g);
  const p = g.v[g.i], multi = g.v.length > 1;
  const meta = multi || p.material
    ? `<span class="vl">${esc(ukLabel(g.lb[g.i]))}</span>`
    : `${p.sku ? `<span class="sku">Артикул: ${esc(p.sku)}</span>` : (p.br ? `<span class="br">${esc(p.br)}</span>` : '<span class="sku">&nbsp;</span>')}`;
  return `<article class="card${p.available ? '' : ' is-out'}" tabindex="0" data-k="${esc(g.k)}">
    <div class="thumb${p.img ? '' : ' noimg'}">
      <img src="${esc(p.img)}" alt="${esc(g.nm)}" loading="lazy" decoding="async" width="300" height="400">
      <div class="ph">Фото відсутнє</div>
      <div class="badges">${badgesHTML(p)}</div>
      ${favoriteHTML(p)}
      <button type="button" class="ms-quick" aria-label="Швидкий перегляд"><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12Q12-4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3.5"/></svg><span>Швидкий перегляд</span></button>
    </div>
    <div class="sws${multi ? '' : ' is-empty'}${p.material && multi ? ' materials' : ''}" role="group" aria-label="${p.material ? 'Матеріал чохла' : 'Варіанти'}">${multi ? swatchesHTML(g) : ''}</div>
    <div class="meta">${meta}</div>
    <h3>${esc(g.nm)}</h3>
    <div class="foot">
      <span class="price">${priceHTML(p)}</span>
    </div>
    <div class="card-actions">
      <span class="stock ${p.available ? 'ok' : 'no'}">${p.available ? 'В наявності' : 'Немає'}</span>
      <button type="button" class="add-mini" data-add="${esc(p.id)}" ${p.available ? '' : 'disabled'}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9.5" cy="19.5" r="1.3" fill="currentColor"/><circle cx="17" cy="19.5" r="1.3" fill="currentColor"/></svg>
        <span>${p.available ? 'Купити' : 'Немає'}</span>
      </button>
    </div>
  </article>`;
}

const feedbackTimers = new WeakMap();
function resetBuyButton(button) {
  clearTimeout(feedbackTimers.get(button));
  feedbackTimers.delete(button);
  button.classList.remove('done');
  $('span', button).textContent = button.disabled ? 'Немає' : 'Купити';
}

function updateCard(card, g) {
  const p = g.v[g.i];
  const thumb = $('.thumb', card), img = $('img', thumb);
  thumb.classList.toggle('noimg', !p.img);
  if (p.img) img.src = p.img;
  $('.badges', card).innerHTML = badgesHTML(p);
  $('.fav-toggle', card)?.replaceWith(Object.assign(document.createElement('template'), {innerHTML: favoriteHTML(p)}).content.firstElementChild);
  $('.price', card).innerHTML = priceHTML(p);
  const stock = $('.stock', card);
  stock.className = `stock ${p.available ? 'ok' : 'no'}`;
  stock.textContent = p.available ? 'В наявності' : 'Немає';
  const add = $('.add-mini', card);
  add.dataset.add = p.id;
  add.disabled = !p.available;
  resetBuyButton(add);
  card.classList.toggle('is-out', !p.available);
  const vl = $('.vl', card);
  if (vl) vl.textContent = ukLabel(g.lb[g.i]);
  const sws = $('.sws', card);
  if (sws) {
    const multi = g.v.length > 1;
    sws.classList.toggle('is-empty', !multi);
    sws.innerHTML = multi ? swatchesHTML(g) : '';
  }
}

function bindGrid(el, getMap) {
  el.addEventListener('click', (e) => {
    const card = e.target.closest('.card');
    if (!card || card.classList.contains('sk')) return;
    const g = getMap().get(card.dataset.k);
    if (!g) return;
    if (e.target.closest('.fav-toggle')) return;
    if (e.target.closest('.ms-quick')) { openProduct(g, false, true); return; }
    const sw = e.target.closest('.sw');
    if (sw) {
      g.i = +sw.dataset.i;
      updateCard(card, g);
      if (g.v[g.i].material) $(`.sw[data-i="${g.i}"]`, card)?.focus();
      return;
    }
    if (e.target.closest('.sw-more')) { openProduct(g); return; }
    const add = e.target.closest('[data-add]');
    if (add) {
      addToCart(add.dataset.add);
      clearTimeout(feedbackTimers.get(add));
      $('span', add).textContent = '✓ Додано';
      add.classList.add('done');
      feedbackTimers.set(add, setTimeout(() => resetBuyButton(add), 1100));
      return;
    }
    openProduct(g);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('card')) {
      const g = getMap().get(e.target.dataset.k);
      if (g) openProduct(g);
    }
  });
}

document.addEventListener('error', (e) => {
  const t = e.target;
  if (t.tagName === 'IMG' && t.closest('.thumb')) t.closest('.thumb').classList.add('noimg');
}, true);

/* ====================================================================
   Каталог: відображення списку
   ==================================================================== */
let current = [];
const gridMap = new Map();

function appendCards(groups) {
  const grid = $('#grid');
  groups.forEach((g) => gridMap.set(g.k, g));
  grid.insertAdjacentHTML('beforeend', groups.map(cardHTML).join(''));
}

let refreshPending = false;
function refresh(page = 1) {
  if (!(lite && (st.exactModel || st.pModel)) && (!printDone)) {
    // повний каталог ще завантажується — показуємо стан очікування й оновимось автоматично
    $('#grid').innerHTML = '<p class="muted" style="padding:24px 4px">Завантажуємо каталог…</p>';
    $('#count').textContent = '';
    $('#more').hidden = true;
    updateHead();
    if (!refreshPending) {
      refreshPending = true;
      whenFull(() => { refreshPending = false; if (st.view === 'catalog') refresh(st.page); });
    }
    return;
  }
  current = list();
  st.page = Math.max(1, Math.min(page, Math.ceil(current.length / PAGE)));
  gridMap.clear();
  const grid = $('#grid');
  grid.innerHTML = '';
  const shown = current.slice(0, st.page * PAGE);
  if (shown.length) appendCards(shown);
  else grid.innerHTML = emptyHTML();
  $('#count').textContent = `${current.length.toLocaleString('uk-UA')} ${plural(current.length, ['товар', 'товари', 'товарів'])}`;
  $('#more').hidden = shown.length >= current.length;
  renderChips();
  renderFacets();
  updateHead();
  syncCatalogRoute();
}

function more() {
  if (st.view !== 'catalog') return;
  const from = st.page * PAGE;
  if (from >= current.length) { $('#more').hidden = true; return; }
  st.page++;
  appendCards(current.slice(from, from + PAGE));
  $('#more').hidden = st.page * PAGE >= current.length;
  syncCatalogRoute();
}

function emptyHTML() {
  if (st.special === 'favorites') {
    const title = favorites.size ? 'Збережені товари поки недоступні' : 'В обраному поки немає товарів';
    return `<div class="empty favorites-empty"><div class="empty-ico" aria-hidden="true">${heartSVG}</div>
      <strong>${title}</strong><p>Натисніть сердечко на картці товару, щоб зберегти його тут.</p>
      <button type="button" class="link-btn" id="browseFavorites">Перейти до каталогу</button></div>`;
  }
  const ico = `<div class="empty-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></div>`;
  if (st.special === 'arrivals') {
    return `<div class="empty">${ico}<strong>Нових надходжень поки немає</strong><p>Тут зʼявляються товари, які знову стали доступні за останні ${ARRIVAL_DAYS} днів.</p></div>`;
  }
  const filtered = activeFacetCount() || st.type;
  const hint = st.q ? 'Перевірте написання або введіть лише модель телефона чи артикул.'
    : filtered ? 'Спробуйте прибрати один із фільтрів.' : 'Перегляньте інші товари в каталозі.';
  return `<div class="empty search-empty">${ico}<strong>Нічого не знайдено</strong>
    <p>${hint}</p>
    <div class="empty-actions">
      ${filtered ? '<button type="button" class="link-btn" id="resetSearchFilters">Скинути фільтри</button>' : ''}
      ${st.q ? '<button type="button" class="link-btn" id="retrySearch">Змінити запит</button>' : ''}
      <button type="button" class="link-btn" id="browseCatalog">Перейти до каталогу</button>
    </div></div>`;
}

function renderChips() {
  const box = $('#typeChips');
  const c = st.typeCounts;
  if (!c) { box.hidden = true; return; }
  box.hidden = false;
  const kinds = TYPES.filter(([k]) => c[k]);
  box.innerHTML = !kinds.length ? '' :
    `<button type="button" class="chip${st.type ? '' : ' active'}" data-type="">Усі <b>${st.typeAll}</b></button>` +
    kinds.map(([k, l]) => `<button type="button" class="chip${st.type === k ? ' active' : ''}" data-type="${k}">${l} <b>${c[k]}</b></button>`).join('');
}

/* ---- Фільтр за брендом / моделлю телефону ---- */
const PHONE_BRAND_FIRST = ['Apple', 'Samsung', 'Xiaomi', 'Motorola', 'Google'];
let brandCache = { key: '', map: new Map() };
function brandProducts(brand) {
  const key = String(DB.products.length);
  if (brandCache.key !== key) brandCache = { key, map: new Map() };
  let s = brandCache.map.get(brand);
  if (!s) {
    s = new Set();
    for (const g of (window.MODELS_MENU || {})[brand] || []) for (const name of g.models || []) modelProducts(DB.products, name).forEach((p) => s.add(p));
    brandCache.map.set(brand, s);
  }
  return s;
}
function renderPhoneFilter() {
  const MN = window.MODELS_MENU || {};
  const show = !!(st.f || st.q || st.special || st.cat || st.type) && !st.exactModel && st.special !== 'favorites';
  ['#pBrandField', '#pModelField', '#pFindField'].forEach((id) => { const el = $(id); if (el) el.hidden = !show; });
  const sb = $('#pBrand'), sm = $('#pModel');
  if (!sb || !sm) return;
  const brands = Object.keys(MN).filter((b) => (MN[b] || []).some((g) => (g.models || []).length))
    .sort((x, y) => {
      const ix = PHONE_BRAND_FIRST.indexOf(x), iy = PHONE_BRAND_FIRST.indexOf(y);
      return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy) || x.localeCompare(y, 'uk');
    });
  sb.innerHTML = '<option value="">Усі бренди</option>' + brands.map((b) => `<option value="${esc(b)}"${b === st.pBrand ? ' selected' : ''}>${esc(b)}</option>`).join('');
  if (!st.pBrand || !MN[st.pBrand]) {
    sm.innerHTML = '<option value="">Спочатку оберіть бренд</option>';
    sm.disabled = true;
    return;
  }
  sm.disabled = false;
  sm.innerHTML = '<option value="">Усі моделі</option>' + MN[st.pBrand].filter((g) => (g.models || []).length).map((g) =>
    `<optgroup label="${esc(g.title || '')}">${g.models.map((m) => `<option value="${esc(m)}"${m === st.pModel ? ' selected' : ''}>${esc(m)}</option>`).join('')}</optgroup>`).join('');
}

function renderFacets() {
  renderPhoneFilter();
  // Показуємо фасети в каталозі, коли є зріз товарів (модель / тип / меню / пошук)
  const show = !!st.facets && !!(st.exactModel || st.type || st.f || st.q || st.special || st.cat);
  $('#catField').hidden = true;
  const fill = (id, field, opts, cur, all) => {
    const sel = $(id);
    if (!sel) return;
    $(field).hidden = !show || (opts.length < 2 && !cur);
    sel.innerHTML = `<option value="">${all}</option>` +
      opts.map(([v, n]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(v)} (${n})</option>`).join('');
  };
  const f = st.facets || {};
  fill('#fBrand', '#fBrandField', f.brand || [], st.fBrand, 'Усі бренди');
  fill('#fForm', '#fFormField', f.form || [], st.fForm, 'Усі типи');
  fill('#fConn', '#fConnField', f.conn || [], st.fConn, 'Усі розʼєми');
  fill('#fLen', '#fLenField', f.len || [], st.fLen, 'Будь-яка довжина');
  fill('#fPower', '#fPowerField', f.power || [], st.fPower, 'Будь-яка потужність');
  fill('#fCap', '#fCapField', f.cap || [], st.fCap, 'Будь-яка ємність');
  fill('#fFeat', '#fFeatField', f.feat || [], st.fFeat, 'Усі особливості');
  const cBox = $('#fColor');
  const colors = f.color || [];
  $('#fColorField').hidden = !show || (colors.length < 2 && !st.fColor);
  if (cBox) {
    cBox.innerHTML = colors.map(([c, n]) => {
      const hex = colorHex(c);
      return `<button type="button" class="sw${st.fColor === c ? ' on' : ''}${hex === 'clear' ? ' clear' : ''}" data-color="${esc(c)}"${hex && hex !== 'clear' ? ` style="--c:${hex}"` : ''} title="${esc(c)} (${n})" aria-label="${esc(c)}" aria-pressed="${st.fColor === c}"></button>`;
    }).join('') + (st.fColor ? '<button type="button" class="fsw-reset" data-color="">Скинути ×</button>' : '');
  }
}

function updateHead() {
  $('#filterBar').hidden = st.special === 'favorites';
  let title = 'Усі товари', note = '';
  if (st.special === 'favorites') { title = 'Обране'; } else if (st.special === 'new') {
    title = 'Новинки';
    note = realNew ? `Додано за останні ${NEW_DAYS} днів, далі — найновіші позиції каталогу.` : 'Найновіші позиції каталогу.';
  } else if (st.special === 'arrivals') {
    title = 'Надходження';
    note = `Товари, які знову зʼявилися в наявності за останні ${ARRIVAL_DAYS} днів.`;
  } else if (st.exactModel) {
    title = st.exactModel;
    note = 'Аксесуари для вибраної моделі';
  }
  else if (st.q) title = `Пошук: «${st.q}»`;
  else if (st.f) title = st.title || 'Добірка';
  else if (st.cat) title = catById.get(st.cat)?.name || 'Каталог';
  $('#viewTitle').textContent = title;
  $('#crumbNow').textContent = title;
  const n = $('#viewNote');
  n.hidden = !note;
  n.textContent = note;
  const active = st.special || st.exactModel || st.q || st.f || st.cat;
  $('#resetModelBtn').hidden = !active || st.special === 'favorites';
  document.title = `${title} — Mobil Svit`;
}

/* ====================================================================
   Навігація між «Головна» і «Каталог» (History API)
   ==================================================================== */
const BASE = new URL(document.baseURI).pathname.replace(/\/?$/, '/');
const urlFor = (r) => BASE.replace(/\/$/, '') + r;
const here = () => {
  let p = location.pathname;
  if (p + '/' === BASE) return '/';
  if (p.startsWith(BASE)) p = p.slice(BASE.length - 1);
  return p.replace(/(.)\/$/, '$1') || '/';
};
if (location.hash.startsWith('#/')) history.replaceState(null, '', urlFor(location.hash.slice(1)));
// Persist catalog selection in the URL, including menu regex filters.
const catalogKeys = ['q','cat','title','special','exactModel','type','sort','pBrand','pModel','fBrand','fColor','fForm','fConn','fLen','fPower','fCap','fFeat'];
// Stable readable routes, resolved against the original model names.
const modelSlugify = (value) => String(value).normalize('NFKC').toLowerCase()
  .replace(/\(\s*\d+[.,]\d+(?:\s*\/\s*\d+[.,]\d+)?\s*["”'′″]*\s*\)/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
const modelBySlug = new Map(), slugByModel = new Map();
const reservedPaths = new Set(['catalog','checkout','custom','custom-case','favorites','cart','power-bank','p', 'assets', 'data', 'admin', 'scripts']);
for (const [brand, groups] of Object.entries(window.MODELS_MENU || {})) {
  for (const group of groups) for (const name of group.models || []) {
    if (slugByModel.has(name)) continue;
    const label = brand === 'Apple' || modelSlugify(name).startsWith(modelSlugify(brand) + '-') ? name : `${brand} ${name}`;
    let slug = modelSlugify(label), base = slug, i = 2;
    while (reservedPaths.has(slug) || modelBySlug.has(slug)) slug = `${base}-${i++}`;
    if (slug) { modelBySlug.set(slug, name); slugByModel.set(name, slug); }
  }
}
const modelTypes = ['cases', 'glass', 'film', 'cables', 'other'];
const modelPath = (slug) => '/models/' + encodeURIComponent([...slug][0]) + '/' + encodeURIComponent(slug);
function modelRouteParts(path) {
  const parts = path.slice(1).split('/');
  const grouped = parts[0] === 'models' && parts.length >= 3;
  const [encodedSlug, suffix, extra] = grouped ? parts.slice(2) : parts;
  try {
    const slug = decodeURIComponent(encodedSlug);
    const model = modelBySlug.get(slug);
    if (!model || extra !== undefined || (grouped && decodeURIComponent(parts[1]) !== [...slug][0])) return {};
    const type = suffix === 'index.html' ? '' : suffix || '';
    if (type && !modelTypes.includes(type)) return {};
    return { model, type, canonicalPath: modelPath(slug) + (type ? '/' + type : '/') };
  } catch (_) {
    return {};
  }
}
function prettyCatalogPath(path = here()) {
  return ['/catalog', '/favorites', '/power-bank'].includes(path) || Boolean(modelRouteParts(path).model);
}
function isPowerBankFilter(f) {
  return f && !f.cats && !f.scope && !f.brand && [].concat(f.re || []).length === 1 && [].concat(f.re)[0].source === 'power.?bank|повербанк|павербанк' && [].concat(f.re)[0].flags === 'i';
}
function catalogRoute() {
  const params = new URLSearchParams();
  for (const key of catalogKeys) if (st[key]) params.set(key, st[key]);
  if (!st.stock) params.set('stock','0');
  if (st.page > 1) params.set('page', String(st.page));
  if (st.f) {
    const {cats, scope, brand, promo, re} = st.f;
    params.set('filter', JSON.stringify({cats, scope, brand, promo, re: re ? [].concat(re).map(r => [r.source,r.flags]) : undefined}));
  }
  let path = '/catalog';
  if (st.special === 'favorites') { path = '/favorites'; params.delete('special'); }
  else if (slugByModel.has(st.exactModel)) {
    path = modelPath(slugByModel.get(st.exactModel)) + '/'; params.delete('exactModel');
    if (modelTypes.includes(st.type)) { path += st.type; params.delete('type'); }
  } else if (isPowerBankFilter(st.f)) { path = '/power-bank'; params.delete('filter'); if (st.title === 'Power Bank') params.delete('title'); }
  return path + (params.size ? '?' + params.toString() : '');
}
function restoreCatalog() {
  const params = new URLSearchParams(location.search);
  clearFilters();
  for (const key of catalogKeys) st[key] = params.get(key) || '';
  const pretty = modelRouteParts(here());
  if (pretty.model) { st.exactModel = pretty.model; st.type = pretty.type || st.type; }
  if (here() === '/favorites') st.special = 'favorites';
  st.stock = params.get('stock') !== '0';
  st.page = Math.max(1, Math.min(10000, parseInt(params.get('page'),10) || 1));
  try {
    const f = JSON.parse(params.get('filter') || 'null');
    if (f && typeof f === 'object') st.f = {cats: Array.isArray(f.cats) ? f.cats.filter(x => typeof x === 'string') : undefined, scope: typeof f.scope === 'string' ? f.scope : undefined, brand: typeof f.brand === 'string' ? f.brand : undefined, promo: f.promo === true ? true : undefined, re: Array.isArray(f.re) ? f.re.map(r => new RegExp(r[0],r[1])) : undefined};
  } catch (_) { st.f = null; }
  if (here() === '/power-bank') { st.f = { re: /power.?bank|повербанк|павербанк/i }; st.title ||= 'Power Bank'; }
  $('#q').value = st.q; $('#clearSearch').hidden = !st.q;
  $('#cat').value = st.cat; $('#sort').value = st.sort; $('#stock').checked = st.stock;
}
function syncCatalogRoute() {
  if (st.view !== 'catalog' || !prettyCatalogPath()) return;
  const r = catalogRoute();
  history.replaceState(history.state, '', urlFor(r));
  lastViewHash = r;
}
let lastViewHash = null;
let closingByRoute = false, returningFromProduct = false;
const HOME_TITLE = 'Mobil Svit — аксесуари для смартфонів: чохли, скло, зарядки, кабелі';
const pageTitle = () => (st.view === 'catalog' ? `${$('#viewTitle').textContent} — Mobil Svit` : st.view === 'checkout' ? 'Оформлення замовлення — Mobil Svit' : st.view === 'custom' ? 'Свій дизайн чохлів — Mobil Svit' : HOME_TITLE);
function route() {
  if (returningFromProduct) {
    returningFromProduct = false;
    if (here() + location.search === lastViewHash) return;
  }
  const { canonicalPath } = modelRouteParts(here());
  if (canonicalPath && location.pathname !== urlFor(canonicalPath)) {
    history.replaceState(history.state, '', urlFor(canonicalPath) + location.search + location.hash);
  }
  const pm = here().match(/^\/p\/([^/?]+)/);
  const prod = pm && byId.get(decodeURIComponent(pm[1]));
  if (prod) {
    if (lastViewHash === null) { applyView('/'); lastViewHash = '/'; }
    if (!($('#pd').open && pdG && pdG.v.includes(prod))) openProduct(groupFor(prod), true);
    return;
  }
  if (pm) history.replaceState(null, '', urlFor('/'));
  if ($('#pd').open) {
    closingByRoute = true; $('#pd').close();
    if (here() + location.search === lastViewHash) {
      document.title = pageTitle();
      return;
    }
  }
  if (prettyCatalogPath()) restoreCatalog();
  applyView(here());
  if (here() === '/cart') { drawCart(); if (!$('#cartD').open) $('#cartD').showModal(); }
  lastViewHash = here() + location.search;
}
function applyView(hash) {
  const v = prettyCatalogPath(hash) ? 'catalog' : hash.startsWith('/checkout') ? 'checkout' : hash.startsWith('/custom') ? 'custom' : 'home';
  st.view = v;
  $('#home').hidden = v !== 'home';
  $('#catalogView').hidden = v !== 'catalog';
  $('#checkoutView').hidden = v !== 'checkout';
  $('#customView').hidden = v !== 'custom';
  if (v !== 'checkout') $('#coDone').hidden = true;
  closeMenus();
  if (v === 'catalog') refresh(st.page);
  else if (v === 'checkout') { renderCheckout(); document.title = 'Оформлення замовлення — Mobil Svit'; }
  else if (v === 'custom') { customCase.useSelectedModel(); document.title = 'Свій дизайн чохлів — Mobil Svit'; }
  else document.title = HOME_TITLE;
  window.scrollTo({ top: 0, behavior: 'instant' });
}
function navigate(v) {
  const h = v === 'catalog' ? catalogRoute() : v === 'checkout' ? '/checkout' : v === 'custom' ? '/custom-case' : '/';
  if (here() + location.search !== h) history.pushState(null, '', urlFor(h));
  route();
}
window.addEventListener('popstate', route);

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]');
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
  const raw = a.getAttribute('href');
  if (raw.startsWith('#')) {
    e.preventDefault();
    const el = raw.length > 1 && document.getElementById(raw.slice(1));
    if (el) { el.setAttribute('tabindex', '-1'); el.focus(); el.scrollIntoView(); }
    return;
  }
  const u = new URL(a.href, document.baseURI);
  if (u.origin !== location.origin || !u.pathname.startsWith(BASE.replace(/\/$/, ''))) return;
  const r = u.pathname === BASE.replace(/\/$/, '') ? '/' : u.pathname.slice(BASE.length - 1) || '/';
  if (!/^\/(catalog|checkout|custom|custom-case)?$/.test(r) && !prettyCatalogPath(r)) return;
  e.preventDefault();
  if (prettyCatalogPath(r)) { history.pushState(null, '', urlFor(r + u.search)); route(); }
  else navigate(r === '/checkout' ? 'checkout' : r.startsWith('/custom') ? 'custom' : 'home');
});

function clearFilters() {
  st.q = ''; st.cat = ''; st.f = null; st.title = ''; st.special = '';
  st.exactModel = ''; st.type = ''; st.sort = '';
  FACET_RESET(); st.pBrand = ''; st.pModel = '';
  $('#q').value = '';
  $('#cat').value = '';
  $('#sort').value = '';
  $('#clearSearch').hidden = true;
}
function openCatalog(patch = {}) {
  clearFilters();
  Object.assign(st, patch);
  st.page = 1;
  if (patch.cat) $('#cat').value = patch.cat;
  navigate('catalog');
}
const openFilter = (f) => openCatalog({ f, title: f.title || f.label || '' });

/* ====================================================================
   Меню каталогу (бокове меню + панель)
   ==================================================================== */
const SPECS = [];
const facetData = { ready: false, scopeBrand: new Map() };

function addSpec(spec) { spec.id = SPECS.push(spec) - 1; return spec; }

function specFromItem(it) {
  const s = { scope: it.scope, re: it.re, brand: it.brand, cats: it.cats };
  if (it.cat) {
    const c = catById.get(String(it.cat));
    if (!c) return null;
    s.cats = [c.id];
    s.label = it.label || c.name;
  } else if (it.gadgetBrand) {
    const ids = [DB.categories.find((c) => c.parentId === '1' && c.name === it.gadgetBrand)?.id,
      DB.categories.find((c) => !c.parentId && c.name === it.gadgetBrand)?.id].filter(Boolean);
    if (!ids.length) return null;
    s.cats = ids;
    s.label = it.gadgetBrand;
  } else {
    s.label = it.label;
  }
  s.title = it.title || s.label;
  return s;
}

function needsPass(s) { return !!(s.scope || s.re); }

function countOf(s) {
  if (!needsPass(s)) {
    if (s.brand && !s.cats) return { n: brandCnt.get(s.brand) || 0, nw: 0, ra: 0 };
    if (s.cats && !s.brand) {
      return {
        n: s.cats.reduce((a, c) => a + sumBranch(ownA, c), 0),
        nw: s.cats.reduce((a, c) => a + sumBranch(ownN, c), 0),
        ra: s.cats.reduce((a, c) => a + sumBranch(ownR, c), 0)
      };
    }
    if (s.cats && s.brand) {
      return { n: s.cats.flatMap(branch).reduce((a, c) => a + (catBrand.get(c)?.get(s.brand) || 0), 0), nw: 0, ra: 0 };
    }
  }
  return s.cnt || null;
}

function runFacetPass() {
  const facets = SPECS.filter(needsPass);
  if (!facets.length) { facetData.ready = true; return; }
  const preds = facets.map(makePred);
  facets.forEach((s) => (s.cnt = { n: 0, nw: 0, ra: 0 }));
  const sb = { glassfilm: new Map(), cases: new Map() };
  const P = DB.products;
  let i = 0;
  const step = () => {
    const end = Math.min(P.length, i + 6000);
    for (; i < end; i++) {
      const p = P[i];
      if (!p.available) continue;
      const nw = isNewP(p), ra = isArrP(p);
      const t = typeOf(p);
      if (p.br) {
        if (t === 'glass' || t === 'film') inc(sb.glassfilm, p.br);
        else if (t === 'cases') inc(sb.cases, p.br);
      }
      for (let k = 0; k < facets.length; k++) {
        if (preds[k](p)) {
          const c = facets[k].cnt;
          c.n++;
          if (nw) c.nw++;
          if (ra) c.ra++;
        }
      }
    }
    if (i < P.length) setTimeout(step, 0);
    else { facetData.scopeBrand = sb; facetData.ready = true; refreshMenus(); }
  };
  setTimeout(step, 250);
}

function autoBrandItems(sec) {
  const a = sec.autoBrands;
  let map;
  if (a.cats) {
    map = new Map();
    a.cats.flatMap(branch).forEach((c) => catBrand.get(c)?.forEach((n, b) => inc(map, b, n)));
  } else if (a.scope) map = facetData.scopeBrand[a.scope === 'glassfilm' ? 'glassfilm' : a.scope] || new Map();
  else map = brandCnt;
  return [...map.entries()].sort((x, y) => y[1] - x[1]).slice(0, a.n || 8).map(([b, n]) => {
    const s = { brand: b, label: b, title: b, cats: a.cats, scope: a.scope, cnt: { n, nw: 0, ra: 0 } };
    if (a.scope) s.scope = a.scope;
    return s;
  });
}

function resolveSection(sec) {
  let specs = [];
  if (sec.children) {
    specs = (kids.get(sec.children) || [])
      .map((id) => specFromItem({ cat: id }))
      .filter(Boolean)
      .map((s) => ((s.cnt = countOf(s)), s))
      .sort((a, b) => b.cnt.n - a.cnt.n);
  } else if (sec.autoBrands) {
    specs = autoBrandItems(sec);
  } else {
    specs = (sec.items || []).map((it) => sec._cache?.get(it) || null);
  }
  return specs;
}

function prepareMenu() {
  SIDEBAR.forEach((cat) => {
    cat.sections.forEach((sec) => {
      if (sec.items) {
        sec._cache = new Map();
        sec.items.forEach((it) => {
          const s = specFromItem(it);
          if (s) { addSpec(s); sec._cache.set(it, s); }
        });
      } else if (sec.children) {
        (kids.get(sec.children) || []).forEach((id) => {
          const s = specFromItem({ cat: id });
          if (s) addSpec(s);
        });
      }
    });
  });
}

const ALL_SPEC = {
  kids: { cats: ['320003'] }, cases: { scope: 'cases' }, glass: { scope: 'glassfilm' }, straps: { re: /ремеш|ремін|браслет|strap/i },
  charge: { cats: ['190703'] }, audio: { cats: ['191103'] }, auto: { cats: ['68303'] }, cables: { cats: ['68203'] }, home: { cats: ['178603'] }
};

function linkHTML(s) {
  if (!s.id && s.id !== 0) addSpec(s);
  const c = countOf(s);
  const hide = c && c.n === 0;
  if (hide) return '';
  const nums = c ? `<span class="n">(${c.n.toLocaleString('uk-UA')})</span>${c.nw ? `<i class="g">+${c.nw}</i>` : ''}${c.ra ? `<i class="o">+${c.ra}</i>` : ''}` : '';
  return `<li><a href="catalog" data-s="${s.id}">${esc(s.label)} ${nums}</a></li>`;
}

function panelHTML(cat) {
  const secs = cat.sections.map((sec) => {
    const items = resolveSection(sec).filter(Boolean).map(linkHTML).join('');
    if (!items) return '';
    return `<section class="cw-sec"><h4>${esc(sec.title)}${sec.tag ? ` <em>${esc(sec.tag)} !</em>` : ''}</h4><ul>${items}</ul></section>`;
  }).join('');
  const all = ALL_SPEC[cat.key];
  const allLink = all ? `<a class="cw-all" href="catalog" data-all="${cat.key}">Усі товари розділу «${esc(cat.title)}»</a>` : '';
  return `<button type="button" class="cw-back">← Усі розділи</button><div class="cw-cols">${secs || '<p class="muted">Товарів у цьому розділі поки немає.</p>'}</div>${allLink}`;
}

function mountCatalog(host, mode) {
  host.innerHTML = `<div class="cw ${mode}">
    <ul class="cw-side" role="menu">${SIDEBAR.map((c, i) =>
      `<li role="none"><button type="button" role="menuitem" data-i="${i}" aria-haspopup="true">${icon(c.icon)}<span>${esc(c.title)}</span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></li>`).join('')}</ul>
    <div class="cw-panel" hidden></div></div>`;
  const root = $('.cw', host), panel = $('.cw-panel', root);
  const m = { root, panel, cur: -1, mode };
  mounts.push(m);
  const show = (i) => {
    m.cur = i;
    $$('.cw-side button', root).forEach((b) => b.classList.toggle('on', +b.dataset.i === i));
    if (!ready) { panel.innerHTML = '<p class="muted pad">Завантаження каталогу…</p>'; }
    else panel.innerHTML = panelHTML(SIDEBAR[i]);
    panel.hidden = false;
    root.classList.add('show-panel');
  };
  m.show = show;
  m.hide = () => {
    m.cur = -1;
    panel.hidden = mode === 'overlay';
    root.classList.remove('show-panel');
    $$('.cw-side button', root).forEach((b) => b.classList.remove('on'));
    if (mode === 'inline' && isDesktop()) show(0);
  };
  const side = $('.cw-side', root);
  side.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (b) show(+b.dataset.i);
  });
  if (canHover) {
    let t;
    side.addEventListener('mouseover', (e) => {
      const b = e.target.closest('button[data-i]');
      if (!b || !isDesktop() || +b.dataset.i === m.cur) return;
      clearTimeout(t);
      t = setTimeout(() => show(+b.dataset.i), 70);
    });
    if (mode === 'overlay') root.addEventListener('mouseleave', () => { clearTimeout(t); m.hide(); });
  }
  panel.addEventListener('click', (e) => {
    if (e.target.closest('.cw-back')) { m.hide(); return; }
    const a = e.target.closest('a[data-s], a[data-all]');
    if (!a) return;
    e.preventDefault();
    if (a.dataset.all) {
      const cat = SIDEBAR.find((c) => c.key === a.dataset.all);
      openFilter({ ...ALL_SPEC[cat.key], title: cat.title });
    } else {
      const s = SPECS[+a.dataset.s];
      openFilter({ cats: s.cats, scope: s.scope, re: s.re, brand: s.brand, title: s.title });
    }
  });
  if (mode === 'inline') m.hide = ((orig) => () => { orig(); })(m.hide);
}
const refreshMenus = () => mounts.forEach((m) => { if (m.cur >= 0 && ready) m.panel.innerHTML = panelHTML(SIDEBAR[m.cur]); });

const catDrop = $('#catDrop');
function closeMobileModels() {
  const menu = $('#mModels');
  if (!menu?.open) return;
  if (menu.contains(document.activeElement)) menu.querySelector('summary').focus({preventScroll:true});
  menu.open = false;
}
function openDrop() {
  closeMobileModels();
  closeMega();
  catDrop.style.setProperty('--hh', $('#header').getBoundingClientRect().bottom + 'px');
  catDrop.hidden = false;
  $('#catBtn').setAttribute('aria-expanded', 'true');
  $('#scrim').hidden = false;
  document.body.classList.add('drop-open');
  const m = mounts.find((x) => x.mode === 'inline');
  if (isDesktop()) m.show(0);
  else m.hide();
}
function closeDrop() {
  catDrop.hidden = true;
  $('#catBtn').setAttribute('aria-expanded', 'false');
  if (!$('#megaMenu') || $('#megaMenu').hidden) $('#scrim').hidden = true;
  document.body.classList.remove('drop-open');
}
function closeMenus() { closeMobileModels(); closeDrop(); closeMega(); mounts.forEach((m) => m.mode === 'overlay' && m.hide()); }

$('#catBtn').addEventListener('click', () => {
  if (st.view === 'home' && isDesktop()) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    $('#heroCat button')?.focus();
    return;
  }
  catDrop.hidden ? openDrop() : closeDrop();
});
$('#scrim').addEventListener('click', closeMenus);

/* ====================================================================
   Верхня смуга брендів + меню моделей
   ==================================================================== */
const GADGET_RE = [
  ['Apple', /iphone|ipad|apple|airpods|macbook/i], ['Samsung', /samsung|galaxy/i], ['Xiaomi', /xiaomi|redmi|poco|\bmi\b/i],
  ['Motorola', /motorola|\bmoto\b/i], ['Google', /google|pixel/i], ['Oppo', /oppo/i], ['Infinix', /infinix/i]
];
const gadgetBrandOf = (p) => (GADGET_RE.find(([, re]) => re.test(p.name)) || ['Інші'])[0];

function buildBrandStrip() {
  const names = [...BRAND_STRIP, 'Інші'];
  const stat = {};
  DB.products.forEach((p) => {
    if (!p.available) return;
    const nw = isNewP(p), ra = isArrP(p);
    if (!nw && !ra) return;
    let b = gadgetBrandOf(p);
    if (!BRAND_STRIP.includes(b)) b = 'Інші';
    stat[b] ||= { nw: 0, ra: 0 };
    if (nw) stat[b].nw++;
    if (ra) stat[b].ra++;
  });
  $('#brandList').innerHTML = names.map((b) => {
    const s = stat[b] || { nw: 0, ra: 0 };
    const badges = s.nw || s.ra ? `<span class="bb">${s.nw ? `<i class="g">${s.nw}</i>` : ''}${s.ra ? `<i class="o">${s.ra}</i>` : ''}</span>` : '';
    return `<li><button type="button" data-brand="${b === 'Інші' ? 'More' : esc(b)}"><span>${esc(b)}</span>${badges}</button></li>`;
  }).join('');
}

const MENU = window.MODELS_MENU || {};
function getMenuSections(brandKey) {
  if (brandKey === 'More') return OTHER_BRANDS.flatMap((b) => (MENU[b] || []).map((grp) => ({ title: b, models: grp.models })));
  return MENU[brandKey] || [];
}

function renderMegaMenu() {
  const menuEl = $('#megaMenu');
  const brand = st.activeBrand;
  $$('#brandList button').forEach((b) => b.classList.toggle('active', b.dataset.brand === brand));
  if (!brand) { menuEl.hidden = true; if (catDrop.hidden) $('#scrim').hidden = true; return; }
  closeDrop();
  menuEl.hidden = false;
  $('#scrim').hidden = false;
  $('#megaTitle').textContent = brand === 'More' ? 'Інші бренди смартфонів' : `Моделі ${brand}`;
  $('#allBrandBtn').hidden = brand === 'More';
  const filterQ = st.menuFilter.trim().toLowerCase();
  const LONG_GROUP = 12; // від цієї кількості моделей серія може текти в кілька колонок
  let sections = getMenuSections(brand).map((sec) => {
    let models = [...(sec.models || [])];
    if (filterQ) models = models.filter(m => [...(itsellModels.get(m)?.names || [m])].some(name => name.toLowerCase().includes(filterQ)));
    if (st.menuSort === 'alpha') models.sort((a, b) => a.localeCompare(b, 'uk'));
    return { title: sec.title, models };
  }).filter((sec) => sec.models.length);

  // Режим «за алфавітом» або 1 коротка серія: один щільний потік без заголовків-дірок
  if (st.menuSort === 'alpha' && sections.length) {
    const all = sections.flatMap((s) => s.models);
    all.sort((a, b) => a.localeCompare(b, 'uk'));
    sections = [{ title: '', models: all }];
  }

  $('#megaCols').innerHTML = sections.map((sec) => {
    // довгі серії можуть перетікати між колонками; короткі — цілим блоком
    const long = sec.models.length >= LONG_GROUP || sections.length <= 2;
    const title = sec.title
      ? `<div class="mega-group-title">${esc(sec.title)}</div>`
      : '';
    return `<div class="mega-group${long ? ' is-long' : ''}">${title}<ul>${
      sec.models.map((m) => `<li><button type="button" data-model="${esc(m)}">${esc(m)}</button></li>`).join('')
    }</ul></div>`;
  }).join('') || '<p class="muted pad">Нічого не знайдено</p>';
}
function closeMega() { if (st.activeBrand) { st.activeBrand = null; renderMegaMenu(); } }

/* Мобільна версія: одна кнопка замість смуги брендів */
function buildMobileModels() {
  const list = $('#brandList');
  if (!list || $('#mModels')) return;
  const box = document.createElement('details');
  box.id = 'mModels';
  box.className = 'm-models';
  box.innerHTML = '<summary>Вибрати модель телефону</summary><div class="m-models-panel">' +
    [...BRAND_STRIP, 'Інші'].map((b) => {
      const models = getMenuSections(b === 'Інші' ? 'More' : b).flatMap((s) => s.models || []);
      if (!models.length) return '';
      return `<details name="m-brand"><summary>${esc(b)}</summary>${models.map((m) =>
        `<button type="button" data-model="${esc(m)}">${esc(m)}</button>`).join('')}</details>`;
    }).join('') + '</div>';
  const panel = box.querySelector('.m-models-panel');
  const brands = [...panel.children];
  panel.insertAdjacentHTML('afterbegin', `<div class="model-search">
    <input type="search" aria-label="Пошук моделі телефона" placeholder="Наприклад, iPhone 15 або S24" autocomplete="off" enterkeyhint="search">
    </div><div class="model-matches" aria-live="polite"></div>`);
  const input = panel.querySelector('input');
  const results = panel.querySelector('.model-matches');
  function filterModels() {
    const term = input.value.trim();
    brands.forEach(group => { group.hidden = !!term; });
    const hits = term ? finderSearch(term) : [];
    results.innerHTML = !term ? '' : hits.length ? hits.map(m =>
      `<button type="button" data-model="${esc(m.name)}">${esc(m.label)}</button>`
    ).join('') : '<p>Такої моделі не знайдено. Перевірте назву.</p>';
    panel.scrollTop = 0;
  }
  input.addEventListener('input', filterModels);
  input.addEventListener('keydown', e => {
    const first = results.querySelector('button');
    if (!first || e.isComposing) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); first.focus(); }
    if (e.key === 'Enter') { e.preventDefault(); first.click(); }
  });
  box.addEventListener('toggle', () => {
    if (box.open) { closeDrop(); closeMega(); }
    else { input.value = ''; filterModels(); }
  });
  list.before(box);
  box.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-model]');
    if (!btn) return;
    closeMenus();
    openCatalog({ exactModel: btn.dataset.model });
  });
  document.addEventListener('click', (e) => { if (!box.contains(e.target)) closeMobileModels(); });
}
buildMobileModels();

$('#brandList').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-brand]');
  if (!btn) return;
  const b = btn.dataset.brand;
  st.activeBrand = st.activeBrand === b ? null : b;
  st.menuFilter = '';
  $('#megaSearch').value = '';
  renderMegaMenu();
});
$('#megaSearch').addEventListener('input', (e) => { st.menuFilter = e.target.value; renderMegaMenu(); });
$('#megaClose').addEventListener('click', closeMega);
$$('.mega-sort .pill').forEach((pill) => {
  pill.onclick = () => {
    st.menuSort = pill.dataset.msort;
    $$('.mega-sort .pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    renderMegaMenu();
  };
});
$('#allBrandBtn').addEventListener('click', () => {
  const brand = st.activeBrand;
  if (!brand) return;
  const ids = [DB.categories.find((c) => c.parentId === '1' && c.name === brand)?.id,
    DB.categories.find((c) => !c.parentId && c.name === brand)?.id].filter(Boolean);
  st.activeBrand = null;
  renderMegaMenu();
  if (ids.length) openFilter({ cats: ids, title: `Усі товари ${brand}` });
  else openCatalog({ q: brand });
  if (!ids.length) { $('#q').value = brand; $('#clearSearch').hidden = false; }
});
$('#megaCols').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-model]');
  if (!btn) return;
  st.activeBrand = null;
  renderMegaMenu();
  openCatalog({ exactModel: btn.dataset.model });
});
$('#typeChips').addEventListener('click', (e) => {
  const c = e.target.closest('.chip');
  if (!c) return;
  st.type = c.dataset.type;
  FACET_RESET();
  refresh();
});
const bindFacet = (id, key) => {
  const el = $(id);
  if (el) el.addEventListener('change', (e) => { st[key] = e.target.value; refresh(); });
};
bindFacet('#fBrand', 'fBrand');
bindFacet('#fForm', 'fForm');
bindFacet('#fConn', 'fConn');
bindFacet('#fLen', 'fLen');
bindFacet('#fPower', 'fPower');
bindFacet('#fCap', 'fCap');
bindFacet('#fFeat', 'fFeat');
$('#fColor').addEventListener('click', (e) => {
  const b = e.target.closest('[data-color]');
  if (!b) return;
  st.fColor = st.fColor === b.dataset.color ? '' : b.dataset.color;
  refresh();
});

/* Мобільна кнопка «Фільтри» */
const filtToggle = $('#filtToggle');
const filtPanel = $('#filtPanel');
const filtBadge = $('#filtBadge');
const filtClear = $('#filtClear');
const selectedFacetKeys = ['pBrand', 'pModel', 'fBrand', 'fColor', 'fForm', 'fConn', 'fLen', 'fPower', 'fCap', 'fFeat'];
const activeFacetCount = () => selectedFacetKeys.filter(key => st[key]).length;
const selectedFilters = document.createElement('div');
selectedFilters.id = 'selectedFilters';
selectedFilters.setAttribute('role', 'group');
selectedFilters.setAttribute('aria-label', 'Застосовані фільтри');
$('#filterBar').after(selectedFilters);
const showMatches = document.createElement('button');
showMatches.type = 'button';
showMatches.id = 'showMatches';
filtPanel.append(showMatches);
showMatches.addEventListener('click', () => {
  filtPanel.classList.remove('is-open');
  filtToggle.setAttribute('aria-expanded', 'false');
  filtToggle.focus({preventScroll:true});
  const y = $('#filterBar').getBoundingClientRect().top - $('#header').getBoundingClientRect().bottom - 8;
  window.scrollBy({top:y,behavior:'instant'});
});
selectedFilters.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const key = button.dataset.key;
  if (!selectedFacetKeys.includes(key)) return;
  const index = [...selectedFilters.children].indexOf(button);
  st[key] = '';
  if (key === 'pBrand') st.pModel = '';
  if (key === 'pBrand' || key === 'pModel') $('#pFind').value = '';
  refresh();
  const next = selectedFilters.children[index] || selectedFilters.lastElementChild;
  (next || (filtToggle.offsetWidth ? filtToggle : $('#sort'))).focus({preventScroll:true});
});
function updateFiltChrome() {
  const keys = selectedFacetKeys.filter(key => st[key]);
  const n = keys.length;
  selectedFilters.hidden = !n || st.special === 'favorites';
  selectedFilters.innerHTML = keys.map(key => {
    const field = document.getElementById(key);
    const label = field.getAttribute('aria-label');
    const value = field.value === st[key] ? field.selectedOptions[0]?.textContent || st[key] : st[key];
    const text = label + ' · ' + value;
    return `<button type="button" data-key="${key}" aria-label="Прибрати фільтр ${esc(text)}">${esc(text)} <span aria-hidden="true">×</span></button>`;
  }).join('');
  showMatches.textContent = current.length ? 'Показати ' + $('#count').textContent : 'Переглянути результати';
  if (filtBadge) {
    filtBadge.hidden = !n;
    filtBadge.textContent = String(n);
  }
  if (filtClear) filtClear.hidden = !n;
  if (filtToggle) filtToggle.classList.toggle('has-active', n > 0);
}
if (filtToggle && filtPanel) {
  filtToggle.addEventListener('click', () => {
    const open = filtPanel.classList.toggle('is-open');
    filtToggle.setAttribute('aria-expanded', String(open));
  });
}
if (filtClear) {
  filtClear.addEventListener('click', () => {
    FACET_RESET(); st.pBrand = ''; st.pModel = '';
    refresh();
  });
}
const _renderFacetsOrig = renderFacets;
renderFacets = function () {
  _renderFacetsOrig();
  updateFiltChrome();
};

/* ====================================================================
   Слайдер із постерами
   ==================================================================== */
function posterHTML(p, i) {
  const imgs = (p.image ? [p.image] : posterImgs[i]).slice(0, 3);
  return `<div class="slide theme-${esc(p.theme || 'plum')}${i === 0 ? ' on' : ''}" role="group" aria-roledescription="слайд" aria-label="${i + 1} з ${POSTERS.length}" data-i="${i}" ${i === 0 ? '' : 'aria-hidden="true"'}>
    <div class="slide-copy">
      <h2>${esc(p.title).replace(/(\d) +грн/g, '$1&nbsp;грн').replace(/\n/g, '<br>')}</h2>
      <p>${esc(p.text)}</p>
      <div class="cta-row">${(!p.href && p.links && p.links.length
        ? p.links.map((l, j) => `<button type="button" class="cta" data-poster="${i}" data-link="${j}" ${i === 0 ? '' : 'tabindex="-1"'}>${esc(l.label)}</button>`)
        : [`<button type="button" class="cta" data-poster="${i}" ${i === 0 ? '' : 'tabindex="-1"'}>${esc(p.cta)}</button>`]).join('')}</div>
    </div>
    ${p.mark ? `<div class="slide-mark" aria-hidden="true">${esc(p.mark)}</div>` : ''}
    <div class="slide-art" aria-hidden="true">${imgs.map((src, k) => `<figure style="--k:${k}"><img src="${esc(src)}" alt="" decoding="async"></figure>`).join('')}</div>
  </div>`;
}

function buildSlider() {
  const el = $('#slider');
  if (!POSTERS.length) { el.hidden = true; el.style.display = 'none'; return; }
  el.innerHTML = `<div class="slides">${POSTERS.map(posterHTML).join('')}</div>
    <button type="button" class="s-arrow prev" aria-label="Попередній слайд"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button>
    <button type="button" class="s-arrow next" aria-label="Наступний слайд"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>
    <div class="s-dots" role="tablist">${POSTERS.map((_, i) => `<button type="button" role="tab" class="${i === 0 ? 'on' : ''}" data-i="${i}" aria-label="Слайд ${i + 1}" aria-selected="${i === 0}"></button>`).join('')}</div>`;

  const go = (n) => {
    slideIdx = (n + POSTERS.length) % POSTERS.length;
    $$('.slide', el).forEach((s, i) => {
      const on = i === slideIdx;
      s.classList.toggle('on', on);
      s.setAttribute('aria-hidden', String(!on));
      $$('.cta', s).forEach((b) => { b.tabIndex = on ? 0 : -1; });
    });
    $$('.s-dots button', el).forEach((d, i) => { d.classList.toggle('on', i === slideIdx); d.setAttribute('aria-selected', String(i === slideIdx)); });
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileHome = matchMedia('(max-width: 768px)');
  const play = () => {
    clearInterval(slideTimer);
    if (mobileHome.matches || reduced.matches || document.hidden || el.contains(document.activeElement) ||
        (canHover && el.matches(':hover'))) return;
    slideTimer = setInterval(() => go(slideIdx + 1), 6500);
  };
  reduced.addEventListener('change', play);
  mobileHome.addEventListener('change', play);
  let start = null, swiped = false;
  el.addEventListener('keydown', (e) => {
    const dot = e.target.closest('.s-dots button');
    if (!dot || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    go(e.key === 'Home' ? 0 : e.key === 'End' ? POSTERS.length - 1 :
      Number(dot.dataset.i) + (e.key === 'ArrowRight' ? 1 : -1));
    $('.s-dots .on', el).focus({preventScroll:true});
  });
  el.addEventListener('click', (e) => {
    if (swiped && e.detail) { swiped = false; e.preventDefault(); return; }
    if (e.target.closest('.prev')) { go(slideIdx - 1); play(); }
    else if (e.target.closest('.next')) { go(slideIdx + 1); play(); }
    else if (e.target.closest('.s-dots button')) { go(+e.target.closest('button').dataset.i); play(); }
    else if (e.target.closest('[data-poster]')) {
      const b = e.target.closest('[data-poster]'), P = POSTERS[+b.dataset.poster];
      if (P.href) location.assign(P.href);
      else if (b.dataset.link !== undefined) openCatalog({ exactModel: P.links[+b.dataset.link].model });
      else openFilter({ ...P.filter });
    }
  });
  el.addEventListener('mouseenter', () => clearInterval(slideTimer));
  el.addEventListener('mouseleave', play);
  el.addEventListener('focusin', () => clearInterval(slideTimer));
  el.addEventListener('focusout', play);
  el.addEventListener('pointerdown', (e) => {
    swiped = false;
    if (!e.isPrimary || e.button !== 0) { start = null; return; }
    start = { id:e.pointerId, x:e.clientX, y:e.clientY };
  });
  el.addEventListener('pointercancel', () => { start = null; });
  el.addEventListener('pointerup', (e) => {
    if (start?.id !== e.pointerId) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) <= Math.max(50, Math.abs(dy))) return;
    swiped = true;
    go(slideIdx + (dx < 0 ? 1 : -1));
    play();
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? clearInterval(slideTimer) : play()));
  play();
}

function fillPosterImages() {
  POSTERS.forEach((p, i) => {
    if (p.image || !p.images) return;
    const pred = makePred(p.images);
    const seen = new Set(), out = [];
    const pool = p.images.scope === 'cases' || p.images.q ? freshPool() : DB.products;
    const q = p.images.q;
    for (const x of pool) {
      if (out.length >= 3) break;
      if (!x.available || !x.img || !pred(x)) continue;
      if (q && !x.s.includes(q)) continue;
      const d = design(x);
      if (seen.has(d)) continue;
      seen.add(d);
      out.push(x.img);
    }
    if (JSON.stringify(posterImgs[i]) === JSON.stringify(out) && posterImgs[i].length) return;
    posterImgs[i] = out;
    const art = $(`.slide[data-i="${i}"] .slide-art`);
    if (art) art.innerHTML = out.map((src, k) => `<figure style="--k:${k}"><img src="${esc(src)}" alt="" decoding="async"></figure>`).join('');
  });
}

/* ====================================================================
   Головна: «Новинки»
   ==================================================================== */
const newMap = new Map();
function renderNewShelf() {
  const seen = new Set(), picked = [];
  const home = edits.home || {};
  if (home.title) $('#newTitle').textContent = home.title;
  if (home.text) {
    let intro = $('#collectionIntro');
    if (!intro) {
      intro = document.createElement('p');
      intro.id = 'collectionIntro';
      $('#newGrid').before(intro);
    }
    intro.textContent = home.text;
  }
  const curated = home.ids?.length;
  const groups = curated
    ? makeGroups(home.ids.map(id => byId.get(id)).filter(Boolean), false)
    : makeGroups(freshPool().slice(0, 400), true);
  for (const g of groups) {
    const d = design(g.v[0]);
    if (!curated && seen.has(d)) continue;
    seen.add(d);
    picked.push(g);
    if (!curated && picked.length >= 10) break;
  }
  newMap.clear();
  picked.forEach((g) => newMap.set(g.k, g));
  $('#newGrid').innerHTML = picked.length ? picked.map(cardHTML).join('') : '<div class="empty"><p>Новинок поки немає.</p></div>';
}

/* ====================================================================
   Картка товару у вікні
   ==================================================================== */
const MATERIALS = [
  ['TPU + PC', /tpu\s*\+\s*pc/i], ['TPU', /\btpu\b(?!\s*\+\s*pc)/i], ['Силікон', /силикон|силікон|silicone|liquid/i],
  ['Штучна шкіра', /кожа|кожан|шкір|leather|эко/i], ['Пластик', /пластик|\bpc\b(?!\s*\+)/i], ['Метал', /metal|метал|алюмин|алюмін/i],
  ['Тканина', /ткан|fabric|текстил/i], ['Гідрогель', /гидрогел|гідрогел|hydrogel/i], ['Броньована плівка', /бронь|бронир|armor/i]
];
const FEATURES = [
  ['MagSafe / Magnetic', /magnetic|magsafe|магнит|магніт/i], ['Захист камери', /камер|camera|camshield/i],
  ['Кільце-підставка', /\bring\b|подставк|підставк|кольц|кільц/i], ['Кишеня для карток', /карман|кишен|визитк|візитк|card ?holder|картхолд/i],
  ['Протиударний', /ударопроч|противоудар|протиудар|army|defender|armor|shockproof/i], ['Матове покриття', /матов|matte/i],
  ['Антишпигун', /приват|антишпион|privacy/i], ['Блискітки / стрази', /блест|стразы|стрази|glitter|shining/i],
  ['З принтом', /itsprint|принт|\bprint\b/i]
];
const MODS = new Set(['dark', 'light', 'deep', 'pale', 'темний', 'світлий', 'темно', 'светло', 'світло']);
const GLASS_KINDS = /\b(2\.5d|2d|3d|4d|5d|6d|9d|10d|21d)\b/i;
const TYPE_NAME = { cases: 'Чохол', glass: 'Захисне скло', film: 'Захисна плівка', cables: 'Кабель / зарядний пристрій', other: '' };

function compatOf(p) {
  const i = p.material ? p.name.lastIndexOf(' для ') : String(p.name).search(/\sдля\s/i);
  if (i < 0) return '';
  let t = p.name.slice(i + 5).replace(/\s*\(\s*\d+[.,]\d+\s*["”″']*\s*\)/g, '').trim().split(/\s+/);
  while (t.length > 1) {
    const w = t[t.length - 1].toLowerCase();
    if (w === '/' || w === '-' || canonColor(w) || MODS.has(w)) t.pop(); else break;
  }
  return toUk(t.join(' ').replace(/\s*\/\s*/g, ' / ')).replace(/[\s/]+$/, '');
}

function catPath(id) {
  const out = [];
  for (let c = catById.get(id), n = 0; c && n < 6; c = catById.get(c.parentId), n++) out.unshift(c.name);
  return out.join(' › ');
}

function specRows(p, g) {
  const t = typeOf(p), n = p.name || '', rows = [];
  const add = (k, v) => { if (v) rows.push([k, v]); };
  add('Виробник', p.br);
  add('Артикул', p.sku);
  add('Тип товару', TYPE_NAME[t]);
  if (t === 'cases') {
    const forms = formsOf(p).filter((f) => f !== 'Накладка (задня панель)' || !BOOK_RE.test(n));
    add('Форм-фактор', forms.filter((f) => f !== 'З принтом').slice(0, 3).join(', '));
  }
  add('Матеріал', p.material || MATERIALS.filter(([, re]) => re.test(n)).slice(0, 2).map((m) => m[0]).join(', '));
  if (t === 'glass') add('Тип скла', (n.match(GLASS_KINDS) || [])[1]?.toUpperCase());
  add('Колір', colorsOf(p).join(' / ') || (!p.material && g && g.v.length > 1 ? ukLabel(g.lb[g.i]) : ''));
  add('Сумісність', compatOf(p));
  const diag = n.match(/\(\s*(\d+[.,]\d+)\s*["”″']*\s*\)/);
  add('Діагональ екрана', diag ? `${diag[1].replace(',', '.')}"` : '');
  add('Особливості', FEATURES.filter(([, re]) => re.test(n)).map((f) => f[0]).join(', '));
  add('Категорія', catById.get(p.category)?.name);
  if (p.oldPrice && p.oldPrice > p.price) add('Знижка', `−${Math.round((1 - p.price / p.oldPrice) * 100)}% (було ${money(p.oldPrice)})`);
  add('Повна назва', p.u);
  return rows;
}

/* Комплект «чохол + скло/плівка» для тієї ж моделі зі знижкою */
const bundleCache = new Map();
const BAD_PROTECT = /на\s*камер|камер[иыу]\s*\(|для\s+камер|об['’ʼ]?єктив|\(\s*тил\s*\)|задн|privacy|приват/i;
const TECH_PACK = /тех\.?\s*пак|без\s+упак/i;
// Compare complete model names so Pro, Max, Plus and network variants stay distinct.
const modelKeys = new WeakMap();
function deviceKey(p) {
  if (!modelKeys.has(p)) {
    const raw = compatOf(p).split('/')[0];
    const words = tokens(raw).filter(w => w !== 'apple');
    modelKeys.set(p, words.length >= 2 && /[0-9]|iphone/.test(words.join(' ')) ? words.join(' ') : '');
  }
  return modelKeys.get(p);
}
function pairable(p, q) {
  return p?.available && q?.available && p.price > 0 && q.price > 0 &&
    !p.custom && !q.custom && typeOf(p) === 'cases' && ['glass','film'].includes(typeOf(q)) &&
    !BAD_PROTECT.test(q.name) && !!deviceKey(p) && deviceKey(p) === deviceKey(q);
}
function partners(p) {
  if (!p?.available || !p.price || p.custom || !['cases','glass','film'].includes(typeOf(p))) return [];
  const key = deviceKey(p);
  if (!key || (typeOf(p) !== 'cases' && BAD_PROTECT.test(p.name))) return [];
  const cacheKey = typeOf(p) + ':' + key;
  if (bundleCache.has(cacheKey)) return bundleCache.get(cacheKey);
  const kinds = typeOf(p) === 'cases' ? ['glass','film'] : ['cases'];
  const hint = key.split(' ').sort((a,b)=>b.length-a.length)[0];
  const lists = kinds.map(()=>[]);
  for (const q of DB.products) {
    if (!q.available || !q.s.includes(hint)) continue;
    const ix = kinds.indexOf(typeOf(q));
    if (ix < 0 || !(typeOf(q) === 'cases' ? pairable(q,p) : pairable(p,q))) continue;
    lists[ix].push(q);
  }
  const result = lists.flatMap(list => list.sort((a,b) =>
    Number(TECH_PACK.test(a.name))-Number(TECH_PACK.test(b.name)) || a.price-b.price).slice(0,8));
  if (printDone) bundleCache.set(cacheKey,result);
  return result;
}
const disc = (n) => Math.round(n * (100 - BUNDLE_DISCOUNT) / 100);
function pairPrice(p,q) {
  const old = p.price + q.price, now = disc(p.price) + disc(q.price);
  return '<b>'+money(now)+'</b> <s>'+money(old)+'</s><small>Економія '+money(old-now)+'</small>';
}
function bundleHTML(p) {
  if (!BUNDLE_DISCOUNT) return '';
  const choices = partners(p);
  if (!choices.length) return '';
  const q = choices[0];
  return `<div class="bundle ms-kit">
    <div class="bundle-h">Зберіть комплект <span>−${BUNDLE_DISCOUNT}%</span></div>
    <label>${typeOf(p)==='cases'?'Оберіть скло або плівку':'Оберіть чохол'}
      <select data-partner>${choices.map(item=>`<option value="${esc(item.id)}">${typeLabel(typeOf(item))} · ${money(item.price)} · ${esc(item.orderName)}</option>`).join('')}</select>
    </label>
    <div class="ms-choice">${pairPreview(p,q)}</div>
    <button type="button" class="bundle-add" data-bundle="${esc(q.id)}">Додати комплект</button></div>`;
}
function pairPreview(p,q) {
  return `${thumb(q)}<div>${esc(q.orderName)}<div class="bundle-pr">${pairPrice(p,q)}</div></div>`;
}
$('#pd').addEventListener('change', e => {
  if (!e.target.matches('[data-partner]')) return;
  const kit = e.target.closest('.ms-kit'), p = pdG.v[pdG.i], q = byId.get(e.target.value);
  kit.querySelector('.ms-choice').innerHTML = pairPreview(p,q);
  kit.querySelector('[data-bundle]').dataset.bundle = q.id;
});

/* «З цим товаром купують» */
const ALSO = {
  ring: { label: 'Кільце-тримач', re: /ring holder|кольцо-держатель|кільце-тримач|попсокет|popsocket/i, max: 600 },
  lanyard: { label: 'Шнурок для телефону', cat: /шнурки для телефону/i, re: /^шнур(ок|ки)\s/i },
  car: { label: 'Автотримач', cat: /тримачі магнітні/i },
  cableC: { label: 'Кабель USB-C', cat: /^usb to type-c$/i },
  cableL: { label: 'Кабель Lightning', cat: /^usb to lightning$/i },
  charger: { label: 'Мережева зарядка', cat: /мережеві зп/i },
  bank: { label: 'Повербанк', cat: /портативні зп/i }
};
const alsoCache = new Map();
function alsoPick(slot) {
  if (alsoCache.has(slot)) return alsoCache.get(slot);
  const def = ALSO[slot];
  const ids = def.cat ? new Set(DB.categories.filter((c) => def.cat.test(c.name)).flatMap((c) => branch(c.id))) : null;
  let best = null;
  for (const q of DB.products) {
    if (!q.available || !q.price || (ids && !ids.has(q.category))) continue;
    if (def.re && (!def.re.test(q.name) || typeOf(q) === 'cases' || q.price > def.max)) continue;
    if (!best || q.price < best.price) best = q;
  }
  if (printDone) alsoCache.set(slot, best);
  return best;
}
function alsoItems(p) {
  const t = typeOf(p), out = [];
  const add = (label, q) => { if (q && q.id !== p.id && !out.some((o) => o.q.k === q.k)) out.push({ label, q }); };
  if (t === 'cases' || t === 'glass' || t === 'film') {
    if (t !== 'cases') add('Чохол для вашої моделі', partners(p)[0]);
    if (t === 'cases') {
      const n = (/iphone\s*(\d+)/i.exec(p.name) || [])[1];
      const light = /iphone/i.test(p.name) && (/iphone\s*(x|se)/i.test(p.name) || (n && +n < 15));
      add(ALSO.ring.label, alsoPick('ring'));
      add(ALSO.lanyard.label, alsoPick('lanyard'));
      add(ALSO.car.label, alsoPick('car'));
      const cb = light ? 'cableL' : 'cableC';
      add(ALSO[cb].label, alsoPick(cb));
    } else {
      add(ALSO.ring.label, alsoPick('ring'));
      add(ALSO.lanyard.label, alsoPick('lanyard'));
    }
  } else if (t === 'cables') {
    add(ALSO.charger.label, alsoPick('charger'));
    add(ALSO.bank.label, alsoPick('bank'));
  }
  return out.slice(0, 4);
}
function alsoHTML(p) {
  const items = alsoItems(p);
  if (!items.length) return '';
  return `<div class="also"><div class="also-h">З цим товаром купують</div><div class="also-row">${items.map(({ label, q }) => `
    <div class="also-card">${thumb(q)}
      <small>${esc(label)}</small>
      <span class="also-n">${esc(q.u)}</span>
      <b>${money(q.price)}</b>
      <button type="button" class="also-add" data-add="${esc(q.id)}">У кошик</button></div>`).join('')}</div></div>`;
}

let pdG = null, pdQuick = false;
const recentMap = new Map();
let recentIds = [];
try { const r = JSON.parse(localStorage.getItem('ms_recent_v1') || '[]'); if (Array.isArray(r)) recentIds = r.filter(x => typeof x === 'string').slice(0, 12); } catch {}
function renderRecent() {
  const grid = $('#recentGrid');
  recentMap.clear();
  const groups = recentIds.map(id => byId.get(id)).filter(Boolean).map(groupFor).filter((g,i,a) => a.findIndex(x=>x.k===g.k)===i);
  groups.forEach(g=>recentMap.set(g.k,g));
  grid.innerHTML = groups.map(cardHTML).join('');
  $('#recentShelf').hidden = !groups.length;
}
function rememberProduct(p) {
  recentIds = [p.id, ...recentIds.filter(id=>id!==p.id && byId.get(id)?.k!==p.k)].slice(0,12);
  try { localStorage.setItem('ms_recent_v1',JSON.stringify(recentIds)); } catch {}
  renderRecent();
}
bindGrid($('#recentGrid'),()=>recentMap);
$('#recentClear').addEventListener('click',()=>{recentIds=[];try{localStorage.removeItem('ms_recent_v1');}catch{}renderRecent();});
function pdHTML(g) {
  ensureNames(g);
  const p = g.v[g.i], multi = g.v.length > 1;
  const chips = multi ? `<div class="vgroup"><div class="vtitle">${p.material ? 'Матеріал' : 'Колір / дизайн'}: <b>${esc(ukLabel(g.lb[g.i]))}</b></div>
    <div class="vchips" role="group" aria-label="Варіанти товару">${g.v.map((q, i) => {
      const hex = q.material ? '' : colorOf(g.lb[i]);
      const dot = hex ? `<i class="dot${hex === 'clear' ? ' clear' : ''}" ${hex !== 'clear' ? `style="--c:${hex}"` : ''}></i>` : '';
      return `<button type="button" class="vchip${i === g.i ? ' on' : ''}${q.available ? '' : ' off'}" data-i="${i}" aria-pressed="${i === g.i}">${dot}${esc(ukLabel(g.lb[i]))}</button>`;
    }).join('')}</div></div>` : '';
  return `<form method="dialog"><button class="x" aria-label="Закрити">×</button></form>
    <div class="pd">
      <div class="pd-media">${p.img ? `<button type="button" class="ms-zoom" aria-label="Збільшити фото" aria-pressed="false"><img src="${esc(p.img)}" alt="${esc(p.u)}"><span>Збільшити фото ⊕</span></button>` : '<div class="ph" style="aspect-ratio:3/4">Фото відсутнє</div>'}</div>
      <div class="pd-info">
        <h2>${esc(p.u)}</h2>
        ${st.exactModel && modelProducts([p], st.exactModel, false).length ? `<p class="view-note">Для моделі ${esc(st.exactModel)}</p>` : ''}
        ${p.description ? `<p style="white-space:pre-line">${esc(p.description)}</p>` : ''}
        <div class="pd-meta">
          <span>${esc(p.br)}${p.sku ? `${p.br ? ' · ' : ''}арт. ${esc(p.sku)}` : ''}</span>
          ${p.available ? '<span class="badge-stock">В наявності</span>' : '<span class="badge-out">Немає в наявності</span>'}
          ${pdQuick ? '<button type="button" class="pd-share" data-full>Детальніше →</button>' : ''}
          <button type="button" class="pd-share" data-share>Поділитися посиланням</button>
        </div>
        <p class="price big">${priceHTML(p)}</p>
        ${chips}
        <button class="buy" id="add" type="button" ${p.available ? '' : 'disabled'}>${p.available ? 'У кошик' : 'Немає в наявності'}</button>
        ${promoOk(p) ? `<div class="promo-pd"><b>🎄 Акція ${esc(PROMO_3FOR2.badge)}</b><span>Додайте в кошик 3 чохли до ${PROMO_3FOR2.maxPrice} грн — найдешевший коштуватиме ${money(PROMO_3FOR2.freePrice)}</span></div>` : ''}
        ${bundleHTML(p)}
        ${pdQuick ? '' : alsoHTML(p)}
        <dl>${specRows(p, g).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      </div>
    </div>`;
}

/* Окремі адреси товарів: /p/<id>/<slug> */
const TR = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', ы: 'y', э: 'e', ъ: '', ё: 'io' };
const slugify = (t) => String(t).toLowerCase().replace(/[а-яіїєґёыэъ]/g, (c) => TR[c] ?? '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
const productHash = (g) => { const p = g.v[g.i]; return urlFor(`/p/${encodeURIComponent(p.id)}/${slugify(g.nm || p.u)}`); };
function groupFor(p) {
  const variants = groupIndex.get(p.k) || [p];
  const v = p.material ? [...variants].sort((a, b) => a.price - b.price) : variants;
  return { k: p.k, v, i: Math.max(0, v.indexOf(p)) };
}
function productMeta(g) {
  const p = g.v[g.i];
  document.title = `${g.nm} — Mobil Svit`;
  let ld = $('#ldProduct');
  if (!ld) { ld = document.createElement('script'); ld.id = 'ldProduct'; ld.type = 'application/ld+json'; document.head.append(ld); }
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Product', name: p.u, sku: p.sku || undefined, image: p.img || undefined,
    brand: p.br ? { '@type': 'Brand', name: p.br } : undefined,
    offers: { '@type': 'Offer', price: p.price, priceCurrency: 'UAH', availability: p.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: location.href }
  });
}
function showVariantCount(dialog) {
  const list = $('.vchips', dialog);
  if (!list || list.scrollHeight <= list.clientHeight) return;
  const hint = document.createElement('small');
  hint.className = 'variant-count';
  hint.textContent = 'Варіантів: ' + list.childElementCount + ' · Гортайте список';
  list.before(hint);
  const selected = $('.on', list);
  if (selected) list.scrollTop = selected.getBoundingClientRect().top - list.getBoundingClientRect().top - 5;
}

function openProduct(g, fromRoute = false, quick = false) {
  const d = $('#pd');
  ensureNames(g);
  hit('product', g.nm);
  pdG = g; pdQuick = quick;
  d.classList.toggle('ms-full-product', !quick);
  rememberProduct(g.v[g.i]);
  d.innerHTML = pdHTML(g);
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  showVariantCount(d);
  if (!fromRoute && !quick) {
    if (lastViewHash === null) lastViewHash = here() + location.search;
    history.pushState({ productFrom: lastViewHash }, '', productHash(g));
  }
  if (!quick) productMeta(g);
  if (!printDone) whenFull(() => { if (pdG === g && d.open) { const focusIndex = d.querySelector('.vchip:focus')?.dataset.i;
    d.innerHTML = pdHTML(g);
    showVariantCount(d);
    if (focusIndex !== undefined) d.querySelector(`.vchip[data-i="${focusIndex}"]`)?.focus({preventScroll:true});
    if (!pdQuick) productMeta(g); } });
}
$('#pd').addEventListener('close', () => {
  $('#ldProduct')?.remove();
  if (closingByRoute) { closingByRoute = false; return; }
  document.title = pageTitle();
  if (here().startsWith('/p/')) {
    // Only step back if this storefront created the product history entry.
    if (lastViewHash && history.state?.productFrom === lastViewHash) {
      returningFromProduct = true;
      history.back();
    } else {
      history.replaceState(null, '', urlFor(lastViewHash || '/'));
    }
  }
});
$('#pd').addEventListener('click', (e) => {
  const d = e.currentTarget;
  if (e.target === d) { d.close(); return; }
  if (e.target.closest('[data-full]')) { openProduct(pdG); return; }
  const zoom = e.target.closest('.ms-zoom');
  if (zoom) {
    const large = zoom.classList.toggle('zoomed');
    const label = large ? 'Зменшити фото' : 'Збільшити фото';
    zoom.setAttribute('aria-pressed', String(large));
    zoom.setAttribute('aria-label', label);
    $('span', zoom).textContent = label + (large ? ' ⊖' : ' ⊕');
    return;
  }
  const chip = e.target.closest('.vchip');
  if (chip && pdG) {
    const offset = chip.getBoundingClientRect().top;
    const scroll = chip.parentElement.scrollTop;
    pdG.i = +chip.dataset.i;
    d.innerHTML = pdHTML(pdG);
    showVariantCount(d);
    rememberProduct(pdG.v[pdG.i]);
    if (!pdQuick) { history.replaceState(history.state, '', productHash(pdG)); productMeta(pdG); }
    const selector = `.card[data-k="${CSS.escape(pdG.k)}"]`;
    const selected = pdG.v[pdG.i];
    if (selected.material) {
      for (const [id, map] of [['grid', gridMap], ['newGrid', newMap], ['recentGrid', recentMap]]) {
        const group = map.get(pdG.k);
        const card = $(`#${id} ${selector}`);
        const index = group?.v.indexOf(selected);
        if (card && index >= 0) {
          group.i = index;
          updateCard(card, group);
        }
      }

    } else {
      const card = $(selector);
      if (card) updateCard(card, pdG);
    }
    const active = $('.vchip.on', d);
    if (active) {
      active.parentElement.scrollTop = scroll;
      d.scrollTop += active.getBoundingClientRect().top - offset;
      active.focus({ preventScroll: true });
    }
    return;
  }
  if (e.target.closest('[data-share]')) {
    const btn = e.target.closest('[data-share]');
    const done = () => { btn.textContent = 'Посилання скопійовано ✓'; };
    if (navigator.share) navigator.share({ title: pdG.nm, url: new URL(productHash(pdG),location.href).href }).catch(() => {});
    else navigator.clipboard?.writeText(new URL(productHash(pdG),location.href).href).then(done, () => { prompt('Скопіюйте посилання', new URL(productHash(pdG),location.href).href); });
    return;
  }
  const ab = e.target.closest('[data-add]');
  if (ab) {
    addToCart(ab.dataset.add);
    ab.textContent = 'Додано ✓';
    ab.classList.add('done');
    return;
  }
  const bb = e.target.closest('[data-bundle]');
  if (bb && pdG) {
    if (!addBundle(pdG.v[pdG.i].id, bb.dataset.bundle)) return;
    d.close();
    drawCart();
    $('#cartD').showModal();
    return;
  }
  if (e.target.closest('#add')) {
    addToCart(pdG.v[pdG.i].id);
    d.close();
    drawCart();
    $('#cartD').showModal();
  }
});

/* ====================================================================
   Кошик
   ==================================================================== */
const unitPrice = (i) => { const p = byId.get(i.id); return !p ? 0 : i.d ? disc(p.price) : p.price; };
// Акція 1+1=3: з кожних 3 чохлів (до maxPrice грн) найдешевший — за freePrice.
// Комплекти «чохол + скло/плівка» (уже зі знижкою) в акції не беруть участі.
const promoEligible = (i) => { const p = byId.get(i.id); return !i.d && promoOk(p); };
function promoFree() {
  const units = [];
  cart.forEach((i) => { if (promoEligible(i)) { const pr = byId.get(i.id).price; for (let q = 0; q < i.qty; q++) units.push({ i, pr }); } });
  units.sort((x, y) => y.pr - x.pr);
  const free = new Map();
  for (let j = 2; j < units.length; j += 3) free.set(units[j].i, (free.get(units[j].i) || 0) + 1);
  return free;
}
const lineSum = (i, free) => unitPrice(i) * i.qty - (free.get(i) || 0) * (unitPrice(i) - PROMO_3FOR2.freePrice);
const cartTotal = () => { const f = promoFree(); return cart.reduce((a, i) => a + lineSum(i, f), 0); };
function promoNote() {
  let n = 0;
  cart.forEach((i) => { if (promoEligible(i)) n += i.qty; });
  if (!n) return '';
  const left = (3 - n % 3) % 3;
  if (left) return `<div class="promo-note">🎄 Акція ${esc(PROMO_3FOR2.badge)}: додайте ще ${left} ${left === 1 ? 'чохол' : 'чохли'} до ${PROMO_3FOR2.maxPrice} грн — найдешевший коштуватиме ${money(PROMO_3FOR2.freePrice)}</div>`;
  return `<div class="promo-note ok">🎉 Акція ${esc(PROMO_3FOR2.badge)} застосована — найдешевший чохол за ${money(PROMO_3FOR2.freePrice)}</div>`;
}
const unitHTML = (i, p, fr = 0) => money(unitPrice(i)) + (i.d ? ` <s class="old">${money(p.price)}</s> <em class="bd">комплект −${i.d}%</em>` : '') + (fr ? ` <em class="bd">${esc(PROMO_3FOR2.badge)}: ${fr} шт. по ${money(PROMO_3FOR2.freePrice)}</em>` : '');
const thumb = (p) => (p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : '<span class="line-ph"></span>');
const qtyHTML = (i, n) => `<span class="qty"><button type="button" data-n="${n}" data-d="-1" aria-label="Менше">−</button><span>${i.qty}</span><button type="button" data-n="${n}" data-d="1" aria-label="Більше">+</button></span>`;

// Cart recommendations: only known compatible categories / connector types.
function cartRecommendations() {
  const selected = cart.map(i => byId.get(i.id)).filter(Boolean);
  const ids = new Set(selected.map(p => p.id));
  const groups = new Set(selected.map(p => p.k).filter(Boolean));
  const out = [], rules = new Map();
  for (const p of selected) {
    if (['cases','glass','film'].includes(typeOf(p)) && deviceKey(p)) {
      const paired = !cart.some(i=>i.id===p.id && !i.g);
      for (const q of paired ? [] : partners(p)) {
        const kind = typeOf(q);
        if (selected.some(x=>typeOf(x)===kind && deviceKey(x)===deviceKey(p))) continue;
        const key = kind+'|'+deviceKey(p);
        if (!rules.has(key)) rules.set(key,{q, base:p, label:TYPE_NAME[kind]+' для вашої моделі'});
      }
      if (!selected.some(x=>ALSO.charger.cat.test(catPath(x.category)))) {
        rules.set('charger',{label:'Блок USB-C PD · потрібен кабель із USB-C з боку блока',
          test:q=>/^СЗУ .*PD\s*20W.*\(1USB-C\)/i.test(q.name) && ALSO.charger.cat.test(catPath(q.category))});
      }
    }
    if (/мережеві зп|портативні зп/i.test(catPath(p.category))) {
      const ports = (p.name.match(/\([^)]*\)/g)||[]).join(' ');
      for (const [port, prefix] of [[/\bUSB-A\b/i,'USB'],[/\bUSB-C\b/i,'Type-C']]) {
        if (!port.test(ports)) continue;
        for (const end of ['Type-C','Lightning']) {
          const cat = prefix+' to '+end;
          rules.set(cat,{label:'Кабель '+cat+' · перевірте роз’єм пристрою',test:q=>catById.get(q.category)?.name === cat});
        }
      }
    }
  }
  for (const rule of rules.values()) {
    if (rule.q) {
      if (!ids.has(rule.q.id)) { out.push(rule); ids.add(rule.q.id); }
      continue;
    }
    let best = null;
    for (const q of DB.products) {
      if (!q.available || !(q.price > 0) || ids.has(q.id) || (q.k && groups.has(q.k)) || !rule.test(q)) continue;
      if (!best || q.price < best.price) best = q;
    }
    if (best) { out.push({q:best,label:rule.label}); ids.add(best.id); if(best.k) groups.add(best.k); }
    if (out.length >= 5) break;
  }
  return out.slice(0, 5);
}
function drawCartRecommendations() {
  const el = $('#cartRecommendations');
  const items = cart.length ? cartRecommendations() : [];
  const free = promoFree();
  function kitAction(base,q) {
    if (!base || !BUNDLE_DISCOUNT || !cart.some(i=>i.id===base.id && !i.g && !free.has(i)) ||
        (promoOk(base) && free.size)) return '';
    return `<div class="ms-upgrade">Разом • ${pairPrice(base,q)}
      <button type="button" data-upgrade="${esc(base.id)}" data-extra="${esc(q.id)}">Створити комплект −${BUNDLE_DISCOUNT}%</button></div>`;
  }
  el.hidden = !items.length;
  el.innerHTML = items.length ? `<h3>Доповніть своє замовлення</h3><p>Корисні аксесуари до ваших покупок</p><div class="cart-rec-list">${items.map(({q,label,base})=>`<div class="cart-rec-item">${thumb(q)}<div class="cart-rec-info"><small>${esc(label)}</small><span>${esc(q.u)}</span><b>${money(q.price)}</b></div><button type="button" data-cart-rec="${esc(q.id)}" aria-label="Додати ${esc(q.u)} до кошика">+</button>${kitAction(base,q)}</div>`).join('')}</div>` : '';
}
$('#cartRecommendations').addEventListener('click', e => {
  const upgrade = e.target.closest('[data-upgrade]');
  if (upgrade) {
    const line = cart.find(i=>!i.g && i.id===upgrade.dataset.upgrade);
    if (line && addBundle(line.id,upgrade.dataset.extra)) {
      if (--line.qty === 0) cart.splice(cart.indexOf(line),1);
      drawCart();
    }
    return;
  }
  const b = e.target.closest('[data-cart-rec]');
  if (!b) return;
  const p = byId.get(b.dataset.cartRec);
  if (!p?.available || !(p.price > 0) || cart.some(i=>i.id===p.id)) return;
  addToCart(p.id); drawCart();
});

function designEditHTML(p) {
  return p.editable ? `<button type="button" class="link-btn design-edit" data-edit-design="${esc(p.id)}">Редагувати дизайн</button>` : '';
}

function refreshPairs() {
  cart = cart.filter(i=>byId.get(i.id)?.available);
  for (const i of cart) {
    if (!i.g) { delete i.d; continue; }
    const group = cart.filter(x=>x.g===i.g);
    const [a,b] = group.map(x=>byId.get(x.id));
    if (BUNDLE_DISCOUNT && group.length===2 && group[0].qty===group[1].qty &&
        (pairable(a,b) || pairable(b,a))) i.d = BUNDLE_DISCOUNT;
    else { delete i.g; delete i.d; }
  }
}
function drawCart() {
  if (!printDone && cart.some((i) => !byId.has(i.id))) {
    $('#cartRecommendations').hidden = true;
    $('#lines').innerHTML = '<p class="muted">Завантажуємо…</p>';
    whenFull(drawCart);
    return;
  }
  refreshPairs();
  const free = promoFree();
  $('#lines').innerHTML = cart.length
    ? promoNote() + cart.map((i, n) => {
      const p = byId.get(i.id);
      return `<div class="line">
        <div class="cart-image">${thumb(p)}
          <button type="button" class="cart-remove" data-del="${n}" aria-label="${i.g ? 'Видалити комплект' : 'Видалити з кошика'}: ${esc(p.orderName || p.u)}" title="${i.g ? 'Видалити комплект' : 'Видалити з кошика'}">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>
          </button>
        </div>
        <span class="line-name">${esc(p.orderName || p.u)}<small>${unitHTML(i, p, free.get(i) || 0)}</small>${designEditHTML(p)}</span>
        ${qtyHTML(i, n)}
        <b class="price">${money(lineSum(i, free))}</b></div>`;
    }).join('')
    : '<p class="muted">Кошик порожній</p>';
  drawCartRecommendations();
  $('#cartFoot').hidden = !cart.length;
  $('#cartTotal').textContent = money(cartTotal());
  save();
  if (st.view === 'checkout') renderSummary();
}
function addToCart(id) {
  const l = cart.find((i) => i.id === id && !i.g);
  hit('cart', byId.get(id)?.u);
  l ? l.qty++ : cart.push({ id, qty: 1 });
  save();
}
function addBundle(a, b) {
  if (typeOf(byId.get(a)) !== 'cases') [a,b] = [b,a];
  if (!BUNDLE_DISCOUNT || !pairable(byId.get(a),byId.get(b))) return false;
  const g = `${a}+${b}`, ex = cart.filter((i) => i.g === g);
  if (ex.length === 2) ex.forEach((i) => i.qty++);
  else {
    cart = cart.filter((i) => i.g !== g);
    cart.push({ id: a, qty: 1, d: BUNDLE_DISCOUNT, g }, { id: b, qty: 1, d: BUNDLE_DISCOUNT, g });
  }
  return true;
}
async function changeCart(e) {
  const edit = e.target.closest('[data-edit-design]');
  if (edit) {
    edit.disabled = true;
    const source = edit.closest('#cartD') ? 'cart' : 'checkout';
    const opened = await customCase.openDesign(edit.dataset.editDesign, source);
    edit.disabled = false;
    if (!opened && edit.isConnected) {
      edit.textContent = 'Макет недоступний для редагування';
      edit.disabled = true;
    }
    return;
  }
  const list = e.currentTarget;
  function restoreControl(index, direction) {
    const n = Math.min(index, cart.length - 1);
    const selector = direction ? `[data-n="${n}"][data-d="${direction}"]` : `[data-del="${n}"]`;
    const next = list.querySelector(selector) || (list.id === 'lines' && $('#cartD .x'));
    if (next) next.focus({preventScroll:true});
  }
  const del = e.target.closest('[data-del]');
  if (del) {
    const l = cart[+del.dataset.del];
    cart = l.g ? cart.filter((x) => x.g !== l.g) : cart.filter((x) => x !== l);
    drawCart();
    restoreControl(+del.dataset.del);
    return;
  }
  const b = e.target.closest('button[data-n]');
  if (!b) return;
  const i = cart[+b.dataset.n];
  const grp = i.g ? cart.filter((x) => x.g === i.g) : [i];
  grp.forEach((x) => { x.qty += +b.dataset.d; });
  if (i.qty < 1) cart = cart.filter((x) => !grp.includes(x));
  drawCart();
  restoreControl(+b.dataset.n, b.dataset.d);
}
$('#cartBtn').addEventListener('click', () => { drawCart(); $('#cartD').showModal(); });
$('#cartD').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#lines').addEventListener('click', changeCart);
$('#sumLines').addEventListener('click', changeCart);
$('#backShop').addEventListener('click', () => $('#cartD').close());
$('#toCheckout').addEventListener('click', () => { $('#cartD').close(); $('#coDone').hidden = true; navigate('checkout'); });
$('#coShop').addEventListener('click', () => { clearFilters(); });

/* ====================================================================
   Оформлення замовлення (Нова пошта / Укрпошта → Google Таблиця)
   ==================================================================== */
// Nova Poshta: one standard parcel up to 2 kg, sent from Odesa.
let npPlace = null;
function npEstimate(total, city, branch, payment, place) {
  const label = city.trim().toLowerCase();
  const selected = place?.value === city ? place : null;
  const name = (selected?.name || label).toLowerCase().replace(/^(?:місто|м)\.?\s+/u,'').split(',')[0].trim();
  const kind = (selected?.kind?.trim() || label).toLowerCase();
  const rural = /^(?:село|селище|смт|с-ще|с|сел)(?:[.\s]|$)/u.test(kind) || name === 'казанка';
  const urban = /^(?:місто|м)(?:[.\s]|$)/u.test(kind) || ['одеса','київ','львів'].includes(name);
  const cod = payment === 'Післяплата' && total > 0 ? 2000 + Math.round(total * 2) : 0;
  const base = rural ? 120 : !urban ? null : name === 'одеса' ? 70 : 90;
  const delivery = base == null ? null : base + (/поштомат|почтомат/iu.test(branch) ? 10 : 0);
  const exact = Math.round(total * 100) + delivery * 100 + cod;
  const rounded = Math.ceil(exact / 500) * 500;
  return { delivery, fee: cod / 100, rounding: delivery == null ? 0 : (rounded - exact) / 100,
    payable: delivery == null ? null : rounded / 100 };
}
function currentEstimate(total) {
  return carrierNP() ? npEstimate(total, $('#oCity').value, $('#oBranch').value, $('#oPay').value, npPlace) : null;
}
function costRow(label, value) {
  return '<div style="display:flex;justify-content:space-between;gap:8px;margin:6px 0;font-size:14px"><span>'+label+'</span><b>'+value+'</b></div>';
}
function estimateRows(q, receipt = false) {
  if (q.delivery == null) return costRow('Доставка', receipt ? 'за тарифами перевізника' : 'Виберіть населений пункт зі списку');
  return costRow('Доставка', money(Math.round((q.delivery + q.fee + q.rounding) * 100) / 100));
}
function updateEstimate() {
  const total = cartTotal(), q = currentEstimate(total);
  const ship = $('#coSum .co-ship'), sum = $('#sumTotal'), buttonSum = $('#coSubmitTotal');
  let box = $('#npEstimate');
  if (!box) {
    box = document.createElement('div');
    box.id = 'npEstimate';
    box.setAttribute('aria-live','polite');
    ship.after(box);
  }
  ship.querySelector('span').textContent = q ? 'Товари' : 'Доставка';
  ship.querySelector('b').textContent = q ? money(total) : 'за тарифами перевізника';
  box.innerHTML = q && total ? estimateRows(q) : '';
  const known = q?.payable != null && total > 0;
  sum.parentNode.querySelector('span').textContent = known ? 'Загальна вартість' : 'За товари';
  buttonSum.parentNode.firstChild.textContent = known ? 'Загальна вартість ' : 'До сплати за товари ';
  sum.textContent = buttonSum.textContent = money(known ? q.payable : total);
}
function renderSummary() {
  const empty = !cart.length;
  const free = promoFree();
  $('#sumLines').innerHTML = promoNote() + cart.map((i, n) => {
    const p = byId.get(i.id);
    return `<div class="sum-line">${thumb(p)}
      <div class="sum-name"><span>${esc(p.orderName || p.u)}</span><button type="button" class="sum-del" data-del="${n}" aria-label="Видалити">🗑</button></div>${designEditHTML(p)}
      <div class="sum-meta"><div>${qtyHTML(i, n)}<small>${unitHTML(i, p, free.get(i) || 0)} × ${i.qty}</small></div><b>${money(lineSum(i, free))}</b></div></div>`;
  }).join('');
  updateEstimate();

  const done = !$('#coDone').hidden;
  $('#order').hidden = empty || done;
  $('#coSum').hidden = empty || done;
  $('#coEmpty').hidden = !(empty && !done);
}
function renderCheckout() {
  if (!printDone && cart.some((i) => !byId.has(i.id))) { whenFull(renderCheckout); return; }
  refreshPairs();
  save();
  if (cart.length) $('#coDone').hidden = true;
  syncCarrier();
  renderSummary();
}

const carrierNP = () => $('#oCarrier').value === 'Нова пошта';
function syncCarrier() {
  const np = carrierNP();
  $('#oBranchL').textContent = np ? 'Відділення / поштомат' : 'Відділення Укрпошти';
  $('#oBranch').placeholder = np ? 'Напр.: Відділення №12 або Поштомат №3456' : 'Поштовий індекс та/або адреса відділення';
}
$('#oCarrier').addEventListener('change', () => { resetBranch(); syncCarrier(); });

$('#oPhone').addEventListener('input', (e) => {
  let d = e.target.value.replace(/\D/g, '');
  if (d.length > 9 && d.startsWith('380')) d = d.slice(3);
  else if (d.startsWith('0')) d = d.slice(1);
  d = d.slice(0, 9);
  e.target.value = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 9)].filter(Boolean).join(' ');
});

async function npCall(modelName, calledMethod, methodProperties) {
  const r = await fetch('https://api.novaposhta.ua/v2.0/json/', {
    method: 'POST',
    body: JSON.stringify({ apiKey: NOVA_POSHTA_KEY, modelName, calledMethod, methodProperties })
  });
  if (!r.ok) throw new Error('NP HTTP ' + r.status);
  const j = await r.json();
  if (!j.success) throw new Error('NP: ' + (j.errors || []).concat(j.errorCodes || []).join('; '));
  return j.data;
}
const userErr = (m) => Object.assign(new Error(m), { user: true });

function autocomplete(input, fetcher, onPick) {
  const box = document.createElement('ul');
  box.id = input.id + 'Suggestions';
  box.className = 'ac-list';
  box.hidden = true;
  box.setAttribute('role', 'listbox');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', box.id);
  input.setAttribute('aria-expanded', 'false');
  input.parentNode.classList.add('ac');
  input.parentNode.appendChild(box);
  let items = [], idx = -1, timer, seq = 0;
  const hide = () => {
    box.hidden = true;
    idx = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  const mark = () => {
    $$('li[data-i]', box).forEach((li, i) => {
      li.classList.toggle('on', i === idx);
      li.setAttribute('aria-selected', String(i === idx));
    });
    const option = box.children[idx];
    if (option) {
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    }
  };
  const render = (list, note) => {
    items = list; idx = -1;
    box.innerHTML = list.length
      ? list.map((x, i) => `<li role="option" id="${box.id}-${i}" data-i="${i}">${esc(x.label)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</li>`).join('')
      : `<li class="ac-note">${esc(note || 'Нічого не знайдено — введіть вручну')}</li>`;
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  const pick = (i) => {
    const x = items[i];
    if (!x) return;
    input.value = x.value; hide();
    bad(input, false);
    onPick && onPick(x);
  };
  const reset = () => { clearTimeout(timer); ++seq; hide(); };
  const run = () => {
    reset();
    const my = seq;
    timer = setTimeout(async () => {
      try {
        const list = await fetcher(input.value.trim());
        if (my !== seq || document.activeElement !== input) return;
        list === null ? hide() : render(list);
      } catch (e) {
        if (my !== seq) return;
        if (!e.user) console.warn('Підказки не завантажились:', e);
        if (document.activeElement === input) render([], e.user ? e.message : 'Підказки недоступні — введіть вручну');
      }
    }, 250);
  };
  input.addEventListener('input', run);
  input.addEventListener('focus', run);
  input.addEventListener('blur', reset);
  input.addEventListener('keydown', (e) => {
    if (box.hidden || !items.length) return;
    if (e.key === 'ArrowDown') { idx = (idx + 1) % items.length; mark(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { idx = (idx - 1 + items.length) % items.length; mark(); e.preventDefault(); }
    else if (e.key === 'Enter' && idx >= 0) { pick(idx); e.preventDefault(); }
    else if (e.key === 'Escape') hide();
  });
  box.addEventListener('mousedown', (e) => { if (e.target.closest('li[data-i]')) e.preventDefault(); });
  box.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) pick(+li.dataset.i);
  });
  return reset;
}

let cityRef = '';
function resetBranch() {
  $('#oBranch').value = '';
  resetBranchSuggestions();
}
$('#oCity').addEventListener('input', () => { cityRef = ''; npPlace = null; resetBranch(); updateEstimate(); });
$('#oBranch').addEventListener('input', updateEstimate);
$('#oPay').addEventListener('change', updateEstimate);
$('#oCarrier').addEventListener('change', updateEstimate);
autocomplete($('#oCity'), async (q) => {
  if (!NOVA_POSHTA_KEY || q.length < 2) return null;
  const data = await npCall('Address', 'searchSettlements', { CityName: q, Limit: 10 });
  return (data[0]?.Addresses || []).filter((x) => x.DeliveryCity)
    .map((x) => ({ value: x.Present, label: x.Present, ref: x.DeliveryCity, name: x.MainDescription, kind: x.SettlementTypeCode || x.SettlementTypeDescription || x.Present }));
}, (x) => { cityRef = x.ref; npPlace = x; resetBranch(); updateEstimate(); });

const resetBranchSuggestions = autocomplete($('#oBranch'), async (q) => {
  if (!NOVA_POSHTA_KEY || !carrierNP()) return null;
  if (!cityRef) throw userErr('Спочатку виберіть місто зі списку підказок');
  const data = await npCall('AddressGeneral', 'getWarehouses', { CityRef: cityRef, FindByString: q, Language: 'UA', Limit: 30 });
  return data.map((w) => ({ value: w.Description, label: w.Description }));
}, updateEstimate);

async function sendOrder(payload) {
  const init = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) };
  try {
    const r = await fetch(ORDER_ENDPOINT, init);
    const j = await r.json().catch(() => null);
    if (j && j.ok === false) throw new Error(j.error || 'server');
  } catch (e) {
    if (e.name !== 'TypeError') throw e;
    await fetch(ORDER_ENDPOINT, { ...init, mode: 'no-cors' });
  }
}

// Checkout requires a readable receipt. Reviews and analytics keep their own flow.
let pendingCheckout = null;
function orderReceipt(order) {
  const date = new Date(order.createdAt).toLocaleString('uk-UA',{timeZone:'Europe/Kyiv'});
  const designOf = (id) => (order.designs || []).find((d) => d.id === id);
  const thumb = (i) => {
    const d = i.design && designOf(i.design);
    const b64 = d && String(d.preview || '').replace(/[^A-Za-z0-9+/=]/g, '');
    return b64 ? `<img class="ms-rc-img" src="data:image/jpeg;base64,${b64}" alt="Ваш дизайн чохла" width="44" height="88">` : '';
  };
  return `<section class="ms-receipt">
    <header class="ms-rc-head">
      <h3>Mobil Svit</h3>
      <div>Чек замовлення · ${esc(date)} (Київ)</div>
    </header>
    <div class="ms-rc-body">
      <div class="ms-rc-id">№ ${esc(order.id)}</div>
      ${order.items.map(i=>`<div class="ms-entry">${thumb(i)}<div class="ms-rc-name"><b>${esc(i.name)}</b><br>
        <small>${i.sku ? 'Арт. '+esc(i.sku)+' · ' : ''}${i.qty} × ${money(i.price)}</small></div>
        <b>${money(i.sum)}</b></div>`).join('')}
      ${costRow('Товари', money(order.total))}
      ${order.shippingEstimate ? estimateRows(order.shippingEstimate, true) : ''}
      ${order.shippingEstimate?.payable != null ? '<div class="ms-rc-total"><span>Загальна вартість</span><strong>'+money(order.shippingEstimate.payable)+'</strong></div>' : ''}
      <div class="ms-rc-meta">
        <div class="ms-rc-pay"><small>Оплата</small><b>${esc(order.payment)}</b></div>
        <div class="ms-rc-ship"><small>Доставка</small><b>${esc(order.carrier)}</b></div>
      </div>
      <div class="ms-rc-to">
        <small>Отримувач</small>
        <b>${esc(order.name)}</b>
        <span>${esc(order.phone)}</span>
        <span>${esc(order.city)}, ${esc(order.branch)}</span>
      </div>
      <p class="ms-rc-thanks">Дякуємо, що обрали Mobil Svit</p>
      <button type="button" class="buy" id="msPrint">Друк / Зберегти PDF</button>
    </div>
  </section>`;
}
async function sendConfirmedOrder(payload) {
  if (!ORDER_ENDPOINT) throw new Error('Missing order endpoint');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(ORDER_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!response.ok) throw new Error('Order not confirmed');
    const receipt = await response.json();
    if (receipt?.ok !== true || receipt.id !== payload.id) throw new Error('Order not confirmed');
    return receipt;
  } finally {
    clearTimeout(timeout);
  }
}

function bad(el, message) {
  const target = el.closest('.phone') || el;
  const id = el.id + '-error';
  let hint = document.getElementById(id);
  target.classList.toggle('bad', !!message);
  if (!message) {
    hint?.remove();
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
    return;
  }
  if (!hint) {
    hint = document.createElement('small');
    hint.className = 'field-error';
    hint.id = id;
    target.after(hint);
  }
  hint.textContent = message;
  el.setAttribute('aria-invalid', 'true');
  el.setAttribute('aria-describedby', id);
}
$('#order').addEventListener('input', ({target}) => {
  if (target.hasAttribute('aria-invalid')) bad(target, false);
});
$('#oCarrier').addEventListener('change', () => {
  const branch = $('#oBranch');
  if (branch.hasAttribute('aria-invalid')) bad(branch, carrierNP() ?
    'Вкажіть відділення або поштомат' : 'Вкажіть відділення Укрпошти');
});
$('#order').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, fd = new FormData(f), msg = $('#msg'), btn = $('#orderBtn');
  if (btn.disabled || fd.get('website')) return;
  msg.className = '';
  msg.textContent = '';
  const name = String(fd.get('name')).trim().replace(/\s+/g, ' ');
  const digits = String(fd.get('phone')).replace(/\D/g, '');
  const city = String(fd.get('city')).trim(), branch = String(fd.get('branch')).trim();
  const checks = [
    [f.elements.name, name.split(' ').length >= 2, 'Вкажіть прізвище та імʼя'],
    [f.elements.phone, digits.length === 9, 'Введіть 9 цифр після +380'],
    [f.elements.city, city.length >= 2, 'Вкажіть місто'],
    [f.elements.branch, branch.length >= 1, carrierNP() ? 'Вкажіть відділення або поштомат' : 'Вкажіть відділення Укрпошти']
  ];
  let first = null;
  checks.forEach(([el, ok, message]) => {
    bad(el, ok ? '' : message);
    if (!ok && !first) first = el;
  });
  if (first) {
    first.focus({ preventScroll: true });
    first.closest('.co-row').scrollIntoView({block:'center', behavior:'instant'});
    return;
  }
  if (!cart.length) { msg.textContent = 'Кошик порожній'; msg.className = 'err'; return; }

  const promo = promoFree();
  const items = cart.flatMap((i) => {
    const p = byId.get(i.id), fr = promo.get(i) || 0, nm = (p.orderName || p.u) + (i.d ? ` (комплект −${i.d}%)` : '');
    const row = (qty, price, name) => ({ id: i.id, name, sku: p.sku, price, qty, sum: price * qty, design: p.custom ? i.id : undefined });
    const out = [];
    if (i.qty - fr > 0) out.push(row(i.qty - fr, unitPrice(i), nm));
    if (fr) out.push(row(fr, PROMO_3FOR2.freePrice, `${nm} (акція ${PROMO_3FOR2.badge})`));
    return out;
  });
  const customIds = [...new Set(cart.filter((i) => byId.get(i.id)?.custom).map((i) => i.id))];
  const details = {
    name, phone: '+380' + digits, nocall: !!fd.get('nocall'),
    carrier: fd.get('carrier'), city, branch, payment: fd.get('payment'),
    comment: String(fd.get('comment') || '').trim(),
    items, total: cartTotal(), shippingEstimate: currentEstimate(cartTotal())
  };
  const signature = JSON.stringify(details);
  if (pendingCheckout && pendingCheckout.signature !== signature) {
    msg.textContent = `Підтвердження замовлення ${pendingCheckout.payload.id} не отримано. Відновіть попередні дані для повторної спроби або зверніться до магазину, щоб не оформити дубль.`;
    msg.className = 'err';
    return;
  }
  const cartBeforeSend = JSON.stringify(cart);
  btn.disabled = true;
  msg.textContent = 'Надсилаю…';
  let payload;
  try {
    if (!pendingCheckout) {
      const designs = customIds.length ? await getDesigns(customIds) : [];
      if (!designs || (customIds.length && designs.length !== customIds.length)) {
        msg.textContent = 'Макет чохла не знайдено в памʼяті браузера. Видаліть цей товар із кошика й створіть дизайн ще раз.';
        msg.className = 'err';
        return;
      }
      const suffix = Array.from(crypto.getRandomValues(new Uint8Array(6)), n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
      payload = { ...details, id: 'MS-' + Date.now().toString(36).toUpperCase() + suffix, createdAt: new Date().toISOString() };
      if (designs.length) payload.designs = designs;
      pendingCheckout = { signature, payload };
    } else {
      payload = pendingCheckout.payload;
    }
    await sendConfirmedOrder(payload);
  } catch {
    msg.textContent = payload
      ? `Не отримали підтвердження замовлення ${payload.id}. Повторіть спробу на цій сторінці з тими самими даними або зверніться до магазину з номером замовлення.`
      : 'Не вдалося підготувати замовлення. Спробуйте ще раз.';
    msg.className = 'err';
    return;
  } finally {
    btn.disabled = false;
  }
  pendingCheckout = null;
  if (cartBeforeSend === JSON.stringify(cart)) {
    forgetDesigns(customIds);
    cart = [];
    save();
  }
  f.reset();
  npPlace = null;
  cityRef = '';
  resetBranch();
  $('#coDone').innerHTML = `<h2>Дякуємо! Замовлення ${esc(payload.id)} прийнято</h2>
    <p>${payload.nocall ? 'Ми відправимо замовлення без дзвінка.' : 'Ми зателефонуємо вам для підтвердження.'}</p>
    ${orderReceipt(payload)}
    <a class="buy co-link" href="./">На головну</a>`;
  $('#msPrint').onclick = () => window.print();
  $('#coDone').hidden = false;
  $('#coDone').focus({ preventScroll: true });
  btn.disabled = false;
  msg.textContent = '';
  renderSummary();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ====================================================================
   Пошук, фільтри, кнопки
   ==================================================================== */
let timer;
$('#cartTotal').setAttribute('aria-live', 'polite');
const searchBox = $('#smartSuggestions');
const queryInput = $('#q');
queryInput.closest('.search-wrap').addEventListener('focusout', e => {
  if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) hideSuggestions();
});
function hideSuggestions() { searchBox.hidden = true; $('#q').setAttribute('aria-expanded','false'); }
function submitSmart() {
  clearTimeout(timer); hideSuggestions();
  const q = $('#q').value.trim();
  openCatalog({q}); $('#q').value = q; $('#clearSearch').hidden = !q;
}
function showSuggestions() {
  const q = $('#q').value.trim();
  if (searchBox.contains(document.activeElement)) return;
  if (q.length < 2 || document.activeElement !== queryInput) return hideSuggestions();
  const matches = smartMatches(DB.products.filter(p=>p.available),q);
  const seen = new Set(); const rows = [];
  for (const p of matches) { if(seen.has(p.k)) continue; seen.add(p.k); rows.push(p); if(rows.length===6) break; }
  searchBox.innerHTML = rows.map(p=>`<button type="button" class="smart-row" data-smart-id="${esc(p.id)}">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : '<span></span>'}<span>${esc(p.u)}</span><b>${money(p.price)}</b></button>`).join('') + `<button type="button" class="smart-all">${rows.length?'Усі результати':'Нічого не знайдено — переглянути каталог'}</button>`;
  searchBox.scrollTop = 0;
  searchBox.hidden=false; $('#q').setAttribute('aria-expanded','true');
}
$('#q').addEventListener('input', () => { clearTimeout(timer); $('#clearSearch').hidden=!$('#q').value; hideSuggestions(); timer=setTimeout(()=>{showSuggestions(); if(!printDone) whenFull(showSuggestions);},220); });
$('#q').addEventListener('focus',showSuggestions);
$('#q').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submitSmart();} if(e.key==='Escape')hideSuggestions(); if(e.key==='ArrowDown'&&!searchBox.hidden){e.preventDefault();searchBox.querySelector('button')?.focus();}});
searchBox.addEventListener('keydown',e=>{if(e.key==='Escape'){ $('#q').focus(); hideSuggestions(); } if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault(); const a=[...searchBox.querySelectorAll('button')]; const i=a.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1); (a[i]||$('#q')).focus();}});
searchBox.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return; if(b.classList.contains('smart-all')) { if (!searchBox.querySelector('.smart-row')) queryInput.value=''; return submitSmart(); }const p=byId.get(b.dataset.smartId)||DB.products.find(p=>String(p.id)===b.dataset.smartId);hideSuggestions();if(p){const g=groupFor(p);ensureNames(g);openProduct(g);}});
document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))hideSuggestions();});
$('#clearSearch').addEventListener('click',()=>{clearTimeout(timer);$('#q').value='';$('#clearSearch').hidden=true;hideSuggestions();queryInput.focus();st.q='';if(st.view==='catalog')refresh();});
$('#cat').addEventListener('change', (e) => { st.cat = e.target.value; refresh(); });
$('#sort').addEventListener('change', (e) => { st.sort = e.target.value; refresh(); });
$('#stock').addEventListener('change', (e) => { st.stock = e.target.checked; refresh(); });
$('#resetModelBtn').addEventListener('click', () => { clearTimeout(timer); hideSuggestions(); clearFilters(); navigate('home'); });
$('#more').addEventListener('click', more);
$('#newBtn').addEventListener('click', () => openCatalog({ special: 'new' }));
$('#allNewBtn').addEventListener('click', () => openCatalog({ special: 'new' }));
$('#arrBtn').addEventListener('click', () => openCatalog({ special: 'arrivals' }));
$('#logo').addEventListener('click', (e) => { if (here() === '/') { e.preventDefault(); clearFilters(); route(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });
document.addEventListener('click', (e) => {
  if (st.activeBrand && !e.target.closest('.navbar') && !e.target.closest('.mega-menu')) closeMega();
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver((en) => { if (en[0].isIntersecting && !$('#more').hidden) more(); }, { rootMargin: '700px' }).observe($('#more'));
}

bindGrid($('#grid'), () => gridMap);
bindGrid($('#newGrid'), () => newMap);

/* ====================================================================
   Доставка й оплата, обмін, контакти, відгуки
   ==================================================================== */
const INFO_ICONS = {
  truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18.5" r="1.4"/><circle cx="17" cy="18.5" r="1.4"/>',
  return: '<path d="M9 7H5V3M5 7a8 8 0 1 1-1 6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'
};
const infoIco = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${INFO_ICONS[n]}</svg>`;

const formatPhone = (raw) => {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('380')) {
    return `+38 (${d.slice(2, 5)}) ${d.slice(5, 8)}-${d.slice(8, 10)}-${d.slice(10, 12)}`;
  }
  return raw;
};

function contactItems() {
  const tg = SHOP.telegram ? SHOP.telegram.replace(/^@/, '') : '';
  const ig = SHOP.instagram ? SHOP.instagram.replace(/^@/, '') : '';
  const vb = SHOP.viber ? SHOP.viber.replace(/[^\d+]/g, '') : '';
  return [
    SHOP.phone && ['Телефон', formatPhone(SHOP.phone), `tel:${SHOP.phone.replace(/[^\d+]/g, '')}`],
    SHOP.viber && ['Viber', formatPhone(SHOP.viber), `viber://chat?number=${encodeURIComponent(vb)}`],
    SHOP.telegram && ['Telegram', '@' + tg, `https://t.me/${tg}`],
    SHOP.instagram && ['Instagram', '@' + ig, `https://instagram.com/${ig}`],
    SHOP.email && ['E-mail', SHOP.email, `mailto:${SHOP.email}`],
    SHOP.hours && ['Графік', SHOP.hours, ''],
    SHOP.address && ['Адреса', SHOP.address, '']
  ].filter(Boolean);
}

const contactLine = ([k, v, href]) => `<li><span>${esc(k)}</span>${href ? `<a href="${esc(href)}"${/^https/.test(href) ? ' target="_blank" rel="noopener"' : ''}>${esc(v)}</a>` : `<b>${esc(v)}</b>`}</li>`;

const TRUST_TAGS = {
  delivery: ['Нова пошта', 'Укрпошта', 'Післяплата'],
  return: ['14 днів на обмін', 'Без зайвих питань']
};


/* ====================================================================
   Плитки категорій на головній
   ==================================================================== */
const HOME_CATS = [
  { title: 'Чохли', hint: 'Для всіх моделей', re: /чохол|чехол|бампер|накладк/i, filter: { scope: 'cases' } },
  { title: 'Захисне скло', hint: '9D, кераміка, PET', re: /скл[оа]|стекл|glass/i, filter: { scope: 'glassfilm' } },
  { title: 'Кабелі', hint: 'Type-C, Lightning', re: /дата.?кабел|кабель(?!.*сзу)/i, filter: { re: /дата.?кабел|кабель/i, title: 'Кабелі' } },
  { title: 'Зарядки', hint: 'СЗУ, АЗУ, PD', re: /\bсзу\b|\bазу\b|charger|зарядн/i, filter: { re: /\bсзу\b|\bазу\b|charger/i, title: 'Зарядні пристрої' } },
  { title: 'Power Bank', hint: 'Портативні АКБ', re: /power.?bank|повербанк|павербанк|внешн\S*\s+аккумул|зовнішн\S*\s+акумул/i, filter: { re: /power.?bank|повербанк|павербанк/i, title: 'Power Bank' } },
  { title: 'Автотримачі', hint: 'В авто та на стіл', re: /автотримач|автодержател|holder|тримач/i, filter: { re: /автотримач|автодержател|holder|тримач/i, title: 'Тримачі' } },
  { title: 'Навушники', hint: 'Дротові та TWS', re: /навушник|наушник|headset|earbud|tws/i, filter: { re: /навушник|наушник|headset|earbud|tws/i, title: 'Навушники' } },
  { title: 'Колонки', hint: 'Bluetooth та портативні', re: /колонк|speaker/i, filter: { re: /колонк|speaker/i, title: 'Колонки' } },
  { title: 'Свій дизайн', hint: 'Друк за 2 дні', href: 'custom', re: null }
];

function pickCatImg(re) {
  if (!re || !DB.products) return '';
  const hit = DB.products.find((p) => p.available && p.img && re.test(p.name || ''));
  return hit ? hit.img : '';
}

function renderCatTiles() {
  const grid = $('#catTilesGrid');
  if (!grid) return;
  grid.innerHTML = HOME_CATS.map((c, i) => {
    const img = c.re ? pickCatImg(c.re) : '';
    const style = img ? ` style="background-image:url('${esc(img)}')"` : '';
    const tag = c.href ? 'a' : 'button';
    const extra = c.href ? ` href="${esc(c.href)}"` : ` type="button" data-cat-tile="${i}"`;
    return `<${tag} class="cat-tile"${extra}>
      <span class="cat-tile-copy"><b>${esc(c.title)}</b><span>${esc(c.hint)}</span></span>
      <span class="cat-tile-img"${style} aria-hidden="true"></span>
    </${tag}>`;
  }).join('');
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cat-tile]');
  if (!btn) return;
  const c = HOME_CATS[+btn.dataset.catTile];
  if (!c || !c.filter) return;
  openFilter({ ...c.filter, title: c.filter.title || c.title });
});

// Добірки принтів на головній: відбір за словами в назві дизайну
const PRINT_THEMES = {
  ua: ['Принти «Україна»', /ukrain|україн|тризуб|прапор|вишиванк|жовто-блакитн|захисник|(?<![a-zа-яіїєґ])(герб|herb|зсу)(?![a-zа-яіїєґ])/i],
  cats: ['Принти з котами', /кошен|котик|кішк|(?<![a-zа-яіїєґ])(cats?|kitten|кіт|коти)(?![a-zа-яіїєґ])/i],
  flowers: ['Квіти', /квіт|троянд|лаванд|бузок|сакур|іриси|(?<![a-zа-яіїєґ])(маки|roses?|flowers?)(?![a-zа-яіїєґ])/i],
  animals: ['Тварини', /панди|акула|гекон|дракон|йоркшир|maltipoo|мальтіпу|(?<![a-zа-яіїєґ])(вовк|лев|сова|лама)(?![a-zа-яіїєґ])/i],
  hearts: ['Серця та кохання', /сердеч|серце|кохан|кохаю|(?<![a-zа-яіїєґ])(hearts?|love)(?![a-zа-яіїєґ])/i],
  xmas: ['Подарунок на свята', /christmas|new year|різдв|новорі|новий рік|сніговик|ялинк/i],
};
// Плитки з фото: беремо чохол із самої добірки, коли принти довантажились
const themeBox = document.querySelector('.theme-picks');
if (themeBox) {
  themeBox.innerHTML = Object.entries(PRINT_THEMES).map(([k, [title]]) =>
    `<button type="button" data-theme-pick="${k}"><span>${title.replace(/^Принти (з )?/, '').replace(/[«»]/g, '').replace(/^котами$/, 'Коти')}</span></button>`).join('');
  if (!lite) whenFull(() => Object.entries(PRINT_THEMES).forEach(([k, [, re]]) => {
    const p = DB.products.find((x) => x.available && x.img && x.material && re.test(x.name) && /iphone/i.test(x.name))
      || DB.products.find((x) => x.available && x.img && x.material && re.test(x.name));
    if (!p) return;
    const img = new Image();
    img.alt = ''; img.loading = 'lazy'; img.src = p.img;
    themeBox.querySelector(`[data-theme-pick="${k}"]`).prepend(img);
  }));
}
document.addEventListener('click', (e) => {
  const t = PRINT_THEMES[e.target.closest('[data-theme-pick]')?.dataset.themePick];
  if (t) openFilter({ title: t[0], scope: 'cases', re: t[1] });
});

const SOC_ICO = {
  tg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.9 4.3 18.7 19.5c-.2 1.1-.9 1.4-1.8.9l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.5-.6-.2L6.2 13 1.4 11.5c-1-.3-1-1 .2-1.5L20.4 2.8c.9-.3 1.6.2 1.5 1.5z"/></svg>',
  vb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.2c-3.900 0-7.300.5-8.800 2C2.200 5.200 1.900 6.700 1.900 9.700c0 3 .4 5.600 2.600 7.200.700.500 1.600.800 2.400 1V21c0 .6.700.8 1.100.4l2.300-2.400c.5 0 1 .1 1.700.1 3.900 0 7.300-.5 8.800-2 1-1 1.400-2.600 1.400-5.600S20.800 5.800 19.300 4.200C17.800 2.800 15.300 2.200 12 2.200z"/><path fill="#10151f" d="M9.2 6.700c-.3-.1-.6 0-.8.200-.6.500-.8 1.100-.5 1.900.8 2.100 2.200 3.700 4.400 4.800.7.300 1.300.4 1.800-.2.400-.4.500-.8.100-1.100l-.9-.6c-.3-.2-.6-.1-.8.100l-.3.300c-.1.100-.3.100-.5 0-1-.5-1.900-1.400-2.400-2.500-.1-.2-.1-.3 0-.4l.3-.3c.2-.2.300-.5.100-.8l-.5-.9c-.1-.2-.3-.4-.5-.4z"/></svg>',
  ig: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5.2"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.4" cy="6.6" r=".6" fill="currentColor"/></svg>'
};

function renderInfoBlocks() {
  const contacts = contactItems();
  const tg = SHOP.telegram ? SHOP.telegram.replace(/^@/, '') : '';
  const vb = SHOP.viber ? SHOP.viber.replace(/[^\d+]/g, '') : '';

  const cards = INFO.map((b) => {
    const tags = (TRUST_TAGS[b.id] || []).map((t) => `<span>${esc(t)}</span>`).join('');
    return `<article class="trust-card">
      <div class="trust-top"><i>${infoIco(b.icon)}</i>${tags ? `<div class="trust-tags">${tags}</div>` : ''}</div>
      <h3>${esc(b.title)}</h3>
      <p>${esc(b.summary)}</p>
      <button type="button" class="link-btn" data-info="${esc(b.id)}">Докладніше →</button>
    </article>`;
  });

  const quickChats = [
    tg && `<a class="chat-pill tg" href="https://t.me/${esc(tg)}" target="_blank" rel="noopener">Telegram</a>`,
    vb && `<a class="chat-pill vb" href="viber://chat?number=${encodeURIComponent(vb)}">Viber</a>`
  ].filter(Boolean).join('');

  cards.push(`<article class="trust-card">
    <div class="trust-top"><i>${infoIco('phone')}</i>${quickChats ? `<div class="trust-chats">${quickChats}</div>` : ''}</div>
    <h3>Контакти</h3>
    ${contacts.length ? `<ul class="contact-list">${contacts.slice(0, 3).map(contactLine).join('')}</ul>` : '<p>Після оформлення замовлення ми звʼяжемося з вами для підтвердження.</p>'}
    <button type="button" class="link-btn" data-info="contacts">Усі контакти →</button>
  </article>`);

  $('#trust').innerHTML = cards.join('');
  renderCatTiles();

  $('#footLinks').innerHTML = `
    <div class="foot-col">
      <span class="foot-h">Покупцям</span>
      ${INFO.map((b) => `<button type="button" data-info="${esc(b.id)}">${esc(b.title)}</button>`).join('')}
      <button type="button" data-info="contacts">Контакти</button>
    </div>
    <div class="foot-col">
      <span class="foot-h">Магазин</span>
      <a href="catalog">Каталог товарів</a>
      <a href="custom">Свій дизайн чохла</a>
      <button type="button" id="footTrack">Відстежити замовлення</button>
    </div>`;
  $('#footTrack')?.addEventListener('click', () => { trackD.showModal(); $('#trackQ').focus(); });

  $('#footContacts').innerHTML = contacts.length
    ? `<span class="foot-h">Звʼязок з нами</span><ul class="contact-list">${contacts.slice(0, 4).map(contactLine).join('')}</ul>`
    : '';

  const social = $('#footSocial');
  if (social) {
    const bits = [];
    const ig = SHOP.instagram
      ? (/^https?:\/\//i.test(SHOP.instagram) ? SHOP.instagram : `https://instagram.com/${SHOP.instagram.replace(/^@/, '')}`)
      : '';
    if (tg) bits.push(`<a class="soc-tg" href="https://t.me/${esc(tg)}" target="_blank" rel="noopener" aria-label="Telegram">${SOC_ICO.tg}</a>`);
    if (vb) bits.push(`<a class="soc-vb" href="viber://chat?number=${encodeURIComponent(vb)}" aria-label="Viber">${SOC_ICO.vb}</a>`);
    if (ig) bits.push(`<a class="soc-ig" href="${esc(ig)}" target="_blank" rel="noopener" aria-label="Instagram">${SOC_ICO.ig}</a>`);
    social.innerHTML = bits.join('');
  }
  const copy = $('#footCopy');
  if (copy) copy.textContent = `© ${new Date().getFullYear()} Mobil Svit`;

  initReviews();
}

/* ====================================================================
   Відгуки покупців (зберігаються в Google Таблиці, вкладка «Відгуки»)
   ==================================================================== */
const REV_PAGE = 5;
const REV_LABELS = ['Погано', 'Задовільно', 'Добре', 'Дуже добре', 'Відмінно'];
const REV_STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z"/></svg>';
const rev = { list: [], total: 0, stats: null, loading: false, loaded: false, failed: false, started: false };

const revStars = (n) => `<span class="rv-stars" role="img" aria-label="Оцінка ${n} з 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= Math.round(n) ? 'on' : ''}">${REV_STAR}</i>`).join('')}</span>`;
const revDate = (s) => {
  const d = new Date(s);
  return isNaN(d) ? '' : d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }) + ' р.';
};

async function revLoad(more) {
  if (!ORDER_ENDPOINT || rev.loading) { if (!ORDER_ENDPOINT) { rev.failed = true; rev.loaded = true; renderReviews(); } return; }
  rev.loading = true; renderReviews();
  try {
    const r = await fetch(`${ORDER_ENDPOINT}?action=reviews&offset=${more ? rev.list.length : 0}&limit=${REV_PAGE}`);
    const j = await r.json();
    if (!j || !j.ok) throw new Error('bad');
    rev.list = more ? rev.list.concat(j.reviews || []) : (j.reviews || []);
    rev.total = j.total || 0;
    rev.stats = j.stats || null;
    rev.failed = false;
  } catch (e) { rev.failed = true; }
  rev.loading = false; rev.loaded = true; renderReviews();
}

function renderReviews() {
  const box = $('#reviews');
  const s = rev.stats;
  const count = s ? s.count : 0;
  const dist = (s && s.dist) || [0, 0, 0, 0, 0];
  const aside = `<aside class="rv-sum">
      <h2 id="revTitle">Відгуки</h2>
      ${count ? `<div class="rv-avg"><b>${Number(s.avg).toFixed(2).replace(/0$/, '')}</b>${revStars(s.avg)}</div>
        <p class="rv-cnt">На основі ${count} ${count % 10 === 1 && count % 100 !== 11 ? 'відгуку' : 'відгуків'}</p>
        <ul class="rv-bars">${[5, 4, 3, 2, 1].map((n) => `<li><span>${n} <i>${REV_STAR}</i></span><div><em style="width:${count ? (dist[n - 1] / count * 100).toFixed(1) : 0}%"></em></div><b>${dist[n - 1]}</b></li>`).join('')}</ul>`
        : '<p class="rv-cnt">Поки що немає оцінок</p>'}
      <button type="button" class="rv-write" id="rvWrite">Написати відгук</button>
    </aside>`;
  let main;
  if (!rev.loaded) main = '<p class="rv-note">Завантажуємо відгуки…</p>';
  else if (rev.failed && !rev.list.length) main = '<p class="rv-note">Не вдалося завантажити відгуки. Спробуйте оновити сторінку пізніше.</p>';
  else if (!rev.list.length) main = '<p class="rv-note">Поки що немає відгуків. Будьте першим!</p>';
  else main = `<div class="rv-list">${rev.list.map((r) => `<article class="rv-item">
        <header><b>${esc(r.name || 'Покупець')}</b>${revStars(r.rating)}<time>${esc(revDate(r.date))}</time></header>
        ${r.pros ? `<p><span>Переваги:</span> ${esc(r.pros)}</p>` : ''}
        ${r.cons ? `<p><span>Недоліки:</span> ${esc(r.cons)}</p>` : ''}
        ${r.comment ? `<p>${esc(r.comment)}</p>` : ''}
      </article>`).join('')}</div>
      ${rev.list.length < rev.total ? `<button type="button" class="rv-more" id="rvMore"${rev.loading ? ' disabled' : ''}>${rev.loading ? 'Завантажуємо…' : 'Завантажити ще'}</button>` : ''}`;
  box.innerHTML = `<div class="rv-wrap">${aside}<div class="rv-main">${main}</div></div>`;
  box.hidden = false;
}

function initReviews() {
  const box = $('#reviews');
  renderReviews();
  box.addEventListener('click', (e) => {
    if (e.target.closest('#rvWrite')) openReviewForm();
    else if (e.target.closest('#rvMore')) revLoad(true);
  });
  const go = () => { if (!rev.started) { rev.started = true; revLoad(false); } };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((en, ob) => { if (en[0].isIntersecting) { ob.disconnect(); go(); } }, { rootMargin: '600px' }).observe(box);
  } else go();
}

const revD = $('#revD'), revForm = $('#revForm');
let revRating = 0;
function revSyncBtn() {
  const f = new FormData(revForm);
  const hasText = ['pros', 'cons', 'comment'].some((k) => String(f.get(k) || '').trim());
  $('#rvSend').disabled = !(revRating && hasText);
}
function revSetRating(n) {
  revRating = n;
  $('#rvPick').querySelectorAll('button').forEach((b) => {
    const v = +b.dataset.v;
    b.classList.toggle('on', v <= n);
    b.setAttribute('aria-checked', String(v === n));
  });
  revSyncBtn();
}
$('#rvPick').innerHTML = REV_LABELS.map((l, i) => `<button type="button" role="radio" aria-checked="false" data-v="${i + 1}" aria-label="${l}">${REV_STAR}<small>${l}</small></button>`).join('');
$('#rvPick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) revSetRating(+b.dataset.v); });
revForm.addEventListener('input', revSyncBtn);
$('#rvCancel').addEventListener('click', () => revD.close());

function openReviewForm() {
  revForm.reset(); revSetRating(0);
  const m = $('#rvMsg'); m.textContent = ''; m.className = 'rv-msg';
  revD.showModal();
}

revForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(revForm), msg = $('#rvMsg'), btn = $('#rvSend');
  msg.className = 'rv-msg';
  if (fd.get('website')) { revD.close(); return; }
  if (!revRating) { msg.textContent = 'Оберіть оцінку.'; msg.classList.add('err'); return; }
  let last = 0; try { last = +localStorage.getItem('ms_rev_t') || 0; } catch (e2) {}
  if (Date.now() - last < 60000) { msg.textContent = 'Зачекайте хвилинку перед наступним відгуком.'; msg.classList.add('err'); return; }
  if (!ORDER_ENDPOINT) { msg.textContent = 'Відгуки тимчасово недоступні.'; msg.classList.add('err'); return; }
  const payload = {
    action: 'review', rating: revRating,
    name: String(fd.get('name') || '').trim().slice(0, 40),
    pros: String(fd.get('pros') || '').trim().slice(0, 300),
    cons: String(fd.get('cons') || '').trim().slice(0, 300),
    comment: String(fd.get('comment') || '').trim().slice(0, 1000)
  };
  btn.disabled = true; btn.textContent = 'Надсилаємо…';
  try {
    await sendOrder(payload);
    try { localStorage.setItem('ms_rev_t', String(Date.now())); } catch (e2) {}
    revForm.reset(); revSetRating(0);
    msg.textContent = 'Дякуємо! Відгук зʼявиться на сайті після перевірки.'; msg.classList.add('ok');
    setTimeout(() => { if (revD.open) revD.close(); }, 2200);
  } catch (err) {
    msg.textContent = 'Не вдалося надіслати відгук. Спробуйте ще раз.'; msg.classList.add('err');
    revSyncBtn();
  }
  btn.textContent = 'Відправити';
});

function openInfo(id = 'delivery') {
  const d = $('#infoD');
  const tg = SHOP.telegram ? SHOP.telegram.replace(/^@/, '') : '';
  const vb = SHOP.viber ? SHOP.viber.replace(/[^\d+]/g, '') : '';

  let bodyHTML = '';

  if (id === 'contacts') {
    const contacts = contactItems();
    const quickChats = [
      tg && `<a class="chat-pill tg" href="https://t.me/${esc(tg)}" target="_blank" rel="noopener">Написати в Telegram</a>`,
      vb && `<a class="chat-pill vb" href="viber://chat?number=${encodeURIComponent(vb)}">Написати у Viber</a>`
    ].filter(Boolean).join('');

    bodyHTML = `
      <div class="info-head">
        <i>${infoIco('phone')}</i>
        <div>
          <h2>Контакти</h2>
          <p>Допоможемо підібрати аксесуар під вашу модель або підкажемо статус замовлення.</p>
        </div>
      </div>
      ${quickChats || SHOP.phone ? `<div class="info-actions">${quickChats}${SHOP.phone ? `<button type="button" class="copy-phone" data-copy="${esc(SHOP.phone)}">Скопіювати номер</button>` : ''}</div>` : ''}
      ${contacts.length
        ? `<ul class="contact-list big info-contacts">${contacts.map(contactLine).join('')}</ul>`
        : '<p class="muted">Після оформлення замовлення ми зателефонуємо вам для підтвердження.</p>'}`;
  } else {
    const b = INFO.find((x) => x.id === id) || INFO[0];
    if (!b) return;
    bodyHTML = `
      <div class="info-head">
        <i>${infoIco(b.icon)}</i>
        <div>
          <h2>${esc(b.title)}</h2>
          <p>${esc(b.summary)}</p>
        </div>
      </div>
      <div class="info-cards">
        ${b.body.map(([h, t]) => `<div class="info-item"><h3>${esc(h)}</h3><p>${esc(t)}</p></div>`).join('')}
      </div>`;
  }

  d.innerHTML = `
    <div class="info-modal">
      <form method="dialog"><button class="x" aria-label="Закрити">×</button></form>
      <div class="info-body">${bodyHTML}</div>
    </div>`;

  d.querySelector('[data-copy]')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    navigator.clipboard?.writeText(btn.dataset.copy).then(() => {
      btn.textContent = 'Номер скопійовано ✓';
      setTimeout(() => { btn.textContent = 'Скопіювати номер'; }, 1800);
    });
  });

  if (!d.open) d.showModal();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-info]');
  if (b) openInfo(b.dataset.info);
});
$('#infoD').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

/* ====================================================================
   Відстеження замовлення (за номером або телефоном)
   ==================================================================== */
const TRACK_STEPS = ['Нове', 'В обробці', 'Комплектується', 'Відправлено', 'Отримано'];
const trackD = $('#trackD'), trackOut = $('#trackOut');
const trackMsg = (t, err) => { trackOut.innerHTML = `<p class="track-msg${err ? ' err' : ''}">${esc(t)}</p>`; };

function trackCard(o) {
  const idx = TRACK_STEPS.findIndex((x) => x.toLowerCase() === String(o.status || '').trim().toLowerCase());
  const steps = idx < 0 ? '' : `<ol class="t-steps">${TRACK_STEPS.map((x, i) => `<li${i <= idx ? ' class="on"' : ''}>${esc(x)}</li>`).join('')}</ol>`;
  const items = (o.items || []).map((x) => `<li>${esc(x)}</li>`).join('');
  const ttn = String(o.ttn || '').replace(/[^\dA-Za-z]/g, '');
  const ttnUrl = /Нова/i.test(o.carrier || '') ? `https://novaposhta.ua/tracking/?cargo_number=${ttn}` : `https://ukrposhta.ua/ua/tracking?barcode=${ttn}`;
  const ttnHtml = ttn ? `<p class="t-ttn">ТТН: <b>${esc(ttn)}</b> <a href="${ttnUrl}" target="_blank" rel="noopener">Відстежити посилку →</a></p>` : '';
  return `<article class="t-order">
    <div class="t-head"><b>${esc(o.id)}</b><span>${esc(o.date || '')}</span></div>
    <span class="t-status${idx === TRACK_STEPS.length - 1 ? ' done' : ''}">${esc(o.status || 'Статус уточнюється')}</span>
    ${steps}
    ${ttnHtml}
    <ul class="t-items">${items}</ul>
    <div class="t-foot"><span>${esc([o.carrier, o.city].filter(Boolean).join(', '))}</span><span>Сума: <b>${esc(o.total)} грн</b></span></div>
  </article>`;
}

async function runTrack(q) {
  q = q.trim();
  const digits = q.replace(/\D/g, '');
  if (!/[a-zа-яіїєґ]/i.test(q) && digits.length < 9) return trackMsg('Введіть номер телефону повністю (9–12 цифр) або номер замовлення, що починається з MS-', true);
  if (!ORDER_ENDPOINT) return trackMsg('Відстеження тимчасово недоступне. Зателефонуйте нам — підкажемо статус.', true);
  const go = $('#trackGo');
  go.disabled = true; trackMsg('Шукаємо замовлення…');
  try {
    const r = await fetch(`${ORDER_ENDPOINT}?action=track&q=${encodeURIComponent(q)}`);
    const j = await r.json();
    if (!j || j.ok !== true || !Array.isArray(j.orders)) throw new Error('bad response');
    if (!j.orders.length) return trackMsg('Замовлення не знайдено. Перевірте номер замовлення або телефон — або зателефонуйте нам.', true);
    trackOut.innerHTML = j.orders.map(trackCard).join('');
  } catch (e) {
    trackMsg('Не вдалося отримати статус. Спробуйте ще раз трохи згодом.', true);
  } finally {
    go.disabled = false;
  }
}
$('#trackBtn').addEventListener('click', () => { trackD.showModal(); $('#trackQ').focus(); });
$('#trackForm').addEventListener('submit', (e) => { e.preventDefault(); runTrack($('#trackQ').value); });
trackD.addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
renderInfoBlocks();

/* ====================================================================
   Підбір за моделлю телефону на головній (бренд → серія → модель)
   ==================================================================== */
const MY_KEY = 'myPhone';
// Compare each alias separately so unrelated aliases cannot satisfy one query.
const compactModel = (value) => String(value).normalize('NFKC').toLowerCase()
  .replace(/\+/g, 'plus').replace(/[^\p{L}\p{N}]/gu, '');
const FINDER_MODELS = [];
Object.entries(MENU).forEach(([brand, groups]) => groups.forEach((gr) => gr.models.forEach((name) => {
  const label = new RegExp(`^${brand.split(' ')[0]}\\b`, 'i').test(name) ? name : `${brand} ${name}`;
  const names = new Set([name, label, ...(itsellModels.get(name)?.names || [])]);
  const aliases = new Set();
  for (const alias of names) {
    const key = compactModel(alias);
    const brandKey = compactModel(brand);
    aliases.add(key);
    if (key.startsWith(brandKey)) aliases.add(key.slice(brandKey.length));
    else aliases.add(brandKey + key);
    const galaxy = key.replace(/^(?:samsung)?galaxy/, '');
    if (galaxy !== key) { aliases.add(galaxy); aliases.add('samsung' + galaxy); }
  }
  FINDER_MODELS.push({ brand, name, label, aliases: [...aliases].filter(Boolean) });
})));

function finderSearch(q) {
  const query = compactModel(q);
  if (!query) return [];
  const matches = new Map();
  for (const model of FINDER_MODELS) {
    let rank = Infinity;
    for (const alias of model.aliases) {
      if (alias === query) { rank = 0; break; }
      if (alias.startsWith(query)) rank = Math.min(rank, 1);
      else if (alias.includes(query)) rank = Math.min(rank, 2);
    }
    if (rank < (matches.get(model.label)?.rank ?? Infinity)) matches.set(model.label, { model, rank });
  }
  return [...matches.values()].sort((a, b) => a.rank - b.rank || a.model.name.length - b.model.name.length)
    .slice(0, 8).map(({ model }) => model);
}

function finderPick(m) {
  try { localStorage.setItem(MY_KEY, JSON.stringify({ name: m.name, label: m.label })); } catch { /* приватний режим */ }
  finderMy();
  openCatalog({ exactModel: m.name });
}

function finderMy() {
  const box = $('#finderMy');
  let my = null;
  try { my = JSON.parse(localStorage.getItem(MY_KEY) || 'null'); } catch { /* ignore */ }
  if (!my || !my.name) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = `<span class="fm-t">Ваш телефон: <b>${esc(my.label || my.name)}</b></span>
    ${[['cases', 'Чохли'], ['glass', 'Скло'], ['film', 'Плівки'], ['cables', 'Зарядки та кабелі']].map(([k, l]) => `<button type="button" class="chip" data-t="${k}">${l}</button>`).join('')}
    <button type="button" class="link-btn" data-t="clear">Змінити</button>`;
}
$('#finderMy').addEventListener('click', (e) => {
  const b = e.target.closest('[data-t]');
  if (!b) return;
  if (b.dataset.t === 'clear') {
    try { localStorage.removeItem(MY_KEY); } catch { /* ignore */ }
    finderMy();
    const fqEl = $('#fq');
    if (fqEl) fqEl.focus();
    return;
  }
  let my = null;
  try { my = JSON.parse(localStorage.getItem(MY_KEY) || 'null'); } catch { /* ignore */ }
  if (my) openCatalog({ exactModel: my.name, type: b.dataset.t });
});

/* Текстовий пошук моделі */
const fList = $('#fList'), fq = $('#fq'), fStatus = $('#finderStatus');
let fHits = [], fSel = -1;
function finderDraw() {
  if (!fList || !fq) return;
  const hasQuery = Boolean(fq.value.trim());
  fList.hidden = !fHits.length && (!hasQuery || Boolean(fStatus));
  fq.setAttribute('aria-expanded', String(!fList.hidden));
  if (fStatus) {
    const noMatches = hasQuery && !fHits.length;
    fStatus.hidden = !noMatches;
    fStatus.textContent = noMatches ? 'Модель не знайдено. Перевірте назву або оберіть модель зі списку.' : '';
  }
  fList.innerHTML = fHits.length
    ? fHits.map((m, i) => `<li role="option" data-i="${i}" id="fo${i}"${i === fSel ? ' aria-selected="true" class="on"' : ''}>${esc(m.label)}</li>`).join('')
    : (hasQuery && !fStatus ? '<li class="none">Такої моделі не знайдено — спробуйте інакше або скористайтесь пошуком вгорі</li>' : '');
  if (fSel >= 0) fq.setAttribute('aria-activedescendant', 'fo' + fSel); else fq.removeAttribute('aria-activedescendant');
}
if (fq && fList) {
  fq.addEventListener('input', () => { fHits = finderSearch(fq.value); fSel = -1; finderDraw(); });
  fq.addEventListener('focus', () => { if (fq.value.trim()) { fHits = finderSearch(fq.value); finderDraw(); } });
  fq.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!fHits.length) return;
      e.preventDefault();
      fSel = (fSel + (e.key === 'ArrowDown' ? 1 : -1) + fHits.length) % fHits.length;
      finderDraw();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const m = fHits[fSel >= 0 ? fSel : 0];
      if (m) { fq.value = ''; fHits = []; fSel = -1; finderDraw(); finderPick(m); }
    } else if (e.key === 'Escape') { fHits = []; fq.value = ''; finderDraw(); }
  });
  fList.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[data-i]');
    if (!li) return;
    e.preventDefault();
    const m = fHits[+li.dataset.i];
    fq.value = ''; fHits = []; fSel = -1; finderDraw();
    if (m) finderPick(m);
  });
  fq.addEventListener('blur', () => { fList.hidden = true; fq.setAttribute('aria-expanded', 'false'); });
}

/* Фільтр каталогу: бренд телефону → модель + пошук моделі */
(function initPhoneFilter() {
  const sb = $('#pBrand'), sm = $('#pModel'), inp = $('#pFind'), list = $('#pFindList');
  if (!sb || !sm || !inp || !list) return;
  sb.addEventListener('change', (e) => { st.pBrand = e.target.value; st.pModel = ''; refresh(); });
  sm.addEventListener('change', (e) => { st.pModel = e.target.value; refresh(); });
  let hits = [], sel = -1;
  const draw = () => {
    list.hidden = !hits.length && !inp.value.trim();
    inp.setAttribute('aria-expanded', String(!list.hidden));
    list.innerHTML = hits.length
      ? hits.map((m, i) => `<li role="option" data-i="${i}"${i === sel ? ' class="on" aria-selected="true"' : ''}>${esc(m.label)}</li>`).join('')
      : (inp.value.trim() ? '<li class="none">Такої моделі не знайдено</li>' : '');
  };
  const pick = (m) => {
    if (!m) return;
    st.pBrand = m.brand; st.pModel = m.name;
    inp.value = ''; hits = []; sel = -1; draw();
    refresh();
  };
  inp.addEventListener('input', () => { hits = finderSearch(inp.value); sel = -1; draw(); });
  inp.addEventListener('focus', () => { if (inp.value.trim()) { hits = finderSearch(inp.value); draw(); } });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!hits.length) return;
      e.preventDefault();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      draw();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(hits[sel >= 0 ? sel : 0]);
    } else if (e.key === 'Escape') { hits = []; inp.value = ''; draw(); }
  });
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[data-i]');
    if (!li) return;
    e.preventDefault();
    pick(hits[+li.dataset.i]);
  });
  inp.addEventListener('blur', () => { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); });
})();

/* Каскадні селекти: бренд → серія → модель */
(function initDeviceFinder() {
  const selBrand = $('#fsBrand');
  const selSeries = $('#fsSeries');
  const selModel = $('#fsModel');
  const wrapSeries = $('#fsSeriesWrap');
  const wrapModel = $('#fsModelWrap');
  const btnGo = $('#fsGo');
  if (!selBrand || !selSeries || !selModel || !btnGo) return;

  const brands = Object.keys(MENU).filter((b) => (MENU[b] || []).some((g) => (g.models || []).length));
  brands.sort((a, b) => a.localeCompare(b, 'uk'));
  selBrand.innerHTML = '<option value="">Оберіть бренд</option>' +
    brands.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join('');

  function setStep(el, wrap, enabled) {
    el.disabled = !enabled;
    wrap.classList.toggle('is-disabled', !enabled);
    wrap.classList.toggle('is-active', enabled);
  }

  function resetSeries() {
    selSeries.innerHTML = '<option value="">Оберіть серію</option>';
    setStep(selSeries, wrapSeries, false);
  }
  function resetModel() {
    selModel.innerHTML = '<option value="">Оберіть модель</option>';
    setStep(selModel, wrapModel, false);
    btnGo.disabled = true;
  }

  selBrand.addEventListener('change', () => {
    const brand = selBrand.value;
    resetSeries();
    resetModel();
    if (!brand) return;
    const groups = MENU[brand] || [];
    selSeries.innerHTML = '<option value="">Оберіть серію</option>' +
      groups.map((g, i) => `<option value="${i}">${esc(g.title || ('Серія ' + (i + 1)))}</option>`).join('');
    setStep(selSeries, wrapSeries, true);
  });

  selSeries.addEventListener('change', () => {
    const brand = selBrand.value;
    const idx = selSeries.value;
    resetModel();
    if (!brand || idx === '') return;
    const group = (MENU[brand] || [])[+idx];
    if (!group) return;
    const models = group.models || [];
    selModel.innerHTML = '<option value="">Оберіть модель</option>' +
      models.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    setStep(selModel, wrapModel, true);
  });

  selModel.addEventListener('change', () => {
    btnGo.disabled = !selModel.value;
  });

  btnGo.addEventListener('click', () => {
    const brand = selBrand.value;
    const name = selModel.value;
    if (!brand || !name) return;
    const label = new RegExp(`^${brand.split(' ')[0]}\\b`, 'i').test(name) ? name : `${brand} ${name}`;
    finderPick({ brand, name, label });
  });
})();

if (fStatus && fq) {
  fq.disabled = false;
  const browse = $('#finderBrowse');
  if (browse) browse.disabled = false;
  finderDraw();
}

finderMy();

// Конструктор «Свій дизайн чохлів»: збережені макети повертаємо в кошик до першого route()
registerSaved(byId, cart);
// Якщо сторінку відкрито одразу на каталозі / оформленні / товарі або в кошику є чохли itsPrint — чекаємо повний каталог
if (!printDone && ((prettyCatalogPath() && !(lite && prettyCatalogPath().model)) || /^\/(checkout|p\/)/.test(here()) || cart.some((i) => !byId.has(i.id)))) await ensurePrint();
const customCase = initCustomCase({
  $, $$, esc, money, byId, finderSearch,
  goToEditor: () => {
    $('#cartD').close();
    navigate('custom');
  },
  replaceDesign: (oldId, id) => {
    const previous = cart;
    if (!cart.some((item) => item.id === oldId)) throw new Error('Design removed from cart');
    cart = cart.map((item) => item.id === oldId ? { ...item, id } : item);
    try { save(); } catch (e) { cart = previous; throw e; }
    byId.delete(oldId);
  },
  finishEdit: (source) => {
    if (source === 'checkout') navigate('checkout');
    else {
      drawCart();
      $('#cartD').showModal();
    }
  },
  addToCart: (id) => {
    cart.push({ id, qty: 1 });
    try { save(); } catch (e) { cart.pop(); throw e; }
    hit('cart', byId.get(id)?.u);
    drawCart();
    $('#cartD').showModal();
  }
});

prepareMenu();
ready = true;
buildBrandStrip();
renderNewShelf();
fillPosterImages();
mounts.forEach((m) => { if (m.cur >= 0) m.show(m.cur); });
save();
route();
function onPrintReady(late) {
  renderRecent();
  if (late) { fillPosterImages(); if (edits.home?.ids?.length) renderNewShelf(); }
  runFacetPass();
}
if (printDone) onPrintReady(false);
else if (!lite) ensurePrint().then(() => onPrintReady(true));
else renderRecent();

// Повернення до заголовка та фільтрів довгого каталогу.
{
  const catalog = $('#catalogView');
  const heading = $('#viewTitle');
  const button = document.createElement('button');
  button.id = 'catalogTop';
  button.type = 'button';
  button.hidden = true;
  button.title = 'На початок каталогу';
  button.setAttribute('aria-label', button.title);
  button.innerHTML = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>';
  catalog.append(button);

  const syncTopButton = () => {
    const hide = catalog.hidden || window.scrollY < Math.max(480, window.innerHeight);
    if (button.hidden !== hide) button.hidden = hide;
  };
  button.addEventListener('click', (event) => {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    const instant = event.detail === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: instant ? 'instant' : 'smooth' });
  });
  window.addEventListener('scroll', syncTopButton, { passive: true });
  window.addEventListener('resize', syncTopButton);
  new MutationObserver(syncTopButton).observe(catalog, { attributeFilter: ['hidden'] });
  syncTopButton();
}
