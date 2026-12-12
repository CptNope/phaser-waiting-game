import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { LAYER_ORDER, findVariant } from '../data/characterGenerator.js';

const DIRECTIONS = ['right', 'up', 'left', 'down'];

export function appearanceKey(appearance) {
  const { kid, body, eyes, outfit, hairstyle, accessory } = appearance;
  return `gen_${kid ? 'k' : 'a'}_${body}_${eyes}_${outfit}_${hairstyle}_${accessory || 'x'}`;
}

export function layerTexKey(path) {
  return 'genlayer_' + path.replace(/[^a-zA-Z0-9]/g, '_');
}

/** The manifest entries (with .path) a custom appearance is built from. */
export function collectLayers(appearance) {
  return LAYER_ORDER
    .map(cat => findVariant(cat, appearance.kid, appearance[cat]))
    .filter(Boolean);
}

/** Every {key, path} generator layer file referenced by a list of appearances, deduped. */
export function collectLayerFiles(appearances) {
  const byKey = new Map();
  for (const appearance of appearances) {
    for (const v of collectLayers(appearance)) byKey.set(layerTexKey(v.path), v.path);
  }
  return Array.from(byKey, ([key, path]) => ({ key, path }));
}

/** Async: load whichever of the given layer files aren't already in scene.textures. */
export function preloadLayerFiles(scene, files) {
  const unique = new Map(files.map(file => [file.key, file]));
  const toLoad = [...unique.values()].filter(f => !scene.textures.exists(f.key));
  if (toLoad.length === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    for (const f of toLoad) scene.load.image(f.key, f.path);
    scene.load.once(Phaser.Loader.Events.COMPLETE, resolve);
    scene.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, (file) => reject(new Error(`Failed to load layer: ${file.key}`)));
    scene.load.start();
  });
}

export function layerFrame(row, pose) {
  return row + '_' + pose;
}

export function registerLayerFrames(tex, row) {
  if (tex.has(layerFrame(row, 'idle_down'))) return;
  for (const [i, direction] of DIRECTIONS.entries()) {
    tex.add(layerFrame(row, 'idle_' + direction), 0, i * 48, row * 96, 48, 96);
    tex.add(layerFrame(row, 'sit_' + direction), 0, (i + 4) * 48, row * 96, 48, 96);
  }
}

function bakePose(scene, layers, key, pose) {
  const rt = scene.make.renderTexture({ width: 192, height: 96 }, false);
  for (const [i, direction] of DIRECTIONS.entries()) {
    for (const layer of layers) {
      const frame = layerFrame(layer.row, pose + '_' + direction);
      const stamp = new Phaser.GameObjects.Image(scene, 0, 0, layerTexKey(layer.path), frame).setOrigin(0, 0);
      rt.draw(stamp, i * 48, 0);
      stamp.destroy();
    }
  }
  rt.saveTexture(key);
  const tex = scene.textures.get(key);
  for (let i = 0; i < 4; i++) tex.add(i, 0, i * 48, 0, 48, 96);
  rt.destroy();
}

/**
 * Synchronous: composite an appearance into {idle, sit} texture keys.
 * Requires every referenced layer file to already be in scene.textures
 * (via preloadLayerFiles) — throws otherwise.
 */
export function bakeAppearanceTextures(scene, appearance) {
  const key = appearanceKey(appearance);
  const idle = key + '_idle', sit = key + '_sit';
  if (scene.textures.exists(idle) && scene.textures.exists(sit)) return { idle, sit };
  const variants = collectLayers(appearance);
  for (const layer of variants) {
    const textureKey = layerTexKey(layer.path);
    if (!scene.textures.exists(textureKey)) throw new Error('Appearance layer not loaded: ' + layer.path);
    registerLayerFrames(scene.textures.get(textureKey), layer.row);
  }
  if (!scene.textures.exists(idle)) bakePose(scene, variants, idle, 'idle');
  if (!scene.textures.exists(sit)) bakePose(scene, variants, sit, 'sit');
  return { idle, sit };
}

/** Async convenience: load layer files (if needed) then bake. For editor/UI use. */
export async function ensureAppearanceTextures(scene, appearance) {
  const files = collectLayerFiles([appearance]);
  await preloadLayerFiles(scene, files);
  return bakeAppearanceTextures(scene, appearance);
}
