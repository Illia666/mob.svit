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
function casePromo(name) {
  const series = String(name || '').normalize('NFKC').toLowerCase().trim()
    .replace(/\s+/g, ' ').split(/ (?:для|for) /)[0]
    .replace(/^шкіряний чохол-книжка /, 'кожаный чехол-книжка ')
    .replace(/^чохол /, 'чехол ');
  return CASE_PROMOS.get(series);
}
export function defaultPrice(row) {
  const [ , name, brand ] = row;
  const print = /itsprint/i.test(name || '') || /^itsprint$/i.test(brand || '');
  const promo = !print && casePromo(name);
  return {price: Number(promo ? promo[1] : print ? 249 : row[5]), oldPrice: Number(promo ? promo[0] : print ? 399 : row[6]) || 0};
}
