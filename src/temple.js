import './style.css';
import './temple.css';
import { createTempleScene } from './temple-scene.js';

const tiles = [['☀', '日'], ['☾', '月'], ['≈', '浪'], ['❧', '葉'], ['◇', '鑽石']];
const route = [3, 1, 2];
const seals = ['黎明', '正午', '夜晚', '陰雲'];
const gateTargets = [1, 5, 3];
const storageKey = 'tidal-crown-save-v1';
const stages = [
  {
    title: '祖父的密碼箱',
    intro: '祖父留下的地圖把你帶進一座潮汐神廟。入口旁的箱子上有四個刻印，箱蓋還留著他的筆跡：「別讀牆上的順序，讀箱子的。」',
    hint: '箱蓋刻印決定先後順序。檢查牆面，數數每一種圖案出現了幾次。',
    note: '箱子打開了，裡面有一枚三角稜鏡和一顆紅色寶石。',
  },
  {
    title: '失光的祭壇',
    intro: '祭壇上有個空槽。牆上的警語被磨去了大半，只剩下「三面迎光」。',
    hint: '看凹槽的輪廓。試著把具有三角形底面的道具放上去。',
    note: '稜鏡接通了石燈的光路。銅板上畫著相鄰的燈會一起翻轉。',
  },
  {
    title: '四盞連動石燈',
    intro: '要開門，四盞燈必須同時亮起。按一顆開關，該燈和緊鄰的燈都會亮滅互換；兩端不相連。',
    hint: '先按最左邊的開關，再找一顆能把剩下三盞一起點亮的開關。',
    note: '光束在地板映出安全腳印：葉 → 月 → 浪。',
  },
  {
    title: '會翻面的石板',
    intro: '地板下傳來水聲。依照光束留下的腳印過橋；閃亮的石板並不一定安全。',
    hint: '石燈照出的順序是葉、月、浪。鑽石板上的亮光不是腳印。',
    note: '你走過翻板橋，看到古老天秤上刻著「八枚潮石」。',
  },
  {
    title: '不到岸的天秤',
    intro: '左盤有重八枚潮石的砝碼。右盤只有兩個槽位；找兩枚砝碼加起來剛好等重。',
    hint: '可用的砝碼是 2、3、5、7。只取兩枚，其中一枚是 5。',
    note: '天秤平衡後，密門露出一行字：外環黎明、中環正午、內環夜晚。',
  },
  {
    title: '三重日晷',
    intro: '將外、中、內三環依序對準「黎明、正午、夜晚」。轉外環會帶動中環；轉中環會帶動內環；內環可單獨轉動。',
    hint: '先把外環轉到黎明，再調中環到正午，最後單獨調整內環。',
    note: '日晷底部刻著：「潮后兩尖，從不戴寶石。」',
  },
  {
    title: '三頂王冠',
    intro: '三個石座上各擺著一頂王冠。祖父在地圖背面寫道：「戴錯王冠的人，只會聽到石座底下的水聲。」',
    hint: '日晷底部說真正的王冠有兩個尖角，而且沒有寶石。',
    note: '你取回真正的王冠。王冠內側刻著三道水閘的停針位置：2、6、4。',
  },
  {
    title: '潮汐逃生閘',
    intro: '取出王冠後，潮水湧進前廳。趁指針到達指定刻度時扣上閘栓。三道閘依序停在 2、6、4；也可以切換到逐格操作。',
    hint: '逐格模式可以用「前進一格」把指針移到指定刻度，再按「扣上閘栓」。扣錯只重試當前一道。',
    note: '三道閘栓依序扣上，石門升起。你帶著潮汐王冠回到地面。',
  },
];

const totalSteps = stages.length;
const emptyProgress = () => ({ step: 0, alarms: 0 });
const newPuzzle = () => ({
  item: '', lights: [false, true, false, false], path: [], wrongTile: null,
  weights: [], rings: [2, 0, 1], dial: 0, locks: 0,
  manual: matchMedia('(prefers-reduced-motion: reduce)').matches,
});

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Number.isInteger(saved?.step) && saved.step >= 0 && saved.step <= totalSteps) {
      return { step: saved.step, alarms: Number.isSafeInteger(saved.alarms) && saved.alarms >= 0 ? saved.alarms : 0 };
    }
  } catch {
    // A missing or unreadable save starts from the entrance.
  }
  return emptyProgress();
}

