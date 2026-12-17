const indexDigits = '2516847930347061';
const cardACells = [1, 4, 6, 9, 10, 12, 14];
const cardBCells = [1, 3, 4, 7, 10, 13, 14].map((cell) => 15 - cell);
const indexCode = [1, 4, 10, 14].map((cell) => indexDigits[cell]).join('');
const stampIcons = ['●', '▲', '■', '◆'];
const stampDigits = ['2', '7', '4', '9'];
const weights = [4, 2, 4];
const weightNames = ['紅色定位塊（4）', '小配重（2）', '藍色備用塊（4）'];
const scalePlaces = ['左盤', '右盤', '架上', '閘門支架'];

const reading = {
  editions: ['《閉館誌》兩個版本', '<p><b>初版目錄</b>：12 頁〈橋下的郵車〉（吊橋圖）；18 頁〈借書票〉（圓印）。</p><p><b>新版 12 頁</b>〈借書票〉：借 3 ／ 還 9 ／ 存 5 ／ 閱 1。</p><p><b>新版 18 頁</b>〈橋下的郵車〉：存 0 ／ 閱 7 ／ 借 4 ／ 還 6。</p>'],
  errata: ['手寫勘誤', '<p>「失物箱用舊簿第 12 頁。新版把內容搬了家，認圖：那一頁有座吊橋。」</p><p>箱子的索引順序是：<strong>借 → 還 → 存 → 閱</strong>。</p>'],
  records: ['閉館紀錄', '<p>備援鎖取<strong>沒有重新關上的那次開門時間（門禁時鐘，HHMM）</strong>。兩份紀錄時鐘快慢不同；關門聲都在該次開門後一分鐘。</p><table class="library-index"><thead><tr><th>門禁（門邊時鐘）</th><th>錄音轉錄（錄音機時鐘）</th></tr></thead><tbody><tr><td>21:43 閉館鐘</td><td>21:40 同一聲閉館鐘</td></tr><tr><td>21:45 開門</td><td>21:43 關門聲</td></tr><tr><td>21:50 開門</td><td>21:48 關門聲</td></tr><tr><td>21:55 開門</td><td>到 22:00，沒有更多關門聲</td></tr></tbody></table>'],
};

function button(action, label, value = '', extra = '') {
  return `<button type="button" class="quiet" data-action="${action}" data-value="${value}" ${extra}>${label}</button>`;
}

function codeForm() {
  return '<form><label for="library-code">四位數</label><input id="library-code" name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required /><button class="quiet" type="submit">確認</button></form>';
}

function turnCells(cells, turns) {
  return cells.map((cell) => {
    for (let turn = 0; turn < turns; turn++) cell = (cell % 4) * 4 + 3 - Math.floor(cell / 4);
    return cell;
  });
}

