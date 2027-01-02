// The ground of the showcase's arena, drawn by the graphics chip on a canvas of its own under the fighters' one: the
// picture of the arena, the lava that flows through it, cracks that breathe and light that flickers, in a single pass, and
// then the dead in the stands.
(function () {
  // Flowing lava is two copies of one texture that slide the same way half a cycle apart. Each jumps back while it can't be
  // seen, and to another place each time, so nothing ever visibly repeats.
  const VERTEX = `
    attribute vec2 corner;
    uniform vec2 from, span;
    uniform mediump vec3 flares[2];
    varying highp vec2 screen, near, wide, lava;
    varying vec2 one, other;
    void main() {
      vec2 at = from + corner * span;
      // From the middle of each flare to its edge is 1.
      one = (at - flares[0].xy) * vec2(.4, .58);
      other = (at - flares[1].xy) * vec2(.4, .58);
      screen = corner * 2. - 1.;
      near = (at - vec2(-15., -10.)) / vec2(30., 20.);
      wide = (at - vec2(-15., -20.)) / vec2(30., 40.);
      lava = at * vec2(.1, .15625);
      gl_Position = vec4(screen.x, -screen.y, 0., 1.);
    }`;
  // It gets darker toward the corners of the canvas.
  const FRAME = 'float frame() { return 1. - .42 * smoothstep(.5, 1.5, length(screen)); }';
  // Extra-wide views of the gate can reach beyond the last seats. Let the
  // gallery fade into shadow before the texture starts repeating edge pixels.
  const head = skull => `
    precision mediump float;
    varying highp vec2 screen, near, wide, lava;
    uniform sampler2D floorPicture, beyondPicture;
    vec3 ground(vec2 air) {
      vec2 off = abs(near - .5);
      return max(off.x, off.y) < .5 ? texture2D(floorPicture, near + air / vec2(30., 20.)).rgb : texture2D(beyondPicture, wide + air / vec2(30., 40.)).rgb;
    }
    ${FRAME}
    float shade() {
      return frame() ${skull ? '* (1. - smoothstep(.445, .50, abs(wide.x - .5)))' : ''};
    }`;
  // The burning inscription across Skull Gate's floor is the brightest thing under two fighters. From close by, as in a hunt, only `inlay` of its light is
  // left, and the stone between the signs stays as it is. Where it burns is in arena_paint.py.
  const calmed = inlay => inlay < 1 ? `
      vec2 place = vec2(abs(near.x - .5) * 30., abs(near.y - .5) * 20. / .64);
      color *= 1. - ${(1 - inlay).toFixed(2)} * smoothstep(2.4, 3., place.x) * smoothstep(1.5, 1.38, place.y) * smoothstep(.3, .62, color.r);` : '';
  const still = (skull, inlay) => `${head(skull)}
    void main() {
      vec3 color = ground(vec2(0.));${calmed(inlay)}
      gl_FragColor = vec4(color * shade(), 1.);
    }`;
  // `shimmer`: hot air trembles over the lava, the grates and the cracks, and for a way up from them.
  // Skull Gate marks falling lava in red and green together. Blue measures
  // proximity to a plunge on lava, and reflected firelight on stone.
  const gate = `
      float cascade = smoothstep(.08, .85, what.r * what.g);
      float plunge = what.b * what.r;
      // The lake carries cooler rafts over a brighter current. Fine fissures
      // shear past the larger plates instead of rocking back and forth.
      vec3 skin = texture2D(lavaPicture, lava * vec2(1.34, 2.1) - push * .21 - vec2(.021, .034) * time).rgb;
      float fissure = smoothstep(.28, .65, skin.g + molten.g * .44);
      float crust = smoothstep(.13, .46, molten.r + .24 * skin.g);
      vec3 pool = mix(vec3(.24, .047, .035), vec3(.87, .21, .026), crust);
      pool += vec3(.26, .58, .12) * (molten.g * .81 + fissure * .55);
      // The lip moves slowly, then stretches out into long hot ribbons. The
      // texture's grain runs along x, so sample it on its side for the falls.
      highp float down = lava.y;
      highp float acrossFall = lava.x + .007 * sin(13. * down - time * 3. + lava.x * 64.);
      float fold = texture2D(lavaPicture, vec2(down * .49 - time * .24, acrossFall * 3.2)).g;
      float thread = texture2D(lavaPicture, vec2(down * .73 - time * .49, acrossFall * 7.6 + fold * .05)).g;
      float ribbon = smoothstep(.07, .64, fold + .57 * thread);
      vec3 stream = color * .42 + vec3(.59, .115, .01) + vec3(.22, .45, .19) * ribbon;
      molten = mix(pool, stream, cascade);
      // Broken waves expand out of each impact and die into the current.
      float wave = sin(plunge * 26. + time * 6.4 + skin.g * 7. + thread * 2.);
      float churn = smoothstep(.70, .97, plunge + .19 * thread);
      molten += vec3(.43, .48, .24) * (churn + plunge * (1. - cascade) * smoothstep(.62, .99, wave) * .66);
      color += vec3(.15, .052, .009) * what.b * (.62 + .38 * beat);
  `;
  const flowing = (shimmer, skull, inlay) => `${head(skull)}
    uniform sampler2D flowMap, lavaPicture;
    uniform highp float time;
    uniform float heat;
    uniform mediump vec3 flares[2];
    varying vec2 one, other;
    vec3 slide(vec2 way, highp float turn) {
      highp float age = fract(turn), lap = floor(turn);
      return texture2D(lavaPicture, lava - way * (age - .5) + fract(lap * vec2(.37, .61))).rgb;
    }
    void main() {
      highp vec2 at = wide;
      vec2 air = vec2(0.);
      ${shimmer ? `highp float below = clamp(at.x, .002, .998) * .5 + .5;
      vec2 close = texture2D(flowMap, vec2(below, at.y + .014)).rg, deep = texture2D(flowMap, vec2(below, at.y + .04)).rg;
      float hot = max(max(close.r, close.g * .8), max(deep.r, deep.g) * .55) * (1. + .6 * heat);
      air = hot * vec2(sin(time * 5.1 + at.y * 310. + sin(at.x * 70. + time * 1.7) * 2.), .6 * sin(time * 4.3 + at.y * 230. + at.x * 110.)) * .042;
      at += air / vec2(30., 40.);` : ''}
      vec3 color = ground(air);${calmed(inlay)}
      // The map's two halves lie side by side: which way it flows, and where there is what.
      highp float across = clamp(at.x, .002, .998) * .5;
      vec3 way = texture2D(flowMap, vec2(across, at.y)).rgb;
      vec3 what = texture2D(flowMap, vec2(across + .5, at.y)).rgb;
      float beat = sin(time * 1.3 + way.b * 12.6);
      vec2 push = (way.rg - .5) * vec2(.6, .94);
      highp float turn = time * .16 + way.b;
      vec3 molten = mix(slide(push, turn), slide(push, turn + .5), abs(1. - 2. * fract(turn)));
      ${skull ? gate : ''}
      // Fire flickers faster than lava breathes.
      float flicker = .75 + .25 * sin(time * 11. + way.b * 40.) * sin(time * 7.3 + way.b * 25.);
      float blaze = max(0., 1. - dot(one, one)) * flares[0].z + max(0., 1. - dot(other, other)) * flares[1].z;
      color *= 1. + (what.b * flicker * (1. + heat) + blaze * 1.6) * vec3(.5, .24, .08);
      color += what.g * (.34 + .22 * beat + .3 * heat + 2.4 * blaze) * vec3(1., .38 + .2 * blaze, .07 + .1 * blaze);
      color = mix(color, molten * (.94 + .1 * beat + .36 * heat), what.r);
      gl_FragColor = vec4(color * shade(), 1.);
    }`;
  // The dead: a square of their sheet each, the light of the lava on them.
  const SEATS = `
    attribute vec4 seat;
    uniform vec2 from, span, sheet;
    varying highp vec2 screen, place;
    void main() {
      vec2 at = (seat.xy - from) / span;
      screen = at * 2. - 1.;
      place = seat.zw * sheet;
      gl_Position = vec4(screen.x, -screen.y, 0., 1.);
    }`;
  const CROWD = `
    precision mediump float;
    varying highp vec2 screen, place;
    uniform sampler2D deadPicture;
    uniform float heat;
    ${FRAME}
    void main() { gl_FragColor = texture2D(deadPicture, place) * vec4((1. + heat * vec3(.7, .3, .1)) * frame(), 1.); }`;
  const PICTURES = { floorPicture: 'floor', beyondPicture: 'beyond', flowMap: 'flow', lavaPicture: 'lava' };
  const UNIFORMS = ['from', 'span', 'time', 'heat', 'flares', 'sheet'];
  // Where the ground is drawn only every other time, this many css pixels more on each side can slide into view.
  const SPARE = 16;

  function program(gl, vertex, fragment, units) {
    const made = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    // The same places for every program, so that the buffers are set once.
    gl.bindAttribLocation(made, 0, 'corner');
    gl.bindAttribLocation(made, 1, 'seat');
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(`The arena's ground: ${gl.getProgramInfoLog(made)}`);
    gl.useProgram(made);
    Object.keys(units).forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(made, name), unit));
    return { made, ...Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(made, name)])) };
  }

  /** The ground on `canvas`. `read(name)` unpacks one of the pictures floor, beyond, flow, lava and, with a `crowd` (see
   * showcase-crowd.js), dead, of which `dots` pixels are one of the crowd's; `lost` hears when the browser took the
   * graphics chip away. The promise is kept once it can be drawn, or it is clear that it can't. */
  async function open(canvas, { read, lost, sharpest = 1.5, shimmer = false, crowd = null, dots = 1, skull = false, inlay = 1 }) {
    const units = crowd ? { ...PICTURES, deadPicture: 'dead' } : PICTURES, names = Object.values(units);
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
    let alive = false, moving, resting, sitting, sheet, wide = 0, high = 0, spare = 0, skipped = false, shifted = false;
    // Where the camera was when the ground was last drawn.
    const drawn = { x: 0, y: 0, scale: 0 };

    async function build() {
      try {
        const pictures = await Promise.all(names.map(read));
        moving = program(gl, VERTEX, flowing(shimmer, skull, inlay), units);
        resting = program(gl, VERTEX, still(skull, inlay), units);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        if (crowd) {
          sitting = program(gl, SEATS, CROWD, units);
          sheet = [dots / pictures.at(-1).width, dots / pictures.at(-1).height];
          // It stays bound, for whenever one of them moves.
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
          gl.bufferData(gl.ARRAY_BUFFER, crowd.quads, gl.DYNAMIC_DRAW);
          gl.enableVertexAttribArray(1);
          gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        }
        pictures.forEach((picture, unit) => {
          // The lava's size is a power of two, which smaller copies and repeating need.
          const repeats = names[unit] === 'lava', format = names[unit] === 'dead' ? gl.RGBA : gl.RGB;
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
          gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, picture);
          picture.close();
          for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, repeats ? gl.REPEAT : gl.CLAMP_TO_EDGE);
          if (repeats) gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, repeats ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR);
        });
        wide = high = 0;
        alive = !gl.isContextLost();
      } catch (error) {
        // The still picture does it from here on.
        console.warn(error);
        alive = false;
      }
    }

    // The last picture of the ground, moved to where the camera is now. Not if an edge of it would show.
    function shift(view) {
      const grown = view.scale / drawn.scale;
      const x = view.x + spare - grown * (drawn.x + spare), y = view.y + spare - grown * (drawn.y + spare);
      if (x > spare || y > spare || x + grown * (view.width + spare * 2) < view.width + spare || y + grown * (view.height + spare * 2) < view.height + spare) return false;
      canvas.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${grown.toFixed(5)})`;
      return shifted = true;
    }

    function fit(view, sharpness) {
      const ratio = Math.min(view.dpr / sharpness, sharpest) * sharpness;
      const w = Math.round((view.width + spare * 2) * ratio), h = Math.round((view.height + spare * 2) * ratio);
      if (w === wide && h === high) return;
      wide = canvas.width = w;
      high = canvas.height = h;
      Object.assign(canvas.style, { left: `${-spare}px`, top: `${-spare}px`, width: `${view.width + spare * 2}px`, height: `${view.height + spare * 2}px`, transformOrigin: '0 0' });
      gl.viewport(0, 0, w, h);
    }

    // One call for all of them, and nothing to send while they sit still.
    function seat(corner, wideness, heat) {
      gl.useProgram(sitting.made);
      gl.uniform2f(sitting.from, ...corner);
      gl.uniform2f(sitting.span, ...wideness);
      gl.uniform2f(sitting.sheet, ...sheet);
      gl.uniform1f(sitting.heat, heat);
      if (crowd.changed) gl.bufferSubData(gl.ARRAY_BUFFER, 0, crowd.quads);
      crowd.changed = false;
      gl.enable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, crowd.count);
      gl.disable(gl.BLEND);
    }

    /** Draws the ground for one frame, if it can, `sharpness` as in the renderer's stage. `half`: only every other time,
     * moving the last picture along in between. `still`: the lava doesn't move. `mood`: the lava's own `clock`, how much
     * it surges (`heat`, 0 to 1) and where cracks flare (`flares`, x, y and strength of two). */
    function draw(view, { half, still, sharpness }, mood) {
      if (!alive) return false;
      skipped = half && spare > 0 && !skipped && shift(view);
      if (skipped) return true;
      spare = half ? SPARE : 0;
      fit(view, sharpness);
      if (shifted) canvas.style.transform = '';
      shifted = false;
      const at = still ? resting : moving;
      const corner = [(-spare - view.x) / view.scale, (-spare - view.y) / view.scale], wideness = [(view.width + spare * 2) / view.scale, (view.height + spare * 2) / view.scale];
      gl.useProgram(at.made);
      gl.uniform2f(at.from, ...corner);
      gl.uniform2f(at.span, ...wideness);
      gl.uniform1f(at.time, mood.clock);
      gl.uniform1f(at.heat, mood.heat);
      gl.uniform3fv(at.flares, mood.flares);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (crowd) seat(corner, wideness, still ? 0 : mood.heat);
      drawn.x = view.x;
      drawn.y = view.y;
      drawn.scale = view.scale;
      return true;
    }

    let closed = false;
    /** Gives the graphics chip back at once. Browsers hand out only a few, and are slow to collect them. */
    function close() {
      closed = true;
      alive = false;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.width = canvas.height = 0;
    }

    if (gl) {
      canvas.addEventListener('webglcontextlost', event => {
        if (closed) return;
        // Only then does the browser ever give it back.
        event.preventDefault();
        alive = false;
        lost();
      });
      canvas.addEventListener('webglcontextrestored', build);
      await build();
    }
    return { draw, close, get alive() { return alive; } };
  }

  window.HadesShowcaseGround = { open };
})();
