// @ts-check
/** @typedef {(scene: CanvasRenderingContext2D, paintHud: (overlay: CanvasRenderingContext2D) => void) => void} ComposeFrame */

// A 4×4 Bayer matrix distributes the rounding error across neighboring pixels.
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// All the filters work on the reduced grid. The HUD is painted later at full resolution.
/** @param {Uint8ClampedArray} data @param {number} index */
function channel(data, index) {
  // The caller walks only the RGB entries of complete pixels.
  return /** @type {number} */ (data[index]);
}

/** @param {ImageData} image @param {boolean} pocket */
function dither(image, pocket) {
  const { width, height } = image;
  const { data } = image;
  const shades = [[15, 36, 34], [46, 82, 64], [146, 174, 85], [225, 238, 158]];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const cell = /** @type {number} */ (bayer[(y % 4) * 4 + x % 4]);
      const threshold = (cell + .5) / 16;
      if (pocket) {
        const light = (channel(data, offset) + 2 * channel(data, offset + 1) + channel(data, offset + 2)) / 4;
        // Keep the midtones of the floor together, with a tighter range of stippling at their edges.
        const shade = Math.min(3, Math.floor(light / 61 + .5 + (threshold - .5) * .32));
        data.set(/** @type {number[]} */ (shades[shade]), offset);
        continue;
      }
      // Four bits per channel, with the same threshold for red, green and blue.
      for (let i = offset; i < offset + 3; i++) {
        data[i] = Math.floor(channel(data, i) / 17 + threshold) * 17;
      }
    }
  }
}

// On the darker side of a boundary, deepen the line. On the brighter side, keep a narrow rim.
/** @param {ImageData} image */
function inkEdges(image) {
  const { width, height, data } = image;
  const source = data.slice(), stride = width * 4;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * stride + x * 4;
      const light = channel(source, i + 1);
      const around = (channel(source, i - 3) + channel(source, i + 5) +
        channel(source, i + 1 - stride) + channel(source, i + 1 + stride)) / 4;
      const edge = light - around;
      const amount = edge < -8 ? 1.8 * edge : .45 * edge;
      for (let c = i; c < i + 3; c++) data[c] = channel(source, c) + amount;
    }
  }
}

// Keep the hue and round the brightest channel to one of seven levels.
/** @param {ImageData} image */
function colorBands({ data }) {
  for (let i = 0; i < data.length; i += 4) {
    const peak = Math.max(channel(data, i), channel(data, i + 1), channel(data, i + 2));
    const scale = Math.round(peak / 42.5) * 42.5 / Math.max(1, peak);
    for (let c = i; c < i + 3; c++) data[c] = channel(data, c) * scale;
  }
}

// The two palettes tint the stone and shadows. Keep a share of the original hue for colored gear.
/** @param {ImageData} image @param {boolean} copper */
function tone({ data }, copper) {
  const ramp = copper
    ? [[21, 17, 25], [56, 38, 34], [107, 67, 45], [168, 104, 60], [213, 147, 81], [248, 191, 112], [255, 227, 159], [255, 248, 226]]
    : [[16, 10, 31], [38, 22, 55], [72, 32, 71], [126, 46, 68], [192, 68, 46], [238, 117, 45], [255, 184, 77], [255, 239, 174]];
  for (let i = 0; i < data.length; i += 4) {
    const r = channel(data, i), g = channel(data, i + 1), b = channel(data, i + 2);
    const light = (r + 2 * g + b) / 4;
    const shade = /** @type {number[]} */ (ramp[Math.min(7, Math.floor(light / 29))]);
    const amount = Math.min(.85, .2 + (Math.max(r, g, b) - Math.min(r, g, b)) / 200);
    for (let c = 0; c < 3; c++) {
      const tint = /** @type {number} */ (shade[c]);
      data[i + c] = tint + (channel(data, i + c) - tint) * amount;
    }
  }
}

// Bright pixels light up the four neighboring blocks. Read the unlit copy to keep the glow local.
/** @param {ImageData} image */
function glow({ data, width, height }) {
  const source = data.slice(), stride = width * 4;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * stride + 4 * x;
      for (let c = i; c < i + 3; c++) {
        const bright = Math.max(channel(source, c - 4), channel(source, c + 4),
          channel(source, c - stride), channel(source, c + stride));
        const light = channel(source, c);
        data[c] = light * .68 + Math.max(0, light - 100) * .55 + Math.max(0, bright - 125) * .72;
      }
    }
  }
}

/** @param {CanvasRenderingContext2D} sample @param {string} method */
function stylePixels(sample, method) {
  if (method === 'average' || method === 'nearest') return;
  const image = sample.getImageData(0, 0, sample.canvas.width, sample.canvas.height);
  if (method === 'ink') inkEdges(image);
  else if (method === 'bands') colorBands(image);
  else if (method === 'glow') glow(image);
  else if (method === 'dither' || method === 'pocket') dither(image, method === 'pocket');
  else tone(image, method === 'copper');
  sample.putImageData(image, 0, 0);
}

