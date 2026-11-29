// Blender bakes are shared by Sprite Preview and the dedicated Fight Sim presets.
// `set` picks the bake folder: blender-varro (Blender Varro) or opus-varro (Opus Varro).
(function () {
  const base = document.currentScript.src;

  async function load(include = () => true, onFrame = () => {}, set = 'blender-varro') {
    const manifestUrl = new URL(`../sprites/${set}/manifest.json`, base);
    const response = await fetch(manifestUrl);
    if (!response.ok) throw new Error(`${set} manifest could not load`);
    const { pixelsPerUnit, frames: entries } = await response.json();
    const frames = new Map();
    await Promise.all(entries.filter(include).map(async ({ facing, pose, image: file, anchor }) => {
      const image = new Image();
      image.src = new URL(file, manifestUrl).href;
      await image.decode();
      const frame = {
        image, x: -anchor[0] / pixelsPerUnit, y: -anchor[1] / pixelsPerUnit,
        w: image.naturalWidth / pixelsPerUnit, h: image.naturalHeight / pixelsPerUnit,
      };
      frames.set(`${facing}:${pose}`, frame);
      onFrame(facing, pose, frame);
    }));
    return frames;
  }

  window.HadesVarroFrames = { load };
})();
