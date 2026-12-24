
import * as THREE from 'three';

const CRYSTAL_PALETTE = [0x062d91, 0x075acb, 0x0f96eb, 0x2dc3ff, 0x0a3c9f, 0x50d2ff];

function makeCrystalMesh(height, radius, center, lean = [0, 0], twist = 0) {
  const [cx, cy, cz] = center;
  const sides = 5;
  const levels = [[0, 0.72], [0.13, 1], [0.78, 0.84], [0.9, 0.62]];
  const vertices = [];

  for (const [zFactor, radiusFactor] of levels) {
    for (let side = 0; side < sides; side += 1) {
      const angle = (Math.PI * 2 * side) / sides + twist;
      const r = radius * radiusFactor;
      vertices.push([
        cx + lean[0] * zFactor * height + r * Math.cos(angle),
        cy + lean[1] * zFactor * height + r * Math.sin(angle),
        cz + zFactor * height,
      ]);
    }
  }
  vertices.push([cx + lean[0] * height, cy + lean[1] * height, cz + height]);

  const faces = [];
  for (let side = 1; side < sides - 1; side += 1) faces.push([0, side + 1, side]);
  for (let band = 0; band < levels.length - 1; band += 1) {
    const lower = band * sides;
    const upper = (band + 1) * sides;
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides;
      faces.push([lower + side, lower + next, upper + side]);
      faces.push([lower + next, upper + next, upper + side]);
    }
  }
  const top = (levels.length - 1) * sides;
  for (let side = 0; side < sides; side += 1) {
    faces.push([top + side, top + ((side + 1) % sides), vertices.length - 1]);
  }

  const positions = [];
  const colors = [];
  faces.forEach((face, faceIndex) => {
    const color = new THREE.Color(CRYSTAL_PALETTE[faceIndex % CRYSTAL_PALETTE.length]);
    face.forEach((vertexIndex) => {
      positions.push(...vertices[vertexIndex]);
      colors.push(color.r, color.g, color.b);
    });
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.08,
    emissive: 0x073b9b,
    emissiveIntensity: 0.42,
    flatShading: true,
  });
  return new THREE.Mesh(geometry, material);
}

