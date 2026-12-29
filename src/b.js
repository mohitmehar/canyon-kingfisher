
// ---------- carved stone columns with a glowing band at each gap edge ----------
var COL_R = 1.65, GATE_N = 7, SPACING = 17;
var stoneTex = (function () {
  var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d'), i;
  g.fillStyle = '#c9b996'; g.fillRect(0, 0, 256, 256);
  for (i = 0; i < 7000; i++) {
    var v = 150 + Math.floor(R() * 90);
    g.fillStyle = 'rgba(' + v + ',' + (v - 10) + ',' + (v - 34) + ',' + (0.2 + R() * 0.3) + ')';
    g.fillRect(R() * 256, R() * 256, 1 + R() * 3, 1 + R() * 3);
  }
  for (i = 0; i < 26; i++) {                         // weather stains running down
    var x = R() * 256, gr = g.createLinearGradient(0, 0, 0, 256), a = 0.10 + R() * 0.16;
    gr.addColorStop(0, 'rgba(70,58,40,' + a + ')'); gr.addColorStop(1, 'rgba(70,58,40,0)');
    g.fillStyle = gr; g.fillRect(x, R() * 100, 3 + R() * 12, 256);
  }
  for (var y = 0; y < 256; y += 128) {               // drum joints and block joints
    g.fillStyle = 'rgba(46,38,28,.75)'; g.fillRect(0, y, 256, 4);
    g.fillStyle = 'rgba(255,246,222,.35)'; g.fillRect(0, y + 4, 256, 2);
    for (x = (y ? 64 : 0); x < 256; x += 128) { g.fillStyle = 'rgba(46,38,28,.6)'; g.fillRect(x, y, 3, 128); g.fillStyle = 'rgba(255,246,222,.25)'; g.fillRect(x + 3, y, 2, 128); }
  }
  g.strokeStyle = 'rgba(48,40,30,.5)'; g.lineWidth = 1.2;
  for (i = 0; i < 18; i++) {                         // cracks
    x = R() * 256; y = R() * 256; g.beginPath(); g.moveTo(x, y);
    for (var s = 0; s < 6; s++) { x += (R() - 0.5) * 20; y += 5 + R() * 12; g.lineTo(x, y); }
    g.stroke();
  }
  for (i = 0; i < 90; i++) {                         // pits and lichen
    g.fillStyle = R() < 0.6 ? 'rgba(60,50,36,' + (0.15 + R() * 0.25) + ')' : 'rgba(214,170,60,' + (0.12 + R() * 0.2) + ')';
    g.beginPath(); g.arc(R() * 256, R() * 256, 1 + R() * 5, 0, 7); g.fill();
  }
  var t = canvasTex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
var runeTex = (function () {                          // made-up glyphs: strokes between points of a small grid
  var c = document.createElement('canvas'); c.width = 512; c.height = 64; var g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 64);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 5;
  for (var i = 0; i < 16; i++) {
    var ox = i * 32 + 7, pts = [];
    for (var a = 0; a < 3; a++) for (var b = 0; b < 4; b++) pts.push([ox + a * 9, 13 + b * 12.6]);
    var p = pts[Math.floor(R() * 12)]; g.beginPath(); g.moveTo(p[0], p[1]);
    for (var s = 0; s < 3 + Math.floor(R() * 3); s++) { p = pts[Math.floor(R() * 12)]; g.lineTo(p[0], p[1]); }
    g.stroke();
    if (R() < 0.6) { p = pts[Math.floor(R() * 12)]; g.beginPath(); g.arc(p[0], p[1], 2.6, 0, 7); g.fill(); }
    if (R() < 0.4) { g.beginPath(); g.arc(ox + 9, 32, 7, R() * 3, R() * 3 + 3.4); g.stroke(); }
  }
  g.fillRect(0, 2, 512, 3); g.fillRect(0, 59, 512, 3);
  var t = canvasTex(c, false); t.wrapS = THREE.RepeatWrapping; return t;
})();
var colGeo = (function () {
  var P = [[0, 0], [0.7, 0], [1.3, 0], [1.56, -0.02], [1.65, -0.10], [1.65, -0.30], [1.58, -0.38], [1.50, -0.40], [1.46, -0.52], [1.38, -0.72], [1.31, -0.90],
    [1.37, -0.96], [1.37, -1.04], [1.27, -1.10], [1.24, -1.14], [1.24, -1.55], [1.24, -1.96], [1.27, -2.00], [1.35, -2.06], [1.35, -2.14], [1.27, -2.20]], k, len = [0];
  for (k = 1; k <= 36; k++) P.push([1.25, -2.2 - k * 1.15]);
  for (k = 1; k < P.length; k++) len.push(len[k - 1] + Math.sqrt(Math.pow(P[k][0] - P[k - 1][0], 2) + Math.pow(P[k][1] - P[k - 1][1], 2)));
  var N = 24;
  return gridGeo(P.length, N, function (r, c) {
    var a = c / N * 6.2832, pr = P[r], wob = 0;
    if (r > 2 && (r < 13 || r > 17)) wob = (vnoise(c / N * 6, pr[1] * 0.45, 6, 91) - 0.5) * 0.08 + (vnoise(c / N * 12, pr[1] * 1.1, 12, 93) - 0.5) * 0.04;
    var rad = pr[0] * (1 + wob);
    return [Math.sin(a) * rad, pr[1], Math.cos(a) * rad, c / N * 4, len[r] / 2.4, 1];
  }, function (p, r) { return [p[0], r < 4 ? 0.6 : 0.02, p[2]]; });
})();
var colU = { uStone: { value: stoneTex }, uRunes: { value: runeTex }, uPulse: { value: 0 } };
var matCol = shaderMat(
  ['varying vec3 vWP; varying vec3 vN; varying vec2 vUv; varying float vLy; varying float vVis;',
   'void main(){ vUv=uv; vLy=position.y; vec4 wp=modelMatrix*(instanceMatrix*vec4(position,1.0)); vWP=wp.xyz;',
   '  vN=normalize(mat3(modelMatrix)*(mat3(instanceMatrix)*normal)); vVis=sunVis(wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }'].join('\n'),
  ['varying vec3 vWP; varying vec3 vN; varying vec2 vUv; varying float vLy; varying float vVis;',
   'uniform sampler2D uStone; uniform sampler2D uRunes; uniform float uPulse;',
   'void main(){',
   '  passedFade(vWP.z);',
   '  vec3 N=normalize(vN); vec3 st=texture2D(uStone,vUv).rgb; vec4 n2=texture2D(uNoise,vUv*vec2(0.5,0.35));',
   '  vec3 alb=pow(st,vec3(2.2))*vec3(1.42,1.34,1.20);',
   '  float bv=(vLy+1.98)/0.86; float inBand=step(0.0,bv)*step(bv,1.0);',
   '  alb*=mix(1.0,0.34,inBand);',
   '  float moss=clamp(smoothstep(0.4,0.8,N.y)*0.9+smoothstep(0.58,0.72,n2.r*0.8+n2.g*0.3)*(1.0-inBand),0.0,1.0);',
   '  alb=mix(alb,mix(vec3(0.035,0.12,0.018),vec3(0.20,0.34,0.04),n2.g),moss*0.9);',
   '  alb=mix(alb,alb*vec3(0.32,0.52,0.40),smoothstep(2.2,0.2,vWP.y));',
   '  N=bump(N,vWP,dot(st,vec3(0.33))*0.12,1.0);',
   '  vec3 col=shade(alb,N,1.0,vVis,vWP);',
   '  float rune=texture2D(uRunes,vec2(vUv.x*0.25,bv)).r*inBand;',
   '  float line=1.0-smoothstep(0.035,0.07,abs(vLy+0.20));',
   '  vec3 glow=vec3(0.16,1.50,1.25)*(rune*2.6+line*1.7)*(1.0+uPulse*2.5);',
   '  float fa=fogAmt(vWP);',
   '  col=mix(col,hazeCol(normalize(vWP-cameraPosition)),fa)+glow*(1.0-0.55*fa);',
   '  gl_FragColor=vec4(col,1.0);'].join('\n'), colU);
var colLo = new THREE.InstancedMesh(colGeo, matCol, GATE_N), colHi = new THREE.InstancedMesh(colGeo, matCol, GATE_N);
colLo.frustumCulled = colHi.frustumCulled = false; scene.add(colLo, colHi);
var gateRing = (function () {
  var p = [], u = [], ix = [], n = 0;
  for (var q = 0; q <= 20; q++) {
    var a = q / 20 * 6.2832; p.push(Math.cos(a) * 1.15, 0.05, Math.sin(a) * 1.15, Math.cos(a) * 2.7, 0.05, Math.sin(a) * 2.7); u.push(a * 1.4, 0, a * 1.4, 1);
    if (q) ix.push(n - 2, n, n - 1, n - 1, n, n + 1);
    n += 2;
  }
  var m = new THREE.InstancedMesh(rawGeo({ position: [p, 3], uv: [u, 2] }, ix), matFoamGate, GATE_N); m.frustumCulled = false; scene.add(m); return m;
})();
// vines that hang on each column (they stop short of the glowing bands so the gap stays clean)
var CARDS_PER_GATE = 8, gateCards, gates = [];
(function () {
  var items = [];
  for (var gi = 0; gi < GATE_N; gi++) {
    var cards = [];
    for (var k = 0; k < CARDS_PER_GATE; k++) {
      var lo = k < 4, len = lo ? 2 + R() * 3.5 : 3 + R() * 6, curt = R() < 0.2, c = leafTint(1.05);
      cards.push({ lo: lo, phi: (R() - 0.5) * 3.6, dy: lo ? -2.22 : 2.22 + len, w: curt ? 1.8 + R() : 1.1 + R() * 0.6, h: -len });
      items.push([curt ? 10 : (R() < 0.7 ? 8 : 9), 0, 0, 0, 1, 1, 0, c[0], c[1], c[2], 0.6]);
    }
    gates.push({ z: 0, bottom: 0, top: 0, passed: false, rot: 0, cards: cards });
  }
  gateCards = cardMesh(items, matGateLeaf); scene.add(gateCards);
})();
var FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI), AX_Y = new THREE.Vector3(0, 1, 0);
var qy = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3(0, 0, 0), mat4 = new THREE.Matrix4();
function placeGates() {
  for (var i = 0; i < GATE_N; i++) {
    var gt = gates[i], gone = gt.z > 6.4, sc = gone ? ZERO : ONE;
    qy.setFromAxisAngle(AX_Y, gt.rot);
    mat4.compose(tv.set(0, gt.bottom, gt.z), qy, sc); colLo.setMatrixAt(i, mat4);
    mat4.compose(tv.set(0, 0, gt.z), qy, gt.z > 3.5 ? ZERO : ONE); gateRing.setMatrixAt(i, mat4);
    qy.multiply(FLIP); mat4.compose(tv.set(0, gt.top, gt.z), qy, sc); colHi.setMatrixAt(i, mat4);
    for (var k = 0; k < CARDS_PER_GATE; k++) {
      var cd = gt.cards[k];
      dummy.position.set(Math.sin(cd.phi) * 1.36, (cd.lo ? gt.bottom : gt.top) + cd.dy, gt.z + Math.cos(cd.phi) * 1.36);
      dummy.rotation.set(0, cd.phi, 0); dummy.scale.set(gone ? 0 : cd.w, cd.h, 1); dummy.updateMatrix(); gateCards.setMatrixAt(i * CARDS_PER_GATE + k, dummy.matrix);
    }
  }
  dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
  colLo.instanceMatrix.needsUpdate = colHi.instanceMatrix.needsUpdate = gateRing.instanceMatrix.needsUpdate = gateCards.instanceMatrix.needsUpdate = true;
}
function setGate(gt, z, centre, gap) {
  gt.bottom = centre - gap / 2; gt.top = centre + gap / 2; gt.passed = false; gt.z = z; gt.rot = R() * 6;
}

