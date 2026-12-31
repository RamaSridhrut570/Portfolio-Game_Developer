const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const slides = $$('main > section');
const bar = $('#bar'), map = $('#map');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let now = 0, paused = calm;

/* ---- moving between slides ---- */
function go(i) {
  i = Math.max(0, Math.min(slides.length - 1, i));
  slides[i].scrollIntoView();
}
function track() {
  const line = innerHeight * 0.45;
  let i = 0;
  slides.forEach((s, n) => { if (s.getBoundingClientRect().top <= line) i = n; });
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) i = slides.length - 1;
  now = i;
  const s = slides[i];
  bar.style.setProperty('--bar', s.dataset.bg);
  bar.classList.toggle('light', s.classList.contains('light'));
  bar.style.setProperty('--p', (i + 1) / slides.length);
  $('#count').textContent = `${i + 1} / ${slides.length}`;
  $('#prev').disabled = i === 0;
  $('#next').disabled = i === slides.length - 1;
  $$('#grid a').forEach((a, n) => n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
let queued = false;
addEventListener('scroll', () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; track(); });
}, { passive: true });
addEventListener('resize', track);
$('#prev').onclick = () => go(now - 1);
$('#next').onclick = () => go(now + 1);

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || map.open || e.target.closest('video')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); go(now + 1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); go(now - 1); }
  if (e.key.toLowerCase() === 'g') map.showModal();
});

/* ---- all slides ---- */
$('#grid').innerHTML = slides.map(s =>
  `<a href="#${s.id}"><img src="media/${s.dataset.thumb}.jpg" alt="" loading="lazy">${s.dataset.name}</a>`).join('');
$('#all').onclick = () => map.showModal();
$('#shut').onclick = () => map.close();
map.addEventListener('click', e => { if (e.target === map || e.target.closest('#grid a')) map.close(); });

/* ---- videos play while on screen; a video you pause stays paused ---- */
const autos = $$('video[data-auto]');
const seen = new Set();
function sync(v) {
  if (seen.has(v) && !paused && !v.dataset.held) v.play().catch(() => {});
  else if (!v.paused && (!seen.has(v) || paused)) { v.dataset.byPage = '1'; v.pause(); }
}
const watch = new IntersectionObserver(list => list.forEach(({ target, isIntersecting }) => {
  isIntersecting ? seen.add(target) : seen.delete(target);
  sync(target);
}), { threshold: 0.35 });
autos.forEach(v => {
  watch.observe(v);
  v.addEventListener('pause', () => {
    if (v.dataset.byPage) delete v.dataset.byPage;
    else if (!v.seeking && !v.ended) v.dataset.held = '1';
  });
  v.addEventListener('play', () => delete v.dataset.held);
});
const motion = $('#motion');
function showMotion() {
  motion.textContent = paused ? 'Play motion' : 'Pause motion';
  motion.setAttribute('aria-pressed', paused);
}
motion.onclick = () => { paused = !paused; showMotion(); autos.forEach(sync); };
showMotion();

/* ---- clip pickers: The Realm of The Banished, and the prototypes ---- */
const clips = {
  'axe-portal': { cap: 'Open a blue and a red portal, throw the axe into one, and call it back to your hand.', marks: [['Open the portals', 1], ['Throw', 5], ['Recall', 7]] },
  'maelith': { still: true, cap: 'Maelith, a boss in progress, with its own health bar. The axe has its own slot beside yours.', marks: [] },
  'anchor-system': { cap: 'Spend 50 energy to drop an anchor. Fall off the level and you come back to the last one you placed.', marks: [['Place an anchor', 7.5], ['Fall and return', 13], ['Second anchor returns you', 42]] },
  'banished-movement': { cap: 'Sprinting, jumping between walls and throwing the axe on the move.', marks: [['Axe throw', 5], ['Along the wall top', 12], ['Portals', 18.5]] },
  'banished-mechanics': { cap: 'Two minutes with every mechanic together, ending with portals and axe throws in slow motion.', marks: [['Wall run', 16], ['Portals', 22], ['Axe throw', 41], ['Slow motion', 96], ['Portals in slow motion', 108]] }
};
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function picker(box) {
  const screen = $('video', box), still = $('.still', box);
  const load = (name, swap) => {
    const c = clips[name] || {};
    $$('[data-clip]', box).forEach(b => b.setAttribute('aria-pressed', b.dataset.clip === name));
    if ($('.cap', box)) {
      $('.cap', box).textContent = c.cap;
      $('.chapters', box).innerHTML = c.marks.map(([n, t]) => `<button data-t="${t}">${clock(t)} ${n}</button>`).join('');
    }
    screen.hidden = !!c.still;
    if (still) still.hidden = !c.still;
    if (!swap) return;
    if (c.still) { screen.pause(); return; }
    screen.poster = `media/${name}.jpg`;
    screen.src = `media/${name}.mp4`;
    screen.play().catch(() => {});
  };
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.clip) return load(b.dataset.clip, true);
    const jump = () => { screen.currentTime = +b.dataset.t; screen.play().catch(() => {}); };
    screen.readyState ? jump() : (screen.addEventListener('loadedmetadata', jump, { once: true }), screen.load());
  });
  load($('[data-clip][aria-pressed=true]', box).dataset.clip);
}
picker($('#reel'));
picker($('#protos'));

/* ---- Prisma screenshots ---- */
$('.shots').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  $$('.shots button').forEach(x => x.setAttribute('aria-pressed', x === b));
  const shot = $('#prisma-shot');
  shot.src = `media/${b.dataset.shot}.jpg`;
  shot.alt = 'Prisma: ' + $('img', b).alt;
});

/* ---- step through a portal ---- */
$$('.portal').forEach(p => p.addEventListener('click', e => {
  if (calm || paused || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const r = $('.frame', p).getBoundingClientRect();
  const to = $(p.getAttribute('href'));
  const w = document.createElement('div');
  w.id = 'warp';
  w.style.setProperty('--c', getComputedStyle(p).getPropertyValue('--c'));
  w.style.setProperty('--to', to.dataset.bg);
  w.style.inset = `${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px`;
  document.body.append(w);
  w.getBoundingClientRect();
  w.style.inset = '-20px';
  setTimeout(() => {
    to.scrollIntoView({ behavior: 'instant' });
    history.replaceState(null, '', '#' + to.id);
    w.style.opacity = 0;
    setTimeout(() => w.remove(), 320);
  }, 520);
}));

track();
