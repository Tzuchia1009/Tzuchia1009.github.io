'use strict';

const english = document.documentElement.lang === 'en';
const tr = (zh, en) => english ? en : zh;
const toast = document.querySelector('.toast');
let timeout;
function announce(message) {
  clearTimeout(timeout);
  toast.textContent = message;
  toast.classList.add('show');
  timeout = setTimeout(() => toast.classList.remove('show'), 2400);
}

async function copy(value, trigger) {
  try {
    await navigator.clipboard.writeText(value);
    announce(document.body.dataset.copied);
    trigger.classList.add('copied');
    setTimeout(() => trigger.classList.remove('copied'), 1600);
  } catch {
    window.prompt(document.body.dataset.copyfail, value);
  }
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', () => copy(button.dataset.copy, button));
}
for (const button of document.querySelectorAll('.cite')) {
  const card = button.closest('.paper');
  const text = selector => card.querySelector(selector).textContent.trim();
  const title = text('h3');
  button.setAttribute('aria-label', button.textContent.trim()+' · '+title);
  button.addEventListener('click', () => {
    const venue = text('.venue').replace(/; DOI: .+$/i,'');
    const doi = card.querySelector('.paper-link')?.href;
    const citation = text('.authors')+' ('+card.dataset.year+'). '+title+(/[.!?。！？]$/.test(title)?' ':'. ')+venue;
    copy(doi ? citation+'. '+doi : citation, button);
  });
}

if (document.body.dataset.page === 'index') {
  const legacy = {expertise:'research.html',teaching:'engagement.html', about:'about.html', publications:'publications.html', research:'research.html'};
  const key = location.hash.slice(1);
  if (Object.hasOwn(legacy,key)) location.replace(legacy[key]);
}

const languageLinks = [...document.querySelectorAll('a.lang')];
function updateLanguages(){
  for(const a of languageLinks){
    const next = new URL(a.href);
    next.search = location.search;
    next.hash = location.hash;
    a.href = next.href;
  }
}
updateLanguages();
addEventListener('hashchange', updateLanguages);

