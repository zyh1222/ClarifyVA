const zh = document.documentElement.lang.startsWith('zh');
const local = (english, chinese) => zh ? chinese : english;

const paths = {
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2C6 7 6 17 12 22C18 17 18 7 12 2',
  file: 'M14 2H5v20h14V7L14 2v5h5 M9 12h6 M9 16h5',
  external: 'M6 18 18 6M6 6h12v12',
  play: 'M6 4 20 12 6 20Z',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  data: 'M3 6a9 3.7 0 1 0 18 0 9 3.7 0 1 0-18 0 M3 6v12a9 3.7 0 1 0 18 0V6 M3 12a9 3.7 0 1 0 18 0',
  check: 'M4 12l5 5L20 6',
  code: 'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18',
  chat: 'M6 3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9l-6 4V6a3 3 0 0 1 3-3Z M8 9h8 M8 13h5',
  reset: 'M4 10a8 8 0 1 1 2 8 M4 4v6h6',
  copy: 'M9 9h12v12H9z M5 15H3V3h12v2',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
  down: 'M6 9l6 6 6-6',
  expand: 'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  close: 'M5 5l14 14 M19 5 5 19',
};
for (const icon of document.querySelectorAll('[data-icon]')) {
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = `<svg viewBox="0 0 24 24"><path d="${paths[icon.dataset.icon]}"/></svg>`;
}

// A local file link can open the citation as plain text instead of downloading it.
if (location.protocol === 'file:') {
  const bib = document.getElementById('bibtex').textContent + '\n';
  document.querySelector('#citation a[download]').href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(bib);
}

for (const button of document.querySelectorAll('[data-copy]')) {
  const content = document.getElementById(button.dataset.copy);
  const label = button.querySelector('span');
  const original = label.textContent;
  let restoreLabel;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(content.textContent);
      label.textContent = local('Copied', '已复制');
    } catch {
      window.getSelection().selectAllChildren(content);
      label.textContent = local('Selected · Ctrl/Cmd+C', '已选中 · 请按 Ctrl/Cmd+C');
    }
    clearTimeout(restoreLabel);
    restoreLabel = setTimeout(() => { label.textContent = original; }, 2200);
  });
}

const menu = document.querySelector('#menu');
const toggle = document.querySelector('.toggle');
function setMenu(open) {
  menu.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
}
toggle.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
document.addEventListener('click', event => {
  if (!toggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});

const links = Array.from(menu.querySelectorAll('a'));
const sections = links.map(link => document.querySelector(link.hash));
function highlightSection() {
  const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const current = atBottom ? links.length - 1 : sections.findLastIndex(section => section.getBoundingClientRect().top < 170);
  links.forEach((link, i) => {
    if (i === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', highlightSection, {passive: true});
highlightSection();

// Keep the full resolution of the paper figures for zooming and panning.
const viewer = document.querySelector('dialog');
const viewport = viewer.querySelector('.viewer-image');
const image = viewport.querySelector('img');
const smaller = viewer.querySelector('#smaller');
const larger = viewer.querySelector('#larger');
let fitWidth;
let originalWidth;

function zoomTo(width, reset = false) {
  const maxWidth = Math.max(originalWidth, fitWidth * 3);
  const next = Math.round(Math.max(fitWidth, Math.min(maxWidth, width)));
  const oldWidth = image.clientWidth;
  const oldHeight = image.clientHeight;
  const centerX = (viewport.scrollLeft + viewport.clientWidth / 2) / oldWidth;
  const centerY = (viewport.scrollTop + viewport.clientHeight / 2) / oldHeight;
  image.style.width = next + 'px';
  smaller.disabled = next === fitWidth;
  larger.disabled = next === maxWidth;
  viewport.classList.toggle('pannable', next > fitWidth);
  viewport.scrollLeft = reset ? 0 : centerX * next - viewport.clientWidth / 2;
  viewport.scrollTop = reset ? 0 : centerY * image.clientHeight - viewport.clientHeight / 2;
}

function sizeViewer() {
  const availableHeight = parseFloat(getComputedStyle(viewport).maxHeight);
  const ratio = originalWidth / Number(image.getAttribute('height'));
  fitWidth = Math.floor(Math.min(viewport.clientWidth, availableHeight * ratio));
  // Open at a readable scale on phones. Fit shows the complete figure.
  const initial = Math.min(originalWidth, 1200, viewport.clientWidth * 3);
  zoomTo(initial, true);
}

for (const button of document.querySelectorAll('.figure-button')) {
  button.addEventListener('click', () => {
    const source = button.querySelector('img');
    const reference = button.closest('article')?.querySelector('.figure-ref');
    viewer.querySelector('#viewer-title').textContent = reference?.textContent || local('Notebook', '代码笔记本');
    originalWidth = Number(source.getAttribute('width'));
    viewer.style.maxWidth = Math.min(1660, originalWidth * 1.45) + 'px';
    image.width = originalWidth;
    image.height = Number(source.getAttribute('height'));
    image.src = source.src;
    image.alt = source.alt;
    viewer.showModal();
    sizeViewer();
  });
}
larger.addEventListener('click', () => zoomTo(image.clientWidth * 1.5));
smaller.addEventListener('click', () => zoomTo(image.clientWidth / 1.5));
viewer.querySelector('#fit').addEventListener('click', () => zoomTo(fitWidth, true));
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
window.addEventListener('resize', () => {
  if (viewer.open) sizeViewer();
});

// Touchscreens scroll natively. A mouse can drag the magnified figure.
image.draggable = false;
viewport.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' && event.button === 0) {
    viewport.setPointerCapture(event.pointerId);
  }
});
viewport.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse' && viewport.hasPointerCapture(event.pointerId)) {
    viewport.scrollBy(-event.movementX, -event.movementY);
  }
});

// Table 1, ordered by method. Values are percentages of fully correct outputs.
const benchmark = {
  all:    {n: 211, missing: '2–5', accuracy: [69.7, 60.2, 53.1, 40.3], questions: 2.194},
  low:    {n: 83,  missing: '2',   accuracy: [75.9, 68.7, 63.9, 45.8], questions: 1.711},
  medium: {n: 74,  missing: '3',   accuracy: [68.9, 62.2, 54.1, 43.2], questions: 2.095},
  high:   {n: 54,  missing: '4–5', accuracy: [61.1, 44.4, 35.2, 27.8], questions: 3.074},
};
const methods = ['ClarifyVA', local('Self-initiated', '自主提问'), local('No clarification', '直接执行'), local('Prompted', '提示提问')];
const level = document.getElementById('level');
function showResults() {
  const {n, missing, accuracy, questions} = benchmark[level.value];
  const rows = accuracy.map((percentage, i) => {
    const row = document.createElement('div');
    const label = document.createElement('span');
    const track = document.createElement('div');
    const bar = document.createElement('div');
    label.textContent = methods[i];
    bar.style.width = percentage + '%';
    track.append(bar);
    row.append(label, track, percentage.toFixed(1) + '%');
    return row;
  });
  document.getElementById('accuracy').replaceChildren(...rows);
  const difference = (accuracy[0] - accuracy[2]).toFixed(1);
  document.getElementById('comparison').textContent = local(
    `Across ${n} tasks with ${missing} decisions left open, ClarifyVA averaged ${questions} questions per task. Accuracy was ${difference} percentage points higher than direct execution.`,
    `这 ${n} 项任务各省略了 ${missing} 个分析决策。ClarifyVA 平均每项提问 ${questions} 次，结果准确率比直接执行高 ${difference} 个百分点。`
  );
}
level.addEventListener('change', showResults);
showResults();
