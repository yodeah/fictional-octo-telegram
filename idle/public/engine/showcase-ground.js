// The ground of the showcase's arena, drawn by the graphics chip on a canvas of its own under the fighters' one: the
// picture of the arena, the lava that flows through it, cracks that breathe and light that flickers, in a single pass.
(function () {
  // Flowing lava is two copies of one texture that slide the same way half a cycle apart. Each jumps back while it can't be
  // seen, and to another place each time, so nothing ever visibly repeats.
  const VERTEX = `
    attribute vec2 corner;
    uniform vec2 from, span;
    varying highp vec2 screen, near, wide, lava;
    void main() {
      vec2 at = from + corner * span;
      screen = corner * 2. - 1.;
      near = (at - vec2(-15., -10.)) / vec2(30., 20.);
      wide = (at - vec2(-15., -20.)) / vec2(30., 40.);
      lava = at * vec2(.1, .15625);
      gl_Position = vec4(screen.x, -screen.y, 0., 1.);
    }`;
  const HEAD = `
    precision mediump float;
    varying highp vec2 screen, near, wide, lava;
    uniform sampler2D floorPicture, beyondPicture;
    vec3 ground() {
      vec2 off = abs(near - .5);
      return max(off.x, off.y) < .5 ? texture2D(floorPicture, near).rgb : texture2D(beyondPicture, wide).rgb;
    }
    float frame() { return 1. - .42 * smoothstep(.5, 1.5, length(screen)); }`;
  const STILL = `${HEAD}
    void main() { gl_FragColor = vec4(ground() * frame(), 1.); }`;
  const ALIVE = `${HEAD}
    uniform sampler2D flowMap, lavaPicture;
    uniform highp float time;
    vec3 molten(vec2 way, highp float turn) {
      highp float age = fract(turn), lap = floor(turn);
      return texture2D(lavaPicture, lava - way * (age - .5) + fract(lap * vec2(.37, .61))).rgb;
    }
    void main() {
      vec3 color = ground();
      // The map's two halves lie side by side: which way it flows, and where there is what.
      highp float across = clamp(wide.x, .002, .998) * .5;
      vec3 way = texture2D(flowMap, vec2(across, wide.y)).rgb;
      vec3 what = texture2D(flowMap, vec2(across + .5, wide.y)).rgb;
      float beat = sin(time * 1.3 + way.b * 12.6);
      vec2 push = (way.rg - .5) * vec2(.6, .94);
      highp float turn = time * .16 + way.b;
      vec3 hot = mix(molten(push, turn), molten(push, turn + .5), abs(1. - 2. * fract(turn)));
      // Fire flickers faster than lava breathes.
      float flicker = .75 + .25 * sin(time * 11. + way.b * 40.) * sin(time * 7.3 + way.b * 25.);
      color *= 1. + what.b * flicker * vec3(.5, .24, .08);
      color += what.g * (.34 + .22 * beat) * vec3(1., .38, .07);
      color = mix(color, hot * (.94 + .1 * beat), what.r);
      gl_FragColor = vec4(color * frame(), 1.);
    }`;
  const PICTURES = { floorPicture: 'floor', beyondPicture: 'beyond', flowMap: 'flow', lavaPicture: 'lava' };
  const names = Object.values(PICTURES);
  // Where the ground is drawn only every other time, this many css pixels more on each side can slide into view.
  const SPARE = 16;

  function program(gl, fragment) {
    const made = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    // The same corner for every program, so the one buffer serves both.
    gl.bindAttribLocation(made, 0, 'corner');
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(`The arena's ground: ${gl.getProgramInfoLog(made)}`);
    gl.useProgram(made);
    Object.keys(PICTURES).forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(made, name), unit));
    const [from, span, time] = ['from', 'span', 'time'].map(name => gl.getUniformLocation(made, name));
    return { made, from, span, time };
  }

  /** The ground on `canvas`. `read(name)` unpacks one of the pictures floor, beyond, flow and lava; `lost` hears when the
   * browser took the graphics chip away. The promise is kept once it can be drawn, or it is clear that it can't. */
  async function open(canvas, { read, lost, sharpest = 1.5 }) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
    let alive = false, moving, resting, wide = 0, high = 0, spare = 0, skipped = false, shifted = false;
    // Where the camera was when the ground was last drawn.
    const drawn = { x: 0, y: 0, scale: 0 };

    async function build() {
      try {
        const pictures = await Promise.all(names.map(read));
        moving = program(gl, ALIVE);
        resting = program(gl, STILL);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        pictures.forEach((picture, unit) => {
          // The lava's size is a power of two, which smaller copies and repeating need.
          const repeats = names[unit] === 'lava';
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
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

    /** Draws the ground for one frame, if it can, `sharpness` as in the renderer's stage. `half`: only every other time, moving the last picture along in between.
     * `still`: the lava doesn't move. */
    function draw(view, { half, still, sharpness }) {
      if (!alive) return false;
      skipped = half && spare > 0 && !skipped && shift(view);
      if (skipped) return true;
      spare = half ? SPARE : 0;
      fit(view, sharpness);
      if (shifted) canvas.style.transform = '';
      shifted = false;
      const { made, from, span, time } = still ? resting : moving;
      gl.useProgram(made);
      gl.uniform2f(from, (-spare - view.x) / view.scale, (-spare - view.y) / view.scale);
      gl.uniform2f(span, (view.width + spare * 2) / view.scale, (view.height + spare * 2) / view.scale);
      gl.uniform1f(time, view.clock);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      drawn.x = view.x;
      drawn.y = view.y;
      drawn.scale = view.scale;
      return true;
    }

    if (gl) {
      canvas.addEventListener('webglcontextlost', event => {
        // Only then does the browser ever give it back.
        event.preventDefault();
        alive = false;
        lost();
      });
      canvas.addEventListener('webglcontextrestored', build);
      await build();
    }
    return { draw, get alive() { return alive; } };
  }

  window.HadesShowcaseGround = { open };
})();
