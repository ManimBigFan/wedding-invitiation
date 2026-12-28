'use strict';
const byId = id => document.getElementById(id);
const grid = byId('grid'), proof = byId('proof'), manual = byId('manual');
const buttons = new Map(), photos = new Map(), historyStack = [];
const message = text => { byId('message').textContent = text; };
const storageKey = 'spring:album:order';
let initial, order, selected = null, drag = null, blockedUntil = 0;
const same = (a,b) => a.length === b.length && a.every((id,i) => id === b[i]);
function savedOrder() {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(ids) && ids.length === initial.length && new Set(ids).size === ids.length && ids.every(id=>photos.has(id))) return ids;
  } catch {}
  return initial.slice();
}
function paint(list) {
  list.forEach((id,i) => {
    const button = buttons.get(id);
    if (grid.children[i] !== button) grid.insertBefore(button, grid.children[i] || null);
    button.firstElementChild.textContent = String(i+1).padStart(2,'0');
    button.setAttribute('aria-label',(i+1)+'번, '+photos.get(id).alt);
    button.setAttribute('aria-pressed',String(selected===id));
  });
  byId('undo').disabled = !historyStack.length && !selected;
  byId('reset').disabled = same(list,initial);
}
function change(list,description,record=true) {
  if(record) historyStack.push(order);
  selected=null;
  order=list;
  paint(order);
  try {
    localStorage.setItem(storageKey,JSON.stringify(order));
    message(description + ' · 이 브라우저에 저장됨');
  } catch { message(description+' · 창을 닫기 전에 순서를 복사해 주세요.'); }
}
function pick(id) {
  if (selected && selected !== id) {
    const a = order.indexOf(selected), b = order.indexOf(id);
    const next = order.slice();
    [next[a],next[b]] = [next[b],next[a]];
    change(next,(a+1)+'번과 '+(b+1)+'번을 바꿨어요');
    buttons.get(id).focus({preventScroll:true});
    return;
  }
  selected = selected === id ? null : id;
  paint(order);
  message(selected ? (order.indexOf(id)+1)+'번과 바꿀 사진을 눌러 주세요.' : '');
}
byId('undo').onclick = () => {
  if(selected) pick(selected);
  else if(historyStack.length) change(historyStack.pop(),'한 단계 되돌렸어요',false);
};
byId('reset').onclick = () => change(initial.slice(),'처음 순서로 돌아왔어요');
byId('compact').onclick = event => {
  const compact = grid.classList.toggle('compact');
  event.currentTarget.setAttribute('aria-pressed',String(compact));
  event.currentTarget.textContent = compact ? '크게' : '한눈에';
};
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||proof.open||manual.open)return;
  if(drag) finish(false);
  else if(selected)pick(selected);
});

