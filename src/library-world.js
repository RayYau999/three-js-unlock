import * as THREE from 'three';

export const initialPipes = [0, 1, 1, 0, 1, 2, 1, 0, 1];
export const roomNames = ['閱覽室', '館藏庫', '裝訂室', '閉館控制室'];
export const partitions = [-3.5, -10.5, -17.5];
export const beamZ = -7.55;
export const exitZ = -24.48;
export const photoSpot = { x: 1.55, z: 1.60, yaw: 0, pitch: 0 };

const wood = '#62463a';
const edge = '#896348';
const brass = '#d7ac69';
const green = '#395e55';
const pipeTypes = ['line', 'line', 'bend', 'bend', 'line', 'bend', 'bend', 'line', 'line'];
const directionSteps = [[-1, 0], [0, 1], [1, 0], [0, -1]];

export function routes(pipes) {
  const ports = pipes.map((rotation, index) => (pipeTypes[index] === 'line' ? [0, 2] : [0, 1]).map((port) => (port + rotation) % 4));
  function trace(index, entry, outlet, lit) {
    if (!ports[index].includes(entry) || lit.has(index)) return false;
    lit.add(index);
    const exit = ports[index].find((port) => port !== entry);
    const [dy, dx] = directionSteps[exit];
    const row = Math.floor(index / 3) + dy;
    const column = index % 3 + dx;
    if (column === 3) return row === outlet;
    if (row < 0 || row > 2 || column < 0 || column > 2) return false;
    return trace(row * 3 + column, (exit + 2) % 4, outlet, lit);
  }
  const pressureTiles = new Set();
  const returnTiles = new Set();
  const pressure = trace(0, 3, 1, pressureTiles);
  const relief = trace(3, 3, 2, returnTiles);
  return { pressure, relief, pressureTiles, returnTiles };
}

function box(parent, size, position, color) {
  const object = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color, roughness: 0.65 }));
  object.position.set(...position);
  parent.add(object);
  return object;
}

function group(parent, position, target) {
  const object = new THREE.Group();
  object.position.set(...position);
  if (target) object.userData.target = target;
  parent.add(object);
  return object;
}

