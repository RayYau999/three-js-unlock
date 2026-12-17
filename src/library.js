import './style.css';
import './library.css';
import { beamZ, createLibraryWorld, initialPipes, partitions, roomNames, routes } from './library-world.js';

const storageKey = 'closed-library-save-v1';
const startZ = [2.4, -4.25, -11.50];
const latchOrder = [1, 2, 0];
const reach = 2.45;
const itemLabels = { key: '黃銅鑰匙', hammer: '維修槌', fuse: '陶瓷保險絲' };
const labels = {
  book: '失物簿', message: '她留下的便條', staffDoor: '館藏庫門', archiveDoor: '裝訂室門',
  crate: '生鏽的工具箱', safety: '光柵解除桿', machine: '自動歸架機', socket: '保險絲插槽',
  bellows: '手壓風箱', dust: '佈滿灰塵的標牌', latch0: '太陽閘栓', latch1: '月亮閘栓', latch2: '星星閘栓',
  exit: '緊急出口', ...itemLabels,
};
const newState = () => ({
  book: false, key: false, staffDoor: false, hammer: false, crate: false, fuse: false,
  beamOff: false, powered: false, archiveDoor: false, diagram: false, exitReady: false,
  escaped: false, room: 0, traps: 0, pipes: [...initialPipes],
});

function load() {
  const state = newState();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    for (const key of Object.keys(state)) {
      if (typeof state[key] === 'boolean') state[key] = saved?.[key] === true;
    }
    const maxRoom = state.archiveDoor ? 2 : state.staffDoor ? 1 : 0;
    if (Number.isInteger(saved?.room)) state.room = Math.max(0, Math.min(saved.room, maxRoom));
    if (Number.isSafeInteger(saved?.traps) && saved.traps >= 0) state.traps = saved.traps;
    if (Array.isArray(saved?.pipes) && saved.pipes.length === 9 && saved.pipes.every((value) => Number.isInteger(value) && value >= 0 && value <= 3)) state.pipes = saved.pipes;
  } catch {
    // Keep the defaults if the browser save cannot be read.
  }
  return state;
}

const viewport = document.querySelector('#library-room');
const status = document.querySelector('#library-status');
const aim = document.querySelector('#library-target');
const inventory = document.querySelector('#library-inventory');
const ending = document.querySelector('#library-ending');
let state = load();
let selected = '';
let pumps = 0;
let lastPump = -Infinity;
let latchProgress = [];
let player = spawn(state.room);
let scene;
let dirty = true;
let hover = null;

function spawn(room) {
  return { x: 0, z: startZ[room], yaw: 0, pitch: 0 };
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Saving is optional; the story can be played without local storage.
  }
}

function report(text) {
  status.textContent = text;
}

function held(item) {
  if (!state[item]) return false;
  return !(item === 'key' && state.staffDoor) && !(item === 'fuse' && state.powered);
}

function showInventory() {
  const items = Object.keys(itemLabels).filter(held);
  inventory.replaceChildren(...items.map((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiet';
    button.textContent = `${index + 1} · ${itemLabels[item]}`;
    button.setAttribute('aria-pressed', String(selected === item));
    button.addEventListener('click', () => select(item));
    return button;
  }));
  if (!items.length) inventory.textContent = '空的';
}

function select(item) {
  if (!held(item)) return;
  selected = selected === item ? '' : item;
  report(selected ? `手持${itemLabels[selected]}。靠近並選取你要使用的物件。` : '已將道具收回背包。');
  showInventory();
  scene.canvas.focus();
  dirty = true;
}

function collect(item) {
  if (state[item]) return;
  state[item] = true;
  report(`撿起${itemLabels[item]}，已放入背包。`);
  showInventory();
}

function useItem(item, missing, use) {
  if (selected !== item) {
    report(missing);
    return;
  }
  selected = '';
  use();
  showInventory();
}

function turnPipe(index) {
  if (!state.powered) return report('歸架機沒有電。右下角的插槽空著。');
  if (state.archiveDoor) return report('氣壓已接通，裝訂室的門開了。');
  state.pipes[index] = (state.pipes[index] + 1) % 4;
  if (routes(state.pipes).complete) {
    state.archiveDoor = true;
    report('氣流從左側入口穿到右上出口。裝訂室的門滑開了。');
  } else {
    report('管片轉了四分之一圈。亮起的管片表示氣流已到達。');
  }
}

function pullLatch(index) {
  if (state.exitReady) return report('三枚閘栓都已解開。轉動出口門把。');
  if (index !== latchOrder[latchProgress.length]) {
    latchProgress = [];
    state.traps++;
    report('彈簧啪地彈回，三枚閘栓全部復位了。');
    return;
  }
  latchProgress.push(index);
  if (latchProgress.length < latchOrder.length) return report('一枚閘栓鬆開了。');
  state.exitReady = true;
  report('三枚閘栓都鬆開了。現在可以打開緊急出口。');
}

