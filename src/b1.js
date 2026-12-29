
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

