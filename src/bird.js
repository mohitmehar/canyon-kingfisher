// ---------- the kingfisher (Alcedo atthis): lofted body with painted contour feathers, shell layers, feathered wings ----------
// Interface used by the game: bird, BIRD_R, matFeather, featherTex, addFeather, featherGeo, newA, animateBird.
var bird = new THREE.Group(), wings = [], tailG, BIRD_R = 0.36;
var birdU = { uFan: { value: new THREE.Vector4(1, 0, 0.3, 0) }, uHead: { value: new THREE.Vector3(0, 0, 0) } };
var birdS = { amp: 0, tuck: 0, dead: 0, rig: null, scap: [] };

// Feather atlas: 8 feathers side by side, root at the bottom. Types 0..3 are the ones the game uses for loose feathers.
// 0 primary, 1 secondary, 2 spotted covert, 3 rufous contour, 4 tail, 5 azure rump, 6 scapular, 7 lesser covert
var featherTex = (function () {
  var W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
  var rs = 4711; function rnd() { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; }
  // o outer vane, n inner vane, d tip, b root, of outer vane share of the width, pt how pointed, sp pale tip spot, sh shaft
  var K = [
    { o: '#1a6a78', n: '#21363e', d: '#11161a', b: '#3a3f44', of: 0.30, pt: 0.95, sh: '#0b0f13' },
    { o: '#1a7280', n: '#1f3a44', d: '#121c22', b: '#3a3f44', of: 0.46, pt: 0.55, sh: '#0b0f13' },
    { o: '#17687a', n: '#155a6c', d: '#0f4252', b: '#2c3a42', of: 0.50, pt: 0.30, sh: '#0a2633', sp: 'rgba(96,190,226,' },
    { o: '#c46a26', n: '#bb5f1f', d: '#dc9450', b: '#8d8078', of: 0.50, pt: 0.30, sh: '#8a4a1c', soft: 1 },
    { o: '#1c5a9c', n: '#172c42', d: '#0f1a28', b: '#30363c', of: 0.42, pt: 0.50, sh: '#090e15' },
    { o: '#2c9cdc', n: '#288fd2', d: '#84d2f8', b: '#4a5660', of: 0.50, pt: 0.30, sh: '#1b6aa0', soft: 1 },
    { o: '#1b7478', n: '#19686e', d: '#145258', b: '#2c3a40', of: 0.50, pt: 0.35, sh: '#0a282e' },
    { o: '#145462', n: '#124a58', d: '#0c3440', b: '#26323a', of: 0.50, pt: 0.30, sh: '#091f2c', sp: 'rgba(104,196,226,' }
  ];
  for (var i = 0; i < 8; i++) {
    var k = K[i], sx = 122 - k.of * 116, tx = sx + (0.5 - k.of) * 14, yT = 70 + 170 * k.pt, q, y, gr;
    g.save(); g.translate(i * 128, 0);
    g.beginPath(); g.moveTo(sx, 508);
    g.bezierCurveTo(sx - 26, 476, 7, 440, 7, 350); g.lineTo(7, yT);
    g.bezierCurveTo(7, yT * 0.4, tx - 4 - 22 * (1 - k.pt), 9, tx, 8);
    g.bezierCurveTo(tx + 4 + 22 * (1 - k.pt), 9, 121, yT * 0.4, 121, yT); g.lineTo(121, 350);
    g.bezierCurveTo(121, 440, sx + 26, 476, sx, 508); g.closePath();
    g.save(); g.clip();
    for (q = 0; q < 2; q++) {                                   // inner vane, then outer vane
      gr = g.createLinearGradient(0, 0, 0, 512);
      gr.addColorStop(0, k.d); gr.addColorStop(k.soft ? 0.16 : 0.24, q ? k.o : k.n); gr.addColorStop(0.70, q ? k.o : k.n); gr.addColorStop(1, k.b);
      g.fillStyle = gr; if (q) g.fillRect(sx, 0, 128 - sx, 512); else g.fillRect(0, 0, sx, 512);
    }
    if (k.sp) {                                                  // pale tip spot of the speckled coverts
      gr = g.createRadialGradient(tx, 52, 3, tx, 52, 36); gr.addColorStop(0, k.sp + '.85)'); gr.addColorStop(0.5, k.sp + '.5)'); gr.addColorStop(1, k.sp + '0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(tx, 46, 30, 32, 0, 0, 7); g.fill();
    }
    gr = g.createLinearGradient(0, 0, 128, 0);                   // the vane curls down toward both edges
    gr.addColorStop(0, 'rgba(0,6,14,.22)'); gr.addColorStop(0.18, 'rgba(0,6,14,0)'); gr.addColorStop(0.92, 'rgba(0,6,14,0)'); gr.addColorStop(1, 'rgba(0,6,14,.10)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 512);
    g.lineWidth = 1;                                             // barbs
    for (q = 0; q < 2; q++) {
      g.strokeStyle = q ? 'rgba(255,255,255,.085)' : 'rgba(0,4,10,.26)'; g.beginPath();
      for (y = 600 + q * 2; y > -10; y -= 4) { g.moveTo(sx, y); g.lineTo(sx - 125, y - 84); g.moveTo(sx, y); g.lineTo(sx + 125, y - 84); }
      g.stroke();
    }
    for (q = 0; q < 170; q++) {                                  // uneven barbs: short light and dark streaks along the grain
      var bx = 6 + rnd() * 116, by = 30 + rnd() * 470, bl = 8 + rnd() * 26, bd = bx < sx ? -1 : 1;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,' + (0.03 + rnd() * 0.07).toFixed(3) + ')' : 'rgba(0,5,12,' + (0.05 + rnd() * 0.12).toFixed(3) + ')';
      g.lineWidth = 1 + rnd() * 1.6; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + bd * bl, by - bl * 0.67); g.stroke();
    }
    if (!k.soft && !k.sp) { gr = g.createLinearGradient(0, 4, 0, 64); gr.addColorStop(0, 'rgba(190,236,246,.26)'); gr.addColorStop(0.35, 'rgba(190,236,246,.10)'); gr.addColorStop(1, 'rgba(190,236,246,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 64); }
    gr = g.createLinearGradient(sx - 16, 0, sx + 16, 0);         // soft gloss either side of the shaft
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(sx - 16, 30, 32, 440);
    g.restore();
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';   // splits where barbs have unzipped
    var ns = k.soft ? 9 : 1 + Math.floor(rnd() * 3);
    for (q = 0; q < ns; q++) {
      var left = rnd() < 0.5, xe = left ? 4 : 124, ye = k.soft && q > 2 ? 300 + rnd() * 170 : 50 + rnd() * 330, dp = (k.soft ? 26 : 12) + rnd() * 22, wd = k.soft ? 2 + rnd() * 6 : 0.8 + rnd() * 1.4;
      g.beginPath(); g.moveTo(xe, ye - wd); g.lineTo(xe, ye + wd); g.lineTo(xe + (left ? dp : -dp), ye + dp * 0.67); g.closePath(); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    g.lineCap = 'round'; g.strokeStyle = k.sh;                   // shaft, thicker at the quill
    g.lineWidth = 4.2; g.beginPath(); g.moveTo(sx, 510); g.lineTo(sx + (tx - sx) * 0.3, 330); g.stroke();
    g.lineWidth = 2.6; g.beginPath(); g.moveTo(sx + (tx - sx) * 0.3, 330); g.lineTo(sx + (tx - sx) * 0.7, 150); g.stroke();
    g.lineWidth = 1.4; g.beginPath(); g.moveTo(sx + (tx - sx) * 0.7, 150); g.lineTo(tx, 22); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.20)'; g.lineWidth = 1; g.beginPath(); g.moveTo(sx - 1.2, 506); g.lineTo(tx - 0.6, 60); g.stroke();
    g.restore();
  }
  return canvasTex(c, true);
})();

// Plumage shading added to the standard material: structural blue that shifts with angle, a soft coloured gloss instead of a
// plastic highlight, light coming through thin flight feathers, a dull underside, and a ceiling so nothing blooms.
// o = { ir, ks, gl, tr, under, head, fan, keepHot }
function plume(mat, o) {
  var key = 'kf' + JSON.stringify(o);
  mat.customProgramCacheKey = function () { return key; };
  mat.onBeforeCompile = function (sh) {
    sh.uniforms.uFan = birdU.uFan; sh.uniforms.uHead = birdU.uHead;
    var vs = sh.vertexShader;
    if (o.fan) {
      vs = vs.replace('#include <common>', '#include <common>\nattribute vec3 aPiv; attribute vec4 aFan; uniform vec4 uFan;')
        .replace('#include <beginnormal_vertex>', 'float kfA=dot(aFan,uFan); float kfC=cos(kfA), kfS=sin(kfA);\n#include <beginnormal_vertex>\nobjectNormal.xz=vec2(objectNormal.x*kfC+objectNormal.z*kfS,-objectNormal.x*kfS+objectNormal.z*kfC);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 kfD=transformed-aPiv; transformed=aPiv+vec3(kfD.x*kfC+kfD.z*kfS,kfD.y,-kfD.x*kfS+kfD.z*kfC);');
    }
    if (o.head) {
      vs = vs.replace('#include <common>', '#include <common>\nuniform vec3 uHead;\n' +
        'vec3 kfHead(vec3 p,float w){ float a=uHead.x*w,b=uHead.y*w,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);\n' +
        '  p.yz=vec2(p.y*ca-p.z*sa,p.y*sa+p.z*ca); p.xz=vec2(p.x*cb+p.z*sb,-p.x*sb+p.z*cb); return p; }')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat kfW=smoothstep(-0.11,-0.29,position.z); objectNormal=kfHead(objectNormal,kfW);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=kfHead(transformed-vec3(0.0,0.10,-0.20),kfW)+vec3(0.0,0.10,-0.20);');
    }
    sh.vertexShader = vs;
    var f1 = '';
    if (o.under) f1 += 'if(!gl_FrontFacing){ float kfWarm=smoothstep(0.0,0.12,diffuseColor.r-diffuseColor.b);\n' +
      '  vec3 kfGrey=vec3(dot(diffuseColor.rgb,vec3(0.3,0.5,0.2)))*vec3(1.50,1.42,1.36)+vec3(0.070,0.062,0.056);\n' +
      '  diffuseColor.rgb=mix(kfGrey,diffuseColor.rgb*vec3(0.86,0.84,0.80),kfWarm); }\n';
    var f2 = 'vec3 kfV=normalize(vViewPosition); float kfNV=abs(dot(normal,kfV));\n' +
      'float kfCool=smoothstep(0.02,0.16,diffuseColor.b-diffuseColor.r)*' + o.ir.toFixed(2) + ';\n' +
      'float kfG=pow(1.0-kfNV,1.6);\n' +
      'vec3 kfFace=diffuseColor.rgb*vec3(0.62,1.16,1.02)+vec3(0.0,0.020,0.012);\n' +     // seen square-on: turquoise
      'vec3 kfEdge=diffuseColor.rgb*vec3(0.92,0.64,1.20)+vec3(0.010,0.0,0.035);\n' +      // seen at a glancing angle: cobalt
      'diffuseColor.rgb=mix(diffuseColor.rgb,mix(kfFace,kfEdge,kfG),kfCool);\n' +
      'vec3 kfAlb=diffuseColor.rgb;\n';
    var f3 = 'gl_FragColor.rgb-=reflectedLight.directSpecular*' + o.ks.toFixed(2) + ';\n' +
      '#if NUM_DIR_LIGHTS > 0\n' +
      '{ vec3 kfL=directionalLights[0].direction; vec3 kfH=normalize(kfL+kfV); float kfNL=dot(normal,kfL);\n' +
      '  gl_FragColor.rgb+=kfCool*pow(max(dot(normal,kfH),0.0),11.0)*max(kfNL,0.0)*vec3(0.04,0.26,0.50)*directionalLights[0].color*' + o.gl.toFixed(2) + ';\n' +
      (o.tr ? '  gl_FragColor.rgb+=max(-kfNL,0.0)*(kfAlb*0.9+vec3(0.012,0.010,0.006))*directionalLights[0].color*vec3(1.0,0.92,0.78)*' + o.tr.toFixed(2) + ';\n' : '') +
      '}\n#endif\n' +
      '{ vec3 kfWN=inverseTransformDirection(normal,viewMatrix); gl_FragColor.rgb+=kfAlb*pow(0.5-0.5*kfWN.y,1.5)*vec3(0.25,0.29,0.26); }\n' +
      '{ float kfM=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));\n' +
      (o.keepHot ? '  if(vColor.r<1.5)' : '') +
      '  gl_FragColor.rgb*=kfM>0.5?(0.5+0.36*(1.0-exp(-(kfM-0.5)/0.36)))/kfM:1.0; }\n';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + f1)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + f2)
      .replace('#include <tonemapping_fragment>', f3 + '#include <tonemapping_fragment>');
  };
  return mat;
}
function sheen(mat, k, ks) { return plume(mat, { ir: k, ks: ks, gl: 0.5 }); }