function showEnding(focus = false) {
  ending.hidden = !state.escaped;
  if (focus) ending.querySelector('h2').focus();
}

function interact(hit) {
  if (!hit || state.escaped) return;
  if (hit.distance > reach) return report('再走近一點。');
  const id = hit.id;
  if (id.startsWith('pipe')) turnPipe(Number(id.slice(4)));
  else if (id.startsWith('latch')) pullLatch(Number(id.slice(5)));
  else if (Object.hasOwn(itemLabels, id)) collect(id);
  else {
    switch (id) {
      case 'message':
        report('便條：「我進去還一本書。要是館員先鎖門了，失物簿夾著備用鑰匙。——芮」');
        break;
      case 'book':
        state.book = true;
        report(state.key ? '失物簿裡沒有其他東西。' : '你掀開失物簿，裡面露出一把黃銅鑰匙。');
        break;
      case 'staffDoor':
        if (state.staffDoor) report('館藏庫的門開著，可以直接走進去。');
        else useItem('key', '館藏庫上了鎖。找把鑰匙，再從背包取出來使用。', () => {
          state.staffDoor = true;
          report('黃銅鑰匙轉動了門鎖。門後傳來機械轉動的聲音。');
        });
        break;
      case 'crate':
        if (state.crate) report(state.fuse ? '箱子空了。' : '箱蓋掀開了，裡面有一枚陶瓷保險絲。');
        else useItem('hammer', '工具箱的卡扣生鏽了，可以找工具敲開。', () => {
          state.crate = true;
          report('你用維修槌敲開卡扣，露出一枚陶瓷保險絲。');
        });
        break;
      case 'safety':
        state.beamOff = true;
        report('你拉下解除桿，紅色光柵熄滅了。');
        break;
      case 'socket':
        if (state.powered) report('保險絲已裝好。');
        else useItem('fuse', '這是陶瓷保險絲的插槽。', () => {
          state.powered = true;
          report('歸架機通電了。直接點擊管片旋轉，讓氣流從左方入口通到右上出口。');
        });
        break;
      case 'machine':
        report('自動歸架機：路線需從左方入口連到右上出口。點擊任一管片可轉向，右下是保險絲插槽。');
        break;
      case 'archiveDoor':
        report(state.archiveDoor ? '裝訂室的門已開。' : '門上的氣壓鎖接著旁邊的歸架機。');
        break;
      case 'bellows':
        lastPump = performance.now();
        if (pumps < 3) pumps++;
        if (pumps === 3) state.diagram = true;
        report(state.diagram ? '灰塵被吹開了。仔細看看標牌並依順序操作門邊的閘栓。' : '風箱吹掉一層灰。再壓幾次看看。');
        break;
      case 'dust':
        report(state.diagram ? '標牌：先月亮，再星星，最後太陽。' : '標牌被厚厚的灰遮住了，字完全看不清。');
        break;
      case 'exit':
        if (!state.exitReady) report('門被三枚閘栓卡住了。附近可能有開閘的順序。');
        else {
          state.escaped = true;
          showEnding(true);
        }
        break;
    }
  }
  save();
  dirty = true;
}

function showHint() {
  if (!state.book) return report('看看閱覽室左側桌上的失物簿。');
  if (!state.key) return report('掀開的失物簿中有把鑰匙，點它撿起。');
  if (!state.staffDoor) return report('在背包選取黃銅鑰匙，走到館藏庫門前使用。');
  if (!state.hammer || !state.crate || !state.fuse) return report('館藏庫右邊桌上有維修槌，對面是生鏽的工具箱。');
  if (!state.beamOff) return report('紅色光柵的左前方有一根手動解除桿。');
  if (!state.powered) return report('把保險絲裝進歸架機右下的空槽。');
  if (!state.archiveDoor) return report('從左側中排入口往右接，轉上第一排，再通到右上出口。');
  if (!state.diagram) return report('裝訂室左邊的風箱正對著一片有灰塵的標牌。');
  return report('照標牌的順序拉閘栓，最後再點出口門。');
}

const keys = new Set();
const walkingKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
const turningKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

function turn(yaw, pitch) {
  player.yaw = (player.yaw + yaw) % (2 * Math.PI);
  player.pitch = Math.max(-1.25, Math.min(1.25, player.pitch + pitch));
  dirty = true;
}

