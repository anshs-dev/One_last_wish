import './styles/story.css';
import { memories, letter } from './content/memories.js';
import { growTree } from './tree.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const story = document.createElement('article');
story.id = 'story';
const number = i => String(i).padStart(2, '0');
function picture(id, title) {
  return `<img loading="lazy" decoding="async" alt="${title}" src="./memories/story/${id}.jpg">`;
}

story.innerHTML = `
  <div class="fireflies" aria-hidden="true"></div>
  <header><small>PSIT &nbsp; · &nbsp; 2023 — 2026</small><h1>Our little museum<br><em>of memories</em></h1></header>
  ${memories.map(([title, ...lines], index) => {
    const id = number(index + 1);
    return `<section class="memory" id="memory-${id}">
      <div class="mount"><figure>${picture(id, title)}${id === '10' ? picture('10b', 'Together at practicals') : ''}</figure></div>
      <div class="words"><small>${id} &nbsp; / &nbsp; 31</small>
      <h2 class="${title.length > 58 ? 'long' : ''}">${title}</h2>${lines.map(line => `<p>${line}</p>`).join('')}</div>
    </section>`;
  }).join('')}
  <footer><div class="arbor"><canvas aria-hidden="true"></canvas></div>
    <div class="letter">${letter.map(line => `<p>${line.split(' ').map(word => `<span>${word}</span>`).join(' ')}</p>`).join('')}</div>
  </footer>`;
document.body.append(story);
const fireflies = story.querySelector('.fireflies');
for (let i = 0; i < 52; i++) {
  const spark = document.createElement('i');
  spark.style.left = Math.random() * 100 + '%';
  spark.style.top = Math.random() * 100 + '%';
  spark.style.animationDelay = -Math.random() * 11 + 's';
  fireflies.append(spark);
}
const footer = story.querySelector('footer');
const tree = growTree(footer.querySelector('canvas'));
const visible = new Set();
const observer = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) visible.add(target);
    else visible.delete(target);
  }
  schedule();
}, { rootMargin: '15% 0px' });
story.querySelectorAll('.memory, .letter p, footer').forEach(el => observer.observe(el));
const rail = document.querySelector('#progress-fill');
const clamp = x => Math.max(0, Math.min(1, x));
let pending = false;
function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(update);
}

function update() {
  pending = false;
  const height = innerHeight;
  rail.style.transform = `scaleY(${scrollY / Math.max(1, document.documentElement.scrollHeight - height)})`;
  for (const el of visible) {
    const rect = el.getBoundingClientRect();
    if (el === footer) continue;
    if (el.matches('.memory')) {
      // Hold focus through the entire reading interval, including long captions.
      const enter = clamp((rect.top - height * .10) / (height * .84));
      const exit = clamp((height * .90 - rect.bottom) / (height * .84));
      const phase = reduced.matches ? 0 : enter - exit;
      const distance = Math.abs(phase);
      el.style.setProperty('--phase', phase);
      el.style.setProperty('--depth', distance * distance);
      el.style.opacity = 1 - distance * distance * (3 - 2 * distance);
    } else {
      const start = innerWidth < 780 ? .96 : .9;
      const progress = clamp((height * start - rect.top) / (rect.height + height * .12));
      const count = el.children.length;
      for (let i = 0; i < count; i++) {
        el.children[i].style.opacity = reduced.matches ? 1 : .12 + .88 * clamp(progress * (count + 2) - i);
      }
    }
  }
  const bounds = footer.getBoundingClientRect();
  fireflies.hidden = scrollY < story.offsetTop - height || bounds.top < 0;
  tree(bounds.top < height && bounds.bottom > 0, reduced.matches ? 1 : clamp((height - bounds.top) / bounds.height));
}
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);
reduced.addEventListener('change', schedule);
schedule();
