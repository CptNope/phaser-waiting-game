// The four editors load when first opened, not at boot: most players never
// open one, and together they're the biggest code after the Game scene.
const EDITORS = {
  FloorPlanEditor: () => import('./FloorPlanEditor.js').then(m => m.FloorPlanEditorScene),
  ComponentEditor: () => import('./ComponentEditor.js').then(m => m.ComponentEditorScene),
  GuestEditor: () => import('./GuestEditor.js').then(m => m.GuestEditorScene),
  MenuEditor: () => import('./MenuEditor.js').then(m => m.MenuEditorScene),
};

export const isEditor = (key) => key in EDITORS;

/**
 * Makes sure an editor scene exists (importing and adding it the first
 * time), kept below the Overlay so its cards still draw on top.
 */
export async function ensureEditor(game, key) {
  if (!EDITORS[key] || game.scene.getScene(key)) return;
  const SceneClass = await EDITORS[key]();
  if (game.scene.getScene(key)) return;
  game.scene.add(key, SceneClass, false);
  game.scene.moveBelow(key, 'Overlay');
}