function move(dt) {
  if (state.escaped || !keys.size) return;
  const yaw = (Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'))) * dt * 1.65;
  const pitch = (Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))) * dt * 1.1;
  if (yaw || pitch) turn(yaw, pitch);
  const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const right = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  if (!forward && !right) return;
  const speed = 3.05 * dt / Math.hypot(forward, right);
  const x = player.x + (right * Math.cos(player.yaw) - forward * Math.sin(player.yaw)) * speed;
  const z = player.z + (-forward * Math.cos(player.yaw) - right * Math.sin(player.yaw)) * speed;
  const oldZ = player.z;
  if (!scene.blocked(x, oldZ, state)) player.x = x;
  if (!scene.blocked(player.x, z, state)) player.z = z;
  if (player.z <= beamZ && oldZ > beamZ && !state.beamOff) {
    player = spawn(1);
    keys.clear();
    state.traps++;
    save();
    report('你撞到光柵，警報把你逼退到庫房入口。道具還在背包裡；找找左側的解除桿。');
  }
  const room = player.z < partitions[1] ? 2 : player.z < partitions[0] ? 1 : 0;
  if (room !== state.room) {
    state.room = room;
    document.querySelector('#library-location').textContent = roomNames[room];
    save();
  }
  dirty = true;
}

function pointAt(event) {
  const rect = scene.canvas.getBoundingClientRect();
  return [(event.clientX - rect.x) * 2 / rect.width - 1, 1 - (event.clientY - rect.y) * 2 / rect.height];
}

function refreshTarget() {
  const cursor = hover && scene.hit(...hover);
  const centered = scene.hit(0, 0);
  const target = cursor ?? centered;
  const inReach = target && target.distance <= reach;
  scene.canvas.dataset.target = String(Boolean(cursor && cursor.distance <= reach));
  aim.hidden = !inReach || state.escaped;
  if (inReach) aim.textContent = labels[target.id] ?? '旋轉管片';
}

function reset() {
  if ((state.book || state.traps || state.hammer) && !window.confirm('要清除圖書館的進度並重新開始嗎？')) return;
  state = newState();
  player = spawn(0);
  selected = '';
  pumps = 0;
  latchProgress = [];
  keys.clear();
  save();
  report('你來圖書館赴約，卻只在閱覽桌上看到一張她留下的便條。');
  document.querySelector('#library-location').textContent = roomNames[0];
  showInventory();
  showEnding();
  scene.canvas.focus();
  dirty = true;
}

try {
  scene = createLibraryWorld(viewport);
} catch (error) {
  console.error(error);
  report('無法啟動圖書館的 3D 場景。請使用支援 WebGL 2 的瀏覽器。');
}

if (scene) {
  const { canvas } = scene;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '圖書館 3D 場景');
  canvas.setAttribute('aria-describedby', 'library-help');
  let pointer = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    canvas.focus();
    pointer = { x: event.clientX, y: event.clientY, dx: 0, dy: 0, dragging: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    hover = pointAt(event);
    dirty = true;
    if (!pointer || !event.isPrimary) return;
    pointer.dx += event.clientX - pointer.x;
    pointer.dy += event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pointer.dragging || Math.hypot(pointer.dx, pointer.dy) > 5) {
      pointer.dragging = true;
      turn(-pointer.dx * 0.0045, -pointer.dy * 0.0045);
      pointer.dx = 0;
      pointer.dy = 0;
    }
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!pointer || !event.isPrimary) return;
    if (!pointer.dragging) interact(scene.hit(...pointAt(event)));
    pointer = null;
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; });
  canvas.addEventListener('pointerleave', () => { hover = null; dirty = true; });

  window.addEventListener('keydown', (event) => {
    if (state.escaped || event.ctrlKey || event.altKey || event.metaKey) return;
    const active = document.activeElement;
    if (active !== canvas && active !== document.body) return;
    if (walkingKeys.includes(event.code) || turningKeys.includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    } else if (!event.repeat && event.code === 'KeyE') {
      event.preventDefault();
      interact(scene.hit(0, 0));
    } else if (!event.repeat && /^Digit[1-3]$/.test(event.code)) {
      const item = Object.keys(itemLabels).filter(held)[Number(event.code.at(-1)) - 1];
      if (item) select(item);
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); });

  for (const button of viewport.querySelectorAll('[data-move]')) {
    const code = button.dataset.move;
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      keys.add(code);
    });
    button.addEventListener('lostpointercapture', () => keys.delete(code));
    button.addEventListener('pointerup', () => keys.delete(code));
    button.addEventListener('click', (event) => {
      if (event.detail !== 0) return;
      keys.add(code);
      move(0.13);
      keys.delete(code);
    });
  }

  document.querySelector('#library-hint').addEventListener('click', () => {
    showHint();
    canvas.focus();
  });
  document.querySelector('#library-reset').addEventListener('click', reset);
  document.querySelector('#library-location').textContent = roomNames[state.room];
  if (state.room > 0) report(`從${roomNames[state.room]}繼續探索。`);
  showInventory();
  showEnding();
  new ResizeObserver(() => { scene.resize(); dirty = true; }).observe(viewport);
  scene.resize();

  let previous = performance.now();
  function frame(now) {
    move(Math.min(0.05, Math.max(0, now - previous) / 1000));
    previous = now;
    if (dirty || now - lastPump < 330) {
      scene.place(player);
      scene.update(state, pumps, latchProgress, lastPump);
      refreshTarget();
      dirty = false;
    }
    requestAnimationFrame(frame);
  }
  frame(previous);
}