export function createInspection({ state, change, announce, onClose }) {
  const dialog = document.querySelector('#library-inspect');
  const heading = document.querySelector('#library-inspect-title');
  const content = document.querySelector('#library-inspect-body');
  const feedback = document.querySelector('#library-inspect-status');
  let scene = '';
  let build = {};
  reset();

  function reset() {
    build = {
      cardA: 1, cardB: 0, indexReady: false,
      stamps: [0, 1, 2, 3], backward: [false, false, false, false], print: '',
      scale: [1, 1, 2], armed: false, boxPlaced: false, carried: null,
    };
  }

  function scaleTotals() {
    const total = (place, base) => build.scale.reduce((sum, location, index) => sum + (location === place ? weights[index] : 0), base);
    return [total(0, build.boxPlaced ? 4 : 0), total(1, 0)];
  }

  function indexTable() {
    const a = turnCells(cardACells, build.cardA);
    const b = turnCells(cardBCells, build.cardB);
    return `<table class="library-index" aria-label="索引格，由左到右，再往下一列"><tbody>${Array.from({ length: 4 }, (_, row) => `<tr>${Array.from({ length: 4 }, (_, col) => {
      const cell = row * 4 + col;
      const layer = a.includes(cell) ? b.includes(cell) ? 'both' : 'a' : b.includes(cell) ? 'b' : '';
      return `<td data-layer="${layer}" ${layer === 'both' ? 'aria-label="交疊：' + indexDigits[cell] + '"' : ''}>${layer === 'both' ? indexDigits[cell] : '·'}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
  }

  function view() {
    if (reading[scene]) return reading[scene];
    switch (scene) {
      case 'box': return ['失物箱', state().cardA ? '<p>箱子已打開，透明卡 A 在背包裡。</p>' : '<p>箱蓋寫著：依初版頁碼找到新版的同一篇，再照勘誤上的欄位順序取數。</p>' + codeForm()];
      case 'index':
        if (state().staffDoor) return ['透明卡索引', '<p>館藏庫已開鎖。</p>'];
        if (!state().cardA || !state().cardB) return ['透明卡索引', '<p>索引盤有兩個卡槽。A 槽缺口在左上，B 槽缺口在右下。先找齊兩張透明卡。</p>'];
        return ['透明卡索引', `<p>把 A 卡缺口放到<strong>左上</strong>，B 卡缺口放到<strong>右下</strong>。只讀兩張卡共同露出的格子，從上往下，每列從左到右。</p><div class="library-inspect-row">${button('card', `旋轉 A · 缺口${['左上', '右上', '右下', '左下'][build.cardA]}`, 'cardA')}${button('card', `旋轉 B · 缺口${['左上', '右上', '右下', '左下'][build.cardB]}`, 'cardB')}</div>${indexTable()}${build.indexReady ? codeForm() : '<p>卡片尚未對準盤面缺口。</p>'}`];
      case 'drawers': return ['四個抽屜', `<p>館員留言：「下面四張標籤，<strong>恰好一張說錯</strong>。」</p><ol type="A"><li>鑰匙在 B 或 C。</li><li>鑰匙不在 C。</li><li>鑰匙不在 A。</li><li>鑰匙在 A。</li></ol><div class="library-inspect-row">${state().serviceKey ? '已取出維修鑰匙。' : state().testerSpent ? '試鎖片已彈出，請到旁邊的校正座復位。' : ['A', 'B', 'C', 'D'].map((drawer) => button('drawer', `試開 ${drawer}`, drawer)).join('')}</div>`];
      case 'press': return ['手壓印刷機', `<p>試印樣張的圖案由左到右是 <strong>● ▲ ■ ◆</strong>。操作須知：紙上的順序與床板相反；裝字時，每枚數字的刻面都要<strong>反向</strong>，印下來才會正讀。</p><ol class="library-stamps">${build.stamps.map((stamp, index) => `<li><strong>${stampIcons[stamp]} <span style="display:inline-block;transform:${build.backward[stamp] ? 'scaleX(-1)' : 'none'}">${stampDigits[stamp]}</span></strong>${button('flip', build.backward[stamp] ? '反向' : '正向', stamp, `aria-label="翻轉${stampIcons[stamp]}字模，目前${build.backward[stamp] ? '反向' : '正向'}"`)}${index < 3 ? button('swap', '與右側交換', index, `aria-label="交換第 ${index + 1} 和第 ${index + 2} 枚字模"`) : ''}</li>`).join('')}</ol>${button('print', '壓下印刷桿')}<p>最近一次試印：<output>${build.print || '尚未試印'}</output></p>`];
      case 'fuseBox': return ['保險絲盒', state().fuseBox ? '<p>盒子已打開。</p>' : '<p>盒蓋寫著：「照合格樣張的印字取數。」</p>' + (state().printed ? codeForm() : '<p>先在手壓機上完成合格的試印。</p>')];
      case 'backup': return ['電子備援鎖', state().backup ? '<p>電子鎖已解除，還有配重保護閘。</p>' : '<p>輸入沒有重新關上的那次開門時間（門禁時鐘，HHMM）。</p>' + codeForm()];
      case 'scale': {
        const [left, right] = scaleTotals();
        return ['配重保護閘', state().weightGate ? '<p>紅色定位塊已撐住保護閘。可以通過了。</p>' : `<p>把左盤的運輸空盒扣上定位底座（底座重 4），再啟動保護閘。啟動後，兩盤在<strong>每次拿起或放下砝碼時</strong>都要保持在 4–8。最後把右盤的紅色定位塊移到閘門支架。</p><p>左盤：${left} ／ 右盤：${right} ／ ${build.armed ? '平衡監控已啟動' : '尚未啟動'}</p><ul>${weights.map((_, index) => `<li>${weightNames[index]}：${build.scale[index] === -1 ? '手持' : scalePlaces[build.scale[index]]} ${button('pickWeight', '拿起', index, build.carried !== null ? 'disabled' : '')}</li>`).join('')}</ul><div class="library-inspect-row">${build.boxPlaced ? '' : button('placeBox', '扣上空盒')}${build.armed ? '' : button('arm', '啟動保護閘')}${build.carried === null ? '' : scalePlaces.map((location, index) => button('placeWeight', `放到${location}`, index)).join('')}${button('resetScale', '重設配重')}</div>`];
      }
    }
  }

  function render(focus = false) {
    const active = content.contains(document.activeElement) ? document.activeElement.dataset : null;
    const [title, body] = view();
    heading.textContent = title;
    content.innerHTML = body;
    if (focus) heading.focus();
    else if (active?.action) {
      const next = [...content.querySelectorAll('button[data-action]:not(:disabled)')].find((candidate) => candidate.dataset.action === active.action && candidate.dataset.value === active.value);
      (next ?? content.querySelector('button:not(:disabled), input') ?? heading).focus();
    }
  }

  function open(id) {
    scene = id;
    feedback.textContent = '';
    dialog.showModal();
    render(true);
  }

  function finish(message) {
    dialog.close();
    announce(message);
    change();
  }

  function scaleSafety() {
    if (!build.armed || scaleTotals().every((weight) => weight >= 4 && weight <= 8)) return true;
    state().traps++;
    resetScale();
    feedback.textContent = '壓板失衡，機關把砝碼退回初始位置。需要先用其他砝碼接手受力。';
    change();
    return false;
  }

  function resetScale() {
    build.armed = false;
    build.boxPlaced = false;
    build.scale = [1, 1, 2];
    build.carried = null;
  }

  content.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = event.target.elements.code;
    const puzzles = {
      box: ['4607', 'cardA', '失物箱打開了。透明卡 A 已收進背包。'],
      index: [indexCode, 'staffDoor', '索引盤認出了兩張卡。館藏庫的門開了。'],
      fuseBox: ['2749', 'fuseBox', '保險絲盒打開了，伸手拿取保險絲。'],
      backup: ['2155', 'backup', '電子備援鎖已解除。下一道是配重保護閘。'],
    };
    const [answer, flag, message] = puzzles[scene];
    if (input.value !== answer) {
      feedback.textContent = '鎖沒有鬆動。再核對線索和讀取順序。';
      input.select();
      return;
    }
    state()[flag] = true;
    finish(message);
  });

  content.addEventListener('click', (event) => {
    const target = event.target.closest('button[data-action]');
    if (!target) return;
    const { action, value } = target.dataset;
    const number = Number(value);
    feedback.textContent = '';
    switch (action) {
      case 'card':
        build[value] = (build[value] + 1) % 4;
        build.indexReady = build.cardA === 0 && build.cardB === 2;
        break;
      case 'drawer':
        if (value === 'B') {
          state().serviceKey = true;
          return finish('B 抽屜裡有一把維修鑰匙，已收進背包。');
        }
        state().testerSpent = true;
        state().traps++;
        return finish('抽屜是空的。試鎖片彈了出來，可在旁邊的校正座復位。');
      case 'flip':
        build.backward[number] = !build.backward[number];
        break;
      case 'swap':
        [build.stamps[number], build.stamps[number + 1]] = [build.stamps[number + 1], build.stamps[number]];
        break;
      case 'print': {
        const printed = [...build.stamps].reverse();
        const correct = printed.every((stamp, index) => stamp === index && build.backward[stamp]);
        build.print = printed.map((stamp) => `${stampIcons[stamp]} ${build.backward[stamp] ? stampDigits[stamp] : '反字'}`).join('　');
        state().printed = state().printed || correct;
        feedback.textContent = correct ? '圖案順序與字面都和樣張一致。' : '這張和標準樣張不同：核對圖案順序和數字是否正讀。';
        change();
        break;
      }
      case 'placeBox':
        build.boxPlaced = true;
        change();
        break;
      case 'arm':
        if (!state().backup) feedback.textContent = '先用閉館紀錄解除電子備援鎖。';
        else if (scaleTotals().some((weight) => weight < 4 || weight > 8)) feedback.textContent = '兩盤都要在 4–8 之間才能啟動。';
        else build.armed = true;
        change();
        break;
      case 'pickWeight':
        if (!build.armed) {
          feedback.textContent = '先啟動保護閘，再搬動定位配重。';
          break;
        }
        build.carried = number;
        build.scale[number] = -1;
        scaleSafety();
        change();
        break;
      case 'placeWeight':
        if (number === 3 && (!build.armed || build.carried !== 0)) {
          feedback.textContent = '只有紅色定位塊能卡進支架，而且要在平衡監控啟動後放上去。';
          break;
        }
        build.scale[build.carried] = number;
        build.carried = null;
        if (scaleSafety() && number === 3) {
          state().weightGate = true;
          return finish('定位塊扣進支架。保護閘打開了，裡面還有一扇彈簧門。');
        }
        change();
        break;
      case 'resetScale':
        resetScale();
        change();
        break;
    }
    render();
  });

  document.querySelector('#library-inspect-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', onClose);
  return {
    open,
    reset,
    get active() { return dialog.open; },
    get balance() { return { locations: build.scale, boxPlaced: build.boxPlaced, armed: build.armed }; },
  };
}
