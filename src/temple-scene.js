import * as THREE from 'three';

const stone = '#646151';
const brass = '#bd9250';
const dark = '#344742';
const teal = '#69c5b2';
const marks = ['☀', '☾', '≈', '❧', '◇'];

function mesh(parent, geometry, color, x, y, z) {
  const object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.62 }));
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function box(parent, size, position, color) {
  return mesh(parent, new THREE.BoxGeometry(...size), color, ...position);
}

function ring(parent, radius, thickness, position, color) {
  return mesh(parent, new THREE.TorusGeometry(radius, thickness, 12, 48), color, ...position);
}

function glyph(parent, text, size, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f5da9f';
  ctx.font = '82px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 66);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const symbol = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  symbol.position.set(x, y, z);
  parent.add(symbol);
}

const showStages = [
  (group) => {
    box(group, [2.4, 0.82, 1.0], [0, 0.46, 0], '#554331');
    box(group, [2.5, 0.17, 1.06], [0, 0.95, 0], brass);
    for (const x of [-0.94, 0.94]) box(group, [0.12, 0.85, 0.04], [x, 0.45, 0.51], brass);
    box(group, [0.7, 0.26, 0.07], [0, 0.55, 0.54], dark);
    glyph(group, '⋯', 0.33, 0, 0.56, 0.59);
  },
  (group) => {
    box(group, [0.87, 0.9, 0.7], [0, 0.45, 0], stone);
    const socket = mesh(group, new THREE.TorusGeometry(0.35, 0.057, 12, 3), brass, 0, 1.27, 0);
    socket.rotation.z = Math.PI / 2;
    mesh(group, new THREE.ConeGeometry(0.29, 0.47, 3), teal, -1.02, 0.42, 0.2);
    mesh(group, new THREE.OctahedronGeometry(0.25), '#aa4d39', 1.02, 0.42, 0.2);
  },
  (group) => {
    box(group, [3.15, 1.36, 0.28], [0, 0.94, 0], dark);
    const lamps = Array.from({ length: 4 }, (_, index) => {
      const x = (index - 1.5) * 0.72;
      ring(group, 0.22, 0.052, [x, 1.08, 0.18], brass);
      const lamp = mesh(group, new THREE.SphereGeometry(0.18, 20, 12), teal, x, 1.08, 0.16);
      glyph(group, `${index + 1}`, 0.32, x, 0.58, 0.16);
      return lamp;
    });
    return ({ lights }) => lamps.forEach((lamp, index) => {
      lamp.material.emissive.set(lights[index] ? teal : '#000000');
      lamp.material.color.set(lights[index] ? teal : '#28332d');
    });
  },
  (group) => {
    const tiles = marks.map((mark, index) => {
      const x = (index - 2) * 0.69;
      const tile = box(group, [0.61, 0.12, 0.72], [x, 0.32, 0.18], stone);
      const label = new THREE.Group();
      label.position.set(x, 0.391, 0.18);
      label.rotation.x = -Math.PI / 2;
      glyph(label, mark, 0.49, 0, 0, 0);
      group.add(label);
      return tile;
    });
    return ({ path, wrongTile }) => tiles.forEach((tile, index) => {
      tile.material.color.set(wrongTile === index ? '#b54e3a' : path.includes(index) ? teal : stone);
    });
  },
  (group) => {
    box(group, [0.14, 1.45, 0.18], [0, 0.77, 0], brass);
    const beam = new THREE.Group();
    beam.position.y = 1.3;
    group.add(beam);
    box(beam, [2.45, 0.08, 0.22], [0, 0, 0], brass);
    for (const x of [-1.04, 1.04]) {
      box(beam, [0.04, 0.62, 0.04], [x, -0.3, 0], brass);
      box(beam, [0.62, 0.07, 0.59], [x, -0.62, 0], stone);
    }
    mesh(beam, new THREE.DodecahedronGeometry(0.24), dark, -1.04, -0.37, 0);
    const weights = [0, 1].map((index) => mesh(beam, new THREE.DodecahedronGeometry(0.17), teal, 0.93 + 0.25 * index, -0.39, 0));
    return ({ weights: selected }) => {
      beam.rotation.z = THREE.MathUtils.clamp((8 - selected.reduce((sum, weight) => sum + weight, 0)) * 0.038, -0.3, 0.3);
      weights.forEach((weight, index) => { weight.visible = index < selected.length; });
    };
  },
  (group) => {
    const wheels = [0.78, 0.52, 0.27].map((radius, index) => {
      const wheel = new THREE.Group();
      wheel.position.set(0, 1.04, 0.08 + index * 0.065);
      group.add(wheel);
      ring(wheel, radius, 0.06, [0, 0, 0], index === 1 ? teal : brass);
      for (let notch = 0; notch < 4; notch++) {
        const tick = box(wheel, [0.1, 0.14, 0.075], [0, 0, 0.05], notch === 0 ? '#f6df92' : dark);
        tick.position.set(radius * Math.sin(notch * Math.PI / 2), radius * Math.cos(notch * Math.PI / 2), 0.05);
      }
      return wheel;
    });
    box(group, [0.08, 0.19, 0.12], [0, 1.99, 0.14], '#f6df92');
    return ({ rings }) => wheels.forEach((wheel, index) => { wheel.rotation.z = -rings[index] * Math.PI / 2; });
  },
  (group) => {
    for (const [index, points, jewel] of [[0, 2, true], [1, 3, false], [2, 2, false]]) {
      const x = (index - 1) * 1.13;
      box(group, [0.82, 0.53, 0.74], [x, 0.26, 0], stone);
      ring(group, 0.31, 0.065, [x, 0.77, 0], brass).rotation.x = Math.PI / 2;
      for (let point = 0; point < points; point++) {
        mesh(group, new THREE.ConeGeometry(0.09, 0.31, 4), brass, x + (point - (points - 1) / 2) * 0.24, 0.96, 0.15);
      }
      if (jewel) mesh(group, new THREE.OctahedronGeometry(0.12), '#ee6348', x, 0.92, 0.23);
    }
  },
  (group) => {
    box(group, [2.4, 2.45, 0.28], [0, 1.24, -0.36], dark);
    for (const x of [-1.03, -0.52, 0, 0.52, 1.03]) box(group, [0.1, 2.28, 0.11], [x, 1.31, -0.16], stone);
    ring(group, 0.41, 0.06, [0, 1.0, 0.04], brass);
    const hand = new THREE.Group();
    hand.position.set(0, 1.0, 0.1);
    group.add(hand);
    box(hand, [0.05, 0.37, 0.07], [0, 0.18, 0], teal);
    const bolts = Array.from({ length: 3 }, (_, index) => box(group, [0.20, 0.09, 0.12], [(index - 1) * 0.36, 1.65, 0.04], dark));
    return ({ dial, locks }) => {
      hand.rotation.z = -dial * (2 * Math.PI / 8);
      bolts.forEach((bolt, index) => bolt.material.color.set(index < locks ? teal : '#4a3e34'));
    };
  },
  (group) => {
    box(group, [2.2, 2.5, 0.2], [0, 1.25, -0.3], '#384c41');
    box(group, [1.73, 2.12, 0.08], [0, 1.05, -0.15], teal).material.emissive.set('#2a695a');
    ring(group, 0.39, 0.065, [0, 1.28, 0], brass).rotation.x = Math.PI / 2;
    for (const x of [-0.25, 0.25]) mesh(group, new THREE.ConeGeometry(0.11, 0.37, 4), brass, x, 1.48, 0.13);
  },
];