// ---------- the kingfisher: smooth body, layered feathered wings with a wrist, fanned tail ----------
scene.add(new THREE.HemisphereLight(col(0xcfe6ff), col(0x1f5a50), 0.62));
var sunLight = new THREE.DirectionalLight(col(0xffc58a), 1.5); sunLight.position.copy(SUN_L).multiplyScalar(50); scene.add(sunLight);
var fillLight = new THREE.DirectionalLight(col(0xdfeaff), 0.62); fillLight.position.set(2, 7, 9); scene.add(fillLight);

var bird = new THREE.Group(), wings = [], tailG, BIRD_R = 0.36;
var featherTex = (function () {
  var c = document.createElement('canvas'); c.width = 256; c.height = 256; var g = c.getContext('2d');
  // each feather: [outer vane, inner vane, tip, spot]
  var kinds = [['hsl(204,88%,40%)', 'hsl(214,50%,15%)', 'hsl(216,55%,9%)', null], ['hsl(194,92%,42%)', 'hsl(204,85%,30%)', 'hsl(208,70%,18%)', null],
    ['hsl(187,90%,45%)', 'hsl(192,90%,38%)', 'hsl(196,80%,30%)', 'hsl(174,95%,80%)'], ['hsl(27,94%,56%)', 'hsl(20,88%,46%)', 'hsl(16,80%,38%)', null]];
  for (var i = 0; i < 4; i++) {
    var k = kinds[i]; g.save(); g.translate(i * 64, 0);
    function shape() { g.beginPath(); g.moveTo(32, 254); g.bezierCurveTo(4, 200, 5, 70, 14, 26); g.quadraticCurveTo(32, -6, 50, 26); g.bezierCurveTo(59, 70, 60, 200, 32, 254); g.closePath(); }
    shape(); g.save(); g.clip();
    var gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, k[2]); gr.addColorStop(0.22, k[0]); gr.addColorStop(1, k[0]);
    g.fillStyle = gr; g.fillRect(0, 0, 32, 256);
    gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, k[2]); gr.addColorStop(0.25, k[1]); gr.addColorStop(1, k[1]);
    g.fillStyle = gr; g.fillRect(32, 0, 32, 256);
    g.lineWidth = 0.8;
    for (var y = 20; y < 260; y += 5) {              // barbs
      g.strokeStyle = 'rgba(0,10,30,.28)'; g.beginPath(); g.moveTo(32, y); g.lineTo(2, y - 26); g.moveTo(32, y); g.lineTo(62, y - 26); g.stroke();
      g.strokeStyle = 'rgba(190,250,255,.16)'; g.beginPath(); g.moveTo(32, y + 2); g.lineTo(2, y - 24); g.moveTo(32, y + 2); g.lineTo(62, y - 24); g.stroke();
    }
    if (k[3]) { g.fillStyle = k[3]; g.beginPath(); g.ellipse(32, 36, 9, 13, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(22, 76, 3, 5, 0, 0, 7); g.ellipse(43, 84, 3, 5, 0, 0, 7); g.fill(); }
    var eg = g.createLinearGradient(0, 0, 64, 0); eg.addColorStop(0, 'rgba(0,8,24,.5)'); eg.addColorStop(0.2, 'rgba(0,8,24,0)'); eg.addColorStop(0.8, 'rgba(0,8,24,0)'); eg.addColorStop(1, 'rgba(0,8,24,.5)');
    g.fillStyle = eg; g.fillRect(0, 0, 64, 256);
    g.restore();
    g.strokeStyle = 'rgba(235,250,255,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(32, 252); g.lineTo(32, 16); g.stroke();   // shaft
    g.restore();
  }
  return canvasTex(c, true);
})();
function sheen(mat, k, ks) {            // iridescence: teal plumage shifts toward green and violet at glancing angles
  mat.onBeforeCompile = function (sh) {
    sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>',
      'gl_FragColor.rgb-=reflectedLight.directSpecular*' + ks.toFixed(2) + ';\n' +
      'float sfr=pow(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),2.0);\n' +
      'float cool=smoothstep(0.02,0.22,diffuseColor.b-diffuseColor.r);\n' +
      'gl_FragColor.rgb+=cool*mix(vec3(0.0,0.50,0.42),vec3(0.22,0.26,1.0),sfr)*(0.10+0.90*sfr)*' + k.toFixed(2) + ';\n' +
      '#include <tonemapping_fragment>');
  };
  return mat;
}
// one feather: a strip that droops a little toward its tip. ang 0 points backward, positive swings outward.
function addFeather(A, rx, ry, rz, ang, len, wid, type, droop) {
  var dx = Math.sin(ang), dz = Math.cos(ang), ax = Math.cos(ang) * wid * 0.5, az = -Math.sin(ang) * wid * 0.5, n = A.p.length / 3, u0 = type * 0.25;
  for (var s = 0; s <= 3; s++) {
    var t = s / 3, cx = rx + dx * len * t, cy = ry - droop * t * t * len, cz = rz + dz * len * t;
    A.p.push(cx - ax, cy, cz - az, cx + ax, cy, cz + az); A.n.push(0, 1, 0, 0, 1, 0); A.u.push(u0 + 0.008, t, u0 + 0.242, t);
    if (s) A.i.push(n + s * 2 - 2, n + s * 2, n + s * 2 - 1, n + s * 2 - 1, n + s * 2, n + s * 2 + 1);
  }
}
function featherGeo(A) { return rawGeo({ position: [A.p, 3], normal: [A.n, 3], uv: [A.u, 2] }, A.i); }
function newA() { return { p: [], n: [], u: [], i: [] }; }
var matFeather = sheen(new THREE.MeshStandardMaterial({ map: featherTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.78, metalness: 0 }), 0.45, 0.92);
(function () {
  var rig = new THREE.Group(); rig.scale.setScalar(1.32); bird.add(rig);
  var C = { teal: col(0x0a70b4), tealD: col(0x083a7a), azure: col(0x2fc8ff), speck: col(0x7ff0f0), orange: col(0xf37a16), pale: col(0xffab52), white: col(0xfff6e2), dark: col(0x141c24), red: col(0xd8481c) };
  var tc = new THREE.Color();
  function paint(geo, fn) {
    var p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (var i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), tc); c[i * 3] = tc.r; c[i * 3 + 1] = tc.g; c[i * 3 + 2] = tc.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
  }
  // body: a lathe profile from chest to rump, slightly flattened
  var prof = [[0.02, -0.44], [0.11, -0.41], [0.20, -0.32], [0.255, -0.18], [0.275, -0.04], [0.26, 0.10], [0.215, 0.24], [0.15, 0.37], [0.085, 0.46], [0.02, 0.52]], pts = [];
  var curve = new THREE.SplineCurve(prof.map(function (q) { return new THREE.Vector2(q[0], q[1]); }));
  for (var i = 0; i <= 22; i++) pts.push(curve.getPoint(i / 22));
  var body = new THREE.LatheGeometry(pts, 30); body.rotateX(Math.PI / 2); body.scale(0.92, 0.84, 1);
  paint(body, function (x, y, z, o) {
    var wob = Math.sin(z * 60 + x * 40) * 0.012, up = sstep(-0.045, 0.035, y + wob - 0.01);
    o.copy(C.orange).lerp(C.pale, sstep(-0.10, -0.26, y));
    tc.lerp(tc.clone().copy(C.tealD).lerp(C.teal, sstep(0.0, 0.2, y)), up);
    o.lerp(C.azure, (1 - sstep(0.045, 0.11, Math.abs(x))) * sstep(-0.16, 0.0, z) * up);
  });
  var head = new THREE.SphereGeometry(0.235, 30, 22); head.scale(1, 0.94, 1.08); head.translate(0, 0.13, -0.40);
  paint(head, function (x, y, z, o) {
    var hy = y - 0.13, hz = z + 0.40, ax = Math.abs(x);
    var crown = sstep(-0.05, 0.03, hy + Math.max(hz, 0) * 0.35 + Math.sin(x * 70) * 0.008);
    o.copy(C.orange);
    o.lerp(C.white, sstep(-0.08, -0.14, hy) * sstep(0.04, -0.06, hz));                                 // throat
    o.lerp(C.white, sstep(0.07, 0.12, ax) * sstep(-0.01, 0.05, hz) * sstep(0.19, 0.12, hz) * sstep(-0.15, -0.08, hy));   // neck patch
    var sp = Math.sin(z * 120) * Math.sin(x * 95 + z * 45) > 0.3 ? 0.55 : 0;
    o.lerp(tc.clone().copy(C.tealD).lerp(C.teal, 0.6).lerp(C.speck, sp), crown);
    o.lerp(C.dark, sstep(0.10, 0.14, ax) * sstep(-0.10, -0.16, hz) * sstep(0.07, 0.02, Math.abs(hy - 0.03)) * 0.8);     // eye stripe
  });
  var scaleTex = (function () {
    var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d');
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, 128, 128);
    for (var y = -8; y < 136; y += 8) for (var x = -8; x < 136; x += 16) {
      var ox = x + ((y / 8) % 2 ? 8 : 0);
      var gr = g.createRadialGradient(ox, y, 1, ox, y, 10); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#e2e2e2'); gr.addColorStop(1, '#b4b4b4');
      g.fillStyle = gr; g.beginPath(); g.ellipse(ox, y, 8.5, 10, 0, 0, 3.1416); g.fill();
    }
    var t = canvasTex(c, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 4); return t;
  })();
  var matBody = sheen(new THREE.MeshStandardMaterial({ vertexColors: true, map: scaleTex, bumpMap: scaleTex, bumpScale: 0.006, roughness: 0.68, side: THREE.DoubleSide }), 0.5, 0.6);
  rig.add(new THREE.Mesh(merge([body, head]), matBody));

  // beak and eyes
  var beak = new THREE.ConeGeometry(0.06, 0.52, 12, 4); beak.rotateX(-Math.PI / 2); beak.scale(1, 0.78, 1); beak.translate(0, 0.115, -0.86);
  paint(beak, function (x, y, z, o) { o.copy(C.dark).lerp(C.red, sstep(0.115, 0.095, y) * sstep(-0.95, -0.66, z) * 0.9); });
  var hard = [beak];
  for (var sd = -1; sd <= 1; sd += 2) {
    var eye = new THREE.SphereGeometry(0.044, 14, 10); eye.translate(sd * 0.158, 0.172, -0.505); paint(eye, function (x, y, z, o) { o.setRGB(0.004, 0.004, 0.006); }); hard.push(eye);
    var hl = new THREE.SphereGeometry(0.014, 8, 6); hl.translate(sd * 0.176, 0.192, -0.532); paint(hl, function (x, y, z, o) { o.setRGB(3, 3, 3); }); hard.push(hl);
  }
  rig.add(new THREE.Mesh(merge(hard), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22 })));

  // wings: an inner arm and an outer hand that bends at the wrist
  var arm = newA(), hand = newA(), t;
  for (i = 0; i < 6; i++) { t = i / 5; addFeather(arm, 0.04 + t * 0.34, -0.014, -0.05, 0.05 + t * 0.2, 0.27, 0.11, 3, 0.05); }
  for (i = 0; i < 7; i++) { t = i / 6; addFeather(arm, 0.02 + t * 0.40, i * 0.0012, -0.03, 0.02 + t * 0.24, 0.37 + t * 0.05, 0.115, 1, 0.10); }
  for (i = 0; i < 8; i++) { t = i / 7; addFeather(arm, t * 0.42, 0.012 + i * 0.001, -0.09, 0.05 + t * 0.26, 0.21, 0.09, 2, 0.08); }
  for (i = 0; i < 9; i++) { t = i / 8; addFeather(arm, -0.02 + t * 0.44, 0.022 + i * 0.001, -0.14, 0.15 + t * 0.3, 0.125, 0.08, 2, 0.06); }
  for (i = 0; i < 9; i++) { t = i / 8; addFeather(hand, t * 0.12, 0.011 - i * 0.0012, -0.03 - t * 0.04, 0.30 + t * 1.05, 0.40 + 0.11 * Math.sin(t * 3.1416) - (t > 0.85 ? 0.05 : 0), 0.105, 0, 0.12); }
  for (i = 0; i < 6; i++) { t = i / 5; addFeather(hand, t * 0.11, 0.016 + i * 0.001, -0.08 - t * 0.03, 0.36 + t * 0.95, 0.20, 0.085, 2, 0.08); }
  for (i = 0; i < 4; i++) { t = i / 3; addFeather(hand, -0.01 + t * 0.12, 0.024 + i * 0.001, -0.13 - t * 0.02, 0.65 + t * 0.7, 0.12, 0.075, 2, 0.06); }
  var armGeo = featherGeo(arm), handGeo = featherGeo(hand);
  for (sd = -1; sd <= 1; sd += 2) {
    var side = new THREE.Group(); side.scale.set(sd * 1.12, 1.12, 1.12); side.position.set(sd * 0.14, 0.10, -0.07);
    var root = new THREE.Group(), wrist = new THREE.Group(); wrist.position.set(0.42, 0, 0);
    root.add(new THREE.Mesh(armGeo, matFeather)); wrist.add(new THREE.Mesh(handGeo, matFeather)); root.add(wrist); side.add(root); rig.add(side);
    wings.push({ root: root, wrist: wrist });
  }
  // tail fan with bright coverts over its base
  var tl = newA();
  for (i = 0; i < 7; i++) { t = i / 6 - 0.5; addFeather(tl, t * 0.10, -Math.abs(t) * 0.012, 0, t * 0.95, 0.36 - Math.abs(t) * 0.06, 0.10, 1, 0.06); }
  for (i = 0; i < 5; i++) { t = i / 4 - 0.5; addFeather(tl, t * 0.12, 0.012, -0.08, t * 0.7, 0.2, 0.09, 2, 0.05); }
  tailG = new THREE.Group(); tailG.position.set(0, 0.03, 0.40); tailG.add(new THREE.Mesh(featherGeo(tl), matFeather)); rig.add(tailG);
  scene.add(bird);
})();

