import {readFileSync as read} from 'node:fs';
import assert from 'node:assert/strict';
const json=f=>JSON.parse(read(f,'utf8'));
const file=json('data/endor-index.json'), byGroup=new Map(), ids=new Set();
const expected={u:['Силікон',229,299],t:['2D пластик',269,349],sp:['Захисний силікон',349,449]};
let total=0, prevOrder=0;
for(const part of file.parts) for(const row of json('data/'+part)){
 const [g,m]=row[0].split('_');
 assert(!ids.has(row[0])); ids.add(row[0]);
 assert.match(row[0],/^endor-\d+-\d+_(u|t|sp)$/);
 assert.deepEqual([row[13][0],row[5],row[6]],expected[m]);
 assert.match(row[7],/^https:\/\/static-photo-products\.endorphone\.com\.ua\//);
 assert.match(row[1],/^Чохол з принтом «/);
 assert(row[12]>prevOrder); prevOrder=row[12];
 const list=byGroup.get(g)||[]; list.push(row);byGroup.set(g,list);
 total++;
}
assert.equal(file.total,total);
for(const group of byGroup.values()){
 assert(group.length<=3);
 assert.equal(new Set(group.map(r=>r[13][1])).size,1);
 assert.equal(new Set(group.map(r=>r[1])).size,1);
}
const sample=[...byGroup.values()].find(rows=>rows.length===3);
assert(sample);
const app=read('assets/js/app.js','utf8');
const priceFile=process.env.TEST_PRICES_FILE || 'assets/js/catalog/store-prices.js';
const prices=await import('data:text/javascript;base64,'+Buffer.from(read(priceFile)).toString('base64'));
const ctor=app.slice(app.indexOf('class Product {'),app.indexOf('async function loadDB()'));
const names=app.slice(app.indexOf('function ensureNames(g)'),app.indexOf('const gPrice'));
const factory=new Function('defaultPrice',`const productEdits={},edits={},cleanBrand=(brand)=>brand,toUk=x=>x; ${ctor}\n${names}\n return { Product, ensureNames };`);
const {Product,ensureNames}=factory(prices.defaultPrice);
const products=sample.map(r=>new Product(r,''));
assert.equal(new Set(products.map(p=>p.k)).size,1);
assert.deepEqual(products.map(p=>[p.material,p.price,p.oldPrice]),[expected.u,expected.t,expected.sp]);
const card={v:products}; ensureNames(card);
assert.equal(card.nm,sample[0][1]);assert.deepEqual(card.lb,['Силікон','2D пластик','Захисний силікон']);
const three=[...byGroup.values()].filter(r=>r.length===3).length;
console.log(JSON.stringify({variants:total,cards:byGroup.size,threeMaterials:three,newModels:Object.values(file.models).flat().length,sample:products.map(p=>[p.phoneModel,p.material,p.price,p.oldPrice,p.sku])},null,2));
