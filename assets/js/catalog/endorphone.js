const MATERIALS = {
  u: { label: 'Силікон', price: 229, oldPrice: 299 },
  t: { label: '2D пластик', price: 269, oldPrice: 349 },
  sp: { label: 'Захисний силікон', price: 349, oldPrice: 449 },
};

const DESIGN_TITLES = new Map(Object.entries({
  'Coquette Ribbons Dark Coquette': 'Рожеві банти на чорному тлі',
  'Dark Coquette': 'Темна кокетка',
  'Ukraine v2': 'Україна 2',
  'Celestial Harmony: Sun & Moon Gold Mystic Pattern': 'Небесна гармонія. Золоті сонце й місяць',
  'Mini-maltipoo': 'Міні мальтіпу',
  'Love You': 'Кохаю тебе',
  'Black Bitcoin': 'Чорний біткойн',
  'Mystic White Cat Gothic Dark Purple Gold': 'Містичний білий кіт на фіолетово-золотому тлі',
  'Y2K Jelly Dream': 'Желейна мрія в стилі 2000-х',
  'Golden snake': 'Золота змія',
  'Avocat': 'Авокадо',
  'Many different logos': 'Різні логотипи',
  'Wednesday v2': 'Венздей 2',
  'Herb': 'Герб',
  'Stand With Ukraine': 'Підтримай Україну',
  'Autonomous Zone': 'Автономна зона',
  'Cute Cat Celestial/Witchy': 'Кіт із зірками й місяцем',
  'joker hahaha': 'Джокер. Ха-ха-ха',
  'Funny Capybara CEO Working': 'Капібара-директор за роботою',
  'The Overthinker': 'Коли забагато думок',
  'Vintage Sardine Tin Phone': 'Вінтажна бляшанка сардин',
  'biohazard 28': 'Біологічна небезпека 28',
  'Shogun': 'Сьоґун',
  'Сіль UA': 'Сіль Україна',
  'Сода UA': 'Сода Україна',
}));

export function endorphoneVariant(id, brand) {
  if (String(brand).toLowerCase() !== 'endorphone') return null;
  const match = /^(\d+)(u|t|sp)-(\d+)$/.exec(id);
  if (!match) return null;
  const [, design, material, model] = match;
  return { ...MATERIALS[material], group: `endorphone:${design}:${model}` };
}

export function endorphoneName(rawName, model, phoneBrand) {
  const name = rawName.replace(/\s+(?:&(?:amp;)*(?:quot|#0*34|#x0*22);|")?\d+(?:u|t|sp)-\d+(?:-\d+)?(?:&(?:amp;)*(?:quot|#0*34|#x0*22);|")?\s*$/i, '').replace(/\s+/g, ' ').trim();
  const body = name.replace(/^Чохол на\s+/i, '');
  const fullModel = [phoneBrand, model].filter(Boolean).join(' ').replace(/\s+/g, ' ');
  const prefix = [fullModel, model].find(value => value && body.toLowerCase().startsWith(value.toLowerCase() + ' '));
  if (!prefix) return name;
  const design = body.slice(prefix.length).trim();
  const phone = /^Honor /i.test(model) ? model : fullModel;
  const title = DESIGN_TITLES.get(design) || design.replace(/\s+v(\d+)$/i, ' $1');
  return `Чохол з принтом «${title}» для ${phone}`;
}

export function endorphoneSupplementRows(snapshot) {
  return snapshot.offers.map(([id, image, available, sku], order) => {
    const [, design, model] = /^(\d+)u-(\d+)$/.exec(id);
    const category = snapshot.categories[model];
    const name = `Чохол на Huawei ${category} ${snapshot.designs[design]}`;
    return [id, name, 'EndorPhone', sku, '99999' + model, MATERIALS.u.price, MATERIALS.u.oldPrice, image,
      available, snapshot.day, 0, 0, snapshot.order + order];
  });
}