// ---------- feedback: soft shadow, splash, loose feathers ----------
function dotTexture(inner, outer) {
  var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
var shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: dotTexture('rgba(0,22,24,1)', 'rgba(0,22,24,0)'), transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }));
shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.06; shadow.renderOrder = 1; scene.add(shadow);

var splashU = { value: 0 }, splashRing, drops, dropVel = [], dropLife = 0, splashT = -1;
(function () {
  var p = [], u = [], ix = [], n = 0;
  for (var q = 0; q <= 28; q++) {
    var a = q / 28 * 6.2832; p.push(Math.cos(a) * 0.55, 0.07, Math.sin(a) * 0.55, Math.cos(a), 0.07, Math.sin(a)); u.push(a * 2, 1, a * 2, 0);
    if (q) ix.push(n - 2, n, n - 1, n - 1, n, n + 1);
    n += 2;
  }
  splashRing = new THREE.Mesh(rawGeo({ position: [p, 3], uv: [u, 2] }, ix), foamMat(splashU)); splashRing.visible = false; splashRing.frustumCulled = false; splashRing.renderOrder = 2; scene.add(splashRing);
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(56 * 3), 3));
  drops = new THREE.Points(g, new THREE.PointsMaterial({ map: dotTexture('rgba(255,255,255,1)', 'rgba(200,245,255,0)'), color: new THREE.Color(1.5, 1.7, 1.7), size: 0.3, transparent: true, depthWrite: false, sizeAttenuation: true }));
  drops.visible = false; drops.frustumCulled = false; drops.renderOrder = 6; scene.add(drops);
  for (var i = 0; i < 56; i++) dropVel.push([0, 0, 0]);
})();
function splash() {
  splashT = 0; splashRing.visible = true; drops.visible = true; dropLife = 1.5;
  var p = drops.geometry.attributes.position;
  for (var i = 0; i < 56; i++) {
    var a = Math.random() * 6.2832, s = 0.8 + Math.random() * 2.6;
    p.setXYZ(i, Math.cos(a) * 0.2, 0.1, Math.sin(a) * 0.2); dropVel[i][0] = Math.cos(a) * s; dropVel[i][1] = 3 + Math.random() * 5.5; dropVel[i][2] = Math.sin(a) * s;
  }
  p.needsUpdate = true; beep('sine', 300, 90, 0.3, 0.10);
}
var feathers = [];
(function () {
  for (var i = 0; i < 14; i++) {
    var A = newA(); addFeather(A, 0, 0, -0.24, 0, 0.48, 0.16, i % 3 === 0 ? 3 : (i % 3 === 1 ? 2 : 1), 0.1);
    var m = new THREE.Mesh(featherGeo(A), matFeather); m.visible = false; scene.add(m);
    feathers.push({ m: m, vx: 0, vy: 0, vz: 0, life: 0, sp: 0 });
  }
})();
function burst(n) {
  for (var i = 0; i < n; i++) {
    var f = feathers[i]; f.m.visible = true; f.m.position.set(0, y, 0); f.life = 1.8 + Math.random() * 1.2; f.sp = 2 + Math.random() * 6;
    f.vx = (Math.random() - 0.5) * 9; f.vy = 1.5 + Math.random() * 5.5; f.vz = (Math.random() - 0.1) * 6;
    f.m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
  }
}