function plaque(parent, text, size, position, palette = ['#1b2b28', '#f7dca7']) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(512 * size[1] / size[0]);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = palette[1];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.round(canvas.height * 0.55)}px system-ui, sans-serif`;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width * 0.91);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ map: texture }));
  label.position.set(...position);
  parent.add(label);
  return label;
}

function furniture(world, x, z, width) {
  box(world, [width, 0.1, 0.91], [x, 0.82, z], edge);
  for (const dx of [-width / 2 + 0.08, width / 2 - 0.08]) {
    box(world, [0.09, 0.8, 0.75], [x + dx, 0.39, z], wood);
  }
  return { x, z, width, depth: 0.91 };
}

function bookshelf(world, x, z) {
  box(world, [0.44, 2.45, 2.35], [x, 1.24, z], wood);
  const direction = x < 0 ? 1 : -1;
  for (const level of [0.52, 1.10, 1.68, 2.26]) {
    box(world, [0.30, 0.07, 2.32], [x + direction * 0.30, level, z], edge);
    for (let index = 0; index < 9; index++) {
      const height = 0.23 + ((index * 7) % 5) * 0.041;
      const color = ['#577775', '#b58654', '#834a4b', '#a8a07d'][(index + Math.round(level * 4)) % 4];
      box(world, [0.21, height, 0.15], [x + direction * 0.31, level + 0.04 + height / 2, z - 0.95 + index * 0.24], color);
    }
  }
  return { x, z, width: 0.85, depth: 2.35 };
}

function doorway(world, z, id, label) {
  for (const x of [-2.27, 2.27]) box(world, [2.67, 3.2, 0.17], [x, 1.6, z], '#52635d');
  box(world, [1.87, 0.58, 0.19], [0, 2.94, z], '#52635d');
  plaque(world, label, [1.27, 0.29], [0, 2.86, z + 0.12]);
  const door = group(world, [0, 0, z], id);
  box(door, [1.86, 2.65, 0.16], [0, 1.325, 0], green);
  box(door, [1.52, 2.27, 0.04], [0, 1.34, 0.09], '#39514a');
  box(door, [0.18, 0.09, 0.11], [0.70, 1.08, 0.15], brass);
  return door;
}

function machine(world) {
  const unit = group(world, [-1.94, 1.38, -17.22], 'machine');
  box(unit, [1.78, 1.57, 0.18], [0, 0, 0], '#203631');
  plaque(unit, '自動歸架機 · 壓力循環', [1.54, 0.18], [0, 0.65, 0.101]);
  const tiles = Array.from({ length: 9 }, (_, index) => {
    const row = Math.floor(index / 3);
    const tile = group(unit, [(index % 3 - 1) * 0.35, (1 - row) * 0.35 - 0.06, 0.125], `pipe${index}`);
    box(tile, [0.335, 0.335, 0.07], [0, 0, 0], '#55756a');
    const face = group(tile, [0, 0, 0.05]);
    const pipe = box(face, [0.065, pipeTypes[index] === 'line' ? 0.35 : 0.19, 0.045], [0, pipeTypes[index] === 'line' ? 0 : 0.075, 0], brass);
    if (pipeTypes[index] === 'bend') {
      box(face, [0.19, 0.065, 0.045], [0.075, 0, 0], brass).material = pipe.material;
    }
    return { face, material: pipe.material };
  });
  const pressureInlet = box(unit, [0.29, 0.08, 0.09], [-0.66, 0.29, 0.15], '#cb774c');
  const reliefInlet = box(unit, [0.29, 0.08, 0.09], [-0.66, -0.06, 0.15], '#4c91c5');
  const pressureOutlet = box(unit, [0.29, 0.08, 0.09], [0.66, -0.06, 0.15], '#cb774c');
  const reliefOutlet = box(unit, [0.29, 0.08, 0.09], [0.66, -0.41, 0.15], '#4c91c5');
  const socket = group(unit, [0.68, -0.46, 0.11], 'socket');
  box(socket, [0.23, 0.21, 0.07], [0, 0, 0], '#141c19');
  const inserted = box(socket, [0.12, 0.09, 0.09], [0, 0, 0.06], '#eee1be');
  return (state) => {
    const { pressure, relief, pressureTiles, returnTiles } = routes(state.pipes);
    tiles.forEach(({ face, material }, index) => {
      face.rotation.z = -state.pipes[index] * Math.PI / 2;
      material.emissive.set(!state.powered ? '#000000' : pressureTiles.has(index) ? '#aa5331' : returnTiles.has(index) ? '#3180b2' : '#000000');
    });
    pressureInlet.material.emissive.set(state.powered ? '#aa5331' : '#000000');
    reliefInlet.material.emissive.set(state.powered ? '#3180b2' : '#000000');
    pressureOutlet.material.emissive.set(state.powered && pressure ? '#aa5331' : '#000000');
    reliefOutlet.material.emissive.set(state.powered && relief ? '#3180b2' : '#000000');
    inserted.visible = state.powered;
  };
}

export function createLibraryWorld(viewport) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  viewport.prepend(renderer.domElement);
  const world = new THREE.Scene();
  world.background = new THREE.Color('#172728');
  world.fog = new THREE.Fog('#182524', 5.5, 23);
  world.add(new THREE.HemisphereLight('#e4e6d3', '#3e5b54', 2.0));
  const camera = new THREE.PerspectiveCamera(57, 1, 0.045, 36);
  camera.rotation.order = 'YXZ';
  const colliders = [];

  box(world, [7.28, 0.13, 31], [0, -0.07, -12], '#4c4a3e');
  box(world, [7.28, 0.12, 31], [0, 3.26, -12], '#424d44');
  box(world, [7.28, 3.3, 0.15], [0, 1.65, 3.5], '#556f65');
  box(world, [7.28, 3.3, 0.15], [0, 1.65, -27.5], '#556f65');
  for (const x of [-3.62, 3.62]) box(world, [0.15, 3.3, 31], [x, 1.65, -12], '#556f65');
  for (const [index, z] of [0, -7, -14, -21, -25.9].entries()) {
    const lamp = new THREE.PointLight(index === 1 ? '#c1e9d8' : '#ffd69a', 18, 13);
    lamp.position.set(0, 2.85, z);
    world.add(lamp);
    box(world, [1.28, 0.07, 0.56], [0, 3.17, z], '#d6c28e').material.emissive.set('#876d43');
    const length = index === 4 ? 2.7 : 6.5;
    box(world, [1.75, 0.014, length], [0, 0.005, z], ['#633e3b', '#31544b', '#5a563d', '#474a59', '#51586a'][index]);
    for (const x of [-0.89, 0.89]) box(world, [0.045, 0.017, length], [x, 0.007, z], '#967753');
  }
  const doors = [doorway(world, partitions[0], 'index', '館 藏 庫'), doorway(world, partitions[1], 'scannerDoor', '裝 訂 室'), doorway(world, partitions[2], 'controlDoor', '閉館控制室')];
  const gate = doorway(world, -22.63, 'gate', '配重保護閘');
  const exitDoor = doorway(world, exitZ, 'exit', '緊急出口');
  const latch = panel('insideLatch', '內扣', [0.59, 1.23, exitZ - 0.19], [0.32, 0.24]);
  latch.rotation.y = Math.PI;
  const brace = panel('brace', '彈簧支架', [0.72, 0.52, exitZ + 0.15], [0.31, 0.16]);
  const backBrace = panel('brace', '支架背面', [0.72, 0.52, exitZ - 0.15], [0.31, 0.16]);
  backBrace.rotation.y = Math.PI;
  const bracedBar = box(world, [0.085, 0.72, 0.09], [0.68, 0.52, exitZ], brass);

  function panel(id, label, position, size = [0.56, 0.31], color = wood) {
    const object = group(world, position, id);
    box(object, [...size, 0.10], [0, 0, 0], color);
    plaque(object, label, [size[0] * 0.92, size[1] * 0.83], [0, 0, 0.053]);
    return object;
  }

  colliders.push(bookshelf(world, -3.19, -0.65), bookshelf(world, -3.19, -5.0), bookshelf(world, 3.19, -13.1));
  colliders.push(furniture(world, -1.65, 0.68, 1.58), furniture(world, -1.60, -13.76, 1.52));
  panel('editions', '《閉館誌》兩版本', [-1.85, 1.01, 0.63], [0.64, 0.23]);
  panel('errata', '手寫勘誤', [-1.29, 1.01, 0.69], [0.39, 0.23]);
  panel('box', '失 物 箱', [-2.30, 0.38, -1.82], [0.73, 0.55]);
  panel('photo', '芮留下的照片', [2.41, 1.15, 0.1]);
  panel('index', '透明卡索引', [-0.69, 1.2, -3.28], [0.42, 0.27]);
  const recess = panel('cardB', '藏卡壁龕', [1.55, 1.50, -3.36], [0.56, 0.44]);
  box(world, [0.17, 2.24, 0.23], [0.98, 1.17, -3.32], '#a98b63');
  box(world, [0.17, 2.24, 0.23], [2.12, 1.17, -3.32], '#a98b63');
  const spot = box(world, [0.39, 0.026, 0.39], [photoSpot.x, 0.022, photoSpot.z], brass);
  spot.rotation.y = Math.PI / 4;
  const rack = group(world, [1.55, 0, -2.91], 'rack');
  box(rack, [1.16, 2.17, 0.37], [0, 1.12, 0], green);
  for (const y of [0.55, 1.14, 1.71]) box(rack, [1.22, 0.075, 0.43], [0, y, 0.04], edge);
  plaque(rack, '活動架 · 卸重後再推', [1.07, 0.19], [0, 2.04, 0.197]);
  const volumes = [-0.28, 0.26].map((x, index) => {
    const book = group(rack, [x, 1.39, 0.196], `volume${index}`);
    box(book, [0.24, 0.43, 0.23], [0, 0, 0], index ? '#b67552' : '#9d4c47');
    plaque(book, index ? '下' : '上', [0.19, 0.26], [0, 0, 0.117]);
    return book;
  });

  panel('drawers', 'A · B · C · D  抽屜', [-1.69, 1.16, -5.73], [1.19, 0.53]);
  panel('tester', '試鎖片校正座', [-2.29, 1.14, -5.07]);
  panel('cabinet', '維 修 櫃', [1.83, 1.36, -5.68], [0.83, 0.98], green);
  const mirror = panel('mirror', '鏡片', [1.66, 0.83, -5.58], [0.28, 0.23]);
  const bar = panel('bar', '撬桿', [2.02, 0.87, -5.58], [0.15, 0.36]);
  const cart = group(world, [1.72, 0, -6.79], 'cart');
  box(cart, [0.71, 0.8, 0.55], [0, 0.47, 0], green);
  plaque(cart, '推 車', [0.43, 0.25], [0, 0.60, 0.282]);
  box(world, [1.40, 0.016, 0.55], [2.28, 0.014, -6.79], '#a48c54');
  const beam = box(world, [7.10, 0.035, 0.035], [0, 0.62, beamZ], '#fc735b');
  beam.material.emissive.set('#e93322');
  const reflected = box(world, [4.8, 0.024, 0.024], [0, 1.13, beamZ + 0.31], '#63b4ce');
  reflected.material.emissive.set('#2a777e');
  panel('mirrorMount', '藍光反射座', [-2.40, 1.13, beamZ + 0.31]);
  panel('scanner', '紅：警報／藍：開門', [2.60, 1.19, beamZ + 0.22], [0.85, 0.34]);

  panel('press', '手壓印刷機', [-1.60, 1.10, -13.79], [0.97, 0.49]);
  panel('fuseBox', '保險絲盒', [2.04, 1.07, -14.08], [0.70, 0.51]);
  const fuse = panel('fuse', '陶瓷保險絲', [2.04, 1.46, -14.04], [0.38, 0.17]);
  const updateMachine = machine(world);
  panel('records', '門禁／錄音紀錄', [-1.74, 1.34, -19.9], [0.97, 0.55]);
  panel('backup', '電子備援鎖', [1.72, 1.19, -21.72], [0.54, 0.32]);
  panel('scale', '配重控制台', [-1.75, 1.19, -21.72], [0.83, 0.34]);
  const trays = [-1.75, 1.72].map((x) => box(world, [0.88, 0.06, 0.72], [x, 0.06, -22.10], '#706d5a'));
  const scaleCrate = box(world, [0.48, 0.29, 0.47], [-1.75, 0.23, -22.10], wood);
  const weights = ['#b26849', '#c5ad7f', '#5192b0'].map((color, index) => box(world, [0.21, index === 1 ? 0.14 : 0.26, 0.24], [0, 0, 0], color));
  const weightPlaces = [[-1.75, 0.51, -22.10], [1.72, 0.24, -22.10], [-2.57, 0.35, -21.51], [0.68, 0.32, -22.64]];
  box(world, [0.30, 0.22, 0.36], [-2.57, 0.11, -21.51], wood);

  function blocked(x, z, state) {
    const radius = 0.23;
    if (Math.abs(x) > 3.48 - radius || z > 3.40 - radius || z < -27.36 + radius) return true;
    const walls = [...partitions, -22.63, exitZ];
    const open = [state.staffDoor, state.archiveDoor, state.controlDoor, state.weightGate, state.braced || state.exitLatch];
    if (walls.some((wall, index) => Math.abs(z - wall) < radius + 0.10 && (Math.abs(x) > 0.92 - radius || !open[index]))) return true;
    if (Math.abs(x - (state.rack ? 2.90 : 1.55)) < 0.60 + radius && Math.abs(z + 2.91) < 0.23 + radius) return true;
    if (Math.abs(x - (state.cart ? 2.82 : 1.72)) < 0.36 + radius && Math.abs(z + 6.79) < 0.28 + radius) return true;
    return colliders.some((object) => Math.abs(object.x - x) < object.width / 2 + radius && Math.abs(object.z - z) < object.depth / 2 + radius);
  }

  const ray = new THREE.Raycaster();
  const point = new THREE.Vector2();
  function hit(x, y) {
    point.set(x, y);
    ray.setFromCamera(point, camera);
    for (const intersection of ray.intersectObjects(world.children, true)) {
      let node = intersection.object;
      if (!node.visible) continue;
      while (node && node.visible && !node.userData.target) node = node.parent;
      if (node && !node.visible) continue;
      if (node) return { id: node.userData.target, distance: intersection.distance };
      return null;
    }
    return null;
  }

  function place(player) {
    camera.position.set(player.x, 1.56, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    world.updateMatrixWorld();
    camera.updateMatrixWorld();
  }

  return {
    canvas: renderer.domElement,
    blocked,
    hit,
    place,
    resize() {
      const { clientWidth: width, clientHeight: height } = viewport;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    photo() {
      const historical = camera.clone();
      historical.position.set(photoSpot.x, 1.56, photoSpot.z);
      historical.rotation.set(0, 0, 0);
      rack.visible = false;
      renderer.render(world, historical);
      const image = renderer.domElement.toDataURL();
      rack.visible = true;
      return image;
    },
    update(state, balance) {
      [state.staffDoor, state.archiveDoor, state.controlDoor].forEach((open, index) => { doors[index].position.x = open ? 1.90 : 0; });
      gate.position.x = state.weightGate ? 1.90 : 0;
      exitDoor.position.x = state.braced || state.exitLatch ? 1.90 : 0;
      bracedBar.visible = state.braced;
      brace.visible = state.backup;
      backBrace.visible = state.braced;
      recess.visible = !state.cardB;
      rack.position.x = state.rack ? 2.90 : 1.55;
      volumes[0].visible = !state.volume0;
      volumes[1].visible = !state.volume1;
      mirror.visible = state.cabinet && !state.mirror;
      bar.visible = state.cabinet && !state.bar;
      cart.position.x = state.cart ? 2.82 : 1.72;
      fuse.visible = state.fuseBox && !state.fuse;
      beam.visible = !state.cart;
      reflected.visible = state.mounted;
      trays.forEach((tray) => tray.material.emissive.set(state.weightGate ? '#28664c' : balance.armed ? '#6d571f' : '#000000'));
      scaleCrate.visible = state.weightGate || balance.boxPlaced;
      const positions = state.weightGate ? [3, 0, 1] : balance.locations;
      weights.forEach((weight, index) => {
        const location = positions[index];
        weight.visible = location !== -1;
        if (weight.visible) {
          const [x, y, z] = weightPlaces[location];
          weight.position.set(x + (location === 3 ? 0 : (index - 1) * 0.24), y, z);
        }
      });
      updateMachine(state);
      renderer.render(world, camera);
    },
  };
}