// Mouse drags start with movement. On a phone the page can scroll freely
// until a long press starts moving a print.
function start(button,x,y,touch) {
  if(drag) finish(false);
  const id = button.dataset.id;
  drag={id,button,from:order.indexOf(id),x,y,x0:x,y0:y,touch,active:false};
  if(touch)drag.timer=setTimeout(lift,300);
}
function lift() {
  const d=drag;
  if(!d||d.active)return;
  d.active=true;
  d.to=d.from;
  const box=d.button.getBoundingClientRect();
  d.ghost=d.button.querySelector('img').cloneNode();
  d.ghost.alt='';
  d.ghost.className='float';
  Object.assign(d.ghost.style,{width:box.width+'px',height:box.height+'px',objectFit:'cover'});
  document.body.append(d.ghost);
  document.body.classList.add('dragging');
  d.button.classList.add('slot');
  selected=null;
  paint(order);
  d.next=order;
  message('원하는 자리에 놓으면 나머지 사진이 한 칸씩 이동해요.');
  track();
}
function track() {
  const d=drag;
  if(!d?.active)return;
  const bar=document.querySelector('footer').getBoundingClientRect().top;
  const velocity=d.y<65 ? -Math.min(13,(65-d.y)*.2) : Math.min(13,Math.max(0,d.y-bar+55)*.2);
  if(velocity)window.scrollBy(0,velocity);
  d.ghost.style.left=d.x+'px';
  d.ghost.style.top=d.y+'px';
  const b=grid.getBoundingClientRect();
  const first=grid.firstElementChild.getBoundingClientRect();
  const style=getComputedStyle(grid);
  const dx=first.width+parseFloat(style.columnGap),dy=first.height+parseFloat(style.rowGap);
  const cols=Math.round((b.width+parseFloat(style.columnGap))/dx);
  const col=Math.max(0,Math.min(cols-1,Math.round((d.x-b.left-first.width/2)/dx)));
  const row=Math.round((d.y-b.top-first.height/2)/dy);
  const to=Math.max(0,Math.min(order.length-1,Math.max(0,row)*cols+col));
  if(to!==d.to) {
    d.to=to;
    d.next=order.slice();
    d.next.splice(d.from,1);
    d.next.splice(to,0,d.id);
    paint(d.next);
  }
  d.frame=requestAnimationFrame(track);
}
function move(x,y) {
  const d=drag;
  if(!d)return;
  d.x=x;d.y=y;
  if(!d.active && Math.hypot(x-d.x0,y-d.y0)>(d.touch?9:5)) {
    if(d.touch)finish(false);
    else lift();
  }
}
function finish(commit) {
  const d=drag;
  if(!d)return;
  clearTimeout(d.timer);
  if(d.active) {
    cancelAnimationFrame(d.frame);
    if(commit){track();cancelAnimationFrame(d.frame);}
    d.ghost.remove();
    d.button.classList.remove('slot');
    document.body.classList.remove('dragging');
    blockedUntil=performance.now()+(d.touch?420:60);
    if(commit&&d.from!==d.to) change(d.next,(d.from+1)+'번을 '+(d.to+1)+'번째로 옮겼어요');
    else {paint(order);message('');}
  }
  drag=null;
}
grid.addEventListener('contextmenu',e=>e.preventDefault());
grid.addEventListener('dragstart',e=>e.preventDefault());
grid.addEventListener('mousedown',e=>{
  const b=e.target.closest('button');
  if(b && e.button===0 && !drag && performance.now()>=blockedUntil) start(b,e.clientX,e.clientY,false);
});
window.addEventListener('mousemove',e=>{if(drag&&!drag.touch)move(e.clientX,e.clientY);});
window.addEventListener('mouseup',e=>{if(drag&&!drag.touch){move(e.clientX,e.clientY);finish(true);}});
grid.addEventListener('touchstart',e=>{
  const b=e.target.closest('button');
  if(e.touches.length!==1)return finish(false);
  const t=e.touches[0];
  if(b)start(b,t.clientX,t.clientY,true);
},{passive:true});
window.addEventListener('touchmove',e=>{
  if(!drag?.touch)return;
  if(e.touches.length!==1)return finish(false);
  if(drag.active&&e.cancelable)e.preventDefault();
  move(e.touches[0].clientX,e.touches[0].clientY);
},{passive:false});
window.addEventListener('touchend',e=>{
  if(!drag?.touch)return;
  if(drag.active&&e.cancelable)e.preventDefault();
  finish(true);
},{passive:false});
window.addEventListener('touchcancel',()=>finish(false));
window.addEventListener('blur',()=>finish(false));
grid.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b&&(!e.detail||performance.now()>=blockedUntil))pick(b.dataset.id);
});

function link() {
  const url=new URL('../',location.href);
  url.searchParams.set('sequence',order.join('.'));
  url.searchParams.set('view','our-moment');
  url.hash='our-moment';
  return url.href;
}
byId('preview').onclick=()=>{
  proof.querySelector('iframe').src=link();
  proof.showModal();
};
byId('back').onclick=()=>proof.close();
proof.onclose=()=>proof.querySelector('iframe').removeAttribute('src');
async function copy(value,done) {
  try {
    await navigator.clipboard.writeText(value);
    done();
  } catch {
    const area=manual.querySelector('textarea');
    area.value=value;
    manual.showModal();
    area.focus();
    area.select();
  }
}
byId('close').onclick=()=>manual.close();
byId('copy').onclick=()=>{
  const numbers=order.map(id=>initial.indexOf(id)+1).join(', ');
  copy('청첩장 사진을 이 순서로 반영해줘.\n'+numbers+'\n'+link(),()=>{
    message('순서를 복사했어요. 채팅에 붙여넣어 주세요.');
  });
};
byId('copyLink').onclick=()=>copy(link(),()=>{
  byId('copyLink').textContent='복사 완료';
  setTimeout(()=>byId('copyLink').textContent='링크 복사',1800);
});

// Read the actual album so the editor never maintains a second photo list.
async function load() {
  const response=await fetch('../',{cache:'no-cache'});
  if(!response.ok)throw Error();
  const template=document.createElement('template');
  template.innerHTML=await response.text();
  for(const f of template.content.querySelectorAll('#album-prints [data-full]')) {
    const path=f.dataset.full;
    const id=path.split('/').pop().split('.')[0];
    const b=document.createElement('button'),img=new Image();
    img.alt='';
    img.draggable=false;
    img.src='../'+path;
    b.className='tile';
    b.dataset.id=id;
    b.append(document.createElement('span'),img);
    photos.set(id,{alt:f.querySelector('img').alt});
    buttons.set(id,b);
  }
  if(!buttons.size)throw Error();
  initial=[...buttons.keys()];
  order=savedOrder();
  byId('total').textContent=' · '+order.length+'장';
  byId('load').hidden=true;
  paint(order);
  grid.setAttribute('aria-busy','false');
  byId('copy').disabled=byId('preview').disabled=false;
  if(!same(order,initial))message('이 브라우저에 저장한 순서예요.');
}
load().catch(()=>{byId('load').textContent='사진을 불러오지 못했어요. ';const retry=document.createElement('button');retry.textContent='다시 시도';retry.onclick=()=>location.reload();byId('load').append(retry);});