// ---------- film pipeline: glow, anti-aliasing, then one grade pass (lens streak, split tone, vignette, grain) ----------
var GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, resolution: { value: new THREE.Vector2(1, 1) }, streak: { value: 0.30 }, grain: { value: 0.026 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: [
    'uniform sampler2D tDiffuse; uniform float time; uniform vec2 resolution; uniform float streak; uniform float grain;',
    'varying vec2 vUv;',
    'const vec3 LW=vec3(0.2126,0.7152,0.0722);',
    'float hash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }',
    'vec3 bright(vec3 c){ return c*smoothstep(0.80,1.0,dot(c,LW)); }',
    'vec3 toSRGB(vec3 c){ c=clamp(c,0.0,1.0); return mix(c*12.92, 1.055*pow(c,vec3(1.0/2.4))-0.055, step(0.0031308,c)); }',
    'void main(){',
    '  vec2 uv=vUv, c=uv-0.5; float r2=dot(c,c);',
    '  vec2 d=c*r2*0.005;',
    '  vec3 col=vec3(texture2D(tDiffuse,uv-d).r, texture2D(tDiffuse,uv).g, texture2D(tDiffuse,uv+d).b);',
    '  float j=hash(gl_FragCoord.xy+fract(time)*61.0); float asp=resolution.y/resolution.x;',
    '  vec3 s=vec3(0.0); float ws=0.0;',
    '  for(int i=0;i<4;i++){',
    '    float f=(float(i)+j)*0.25; float w=(1.0-f)*(1.0-f); float o=(f*0.24+0.006)*asp;',
    '    s+=(bright(texture2D(tDiffuse,uv+vec2(o,0.0)).rgb)+bright(texture2D(tDiffuse,uv-vec2(o,0.0)).rgb))*w; ws+=2.0*w;',
    '  }',
    '  col+=s/ws*vec3(1.25,0.85,0.50)*streak;',                                        // warm lens streak from the sun and the glitter
    '  float l=dot(col,LW);',
    '  col*=mix(vec3(0.84,1.0,1.10), vec3(1.07,1.0,0.92), smoothstep(0.0,0.55,l));',  // teal shadows, golden highlights
    '  col=mix(vec3(dot(col,LW)),col,mix(1.0,1.22,smoothstep(0.02,0.30,l)));',
    '  col*=1.0-0.38*smoothstep(0.12,0.62,r2);',
    '  col=toSRGB(col);',
    '  col=mix(col,col*col*(3.0-2.0*col),0.34);',
    '  float g=hash(gl_FragCoord.xy+floor(time*30.0)*17.13)-0.5;',
    '  col+=g*grain*(1.0-0.6*dot(col,LW));',
    '  gl_FragColor=vec4(col,1.0);',
    '}'].join('\n')
};
var composer = null, fxaa = null, grade = null;
try {
  if (THREE.EffectComposer && THREE.RenderPass && THREE.UnrealBloomPass && THREE.FXAAShader && THREE.ShaderPass) {
    var rt = null;
    try { if (renderer.capabilities.isWebGL2) rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat }); } catch (e) { rt = null; }
    composer = rt ? new THREE.EffectComposer(renderer, rt) : new THREE.EffectComposer(renderer);
    composer.addPass(new THREE.RenderPass(scene, camera));
    composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.7, 0.88));
    fxaa = new THREE.ShaderPass(THREE.FXAAShader); composer.addPass(fxaa);
    grade = new THREE.ShaderPass(GradeShader); composer.addPass(grade);
  }
} catch (e) { composer = null; }      // post-processing unavailable: the game draws straight to the screen instead

