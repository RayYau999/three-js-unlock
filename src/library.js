import './style.css';
import './library.css';
import { beamZ, createLibraryWorld, exitZ, initialPipes, partitions, photoSpot, roomNames, routes } from './library-world.js';
import { createInspection } from './library-inspection.js';

const storageKey = 'closed-library-save-v2';
const startZ = [2.4, -4.25, -11.5, -18.4];
const reach = 2.45;
const itemLabels = { photo: '舊照片', cardA: '透明卡 A', cardB: '透明卡 B', serviceKey: '維修鑰匙', mirror: '鏡片', bar: '長柄撬桿', fuse: '陶瓷保險絲' };
const labels = {
  editions: '初版與新版《閉館誌》', errata: '手寫勘誤', box: '失物箱', index: '透明卡索引盤',
  rack: '活動書架', volume0: '上冊重書', volume1: '下冊重書', drawers: '四個抽屜', tester: '試鎖片校正座', cabinet: '維修櫃',
  cart: '遮光書車', mirrorMount: '藍光反射座', scanner: '光柵說明', scannerDoor: '裝訂室門',
  press: '手壓印刷機', fuseBox: '保險絲盒', machine: '雙迴路歸架機', socket: '保險絲插槽', controlDoor: '控制室門',
  records: '門禁與錄音紀錄', backup: '電子備援鎖', scale: '配重控制台', gate: '配重保護閘',
  brace: '彈簧門支架', insideLatch: '門的內扣', exit: '緊急出口', ...itemLabels,
};
const closeups = new Set(['editions', 'errata', 'box', 'index', 'drawers', 'press', 'fuseBox', 'records', 'backup', 'scale']);
const newState = () => ({
  photo: false, aligned: false, volume0: false, volume1: false, rack: false, cardA: false, cardB: false, staffDoor: false,
  serviceKey: false, testerSpent: false, cabinet: false, mirror: false, bar: false, cart: false, mounted: false, archiveDoor: false,
  printed: false, fuseBox: false, fuse: false, powered: false, controlDoor: false, backup: false, weightGate: false,
  braced: false, exitLatch: false, escaped: false, room: 0, traps: 0, pipes: [...initialPipes],
});

function load() {
  const state = newState();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    for (const key of Object.keys(state)) {
      if (typeof state[key] === 'boolean') state[key] = saved?.[key] === true;
    }
    const maxRoom = state.controlDoor ? 3 : state.archiveDoor ? 2 : state.staffDoor ? 1 : 0;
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
const photo = document.querySelector('#library-photo');
let state = load();
let selected = '';
let player = spawn(state.room);
let scene;
let dirty = true;
let hover = null;
const inspection = createInspection({
  state: () => state,
  change: changed,
  announce: report,
  onClose: () => scene.canvas.focus(),
});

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
  return !(item === 'serviceKey' && state.cabinet) && !(item === 'fuse' && state.powered) && !(item === 'mirror' && state.mounted) && !(item === 'bar' && state.braced);
}

function showInventory() {
  const items = Object.keys(itemLabels).filter(held);
  inventory.replaceChildren(...items.map((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiet';
    const icon = document.createElement('img');
    icon.src = `${import.meta.env.BASE_URL}library/${item}.png`;
    icon.alt = '';
    button.append(icon, `${index + 1} · ${itemLabels[item]}`);
    button.setAttribute('aria-pressed', String(selected === item));
    button.addEventListener('click', () => select(item));
    return button;
  }));
  if (!items.length) inventory.textContent = '空的';
}

function select(item) {
  if (!held(item)) return;
  selected = selected === item ? '' : item;
  photo.hidden = selected !== 'photo';
  if (!photo.hidden && !photo.getAttribute('src')) photo.src = scene.photo();
  report(selected === 'photo' ? '站到黃銅地標上，讓兩根柱子和照片重合，再對著書架比對。' : selected ? `手持${itemLabels[selected]}。靠近並選取你要使用的物件。` : '已將道具收回背包。');
  showInventory();
  scene.canvas.focus();
  dirty = true;
}

function collect(item) {
  if (state[item]) return;
  state[item] = true;
  report(`撿起${itemLabels[item]}，已放入背包。`);
}

function changed() {
  save();
  showInventory();
  dirty = true;
}

function useItem(item, missing, use) {
  if (selected !== item) {
    report(missing);
    return;
  }
  selected = '';
  use();
}

