// The three Duelist sheets use the same nine poses. Ground anchors are in source pixels.
(function () {
  const base = new URL('../sprites/duelist/', document.currentScript.src);
  const views = {
    side: { rows: [0, 241, 483, 724], anchors: [
      [350, 230], [1075, 230], [1795, 230],
      [358, 464], [1079, 464], [1806, 464],
      [342, 706], [1038, 706], [1769, 706]
    ] },
    front: { rows: [0, 241, 483, 724], anchors: [
      [358, 223], [1085, 223], [1801, 221],
      [369, 468], [1084, 464], [1818, 469],
      [357, 701], [1076, 690], [1803, 701]
    ] },
    back: { rows: [0, 241, 475, 724], anchors: [
      [365, 220], [1083, 220], [1802, 220],
      [352, 459], [1083, 462], [1799, 459],
      [350, 696], [1040, 695], [1789, 691]
    ] }
  };
  const scale = 88;

  function frame(image, view, index, flip) {
    const row = Math.floor(index / 3);
    const width = image.naturalWidth / 3;
    const left = index % 3 * width, top = view.rows[row];
    const height = view.rows[row + 1] - top;
    const [x, y] = view.anchors[index];
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (flip) ctx.setTransform(-1, 0, 0, 1, width, 0);
    ctx.drawImage(image, left, top, width, height, 0, 0, width, height);
    return {
      image: canvas, w: width / scale, h: height / scale,
      x: (flip ? x - left - width : left - x) / scale, y: (top - y) / scale
    };
  }

  function pose(anim, progress) {
    const cycle = Math.floor((progress % 1) * 3);
    if (anim === 'run') return 3 + cycle;
    if (anim === 'dash') return progress < .5 ? 3 : 5;
    if (anim === 'windup') return progress < .22 ? 0 : 6;
    if (anim === 'active') return 7;
    if (anim === 'recover') return progress < .72 ? 8 : 0;
    if (anim === 'hurt' || anim === 'brace') return 2;
    return cycle;
  }

  async function load() {
    const frames = {};
    await Promise.all(Object.entries(views).map(async ([name, view]) => {
      const image = new Image();
      image.src = new URL(name + '.png', base);
      await image.decode();
      frames[name] = Array.from({ length: 9 }, (_, i) => frame(image, view, i, false));
      if (name === 'side') frames.left = Array.from({ length: 9 }, (_, i) => frame(image, view, i, true));
    }));
    return (facing, anim, progress) => {
      const x = Math.cos(facing), y = Math.sin(facing);
      const view = Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'left' : 'side') : (y > 0 ? 'front' : 'back');
      return frames[view][pose(anim, progress)];
    };
  }

  window.HadesDuelistFrames = { load };
})();