// ---------- sound (tiny synth and a soft river hush; starts on the first tap) ----------
var actx = null, soundOn = true, ambGain = null;
function audio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    var n = actx.sampleRate * 2, buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0), v = 0;
    for (var i = 0; i < n; i++) { v = v * 0.97 + (Math.random() - 0.5) * 0.25; d[i] = v; }
    for (i = 0; i < 2000; i++) { var k = i / 2000; d[i] = d[i] * k + d[n - 2000 + i] * (1 - k); }     // hide the loop point
    var src = actx.createBufferSource(), lp = actx.createBiquadFilter(); ambGain = actx.createGain();
    src.buffer = buf; src.loop = true; src.loopEnd = (n - 2000) / actx.sampleRate; lp.type = 'lowpass'; lp.frequency.value = 900;
    ambGain.gain.value = soundOn ? 0.10 : 0; src.connect(lp); lp.connect(ambGain); ambGain.connect(actx.destination); src.start();
  } catch (e) { actx = null; }
}
function beep(type, f0, f1, dur, vol) {
  if (!soundOn || !actx) return;
  try {
    var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* no audio available: play silently */ }
}

// ---------- game state ----------
var GRAVITY = 24, FLAP = 8.8, CEIL = 14.5;
var state = 'ready', paused = false, score = 0, best = 0, speed = 9, deadT = 0, time = 0, scrollTotal = 0;
var y = 7, vy = 0, flapT = 0, wingPhase = 0, camY = 7, lastCentre = 7, wet = false, pulse = 0;
var steadyCam = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
try { best = parseInt(localStorage.getItem('canyon-kingfisher-best') || '0', 10) || 0; } catch (e) { best = 0; }

