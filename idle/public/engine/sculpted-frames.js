// Varro as sculpted in Blender (tools/gladiator): one sheet of poses per facing, with and without the
// shield. The poses are the game's own rig, so a picture stands where the painted one would.
(function () {
  const sprites = new URL('../sprites/', document.currentScript.src);
  const attacks = ['windup', 'active', 'recover'];

  async function read(name) {
    const response = await fetch(new URL(name, sprites));
    if (!response.ok) throw new Error(`Sculpted Varro could not load ${name}`);
    return response;
  }
  const readJson = async name => (await read(name)).json();
  // Decoded away from the page's own thread, which is busy painting the arena when he loads.
  const readImage = async (name, scale) => {
    const image = await createImageBitmap(await (await read(name)).blob());
    if (scale === 1) return image;
    // A phone cannot hold a whole bout's sheets at full size.
    const small = document.createElement('canvas');
    small.width = Math.round(image.width * scale);
    small.height = Math.round(image.height * scale);
    small.getContext('2d').drawImage(image, 0, 0, small.width, small.height);
    image.close();
    return small;
  };

  // The sheets wear the red team's crimson. For the other side it turns blue; skin, leather and gold are never
  // that red, so they stay.
  function dyeBlue(data) {
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = data.subarray(i, i + 3);
      if (r > 45 && r > g * 2.6 && r > b * 1.5) data.set([b * .7, g + (r - g) * .38, r], i);
    }
  }

  // The clip that shows a moment, and whether it plays backward. Blows without pictures of their own
  // are shown as a slash.
  function clipOf(clips, anim, shape) {
    if (attacks.includes(anim)) return [clips[`${anim}:${shape}`] ?? clips[`${anim}:arc`], false];
    // Running, the shape is the way he goes, in sixteenths from straight ahead: 5 to 11 is backing up.
    return [clips[anim], anim === 'run' && shape > 4 && shape < 12];
  }

  // A set is a folder of sheets. 'weighty-varro' also has blows animated by hand, played by the clock.
  async function load(set = 'sculpted-varro', { scale = 1 } = {}) {
    const { pixelsPerUnit, directions, loops, step: turn = 1, gears = ['scutum', 'bare'], blows } = await readJson(`${set}/manifest.json`);
    const sheets = new Map();

    // The set without a shield is baked at every other facing.
    const nameOf = (facing, shield) => {
      const step = shield ? turn : 2;
      const sixteenth = Math.round(facing * directions / (Math.PI * 2 * step)) * step;
      return `${(sixteenth % directions + directions) % directions}-${shield ? 'scutum' : 'bare'}`;
    };

    function prepare(facing, shield = true) {
      const name = nameOf(facing, shield);
      if (!sheets.has(name)) {
        const sheet = { pictures: new Map(), blue: new Map() };
        sheet.ready = Promise.all([readImage(`${set}/${name}.webp`, scale), readJson(`${set}/${name}.json`)])
          .then(([image, clips]) => Object.assign(sheet, { image, clips }));
        sheets.set(name, sheet);
      }
      return sheets.get(name).ready;
    }

    // The renderer flashes and shadows whole images, so each pose is cut out the first time it is shown.
    function cut(sheet, rect, blue = false) {
      const pictures = blue ? sheet.blue : sheet.pictures;
      if (!pictures.has(rect)) {
        const [x, y, w, h, footX, footY] = rect;
        const image = document.createElement('canvas');
        image.width = Math.round(w * scale);
        image.height = Math.round(h * scale);
        const g = image.getContext('2d');
        g.drawImage(sheet.image, x * scale, y * scale, w * scale, h * scale, 0, 0, image.width, image.height);
        if (blue) {
          const pixels = g.getImageData(0, 0, image.width, image.height);
          dyeBlue(pixels.data);
          g.putImageData(pixels, 0, 0);
        }
        pictures.set(rect, { image, x: -footX / pixelsPerUnit, y: -footY / pixelsPerUnit, w: w / pixelsPerUnit, h: h / pixelsPerUnit });
      }
      return pictures.get(rect);
    }

    // The picture for a moment, or undefined until its sheet has loaded.
    function sprite(facing, shield, anim, shape, progress) {
      const sheet = sheets.get(nameOf(facing, shield));
      if (!sheet?.clips) return;
      const [frames, backward] = clipOf(sheet.clips, anim, shape);
      return cut(sheet, frames[frameOf(frames.length, loops.includes(anim), backward ? -progress : progress)]);
    }
    const frameOf = (count, loop, t) => loop ? Math.floor((t % 1 + 1) % 1 * count) % count
      : Math.min(count - 1, Math.max(0, Math.round(t * (count - 1))));

    // The same for a clip by its own name, in either team's colors.
    function clip(facing, name, progress, blue) {
      const sheet = sheets.get(nameOf(facing, true)), frames = sheet?.clips?.[name];
      return frames && cut(sheet, frames[frameOf(frames.length, loops.includes(name), progress)], blue);
    }

    // The picture of a hand-animated blow so many seconds in. Its pictures stand closer together where it is fast.
    function blow(facing, name, seconds, blue) {
      const sheet = sheets.get(nameOf(facing, true));
      if (!sheet?.clips) return;
      return cut(sheet, sheet.clips[name][Math.max(0, blows[name].times.findLastIndex(t => t <= seconds + .004))], blue);
    }

    const prepareAll = () => Promise.all(gears.flatMap(gear =>
      Array.from({ length: directions }, (_, i) => prepare(i * Math.PI * 2 / directions, gear === 'scutum'))));

    return { prepare, prepareAll, sprite, clip, blow, blows };
  }

  window.HadesSculptedFrames = { load, dyeBlue };
})();