// One feather: a cambered strip that droops toward its tip. ang 0 points backward, positive swings outward.
// o (optional) = { fan: [hand, arm, tail, spare] weights for the spread uniform, piv: [x, y, z], rise, cam }
function addFeather(A, rx, ry, rz, ang, len, wid, type, droop, o) {
  var dx = Math.sin(ang), dz = Math.cos(ang), ax = Math.cos(ang), az = -Math.sin(ang), n = A.p.length / 3, u0 = (type % 8) * 0.125;
  var fan = o && o.fan || [0, 0, 0, 0], piv = o && o.piv || [rx, ry, rz], rise = o && o.rise || 0, cam = o && o.cam !== undefined ? o.cam : 0.10, S = 4;
  for (var s = 0; s <= S; s++) {
    var t = s / S, cx = rx + dx * len * t, cy = ry + (rise * t - droop * t * t) * len, cz = rz + dz * len * t, sl = 2 * droop * t - rise;
    var hw = wid * 0.5 * (s === 0 ? 0.8 : 1);
    for (var j = -1; j <= 1; j++) {
      var nx = j * 0.34 * ax + sl * dx, nz = j * 0.34 * az + sl * dz, l = Math.sqrt(nx * nx + 1 + nz * nz);
      A.p.push(cx + ax * hw * j, cy + (j ? 0 : cam * wid), cz + az * hw * j); A.n.push(nx / l, 1 / l, nz / l);
      A.u.push(u0 + 0.0625 + j * 0.0585, 0.006 + t * 0.988);
      A.v.push(piv[0], piv[1], piv[2]); A.f.push(fan[0], fan[1], fan[2], fan[3]);
    }
    if (s) for (j = 0; j < 2; j++) { var a = n + (s - 1) * 3 + j, b = a + 3; A.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
}
function featherGeo(A) { return rawGeo({ position: [A.p, 3], normal: [A.n, 3], uv: [A.u, 2], aPiv: [A.v, 3], aFan: [A.f, 4] }, A.i); }
function newA() { return { p: [], n: [], u: [], i: [], v: [], f: [] }; }
var matFeather = plume(new THREE.MeshStandardMaterial({ map: featherTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.62, metalness: 0 }),
  { ir: 0.50, ks: 0.80, gl: 0.30, tr: 0.32, under: 1, fan: 1 });

(function () {
  var t0 = Date.now();
  var rig = new THREE.Group(); rig.scale.setScalar(1.32); bird.add(rig); birdS.rig = rig;
  var i, t, sd, PI2 = 6.283185;
  var rs = 90210; function rnd() { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; }

  // ----- body form: rings along the spine from the bill base to the tail base (z, centre y, half width, height above, depth below)
  var KZ = [-0.640, -0.615, -0.575, -0.520, -0.450, -0.370, -0.290, -0.210, -0.120, -0.020, 0.100, 0.220, 0.330, 0.430, 0.510, 0.560];
  var KC = [0.128, 0.130, 0.134, 0.140, 0.143, 0.140, 0.128, 0.108, 0.082, 0.060, 0.045, 0.038, 0.040, 0.046, 0.052, 0.055];
  var KW = [0.020, 0.064, 0.112, 0.160, 0.198, 0.212, 0.206, 0.202, 0.230, 0.256, 0.254, 0.224, 0.170, 0.110, 0.058, 0.016];
  var KT = [0.020, 0.058, 0.100, 0.142, 0.178, 0.190, 0.180, 0.164, 0.164, 0.170, 0.166, 0.148, 0.120, 0.088, 0.052, 0.016];
  var KB = [0.020, 0.052, 0.086, 0.118, 0.148, 0.168, 0.178, 0.194, 0.226, 0.248, 0.238, 0.204, 0.156, 0.104, 0.056, 0.016];
  var Z0 = KZ[0], Z1 = KZ[KZ.length - 1], ZL = Z1 - Z0;
  function herm(vs, z) {
    var n = KZ.length, k = 0; while (k < n - 2 && z > KZ[k + 1]) k++;
    var h = KZ[k + 1] - KZ[k], tt = clamp((z - KZ[k]) / h, 0, 1);
    var m0 = k ? (vs[k + 1] - vs[k - 1]) / (KZ[k + 1] - KZ[k - 1]) : (vs[1] - vs[0]) / h, m1 = k < n - 2 ? (vs[k + 2] - vs[k]) / (KZ[k + 2] - KZ[k]) : (vs[n - 1] - vs[n - 2]) / h;
    var t2 = tt * tt, t3 = t2 * tt;
    return (2 * t3 - 3 * t2 + 1) * vs[k] + (t3 - 2 * t2 + tt) * h * m0 + (-2 * t3 + 3 * t2) * vs[k + 1] + (t3 - t2) * h * m1;
  }
  function ring(z) { return [herm(KC, z), Math.max(0.004, herm(KW, z)), Math.max(0.004, herm(KT, z)), Math.max(0.004, herm(KB, z))]; }
  function bodyPos(u, V) {                        // u runs round the body from the belly line, V from face to tail
    var z = Z0 + V * ZL, r = ring(z), a = u * PI2, e = -Math.cos(a);
    return [r[1] * Math.sin(a), r[0] + (e > 0 ? r[2] : r[3]) * e, z, e];
  }
  function topY(x, z) { var r = ring(z), q = clamp(x / r[1], -0.98, 0.98); return r[0] + r[2] * Math.sqrt(1 - q * q); }
  function fluff(z, e) {                          // how far the feather tips stand off the skin
    var f = 0.55 + 0.45 * sstep(0.1, -0.5, e);                                     // loose on breast, belly and flanks
    f *= 0.32 + 0.68 * sstep(-0.50, -0.22, z);                                     // tight on the face and crown
    f = Math.max(f, 0.85 * sstep(-0.36, -0.24, z) * sstep(-0.10, -0.20, z) * sstep(0.1, 0.5, e));   // nape ruff
    return f * (0.25 + 0.75 * sstep(Z0, Z0 + 0.07, z)) * (0.45 + 0.55 * sstep(Z1, Z1 - 0.10, z));
  }

  // ----- plumage map. kinds: 0 rufous, 1 white, 2 barred blue-green, 3 plain blue-green, 4 azure, 5 black
  function plum(x, y, z, e, j1, j2) {
    var ax = Math.abs(x), ee = e + j1 * 0.05, zz = z + j2 * 0.012;
    if (zz < -0.215) {                                                              // head
      var ec = 0.40 - 0.14 * sstep(-0.46, -0.30, zz);
      if (ee > ec) return 2;                                                        // crown and nape
      if (ee < -0.56) return 1;                                                     // chin and throat
      if (ee < -0.16 - 0.06 * sstep(-0.40, -0.25, zz)) return zz < -0.605 ? 1 : 2;  // moustache stripe
      if (zz < -0.560) return ee > 0.14 ? 0 : 5;                                    // loral spot over a dark line to the eye
      if (zz < -0.330) return 0;                                                    // cheek and ear coverts
      return 1;                                                                     // neck flash
    }
    if (zz < -0.135 && ee > -0.20 - 0.3 * (zz + 0.215) && ee < 0.22) return 1;      // neck flash runs on a little
    if (ee > 0.27) {
      if (zz > 0.20) return 4;                                                      // rump and upper tail coverts
      if (zz > -0.17 && ax < 0.046 + 0.10 * sstep(-0.10, 0.20, zz)) return 4;       // the stripe down the back
      return zz < -0.09 ? 2 : 3;
    }
    if (zz < -0.03 + 0.5 * (ee - 0.27) && ee > -0.50 + 5.0 * Math.max(0, zz + 0.20)) return zz < -0.15 ? 2 : 3;   // blue-green patch at the breast side
    if (ee < -0.56 && zz < -0.175) return 1;                                        // throat fades into the breast
    return 0;
  }
  function fsize(z) { return 0.019 + 0.008 * sstep(-0.60, -0.50, z) + 0.006 * sstep(-0.42, -0.30, z) + 0.022 * sstep(-0.34, -0.18, z) + 0.030 * sstep(-0.20, 0.00, z) + 0.010 * sstep(0.2, 0.4, z); }

  var S = 1024;
  function cv() { var c = document.createElement('canvas'); c.width = c.height = S; return c; }
  var cCol = cv(), cHt = cv(), cAl = cv(), gc = cCol.getContext('2d'), gh = cHt.getContext('2d', { willReadFrequently: true }), ga = cAl.getContext('2d', { willReadFrequently: true });
  gc.fillStyle = '#b85e1e'; gc.fillRect(0, 0, S, S); gh.fillStyle = '#505050'; gh.fillRect(0, 0, S, S); ga.fillStyle = '#000'; ga.fillRect(0, 0, S, S);
  function fp(g, X, Y, fw, fl) {
    var h = fw * 0.5; g.beginPath(); g.moveTo(X - h, Y);
    g.bezierCurveTo(X - h * 1.18, Y + fl * 0.55, X - h * 0.72, Y + fl * 0.93, X, Y + fl);
    g.bezierCurveTo(X + h * 0.72, Y + fl * 0.93, X + h * 1.18, Y + fl * 0.55, X + h, Y); g.closePath();
  }
  function rgb(c, k) { return 'rgb(' + Math.round(clamp(c[0] * k, 0, 255)) + ',' + Math.round(clamp(c[1] * k, 0, 255)) + ',' + Math.round(clamp(c[2] * k, 0, 255)) + ')'; }
  function mixc(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  var RUF = [194, 92, 32], RUFD = [172, 72, 24], RUFP = [214, 128, 62], WHT = [243, 237, 222], BUF = [236, 208, 168];
  var TEAL = [22, 96, 108], TEALD = [14, 62, 82], PALE = [84, 184, 222], AZ = [40, 150, 226], AZL = [104, 198, 244], BLK = [24, 25, 28];
  function one(X, Y, fw, fl, kind, P, v) {
    var c0, c1, c2, e = P[3], gr, sh = (kind === 1 ? 0.45 : kind === 4 ? 0.55 : 0.85) * (0.55 + 0.45 * sstep(14, 40, fl));                      // root, middle, tip
    if (kind === 0) { c1 = mixc(mixc(RUF, RUFD, sstep(-0.45, 0.2, e)), RUFP, sstep(-0.72, -0.98, e) * 0.8 + sstep(0.30, 0.52, P[2]) * 0.3); c0 = mixc(c1, [96, 70, 60], 0.45); c2 = mixc(c1, RUFP, 0.5); }
    else if (kind === 1) { c1 = mixc(WHT, BUF, sstep(-0.24, -0.16, P[2]) * 0.6); c0 = [206, 200, 190]; c2 = [250, 246, 236]; }
    else if (kind === 2) { c1 = TEALD; c0 = [14, 36, 50]; c2 = mixc(TEALD, TEAL, 0.5); }
    else if (kind === 3) { c1 = TEAL; c0 = [14, 38, 52]; c2 = mixc(TEAL, [52, 140, 160], 0.5); }
    else if (kind === 4) { c1 = mixc(AZ, [30, 120, 214], sstep(0.30, 0.52, P[2]) * 0.6); c0 = [22, 70, 120]; c2 = AZL; }
    else { c1 = BLK; c0 = [14, 14, 16]; c2 = [40, 42, 48]; }
    gc.fillStyle = 'rgba(0,0,0,' + (0.16 * sh).toFixed(3) + ')'; fp(gc, X, Y + fl * 0.16, fw * 1.10, fl); gc.fill();          // contact shadow on the feathers beneath
    gc.fillStyle = 'rgba(0,0,0,' + (0.20 * sh).toFixed(3) + ')'; fp(gc, X, Y + fl * 0.07, fw * 1.04, fl); gc.fill();
    gr = gc.createLinearGradient(0, Y, 0, Y + fl);
    gr.addColorStop(0, rgb(c0, v)); gr.addColorStop(0.45, rgb(c1, v * 0.9)); gr.addColorStop(0.78, rgb(c1, v)); gr.addColorStop(1, rgb(c2, v));
    gc.fillStyle = gr; fp(gc, X, Y, fw, fl); gc.fill();
    if (kind === 2) {                                                                              // pale blue bar near the tip
      gc.fillStyle = rgb(mixc(AZ, PALE, 0.35 + rnd() * 0.65), v); gc.beginPath(); gc.ellipse(X, Y + fl * 0.78, fw * 0.33, fl * 0.10, 0, 0, 7); gc.fill();
    }
    gc.lineWidth = 0.8; gc.strokeStyle = kind === 1 ? 'rgba(90,80,70,.16)' : 'rgba(0,0,0,.17)'; gc.beginPath();    // barbs
    for (var q = 0; q < 5; q++) { var yb = Y + fl * (0.30 + q * 0.11), w2 = fw * (0.44 - q * 0.035); gc.moveTo(X, yb); gc.lineTo(X - w2, yb + fl * 0.15); gc.moveTo(X, yb); gc.lineTo(X + w2, yb + fl * 0.15); }
    gc.stroke();
    gc.strokeStyle = 'rgba(255,255,255,.10)'; gc.beginPath(); gc.moveTo(X, Y + fl * 0.3); gc.lineTo(X, Y + fl * 0.93); gc.stroke();
    if (kind !== 2 && fl > 16) {                                                                    // loose barbs fray the tip so it is not a hard scale
      gc.strokeStyle = rgb(mixc(c1, c2, 0.6), v); gc.lineWidth = Math.max(0.8, fw * 0.035); gc.beginPath();
      for (q = 0; q < 9; q++) { var fa = (q / 8 - 0.5) * 2.1 + (rnd() - 0.5) * 0.2, fx = X + Math.sin(fa) * fw * 0.50, fy = Y + fl * (0.62 + 0.36 * Math.cos(fa)); gc.moveTo(fx, fy); gc.lineTo(fx + Math.sin(fa * 0.7) * fl * 0.14, fy + Math.cos(fa * 0.7) * fl * (0.10 + rnd() * 0.10)); }
      gc.stroke();
    }
    gr = gh.createLinearGradient(0, Y, 0, Y + fl); gr.addColorStop(0, '#303030'); gr.addColorStop(0.7, '#b0b0b0'); gr.addColorStop(1, '#f0f0f0');
    gh.fillStyle = gr; fp(gh, X, Y, fw, fl); gh.fill();
    ga.fillStyle = '#000'; fp(ga, X, Y, fw * 1.04, fl); ga.fill();
    gr = ga.createLinearGradient(0, Y, 0, Y + fl); gr.addColorStop(0.42, '#000'); gr.addColorStop(0.66, '#707070'); gr.addColorStop(1, '#fff');
    ga.fillStyle = gr; fp(ga, X, Y, fw, fl); ga.fill();
    ga.strokeStyle = '#000'; ga.lineWidth = Math.max(1, fw * 0.05); ga.beginPath();                                 // frayed tip
    for (q = -1; q <= 1; q += 2) { ga.moveTo(X + q * fw * (0.16 + rnd() * 0.2), Y + fl * 0.60); ga.lineTo(X + q * fw * (0.10 + rnd() * 0.16), Y + fl * 1.02); }
    ga.stroke();
  }
  for (var V = 1.04; V > -0.04;) {                     // tail end first, so every feather overlaps the one behind it
    var z = clamp(Z0 + V * ZL, Z0, Z1), fs = fsize(z), r = ring(z), hh = (r[2] + r[3]) * 0.5, circ = PI2 * Math.sqrt((r[1] * r[1] + hh * hh) * 0.5);
    var pxU = S / Math.max(circ, 0.12), pxV = S / ZL, n = Math.max(8, Math.round(circ / (fs * 0.40))), off = rnd();
    for (i = 0; i < n; i++) {
      var u = (i + off + (rnd() - 0.5) * 0.5) / n; u -= Math.floor(u);
      var Vf = V + (rnd() - 0.5) * 0.3 * fs / ZL, P = bodyPos(u, clamp(Vf + 0.55 * fs / ZL, 0, 1));
      var kind = plum(P[0], P[1], P[2], P[3], rnd() * 2 - 1, rnd() * 2 - 1);
      var fw = fs * 0.64 * pxU * (0.9 + rnd() * 0.2), fl = fs * pxV, X = u * S, Y = Vf * S, v = 0.88 + rnd() * 0.24;
      if (kind === 4) {                                // rump and back: long, narrow, silky feathers rather than broad scales
        for (var h = -1; h <= 1; h++) one(X + h * fw * 0.34, Y + (h ? fl * 0.22 * rnd() : 0), fw * 0.50, fl * (1.25 + rnd() * 0.3), kind, P, v * (0.94 + rnd() * 0.12));
      } else {
        one(X, Y, fw, fl, kind, P, v);
        if (X < fw) one(X + S, Y, fw, fl, kind, P, v); else if (X > S - fw) one(X - S, Y, fw, fl, kind, P, v);
      }
    }
    V -= fs * 0.34 / ZL;
  }
  // bare skin round the eye: a dark socket with a thin pale lid ring
  var EYE_U = 0.283, EYE_Z = -0.512, EYE_V = (EYE_Z - Z0) / ZL;
  for (sd = 0; sd < 2; sd++) {
    var ex = (sd ? 1 - EYE_U : EYE_U) * S, ey = EYE_V * S;
    gc.fillStyle = '#17150f'; gc.beginPath(); gc.ellipse(ex, ey, 30, 28, 0, 0, 7); gc.fill();
    gc.strokeStyle = 'rgba(200,184,150,.5)'; gc.lineWidth = 2.5; gc.beginPath(); gc.ellipse(ex, ey, 29, 27, 0, 0, 7); gc.stroke();
    gh.fillStyle = '#404040'; gh.beginPath(); gh.ellipse(ex, ey, 30, 28, 0, 0, 7); gh.fill();
    ga.fillStyle = '#000'; ga.beginPath(); ga.ellipse(ex, ey, 38, 36, 0, 0, 7); ga.fill();
  }
  (function () {                                        // pack height (red) and shell cover (green) into one texture
    var a = gh.getImageData(0, 0, S, S), b = ga.getImageData(0, 0, S, S), d = a.data, e = b.data;
    for (var q = 0; q < d.length; q += 4) { d[q + 1] = e[q + 1]; d[q + 2] = 0; }
    gh.putImageData(a, 0, 0);
  })();
  var bodyTex = canvasTex(cCol, true), auxTex = canvasTex(cHt, false);
  bodyTex.wrapS = auxTex.wrapS = THREE.RepeatWrapping;
  birdS.bodyTex = bodyTex; birdS.auxTex = auxTex;

  // ----- body mesh and two shells of lifted feather tips
  var ROWS = 64, COLS = 44;
  function bodyGeo(lift) {
    var gq = gridGeo(ROWS, COLS, function (rr, cc) {
      var Vv = rr / (ROWS - 1), uu = cc / COLS, p = bodyPos(uu, Vv);
      return [p[0], p[1], p[2], uu, 1 - Vv, fluff(p[2], p[3])];
    }, function (p, rr) { return rr === 0 ? [0, 0, -1] : rr === ROWS - 1 ? [0, 0, 1] : [p[0], p[1] - ring(p[2])[0], 0]; });
    if (lift) {
      var ps = gq.attributes.position, nr = gq.attributes.normal, fl2 = gq.attributes.aAO;
      for (var q = 0; q < ps.count; q++) { var d = lift * fl2.getX(q); ps.setXYZ(q, ps.getX(q) + nr.getX(q) * d, ps.getY(q) + nr.getY(q) * d, ps.getZ(q) + nr.getZ(q) * d); }
    }
    return gq;
  }
  var PB = { ir: 0.55, ks: 0.72, gl: 0.26, head: 1 };
  var matBody = plume(new THREE.MeshStandardMaterial({ map: bodyTex, bumpMap: auxTex, bumpScale: 0.011, roughness: 0.74, metalness: 0 }), PB);
  rig.add(new THREE.Mesh(bodyGeo(0), matBody));
  var lifts = [0.011, 0.021], cuts = [0.30, 0.60];
  for (i = 0; i < 2; i++) {
    var ms = plume(new THREE.MeshStandardMaterial({ map: bodyTex, alphaMap: auxTex, alphaTest: cuts[i], bumpMap: auxTex, bumpScale: 0.008, roughness: 0.78, metalness: 0 }), PB);
    rig.add(new THREE.Mesh(bodyGeo(lifts[i]), ms));
  }

  // ----- bill, eyes, feet (one mesh)
  var tc = new THREE.Color();
  function paint(geo, fn) {
    var p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (var q = 0; q < p.count; q++) { fn(p.getX(q), p.getY(q), p.getZ(q), tc); c[q * 3] = tc.r; c[q * 3 + 1] = tc.g; c[q * 3 + 2] = tc.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
  }
  var hard = [], cBill = col(0x1a1b1e), cGape = col(0x060606), cRed = col(0xc2472a), cFoot = col(0xc8452c), cLid = col(0x4c4436);
  var BZ0 = -0.580, BZ1 = -1.085;
  function billAt(tt) { var k = 1 - tt; return [0.129 - 0.012 * tt, 0.066 * Math.pow(k, 0.84) + 0.0015, 0.062 * Math.pow(k, 0.90) + 0.0015, 0.052 * Math.pow(k, 0.96) + 0.0015]; }
  for (sd = -1; sd <= 1; sd += 2) {
    var ep = bodyPos(sd > 0 ? EYE_U : 1 - EYE_U, EYE_V), en = new THREE.Vector3(ep[0], (ep[1] - 0.142) * 0.9, 0.02).normalize();
    var eye = new THREE.SphereGeometry(0.031, 18, 12); eye.translate(ep[0] - en.x * 0.0195, ep[1] - en.y * 0.0195, ep[2] - en.z * 0.0195);
    paint(eye, function (x, y, zq, o) { o.setRGB(0.010, 0.007, 0.005); }); hard.push(eye);
    var lid = new THREE.TorusGeometry(0.0265, 0.0050, 6, 20); lid.lookAt(en); lid.translate(ep[0] - en.x * 0.004, ep[1] - en.y * 0.004, ep[2]);
    paint(lid, function (x, y, zq, o) { o.copy(cLid); }); hard.push(lid);
    var hl = new THREE.SphereGeometry(0.0060, 8, 6); hl.translate(ep[0] + en.x * 0.0095, ep[1] + 0.012, ep[2] - 0.011);
    paint(hl, function (x, y, zq, o) { o.setRGB(2.6, 2.6, 2.6); }); hard.push(hl);
    // feet: coral red, clenched and tucked against the belly
    var tar = new THREE.CylinderGeometry(0.010, 0.009, 0.070, 6); tar.rotateX(1.36); tar.translate(sd * 0.058, -0.150, 0.285); hard.push(paint(tar, function (x, y, zq, o) { o.copy(cFoot); }));
    for (i = -1; i <= 1; i++) {
      var toe = new THREE.CylinderGeometry(0.0068, 0.0045, 0.050, 5); toe.rotateX(1.80); toe.translate(sd * 0.058 + i * 0.011, -0.143 + Math.abs(i) * 0.004, 0.338);
      hard.push(paint(toe, function (x, y, zq, o) { o.copy(cFoot).multiplyScalar(0.85); }));
    }
  }
  var bill = gridGeo(18, 16, function (rr, cc) {
    var tt = rr / 17, b = billAt(tt), a = cc / 16 * PI2, e = -Math.cos(a), sn = Math.sin(a), sq = (sn < 0 ? -1 : 1) * Math.pow(Math.abs(sn), 0.86);
    var up = e > 0, yy = up ? Math.pow(e, 0.9) * b[2] : -Math.pow(-e, 0.85) * b[3];
    return [b[1] * sq * (up ? 1 - 0.28 * e : 1 - 0.18 * -e), b[0] + yy, BZ0 + (BZ1 - BZ0) * tt, 0, 0, e];
  }, function (p, rr) { return rr === 17 ? [0, 0, -1] : [p[0], p[1] - 0.125, 0]; });
  (function () {
    var p = bill.attributes.position, ee = bill.attributes.aAO, c = new Float32Array(p.count * 3);
    for (var q = 0; q < p.count; q++) {
      var e = ee.getX(q), tt = (p.getZ(q) - BZ0) / (BZ1 - BZ0);
      tc.copy(cBill).lerp(cRed, sstep(-0.10, -0.42, e) * sstep(0.62, 0.10, tt) * 0.92).lerp(cGape, sstep(0.20, 0.03, Math.abs(e + 0.06)) * 0.8);
      c[q * 3] = tc.r; c[q * 3 + 1] = tc.g; c[q * 3 + 2] = tc.b;
    }
    bill.setAttribute('color', new THREE.BufferAttribute(c, 3));
  })();
  hard.push(bill);
  var matHard = plume(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.30, metalness: 0 }), { ir: 0, ks: 0, gl: 0, head: 1, keepHot: 1 });
  rig.add(new THREE.Mesh(merge(hard), matHard));

  // ----- wings: an arm (secondaries, tertials, coverts) and a hand (primaries, their coverts, alula) hinged at the wrist.
  // Feathers are built closed; the uFan uniform spreads them (x hand, y arm, z tail).
  var arm = newA(), hand = newA(), FA = [0, 1, 0, 0];
  function jt(k) { return (rnd() - 0.5) * k; }
  function az(base, tt) { return base + 0.045 - 0.085 * tt; }          // the wrist sits forward of the shoulder
  for (i = 0; i < 12; i++) { t = i / 11; addFeather(arm, 0.05 + t * 0.37, -0.024, az(-0.165, t), 0.02 + t * 0.14 + jt(0.16), 0.105 * (1 + jt(0.2)), 0.078, 3, 0.02, { fan: FA, cam: -0.06 }); }   // underwing coverts
  for (i = 0; i < 11; i++) { t = i / 10; addFeather(arm, 0.06 + t * 0.36, -0.019, az(-0.105, t), 0.02 + t * 0.14 + jt(0.16), 0.120 * (1 + jt(0.2)), 0.084, 3, 0.02, { fan: FA, cam: -0.06 }); }
  for (i = 0; i < 10; i++) { t = i / 9; addFeather(arm, 0.06 + t * 0.36, -0.014, az(-0.040, t), 0.02 + t * 0.14 + jt(0.14), 0.135 * (1 + jt(0.2)), 0.090, 3, 0.03, { fan: FA, cam: -0.06 }); }
  for (i = 0; i < 13; i++) {                                                                                                                                              // tertials and secondaries
    t = i / 12; var tert = i < 3;
    addFeather(arm, 0.03 + t * 0.39, 0.003 - i * 0.0017, az(-0.035, t), -0.04 + t * 0.26 + jt(0.02), (tert ? 0.29 + i * 0.03 : 0.375 + 0.05 * t) * (1 + jt(0.03)), tert ? 0.105 : 0.088, tert ? 6 : 1, 0.09, { fan: FA });
  }
  for (i = 0; i < 12; i++) { t = i / 11; addFeather(arm, 0.035 + t * 0.385, 0.014 - i * 0.0010, az(-0.095, t), -0.02 + t * 0.26 + jt(0.05), 0.200 * (1 + jt(0.10)), 0.084, 6, 0.07, { fan: FA }); }   // greater coverts
  for (i = 0; i < 13; i++) { t = i / 12; addFeather(arm, 0.030 + t * 0.390, 0.022 - i * 0.0008, az(-0.135, t), 0.02 + t * 0.26 + jt(0.08), 0.120 * (1 + jt(0.14)), 0.072, 2, 0.06, { fan: FA }); }   // median coverts
  for (i = 0; i < 14; i++) { t = i / 13; addFeather(arm, 0.025 + t * 0.395, 0.028 - i * 0.0006, az(-0.162, t), 0.06 + t * 0.26 + jt(0.10), 0.082 * (1 + jt(0.16)), 0.062, 7, 0.06, { fan: FA }); }   // lesser coverts
  for (i = 0; i < 15; i++) { t = i / 14; addFeather(arm, 0.020 + t * 0.400, 0.008, az(-0.198, t), 0.10 + t * 0.24 + jt(0.08), 0.064, 0.054, 7, 0.10, { fan: FA, rise: 0.42 }); }                     // marginal coverts round the leading edge
  for (i = 0; i < 15; i++) { t = i / 14; addFeather(arm, 0.020 + t * 0.400, -0.004, az(-0.190, t), 0.10 + t * 0.24, 0.070, 0.054, 3, 0.10, { fan: FA, rise: -0.30, cam: -0.06 }); }
  var NP = 10;
  function pAng(tt) { return 0.20 + 0.20 * tt; } function pFan(tt) { return 0.10 + 0.84 * Math.pow(tt, 1.18); }
  for (i = 0; i < 7; i++) { t = i / 6; addFeather(hand, 0.01 + t * 0.13, -0.016, -0.030 - 0.045 * t, pAng(t) + 0.02, 0.185, 0.092, 3, 0.03, { fan: [pFan(t * 0.9), 0, 0, 0], cam: -0.06 }); }   // under primary coverts
  for (i = 0; i < NP; i++) {                                                                                                                                              // primaries, P1 inside to P10 at the leading edge
    t = i / (NP - 1);
    var pl = 0.395 + 0.135 * Math.sin(Math.min(1, t * 1.22) * 1.5708) - (t > 0.80 ? (t - 0.80) * 0.52 : 0);
    addFeather(hand, 0.004 + t * 0.165, 0.004 - i * 0.0019, 0.020 - 0.075 * t, pAng(t), pl, 0.092 - 0.020 * t, 0, 0.11, { fan: [pFan(t), 0, 0, 0] });
  }
  for (i = 0; i < 9; i++) { t = i / 8; addFeather(hand, 0.004 + t * 0.160, 0.013 - i * 0.0010, -0.022 - 0.070 * t, pAng(t) + 0.03 + jt(0.03), (0.215 - 0.03 * t) * (1 + jt(0.08)), 0.070, 6, 0.07, { fan: [pFan(t), 0, 0, 0] }); }   // primary coverts
  for (i = 0; i < 7; i++) { t = i / 6; addFeather(hand, 0.000 + t * 0.150, 0.021 - i * 0.0008, -0.062 - 0.060 * t, pAng(t) + 0.10 + jt(0.08), 0.105, 0.062, 7, 0.06, { fan: [pFan(t), 0, 0, 0] }); }
  for (i = 0; i < 3; i++) { t = i / 2; addFeather(hand, 0.006 + t * 0.012, 0.027 - i * 0.0012, -0.088 - t * 0.008, 0.62 - t * 0.06, 0.125 + t * 0.045, 0.050, 7, 0.05, { fan: [0.62 + t * 0.08, 0, 0, 0] }); }   // alula
  var armGeo = featherGeo(arm), handGeo = featherGeo(hand);
  // scapulars: rooted on the back, they lie over the wing root and lift with it
  var sc = newA(), SX = 0.045, SY = 0.215, SZ = -0.03;
  function scapF(x, z, ang, len, wid, type, lift) {
    var ry = topY(x, z) + 0.010, tx2 = x + Math.sin(ang) * len, tz2 = z + Math.cos(ang) * len, ty = Math.max(topY(Math.min(tx2, 0.99 * ring(tz2)[1]), tz2) + 0.016, lift);
    addFeather(sc, x - SX, ry - SY, z - SZ, ang, len, wid, type, (ry - ty) / len, { cam: 0.12 });
  }
  for (i = 0; i < 7; i++) { t = i / 6; scapF(0.100 - t * 0.03, -0.050 + t * 0.20, 0.62 - t * 0.36 + jt(0.06), 0.215 + t * 0.03 + jt(0.02), 0.082, 6, 0.172 - t * 0.02); }   // long rear scapulars
  for (i = 0; i < 7; i++) { t = i / 6; scapF(0.090 - t * 0.03, -0.110 + t * 0.20, 0.70 - t * 0.38 + jt(0.08), 0.165 + jt(0.02), 0.076, 6, 0.184 - t * 0.012); }
  for (i = 0; i < 7; i++) { t = i / 6; scapF(0.076 - t * 0.02, -0.160 + t * 0.20, 0.76 - t * 0.40 + jt(0.10), 0.120 + jt(0.02), 0.068, 7, 0.200 - t * 0.008); }
  for (i = 0; i < 6; i++) { t = i / 5; scapF(0.120 + t * 0.03, -0.185 + t * 0.03, 1.05 - t * 0.30 + jt(0.08), 0.120, 0.070, 2, 0.184); }                                    // shoulder
  for (i = 0; i < 6; i++) { t = i / 5; scapF(0.062 - t * 0.012, -0.195 + t * 0.19, 0.80 - t * 0.40 + jt(0.10), 0.085, 0.060, 2, 0.212); }
  var scapGeo = featherGeo(sc);
  for (sd = -1; sd <= 1; sd += 2) {
    var side = new THREE.Group(); side.scale.set(sd * 1.12, 1.12, 1.12); side.position.set(sd * 0.150, 0.132, -0.060);
    var root = new THREE.Group(), wrist = new THREE.Group(); wrist.position.set(0.42, -0.007, -0.045);
    root.add(new THREE.Mesh(armGeo, matFeather)); wrist.add(new THREE.Mesh(handGeo, matFeather)); root.add(wrist); side.add(root); rig.add(side);
    var sg = new THREE.Group(), sp = new THREE.Group(); sg.scale.set(sd, 1, 1); sg.position.set(sd * SX, SY, SZ); sp.add(new THREE.Mesh(scapGeo, matFeather)); sg.add(sp); rig.add(sg);
    wings.push({ root: root, wrist: wrist, arm: root.children[0], scap: sp, k: sd });
  }
  // ----- tail: twelve short rectrices under azure coverts, rufous coverts below
  var tl = newA();
  for (i = 0; i < 5; i++) { t = i / 2 - 1; addFeather(tl, t * 0.045, -0.040, -0.150, t * 0.12, 0.22, 0.085, 3, -0.02, { fan: [0, 0, t * 0.22, 0], piv: [0, 0, 0], cam: -0.06 }); }
  for (i = 0; i < 12; i++) {
    t = (i + 0.5) / 6 - 1; var at = Math.abs(t);
    addFeather(tl, t * 0.034, -at * 0.016, -0.02, t * 0.07, 0.325 - at * at * 0.045, 0.070, 4, 0.03, { fan: [0, 0, t * 0.60, 0], piv: [t * 0.02, 0, -0.03] });
  }
  for (i = 0; i < 5; i++) { t = i / 2 - 1; addFeather(tl, t * 0.050, 0.020 - Math.abs(t) * 0.014, -0.115, t * 0.16, 0.215, 0.090, 5, 0.09, { fan: [0, 0, t * 0.26, 0], piv: [0, 0, 0] }); }
  for (i = 0; i < 4; i++) { t = (i + 0.5) / 2 - 1; addFeather(tl, t * 0.052, 0.036 - Math.abs(t) * 0.016, -0.185, t * 0.20, 0.165, 0.090, 5, 0.10, { fan: [0, 0, t * 0.16, 0], piv: [0, 0, 0] }); }
  tailG = new THREE.Group(); tailG.position.set(0, 0.058, 0.445); tailG.add(new THREE.Mesh(featherGeo(tl), matFeather)); rig.add(tailG);
  scene.add(bird); birdS.ms = Date.now() - t0;
})();

// Called every frame by the game. s = { amp (0..1 flap strength), phase (wing phase, radians), vy (vertical speed),
// time (seconds), alive (boolean), roll (radians of barrel roll in progress, 0 when level) }
function animateBird(dt, s) {
  var B = birdS, rig = B.rig, fan = birdU.uFan.value, head = birdU.uHead.value, i;
  dt = Math.max(0, dt || 0);
  B.amp += (s.amp - B.amp) * Math.min(1, dt * (s.amp > B.amp ? 34 : 8));
  var tk = s.alive ? sstep(0, 0.45, Math.abs(s.roll || 0)) : 0;
  B.tuck += (tk - B.tuck) * Math.min(1, dt * (tk > B.tuck ? 22 : 7));
  B.dead += ((s.alive ? 0 : 1) - B.dead) * Math.min(1, dt * 9);
  var tuck = B.tuck, dead = B.dead, live = 1 - dead;
  var F = sstep(0.02, 0.55, B.amp) * (1 - 0.82 * tuck), g = (1 - F) * (1 - tuck);       // F flapping, g gliding
  var ph = s.phase, c = Math.cos(ph), sn = Math.sin(ph);
  var down = Math.max(0, sn), up = Math.pow(Math.max(0, -Math.sin(ph - 0.30)), 0.85) * F;   // downstroke power, upstroke fold
  // wing pose while alive
  var rz = F * (0.20 + 0.86 * c) + g * (0.10 + 0.035 * Math.sin(s.time * 5.1)) + tuck * 0.16;
  var ry = F * (0.16 * down) - 0.26 * up - 0.24 * g - 0.62 * tuck;
  var rx = -0.12 * F * down + 0.30 * up + 0.03 * g;
  var wz = F * 0.42 * Math.sin(ph - 0.40) - 0.06 - 0.10 * g - 0.12 * tuck;
  var wy = -(0.04 + 0.85 * up) - 0.46 * g - 1.30 * tuck;
  var spread = clamp(1 - 0.84 * up - 0.50 * g - 0.92 * tuck, 0.05, 1);
  var fold = clamp(1 - 0.30 * up - 0.16 * g - 0.40 * tuck, 0.5, 1);                       // the elbow bends: the arm shortens and its feathers bunch
  for (i = 0; i < 2; i++) {
    var w = wings[i], fl = Math.sin(s.time * 13 + i * 2.1), fl2 = Math.sin(s.time * 17.3 + i * 1.3);
    // limp when dead: wings half open, dragged up and back by the fall, fluttering
    w.root.rotation.z = rz * live + dead * (0.82 + 0.16 * fl);
    w.root.rotation.y = ry * live + dead * (-0.34 + 0.06 * fl2);
    w.root.rotation.x = rx * live + dead * (0.22 + 0.08 * fl2);
    w.wrist.rotation.z = wz * live + dead * (-0.30 + 0.20 * fl2);
    w.wrist.rotation.y = wy * live + dead * (-0.70 + 0.10 * fl);
    var fo = fold * live + dead * 0.72; w.arm.scale.x = fo; w.wrist.position.x = 0.42 * fo;
    var szz = w.root.rotation.z; w.scap.rotation.z = szz > 0 ? szz * 0.55 : szz * 0.12;
  }
  fan.x = spread * live + dead * 0.50;
  fan.y = -(ry * live + dead * -0.34) * 0.9;
  // tail: fans and presses down on the flap and in a climb, closes in a roll
  var climb = clamp(s.vy / 8, 0, 1), dive = clamp(-s.vy / 12, 0, 1);
  fan.z = clamp(0.12 + 0.42 * B.amp + 0.30 * climb - 0.10 * tuck, 0.04, 1) * live + dead * (0.55 + 0.12 * Math.sin(s.time * 11));
  tailG.rotation.x = (0.03 + 0.20 * B.amp + 0.20 * climb - 0.10 * dive + 0.05 * F * c - 0.05 * tuck) * live + dead * (-0.30 + 0.10 * Math.sin(s.time * 9));
  tailG.rotation.z = 0.03 * Math.sin(s.time * 2.3) * g;
  // the body rides up as the wings press down, and rocks a little
  rig.position.y = -0.034 * F * c * live;
  rig.rotation.x = (0.045 * F * sn + 0.02 * g) * live;
  // the head holds level while the body pitches
  head.x = clamp(-(bird.rotation.x + rig.rotation.x) * 0.82, -0.55, 0.55) * live + dead * 0.30 * Math.sin(s.time * 8);
  head.y = 0.05 * Math.sin(s.time * 0.9) * Math.sin(s.time * 0.37) * live + dead * 0.25 * Math.sin(s.time * 6.1);
}