export function createTempleScene(viewport) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  viewport.append(renderer.domElement);
  const world = new THREE.Scene();
  world.background = new THREE.Color('#192322');
  world.fog = new THREE.Fog('#192322', 7, 16);
  world.add(new THREE.HemisphereLight('#f5dfa4', '#335656', 2.2));
  const key = new THREE.PointLight('#ffd395', 29, 14);
  key.position.set(-2.2, 3.3, 1.5);
  const fill = new THREE.PointLight('#79e5d1', 18, 12);
  fill.position.set(3.2, 1.8, 0.5);
  world.add(key, fill);
  box(world, [14, 0.18, 12], [0, -0.09, 0], '#3e4c44');
  box(world, [12, 5, 0.3], [0, 2.5, -2.95], '#465249');
  for (const x of [-3, -2, -1, 0, 1, 2, 3]) {
    box(world, [0.97, 0.13, 3.2], [x, 0, 0.1], x % 2 ? '#4a564a' : '#515a4d');
  }
  for (const x of [-3.35, -2.45, 2.45, 3.35]) {
    box(world, [0.53, 4, 0.55], [x, 2, -1.8], stone);
    box(world, [0.7, 0.27, 0.72], [x, 0.23, -1.8], dark);
  }
  for (const x of [-1.55, 1.55]) glyph(world, '◇', 0.8, x, 1.85, -2.78);
  const scenes = showStages.map((build) => {
    const group = new THREE.Group();
    world.add(group);
    return { group, update: build(group) };
  });
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 32);
  camera.position.set(0.27, 2.68, 5.5);
  camera.lookAt(0, 0.92, 0);
  let visibleStage;

  return {
    resize() {
      const { clientWidth: width, clientHeight: height } = viewport;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    draw(step, puzzle, trap) {
      if (visibleStage !== step) {
        scenes.forEach(({ group }, index) => { group.visible = index === step; });
        visibleStage = step;
      }
      scenes[step].update?.(puzzle);
      key.color.set(trap ? '#fa7053' : '#ffd395');
      renderer.render(world, camera);
    },
  };
}