let progress = load();
let puzzle = newPuzzle();
let trap = false;
const viewport = document.querySelector('#temple-viewport');
const controls = document.querySelector('#temple-puzzle');
const heading = document.querySelector('#temple-heading');
const feedback = document.querySelector('#temple-feedback');
const hint = document.querySelector('#temple-hint');
const hintText = document.querySelector('#temple-hint-text');
let scene;
try {
  scene = createTempleScene(viewport);
  new ResizeObserver(() => {
    scene.resize();
    draw();
  }).observe(viewport);
} catch {
  viewport.hidden = true;
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(progress));
  } catch {
    // Storage is optional; the story can still be completed in this tab.
  }
}

function button(action, label, value = '', attributes = '') {
  return `<button type="button" data-action="${action}" data-value="${value}" ${attributes}>${label}</button>`;
}

function crown(points, jeweled) {
  const outline = points === 3 ? '6,28 5,5 18,16 29,3 40,16 53,5 52,28' : '6,28 5,5 29,16 53,5 52,28';
  return `<svg viewBox="0 0 58 34" aria-hidden="true"><polygon points="${outline}" fill="#c99e56" />${jeweled ? '<path d="M29 17l5 4-5 5-5-5z" fill="#9c3e32" />' : ''}</svg>`;
}

const stageControls = [
  () => `<details><summary>檢查牆面</summary><p class="stone-clue">浪　葉　日　浪　日　月　浪　葉　日　浪</p></details>
    <p>箱蓋刻印：日 → 月 → 浪 → 葉</p>
    <form><label for="temple-code">四位數密碼</label><input id="temple-code" name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required /><button type="submit">打開箱子</button></form>`,
  () => `<div class="temple-puzzle-row" aria-label="背包">${button('item', '三角稜鏡', 'prism', 'draggable="true" aria-pressed="false"')}${button('item', '紅色寶石', 'gem', 'draggable="true" aria-pressed="false"')}${button('socket', '放入三角凹槽', '', 'class="socket"')}</div><p>拖曳道具到凹槽，或先選取道具再點凹槽。</p>`,
  () => `<div class="temple-puzzle-row">${puzzle.lights.map((_, index) => button('lamp', `石燈 ${index + 1}`, index)).join('')}</div>${button('reset-lamps', '重設石燈')}`,
  () => `<p class="stone-clue">光束留下的腳印：❧ 葉 → ☾ 月 → ≈ 浪</p><div class="temple-puzzle-row">${tiles.map(([icon, text], index) => button('tile', `<span class="tile-icon" aria-hidden="true">${icon}</span>${text}`, index, 'class="tile"')).join('')}</div><p id="safe-tiles"></p>`,
  () => `<div class="temple-puzzle-row">${[2, 3, 5, 7].map((weight) => button('weight', `砝碼 ${weight}`, weight)).join('')}</div><div class="temple-puzzle-row">${button('weigh', '放上秤盤')}<output id="scale-readout"></output></div>`,
  () => `<div class="temple-puzzle-row">${['外環', '中環', '內環'].map((ring, index) => button('ring', ring, index)).join('')}</div>`,
  () => `<div class="temple-puzzle-row crowns">${[[2, true], [3, false], [2, false]].map(([points, jeweled], index) => {
    const label = String.fromCharCode(65 + index);
    return button('crown', `${crown(points, jeweled)}王冠 ${label}`, index, `class="crown-choice" aria-label="王冠 ${label}：${points} 個尖角、${jeweled ? '有' : '無'}寶石"`);
  }).join('')}</div>`,
  () => `<p id="gate-readout"></p><div class="dial-slots" aria-hidden="true">${Array.from({ length: 8 }, (_, index) => `<span>${index + 1}</span>`).join('')}</div><div class="temple-puzzle-row">${button('bolt', '扣上閘栓')}${button('mode', '切換逐格操作')}${button('advance', '前進一格', '', 'hidden')}</div>`,
];

