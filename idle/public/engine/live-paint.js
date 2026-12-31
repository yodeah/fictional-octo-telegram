// Draws the showcase's 3D fighters with the graphics chip, one at a time, each into a picture the arena's renderer can lay
// among everything else. A picture is made in three steps: his shadow on himself as the sun sees it, himself with paint and
// shape side by side, and ink and rim over that.
(function () {
  const { SHADOW, BODY, WAKE, FINISH } = window.HadesLiveShaders;
  const NAMES = ['at', 'normal', 'paint', 'surface'], SUNNY = 1024, LARGEST = 2048, MARGIN = .08, ACROSS = 6, USUAL = 768, DARK = [0, 0, 0, 0];

  function program(gl, [vertex, fragment]) {
    const made = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(`The fighters could not be drawn: ${gl.getProgramInfoLog(made)}`);
    const known = {}, count = gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const { name } = gl.getActiveUniform(made, i);
      known[name] = gl.getUniformLocation(made, name);
    }
    return { made, ...known };
  }

  function sheet(gl, format, width, height, filter = gl.NEAREST) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    return texture;
  }

  /** What draws the fighters, or nothing where the browser cannot. */
  function open() {
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return;
    const models = new Map();
    let programs, empty, sunlit, sunny, smears, smeared, wide, high, sheets, target, lost = false;

    function prepare() {
      programs = { shadow: program(gl, SHADOW), body: program(gl, BODY), wake: program(gl, WAKE), finish: program(gl, FINISH) };
      models.clear();
      [wide, high, sheets, target] = [0, 0, [], null];
      empty = gl.createVertexArray();
      sunlit = sheet(gl, gl.DEPTH_COMPONENT24, SUNNY, SUNNY, gl.LINEAR);
      sunny = gl.createFramebuffer();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sunny);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sunlit, 0);
      smears = gl.createBuffer();
      smeared = gl.createVertexArray();
      gl.bindVertexArray(smeared);
      gl.bindBuffer(gl.ARRAY_BUFFER, smears);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    }
    prepare();
    // A phone takes the chip away from pages in the background, and gives it back later.
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      prepare();
      lost = false;
    });

    /** A model on the graphics chip. */
    function hold(model) {
      if (models.has(model)) return models.get(model);
      const shape = gl.createVertexArray();
      gl.bindVertexArray(shape);
      const vertices = gl.createBuffer(), indices = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.bufferData(gl.ARRAY_BUFFER, model.mesh, gl.STATIC_DRAW);
      const kinds = { at: [gl.SHORT, 0], normal: [gl.BYTE, 8], paint: [gl.UNSIGNED_BYTE, 12], surface: [gl.UNSIGNED_BYTE, 16] };
      for (const [i, name] of NAMES.entries()) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, kinds[name][0], true, 28, kinds[name][1]);
      }
      gl.enableVertexAttribArray(4);
      gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, 28, 20);
      gl.enableVertexAttribArray(5);
      gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, 28, 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.faces, gl.STATIC_DRAW);
      const held = { shape, vertices, indices, count: model.faces.length, motion: sheet(gl, gl.RGBA32F, model.bones * 3, 1) };
      models.set(model, held);
      return held;
    }

    // Room for a picture of that many pixels. It only ever grows.
    function fit(w, h) {
      if (w <= wide && h <= high) return;
      wide = Math.max(wide, Math.ceil(w / 128) * 128);
      high = Math.max(high, Math.ceil(h / 128) * 128);
      canvas.width = wide;
      canvas.height = high;
      for (const old of sheets) gl.deleteTexture(old);
      gl.deleteFramebuffer(target);
      target = gl.createFramebuffer();
      gl.activeTexture(gl.TEXTURE0);
      sheets = [gl.RGBA8, gl.RGBA8, gl.DEPTH_COMPONENT24].map(format => sheet(gl, format, wide, high));
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      for (const [i, where] of [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT].entries()) gl.framebufferTexture2D(gl.FRAMEBUFFER, where, gl.TEXTURE_2D, sheets[i], 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }

    function bind(unit, texture) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    }

    // The band between where a blade is and where it was: `path` has grip and point, the newest first.
    function band(path) {
      const rows = path.flatMap(([grip, point], i) => {
        const age = i / (path.length - 1), inner = .42 + .55 * age ** .7;
        return Array.from({ length: ACROSS }, (_, k) => {
          const out = k / (ACROSS - 1), along = inner + (1.02 - inner) * out;
          return [...grip.map((v, axis) => v + (point[axis] - v) * along), age, out];
        });
      });
      const corners = [];
      for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < ACROSS - 1; k++) {
        const a = i * ACROSS + k;
        corners.push(a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS);
      }
      return new Float32Array(corners.flatMap(at => rows[at]));
    }

    /** Draws a fighter turned by `angle`, `density` pixels to an arena unit, and says where the picture lies: the place of its
     * left upper corner and its size in arena units, and its size in pixels. It is in the lower left corner of `canvas`. `lamp` is a flash near him:
     * where it is from his place, to the right, away from us and up, and how strong. */
    function draw(model, matrices, { angle, density, blue = false, shadows = true, paths = [], lamp = DARK }) {
      if (lost) return;
      const [left, top, right, bottom] = model.box(matrices, angle, paths), x = left - MARGIN, y = top - MARGIN;
      const d = Math.min(density, LARGEST / (right - x + MARGIN), LARGEST / (bottom - y + MARGIN));
      const w = Math.ceil((right - x + MARGIN) * d), h = Math.ceil((bottom - y + MARGIN) * d);
      const held = hold(model), turn = [Math.cos(angle), Math.sin(angle)];
      fit(w, h);
      // The sun looks at the middle of what there is of him.
      const head = model.middle(matrices), middle = [head[0] * turn[0] + head[1] * turn[1], head[1] * turn[0] - head[0] * turn[1], head[2]];
      bind(0, held.motion);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, model.bones * 3, 1, gl.RGBA, gl.FLOAT, matrices);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(held.shape);

      const { shadow, body, wake, finish } = programs;
      if (shadows) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, sunny);
        gl.viewport(0, 0, SUNNY, SUNNY);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(shadow.made);
        gl.uniform1i(shadow.motion, 0);
        gl.uniform1f(shadow.spread, model.spread);
        gl.uniform2f(shadow.turn, ...turn);
        gl.uniform3f(shadow.middle, ...middle);
        gl.drawElements(gl.TRIANGLES, held.count, gl.UNSIGNED_SHORT, 0);
      }

      const frame = [x, y, 2 * d / w, 2 * d / h];
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      bind(1, sunlit);
      gl.useProgram(body.made);
      gl.uniform1i(body.motion, 0);
      gl.uniform1i(body.shadow, 1);
      gl.uniform1f(body.spread, model.spread);
      gl.uniform2f(body.turn, ...turn);
      gl.uniform4f(body.frame, ...frame);
      gl.uniform3f(body.middle, ...middle);
      gl.uniform1f(body.blue, blue ? 1 : 0);
      gl.uniform1f(body.shadows, shadows ? 1 : 0);
      gl.uniform4f(body.lamp, ...lamp);
      gl.drawElements(gl.TRIANGLES, held.count, gl.UNSIGNED_SHORT, 0);
      for (const path of paths) {
        const points = band(path);
        gl.useProgram(wake.made);
        gl.uniform2f(wake.turn, ...turn);
        gl.uniform4f(wake.frame, ...frame);
        gl.bindVertexArray(smeared);
        gl.bindBuffer(gl.ARRAY_BUFFER, smears);
        gl.bufferData(gl.ARRAY_BUFFER, points, gl.STREAM_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, points.length / 5);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(finish.made);
      for (const [i, name] of ['colors', 'shapes', 'depths'].entries()) {
        bind(i, sheets[i]);
        gl.uniform1i(finish[name], i);
      }
      gl.uniform1f(finish.density, d);
      gl.uniform1f(finish.blue, blue ? 1 : 0);
      gl.uniform2i(finish.size, w, h);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return { x, y, w: w / d, h: h / d, wide: w, high: h };
    }

    /** Draws a model once for nobody, so that its first picture in a bout takes no longer than any other. */
    function warm(model) {
      if (lost || models.has(model)) return;
      fit(USUAL, USUAL);
      draw(model, model.pose('idle', 0, new Float32Array(model.size)), { angle: 0, density: 60 });
    }

    function forget(model) {
      const held = models.get(model);
      if (!held) return;
      gl.deleteVertexArray(held.shape);
      gl.deleteBuffer(held.vertices);
      gl.deleteBuffer(held.indices);
      gl.deleteTexture(held.motion);
      models.delete(model);
    }

    return { canvas, draw, warm, forget, get lost() { return lost; } };
  }

  window.HadesLivePaint = { open };
})();