function archive(section) {
  const bar = section.querySelector('.filter-bar');
  const list = document.getElementById(bar.dataset.target);
  const stem = list.id.split('-')[0];
  const field = section.querySelector('input');
  const year = section.querySelector('select');
  const filters = [...section.querySelectorAll('[data-filter]')];
  const results = section.querySelector('.results');
  const clear = bar.querySelector('.reset');
  const pager = section.querySelector('.pager');
  const empty = section.querySelector('.empty');
  const normalize = text => text.normalize('NFKC').toLocaleLowerCase().replace(/[‐‑–—]/g,'-');
  const records = [...list.children].map(node => ({
    node, kind:node.dataset.kind, years:node.dataset.year.split(' '),
    text:normalize([node.textContent, node.querySelector('.paper-link')?.href, node.id].join(' '))
  }));
  let category = 'all', page = 1, perPage = 10;
  bar.tabIndex = -1;

  function changePage(target) {
    page = target;
    render('push');
    bar.focus({preventScroll:true});
    bar.scrollIntoView({block:'start', behavior:'instant'});
  }
  function pageButton(label, target, name, current=false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.disabled = !target;
    button.setAttribute('aria-label',name);
    if(current) button.setAttribute('aria-current','page');
    button.addEventListener('click', () => changePage(target));
    return button;
  }
  function render(mode) {
    const tokens = normalize(field.value.trim()).split(/\s+/).filter(Boolean);
    const matches = records.filter(r => (category === 'all' || r.kind === category) &&
      (year.value === 'all' || r.years.includes(year.value)) && tokens.every(s => r.text.includes(s)));
    const count = matches.length;
    const pages = Math.ceil(count / perPage);
    page = Math.min(Math.max(1,page),pages || 1);
    const start = (page-1)*perPage, end = Math.min(count,start+perPage);
    const visible = new Set(matches.slice(start,end));
    records.forEach(r => r.node.hidden = !visible.has(r));
    filters.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.filter === category)));
    const unit = count===1 && results.dataset.single || results.dataset.unit;
    results.textContent = (count>1 ? (start+1)+'–'+end+tr(' ／ 共 ',' of ') : '') + count+' '+unit;
    empty.hidden = count!==0;
    clear.disabled = !tokens.length && category==='all' && year.value==='all' && page===1;
    pager.replaceChildren();
    pager.hidden = pages<=1;
    if(pages>1){
      pager.append(pageButton('‹',page>1?page-1:0,tr('上一頁','Previous page')));
      const sequence = [...new Set([1,page-1,page,page+1,pages])].filter(n=>n>=1 && n<=pages).sort((a,b)=>a-b);
      sequence.forEach((n,index) => {
        if(index && n-sequence[index-1]>1){
          const gap = document.createElement('span');
          gap.textContent='…';
          gap.setAttribute('aria-hidden','true');
          pager.append(gap);
        }
        pager.append(pageButton(String(n),n,tr('第 '+n+' 頁','Page '+n),n===page));
      });
      pager.append(pageButton('›',page<pages?page+1:0,tr('下一頁','Next page')));
    }
    if(mode) {
      const u = new URL(location.href);
      for(const [k,v] of Object.entries({q:field.value.trim(),year:year.value,category,page:String(page)})){
        if(!v || (k!=='q' && v==='all') || (k==='page' && page===1)) u.searchParams.delete(k);
        else u.searchParams.set(k,v);
      }
      u.hash=stem==='talk'?'talks':'publications';
      history[mode+'State'](null,'',u.href);
    }
    updateLanguages();
  }
  function restore(){
    const params = new URLSearchParams(location.search);
    const anchor = document.getElementById(location.hash.slice(1));
    const exact = records.findIndex(r=>r.node===anchor);
    field.value = exact<0 ? params.get('q') || '' : '';
    year.value = exact<0 && [...year.options].some(o=>o.value===params.get('year')) ? params.get('year') : 'all';
    category = exact<0 && filters.some(b=>b.dataset.filter===params.get('category')) ? params.get('category') : 'all';
    page = exact<0 ? parseInt(params.get('page'),10)||1 : Math.floor(exact/perPage)+1;
    render();
  }
  function reset(){
    field.value='';
    year.value=category='all';
    page=1;
    render('replace');
    field.focus();
  }
  clear.addEventListener('click',reset);
  empty.querySelector('button').addEventListener('click',reset);
  field.addEventListener('input', () => {page=1;render('replace')});
  year.addEventListener('change', () => {page=1;render('replace')});
  filters.forEach(b=>b.addEventListener('click',()=>{category=b.dataset.filter;page=1;render('replace')}));
  addEventListener('popstate',restore);
  addEventListener('pageshow',e=>{if(e.persisted)restore()});
  restore();
}
document.querySelectorAll('.talk-archive,.publication-archive').forEach(archive);

const viewer = document.querySelector('.lightbox');
if(viewer){
  let opener;
  const img=viewer.querySelector('img');
  const zoom=viewer.querySelector('.zoom-toggle');
  const viewport=viewer.querySelector('.image-scroll');
  function changeZoom(on){
    viewer.classList.toggle('zoomed',on);
    zoom.setAttribute('aria-pressed',String(on));
    zoom.textContent=on?zoom.dataset.fit:zoom.dataset.zoom;
    viewport.scrollTo(0,0);
  }
  for(const button of document.querySelectorAll('.photo-open')){
    button.setAttribute('aria-haspopup','dialog');
    button.addEventListener('click',()=>{
      opener=button;
      changeZoom(false);
      img.src=button.dataset.src;
      img.alt=button.querySelector('img').alt;
      viewer.querySelector('figcaption').textContent=button.dataset.caption;
      viewer.showModal();
      document.documentElement.classList.add('viewing');
    });
  }
  zoom.addEventListener('click',()=>changeZoom(!viewer.classList.contains('zoomed')));
  viewer.querySelector('.lightbox-close').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('click',e=>{
    if(e.target===viewer && !viewer.matches(':hover')) viewer.close();
    else if(e.target===viewer) {
      const b=viewer.getBoundingClientRect();
      if(e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom) viewer.close();
    }
  });
  viewer.addEventListener('close',()=>{
    document.documentElement.classList.remove('viewing');
    opener?.focus({preventScroll:true});
  });
}

