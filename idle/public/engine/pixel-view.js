// @ts-check
// The Fight Sim draws once. Sample that exact picture before the browser enlarges it.
/**
 * @param {URLSearchParams} params
 * @param {Document} page
 * @returns {() => void}
 */
function pixelView(params, page) {
  if (!params.has('pixels')) return () => {};

  const source = page.getElementById('arena');
  const target = page.getElementById('pixels');
  const size = page.getElementById('pixel-size');
  const header = page.querySelector('header');
  const result = page.getElementById('result');
  if (!header || !result || !(source instanceof HTMLCanvasElement && target instanceof HTMLCanvasElement && size instanceof HTMLSelectElement)) {
    throw new Error('Missing pixel comparison controls');
  }
  const ctx = target.getContext('2d');
  if (!ctx) throw new Error('Pixel comparison needs a 2D canvas');

  page.body.classList.add('compare');
  for (const element of page.querySelectorAll('.original-label, .pixel-label, .pixel-stage, #pixel-control, .regular-fight')) {
    element.removeAttribute('hidden');
  }
  header.append(result);
  return () => {
    if (!source.width || !source.height) return;
    const width = Number(size.value);
    const height = Math.round(width * source.height / source.width);
    if (target.width !== width || target.height !== height) {
      target.width = width;
      target.height = height;
      ctx.imageSmoothingQuality = 'medium';
      ctx.filter = 'contrast(1.12) saturate(1.15)';
    }
    ctx.drawImage(source, 0, 0, width, height);
  };
}