function draw() {
  scene?.draw(progress.step, puzzle, trap);
}

function updateDial() {
  const target = gateTargets[puzzle.locks];
  controls.querySelectorAll('.dial-slots span').forEach((slot, index) => {
    slot.classList.toggle('target', index === target);
    slot.classList.toggle('current', index === puzzle.dial);
  });
  controls.querySelector('#gate-readout').textContent = `第 ${puzzle.locks + 1} 道閘 · 目標 ${target + 1} · 指針在 ${puzzle.dial + 1}`;
  actionButton('mode').textContent = puzzle.manual ? '恢復指針自動轉動' : '切換逐格操作';
  actionButton('advance').hidden = !puzzle.manual;
}

function actionButton(action) {
  return controls.querySelector(`[data-action="${action}"]`);
}

function setPressed(action, isPressed) {
  controls.querySelectorAll(`[data-action="${action}"]`).forEach((element) => {
    element.setAttribute('aria-pressed', isPressed(element.dataset.value));
  });
}

function sync() {
  switch (progress.step) {
    case 1:
      setPressed('item', (value) => puzzle.item === value);
      break;
    case 2:
      setPressed('lamp', (value) => puzzle.lights[Number(value)]);
      break;
    case 3:
      setPressed('tile', (value) => puzzle.path.includes(Number(value)));
      controls.querySelector('#safe-tiles').textContent = `已走過 ${puzzle.path.length} / ${route.length} 塊安全石板`;
      break;
    case 4:
      setPressed('weight', (value) => puzzle.weights.includes(Number(value)));
      controls.querySelector('#scale-readout').textContent = `已選 ${puzzle.weights.length} / 2 枚`;
      break;
    case 5:
      controls.querySelectorAll('[data-action="ring"]').forEach((element, index) => {
        element.textContent = `${['外環', '中環', '內環'][index]}：${seals[puzzle.rings[index]]}`;
      });
      break;
    case 7:
      updateDial();
      break;
  }
  draw();
}

function report(message, isTrap = false) {
  trap = isTrap;
  feedback.textContent = message;
  feedback.dataset.trap = String(isTrap);
  document.querySelector('#temple-alarms').textContent = `觸發陷阱：${progress.alarms} 次`;
}

function renderStage(moveFocus = false, message = '') {
  const { step } = progress;
  const stage = stages[step];
  document.querySelector('#temple-step').textContent = stage ? `第 ${step + 1} / ${totalSteps} 步` : `已完成 ${totalSteps} / ${totalSteps} 步`;
  heading.textContent = stage?.title ?? '你帶著潮汐王冠走出神廟';
  document.querySelector('#temple-description').textContent = stage?.intro ?? '清晨的光落在王冠上。你翻到祖父地圖的最後一頁，才看見一行小字：「最珍貴的是能走回來的人。」';
  controls.innerHTML = stageControls[step]?.() ?? '<a class="quiet" href="./">返回故事選單</a>';
  hint.hidden = !stage;
  hintText.textContent = '';
  document.querySelector('#temple-notebook').hidden = step === 0;
  document.querySelector('#temple-notes').replaceChildren(...stages.slice(0, step).map(({ note }) => {
    const entry = document.createElement('li');
    entry.textContent = note;
    return entry;
  }));
  report(message);
  sync();
  if (moveFocus) heading.focus();
}

function complete() {
  const { note } = stages[progress.step];
  progress.step++;
  puzzle = newPuzzle();
  save();
  renderStage(true, note);
}

function triggerTrap(message) {
  progress.alarms++;
  save();
  report(message, true);
  sync();
}

function insertItem() {
  if (puzzle.item === 'prism') return complete();
  if (puzzle.item === 'gem') {
    puzzle.item = '';
    return triggerTrap('紅寶石壓下了暗閂，祭壇噴出一陣水霧。寶石已退回背包。');
  }
  report('先從背包選一件道具。');
  sync();
}

controls.addEventListener('submit', (event) => {
  event.preventDefault();
  const code = event.target.elements.code;
  if (code.value === '3142') return complete();
  report('箱鎖沒有鬆動。再核對刻印的順序。');
  code.select();
});