// Photographs change only at the reader's request.
const scenes = [...document.querySelectorAll('.scene')];
if (scenes.length > 1) {
  const controls = document.querySelector('.flip');
  const caption = document.querySelector('.credit');
  const position = controls.querySelector('b');
  let selected = 0;
  const show = n => {
    selected = (n+scenes.length)%scenes.length;
    scenes.forEach((scene,i) => { scene.hidden = i!==selected; });
    caption.textContent = scenes[selected].dataset.name;
    position.textContent = selected+1;
  };
  controls.hidden = false;
  for (const btn of controls.querySelectorAll('button')) {
    btn.addEventListener('click', () => show(selected+Number(btn.dataset.delta)));
  }
  document.querySelector('.cover').addEventListener('keydown', event => {
    if (event.key==='ArrowRight' || event.key==='ArrowLeft') {
      event.preventDefault();
      const onImage = document.activeElement.matches('.scene');
      show(selected+(event.key==='ArrowRight'?1:-1));
      if(onImage) scenes[selected].focus({preventScroll:true});
    }
  });
}

const reader = document.querySelector('.reader');
if (reader) {
  const toggle = reader.querySelector('[aria-expanded]');
  const box = reader.querySelector('#size-box');
  const sizes = [...box.querySelectorAll('[data-scale]')];
  const storageKey = 'academic-reading-size';
  function choose(size) {
    document.documentElement.dataset.scale = size;
    for (const btn of sizes) btn.setAttribute('aria-pressed',String(btn.dataset.scale===size));
  }
  function openMenu(on) {
    box.hidden = !on;
    toggle.setAttribute('aria-expanded', String(on));
    if (on) box.querySelector('[aria-pressed=true]').focus();
  }
  let scale = '1';
  try {
    const value = localStorage.getItem(storageKey);
    if(['0','1','2'].includes(value)) scale = value;
  } catch {}
  choose(scale);
  reader.hidden = false;
  toggle.addEventListener('click',()=>openMenu(box.hidden));
  for (const btn of sizes) btn.addEventListener('click',()=>{
    const scale = btn.dataset.scale;
    choose(scale);
    try { localStorage.setItem(storageKey,scale); } catch {}
    openMenu(false);
    toggle.focus();
  });
  document.addEventListener('click',e=>{ if(!reader.contains(e.target)) openMenu(false); });
  document.addEventListener('focusin',e=>{ if(!reader.contains(e.target)) openMenu(false); });
  reader.addEventListener('keydown',e=>{ if(e.key==='Escape'){ openMenu(false);toggle.focus(); } });
}

// The published deadline includes the entire final minute in Taiwan.
const listing = document.querySelector('[data-registration]');
if (listing) {
  const closes = Date.parse(listing.querySelector('time[datetime]').dateTime) + 60000;
  let expiry;
  function checkDeadline() {
    clearTimeout(expiry);
    const remaining = closes - Date.now();
    const closed = remaining <= 0;
    if (listing.dataset.registration === 'news') {
      listing.hidden = closed;
    } else {
      listing.querySelector('[data-status]').textContent = closed
        ? tr('報名已截止', 'Registration closed') : tr('報名截止', 'Registration deadline');
      listing.querySelector('[data-label]').textContent = closed
        ? tr('官方課程資訊', 'Course details') : tr('官方課程與報名資訊', 'Course and registration details');
    }
    if (remaining > 0) expiry = setTimeout(checkDeadline, Math.min(remaining, 2147483647));
  }
  checkDeadline();
  addEventListener('pageshow', checkDeadline);
  document.addEventListener('visibilitychange', checkDeadline);
}
