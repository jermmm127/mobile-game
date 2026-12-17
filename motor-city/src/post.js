'use strict';
// Post-processing: scene -> render target -> bloom chain -> composite (FXAA, grading, vignette, grain).
(function () {
  const P = (MC.post = { on: false });
  let R, rt, q1, q2, e1, e2, quad, oscene, ocam, mBright, mBlur, mDown, mComp, level = 'high', W = 0, H = 0;
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const opts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false };

  function mk(fs, uniforms) {
    return new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
  }

  P.init = function (renderer) {
    R = renderer;
    oscene = new THREE.Scene();
    ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    quad.frustumCulled = false;
    oscene.add(quad);
    // bright pass + 4x4 downsample (four bilinear taps cover a 4x4 block)
    mBright = mk(
      'uniform sampler2D t; uniform vec2 px; uniform float thr; varying vec2 vUv;' +
      'vec3 b(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; float l = max(c.r, max(c.g, c.b));' +
      ' float k = clamp((l - thr + 0.18) / 0.36, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k); return c * k * max(l - thr * 0.6, 0.0) / max(l, 1e-4); }' +
      'void main(){ vec3 c = b(vec2(-1.0,-1.0)) + b(vec2(1.0,-1.0)) + b(vec2(-1.0,1.0)) + b(vec2(1.0,1.0)); gl_FragColor = vec4(c * 0.25, 1.0); }',
      { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0.72 } });
    // 9-tap gaussian using 5 linear samples
    mBlur = mk(
      'uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;' +
      'void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227027;' +
      ' vec2 o1 = dir * 1.384615, o2 = dir * 3.230769;' +
      ' c += (texture2D(t, vUv + o1).rgb + texture2D(t, vUv - o1).rgb) * 0.316216;' +
      ' c += (texture2D(t, vUv + o2).rgb + texture2D(t, vUv - o2).rgb) * 0.070270;' +
      ' gl_FragColor = vec4(c, 1.0); }',
      { t: { value: null }, dir: { value: new THREE.Vector2() } });
    mDown = mk(
      'uniform sampler2D t; uniform vec2 px; varying vec2 vUv;' +
      'void main(){ vec3 c = texture2D(t, vUv + vec2(-px.x,-px.y)).rgb + texture2D(t, vUv + vec2(px.x,-px.y)).rgb + texture2D(t, vUv + vec2(-px.x,px.y)).rgb + texture2D(t, vUv + px).rgb; gl_FragColor = vec4(c * 0.25, 1.0); }',
      { t: { value: null }, px: { value: new THREE.Vector2() } });
    mComp = mk(
      '#define FXAA_RS 0.125\n#define FXAA_RM 0.0078125\n#define FXAA_SP 8.0\n' +
      'uniform sampler2D t; uniform sampler2D b1; uniform sampler2D b2; uniform vec2 px; uniform float bloom; uniform float bloom2;' +
      ' uniform float time; uniform float fxaa; uniform float ca; uniform float grain; uniform float vig; uniform float sat; uniform float con;' +
      ' uniform vec3 tintS; uniform vec3 tintH; uniform float flash; varying vec2 vUv;' +
      'float lu(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }' +
      'vec3 fx(vec2 uv){' +
      ' vec3 nw = texture2D(t, uv + vec2(-1.0,-1.0) * px).rgb, ne = texture2D(t, uv + vec2(1.0,-1.0) * px).rgb;' +
      ' vec3 sw = texture2D(t, uv + vec2(-1.0,1.0) * px).rgb, se = texture2D(t, uv + vec2(1.0,1.0) * px).rgb; vec3 m = texture2D(t, uv).rgb;' +
      ' float lnw = lu(nw), lne = lu(ne), lsw = lu(sw), lse = lu(se), lm = lu(m);' +
      ' float mn = min(lm, min(min(lnw, lne), min(lsw, lse))), mx = max(lm, max(max(lnw, lne), max(lsw, lse)));' +
      ' if (mx - mn < max(0.0312, mx * 0.125)) return m;' +
      ' vec2 d = vec2(-((lnw + lne) - (lsw + lse)), ((lnw + lsw) - (lne + lse)));' +
      ' float dr = max((lnw + lne + lsw + lse) * (0.25 * FXAA_RS), FXAA_RM);' +
      ' float rc = 1.0 / (min(abs(d.x), abs(d.y)) + dr); d = clamp(d * rc, vec2(-FXAA_SP), vec2(FXAA_SP)) * px;' +
      ' vec3 a = 0.5 * (texture2D(t, uv + d * (1.0/3.0 - 0.5)).rgb + texture2D(t, uv + d * (2.0/3.0 - 0.5)).rgb);' +
      ' vec3 bb = a * 0.5 + 0.25 * (texture2D(t, uv + d * -0.5).rgb + texture2D(t, uv + d * 0.5).rgb);' +
      ' float lb = lu(bb); return (lb < mn || lb > mx) ? a : bb; }' +
      'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }' +
      'void main(){ vec2 uv = vUv; vec2 cc = uv - 0.5; float r2 = dot(cc, cc);' +
      ' vec3 c = fxaa > 0.5 ? fx(uv) : texture2D(t, uv).rgb;' +
      ' if (ca > 0.0) { vec2 o = cc * r2 * ca; c.r = texture2D(t, uv + o).r; c.b = texture2D(t, uv - o).b; }' +
      ' c += texture2D(b1, uv).rgb * bloom + texture2D(b2, uv).rgb * bloom2;' +
      ' float l = lu(c);' +
      ' c = mix(vec3(l), c, sat);' +
      ' c += tintS * (1.0 - smoothstep(0.0, 0.5, l)) + tintH * smoothstep(0.45, 1.0, l);' +
      ' c = clamp(c, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), con);' +
      ' c *= 1.0 - vig * smoothstep(0.12, 0.75, r2 * 1.6);' +
      ' c += (h(uv * 731.0 + time) - 0.5) * grain;' +
      ' c = mix(c, vec3(1.0, 0.96, 0.9), flash);' +
      ' gl_FragColor = vec4(c, 1.0); }',
      {
        t: { value: null }, b1: { value: null }, b2: { value: null }, px: { value: new THREE.Vector2() },
        bloom: { value: 0.6 }, bloom2: { value: 0.4 }, time: { value: 0 }, fxaa: { value: 1 }, ca: { value: 0 }, grain: { value: 0.03 },
        vig: { value: 0.32 }, sat: { value: 1.12 }, con: { value: 0.22 }, tintS: { value: new THREE.Vector3(-0.01, 0.012, 0.03) },
        tintH: { value: new THREE.Vector3(0.03, 0.012, -0.02) }, flash: { value: 0 },
      });
    P.mats = { mBright, mBlur, mComp };
  };

  function freeAll() { for (const t of [rt, q1, q2, e1, e2]) if (t) t.dispose(); rt = q1 = q2 = e1 = e2 = null; }

  P.setLevel = function (lv, enabled) {
    level = lv; P.on = !!enabled && !!R;
    W = H = 0; freeAll();
    if (P.on) P.resize();
  };

  P.resize = function () {
    if (!P.on) return;
    const v = R.getDrawingBufferSize(new THREE.Vector2());
    const w = Math.max(2, v.x | 0), h = Math.max(2, v.y | 0);
    if (w === W && h === H && rt) return;
    W = w; H = h; freeAll();
    const msaa = level !== 'low' && R.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget;
    if (msaa) { rt = new THREE.WebGLMultisampleRenderTarget(w, h, Object.assign({}, opts, { depthBuffer: true })); rt.samples = level === 'high' ? 4 : 2; }
    else rt = new THREE.WebGLRenderTarget(w, h, Object.assign({}, opts, { depthBuffer: true }));
    P.msaa = !!msaa;
    const qw = Math.max(1, (w / 4) | 0), qh = Math.max(1, (h / 4) | 0);
    q1 = new THREE.WebGLRenderTarget(qw, qh, opts); q2 = new THREE.WebGLRenderTarget(qw, qh, opts);
    if (level !== 'low') {
      const ew = Math.max(1, (w / 8) | 0), eh = Math.max(1, (h / 8) | 0);
      e1 = new THREE.WebGLRenderTarget(ew, eh, opts); e2 = new THREE.WebGLRenderTarget(ew, eh, opts);
    }
  };

  function pass(mat, target) { quad.material = mat; R.setRenderTarget(target); R.render(oscene, ocam); }
  function blur(a, b) {
    mBlur.uniforms.t.value = a.texture; mBlur.uniforms.dir.value.set(1 / a.width, 0); pass(mBlur, b);
    mBlur.uniforms.t.value = b.texture; mBlur.uniforms.dir.value.set(0, 1 / a.height); pass(mBlur, a);
  }

  // night: 0..1, t: seconds, fl: 0..1 screen flash
  P.render = function (scene, camera, night, t, fl) {
    if (!P.on || !rt) { R.setRenderTarget(null); R.render(scene, camera); return; }
    R.setRenderTarget(rt); R.render(scene, camera);
    const ac = R.autoClear; R.autoClear = false;
    mBright.uniforms.t.value = rt.texture; mBright.uniforms.px.value.set(1 / W, 1 / H);
    mBright.uniforms.thr.value = 0.78 - night * 0.2;
    pass(mBright, q1);
    blur(q1, q2);
    const u = mComp.uniforms;
    if (e1) {
      mDown.uniforms.t.value = q1.texture; mDown.uniforms.px.value.set(0.5 / q1.width, 0.5 / q1.height);
      pass(mDown, e1); blur(e1, e2); u.b2.value = e1.texture;
    } else u.b2.value = q1.texture;
    u.t.value = rt.texture; u.b1.value = q1.texture; u.px.value.set(1 / W, 1 / H);
    u.bloom.value = 0.45 + night * 0.55; u.bloom2.value = e1 ? 0.35 + night * 0.55 : 0;
    u.fxaa.value = P.msaa ? 0 : 1;
    u.ca.value = level === 'high' ? 0.012 : 0;
    u.grain.value = level === 'low' ? 0 : 0.022;
    u.time.value = (t || 0) % 100;
    u.sat.value = 1.1 + night * 0.08;
    u.vig.value = 0.3 + night * 0.12;
    u.tintS.value.set(-0.012, 0.01 + night * 0.004, 0.03 + night * 0.02);
    u.tintH.value.set(0.035 - night * 0.01, 0.014, -0.02);
    u.flash.value = fl || 0;
    pass(mComp, null);
    R.autoClear = ac;
  };

  // ---------------------------------------------------------------- sky environment for PBR reflections
  let pm, envScene, envGeo, envRT, envKey = '';
  const _c = new THREE.Color(), _d = new THREE.Vector3();
  P.envInit = function (renderer) {
    if (pm) return;
    pm = new THREE.PMREMGenerator(renderer);
    envScene = new THREE.Scene();
    envGeo = new THREE.SphereGeometry(10, 48, 24);
    envGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(envGeo.attributes.position.count * 3), 3));
    envScene.add(new THREE.Mesh(envGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  };
  // top/hor: sky colours, sun: direction, day 0..1, night city glow
  P.envUpdate = function (scene, top, hor, sun, sunCol, day) {
    if (!pm) return;
    const key = [top.r, top.g, hor.r, hor.b, sun.x, sun.y].map((v) => Math.round(v * 14)).join(',');
    if (key === envKey && envRT) return;
    envKey = key;
    const pos = envGeo.attributes.position, col = envGeo.attributes.color;
    const sd = _d.copy(sun).normalize();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / 10, y = pos.getY(i) / 10, z = pos.getZ(i) / 10;
      const az = Math.atan2(z, x);
      // jagged skyline band around the horizon
      const sky = 0.04 + 0.09 * Math.abs(Math.sin(az * 7.0) * Math.sin(az * 3.3 + 1.0));
      if (y < -0.02) _c.setRGB(0.07, 0.07, 0.08).lerp(hor, 0.12);
      else if (y < sky) { _c.copy(hor).multiplyScalar(0.32 + day * 0.1); _c.r += 0.02; if (day < 0.4) _c.offsetHSL(0.06, 0.2, 0.06 * (1 - day)); }
      else _c.copy(hor).lerp(top, Math.pow(Math.min(1, y), 0.55));
      const s = Math.max(0, x * sd.x + y * sd.y + z * sd.z);
      const k = Math.pow(s, 24) * 3.0 * (0.2 + day * 0.8);
      _c.r += sunCol.r * k; _c.g += sunCol.g * k; _c.b += sunCol.b * k;
      col.setXYZ(i, _c.r, _c.g, _c.b);
    }
    col.needsUpdate = true;
    const old = envRT;
    envRT = pm.fromScene(envScene, 0.02);
    scene.environment = envRT.texture;
    if (old) old.dispose();
  };
})();