/** @param {Document} page */
function pixelControls(page) {
  const size = page.getElementById('pixel-size');
  const value = page.getElementById('pixel-value');
  const method = page.getElementById('pixel-method');
  const contrast = page.getElementById('pixel-contrast');
  const color = page.getElementById('pixel-color');
  if (!(size instanceof HTMLInputElement && method instanceof HTMLSelectElement &&
        contrast instanceof HTMLInputElement && color instanceof HTMLInputElement && value)) {
    throw new Error('Missing pixel comparison controls');
  }
  const presets = [
    { name: 'fine', size: '1.5', method: 'average', contrast: false, color: false },
    { name: 'arcade', size: '2.5', method: 'average', contrast: true, color: true },
    { name: 'ink', size: '2', method: 'ink', contrast: true, color: false },
    { name: 'enamel', size: '2.25', method: 'bands', contrast: false, color: true },
    { name: 'retro', size: '3', method: 'dither', contrast: true, color: false },
    { name: 'cinder', size: '2.5', method: 'cinder', contrast: true, color: true },
    { name: 'copper', size: '2.75', method: 'copper', contrast: false, color: false },
    { name: 'neon', size: '2', method: 'glow', contrast: true, color: true },
    { name: 'pocket', size: '2.5', method: 'pocket', contrast: true, color: false },
    { name: 'chunky', size: '5', method: 'nearest', contrast: false, color: true }
  ];
  const buttons = presets.map(preset => {
    const button = page.querySelector(`[data-preset="${preset.name}"]`);
    if (!button) throw new Error('Missing pixel preset');
    button.addEventListener('click', () => {
      size.value = preset.size;
      method.value = preset.method;
      contrast.checked = preset.contrast;
      color.checked = preset.color;
      update();
    });
    return { button, preset };
  });
  const update = () => {
    value.textContent = `${size.value} px`;
    for (const { button, preset } of buttons) {
      const active = size.value === preset.size && method.value === preset.method &&
        contrast.checked === preset.contrast && color.checked === preset.color;
      button.setAttribute('aria-pressed', String(active));
    }
  };
  size.addEventListener('input', update);
  for (const control of [method, color, contrast]) control.addEventListener('change', update);
  update();
  return { size, method, contrast, color };
}

/**
 * @param {URLSearchParams} params
 * @param {Document} page
 * @returns {ComposeFrame | undefined}
 */
function pixelView(params, page) {
  if (!params.has('pixels')) return;
  const target = page.getElementById('pixels');
  const header = page.querySelector('header');
  const result = page.getElementById('result');
  if (!header || !result || !(target instanceof HTMLCanvasElement)) {
    throw new Error('Missing pixel comparison canvas or header');
  }
  const output = target.getContext('2d');
  const sample = page.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const overlay = page.createElement('canvas').getContext('2d');
  if (!output || !sample || !overlay) throw new Error('Pixel comparison needs a 2D canvas');
  const { size, method, contrast, color } = pixelControls(page);
  page.body.classList.add('compare');
  for (const element of page.querySelectorAll('.original-label, .pixel-label, .pixel-stage, #pixel-control, .regular-fight')) {
    element.removeAttribute('hidden');
  }
  header.append(result);

  return (scene, paintHud) => {
    const { width, height, clientWidth } = scene.canvas;
    if (target.width !== width || target.height !== height) {
      target.width = overlay.canvas.width = width;
      target.height = overlay.canvas.height = height;
      output.imageSmoothingEnabled = false;
    }
    const columns = Math.round(clientWidth / Number(size.value));
    const rows = Math.round(columns * height / width);
    if (sample.canvas.width !== columns || sample.canvas.height !== rows) {
      sample.canvas.width = columns;
      sample.canvas.height = rows;
    }
    sample.imageSmoothingEnabled = method.value !== 'nearest';
    sample.imageSmoothingQuality = 'medium';
    sample.filter = `contrast(${contrast.checked ? 1.12 : 1}) saturate(${color.checked ? 1.15 : 1})`;
    sample.drawImage(scene.canvas, 0, 0, columns, rows);
    stylePixels(sample, method.value);
    output.drawImage(sample.canvas, 0, 0, width, height);

    // Both pictures receive the same full-resolution lettering and bars, at the same camera transform.
    overlay.resetTransform();
    overlay.clearRect(0, 0, width, height);
    overlay.setTransform(scene.getTransform());
    paintHud(overlay);
    output.drawImage(overlay.canvas, 0, 0);
    scene.resetTransform();
    scene.drawImage(overlay.canvas, 0, 0);
  };
}
