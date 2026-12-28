// How the graphics chip draws a fighter of flesh and bronze (live-paint.js): the same paint, light, ink and rim the
// pictures get from Blender (cel_material in tools/gladiator/studio.py, and finish.py), worked out anew in every frame.
(function () {
  const SKINNED = `#version 300 es
    precision highp float;
    precision highp int;
    layout(location = 0) in vec4 at;
    layout(location = 1) in vec4 normal;
    layout(location = 2) in vec4 paint;
    layout(location = 3) in vec4 surface;
    layout(location = 4) in uvec4 bones;
    layout(location = 5) in vec4 weights;
    uniform highp sampler2D motion;
    uniform float spread;
    uniform vec2 turn;
    // Every bone is three texels: the rows of its turn and place.
    vec3 body, facing;
    void carry() {
      vec4 a = vec4(0.), b = vec4(0.), c = vec4(0.);
      for (int i = 0; i < 4; i++) {
        int x = int(bones[i]) * 3;
        a += texelFetch(motion, ivec2(x, 0), 0) * weights[i];
        b += texelFetch(motion, ivec2(x + 1, 0), 0) * weights[i];
        c += texelFetch(motion, ivec2(x + 2, 0), 0) * weights[i];
      }
      vec4 spot = vec4(at.xyz * spread, 1.);
      vec3 p = vec3(dot(a, spot), dot(b, spot), dot(c, spot)), n = vec3(dot(a.xyz, normal.xyz), dot(b.xyz, normal.xyz), dot(c.xyz, normal.xyz));
      // Nothing sinks into the sand.
      p.z = max(p.z, 0.);
      body = vec3(p.x * turn.x + p.y * turn.y, p.y * turn.x - p.x * turn.y, p.z);
      facing = normalize(vec3(n.x * turn.x + n.y * turn.y, n.y * turn.x - n.x * turn.y, n.z));
    }`;
  // Where the sun stands, and the sheet its shadows are kept on: 3.2 units to each side of the middle of the body.
  const SUN = `
    const vec3 sun = vec3(-.5332, -.5160, .6708);
    const vec3 beside = vec3(.6954, -.7186, 0.), above = vec3(.4820, .4665, .7420);
    vec3 shaded(vec3 p, vec3 middle) { vec3 q = p - middle; return vec3(dot(q, beside), dot(q, above), -dot(q, sun)) / 3.2; }`;

  const SHADOW = [`${SKINNED}
    uniform vec3 middle;
    ${SUN}
    void main() { carry(); gl_Position = vec4(shaded(body, middle), 1.); }`,
  `#version 300 es
    precision mediump float;
    void main() {}`];

  const BODY = [`${SKINNED}
    // Left and top of the picture, and what one arena unit is of its half width and height.
    uniform vec4 frame;
    uniform vec3 middle;
    out vec3 way, shade;
    out vec4 color, skin;
    out float air, line;
    out vec3 spot;
    ${SUN}
    void main() {
      carry();
      way = facing;
      spot = body;
      color = paint;
      skin = surface;
      air = at.w;
      line = normal.w;
      shade = shaded(body + facing * .02, middle) * .5 + .5;
      float down = -body.y * .64 - body.z * .80, close = -body.y * .768 + body.z * .667;
      gl_Position = vec4((body.x - frame.x) * frame.z - 1., 1. - (down - frame.y) * frame.w, -close / 8., 1.);
    }`,
  `#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 way, shade;
    in vec4 color, skin;
    in float air, line;
    in vec3 spot;
    // A flash of sparks near him: where it is, and how strong.
    uniform vec4 lamp;
    uniform sampler2DShadow shadow;
    uniform float blue, shadows;
    layout(location = 0) out vec4 painted;
    layout(location = 1) out vec4 told;
    ${SUN}
    float ramp(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
    vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
    vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
    // The painted room that metal mirrors: dark floor, a bright horizon, dim vault, hard light above.
    const vec2 room[14] = vec2[14](vec2(0., .20), vec2(.18, .28), vec2(.26, .60), vec2(.34, .72), vec2(.39, .34), vec2(.50, .46), vec2(.58, .80),
      vec2(.70, .90), vec2(.75, .58), vec2(.80, .78), vec2(.855, .95), vec2(.875, 1.62), vec2(.925, 1.72), vec2(.945, .92));
    float mirror(float x) {
      float v = room[0].y;
      for (int i = 1; i < 14; i++) v = mix(v, room[i].y, clamp((x - room[i - 1].x) / (room[i].x - room[i - 1].x), 0., 1.));
      return v;
    }
    void main() {
      vec3 n = normalize(gl_FrontFacing ? way : -way);
      // As the camera sees it: to the right, up, and toward us.
      vec3 seen = vec3(n.x, n.y * .64 + n.z * .768, -n.y * .768 + n.z * .64);
      vec3 paint = linear(color.rgb);
      float metal = color.a, open = skin.r, glow = skin.g;
      float sunlit = max(dot(n, sun), 0.);
      if (shadows > .5) {
        vec2 dot_ = vec2(1. / 1024., 0.);
        float seenBySun = 0.;
        seenBySun += texture(shadow, shade + vec3(dot_.xy, -.004));
        seenBySun += texture(shadow, shade + vec3(-dot_.xy, -.004));
        seenBySun += texture(shadow, shade + vec3(dot_.yx, -.004));
        seenBySun += texture(shadow, shade + vec3(-dot_.yx, -.004));
        sunlit *= seenBySun * .25;
      }
      float shut = ramp(0., .6, air) * ramp(.02, .72, open), tone = sunlit * (shut * .72 + .28);

      vec3 shadowed = paint * linear(vec3(.69, .50, .57)), deep = paint * linear(vec3(.43, .27, .37));
      vec3 flesh = mix(mix(deep, shadowed, ramp(.18, .62, shut)), paint, ramp(.17, .25, tone));
      flesh = mix(flesh, flesh * vec3(1.34, 1.24, 1.02), ramp(.66, .78, tone) * .85);

      float shine = mirror((seen.y * .80 - seen.x * .52) * .5 + .5) * (ramp(.12, .30, tone) * .42 + .58) * (ramp(.1, .7, shut) * .55 + .45);
      vec3 plate = mix(paint, mix(paint, paint * paint, .55), 1. - ramp(.30, .80, shine)) * shine;
      plate = mix(plate, linear(vec3(1., .97, .84)), ramp(1.15, 1.5, shine) * .75);
      plate = mix(plate, linear(vec3(.25, .10, .17)), (1. - ramp(.20, .42, shine)) * .35);
      vec3 out_ = mix(flesh, plate, metal);

      // The lava's glow on edges turned down and away from the sun.
      float edge = 1. - pow(abs(seen.z), .7);
      out_ = mix(out_, linear(vec3(1., .43, .13)), ramp(.45, .80, edge) * ramp(.15, .75, seen.x * .85 - seen.y * .45) * .50);
      vec3 toLamp = lamp.xyz - spot;
      float lit = lamp.w * ramp(-.15, .65, dot(n, normalize(toLamp))) / (.35 + dot(toLamp, toLamp));
      out_ += mix(paint, vec3(1.), .12 + metal * .35) * linear(vec3(1., .74, .40)) * min(lit, 1.6);
      out_ = screen(mix(out_, paint, glow) * (1. + glow * .6));
      // The other side wears blue.
      out_ = mix(out_, vec3(out_.b * .7, out_.g + (out_.r - out_.g) * .38, out_.r), blue * skin.b);
      painted = vec4(out_, 1.);
      told = vec4(seen.xy * .5 + .5, skin.a, clamp(line - glow, 0., 1.));
    }`];

  // The smear behind a fast blade, from where it is back to where it was.
  const WAKE = [`#version 300 es
    layout(location = 0) in vec4 at;
    layout(location = 1) in float out_;
    uniform vec2 turn;
    uniform vec4 frame;
    out vec2 told;
    void main() {
      vec3 p = vec3(at.x * turn.x + at.y * turn.y, at.y * turn.x - at.x * turn.y, max(at.z, 0.));
      told = vec2(at.w, out_);
      gl_Position = vec4((p.x - frame.x) * frame.z - 1., 1. - (-p.y * .64 - p.z * .80 - frame.y) * frame.w, -(-p.y * .768 + p.z * .667) / 8., 1.);
    }`,
  `#version 300 es
    precision highp float;
    in vec2 told;
    layout(location = 0) out vec4 painted;
    layout(location = 1) out vec4 shape;
    void main() {
      vec3 c = mix(vec3(1., .97, .88), vec3(1., .74, .42), smoothstep(.1, .7, told.x));
      painted = vec4(mix(c, vec3(.86, .30, .18), smoothstep(.55, 1., told.x - .25 * told.y)), 1.);
      shape = vec4(.5, .5, .99, 0.);
    }`];

  // Ink between and round the shapes, the team's hot rim on the lit edge and shade on the other.
  const FINISH = [`#version 300 es
    void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`,
  `#version 300 es
    precision highp float;
    uniform sampler2D colors, shapes;
    uniform highp sampler2D depths;
    uniform float density, blue;
    uniform ivec2 size;
    out vec4 result;
    const vec3 INK = vec3(.082, .031, .055);
    // Outside the picture there is nobody.
    bool within(ivec2 p) { return all(greaterThanEqual(p, ivec2(0))) && all(lessThan(p, size)); }
    float cover(ivec2 p) { return within(p) ? texelFetch(colors, p, 0).a : 0.; }
    float cover(vec2 off) { return cover(ivec2(floor(gl_FragCoord.xy + off * density))); }
    float far(ivec2 p) { return cover(p) > .5 ? texelFetch(depths, p, 0).r * 16. : 40.; }
    vec3 way(vec2 told) { vec2 n = told * 2. - 1.; return vec3(n, sqrt(max(0., 1. - dot(n, n)))); }
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      vec4 color = texelFetch(colors, p, 0);
      if (color.a < .5) {
        // The ink round him is a little wider than what lies between two pixels.
        float around = 0.;
        for (int i = 0; i < 12; i++) { float a = float(i) * .5236; around = max(around, cover(vec2(cos(a), sin(a)) * (i % 2 == 0 ? .028 : .020))); }
        result = vec4(INK, 1.) * around;
        return;
      }
      vec4 shape = texelFetch(shapes, p, 0);
      vec3 n = way(shape.xy);
      float here = far(p), lines = 0.;
      ivec2 steps[4] = ivec2[4](ivec2(1, 0), ivec2(0, 1), ivec2(1, 1), ivec2(1, -1));
      for (int i = 0; i < 4; i++) {
        ivec2 one = p - steps[i], other = p + steps[i];
        float a = far(one), b = far(other);
        lines = max(lines, clamp((max(max(a, b) - here, 0.) - abs(min(a, b) - here) * 1.5 - .045) / .05, 0., 1.));
        if (cover(one) > .5) {
          vec4 beside = texelFetch(shapes, one, 0);
          if (abs(beside.z - shape.z) > .02) lines = max(lines, .55);
          lines = max(lines, clamp((.35 - dot(n, way(beside.xy))) / .5, 0., 1.) * .6);
        }
      }
      lines *= shape.w;
      vec3 paint = mix(color.rgb, INK, lines);
      float edge = 1. - cover(vec2(-.030, .0165)), away = 1. - cover(vec2(.06, -.06));
      vec3 rim = mix(vec3(1., .604, .353), vec3(.42, .74, 1.), blue);
      paint = mix(paint, rim * (.55 + .45 * max(paint.r, max(paint.g, paint.b))), .80 * edge);
      result = vec4(paint * (1. - away * vec3(.42, .50, .34)), 1.);
    }`];

  window.HadesLiveShaders = { SHADOW, BODY, WAKE, FINISH };
})();
