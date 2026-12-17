import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const views = {
  board: { label: '公告板', eye: [-1.22, 1.94, 0.05], target: [-1.28, 1.96, -2.72] },
  mirror: { label: '鏡子', eye: [0.71, 2.03, -0.5], target: [0.84, 1.92, 2.76] },
  panel: { label: '樓層面板', eye: [1.01, 1.93, 0.03], target: [1.23, 1.91, -2.72] },
  monitor: { label: '監控螢幕', eye: [-0.75, 1.79, 0.24], target: [-0.83, 1.74, -2.72] },
  exit: { label: '逃生門', eye: [0.92, 1.66, 0.27], target: [0.94, 1.64, -2.72] },
};

function box(parent, width, height, depth, x, y, z, color, metalness = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.62 }),
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function graphic(parent, width, height, position, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(512 * height / width);
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture }));
  mesh.position.set(...position);
  parent.add(mesh);
  const update = (frame) => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    draw(context, canvas.width, canvas.height, frame);
    texture.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}

function sign(parent, size, position, background, ink, lines) {
  return graphic(parent, ...size, position, (ctx, width, height) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    const step = height / (lines.length + 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    lines.forEach((text, index) => {
      ctx.font = `700 ${Math.min(step * 0.66, 96)}px system-ui, sans-serif`;
      ctx.fillText(text, width / 2, (index + 1) * step, width * 0.9);
    });
  }).mesh;
}

function lightRoom(scene, wall, floor) {
  scene.background = new THREE.Color('#101719');
  scene.add(new THREE.HemisphereLight('#e1f3ff', '#534433', 2.2));
  const key = new THREE.PointLight('#ffe3ae', 19, 9);
  key.position.set(0, 2.85, 0);
  scene.add(key);
  box(scene, 5, 0.16, 5.6, 0, -0.08, 0, floor);
  box(scene, 5, 0.16, 5.6, 0, 3.26, 0, wall);
  box(scene, 5, 3.2, 0.12, 0, 1.6, -2.8, wall);
  box(scene, 5, 3.2, 0.12, 0, 1.6, 2.8, wall);
  for (const x of [-2.5, 2.5]) {
    box(scene, 0.12, 3.2, 5.6, x, 1.6, 0, wall);
    box(scene, 0.13, 0.1, 5.6, x, 0.22, 0, '#303b3e', 0.42);
  }
  box(scene, 1.5, 0.05, 0.35, 0, 3.15, 0, '#ffdda1');
}

function elevatorRoom(camera) {
  const scene = new THREE.Scene();
  lightRoom(scene, '#57605d', '#262f31');
  for (const x of [-0.43, 0.43]) {
    box(scene, 0.85, 2.55, 0.12, x, 1.28, -2.68, '#343f41', 0.5);
    box(scene, 0.03, 2.58, 0.15, x * 2.1, 1.29, -2.65, '#8a8e7c', 0.52);
  }
  sign(scene, [0.54, 0.23], [0, 2.77, -2.669], '#181d1c', '#ffc575', ['7  ·  9']);

  box(scene, 1.32, 1.09, 0.07, -1.51, 2.01, -2.68, '#2b312d');
  box(scene, 1.22, 0.99, 0.02, -1.51, 2.01, -2.636, '#8f7658');
  const boardPosition = [-1.48, 2.03, -2.60];
  sign(scene, [0.62, 0.37], boardPosition, '#e2c99e', '#352922', ['住戶留存', '送到 8 樓']);
  const notice = sign(scene, [0.84, 0.54], [-1.48, 2.05, -2.585], '#c8c9b2', '#393d36', ['維修告示', '18:00 暫停使用']);
  sign(scene, [0.38, 0.13], [-1.77, 2.42, -2.60], '#252c29', '#e1cba5', ['住 戶 公 告']);

  box(scene, 0.56, 1.48, 0.08, 1.52, 1.99, -2.68, '#242a29', 0.35);
  sign(scene, [0.37, 0.20], [1.52, 2.57, -2.625], '#111918', '#ffbc68', ['7 ↑']);
  for (const [label, y] of [['9', 2.27], ['8', 1.99], ['7', 1.71], ['6', 1.43]]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.109, 32), new THREE.MeshStandardMaterial({ color: '#b3ad94', roughness: 0.42 }));
    disc.position.set(1.52, y, -2.631);
    scene.add(disc);
    const { mesh: number } = graphic(scene, 0.21, 0.21, [1.52, y, -2.626], (ctx, width, height) => {
      ctx.fillStyle = '#17221c';
      ctx.font = '900 390px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, width / 2, height / 2);
    });
    number.material.transparent = true;
    if (label === '8') number.layers.set(1);
  }

  box(scene, 1.81, 1.42, 0.05, 1.13, 2.02, 2.701, '#272e2e', 0.6);
  const mirror = new Reflector(new THREE.PlaneGeometry(1.71, 1.32), { color: '#bfd2cc', textureWidth: 768, textureHeight: 640 });
  mirror.position.set(1.13, 2.02, 2.668);
  mirror.rotation.y = Math.PI;
  mirror.getReflectionCamera(camera).layers.enable(1);
  scene.add(mirror);

  const cart = new THREE.Group();
  cart.position.set(1.10, 0, 2.30);
  scene.add(cart);
  box(cart, 0.94, 0.18, 0.49, 0, 0.25, 0, '#1b282b');
  box(cart, 0.88, 1.71, 0.2, 0, 1.33, 0.04, '#405951');
  sign(cart, [0.58, 0.20], [0, 1.79, -0.065], '#c5ab6a', '#2c2b21', ['清潔用品']).rotation.y = Math.PI;
  for (const x of [-0.38, 0.38]) {
    box(cart, 0.05, 1.95, 0.05, x, 1.27, -0.09, '#9e9c85', 0.5);
    box(cart, 0.14, 0.15, 0.15, x, 0.085, 0, '#192225');
  }
  box(cart, 0.82, 0.05, 0.05, 0, 2.27, -0.09, '#b8af92', 0.45);
  return { scene, cart, notice };
}