function gapFor(n) { return Math.max(4.1, 5.6 - n * 0.03); }
function nextCentre() { var c = clamp(lastCentre + (R() - 0.5) * 8, 3.6, 11); lastCentre = c; return c; }
function showBest() { $('bestN').textContent = best; }
function reset() {
  state = 'ready'; score = 0; speed = 9; deadT = 0; y = 7; vy = 0; camY = 7; lastCentre = 7; wet = false; splashT = -1;
  bird.rotation.set(0, 0, 0); bird.visible = true; splashRing.visible = false; drops.visible = false; waterU.uSplash.value = 0;
  for (var i = 0; i < gates.length; i++) setGate(gates[i], -46 - i * SPACING, nextCentre(), gapFor(i));
  for (var f = 0; f < feathers.length; f++) feathers[f].m.visible = false;
  $('score').textContent = '0'; $('scoreLabel').textContent = 'gates'; $('overPanel').classList.remove('on'); $('hint').classList.add('on');
  showBest();
}
function flap() { vy = FLAP; flapT = 0.35; beep('triangle', 560, 300, 0.09, 0.08); }
function die(inWater) {
  if (state !== 'play') return;
  state = 'dead'; deadT = 0;
  beep('sawtooth', 220, 55, 0.35, 0.12);
  burst(inWater ? 5 : feathers.length);
  var isBest = score > best;
  if (isBest) { best = score; try { localStorage.setItem('canyon-kingfisher-best', String(best)); } catch (e) {} }
  $('overTitle').textContent = inWater ? 'Splash.' : 'Bonk.';
  $('overEyebrow').textContent = inWater ? 'The river wins this one' : 'Old stone does not move';
  $('newBest').classList.toggle('on', isBest && best > 0);
  $('overScore').textContent = score; $('overBest').textContent = best; showBest();
}
function action() {
  audio();
  if (paused) { togglePause(); return; }
  if (state === 'ready') {
    $('startPanel').classList.remove('on'); $('hint').classList.remove('on'); state = 'play'; flap();
  } else if (state === 'play') flap();
  else if (state === 'dead' && deadT > 0.7) reset();
}
function togglePause() {
  if (state === 'dead') return;
  paused = !paused; $('pauseTxt').textContent = paused ? 'Resume' : 'Pause';
  $('pauseIco').setAttribute('d', paused ? 'M8 5l11 7-11 7z' : 'M9 6v12M15 6v12');
  $('hintTxt').textContent = paused ? 'Paused. Tap or press P to carry on' : 'Tap, click or press Space to flap';
  $('hint').classList.toggle('on', paused || state === 'ready');
  if (ambGain) ambGain.gain.value = soundOn && !paused ? 0.10 : 0;
}
function toggleCam() { steadyCam = !steadyCam; $('camTxt').textContent = steadyCam ? 'Steady' : 'Follow'; if (paused) { update(0); draw(); } }
function toggleSound() {
  soundOn = !soundOn; $('sndTxt').textContent = 'Sound ' + (soundOn ? 'on' : 'off'); $('sndWave').style.display = soundOn ? '' : 'none';
  if (ambGain) ambGain.gain.value = soundOn && !paused ? 0.10 : 0;
}
function applyLevel() {
  var Lv = LEVELS[level]; $('gfxTxt').textContent = Lv.name;
  $('hud').classList.toggle('vig', !(composer && Lv.fx));
  for (var i = 0; i < chunks.length; i++) {
    var ud = chunks[i].userData; ud.fol.count = Math.floor(ud.folN * Lv.dens); ud.rays.visible = level < 2; ud.mist.visible = level < 3;
  }
  motes.visible = level < 3;
  if (grade) grade.uniforms.streak.value = level === 0 ? 0.30 : 0.20;
  resize();
}
function cycleGfx() { level = (level + 1) % LEVELS.length; autoLock = true; applyLevel(); if (paused) draw(); }
$('camTxt').textContent = steadyCam ? 'Steady' : 'Follow';

