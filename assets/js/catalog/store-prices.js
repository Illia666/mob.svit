import { endorphoneVariant } from './endorphone.js';

const CASE_PROMOS = new Map([
  ['чехол silk full protective (aa) no logo', [399, 199]],
  ['чехол silk full camera protective (aa) no logo', [399, 199]],
  ['чехол ummi camshield serge ring', [499, 299]],
  ['кожаный чехол-книжка getman gallant (pu)', [499, 309]],
  ['чехол tpu getman liquid silk full camera', [339, 169]],
  ['чехол silicone cover ummi lakshmi full camera (aa)', [379, 229]],
  ['кожаный чехол-книжка classy', [399, 159]],
  ['tpu чехол epic transparent 1,5mm full camera', [229, 149]],
  ['tpu чехол getman ease logo усиленные углы full camera', [249, 179]],
  ['tpu чехол epic transparent 1,5mm', [229, 149]],
]);
const GLASS_PROMOS = new Map([
  ['защитное стекло sklo 5d', [279, 139]],
  ['защитное стекло 5d anti-static pro', [319, 199]],
  ['защитное стекло privacy 5d anti-static', [319, 199]],
  ['защитное стекло 5d anti-static purple', [299, 139]],
  ['защитное стекло privacy 5d', [299, 199]],
  ['защитное 2.5d стекло blueo full cover hd clear', [399, 289]],
  ['защитное 2.5d стекло blueo full cover hd', [579, 349]],
  ['защитное 2.5d стекло blueo full cover anti-peep', [679, 499]],
  ['защитное 3d стекло blueo invisible airbag', [799, 549]],
  ['защитное стекло remax 3d (gl-27)', [399, 269]],
  ['защитное стекло remax 3d privacy (gl-27)', [399, 269]],
]);

function productPromo(name) {
  const series = String(name || '').normalize('NFKC').toLowerCase().trim()
    .replace(/\s+/g, ' ').split(/ (?:для|for) /)[0]
    .replace(/^шкіряний чохол-книжка /, 'кожаный чехол-книжка ')
    .replace(/^чохол /, 'чехол ');
  const glassSeries = series.replace(/^захисне /, 'защитное ')
    .replace(/ скло /, ' стекло ')
    .replace(/ \(тех\.пак\)$/, '');
  return CASE_PROMOS.get(series) || GLASS_PROMOS.get(glassSeries);
}
export function defaultPrice(row) {
  const [id, name, brand] = row;
  const variant = endorphoneVariant(id, brand);
  if (variant) return {price: variant.price, oldPrice: variant.oldPrice};
  const print = /itsprint/i.test(name || '') || /^itsprint$/i.test(brand || '');
  const promo = !print && productPromo(name);
  return {price: Number(promo ? promo[1] : print ? 249 : row[5]), oldPrice: Number(promo ? promo[0] : print ? 399 : row[6]) || 0};
}