function surveillance(ctx, width, height, seconds) {
  ctx.fillStyle = '#0c211f';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'left';
  ctx.font = '23px monospace';
  ctx.fillStyle = '#a0cab1';
  ctx.fillText(seconds ? '● REC  /  CAM 08' : '▶  CAM 08', 26, 40);
  if (!seconds) return;

  const turn = Math.min(1, Math.max(0, (seconds - 2) / 1.2));
  const personX = 105 + Math.min(seconds / 2, 1) * 112;
  ctx.fillText(`23:48:0${Math.floor(seconds)}`, width - 146, 40);
  ctx.strokeStyle = '#678e7b';
  ctx.lineWidth = 3;
  ctx.strokeRect(292, 63, 135, height - 90);
  ctx.beginPath();
  ctx.arc(personX, 107, 17, 0, Math.PI * 2);
  ctx.moveTo(personX, 126);
  ctx.lineTo(personX, 189);
  ctx.lineTo(personX - 18, 221);
  ctx.moveTo(personX, 189);
  ctx.lineTo(personX + 18, 221);
  ctx.moveTo(personX, 142);
  ctx.lineTo(Math.min(personX + 110, 329), 153);
  ctx.stroke();
  ctx.translate(333, 153);
  ctx.rotate(turn * Math.PI / 2);
  ctx.fillStyle = '#fae8a4';
  ctx.fillRect(-6, -26, 12, 52);
  ctx.resetTransform();
}

function securityRoom() {
  const scene = new THREE.Scene();
  lightRoom(scene, '#3a4d47', '#242e31');
  box(scene, 1.85, 0.14, 0.83, -1.11, 1.04, -2.32, '#394240');
  box(scene, 1.52, 0.91, 0.16, -0.86, 1.83, -2.59, '#192323');
  const recording = graphic(scene, 1.35, 0.69, [-0.86, 1.86, -2.501], surveillance);
  sign(scene, [0.53, 0.12], [-0.86, 2.40, -2.704], '#1d2927', '#acc6b5', ['監 控 室']);

  const door = box(scene, 0.98, 2.32, 0.12, 1.15, 1.16, -2.66, '#394644', 0.52);
  sign(scene, [0.62, 0.18], [1.15, 2.55, -2.697], '#172720', '#b6e4a5', ['逃 生 出 口']);
  box(scene, 0.3, 0.3, 0.09, 0.85, 1.42, -2.547, '#252f2c', 0.4);
  const latch = box(scene, 0.065, 0.23, 0.08, 0.85, 1.42, -2.469, '#facc7d', 0.35);
  return { scene, recording, door, latch };
}

export function createScene(viewport) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  viewport.prepend(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 30);
  const elevator = elevatorRoom(camera);
  const security = securityRoom();

  return {
    resize() {
      const { clientWidth: width, clientHeight: height } = viewport;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = Math.max(42, THREE.MathUtils.radToDeg(2 * Math.atan(0.54 / camera.aspect)));
      camera.updateProjectionMatrix();
    },
    render(view, state, drag, playback) {
      const { eye, target } = views[view];
      camera.position.set(...eye);
      camera.lookAt(...target);
      elevator.notice.position.x = -1.48 - (state.receipt ? 0.55 : drag.notice * 0.55);
      elevator.notice.rotation.z = (state.receipt ? 1 : drag.notice) * 0.16;
      elevator.cart.position.x = 1.10 - (state.mirror ? 1.75 : drag.cart * 1.75);
      security.latch.rotation.z = (state.escaped ? 1 : drag.latch) * Math.PI / 2;
      security.door.position.x = state.escaped ? 2.08 : 1.15;
      security.recording.update(playback);
      renderer.render(state.floor ? security.scene : elevator.scene, camera);
    },
    project(point) {
      const position = new THREE.Vector3(...point).project(camera);
      return [(position.x + 1) / 2, (1 - position.y) / 2];
    },
  };
}