window.addEventListener('pointerdown', function (e) {
  if (e.target.closest && e.target.closest('[data-ui]')) return;
  e.preventDefault(); action();
}, { passive: false });
window.addEventListener('keydown', function (e) {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Enter') { e.preventDefault(); action(); }
  else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  else if (e.code === 'KeyC') toggleCam();
  else if (e.code === 'KeyM') toggleSound();
  else if (e.code === 'KeyG') cycleGfx();
});
$('btnPause').addEventListener('click', function (e) { togglePause(); e.currentTarget.blur(); });
$('btnCam').addEventListener('click', function (e) { toggleCam(); e.currentTarget.blur(); });
$('btnSound').addEventListener('click', function (e) { audio(); toggleSound(); e.currentTarget.blur(); });
$('btnGfx').addEventListener('click', function (e) { cycleGfx(); e.currentTarget.blur(); });
document.addEventListener('visibilitychange', function () { if (document.hidden && state === 'play' && !paused) togglePause(); });

function resize() {
  var w = window.innerWidth, h = window.innerHeight, pr = LEVELS[level].pr;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 76 : 60; camera.updateProjectionMatrix();
  motesU.uPx.value = pr * h / 640;
  if (composer) {
    composer.setPixelRatio(pr); composer.setSize(w, h);
    fxaa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr)); grade.uniforms.resolution.value.set(w * pr, h * pr);
  }
}
function draw() { if (composer && LEVELS[level].fx) composer.render(); else renderer.render(scene, camera); }
window.addEventListener('resize', function () { resize(); draw(); });

