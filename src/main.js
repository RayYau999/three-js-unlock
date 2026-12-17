import './style.css';
import { createScene, views } from './scene.js';

const storageKey = 'last-elevator-save-v1';
const emptyState = () => ({ receipt: false, mirror: false, floor: false, filmed: false, escaped: false });

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return Object.fromEntries(Object.keys(emptyState()).map((key) => [key, saved?.[key] === true]));
  } catch {
    return emptyState();
  }
}

const viewport = document.querySelector('#viewport');
const hotspots = document.querySelector('#hotspots');
const navigation = document.querySelector('#views');
const status = document.querySelector('#status');
const evidence = document.querySelector('#evidence');
const ending = document.querySelector('#ending');
let state = load();
let view = state.floor ? 'monitor' : 'board';
let playbackStart = null;
let playback = state.filmed ? 4.5 : 0;
let message = state.floor ? '你進了 8 樓監控室。看看住戶留下的錄影。' : status.textContent;
const drag = { notice: 0, cart: 0, latch: 0 };

const clues = {
  receipt: '收據：物品送到 8 樓。',
  mirror: '鏡中反光：7 與 9 之間的圓片有個「8」。',
  floor: '隱藏樓層：8 樓是監控室。',
  filmed: '錄影：住戶把逃生門的門栓由直向轉成橫向。',
};

function activate(action) {
  switch (action) {
    case 'notice':
      state.receipt = true;
      message = '告示下有張收據：「送到 8 樓」。但面板上找不到 8 樓。';
      break;
    case 'cart':
      state.mirror = true;
      message = '推車移開之後，鏡裡照出面板上的舊刻痕：7 和 9 中間原來有個 8。';
      break;
    case 'floor':
      if (!state.receipt || !state.mirror) {
        message = '圓片摸起來像個按鈕。先找出它通往哪一層。';
        break;
      }
      state.floor = true;
      view = 'monitor';
      message = '電梯門打開了。這層只有一間監控室和一扇逃生門。';
      break;
    case 'recording':
      playbackStart = performance.now();
      playback = 0.01;
      message = '錄影開始播放。留意住戶走到門邊時，手上做了什麼。';
      break;
    case 'latch':
      if (!state.filmed) {
        message = '門栓卡住了。監控錄影或許拍到了開門的方法。';
        break;
      }
      state.escaped = true;
      message = '門栓扣上了橫槽，逃生門應聲滑開。';
      break;
  }
  save();
  refresh(true);
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // The puzzle remains playable when browser storage is unavailable.
  }
}

function selectView(next) {
  if (next === view) return;
  if (playbackStart !== null) {
    playbackStart = null;
    playback = state.filmed ? 4.5 : 0;
  }
  view = next;
  refresh(true);
}

const interactions = {
  board: { action: 'notice', label: '拖開維修告示', point: [-1.48, 1.64, -2.585], direction: -1 },
  mirror: { action: 'cart', label: '拖走清潔推車', point: [1.1, 1.51, 2.20], direction: 1 },
  panel: { action: 'floor', label: '按下圓片', point: [1.52, 1.99, -2.628], offset: 45 },
  monitor: { action: 'recording', label: '播放錄影', point: [-0.86, 1.35, -2.501] },
  exit: { action: 'latch', label: '向右拖轉門栓', point: [0.85, 1.42, -2.469], offset: 45, direction: 1 },
};

function addHotspot({ action, label, point, direction, offset = 0 }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hotspot';
  button.textContent = label;
  if (direction) {
    button.dataset.drag = '';
    let start = null;
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      start = event.clientX;
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', (event) => {
      if (start === null || !event.isPrimary) return;
      drag[action] = Math.max(0, Math.min(1, (event.clientX - start) * direction / 54));
      draw();
    });
    button.addEventListener('pointerup', (event) => {
      if (start === null || !event.isPrimary) return;
      const moved = (event.clientX - start) * direction;
      start = null;
      drag[action] = 0;
      if (moved >= 40 || Math.abs(moved) < 6) activate(action);
      else draw();
    });
    button.addEventListener('lostpointercapture', () => {
      start = null;
      drag[action] = 0;
      draw();
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0) activate(action);
    });
  } else {
    button.addEventListener('click', () => activate(action));
  }
  const [x, y] = scene.project(point);
  button.style.left = `${x * 100}%`;
  button.style.top = `calc(${y * 100}% + ${offset}px)`;
  hotspots.append(button);
}

function draw() {
  scene.render(view, state, drag, playback);
}

function refresh(moveFocus = false) {
  draw();
  document.querySelector('#scene-label').textContent = `${state.floor ? '8 樓' : '電梯'} · ${views[view].label}`;
  document.querySelector('#chapter').textContent = state.floor ? '02 · 消失的樓層' : '01 · 卡住的電梯';
  status.textContent = message;
  ending.hidden = !state.escaped;
  evidence.replaceChildren(...Object.entries(clues).filter(([key]) => state[key]).map(([, text]) => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  navigation.replaceChildren();
  hotspots.replaceChildren();
  if (state.escaped) {
    if (moveFocus) ending.querySelector('h2').focus();
    return;
  }
  for (const key of state.floor ? ['monitor', 'exit'] : ['board', 'mirror', 'panel']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = views[key].label;
    button.setAttribute('aria-pressed', key === view);
    button.addEventListener('click', () => selectView(key));
    navigation.append(button);
  }
  if (!(view === 'board' && state.receipt) && !(view === 'mirror' && state.mirror)) {
    addHotspot(interactions[view]);
  }
  if (moveFocus) (hotspots.firstElementChild ?? navigation.querySelector('[aria-pressed="true"]')).focus();
}

let scene;
try {
  scene = createScene(viewport);
} catch (error) {
  console.error(error);
  status.textContent = '無法啟動 3D 場景。請使用支援 WebGL 2 的瀏覽器。';
}

if (scene) {
  document.querySelector('#restart').addEventListener('click', () => {
    if (Object.values(state).some(Boolean) && !window.confirm('要清除進度並重新開始嗎？')) return;
    state = emptyState();
    view = 'board';
    playbackStart = null;
    playback = 0;
    message = '你來調查住戶失蹤案，電梯卻停在半途。先看看那張最新的維修告示。';
    save();
    refresh(true);
  });
  scene.resize();
  refresh();
  new ResizeObserver(() => {
    scene.resize();
    draw();
    const hotspot = hotspots.firstElementChild;
    if (!hotspot) return;
    const { point, offset = 0 } = interactions[view];
    const [x, y] = scene.project(point);
    hotspot.style.left = `${x * 100}%`;
    hotspot.style.top = `calc(${y * 100}% + ${offset}px)`;
  }).observe(viewport);

  function tick(now) {
    if (playbackStart !== null) {
      playback = Math.min(4.5, (now - playbackStart) / 1000);
      if (playback === 4.5) {
        playbackStart = null;
        state.filmed = true;
        message = '錄影停在門邊。住戶把直立的門栓轉到橫向，然後離開了。';
        save();
        refresh();
      } else {
        draw();
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