controls.addEventListener('click', (event) => {
  const target = event.target.closest('button[data-action]');
  if (!target) return;
  const { action, value } = target.dataset;
  const index = Number(value);
  report('');
  switch (action) {
    case 'item':
      puzzle.item = value;
      break;
    case 'socket':
      return insertItem();
    case 'lamp':
      puzzle.lights = puzzle.lights.map((lit, lamp) => Math.abs(lamp - index) <= 1 ? !lit : lit);
      if (puzzle.lights.every(Boolean)) return complete();
      break;
    case 'reset-lamps':
      puzzle.lights = newPuzzle().lights;
      break;
    case 'tile':
      puzzle.wrongTile = null;
      if (index !== route[puzzle.path.length]) {
        puzzle.wrongTile = index;
        puzzle.path = [];
        return triggerTrap('石板向下翻開！你退回橋頭，得重新走過安全石板。');
      }
      puzzle.path.push(index);
      if (puzzle.path.length === route.length) return complete();
      break;
    case 'weight':
      if (puzzle.weights.includes(index)) puzzle.weights = puzzle.weights.filter((weight) => weight !== index);
      else if (puzzle.weights.length < 2) puzzle.weights.push(index);
      else report('右盤只有兩個槽位，先取下一枚砝碼。');
      break;
    case 'weigh':
      if (puzzle.weights.length !== 2) {
        report('還需要選滿兩枚砝碼。');
      } else {
        const total = puzzle.weights[0] + puzzle.weights[1];
        if (total === 8) return complete();
        if (total > 8) {
          puzzle.weights = [];
          return triggerTrap('秤盤太重，暗門吐出一股熱氣，砝碼滾回架子上。');
        }
        report('右盤太輕，石門沒有動。');
      }
      break;
    case 'ring':
      puzzle.rings[index] = (puzzle.rings[index] + 1) % seals.length;
      if (index < 2) puzzle.rings[index + 1] = (puzzle.rings[index + 1] + 1) % seals.length;
      if (puzzle.rings.every((seal, ring) => seal === ring)) return complete();
      break;
    case 'crown':
      if (index === 2) return complete();
      return triggerTrap('王冠一抬起，石座就開始漏水。你及時放回了贗品。');
    case 'mode':
      puzzle.manual = !puzzle.manual;
      break;
    case 'advance':
      puzzle.dial = (puzzle.dial + 1) % 8;
      break;
    case 'bolt':
      if (puzzle.dial !== gateTargets[puzzle.locks]) return triggerTrap('閘栓彈了回來！已鎖好的閘栓仍在原位，重試這一道。');
      puzzle.locks++;
      if (puzzle.locks === gateTargets.length) return complete();
      report('閘栓扣上了，換下一道。');
      break;
  }
  sync();
});

controls.addEventListener('dragstart', (event) => {
  const item = event.target.closest('[data-action="item"]');
  if (!item) return;
  event.dataTransfer.setData('application/x-temple-item', item.dataset.value);
  event.dataTransfer.effectAllowed = 'move';
});

controls.addEventListener('dragover', (event) => {
  if (event.target.closest('.socket') && event.dataTransfer.types.includes('application/x-temple-item')) event.preventDefault();
});

controls.addEventListener('drop', (event) => {
  if (!event.target.closest('.socket')) return;
  const value = event.dataTransfer.getData('application/x-temple-item');
  if (value !== 'prism' && value !== 'gem') return;
  event.preventDefault();
  puzzle.item = value;
  insertItem();
});

hint.addEventListener('click', () => { hintText.textContent = stages[progress.step].hint; });

document.querySelector('#temple-restart').addEventListener('click', () => {
  if ((progress.step || progress.alarms) && !window.confirm('要清除這個故事的進度並重新開始嗎？')) return;
  progress = emptyProgress();
  puzzle = newPuzzle();
  save();
  renderStage(true);
});

renderStage();
scene?.resize();
draw();
window.setInterval(() => {
  if (progress.step !== 7 || puzzle.manual || document.hidden) return;
  puzzle.dial = (puzzle.dial + 1) % 8;
  updateDial();
  draw();
}, 520);
