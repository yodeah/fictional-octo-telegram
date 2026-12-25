// Light and shade laid over a painting: the kept silhouette, the glows and the rim crescents.
(function (root) {
  const Painter = root.HadesPaint, PS = Painter.state;
  const {
    makeCanvas, work, paint, px, py, mask, m
  } = Painter;

  // Thin gear (the bow) is drawn a second time, as a bare silhouette, into a mask that keeps the
  // shadow crescent off it and softens the rim there, so its own light and dark faces survive.
  const keep = makeCanvas(), kp = keep.getContext('2d');
  function kept(draw) {
    draw();
    if (!PS.keptAny) {
      // The mask only grows, so most bakes neither resize nor clear it.
      const w = work.width, h = work.height;
      if (keep.width < w || keep.height < h) { keep.width = Math.max(keep.width, w); keep.height = Math.max(keep.height, h); }
      else kp.clearRect(0, 0, w, h);
    }
    const queued = PS.lights.length;
    PS.g = kp;
    PS.masking = true;
    draw();
    PS.masking = false;
    PS.g = paint;
    PS.lights.length = queued;
    PS.keptAny = true;
  }

  // A pool of light, for eyes and magic. Queued and added after the outline so it stays pure light.
  const shine = (v, r, color) => PS.lights.push([px(v), py(v), r * PS.res, color]);

  function addLights(context) {
    context.globalCompositeOperation = 'lighter';
    for (const [x, y, r, color] of PS.lights) {
      const gradient = context.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gradient;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  function fit(canvas, context, w, h) {
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    else context.clearRect(0, 0, w, h);
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
  }

  // The part of the silhouette that sticks out when it is shifted: a crescent along one side.
  function crescent(w, h, dx, dy, color) {
    fit(mask, m, w, h);
    m.drawImage(work, 0, 0);
    m.globalCompositeOperation = 'destination-out';
    m.drawImage(work, dx, dy);
    m.globalCompositeOperation = 'source-in';
    m.fillStyle = color;
    m.fillRect(0, 0, w, h);
  }

  // Takes the kept gear out of the current crescent, fully or in part.
  function unshade(amount) {
    if (!PS.keptAny) return;
    m.globalCompositeOperation = 'destination-out';
    m.globalAlpha = amount;
    m.drawImage(keep, 0, 0);
    m.globalAlpha = 1;
    m.globalCompositeOperation = 'source-over';
  }

  Object.assign(Painter, {
    kept, shine, fit, crescent, unshade, addLights
  });
})(this);
