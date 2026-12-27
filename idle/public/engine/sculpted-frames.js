// Varro as sculpted in Blender (tools/gladiator): one sheet of poses per facing, with and without the
// shield. The poses are the game's own rig, so a picture stands where the painted one would.
(function () {
  const folder = new URL('../sprites/sculpted-varro/', document.currentScript.src);
  const attacks = ['windup', 'active', 'recover'];

  async function read(name) {
    const response = await fetch(new URL(name, folder));
    if (!response.ok) throw new Error(`Sculpted Varro could not load ${name}`);
    return response;
  }
  const readJson = async name => (await read(name)).json();
  // Decoded away from the page's own thread, which is busy painting the arena when he loads.
  const readImage = async name => createImageBitmap(await (await read(name)).blob());

  // The clip that shows a moment, and whether it plays backward. Blows without pictures of their own
  // are shown as a slash.
  function clipOf(clips, anim, shape) {
    if (attacks.includes(anim)) return [clips[`${anim}:${shape}`] ?? clips[`${anim}:arc`], false];
    // Running, the shape is the way he goes, in sixteenths from straight ahead: 5 to 11 is backing up.
    return [clips[anim], anim === 'run' && shape > 4 && shape < 12];
  }

  async function load() {
    const { pixelsPerUnit, directions, loops } = await readJson('manifest.json');
    const sheets = new Map();

    // The set without a shield is baked at every other facing.
    const nameOf = (facing, shield) => {
      const step = shield ? 1 : 2;
      const turn = Math.round(facing * directions / (Math.PI * 2 * step)) * step;
      return `${(turn % directions + directions) % directions}-${shield ? 'scutum' : 'bare'}`;
    };

    function prepare(facing, shield = true) {
      const name = nameOf(facing, shield);
      if (!sheets.has(name)) {
        const sheet = { pictures: new Map() };
        sheet.ready = Promise.all([readImage(`${name}.webp`), readJson(`${name}.json`)])
          .then(([image, clips]) => Object.assign(sheet, { image, clips }));
        sheets.set(name, sheet);
      }
      return sheets.get(name).ready;
    }

    // The renderer flashes and shadows whole images, so each pose is cut out the first time it is shown.
    function cut(sheet, rect) {
      if (!sheet.pictures.has(rect)) {
        const [x, y, w, h, footX, footY] = rect;
        const image = document.createElement('canvas');
        image.width = w;
        image.height = h;
        image.getContext('2d').drawImage(sheet.image, x, y, w, h, 0, 0, w, h);
        sheet.pictures.set(rect, { image, x: -footX / pixelsPerUnit, y: -footY / pixelsPerUnit, w: w / pixelsPerUnit, h: h / pixelsPerUnit });
      }
      return sheet.pictures.get(rect);
    }

    // The picture for a moment, or undefined until its sheet has loaded.
    function sprite(facing, shield, anim, shape, progress) {
      const sheet = sheets.get(nameOf(facing, shield));
      if (!sheet?.clips) return;
      const [frames, backward] = clipOf(sheet.clips, anim, shape);
      const count = frames.length;
      const t = backward ? -progress : progress;
      const frame = loops.includes(anim) ? Math.floor((t % 1 + 1) % 1 * count) % count
        : Math.min(count - 1, Math.max(0, Math.round(t * (count - 1))));
      return cut(sheet, frames[frame]);
    }

    const prepareAll = () => Promise.all([true, false].flatMap(shield =>
      Array.from({ length: directions }, (_, i) => prepare(i * Math.PI * 2 / directions, shield))));

    return { prepare, prepareAll, sprite };
  }

  window.HadesSculptedFrames = { load };
})();