function turnPipe(index) {
  if (!state.powered) return report('歸架機沒有電。右下角的插槽空著。');
  if (state.controlDoor) return report('供壓與回流都已接通，閉館控制室已開門。');
  state.pipes[index] = (state.pipes[index] + 1) % 4;
  const { pressure, relief } = routes(state.pipes);
  if (pressure && relief) {
    state.controlDoor = true;
    report('橘色供壓和藍色回流同時接通。閉館控制室的門滑開了。');
  } else {
    report(`供壓（橘）：${pressure ? '接通' : '未出口'}。回流（藍）：${relief ? '接通' : '未出口'}。`);
  }
}

function alignRack() {
  if (!state.aligned) {
    if (selected !== 'photo') return report('牆上有兩根顏色不一樣的柱子。芮留下的照片或許能解釋這座書架的位置。');
    const yaw = Math.atan2(Math.sin(player.yaw), Math.cos(player.yaw));
    if (Math.hypot(player.x - photoSpot.x, player.z - photoSpot.z) > 0.41 || Math.abs(yaw) > 0.20 || Math.abs(player.pitch) > 0.22) return report('柱子還沒對齊。找地板上的黃銅記號，面向正前方的活動書架。');
    state.aligned = true;
    selected = '';
    photo.hidden = true;
    return report('照片裡兩柱之間明明有個壁龕。活動書架擋住了它；先取下架上的兩冊重書。');
  }
  if (!state.volume0 || !state.volume1) return report('滑軌卡在重物的壓扣下。先把兩冊重書移開。');
  if (!state.rack) {
    if (player.x > 2.10 && player.z < -2.40) return report('你擋住了滑軌。退到書架正前方再推。');
    state.rack = true;
    report('你把活動書架推到右邊，露出照片裡的壁龕。');
  }
}

function showEnding(focus = false) {
  ending.hidden = !state.escaped;
  if (focus) ending.querySelector('h2').focus();
}

function interact(hit) {
  if (!hit || state.escaped) return;
  const photoTarget = selected === 'photo' && (hit.id === 'rack' || hit.id.startsWith('volume'));
  if (hit.distance > reach && !photoTarget) return report('再走近一點。');
  const id = photoTarget ? 'rack' : hit.id;
  if (closeups.has(id)) {
    keys.clear();
    inspection.open(id);
    return;
  }
  if (id.startsWith('pipe')) turnPipe(Number(id.slice(4)));
  else if (Object.hasOwn(itemLabels, id)) {
    if (id === 'cardB' && !state.rack) return report('透明卡被書架擋住了。');
    collect(id);
  }
  else {
    switch (id) {
      case 'rack': alignRack(); break;
      case 'volume0':
      case 'volume1':
        state[id] = true;
        report('你把一冊重書放到旁邊，書架的滑軌輕了一些。');
        break;
      case 'tester':
        state.testerSpent = false;
        report('試鎖片已復位。可以重新試開抽屜。');
        break;
      case 'cabinet':
        if (state.cabinet) report('維修櫃已打開，裡面放著鏡片和撬桿。');
        else useItem('serviceKey', '維修櫃需要館員的維修鑰匙。', () => {
          state.cabinet = true;
          report('櫃門鬆開了，裡面有鏡片和長柄撬桿。');
        });
        break;
      case 'cart':
        if (player.x > 2.10 && Math.abs(player.z + 6.79) < 0.62) return report('先讓開黃色軌道，再推書車。');
        state.cart = true;
        report('書車擋住了紅色警報感應器。藍色開門感應器仍需要光線。');
        break;
      case 'mirrorMount':
        if (state.mounted) report('鏡片把藍光導向了開門感應器。');
        else useItem('mirror', '底座留著一個鏡片槽，可以把藍光反射到另一側。', () => {
          state.mounted = true;
          report('鏡片把藍光折向對面的感應器。');
        });
        break;
      case 'scanner': report('紅色感應器看到光束被人切斷就會報警；書車的遮板可阻斷它的視線。藍色感應器則必須持續收到反射光才能開門。'); break;
      case 'scannerDoor': report('裝訂室的門要藍光接通、紅色警報遮蔽後才會打開。'); break;
      case 'socket':
        if (state.powered) report('保險絲已裝好。');
        else useItem('fuse', '這是陶瓷保險絲的插槽。', () => {
          state.powered = true;
          report('機器通電了。轉動管片，同時接通橘色供壓和藍色回流。');
        });
        break;
      case 'machine':
        report('點擊管片旋轉。橘色：左上 → 右中；藍色：左中 → 右下。兩條路都要接通，才可以安全開門。'); break;
      case 'controlDoor': report('控制室的氣壓鎖要兩條迴路都通才能開啟。'); break;
      case 'gate': report('要先解除備援鎖，再讓配重在搬運中保持平衡。'); break;
      case 'exit': report('門有回彈彈簧。用長柄工具卡住低處的支架，再繞到門後轉內扣。'); break;
      case 'brace':
        if (state.braced) {
          if (!state.exitLatch && player.z < exitZ + 0.42) return report('先轉動門後的內扣再拔撬桿；現在拔掉，門會彈回來。');
          state.braced = false;
          report('你取回撬桿。');
        } else useItem('bar', '支架需要細長而結實的工具頂住。', () => {
          state.braced = true;
          report('撬桿卡住了彈簧門。穿過去轉動門後的內扣。');
        });
        break;
      case 'insideLatch':
        if (player.z >= exitZ || !state.braced) return report('必須先撐開門，再從另一側轉內扣。');
        state.exitLatch = true;
        report('門已固定在開啟位置。取回撬桿，再沿走廊向外走。');
        break;
    }
  }
  if (!state.archiveDoor && state.cart && state.mounted) {
    state.archiveDoor = true;
    report('藍光接通、警報已遮蔽。裝訂室的門開了。');
  }
  changed();
}

