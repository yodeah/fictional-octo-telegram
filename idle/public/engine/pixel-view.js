// @ts-check
/** @typedef {(scene: CanvasRenderingContext2D, paintHud: (overlay: CanvasRenderingContext2D) => void) => void} ComposeFrame */

// A 4×4 Bayer matrix distributes the rounding error across neighboring pixels.
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** @param {CanvasRenderingContext2D} sample */
function dither(sample) {
  const { width, height } = sample.canvas;
  const image = sample.getImageData(0, 0, width, height);
  const { data } = image;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const cell = /** @type {number} */ (bayer[(y % 4) * 4 + x % 4]);
      const threshold = (cell + .5) / 16;
      // Four bits per channel, with the same threshold for red, green and blue.
      for (let channel = offset; channel < offset + 3; channel++) {
        const level = /** @type {number} */ (data[channel]);
        data[channel] = Math.floor(level / 17 + threshold) * 17;
      }
    }
  }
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
    { name: 'retro', size: '3', method: 'dither', contrast: true, color: false },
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
    if (method.value === 'dither') dither(sample);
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
