import { POSTERS } from '../config.js';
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
function loadBanner(){
  const i = $('slide').value;
  const banner = {...POSTERS[i], ...state.banners[i]};
  $('heading').value = banner.title;
  $('copy').value = banner.text;
  $('pic').value = banner.image || '';
}
POSTERS.forEach((p,i)=>$('slide').add(new Option(p.title,i)));
$('slide').onchange = loadBanner;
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
  loadPrice(); loadBanner();
  $('token').value = '';
  main.hidden = false;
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
action('banners','submit',()=>publish(next=>{
  next.banners[$('slide').value]={title:$('heading').value.trim(),text:$('copy').value.trim(),image:$('pic').value.trim()};
}));