function showHint() {
  if (!state.cardA) return report('找閱覽桌的兩個版本和勘誤。先對照吊橋那篇，再照箱蓋指定的欄位順序。');
  if (!state.cardB) return report('在右邊撿起照片，站上黃銅地標比對書架。卸下兩冊重書後可把書架推開。');
  if (!state.staffDoor) return report('走近館藏庫門的索引盤，依缺口方向放兩張透明卡。');
  if (!state.cabinet) return report('館藏庫左側四個抽屜的標籤，只有一句是錯的。用找到的鑰匙開櫃。');
  if (!state.archiveDoor) return report('把右側書車推上黃線，再把維修櫃的鏡片裝到左側反射座。');
  if (!state.fuseBox) return report('印刷機會反轉左右次序。對照樣張排列字模，翻到反字面，再試印。');
  if (!state.powered) return report('把保險絲裝進歸架機右下的空槽。');
  if (!state.controlDoor) return report('橘線走上排、在右端轉下來。藍線從左中往下，穿過底排。');
  if (!state.backup) return report('兩份紀錄中閉館鐘是同一聲。把錄音時間校成門禁時間，再找哪筆開門後沒有關門聲。');
  if (!state.weightGate) return report('右盤先移走小配重，把藍色備用塊放上右盤，紅色定位塊才拿得起來。');
  if (!state.bar) return report('最後的彈簧門需要維修櫃裡的長柄撬桿。可以回頭去拿。');
  return report('把撬桿放進支架，走到另一邊轉內扣。記得從背面取回撬桿再離開。');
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
  if (state.escaped || inspection.active || !keys.size) return;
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
  if (player.z <= beamZ && oldZ > beamZ && !state.cart) {
    player = spawn(1);
    keys.clear();
    state.traps++;
    save();
    report('紅色警報把你逼回館藏庫入口。道具還在；留意右側書車和地上的黃線。');
  }
  if (player.z < -26.20 && state.exitLatch && !state.braced) {
    state.escaped = true;
    keys.clear();
    save();
    showEnding(true);
  }
  const room = partitions.filter((partition) => player.z < partition).length;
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
  const available = (hit) => hit && (hit.distance <= reach || (selected === 'photo' && (hit.id === 'rack' || hit.id.startsWith('volume'))));
  const inReach = available(target);
  scene.canvas.dataset.target = String(Boolean(available(cursor)));
  aim.hidden = !inReach || state.escaped;
  if (inReach) aim.textContent = labels[target.id] ?? '旋轉管片';
}

function reset() {
  if ((state.photo || state.cardA || state.traps || state.room) && !window.confirm('要清除圖書館的進度並重新開始嗎？')) return;
  state = newState();
  player = spawn(0);
  selected = '';
  photo.hidden = true;
  photo.removeAttribute('src');
  inspection.reset();
  keys.clear();
  save();
  report('你來圖書館赴約，卻沒見到芮。她把舊照片和勘誤留在了閱覽室。');
  document.querySelector('#library-location').textContent = roomNames[0];
  showInventory();
  showEnding();
  scene.canvas.focus();
  dirty = true;
}

async function start() {
  try {
    scene = await createLibraryWorld(viewport);
  } catch (error) {
    console.error(error);
    report('無法載入圖書館的 3D 場景。請重新整理，並確認瀏覽器支援 WebGL 2。');
    return;
  }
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
    } else if (!event.repeat && /^Digit[1-7]$/.test(event.code)) {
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
    if (dirty) {
      scene.place(player);
      scene.update(state, inspection.balance);
      refreshTarget();
      dirty = false;
    }
    requestAnimationFrame(frame);
  }
  frame(previous);
}

start();
