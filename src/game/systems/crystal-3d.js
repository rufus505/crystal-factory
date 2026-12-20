import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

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

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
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

  const loader = new GLTFLoader();
  loader.load('/models/blue-fantasy-crystal-ore.glb', (gltf) => {
    if (destroyed) {
      gltf.scene.traverse((object) => {
        if (object.isMesh) {
          object.geometry.dispose();
          object.material?.dispose?.();
        }
      });
      return;
    }

    gltf.scene.traverse((object) => {
      if (!object.isMesh) return;
      object.material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.28,
        metalness: 0.08,
        emissive: 0x073b9b,
        emissiveIntensity: 0.42,
      });
      object.castShadow = false;
      object.receiveShadow = false;
    });
    crystalGroup.add(gltf.scene);
    modelReady = true;
    setStage(currentStage);
  }, undefined, (error) => {
    console.error('Failed to load the 3D crystal model:', error);
    // Keep the original Phaser crystal visible if WebGL or the GLB asset fails.
    gameScene.crystalSprite?.setAlpha(1);
    overlay.remove();
    renderer.dispose();
  });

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
    frameId = window.requestAnimationFrame(animate);
    if (!modelReady || document.visibilityState === 'hidden') return;

    crystalGroup.rotation.z = Math.sin(now * 0.00042) * 0.035;
    crystalGroup.rotation.y = Math.sin(now * 0.00025) * 0.16;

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
    renderer.render(scene, camera);
  }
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
  return { pulse, setStage, destroy };
}
