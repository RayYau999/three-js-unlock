import * as THREE from 'three';

export const initialPipes = [1, 0, 0, 0, 0, 1, 1, 0, 2];
export const latchSymbols = ['☀', '☾', '★'];
export const roomNames = ['閱覽室', '館藏庫', '裝訂室'];
export const partitions = [-3.5, -10.5];
export const beamZ = -7.55;

const wood = '#62463a';
const edge = '#896348';
const brass = '#d7ac69';
const green = '#395e55';
const pipeTypes = ['bend', 'bend', 'line', 'line', 'bend', 'bend', 'bend', 'line', 'bend'];
const directionSteps = [[-1, 0], [0, 1], [1, 0], [0, -1]];

export function routes(pipes) {
  const ports = pipes.map((rotation, index) => (pipeTypes[index] === 'line' ? [0, 2] : [0, 1]).map((port) => (port + rotation) % 4));
  const lit = new Set();
  function trace(index, entry) {
    if (!ports[index].includes(entry) || lit.has(index)) return false;
    lit.add(index);
    const exit = ports[index].find((port) => port !== entry);
    const [dy, dx] = directionSteps[exit];
    const row = Math.floor(index / 3) + dy;
    const column = index % 3 + dx;
    if (row === 0 && column === 3) return true;
    if (row < 0 || row > 2 || column < 0 || column > 2) return false;
    return trace(row * 3 + column, (exit + 2) % 4);
  }
  return { complete: trace(3, 3), lit };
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
  const unit = group(world, [-1.94, 1.38, -10.22], 'machine');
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
  const inlet = box(unit, [0.29, 0.08, 0.09], [-0.66, -0.06, 0.15], '#cb774c');
  const outlet = box(unit, [0.29, 0.08, 0.09], [0.66, 0.29, 0.15], '#997b42');
  const socket = group(unit, [0.68, -0.46, 0.11], 'socket');
  box(socket, [0.23, 0.21, 0.07], [0, 0, 0], '#141c19');
  const inserted = box(socket, [0.12, 0.09, 0.09], [0, 0, 0.06], '#eee1be');
  return (state) => {
    const { lit } = routes(state.pipes);
    tiles.forEach(({ face, material }, index) => {
      face.rotation.z = -state.pipes[index] * Math.PI / 2;
      material.emissive.set(state.powered && lit.has(index) ? '#218366' : '#000000');
    });
    inlet.material.emissive.set(state.powered ? '#aa5331' : '#000000');
    outlet.material.emissive.set(state.archiveDoor ? '#42a777' : '#000000');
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

  box(world, [7.28, 0.13, 21.3], [0, -0.07, -7], '#4c4a3e');
  box(world, [7.28, 0.12, 21.3], [0, 3.26, -7], '#424d44');
  box(world, [7.28, 3.3, 0.15], [0, 1.65, 3.5], '#556f65');
  for (const x of [-3.62, 3.62]) box(world, [0.15, 3.3, 21.25], [x, 1.65, -7], '#556f65');
  for (const [index, z] of [0, -7, -14].entries()) {
    const lamp = new THREE.PointLight(index === 1 ? '#c1e9d8' : '#ffd69a', 18, 13);
    lamp.position.set(0, 2.85, z);
    world.add(lamp);
    box(world, [1.28, 0.07, 0.56], [0, 3.17, z], '#d6c28e').material.emissive.set('#876d43');
    box(world, [1.75, 0.014, 6.5], [0, 0.005, z], ['#633e3b', '#31544b', '#5a563d'][index]);
    for (const x of [-0.89, 0.89]) box(world, [0.045, 0.017, 6.5], [x, 0.007, z], '#967753');
  }
  const staffDoor = doorway(world, partitions[0], 'staffDoor', '館 藏 庫');
  const archiveDoor = doorway(world, partitions[1], 'archiveDoor', '裝 訂 室');
  const exitDoor = doorway(world, -17.48, 'exit', '緊 急 出 口');

  colliders.push(bookshelf(world, 3.19, -0.55), bookshelf(world, -3.19, -4.95), bookshelf(world, 3.19, -13.1));
  colliders.push(furniture(world, -1.56, 0.51, 1.27), furniture(world, 1.93, -5.51, 1.3));
  const book = group(world, [-1.56, 0.88, 0.52], 'book');
  box(book, [0.63, 0.09, 0.48], [0, 0.025, 0], '#794b46');
  const cover = group(book, [-0.31, 0.08, 0]);
  box(cover, [0.62, 0.035, 0.48], [0.31, 0, 0], '#a66254');
  const bookLabel = plaque(cover, '失物簿', [0.45, 0.23], [0.32, 0.019, 0.02]);
  bookLabel.rotation.x = -Math.PI / 2;
  const key = group(world, [-1.51, 1.001, 0.52], 'key');
  box(key, [0.26, 0.045, 0.07], [0.07, 0, 0], brass);
  box(key, [0.10, 0.048, 0.13], [-0.078, 0, 0], brass);
  box(key, [0.058, 0.045, 0.12], [0.15, 0, -0.03], brass);
  const message = group(world, [-1.44, 1.08, 0.11], 'message');
  box(message, [0.41, 0.25, 0.033], [0, 0, 0], '#f0d7a2');
  plaque(message, '給你', [0.27, 0.12], [0, 0.02, 0.019], ['#f0d7a2', '#4b3830']);

  const hammer = group(world, [1.95, 0.96, -5.51], 'hammer');
  box(hammer, [0.07, 0.075, 0.39], [0, 0, 0.06], '#c1814d');
  box(hammer, [0.26, 0.14, 0.16], [0, 0.03, -0.14], '#8eaba8');
  const crate = group(world, [-1.54, 0, -5.88], 'crate');
  colliders.push({ x: -1.54, z: -5.88, width: 0.75, depth: 0.61 });
  box(crate, [0.75, 0.48, 0.61], [0, 0.24, 0], wood);
  const lid = group(crate, [0, 0.49, -0.30]);
  box(lid, [0.82, 0.085, 0.64], [0, 0, 0.31], edge);
  box(lid, [0.12, 0.17, 0.05], [0.04, -0.07, 0.65], '#9b8b69');
  const fuse = group(world, [-1.48, 0.56, -5.82], 'fuse');
  box(fuse, [0.27, 0.11, 0.13], [0, 0, 0], '#f1deb2');
  for (const x of [-0.135, 0.135]) box(fuse, [0.047, 0.12, 0.15], [x, 0, 0], brass);

  const beam = box(world, [7.10, 0.035, 0.035], [0, 0.62, beamZ], '#fc735b');
  beam.material.emissive.set('#e93322');
  const safety = group(world, [-2.51, 1.25, beamZ + 0.32], 'safety');
  box(safety, [0.29, 0.37, 0.15], [0, 0, 0], '#383d37');
  const safetyHandle = box(safety, [0.12, 0.27, 0.12], [0, 0.025, 0.11], '#d1624f');
  plaque(safety, '光柵 / 手動解除', [0.67, 0.15], [0, 0.30, 0.10]);
  box(world, [0.13, 1.13, 0.16], [-2.51, 0.57, beamZ + 0.32], green);
  const updateMachine = machine(world);

  const bellows = group(world, [-1.65, 0.85, -15.68], 'bellows');
  colliders.push(furniture(world, -1.64, -15.73, 1.05));
  box(bellows, [0.64, 0.075, 0.39], [0, 0.02, 0], edge);
  const bladder = box(bellows, [0.49, 0.22, 0.34], [0, 0.14, 0], '#825348');
  const plunger = box(bellows, [0.62, 0.066, 0.40], [0, 0.28, 0.01], edge);
  box(bellows, [0.13, 0.12, 0.29], [0.05, 0.10, -0.22], brass);
  const dust = group(world, [-1.66, 1.59, -16.38], 'dust');
  box(dust, [1.05, 0.52, 0.14], [0, 0, 0], wood);
  const diagram = plaque(dust, '☾  →  ★  →  ☀', [0.92, 0.38], [0, 0, 0.085]);
  const coverDust = plaque(dust, '·· ·· ···', [0.92, 0.38], [0, 0, 0.095], ['#716b5d', '#a39c8b']);
  const latches = latchSymbols.map((symbol, index) => {
    const lever = group(world, [1.40 + index * 0.46, 1.22, -17.29], `latch${index}`);
    box(lever, [0.32, 0.55, 0.15], [0, 0.05, 0], '#464235');
    plaque(lever, symbol, [0.26, 0.20], [0, 0.19, 0.087]);
    return box(lever, [0.092, 0.22, 0.12], [0, -0.10, 0.105], brass);
  });

  function blocked(x, z, state) {
    const radius = 0.23;
    if (Math.abs(x) > 3.48 - radius || z > 3.40 - radius || z < -17.35 + radius) return true;
    if (partitions.some((wall, index) => Math.abs(z - wall) < radius + 0.10 && (Math.abs(x) > 0.92 - radius || !state[index ? 'archiveDoor' : 'staffDoor']))) return true;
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
    update(state, pumps, latchProgress, now) {
      staffDoor.position.x = state.staffDoor ? 1.90 : 0;
      archiveDoor.position.x = state.archiveDoor ? 1.90 : 0;
      exitDoor.position.x = state.escaped ? 1.90 : 0;
      cover.rotation.z = state.book ? 2.1 : 0;
      key.visible = state.book && !state.key;
      hammer.visible = !state.hammer;
      lid.rotation.x = state.crate ? -1.65 : 0;
      fuse.visible = state.crate && !state.fuse;
      beam.visible = !state.beamOff;
      safetyHandle.rotation.z = state.beamOff ? 1.3 : 0;
      updateMachine(state);
      const press = Math.max(0, 1 - (performance.now() - now) / 280);
      bladder.scale.y = 1 - press * 0.61;
      plunger.position.y = 0.28 - press * 0.14;
      coverDust.visible = !state.diagram;
      diagram.visible = state.diagram;
      coverDust.material.opacity = 1 - pumps * 0.14;
      coverDust.material.transparent = true;
      latches.forEach((lever, index) => { lever.rotation.z = state.exitReady || latchProgress.includes(index) ? 1.2 : 0; });
      renderer.render(world, camera);
    },
  };
}
