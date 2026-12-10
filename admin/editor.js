import { readBanners } from '../assets/js/catalog/banner-list.js';
import { POSTERS, SHOP, INFO } from '../assets/js/config.js';
const $ = id => document.getElementById(id);
const main = document.querySelector('main');
const api = 'https://api.github.com/repos/Illia666/mob.svit';
const endpoint = api + '/contents/store-editor.json';
let token, state, sha;
const headers = () => ({Authorization:'Bearer '+token, 'Content-Type':'application/json'});
const itemId = () => {
  const value = $('item').value.trim();
  return value.match(/\/p\/([^/?#]+)/)?.[1] || (/^[\w.-]+$/.test(value) ? value : '');
};
function loadPrice(){
  const row = state.prices[itemId()];
  $('price').value = row?.price ?? '';
  $('old').value = row?.oldPrice || '';
}
function reloadBanners(index = 0){
  const banners = readBanners(POSTERS,state);
  $('slide').replaceChildren(...banners.map((b,i)=>new Option(b.title,i)),new Option('＋ Новий банер','new'));
  $('slide').value = banners[index] ? String(index) : 'new';
  loadBanner();
}
function loadBanner(){
  const banner = readBanners(POSTERS,state)[$('slide').value] || {};
  $('heading').value = banner.title || '';
  $('copy').value = banner.text || '';
  $('pic').value = banner.image || '';
  $('bannerLink').value = banner.href || '';
  $('bannerButton').value = banner.cta || 'Переглянути каталог';
  $('bannerButton').disabled = !!banner.links?.length && !banner.href;
  updatePosterPreview();
  $('deleteBanner').disabled = $('slide').value === 'new';
}
$('slide').onchange = loadBanner;
$('newBanner').onclick = ()=>{ $('slide').value='new'; loadBanner(); $('heading').focus(); };
$('item').oninput = loadPrice;
function action(id,event,work){
  $(id).addEventListener(event,async e=>{
    e.preventDefault();
    document.body.inert = true;
    try { await work(); }
    catch(error){ $('status').textContent = error.message; }
    finally { document.body.inert = false; }
  });
}
action('login','submit',async()=>{
  main.hidden = true;
  token = $('token').value.trim();
  const access = await fetch(api,{headers:headers()});
  if(!access.ok || !(await access.json()).permissions?.push) throw Error('Перевір доступ до репозиторію.');
  const response = await fetch(endpoint+'?ref=main',{headers:headers(),cache:'no-store'});
  if(!response.ok) throw Error('Не вдалося відкрити налаштування.');
  const file = await response.json();
  state = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content), c=>c.charCodeAt(0))));
  sha = file.sha;
  await initSettings();
  loadPrice(); reloadBanners();
  $('token').value = '';
  main.hidden = false;
  $('status').textContent = 'Завантажую товари…';
  await refreshList();
  $('status').textContent = 'Редактор відкрито.';
});
async function publish(change){
  const next = structuredClone(state);
  change(next);
  const bytes = new TextEncoder().encode(JSON.stringify(next,null,2));
  const content = btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
  const response = await fetch(endpoint,{method:'PUT',headers:headers(),body:JSON.stringify({branch:'main',sha,message:'Оновлено вітрину Mobil Svit',content})});
  if(!response.ok) throw Error('Запис не підтверджено. Перевір право на запис і відкрий редактор повторно.');
  sha = (await response.json()).content.sha;
  state = next;
  renderPage();
  $('status').textContent = 'Збережено. Зміни з’являться після публікації GitHub Pages.';
}
action('prices','submit',async()=>{
  const id = itemId(), price = $('price').valueAsNumber, oldPrice = $('old').valueAsNumber || 0;
  if(!id || (oldPrice && oldPrice<=price)) throw Error('Перевір ID і ціни. Стара ціна має бути вищою.');
  await publish(next=>{next.prices[id]={price,oldPrice};});
});
action('reset','click',async()=>{
  const id = itemId();
  if(!Object.hasOwn(state.prices,id)) throw Error('Для цього товару немає ручної ціни.');
  await publish(next=>{delete next.prices[id];});
  loadPrice();
});
action('banners','submit',async()=>{
  const list = readBanners(POSTERS,state);
  const i = $('slide').value === 'new' ? list.length : Number($('slide').value);
  const href = $('bannerLink').value.trim();
  const banner = {...(list[i] || {theme:'plum', filter:{}, images:{}}),title:$('heading').value.trim(),text:$('copy').value.trim(),image:$('pic').value.trim(),cta:$('bannerButton').value.trim(),href};
  if(!banner.title) throw Error('Введи заголовок банера.');
  if(href && !/^https:\/\//i.test(href)) throw Error('Встав HTTPS-посилання.');
  list[i] = banner;
  await publish(next=>{next.bannerList=list;});
  reloadBanners(i);
});
action('deleteBanner','click',async()=>{
  const list = readBanners(POSTERS,state);
  const i = Number($('slide').value);
  if(!list[i] || !confirm('Видалити банер «'+list[i].title+'»?')) return;
  list.splice(i,1);
  await publish(next=>{next.bannerList=list;});
  reloadBanners(Math.max(0,Math.min(i,list.length-1)));
});

let index, catalog;
let selected = null;
function field(container, id, label, multiline=false){
  const wrapper = document.createElement('label');
  wrapper.textContent = label;
  const input = document.createElement(multiline?'textarea':'input');
  input.id = id;
  wrapper.append(input);
  container.append(wrapper);
  return input;
}
const contactNames = {phone:'Телефон',email:'Електронна пошта',address:'Адреса',hours:'Години роботи',telegram:'Telegram (нік)',instagram:'Instagram (нік)',viber:'Viber (номер)'};
async function json(url){
  const response = await fetch(url);
  if(!response.ok) throw Error('Не вдалося завантажити каталог. Спробуй ще раз.');
  return response.json();
}
async function initSettings(){
  index = await json('../data/index.json');
  $('importDate').textContent = 'Оновлення відкритого каталогу · '+formatDate(index.updated);
  $('category').replaceChildren(...index.categories.map(c=>new Option(c.name,c.id)));
  $('contacts').replaceChildren();
  for(const [key,title] of Object.entries(contactNames)){
    field($('contacts'),'contact-'+key,title).value = state.shop?.[key] ?? SHOP[key] ?? '';
  }
  $('terms').replaceChildren();
  const block = state.info?.delivery || INFO.find(b=>b.id==='delivery');
  field($('terms'),'deliverySummary','Доставка й оплата — коротко',true).value = block.summary;
  for(const [i,[title,value]] of block.body.entries()){
    field($('terms'),'delivery-'+i,title,true).value = value;
  }
  $('homeTitle').value = state.home?.title ?? 'Новинки';
  $('homeText').value = state.home?.text || '';
  $('featured').value = (state.home?.ids || []).join('\n');
  $('goods').hidden = true;
}
async function getRows(){
  if(!catalog){
    const parts = [...index.parts,...(index.printParts || [])];
    const rows = [];
    for(let i=0;i<parts.length;i+=6){
      const chunks = await Promise.all(parts.slice(i,i+6).map(f=>json('../data/'+f)));
      for(const chunk of chunks) for(const row of chunk) rows.push(row);
    }
    catalog = rows;
  }
  return [...Object.values(state.custom || {}), ...catalog];
}
import { defaultPrice } from '../assets/js/catalog/store-prices.js';
function editProduct(row){
  selected = row;
  const id = row?.[0], detail = state.products?.[id] || {};
  const prices = state.prices[id];
  $('pname').value = detail.name || row?.[1] || '';
  $('category').disabled = !!row;
  if(row) $('category').value = row[4];
  $('photo').value = detail.image || (row?.[7] ? new URL(row[7],index.imgBase || location.origin).href : '');
  $('description').value = detail.description || '';
  const base = row ? defaultPrice(row) : {};
  $('pprice').value = prices?.price ?? base.price ?? '';
  $('pold').value = prices?.oldPrice || (prices ? '' : base.oldPrice || '');
  $('stock').value = detail.available == null ? '' : detail.available ? 'yes':'no';
  $('hiddenProduct').checked = !!detail.hidden;
  $('saveGoods').textContent = row ? 'Зберегти товар' : 'Додати товар';
}
const pageSize = 50;
let matches = [], page = 0;
function openEditor(row){
  editProduct(row);
  $('goodsHeading').textContent = row ? 'Редагувати товар' : 'Новий товар';
  $('goods').hidden = false;
  $('pname').focus();
}
const drafts = new Map();
function updateSave(){
  $('commitRows').disabled = !drafts.size;
  $('commitRows').textContent = drafts.size ? 'Зберегти зміни ('+drafts.size+')' : 'Зберегти зміни в таблиці';
}
action('commitRows','click',async()=>{
  const rows = new Map((await getRows()).filter(row=>drafts.has(String(row[0]))).map(row=>[String(row[0]),row]));
  await publish(next=>{
    for(const [id,change] of drafts){
      if('price' in change || 'oldPrice' in change){
        const base = next.prices[id] || defaultPrice(rows.get(id));
        const price = Number(change.price ?? base.price), oldPrice = Number(change.oldPrice ?? base.oldPrice ?? 0);
        if(!Number.isFinite(price) || price<=0 || !Number.isFinite(oldPrice) || oldPrice<0 || (oldPrice && oldPrice<=price)) throw Error('Перевір ціни товару '+id);
        next.prices[id]={price,oldPrice};
      }
      if('visible' in change || 'available' in change){
        next.products ??= {};
        const detail = next.products[id] ??= {};
        if('visible' in change) detail.hidden=!change.visible;
        if('available' in change) detail.available=change.available;
      }
    }
  });
  drafts.clear();updateSave();renderPage();
  if(selected) editProduct(selected);
});
function renderPage(){
  const start = page * pageSize;
  const rows = matches.slice(start,start + pageSize);
  const categories = new Map(index.categories.map(c => [String(c.id),c.name]));
  const lines = rows.map(row => {
    const id = String(row[0]), detail = state.products?.[id] || {};
    const prices = state.prices[id] || defaultPrice(row);
    const tr = document.createElement('tr');
    const source = detail.image || row[7];
    const choice = document.createElement('input');
    choice.type = 'checkbox';
    choice.checked = bulkRows.has(id);
    choice.setAttribute('aria-label','Вибрати '+(detail.name || row[1]));
    choice.onchange = () => {
      if(choice.checked) bulkRows.set(id,row); else bulkRows.delete(id);
      syncSelection();
    };
    tr.insertCell().append(choice);
    const photo = tr.insertCell();
    if(source){
      const img = document.createElement('img');
      img.alt = ''; img.loading = 'lazy';
      try { img.src = new URL(source,index.imgBase || location.origin).href; photo.append(img); } catch {}
    }
    const name = document.createElement('button');
    name.type = 'button'; name.textContent = detail.name || row[1];
    name.onclick = ()=>openEditor(row);
    tr.insertCell().append(name);
    for(const value of [row[3] || id,categories.get(String(row[4])) || '—',row[2] || '—']) tr.insertCell().textContent = value;
    const values = {price:String(prices.price),oldPrice:String(prices.oldPrice || ''),visible:!detail.hidden,available:detail.available ?? (row[8]===1)};
    for(const [key,label] of Object.entries({price:'Ціна',oldPrice:'Стара ціна',visible:'На сайті',available:'У наявності'})){
      const input = document.createElement('input');
      const flag = typeof values[key] === 'boolean';
      input.type = flag ? 'checkbox' : 'number';
      input.setAttribute('aria-label',label+' · '+id);
      const value = drafts.get(id)?.[key] ?? values[key];
      if(flag) input.checked = value;
      else {input.step='0.01';input.min=key==='price'?'0.01':'0';input.value=value;}
      input.oninput = ()=>{
        const change = drafts.get(id) || {};
        const current = flag ? input.checked : input.value;
        if(current===values[key]) delete change[key]; else change[key]=current;
        if(Object.keys(change).length) drafts.set(id,change); else drafts.delete(id);
        updateSave();
      };
      tr.insertCell().append(input);
    }
    return tr;
  });
  $('productList').replaceChildren(...lines);
  syncSelection();
  $('found').textContent = rows.length ? (start+1)+'–'+(start+rows.length)+' із '+matches.length : 'Товарів не знайдено.';
  $('previous').disabled = page === 0;
  $('next').disabled = start + rows.length >= matches.length;
}
const ukrainian = new Intl.Collator('uk',{numeric:true,sensitivity:'base'});
const chosenSections = new Set();
let categoryNames = new Map();
function listSections(){
  const term = $('sectionQuery').value.trim().toLocaleLowerCase('uk');
  const options = [...categoryNames].sort((a,b)=>ukrainian.compare(a[1],b[1]));
  const labels = [];
  for(const [id,name] of options){
    if(!name.toLocaleLowerCase('uk').includes(term)) continue;
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = chosenSections.has(id);
    checkbox.onchange = ()=>{
      if(checkbox.checked) chosenSections.add(id); else chosenSections.delete(id);
      applySections();
    };
    label.append(checkbox,' '+name);
    labels.push(label);
  }
  $('sectionChoices').replaceChildren(...labels);
  if(!labels.length) $('sectionChoices').textContent='Розділів не знайдено.';
  $('allSections').checked = !chosenSections.size;
}
async function applySections(){
  page = 0;
  $('allSections').checked = !chosenSections.size;
  $('sectionButton').textContent = 'Розділ'+(chosenSections.size?' ('+chosenSections.size+')':'')+' ▾';
  const order = Number($('sectionOrder').value);
  $('sectionHead').setAttribute('aria-sort',order>0?'ascending':order<0?'descending':'none');
  await refreshList();
}
$('sectionMenu').addEventListener('toggle',e=>{
  if(e.newState!=='open') return;
  listSections();
  const rect=$('sectionButton').getBoundingClientRect(), menu=$('sectionMenu');
  menu.style.left=Math.max(0, Math.min(rect.left,innerWidth-menu.offsetWidth))+'px';
  menu.style.top=Math.max(0, Math.min(rect.bottom,innerHeight-menu.offsetHeight))+'px';
  $('sectionQuery').focus();
});
$('sectionQuery').oninput=listSections;
$('allSections').onchange=()=>{chosenSections.clear();listSections();applySections();};
$('sectionOrder').onchange=applySections;
function filterAndSortSections(rows, names, selectedIds, direction){
  const filtered = selectedIds.size ? rows.filter(row=>selectedIds.has(String(row[4]))) : rows;
  if(!direction) return filtered;
  return [...filtered].sort((a,b)=>direction*ukrainian.compare(names.get(String(a[4])) || '—',names.get(String(b[4])) || '—'));
}
async function refreshList(){
  const term = $('query').value.trim().toLowerCase();
  const q = term.match(/\/p\/([^/?#]+)/)?.[1] || term;
  const rows = await getRows();
  matches = q ? rows.filter(r=>[r[0],state.products?.[r[0]]?.name,r[1],r[3]].some(v=>String(v??'').toLowerCase().includes(q))) : rows;
  categoryNames = new Map(index.categories.map(c=>[String(c.id),String(c.name)]));
  matches = filterAndSortSections(matches,categoryNames,chosenSections,Number($('sectionOrder').value));
  page = Math.min(page,Math.max(0,Math.ceil(matches.length/pageSize)-1));
  renderPage();
}
action('catalogSearch','submit',async()=>{page=0; await refreshList();});
$('previous').onclick=()=>{if(page>0){page--;renderPage();$('found').scrollIntoView();}};
$('next').onclick=()=>{if((page+1)*pageSize<matches.length){page++;renderPage();$('found').scrollIntoView();}};
$('newProduct').onclick=()=>openEditor(null);
action('goods','submit',async()=>{
  const name=$('pname').value.trim(), price=$('pprice').valueAsNumber, oldPrice=$('pold').valueAsNumber || 0;
  if(!name || (oldPrice && oldPrice<=price)) throw Error('Перевір назву та акційну ціну.');
  const id=String(selected?.[0] ?? ('ms-'+crypto.randomUUID()));
  const row=selected || [id,name,'','', $('category').value,price,oldPrice,'',1,Math.floor(Date.now()/86400000),0];
  const detail={name,image:$('photo').value.trim(),description:$('description').value.trim(),hidden:$('hiddenProduct').checked};
  if($('stock').value) detail.available=$('stock').value==='yes';
  const base=defaultPrice(row);
  await publish(next=>{
    next.products ??= {}; next.products[id]=detail;
    if(!selected){ next.custom ??= {}; next.custom[id]=row; }
    if(price!==base.price || oldPrice!==(base.oldPrice || 0) || next.prices[id]) next.prices[id]={price,oldPrice};
  });
  await refreshList();
  editProduct(row);
  $('status').textContent='Збережено товар · '+id;
});
action('home','submit',async()=>{
  const ids=$('featured').value.split(/\s+/).filter(Boolean).map(s=>s.match(/\/p\/([^/?#]+)/)?.[1]||s);
  if(ids.length){
    const known=new Set((await getRows()).map(r=>String(r[0])));
    const missing=ids.find(id=>!known.has(id)||state.products?.[id]?.hidden);
    if(missing) throw Error('Товар відсутній або прихований: '+missing);
  }
  await publish(next=>{next.home={title:$('homeTitle').value.trim(),text:$('homeText').value.trim(),ids:[...new Set(ids)]};});
});
action('shop','submit',()=>publish(next=>{
  next.shop=Object.fromEntries(Object.keys(contactNames).map(k=>[k,$('contact-'+k).value.trim()]));
  const base=INFO.find(b=>b.id==='delivery');
  next.info ??= {};
  next.info.delivery={summary:$('deliverySummary').value.trim(),body:base.body.map(([label],i)=>[label,$('delivery-'+i).value.trim()])};
}));

const bulkRows = new Map();
function syncSelection(){
  const visible = matches.slice(page*pageSize,(page+1)*pageSize);
  const count = visible.filter(row=>bulkRows.has(String(row[0]))).length;
  $('selectPage').checked = count>0 && count===visible.length;
  $('selectPage').indeterminate = count>0 && count<visible.length;
  $('reviewBulk').disabled = !bulkRows.size;
  $('reviewBulk').textContent = 'Перевірити зміни ('+bulkRows.size+')';
}
$('selectPage').onchange = () => {
  for(const row of matches.slice(page*pageSize,(page+1)*pageSize)){
    const id=String(row[0]);
    if($('selectPage').checked) bulkRows.set(id,row); else bulkRows.delete(id);
  }
  renderPage();
};
$('bulkForm').onsubmit = event => {
  event.preventDefault();
  const price=$('bulkPrice').valueAsNumber, old=$('bulkOld').valueAsNumber || 0;
  if(old && old<=price){$('bulkOld').setCustomValidity('Стара ціна має бути вищою за нову.');$('bulkOld').reportValidity();return;}
  $('quantity').textContent='Вибрано позицій: '+bulkRows.size;
  $('reviewRows').replaceChildren();
  for(const [id,row] of bulkRows){
    const detail=state.products?.[id] || {};
    const base=state.prices[id] || defaultPrice(row);
    const entry=document.createElement('p'), image=detail.image || row[7];
    if(image){const img=new Image();img.alt='';img.loading='lazy';try{img.src=new URL(image,index.imgBase).href;entry.append(img);}catch{}}
    entry.append((detail.name || row[1])+' · '+(row[3] || id)+' · '+base.price+' → '+price+' грн · стара ціна: '+(base.oldPrice || '—')+' → '+(old || '—'));
    $('reviewRows').append(entry);
  }
  $('review').showModal();
};
$('bulkForm').oninput=()=>$('bulkOld').setCustomValidity('');
$('cancelBulk').onclick=()=>$('review').close();
$('applyBulk').onclick=()=>{
  for(const id of bulkRows.keys()){
    drafts.set(id,{...drafts.get(id),price:$('bulkPrice').value,oldPrice:$('bulkOld').value});
  }
  bulkRows.clear();$('review').close();updateSave();renderPage();
  $('commitRows').focus();
};

const formatDate = value=>new Date(value).toLocaleString('uk-UA',{timeZone:'Europe/Kyiv'});
async function repoJson(path,raw=false){
  const response=await fetch(api+path,{headers:{...headers(),Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json'}});
  if(!response.ok) throw Error('GitHub не повернув дані ('+response.status+'). Спробуй ще раз.');
  return response.json();
}
async function stockAt(ref,manifest){
  const items=new Map();
  for(const part of [...manifest.parts,...(manifest.printParts || [])]){
    const rows=await repoJson('/contents/data/'+encodeURIComponent(part)+'?ref='+ref,true);
    for(const row of rows)items.set(String(row[0]),row[8]===1);
  }
  return items;
}
function importDifference(before,after){
  let added=0,unavailable=0,removed=0;
  for(const id of after.keys())if(!before.has(id))added++;
  for(const [id,stock] of before){
    if(!after.has(id))removed++;
    else if(stock && !after.get(id))unavailable++;
  }
  return {added,unavailable,removed};
}
$('compareImport').onclick=async()=>{
  const output=$('importResult');
  $('compareImport').disabled=true;
  output.textContent='Завантаження двох версій каталогу…';
  try{
    const history=await repoJson('/commits?sha=main&path=data%2Findex.json&per_page=20');
    let current,previous;
    for(const commit of history){
      const manifest=await repoJson('/contents/data/index.json?ref='+commit.sha,true);
      if(!current && manifest.updated===index.updated)current={ref:commit.sha,manifest};
      else if(current && manifest.updated!==current.manifest.updated){previous={ref:commit.sha,manifest};break;}
    }
    if(!previous)throw Error('Попередню версію для порівняння не знайдено.');
    const [before,after]=await Promise.all([stockAt(previous.ref,previous.manifest),stockAt(current.ref,current.manifest)]);
    const result=importDifference(before,after);
    output.textContent=[formatDate(previous.manifest.updated)+' → '+formatDate(current.manifest.updated),'Додано: '+result.added,'Перейшли у стан «Немає в наявності»: '+result.unavailable,'Вилучено з каталогу: '+result.removed].join('\n');
  }catch(error){output.textContent=error.message;}finally{$('compareImport').disabled=false;}
};

function updatePosterPreview(){
  const frame=$('posterPreview'), banner=readBanners(POSTERS,state)[$('slide').value] || {};
  const escape=s=>String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const labels=!$('bannerLink').value && banner.links?.length ? banner.links.map(link=>link.label) : [$('bannerButton').value];
  const src=$('pic').value.trim();
  const image=/^https:\/\//i.test(src)?'<figure style="--k:0"><img alt="" src="'+escape(src)+'"></figure>':'';
  frame.style.width=$('device').value+'px';
  frame.srcdoc='<!doctype html><html lang="uk"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="../assets/css/style.css"><style>body{margin:0}.slider{width:100%;height:330px}.slides{height:100%}</style><div id="slider" class="slider"><div class="slides"><div class="slide on theme-'+escape(banner.theme || 'plum')+'"><div class="slide-copy"><h2>'+escape($('heading').value).replace(/\n/g,'<br>')+'</h2><p>'+escape($('copy').value)+'</p><div class="cta-row">'+labels.map(label=>'<button class="cta">'+escape(label)+'</button>').join('')+'</div></div><div class="slide-mark">'+escape(banner.mark)+'</div><div class="slide-art">'+image+'</div></div></div></div>';
}
$('banners').addEventListener('input',updatePosterPreview);
$('device').onchange=updatePosterPreview;