function createCrystalCluster() {
  const cluster = new THREE.Group();

  const rockGeometry = new THREE.IcosahedronGeometry(1, 1);
  rockGeometry.scale(1.7, 1.05, 0.35);
  rockGeometry.translate(0, 0, 0.35);
  const rock = new THREE.Mesh(
    rockGeometry,
    new THREE.MeshStandardMaterial({
      color: 0x18365f,
      roughness: 0.88,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  cluster.add(rock);

  cluster.add(makeCrystalMesh(2.7, 0.53, [0, 0, 0.4], [-0.03, 0.02], 0.2));
  cluster.add(makeCrystalMesh(1.35, 0.35, [-0.78, 0, 0.38], [0.1, 0], 0.5));
  cluster.add(makeCrystalMesh(1.55, 0.38, [0.75, 0.03, 0.38], [-0.08, 0.01], -0.2));
  cluster.add(makeCrystalMesh(1.0, 0.27, [0.1, -0.7, 0.38], [0.02, 0.03], 0.7));

  return cluster;
}
const STAGE_TINTS = {
  blue: 0xffffff,
  cyan: 0x9cffff,
  purple: 0xd5b2ff,
  gold: 0xffd98a,
  crimson: 0xff9bb5,
};

export function createCrystal3D(gameScene) {
  const host = document.querySelector('#game-root');
  if (!host) return null;

  const overlay = document.createElement('div');
  overlay.className = 'crystal-3d-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  host.append(overlay);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
  } catch (error) {
    console.warn('WebGL is unavailable; using the original crystal renderer.', error);
    overlay.remove();
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.domElement.className = 'crystal-3d-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  overlay.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-4.0, 4.0, 2.6, -2.6, 0.1, 30);
  camera.position.set(3.1, 2.5, 7);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.HemisphereLight(0xb9e7ff, 0x07152e, 2.0));
  scene.add(new THREE.AmbientLight(0x5a8dce, 0.8));

  const keyLight = new THREE.DirectionalLight(0xd7f4ff, 3.2);
  keyLight.position.set(-3, 5, 5);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x168cff, 18, 8);
  rimLight.position.set(2.4, 0.8, 2.5);
  scene.add(rimLight);

  const crystalGroup = new THREE.Group();
  crystalGroup.rotation.x = -Math.PI / 2;
  crystalGroup.scale.setScalar(0.42);
  crystalGroup.position.y = -0.54;
  scene.add(crystalGroup);

  let currentStage = 'blue';
  let pulseStartedAt = 0;
  let pulseStrength = 0;
  let frameId = 0;
  let destroyed = false;
  let modelReady = false;

  crystalGroup.add(createCrystalCluster());
  modelReady = true;
  setStage(currentStage);

  function setStage(stageKey) {
    currentStage = stageKey;
    const tint = STAGE_TINTS[stageKey] ?? STAGE_TINTS.blue;
    crystalGroup.traverse((object) => {
      if (!object.isMesh || !object.material?.color) return;
      object.material.color.setHex(tint);
      object.material.emissive.setHex(stageKey === 'blue' ? 0x073b9b : tint);
    });
  }

  function resize() {
    if (destroyed) return;
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    const aspect = width / height;
    const viewHeight = 5.2;
    camera.left = -(viewHeight * aspect) / 2;
    camera.right = (viewHeight * aspect) / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  const resizeObserver = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(resize)
    : null;
  resizeObserver?.observe(host);
  if (!resizeObserver) window.addEventListener('resize', resize);
  resize();

  function animate(now) {
    if (destroyed) return;
    frameId = 0;
    if (document.visibilityState === 'hidden') return;
    frameId = window.requestAnimationFrame(animate);
    if (!modelReady) return;

    const perf = window.__CF_PERF_DIAGNOSTICS__?.three;
    const startedAt = perf ? performance.now() : 0;
    if (perf) {
      const previous = perf.previousFrameTime;
      if (previous != null) {
        const gapMs = now - previous;
        if (gapMs >= 50 && perf.frameGaps.length < 100) {
          perf.frameGaps.push({
            time: Number(now.toFixed(2)),
            gapMs: Number(gapMs.toFixed(2)),
          });
        }
      }
      perf.previousFrameTime = now;
    }

    // Rotate continuously around the vertical axis instead of rocking
    // back and forth like a pendulum. One full turn takes about 35 seconds.
    crystalGroup.rotation.z = now * 0.00018;

    if (pulseStrength > 0) {
      const elapsed = now - pulseStartedAt;
      const progress = Math.min(1, elapsed / 260);
      const bounce = Math.sin(progress * Math.PI) * pulseStrength;
      crystalGroup.scale.setScalar(0.42 * (1 + bounce));
      if (progress >= 1) pulseStrength = 0;
    } else {
      crystalGroup.scale.setScalar(0.42);
    }

    rimLight.intensity = 15 + (Math.sin(now * 0.0012) + 1) * 2.5;
    const renderStartedAt = perf ? performance.now() : 0;
    renderer.render(scene, camera);
    if (perf) {
      const duration = performance.now() - startedAt;
      const renderDuration = performance.now() - renderStartedAt;
      perf.count += 1;
      perf.totalMs += duration;
      perf.maxMs = Math.max(perf.maxMs, duration);
      if (perf.samples.length < 200) perf.samples.push(Number(duration.toFixed(2)));
      perf.lastRenderMs = Number(renderDuration.toFixed(2));
      perf.lastFrameTime = Number(now.toFixed(2));
    }
  }
  function handleVisibilityChange() {
    if (!destroyed && document.visibilityState === 'visible' && !frameId) {
      frameId = window.requestAnimationFrame(animate);
    }
  }
  document.addEventListener('visibilitychange', handleVisibilityChange);
  frameId = window.requestAnimationFrame(animate);

  function pulse() {
    pulseStartedAt = performance.now();
    pulseStrength = 0.13;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    window.cancelAnimationFrame(frameId);
    resizeObserver?.disconnect();
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    if (!resizeObserver) window.removeEventListener('resize', resize);
    crystalGroup.traverse((object) => {
      if (!object.isMesh) return;
      object.geometry.dispose();
      object.material?.dispose?.();
    });
    renderer.dispose();
    overlay.remove();
  }

  gameScene.events.once('shutdown', destroy);
  function setVisible(visible) {
    overlay.style.visibility = visible ? 'visible' : 'hidden';
  }

  return { pulse, setStage, setVisible, destroy };
}