// ---------- update ----------
function update(dt) {
  time += dt;
  var scroll = state === 'play' ? speed : 0;
  var dz = scroll * dt, i;

  for (i = 0; i < chunks.length; i++) {
    chunks[i].position.z += dz;
    if (chunks[i].position.z - L > 24) chunks[i].position.z -= NCHUNK * L;
  }
  scrollTotal += dz;
  U.uTime.value = time; U.uScroll.value = scrollTotal % 100; motesU.uScrollM.value = scrollTotal % 48;
  if (grade) grade.uniforms.time.value = time;

  if (state === 'ready') {
    y = 7 + Math.sin(time * 2.2) * 0.35; vy = Math.cos(time * 2.2) * 0.8; flapT = 0.2;
  } else {
    vy -= GRAVITY * dt; y += vy * dt;
    if (y > CEIL) { y = CEIL; if (vy > 0) vy = 0; }
  }

  if (state === 'play') {
    var minZ = 0;
    for (i = 0; i < gates.length; i++) minZ = Math.min(minZ, gates[i].z);
    for (i = 0; i < gates.length; i++) {
      var gt = gates[i], z = gt.z + dz; gt.z = z;
      if (Math.abs(z) < COL_R + BIRD_R * 0.8 && (y - BIRD_R < gt.bottom || y + BIRD_R > gt.top)) die(false);
      if (!gt.passed && z > COL_R + BIRD_R) {
        gt.passed = true; score++; speed = Math.min(15, 9 + score * 0.12); pulse = 1;
        var s = $('score'); s.textContent = score; $('scoreLabel').textContent = score === 1 ? 'gate' : 'gates'; s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop');
        beep('sine', 880, 1320, 0.12, 0.07);
      }
      if (z > 16) setGate(gt, minZ - SPACING, nextCentre(), gapFor(score + GATE_N));
    }
    if (y - BIRD_R * 0.6 <= 0) die(true);
  }
  placeGates();
  pulse = Math.max(0, pulse - dt * 2.2); colU.uPulse.value = pulse;

  if (state === 'dead') {
    deadT += dt;
    bird.rotation.z += dt * 7;
    if (y <= 0.1) { y = 0.1; vy = 0; bird.visible = false; if (!wet) { wet = true; splash(); } }
    if (deadT > 0.7 && !$('overPanel').classList.contains('on')) $('overPanel').classList.add('on');
  } else {
    var pitch = clamp(vy * 0.07, -0.9, 0.55);
    bird.rotation.x += (pitch - bird.rotation.x) * Math.min(1, dt * 10);
  }
  bird.position.y = y;

  // wing stroke: the shoulder leads, the wrist lags and folds on the way up, feathers spread on the way down
  flapT = Math.max(0, flapT - dt);
  var amp = clamp(flapT / 0.35, 0, 1);
  wingPhase += dt * (9 + 16 * amp);
  var A = 0.30 + 0.62 * amp, sn = Math.sin(wingPhase), cs = Math.cos(wingPhase), up = Math.max(0, cs);
  for (i = 0; i < 2; i++) {
    var w = wings[i];
    w.root.rotation.z = sn * A + 0.14; w.root.rotation.x = 0.26 * cs * A; w.root.rotation.y = -0.10 - 0.12 * up * A;
    w.wrist.rotation.z = -(0.16 + 0.60 * A) * Math.sin(wingPhase - 1.05) - 0.10;
    w.wrist.rotation.y = -0.12 - 0.50 * up * A; w.wrist.scale.z = 1.08 - 0.30 * up * A;
  }
  tailG.rotation.x = -0.10 - clamp(vy * 0.02, -0.25, 0.25); tailG.scale.x = 1 + 0.45 * amp;

  shadow.visible = bird.visible; shadow.material.opacity = clamp(0.5 - y * 0.035, 0.05, 0.5);
  var ss = 1 + y * 0.07; shadow.scale.set(ss, ss, ss);
  waterU.uBirdY.value = bird.visible ? clamp(1 - y / 5, 0, 1) : 0;

  if (splashT >= 0) {
    splashT += dt; waterU.uSplash.value = splashT;
    var rs = 0.8 + splashT * 5.5; splashRing.scale.set(rs, 1, rs); splashU.value = clamp(1.6 - splashT * 1.1, 0, 1.3);
    if (splashT > 1.6) splashRing.visible = false;
    if (drops.visible) {
      var dp = drops.geometry.attributes.position; dropLife -= dt;
      for (i = 0; i < 56; i++) {
        var dv = dropVel[i]; dv[1] -= 14 * dt;
        dp.setXYZ(i, dp.getX(i) + dv[0] * dt, Math.max(dp.getY(i) + dv[1] * dt, -1), dp.getZ(i) + dv[2] * dt);
      }
      dp.needsUpdate = true; drops.material.opacity = clamp(dropLife, 0, 1); if (dropLife <= 0) drops.visible = false;
    }
    if (splashT > 6) { splashT = -1; waterU.uSplash.value = 0; }
  }
  for (i = 0; i < feathers.length; i++) {
    var f = feathers[i]; if (!f.m.visible) continue;
    f.life -= dt; f.vy -= 4 * dt; f.vy = Math.max(f.vy, -1.6); f.vx *= 0.97; f.vz *= 0.97;
    f.m.position.x += (f.vx + Math.sin(time * 5 + i) * 0.8) * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt;
    f.m.rotation.x += dt * f.sp; f.m.rotation.z += dt * f.sp * 0.6;
    if (f.life <= 0 || f.m.position.y < 0.02) f.m.visible = false;
  }

  // Camera: no roll, no shake. "Follow" tracks only part of the bird's height, slowly. "Steady" never moves.
  if (steadyCam) {
    camera.position.set(3.4, 8.5, 15); camera.lookAt(0, 7, -10);
  } else {
    var target = clamp(y, 1.5, 12.5) * 0.75 + 7 * 0.25;
    camY += (target - camY) * (1 - Math.exp(-2.6 * dt));
    camera.position.set(2.6, camY + 1.9, 9.2); camera.lookAt(0, camY + 0.2, -9);
  }
}

// ---------- loop: capped near 60 fps, quality steps down if frames run slow ----------
var last = performance.now(), slowAcc = 0, slowN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  var raw = now - last;
  if (raw < 15) return;                    // skip extra frames on 120/144 Hz screens
  last = now;
  if (document.hidden) return;
  if (paused) return;
  update(Math.min(raw / 1000, 1 / 30));
  draw();
  if (raw < 200) { slowAcc += raw; slowN++; }
  if (slowN >= 120) {
    if (!autoLock && slowAcc / slowN > 24 && level < LEVELS.length - 1) { level++; applyLevel(); }
    slowAcc = 0; slowN = 0;
  }
}
reset(); applyLevel(); update(0); draw();
$('hint').classList.remove('on');
requestAnimationFrame(frame);
})();
