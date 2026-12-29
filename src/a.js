(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var canvas = $('game');
function noWebGL() { $('startPanel').classList.remove('on'); $('errPanel').classList.add('on'); }
if (!window.THREE) { noWebGL(); return; }

// ---------- renderer ----------
var renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { noWebGL(); return; }
var DPR = window.devicePixelRatio || 1;
// Quality steps. The game moves down a step by itself when frames run slow.
var LEVELS = [
  { name: 'High',   pr: Math.min(DPR, 1.5), fx: true,  dens: 1.0 },
  { name: 'Medium', pr: Math.min(DPR, 1),   fx: true,  dens: 0.72 },
  { name: 'Low',    pr: Math.min(DPR, 1),   fx: false, dens: 0.5 },
  { name: 'Lowest', pr: 0.75,               fx: false, dens: 0.34 }
];
var level = 0, autoLock = false;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

function col(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
var seed = 20261229;
function R() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

var scene = new THREE.Scene();
var camera = new THREE.PerspectiveCamera(60, 1, 0.4, 560);

// ---------- noise helpers (everything is computed here, nothing is downloaded) ----------
function hash2(ix, iy, s) { var n = Math.sin(ix * 127.1 + iy * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
// value noise; px > 0 makes it repeat every px cells along x, py likewise along y
function vnoise(x, y, px, s, py) {
  var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  var xa = px ? ((x0 % px) + px) % px : x0, xb = px ? (xa + 1) % px : x0 + 1;
  var ya = py ? ((y0 % py) + py) % py : y0, yb = py ? (ya + 1) % py : y0 + 1;
  var a = hash2(xa, ya, s), b = hash2(xb, ya, s), c = hash2(xa, yb, s), d = hash2(xb, yb, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbmTile(u, v, p, oct, s) {
  var sum = 0, amp = 0.5, tot = 0;
  for (var o = 0; o < oct; o++) { sum += vnoise(u * p, v * p, p, s + o * 13, p) * amp; tot += amp; amp *= 0.5; p *= 2; }
  return sum / tot;
}
function dataTex(data, n) {
  var t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// four tiling noise layers in one texture: r soft, g medium, b ridged, a fine
var noiseTex = (function () {
  var n = 256, d = new Uint8Array(n * n * 4);
  for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
    var u = x / n, v = y / n, i = (y * n + x) * 4, rg = fbmTile(u, v, 6, 4, 7);
    d[i] = fbmTile(u, v, 4, 4, 1) * 255;
    d[i + 1] = fbmTile(u, v, 12, 4, 3) * 255;
    d[i + 2] = clamp(1 - Math.abs(rg * 2 - 1) * 1.6, 0, 1) * 255;
    d[i + 3] = fbmTile(u, v, 40, 2, 5) * 255;
  }
  return dataTex(d, n);
})();
var waterNTex = (function () {
  var n = 256, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4), x, y;
  for (y = 0; y < n; y++) for (x = 0; x < n; x++) h[y * n + x] = fbmTile(x / n, y / n, 5, 5, 90);
  for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
    var dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * 22, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * 22;
    var l = Math.sqrt(dx * dx + dy * dy + 1), i = (y * n + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  return dataTex(d, n);
})();
function canvasTex(c, srgb) {
  var t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); return t;
}

// ---------- shared shader code ----------
// uSunV is where the sun sits in the sky (haze, glitter); uSunL is the direction the warm light rakes in from.
var SUN_V = new THREE.Vector3(-0.105, 0.275, -0.955).normalize();
var SUN_L = new THREE.Vector3(-0.34, 0.31, -0.89).normalize();
var U = {
  uTime: { value: 0 }, uScroll: { value: 0 }, uSunV: { value: SUN_V }, uSunL: { value: SUN_L },
  uFogK: { value: 0.0084 }, uNoise: { value: noiseTex }
};
function uni(extra) { var o = {}, k; for (k in U) o[k] = U[k]; if (extra) for (k in extra) o[k] = extra[k]; return o; }
var GL_COMMON = [
  'uniform float uTime; uniform float uScroll; uniform vec3 uSunV; uniform vec3 uSunL; uniform float uFogK; uniform sampler2D uNoise;',
  'vec3 hazeCol(vec3 d){ float s=max(dot(d,uSunV),0.0);',
  '  vec3 c=mix(vec3(0.30,0.56,0.72),vec3(0.98,0.60,0.27),pow(s,4.0)); return c+vec3(1.0,0.66,0.30)*pow(s,26.0)*0.22; }',
  'float fogAmt(vec3 wp){ float dist=length(wp-cameraPosition); return 1.0-exp(-pow(dist*uFogK,1.5)); }',
  'vec3 fogged(vec3 c,vec3 wp){ return mix(c,hazeCol(normalize(wp-cameraPosition)),fogAmt(wp)); }',
  // is this point in sun? A ray toward the light has to clear the far rim, whose height wanders along the gorge.
  'float sunVis(vec3 wp){ float t=(wp.x+18.0)/(-uSunL.x); float h=wp.y+t*uSunL.y; float z=wp.z+t*uSunL.z-uScroll;',
  '  float n=sin(z*0.06283)+0.6*sin(z*0.12566+1.3); return smoothstep(24.0,34.0,h+5.5*n); }',
  'vec3 skyCol(vec3 d){ float h=max(d.y,0.0); float s=max(dot(d,uSunV),0.0);',
  '  vec3 c=mix(hazeCol(d),vec3(0.22,0.48,0.90),smoothstep(0.02,0.40,h)); c=mix(c,vec3(0.06,0.20,0.62),smoothstep(0.32,1.0,h));',
  '  return c+vec3(1.3,0.70,0.28)*pow(s,10.0)*0.40; }',
  'vec3 shade(vec3 alb,vec3 N,float ao,float vis,vec3 wp){',
  '  float ndl=max(dot(N,uSunL),0.0);',
  '  vec3 sun=vec3(1.0,0.60,0.27)*3.6*ndl*vis;',
  '  vec3 amb=mix(vec3(0.09,0.16,0.11),vec3(0.32,0.50,0.74),N.y*0.5+0.5);',
  '  amb+=vec3(0.50,0.30,0.12)*max(dot(N,vec3(0.86,0.30,0.40)),0.0)*0.55;',   // warm light bounced off the sunlit wall
  '  vec3 V=normalize(cameraPosition-wp);',
  '  float rim=pow(1.0-max(dot(N,V),0.0),3.0)*(0.25+0.75*vis);',
  '  return alb*(sun+amb*ao)+alb*rim*vec3(1.3,0.8,0.42)*0.7*ao; }',
  ''].join('\n');
var GL_FRAG = [
  'vec3 bump(vec3 N,vec3 p,float h,float k){ vec3 sx=dFdx(p), sy=dFdy(p); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1);',
  '  vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*N-k*g); }',
  // columns that have gone by dissolve so they never block the view
  'void passedFade(float z){ float f=clamp(1.0-(z-2.2)/4.0,0.0,1.0); if(f<0.999){ if(fract(dot(floor(gl_FragCoord.xy),vec2(0.7548,0.5698)))>=f) discard; } }',
  ''].join('\n');
var GL_TAIL = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
function shaderMat(vs, fs, extra, opts) {
  var p = { uniforms: uni(extra), vertexShader: GL_COMMON + vs, fragmentShader: GL_COMMON + GL_FRAG + fs + GL_TAIL };
  if (opts) for (var k in opts) p[k] = opts[k];
  var m = new THREE.ShaderMaterial(p); m.extensions.derivatives = true; return m;
}

// ---------- geometry helpers ----------
// A grid of points from fn(row, col) with smooth normals taken from neighbouring points, so seams and joins stay invisible.
// fn returns [x, y, z, u, v, extra]; ref(p, row, col) returns a direction the surface should face.
function gridGeo(rows, cols, fn, ref) {
  var w = cols + 3, P = [], r, c, i;
  for (r = 0; r < rows; r++) for (c = -1; c <= cols + 1; c++) P.push(fn(r, c));
  function at(rr, cc) { return P[rr * w + cc + 1]; }
  var n = rows * (cols + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ex = new Float32Array(n);
  for (r = 0; r < rows; r++) for (c = 0; c <= cols; c++) {
    var p = at(r, c), a = at(r, c + 1), b = at(r, c - 1), u = at(Math.min(r + 1, rows - 1), c), d = at(Math.max(r - 1, 0), c);
    var tx = a[0] - b[0], ty = a[1] - b[1], tz = a[2] - b[2], sx = u[0] - d[0], sy = u[1] - d[1], sz = u[2] - d[2];
    var nx = ty * sz - tz * sy, ny = tz * sx - tx * sz, nz = tx * sy - ty * sx, l = Math.sqrt(nx * nx + ny * ny + nz * nz), f = ref(p, r, c);
    if (l < 1e-7) { nx = f[0]; ny = f[1]; nz = f[2]; l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; }
    else if (nx * f[0] + ny * f[1] + nz * f[2] < 0) l = -l;
    i = r * (cols + 1) + c;
    pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
    nor[i * 3] = nx / l; nor[i * 3 + 1] = ny / l; nor[i * 3 + 2] = nz / l;
    uv[i * 2] = p[3] || 0; uv[i * 2 + 1] = p[4] || 0; ex[i] = p[5] === undefined ? 1 : p[5];
  }
  var idx = [];
  for (r = 0; r < rows - 1; r++) for (c = 0; c < cols; c++) {
    var i0 = r * (cols + 1) + c, i1 = i0 + 1, i2 = i0 + cols + 1, i3 = i2 + 1;
    idx.push(i0, i2, i1, i1, i2, i3);
  }
  // make the triangles wind the way the normals point
  var q = (Math.floor(rows / 2) * cols + Math.floor(cols / 2)) * 6, A = idx[q] * 3, B = idx[q + 1] * 3, C = idx[q + 2] * 3;
  var e1 = [pos[B] - pos[A], pos[B + 1] - pos[A + 1], pos[B + 2] - pos[A + 2]], e2 = [pos[C] - pos[A], pos[C + 1] - pos[A + 1], pos[C + 2] - pos[A + 2]];
  var gx = e1[1] * e2[2] - e1[2] * e2[1], gy = e1[2] * e2[0] - e1[0] * e2[2], gz = e1[0] * e2[1] - e1[1] * e2[0];
  if (gx * nor[A] + gy * nor[A + 1] + gz * nor[A + 2] < 0) for (i = 0; i < idx.length; i += 3) { var t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aAO', new THREE.BufferAttribute(ex, 1));
  g.setIndex(idx); return g;
}
function merge(list) {
  var names = Object.keys(list[0].attributes), total = 0, itotal = 0, i, k;
  for (i = 0; i < list.length; i++) { total += list[i].attributes.position.count; itotal += list[i].index ? list[i].index.count : list[i].attributes.position.count; }
  var g = new THREE.BufferGeometry(), idx = total > 65535 ? new Uint32Array(itotal) : new Uint16Array(itotal);
  for (k = 0; k < names.length; k++) {
    var size = list[0].attributes[names[k]].itemSize, arr = new Float32Array(total * size), off = 0;
    for (i = 0; i < list.length; i++) { arr.set(list[i].attributes[names[k]].array, off); off += list[i].attributes[names[k]].array.length; }
    g.setAttribute(names[k], new THREE.BufferAttribute(arr, size));
  }
  var vo = 0, io = 0;
  for (i = 0; i < list.length; i++) {
    var cnt = list[i].attributes.position.count, ix = list[i].index, j;
    if (ix) for (j = 0; j < ix.count; j++) idx[io++] = ix.array[j] + vo; else for (j = 0; j < cnt; j++) idx[io++] = j + vo;
    vo += cnt;
  }
  g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
function rawGeo(attrs, idx) {
  var g = new THREE.BufferGeometry();
  for (var k in attrs) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(attrs[k][0]), attrs[k][1]));
  if (idx) g.setIndex(idx); return g;
}

// ---------- sky dome: gradient, sun, cloud bands ----------
(function () {
  var m = shaderMat(
    'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    ['varying vec3 vDir;',
     'void main(){ vec3 d=normalize(vDir); vec3 c=skyCol(d); float s=max(dot(d,uSunV),0.0);',
     '  vec2 cp=d.xz/(max(d.y,0.0)+0.16);',
     '  float c1=texture2D(uNoise,cp*vec2(0.030,0.105)+vec2(uTime*0.0012,0.0)).r;',
     '  float c2=texture2D(uNoise,cp*vec2(0.10,0.34)+vec2(uTime*0.0025,0.1)).g;',
     '  float cl=smoothstep(0.50,0.72,c1*0.74+c2*0.38)*smoothstep(0.03,0.17,d.y);',
     '  vec3 cc=mix(vec3(0.86,0.50,0.52),vec3(1.9,1.10,0.55),pow(s,1.6))*mix(0.62,1.15,c2);',
     '  c=mix(c,cc,cl*0.92);',
     '  c+=vec3(10.0,7.0,3.8)*smoothstep(0.99950,0.99985,s);',
     '  c=mix(c,hazeCol(d),smoothstep(0.02,-0.04,d.y));',
     '  gl_FragColor=vec4(c,1.0);'].join('\n'), null, { side: THREE.BackSide, depthWrite: false });
  var dome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 20), m);
  dome.renderOrder = 10; dome.frustumCulled = false; scene.add(dome);
})();

// ---------- far mountains: layered ridges that fade into the haze ----------
(function () {
  var pos = [], colr = [], hz = [], idx = [], n = 0;
  var layers = [
    { z: -500, c: [0.20, 0.34, 0.50], h: 0.93, top: 150, mid: 46, cx: -40, s: 1 },
    { z: -450, c: [0.14, 0.30, 0.40], h: 0.86, top: 120, mid: 34, cx: 30, s: 2 },
    { z: -400, c: [0.08, 0.24, 0.28], h: 0.78, top: 100, mid: 22, cx: -14, s: 3 },
    { z: -350, c: [0.05, 0.19, 0.16], h: 0.68, top: 84, mid: 10, cx: 8, s: 4 }
  ];
  for (var li = 0; li < layers.length; li++) {
    var Ly = layers[li], start = n;
    for (var i = 0; i <= 120; i++) {
      var x = -480 + i * 8, dx = Math.abs(x - Ly.cx);
      var y = Ly.mid + (Ly.top - Ly.mid) * sstep(10, 300, dx) * (0.55 + 0.9 * vnoise(i * 0.09, Ly.s, 0, 40));
      y += (vnoise(i * 0.45, Ly.s, 0, 41) - 0.5) * 26 + (vnoise(i * 1.3, Ly.s, 0, 42) - 0.5) * 9;
      pos.push(x, -6, Ly.z, x, Math.max(y, 2), Ly.z);
      for (var k = 0; k < 2; k++) { colr.push(Ly.c[0], Ly.c[1], Ly.c[2]); hz.push(Ly.h - (k ? 0 : 0.06)); }
      if (i) idx.push(n - 2, n, n - 1, n - 1, n, n + 1);
      n += 2;
    }
  }
  var m = shaderMat(
    'attribute vec3 aCol; attribute float aHaze; varying vec3 vC; varying float vH; varying vec3 vWP;\nvoid main(){ vC=aCol; vH=aHaze; vWP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    'varying vec3 vC; varying float vH; varying vec3 vWP;\nvoid main(){ vec3 d=normalize(vWP-cameraPosition); gl_FragColor=vec4(mix(vC,hazeCol(d),vH),1.0);', null, { side: THREE.DoubleSide });
  var mesh = new THREE.Mesh(rawGeo({ position: [pos, 3], aCol: [colr, 3], aHaze: [hz, 1] }, idx), m);
  mesh.frustumCulled = false; scene.add(mesh);
})();

// ---------- river: moving normals, sky and cliff reflection, sun glitter, depth colour, ripples under the bird ----------
var waterU = { uWaterN: { value: waterNTex }, uBirdY: { value: 0 }, uSplash: { value: 0 } };
(function () {
  var m = shaderMat(
    'varying vec3 vWP; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }',
    ['varying vec3 vWP; uniform sampler2D uWaterN; uniform float uBirdY; uniform float uSplash;',
     'vec3 envCol(vec3 wp,vec3 Rd){',
     '  vec3 sky=skyCol(Rd); float sx=Rd.x>0.0?1.0:-1.0;',
     '  float tx=(sx*13.5-wp.x)/(Rd.x+sx*0.0005); float h=tx*Rd.y;',
     '  float wall=1.0-smoothstep(20.0,33.0,h);',
     '  vec3 wc=mix(vec3(0.015,0.060,0.030),vec3(0.10,0.15,0.05),smoothstep(0.0,22.0,h));',
     '  wc=mix(wc,hazeCol(Rd),1.0-exp(-tx*0.010));',
     '  return mix(sky,wc,wall); }',
     'void main(){',
     '  vec2 p=vec2(vWP.x,vWP.z-uScroll);',
     '  float dist=length(vWP-cameraPosition); vec3 V=(cameraPosition-vWP)/dist;',
     '  vec2 a=texture2D(uWaterN,p*0.11+vec2(0.013,0.045)*uTime).xy*2.0-1.0;',
     '  vec2 b=texture2D(uWaterN,p*0.31+vec2(-0.02,0.08)*uTime).xy*2.0-1.0;',
     '  vec2 c=texture2D(uWaterN,p*vec2(0.05,0.03)+vec2(0.004,0.02)*uTime).xy*2.0-1.0;',
     '  float calm=mix(1.0,0.30,smoothstep(20.0,170.0,dist));',
     '  vec2 nxy=(a*0.55+b*0.40+c*0.45)*calm;',
     '  float r=length(vWP.xz);',
     '  float wk=uBirdY*sin(r*4.2-uTime*8.0)*exp(-r*0.55);',
     '  float sr=uSplash*5.5; float sp=uSplash>0.0?sin((r-sr)*2.6)*exp(-abs(r-sr)*0.7)*exp(-uSplash*0.8)*1.6:0.0;',
     '  nxy+=normalize(vWP.xz+vec2(0.0001))*(wk*1.1+sp);',
     '  vec3 N=normalize(vec3(nxy.x*0.55,1.0,nxy.y*0.55));',
     '  float fres=0.03+0.97*pow(1.0-max(dot(N,V),0.0),5.0);',
     '  vec3 Rd=reflect(-V,N); Rd.y=abs(Rd.y)+0.02; Rd=normalize(Rd);',
     '  vec3 refl=envCol(vWP,Rd);',
     '  float shore=smoothstep(4.0,10.0,abs(vWP.x)+c.x*2.5);',
     '  vec3 body=mix(vec3(0.004,0.085,0.10),vec3(0.02,0.42,0.33),shore*0.85+0.08);',
     '  body+=vec3(0.0,0.26,0.21)*max(nxy.y*1.2+0.12,0.0)*(0.45+0.55*shore);',
     '  vec3 col=mix(body,refl,fres)+vec3(0.45,0.80,0.78)*max(wk,0.0)*0.55+vec3(0.6,0.9,0.9)*max(sp,0.0)*0.35;',
     '  float sd=max(dot(Rd,uSunV),0.0);',
     '  col+=vec3(1.0,0.70,0.36)*(pow(sd,260.0)*10.0+pow(sd,26.0)*0.50);',
     '  float fl=texture2D(uNoise,p*vec2(0.30,0.10)+vec2(0.0,uTime*0.05)).b*texture2D(uNoise,p*vec2(0.9,0.5)+vec2(0.0,uTime*0.11)).g;',
     '  col=mix(col,vec3(0.72,0.90,0.88),smoothstep(0.54,0.70,fl)*0.45*(1.0-smoothstep(40.0,110.0,dist)));',
     '  gl_FragColor=vec4(fogged(col,vWP),1.0);'].join('\n'), waterU);
  var water = new THREE.Mesh(new THREE.PlaneGeometry(1100, 700), m);
  water.rotation.x = -Math.PI / 2; water.position.z = -260; water.frustumCulled = false; water.renderOrder = 9; scene.add(water);
})();

// ---------- plant atlas: sixteen kinds of leaf, vine and flower, each painted once on a canvas ----------
var CELLS = 4, CELL = 256;
var atlasTex = (function () {
  var cv = document.createElement('canvas'); cv.width = cv.height = CELLS * CELL;
  var g = cv.getContext('2d'), rs = 4242;
  function RR() { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; }
  function hsl(h, s, l, a) { return 'hsla(' + h.toFixed(0) + ',' + clamp(s, 0, 100).toFixed(0) + '%,' + clamp(l, 2, 96).toFixed(0) + '%,' + (a === undefined ? 1 : a) + ')'; }
  function leaf(x, y, ang, len, wid, h, s, l) {
    g.save(); g.translate(x, y); g.rotate(ang);
    var gr = g.createLinearGradient(0, -wid, 0, wid);
    gr.addColorStop(0, hsl(h - 6, s, l + 9)); gr.addColorStop(0.5, hsl(h, s, l)); gr.addColorStop(1, hsl(h + 8, s, l - 9));
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.35, -wid, len, 0); g.quadraticCurveTo(len * 0.35, wid, 0, 0); g.fill();
    g.strokeStyle = hsl(h - 12, s, l + 20, 0.55); g.lineWidth = Math.max(0.6, wid * 0.09);
    g.beginPath(); g.moveTo(len * 0.06, 0); g.lineTo(len * 0.9, 0); g.stroke(); g.restore();
  }
  function bigLeaf(x, y, ang, len, wid, h, s, l) {
    g.save(); g.translate(x, y); g.rotate(ang);
    var gr = g.createLinearGradient(0, -wid, 0, wid);
    gr.addColorStop(0, hsl(h - 8, s, l + 10)); gr.addColorStop(0.48, hsl(h, s, l + 2)); gr.addColorStop(0.52, hsl(h, s, l - 4)); gr.addColorStop(1, hsl(h + 8, s, l - 11));
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.08, -wid * 1.15, len * 0.7, -wid * 0.9, len, 0); g.bezierCurveTo(len * 0.7, wid * 0.9, len * 0.08, wid * 1.15, 0, 0); g.fill();
    g.strokeStyle = hsl(h - 14, s - 10, l + 24, 0.6); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.96, 0); g.stroke();
    g.lineWidth = 0.9;
    for (var i = 1; i < 8; i++) {
      var t = i / 8, vx = len * t, vw = wid * 0.85 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12));
      g.beginPath(); g.moveTo(vx, 0); g.quadraticCurveTo(vx + len * 0.06, -vw * 0.6, vx + len * 0.12, -vw); g.stroke();
      g.beginPath(); g.moveTo(vx, 0); g.quadraticCurveTo(vx + len * 0.06, vw * 0.6, vx + len * 0.12, vw); g.stroke();
    }
    g.restore();
  }
  function blossom(x, y, r, h, l, petals) {
    petals = petals || 5; var a0 = RR() * 6.28;
    for (var i = 0; i < petals; i++) {
      var a = a0 + i * 6.283 / petals;
      g.fillStyle = hsl(h + (RR() - 0.5) * 14, 92, l + (RR() - 0.5) * 10);
      g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.62, r * 0.36, a, 0, 6.283); g.fill();
    }
    g.fillStyle = hsl(48, 100, 62); g.beginPath(); g.arc(x, y, r * 0.26, 0, 6.283); g.fill();
  }
  function cluster(hue, light, fh, fl, cx, cy, rx, ry, n) {
    cx = cx || 128; cy = cy || 126; rx = rx || 96; ry = ry || 92; n = n || 250;
    for (var i = 0; i < n; i++) {
      var t = i / n, a = RR() * 6.283, rad = Math.sqrt(RR()), x = cx + Math.cos(a) * rad * rx, y = cy + Math.sin(a) * rad * ry;
      var l = light * (0.42 + 0.62 * t) + (1 - y / 256) * 12 - 4;
      leaf(x, y, -1.57 + (RR() - 0.5) * 2.8 + (x - cx) * 0.01, 17 + RR() * 13, 5 + RR() * 4, hue + (RR() - 0.5) * 34, 48 + RR() * 28, l);
    }
    if (fh !== undefined) for (var k = 0; k < 54; k++) {
      var b = RR() * 6.283, br = Math.sqrt(RR()) * 0.92;
      blossom(cx + Math.cos(b) * br * rx, cy + Math.sin(b) * br * ry - 4, 5 + RR() * 5, fh, fl);
    }
  }
  function fern(hue, light) {
    for (var f = 0; f < 10; f++) {
      var th = (f / 9 - 0.5) * 2.3 + (RR() - 0.5) * 0.2, len = Math.min(150 + RR() * 85, 112 / Math.max(Math.abs(Math.sin(th)), 0.2));
      var bx = 128, by = 252, mx = bx + Math.sin(th) * len * 0.55, my = by - Math.cos(th) * len * 0.75;
      var ex = bx + Math.sin(th) * len * 1.0, ey = by - Math.cos(th) * len * 0.72 + Math.abs(Math.sin(th)) * 22;
      ey = Math.max(ey, 8);
      var l = light + (RR() - 0.5) * 10 - Math.abs(th) * 3, px = bx, py = by;
      for (var i = 1; i <= 26; i++) {
        var t = i / 26, q = 1 - t, x = q * q * bx + 2 * q * t * mx + t * t * ex, y = q * q * by + 2 * q * t * my + t * t * ey;
        var ta = Math.atan2(y - py, x - px), ll = 25 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.04)), 0.7) * (1 - t * 0.35) + 2;
        g.strokeStyle = hsl(hue + 12, 45, light - 8); g.lineWidth = 2.2 * (1 - t) + 0.6; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
        leaf(x, y, ta - 1.15, ll, 3.4, hue + (RR() - 0.5) * 12, 62, l + t * 8);
        leaf(x, y, ta + 1.15, ll, 3.4, hue + (RR() - 0.5) * 12, 62, l - 5 + t * 8);
        px = x; py = y;
      }
    }
  }
  function broad(hue, light, lenK, widK, n) {
    for (var i = 0; i < n; i++) {
      var th = ((i * 7) % n / (n - 1) - 0.5) * 2.2 + (RR() - 0.5) * 0.25, len = (110 + RR() * 60) * lenK;
      len = Math.min(len, 108 / Math.max(Math.abs(Math.sin(th)), 0.25));
      var sl = 30 + RR() * 30, sx = 128 + Math.sin(th) * sl, sy = 252 - Math.cos(th) * sl;
      g.strokeStyle = hsl(hue + 10, 45, light - 6); g.lineWidth = 3.4; g.beginPath(); g.moveTo(128, 254); g.lineTo(sx, sy); g.stroke();
      bigLeaf(sx, sy, th - 1.57, len, (26 + RR() * 16) * widK, hue + (RR() - 0.5) * 18, 60 + RR() * 18, light + (RR() - 0.5) * 12 - Math.abs(th) * 3);
    }
  }
  function vine(hue, light, fh) {
    for (var s = 0; s < 3; s++) {
      var x0 = 128 + (s - 1) * 46 + (RR() - 0.5) * 16, ph = RR() * 6, top = 6 + RR() * (s === 1 ? 10 : 90), px = x0, py = 254, k = 0;
      for (var y = 250; y >= top; y -= 5) {
        var x = x0 + Math.sin(y * 0.043 + ph) * 15;
        g.strokeStyle = hsl(hue + 20, 34, light - 12); g.lineWidth = 2.1; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
        if (k++ % 2 === 0) {
          var sd = (k % 4 === 1) ? 1 : -1;
          leaf(x, y, -1.57 + sd * (0.75 + RR() * 0.6), 15 + RR() * 9, 5.5 + RR() * 2.5, hue + (RR() - 0.5) * 22, 62, light + (RR() - 0.5) * 14);
          if (fh !== undefined && RR() < 0.42) blossom(x - sd * 7, y + 2, 4.5 + RR() * 3, fh, 68);
        }
        px = x; py = y;
      }
    }
  }
  function curtain(hue, light) {
    for (var s = 0; s < 54; s++) {
      var x0 = 12 + RR() * 232, len = 50 + RR() * 190 * (0.45 + 0.55 * Math.sin(Math.PI * x0 / 256)), ph = RR() * 6, l = light + (RR() - 0.5) * 16;
      g.strokeStyle = hsl(hue + 8, 50, l - 8); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x0, 254);
      for (var y = 250; y >= 254 - len; y -= 6) {
        var x = x0 + Math.sin(y * 0.06 + ph) * 3; g.lineTo(x, y);
      }
      g.stroke();
      for (y = 248; y >= 254 - len; y -= 7) {
        x = x0 + Math.sin(y * 0.06 + ph) * 3;
        leaf(x, y, -1.57 + (RR() < 0.5 ? 1 : -1) * (0.7 + RR() * 0.5), 7 + RR() * 4, 2.6, hue + (RR() - 0.5) * 24, 62, l + 2);
      }
    }
  }
  function reeds(hue, light) {
    for (var i = 0; i < 40; i++) {
      var x0 = 128 + (RR() - 0.5) * 150, len = 110 + RR() * 130, th = (x0 - 128) * 0.004 + (RR() - 0.5) * 0.5;
      len = Math.min(len, 238);
      g.save(); g.translate(x0, 254); g.rotate(th);
      leaf(0, 0, -1.57 + (RR() - 0.5) * 0.14, len, 3.2 + RR() * 2.4, hue + (RR() - 0.5) * 24, 55 + RR() * 20, light + (RR() - 0.5) * 18);
      if (i % 6 === 0) { g.fillStyle = hsl(26, 50, 24); g.beginPath(); g.ellipse(0, -len * 0.86, 3.6, 13, 0, 0, 6.283); g.fill(); }
      g.restore();
    }
  }
  function spikes(fh) {
    for (var s = 0; s < 5; s++) {
      var x0 = 128 + (s - 2) * 30 + (RR() - 0.5) * 14, th = (s - 2) * 0.16, h = 150 + RR() * 70;
      g.save(); g.translate(x0, 252); g.rotate(th);
      g.strokeStyle = hsl(95, 45, 26); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h); g.stroke();
      for (var k = 0; k < 7; k++) {
        var yy = -h + k * 15, sd = k % 2 ? 1 : -1;
        g.fillStyle = hsl(fh + (RR() - 0.5) * 12, 95, 50 + k * 1.5);
        g.beginPath(); g.moveTo(0, yy + 9); g.lineTo(sd * 26, yy - 5); g.lineTo(sd * 3, yy - 3); g.closePath(); g.fill();
        g.fillStyle = hsl(46, 100, 58); g.beginPath(); g.moveTo(sd * 10, yy + 3); g.lineTo(sd * 26, yy - 5); g.lineTo(sd * 14, yy - 2); g.closePath(); g.fill();
      }
      g.restore();
    }
  }
  var painters = [
    function () { fern(118, 27); },
    function () { fern(96, 32); },
    function () { broad(132, 26, 1, 1, 7); },
    function () { broad(106, 31, 1.25, 0.62, 8); },
    function () { cluster(134, 28); },
    function () { cluster(100, 36); },
    function () { cluster(124, 30, 328, 64); },
    function () { cluster(114, 29, 14, 55); },
    function () { vine(120, 30); },
    function () { vine(128, 29, 276); },
    function () { curtain(106, 28); },
    function () { reeds(90, 32); },
    function () { cluster(126, 28, 318, 56, 128, 150, 104, 82, 190); },
    function () { cluster(110, 30, 50, 58, 128, 150, 104, 82, 190); },
    function () { broad(126, 28, 0.9, 0.9, 5); spikes(8); },
    function () { broad(118, 29, 1.0, 0.45, 9); for (var i = 0; i < 9; i++) blossom(40 + RR() * 176, 40 + RR() * 120, 13 + RR() * 5, 40, 93, 6); }
  ];
  for (var i = 0; i < 16; i++) {
    g.save(); g.translate((i % CELLS) * CELL, Math.floor(i / CELLS) * CELL);
    g.beginPath(); g.rect(3, 3, CELL - 6, CELL - 6); g.clip(); painters[i](); g.restore();
  }
  return canvasTex(cv, false);
})();
function cellUV(i) { return [(i % CELLS) / CELLS, 1 - (Math.floor(i / CELLS) + 1) / CELLS]; }

// ---------- materials for the gorge ----------
var ROCK_VS = [
  'attribute float aAO; varying vec3 vOP; varying vec3 vWP; varying vec3 vN; varying float vAO; varying float vVis;',
  'void main(){ vec4 p=vec4(position,1.0); vec3 n=normal;',
  '#ifdef USE_INSTANCING',
  '  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;',
  '#endif',
  '  vOP=p.xyz; vec4 wp=modelMatrix*p; vWP=wp.xyz; vN=normalize(mat3(modelMatrix)*n); vAO=aAO; vVis=sunVis(wp.xyz);',
  '  gl_Position=projectionMatrix*viewMatrix*wp; }'].join('\n');
var ROCK_FS = [
  'varying vec3 vOP; varying vec3 vWP; varying vec3 vN; varying float vAO; varying float vVis;',
  'void main(){',
  '  vec3 N=normalize(vN); float top=smoothstep(0.45,0.8,N.y);',
  '  vec2 uvS=vec2(vOP.z+vOP.x*0.7,vOP.y);',                       // skewed side projection: no stretching on faces that look up or down the gorge
  '  vec4 n1=texture2D(uNoise,uvS*0.021);',
  '  vec4 n2=mix(texture2D(uNoise,uvS*0.11),texture2D(uNoise,vOP.xz*0.11),top);',
  '  vec4 n3=mix(texture2D(uNoise,uvS*0.47),texture2D(uNoise,vOP.xz*0.47),top);',
  '  float band=vOP.y*0.42+n1.r*2.4+n2.g*0.5; float bf=fract(band); float tone=fract(sin(floor(band)*12.9898)*43758.5453);',
  '  vec3 alb=mix(vec3(0.27,0.20,0.15),vec3(0.60,0.46,0.32),tone);',
  '  alb=mix(alb,vec3(0.50,0.20,0.10),smoothstep(0.68,0.95,fract(tone*7.3)));',
  '  float seam=smoothstep(0.86,0.99,bf)+smoothstep(0.10,0.0,bf)*0.7;',
  '  alb*=(0.72+0.46*n3.g)*mix(1.0,0.46,seam);',
  '  float streak=texture2D(uNoise,vec2(uvS.x*0.31,vOP.y*0.017)).g;',
  '  alb*=mix(1.0,0.48,smoothstep(0.52,0.74,streak)*(1.0-top));',
  '  float moss=clamp(smoothstep(0.18,0.55,N.y+n2.r*0.5-0.15)+smoothstep(0.50,0.66,n1.r*0.6+n2.g*0.5)*0.8,0.0,1.0);',
  '  vec3 mossC=mix(vec3(0.022,0.085,0.016),vec3(0.12,0.23,0.03),n3.r);',
  '  alb=mix(alb,mossC,moss*0.93);',
  '  alb=mix(alb,alb*vec3(0.30,0.50,0.40),smoothstep(1.7,0.1,vWP.y));',
  '  float h=(n3.g*0.11+n2.b*0.32)*(1.0-0.6*moss)-seam*0.14;',
  '  N=bump(N,vWP,h,1.0);',
  '  vec3 col=shade(alb,N,vAO,vVis,vWP);',
  '  gl_FragColor=vec4(fogged(col,vWP),1.0);'].join('\n');
var BARK_FS = [
  'varying vec3 vOP; varying vec3 vWP; varying vec3 vN; varying float vAO; varying float vVis;',
  'void main(){ float n=texture2D(uNoise,vec2(vOP.x+vOP.z,vOP.y*0.25)*0.9).g;',
  '  vec3 col=shade(vec3(0.20,0.13,0.08)*(0.55+0.9*n),normalize(vN),1.0,vVis,vWP);',
  '  gl_FragColor=vec4(fogged(col,vWP),1.0);'].join('\n');
var matWall = shaderMat(ROCK_VS, ROCK_FS), matBoulder = shaderMat(ROCK_VS, ROCK_FS), matBark = shaderMat(ROCK_VS, BARK_FS);

var LEAF_VS = [
  'attribute vec4 aCell; attribute vec4 aTint; varying vec2 vUv; varying vec3 vWP; varying vec3 vTint; varying float vVis; varying vec2 vLoc; varying vec3 vRight;',
  'void main(){ vUv=aCell.xy+uv*aCell.zw; vLoc=uv; vTint=aTint.rgb; vRight=normalize(mat3(instanceMatrix)[0]);',
  '  vec4 wp=modelMatrix*(instanceMatrix*vec4(position,1.0));',
  '  float sw=aTint.a*uv.y;',
  '  wp.x+=sin(uTime*1.4+wp.z*0.4+wp.y*0.3)*0.10*sw; wp.z+=cos(uTime*1.1+wp.x*0.5)*0.06*sw;',
  '  vWP=wp.xyz; vVis=sunVis(wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }'].join('\n');
var LEAF_FS = [
  'varying vec2 vUv; varying vec3 vWP; varying vec3 vTint; varying float vVis; varying vec2 vLoc; varying vec3 vRight;',
  'uniform sampler2D uAtlas; uniform float uFade;',
  'void main(){',
  '  vec4 t=texture2D(uAtlas,vUv); if(t.a<0.45) discard;',
  '  if(uFade>0.5) passedFade(vWP.z);',
  '  vec3 alb=pow(t.rgb,vec3(2.2))*vTint;',
  '  vec3 V=normalize(cameraPosition-vWP);',
  // each card is shaded like a rounded clump, so the side toward the sun catches the light
  '  vec3 N=normalize(vRight*(vLoc.x*2.0-1.0)+vec3(0.0,1.0,0.0)*(vLoc.y*2.0-1.0)+V*0.55);',
  '  float wrap=max(dot(N,uSunL)*0.6+0.4,0.0); wrap*=wrap;',
  '  float back=pow(max(dot(-V,uSunL),0.0),2.0);',
  '  vec3 sun=vec3(1.0,0.64,0.30)*vVis*(wrap*2.6+back*0.9);',
  '  vec3 amb=mix(vec3(0.07,0.16,0.14),vec3(0.24,0.40,0.52),N.y*0.5+0.5);',
  '  vec3 col=alb*(amb+sun)*mix(0.62,1.05,vLoc.y);',
  '  col+=alb*vec3(1.0,1.0,0.22)*vVis*back*wrap*0.9;',
  '  gl_FragColor=vec4(fogged(col,vWP),1.0);'].join('\n');
var matLeaf = shaderMat(LEAF_VS, LEAF_FS, { uAtlas: { value: atlasTex }, uFade: { value: 0 } }, { side: THREE.DoubleSide });
var matGateLeaf = shaderMat(LEAF_VS, LEAF_FS, { uAtlas: { value: atlasTex }, uFade: { value: 1 } }, { side: THREE.DoubleSide });

var matFall = shaderMat(
  'attribute float aLayer; varying vec2 vUv; varying vec3 vWP; varying float vVis; varying float vLayer;\nvoid main(){ vUv=uv; vLayer=aLayer; vec4 wp=modelMatrix*vec4(position,1.0); vWP=wp.xyz; vVis=sunVis(wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }',
  ['varying vec2 vUv; varying vec3 vWP; varying float vVis; varying float vLayer;',
   'void main(){ float sp=0.55+0.25*vLayer;',
   '  float n=texture2D(uNoise,vec2(vUv.x*0.9+vLayer*0.37,vUv.y*0.10-uTime*sp*0.28)).g;',
   '  float n2=texture2D(uNoise,vec2(vUv.x*2.6+vLayer*0.2,vUv.y*0.30-uTime*sp*0.8)).r;',
   '  float n3=texture2D(uNoise,vec2(vUv.x*6.0,vUv.y*0.8-uTime*sp*1.9)).b;',
   '  float st=smoothstep(0.32,0.78,n*0.55+n2*0.45+n3*0.28);',
   '  float edge=smoothstep(0.0,0.24,vUv.x)*smoothstep(1.0,0.76,vUv.x);',
   '  float a=edge*(0.30+0.70*st)*smoothstep(0.0,0.9,vUv.y);',
   '  vec3 col=mix(vec3(0.20,0.42,0.56),vec3(1.0),st*st)*(vec3(0.80,0.92,1.0)+vVis*vec3(1.5,0.9,0.4));',
   '  gl_FragColor=vec4(fogged(col,vWP),a*0.94);'].join('\n'), null, { transparent: true, depthWrite: false, side: THREE.DoubleSide });

var FOAM_VS = [
  'varying vec2 vUv; varying vec3 vWP;',
  'void main(){ vUv=uv; vec4 p=vec4(position,1.0);',
  '#ifdef USE_INSTANCING',
  '  p=instanceMatrix*p;',
  '#endif',
  '  vec4 wp=modelMatrix*p; vWP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }'].join('\n');
var FOAM_FS = [
  'varying vec2 vUv; varying vec3 vWP; uniform float uAlpha;',
  'void main(){',
  '  float n=texture2D(uNoise,vec2(vUv.x*0.33+uTime*0.03,vUv.y*1.1-uTime*0.06)).g;',
  '  float n2=texture2D(uNoise,vUv*vec2(1.3,0.9)+vec2(-uTime*0.04,uTime*0.02)).r;',
  '  float a=smoothstep(0.28,0.60,n*0.7+n2*0.5-vUv.y*0.55+0.14)*smoothstep(1.0,0.7,vUv.y);',
  '  gl_FragColor=vec4(fogged(vec3(0.80,0.93,0.92),vWP),a*0.85*uAlpha);'].join('\n');
function foamMat(alphaU) {
  return shaderMat(FOAM_VS, FOAM_FS, { uAlpha: alphaU || { value: 1 } }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
var matFoam = foamMat(), matFoamGate = foamMat();

var mistU = { uMistA: { value: 1 } };
var matMist = shaderMat(
  ['attribute vec4 aMist; attribute vec2 aSeed; varying vec2 vUv; varying float vA; varying vec3 vWP; varying float vS;',
   'void main(){ vUv=uv; vS=aSeed.x; float life=fract(aSeed.x+uTime*aSeed.y); vec3 c=aMist.xyz; c.y+=life*aMist.w*0.35;',
   '  vec4 wc=modelMatrix*vec4(c,1.0); vec4 mv=viewMatrix*wc; mv.xy+=position.xy*aMist.w*(0.7+0.6*life);',
   '  vWP=wc.xyz; vA=sin(life*3.14159)*smoothstep(4.0,18.0,-mv.z); gl_Position=projectionMatrix*mv; }'].join('\n'),
  ['varying vec2 vUv; varying float vA; varying vec3 vWP; varying float vS; uniform float uMistA;',
   'void main(){ float r=length(vUv-0.5)*2.0; float a=smoothstep(1.0,0.1,r);',
   '  a*=0.35+1.0*texture2D(uNoise,vUv*0.55+vec2(vS*3.1,vS*7.7+uTime*0.02)).r;',
   '  vec3 d=normalize(vWP-cameraPosition); vec3 col=mix(vec3(0.62,0.82,0.92),hazeCol(d)*1.35,0.62);',
   '  gl_FragColor=vec4(col,a*vA*0.30*uMistA*(1.0-0.6*fogAmt(vWP)));'].join('\n'), mistU, { transparent: true, depthWrite: false });

var matRay = shaderMat(
  'attribute float aSeedR; varying vec2 vUv; varying vec3 vWP; varying float vS;\nvoid main(){ vUv=uv; vS=aSeedR; vec4 wp=modelMatrix*vec4(position,1.0); vWP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }',
  ['varying vec2 vUv; varying vec3 vWP; varying float vS;',
   'void main(){ float ac=sin(vUv.x*3.14159); ac*=ac; float al=smoothstep(0.0,0.2,vUv.y)*smoothstep(1.0,0.4,vUv.y);',
   '  float n=texture2D(uNoise,vec2(vUv.x*0.7+vS,uTime*0.008+vS*3.0)).g; float st=0.25+1.5*smoothstep(0.3,0.7,n);',
   '  float dist=length(vWP-cameraPosition); float nf=smoothstep(8.0,30.0,dist)*(1.0-smoothstep(150.0,220.0,dist));',
   '  gl_FragColor=vec4(vec3(1.0,0.70,0.34)*ac*al*st*nf*0.20,1.0);'].join('\n'), null,
  { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// ---------- canyon shape ----------
var L = 120, NCHUNK = 3, WROWS = 56, PLAT = [1.5, 4, 8, 14, 22, 32, 46];
function strataWarp(y, z) { return (vnoise(z / L * 9, y * 0.08, 9, 23) - 0.5) * 1.2; }
function ledgeAmp(side, k) { var h = hash2(k, 7, 5 + (side > 0 ? 100 : 0)); return 0.4 + 2.5 * h * h; }
// Half the width of the gorge at height y. Each rock layer swells toward the river near its top, then steps back: a ledge.
function halfWidth(side, y, z, cs) {
  var zz = z / L, ss = side > 0 ? 100 : 0, w = Math.sin(Math.PI * zz); w *= w;
  var hw = 10.0 + 0.25 * Math.max(y, 0);
  hw += 1.3 * Math.sin(zz * 6.2832 + 1.0 + ss) + 0.8 * Math.sin(zz * 12.566 + 4.0 + ss * 0.7);
  hw += (vnoise(zz * 7, y * 0.06, 7, 11 + ss) - 0.5) * 5.0;
  hw += (vnoise(zz * 5, y * 0.05, 5, cs + ss) - 0.5) * 5.5 * w;
  var t = y / 3.4 + strataWarp(y, z), k = Math.floor(t), f = t - k, amp = ledgeAmp(side, k);
  hw -= amp * (f * f * f - 0.25);
  hw += (vnoise(zz * 40, y * 0.33, 40, 31 + ss) - 0.5) * 1.3 + (vnoise(zz * 110, y * 0.9, 110, 37 + ss) - 0.5) * 0.45;
  if (y < 2) hw -= (2 - y) * 0.4;
  return Math.max(hw, 7.6);
}
function rimY(side, z) { return 29 + 6 * vnoise(z / L * 6, 0.5, 6, 61 + (side > 0 ? 100 : 0)); }
function platY(side, z, d) { return rimY(side, z) + d * 0.10 + (vnoise(z / L * 8, d * 0.07, 8, 71 + (side > 0 ? 100 : 0)) - 0.4) * Math.min(d, 10) * 0.8; }
function ledgeY(k, z) { var y = 3.4 * k; for (var i = 0; i < 3; i++) y = 3.4 * (k - strataWarp(y, z)); return y; }
function wallGeo(side, cs) {
  var NZ = 96;
  return gridGeo(WROWS + PLAT.length, NZ, function (r, c) {
    var z = -c * L / NZ, H = rimY(side, z);
    if (r >= WROWS) { var d = PLAT[r - WROWS]; return [side * (halfWidth(side, H, z, cs) + d), platY(side, z, d), z, 0, 0, 1]; }
    var y = -1.5 + (H + 1.5) * r / (WROWS - 1), hw = halfWidth(side, y, z, cs);
    var av = 0.25 * (halfWidth(side, y + 2, z, cs) + halfWidth(side, y - 2, z, cs) + halfWidth(side, y, z + 2.5, cs) + halfWidth(side, y, z - 2.5, cs));
    return [side * hw, y, z, 0, 0, clamp(0.92 - 0.26 * (hw - av), 0.4, 1.15) * (0.7 + 0.3 * sstep(0, 5, y))];
  }, function () { return [-side, 0.35, 0]; });
}
var boulderGeo = gridGeo(10, 14, function (r, c) {
  var th = r / 9 * Math.PI, ph = c / 14 * 6.2832, st = Math.sin(th);
  var rad = 1 + st * ((vnoise(c / 14 * 5, th * 1.6, 5, 81) - 0.5) * 0.55 + (vnoise(c / 14 * 10, th * 3.3, 10, 83) - 0.5) * 0.22);
  return [st * Math.cos(ph) * rad, Math.cos(th) * rad * 0.78, st * Math.sin(ph) * rad, 0, 0, 0.75 + 0.25 * Math.cos(th)];
}, function (p) { return [p[0], p[1] + 0.001, p[2]]; });
var trunkGeo = (function () {
  var g = new THREE.CylinderGeometry(0.13, 0.27, 1, 7, 3); g.translate(0, 0.5, 0);
  var a = new Float32Array(g.attributes.position.count); for (var i = 0; i < a.length; i++) a[i] = 1;
  g.setAttribute('aAO', new THREE.BufferAttribute(a, 1)); return g;
})();
var cardGeo = (function () { var g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); return g; })();
var spriteGeo = new THREE.PlaneGeometry(1, 1);

var dummy = new THREE.Object3D(), UP = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3();
// instanced plant cards: each item is [cell, x, y, z, width, height, yaw, r, g, b, sway]
function cardMesh(items, mat) {
  var n = items.length, geo = new THREE.InstancedBufferGeometry();
  geo.index = cardGeo.index; geo.attributes.position = cardGeo.attributes.position; geo.attributes.uv = cardGeo.attributes.uv;
  var cell = new Float32Array(n * 4), tint = new Float32Array(n * 4), m = new THREE.InstancedMesh(geo, mat, n);
  for (var i = 0; i < n; i++) {
    var it = items[i], uv = cellUV(it[0]);
    cell[i * 4] = uv[0] + 0.004; cell[i * 4 + 1] = uv[1] + 0.004; cell[i * 4 + 2] = 1 / CELLS - 0.008; cell[i * 4 + 3] = 1 / CELLS - 0.008;
    tint[i * 4] = it[7]; tint[i * 4 + 1] = it[8]; tint[i * 4 + 2] = it[9]; tint[i * 4 + 3] = it[10];
    dummy.position.set(it[1], it[2], it[3]); dummy.rotation.set(0, it[6], 0); dummy.scale.set(it[4], it[5], 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
  }
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 4)); geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 4));
  m.frustumCulled = false; return m;
}
function leafTint(k) { var v = (0.78 + R() * 0.42) * (k || 1); return [v * (0.85 + R() * 0.3), v, v * (0.75 + R() * 0.35)]; }

// ---------- one stretch of gorge; three of them leapfrog ----------
function buildChunk(ci) {
  var cs = 300 + ci * 17, g = new THREE.Group(), F = [], i, side, z, y, k, s, t;
  function card(cell, x, yy, zz, w, h, yaw, sway, bright) { var c = leafTint(bright); F.push([cell, x, yy, zz, w, h, yaw, c[0], c[1], c[2], sway]); }
  function yawFor(sd) { return -sd * 0.45 + (R() - 0.5) * 1.0; }
  g.add(new THREE.Mesh(merge([wallGeo(-1, cs), wallGeo(1, cs)]), matWall));

  // waterfalls: ribbons that pour off a ledge and fall clear of the rock below
  var falls = [], fp = [], fu = [], fl = [], fi = [], fn = 0, mist = [], foamP = [], foamU = [], foamI = [], foamN = 0;
  function ring(x, zz, r0, r1, segs) {
    for (var q = 0; q <= segs; q++) {
      var a = q / segs * 6.2832, cx = Math.cos(a), sz = Math.sin(a);
      foamP.push(x + cx * r0, 0.05, zz + sz * r0, x + cx * r1, 0.05, zz + sz * r1); foamU.push(a * r1 * 0.5, 0, a * r1 * 0.5, 1);
      if (q) foamI.push(foamN - 2, foamN, foamN - 1, foamN - 1, foamN, foamN + 1);
      foamN += 2;
    }
  }
  for (side = -1; side <= 1; side += 2) {
    var nf = (ci + (side > 0 ? 1 : 0)) % 3 === 0 ? 2 : 1;
    for (i = 0; i < nf; i++) {
      z = -(14 + R() * (L / nf - 28)) - i * L / nf; k = 5 + Math.floor(R() * 4); var y0 = ledgeY(k, z) + 0.3, w = 3.0 + R() * 2.2;
      var prof = [], env = 1e9;
      for (y = y0; y > -0.8; y -= 0.8) { env = Math.min(env, Math.min(halfWidth(side, y, z - w * 0.3, cs), halfWidth(side, y, z + w * 0.3, cs)) - 0.3); prof.push([env - 0.02 * (y0 - y), Math.max(y, -0.2)]); }
      for (var layer = 0; layer < 2; layer++) {
        var wl = w * (layer ? 0.62 : 1), zo = layer ? (R() - 0.5) * w * 0.3 : 0;
        for (var q = 0; q < prof.length; q++) {
          for (var c3 = 0; c3 < 3; c3++) {
            fp.push(side * (prof[q][0] - layer * 0.25 - (c3 === 1 ? 0.35 : 0)), prof[q][1], z + zo + (c3 - 1) * wl * 0.5);
            fu.push(c3 * 0.5, (y0 - prof[q][1]) * (layer ? 0.8 : 1)); fl.push(layer);
          }
          if (q) for (c3 = 0; c3 < 2; c3++) { var a0 = fn - 3 + c3, b0 = fn + c3; fi.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
          fn += 3;
        }
      }
      var bx = side * (prof[prof.length - 1][0] - 0.4);
      falls.push({ side: side, z: z, w: w, y0: y0 });
      ring(bx - side * 0.4, z, 0.2, 3.2 + w * 0.5, 18);
      for (q = 0; q < 9; q++) mist.push(bx - side * (0.5 + R() * 3.0), 0.4 + R() * 2.6, z + (R() - 0.5) * (w + 3), 4.5 + R() * 5, R(), 0.10 + R() * 0.10);
      for (q = 0; q < 3; q++) mist.push(bx + side * 0.3, y0 * (0.3 + 0.25 * q), z + (R() - 0.5) * w, 3 + R() * 2.5, R(), 0.12 + R() * 0.1);
    }
  }
  function nearFall(sd, zz, yy) { for (var q = 0; q < falls.length; q++) if (falls[q].side === sd && Math.abs(zz - falls[q].z) < falls[q].w * 0.6 + 1.2 && yy < falls[q].y0 + 1.5) return true; return false; }
  g.add(new THREE.Mesh(rawGeo({ position: [fp, 3], uv: [fu, 2], aLayer: [fl, 1] }, fi), matFall));

  // green masses clinging to the walls
  for (i = 0; i < 330; i++) {
    side = R() < 0.5 ? -1 : 1; z = -R() * L; y = 1.5 + R() * 30; if (nearFall(side, z, y)) continue;
    s = 2.2 + R() * 2.8; var hw = halfWidth(side, y, z, cs);
    card(R() < 0.16 ? (R() < 0.5 ? 6 : 7) : (R() < 0.55 ? 4 : 5), side * (hw - 0.35), y - s * 0.45, z, s, s, yawFor(side), 0.35);
  }
  // plants rooted on the ledges
  for (i = 0; i < 620; i++) {
    side = R() < 0.5 ? -1 : 1; z = -R() * L; k = 1 + Math.floor(R() * 9); var amp = ledgeAmp(side, k);
    if (amp < 0.8 && R() < 0.6) continue;
    y = ledgeY(k, z); if (y > rimY(side, z) - 1 || nearFall(side, z, y)) continue;
    var x = side * (halfWidth(side, y - 0.35, z, cs) + 0.1 + R() * amp * 0.55), kind = R();
    if (kind < 0.34) { s = 2.0 + R() * 1.8; card(R() < 0.6 ? 0 : 1, x, y - 0.1, z, s * 1.15, s, yawFor(side), 0.8); }
    else if (kind < 0.54) { s = 2.4 + R() * 2.0; card(R() < 0.6 ? 2 : 3, x, y - 0.1, z, s, s, yawFor(side), 0.6); }
    else if (kind < 0.80) { s = 1.7 + R() * 1.5; card(12 + Math.floor(R() * 4), x, y - 0.15, z, s, s, yawFor(side), 0.5, 1.15); }
    else { s = 2.0 + R() * 1.8; card(R() < 0.5 ? 4 : 5, x, y - s * 0.25, z, s, s, yawFor(side), 0.4); }
  }
  // hanging vines and moss curtains under ledge lips and the rim
  for (i = 0; i < 250; i++) {
    side = R() < 0.5 ? -1 : 1; z = -R() * L; k = 2 + Math.floor(R() * 9); y = Math.min(ledgeY(k, z), rimY(side, z)) - 0.15;
    if (nearFall(side, z, y)) continue;
    x = side * (halfWidth(side, y - 0.3, z, cs) - 0.3);
    if (R() < 0.7) { t = Math.min(3.5 + R() * 8, y - 0.6); card(R() < 0.7 ? 8 : 9, x, y, z, 1.4 + R() * 1.2, -t, yawFor(side), 1.3); }
    else { t = Math.min(2 + R() * 3.5, y - 0.6); card(10, x, y, z, 2.6 + R() * 2.2, -t, yawFor(side), 1.0); }
  }
  // reeds and broad leaves at the waterline
  for (i = 0; i < 110; i++) {
    side = R() < 0.5 ? -1 : 1; z = -R() * L; if (nearFall(side, z, 0)) continue;
    x = side * (halfWidth(side, 0.3, z, cs) - 0.1 - R() * 0.8); s = 1.6 + R() * 1.4;
    card(R() < 0.6 ? 11 : (R() < 0.5 ? 2 : 15), x, -0.12, z, s, s, yawFor(side) * 0.6, 1.0);
  }
  // trees on the ledges and a forest along the rim
  var trunks = [];
  function tree(bx2, by, bz, sd, h, lean, crown, blossomCell) {
    var dx = -sd * Math.sin(lean), dy = Math.cos(lean), dz = (R() - 0.5) * 0.3, th = 0.7 + R() * 0.7;
    trunks.push([bx2, by - 0.4, bz, dx, dy, dz, th, h + 0.4]);
    var tx = bx2 + dx * h, ty = by + dy * h, tz = bz + dz * h;
    for (var q = 0; q < 8; q++) {
      var cs2 = crown * (0.75 + R() * 0.5), cell = blossomCell && R() < 0.6 ? blossomCell : (R() < 0.55 ? 4 : 5);
      card(cell, tx + (R() - 0.5) * crown * 0.9, ty + (R() - 0.35) * crown * 0.5 - cs2 * 0.5, tz + (R() - 0.5) * crown * 0.8, cs2, cs2, (R() - 0.5) * 1.2, 0.5);
    }
  }
  for (i = 0, t = 0; i < 80 && t < 16; i++) {
    side = R() < 0.5 ? -1 : 1; z = -R() * L; k = 1 + Math.floor(R() * 7); amp = ledgeAmp(side, k);
    if (amp < 1.3) continue; y = ledgeY(k, z); if (nearFall(side, z, y)) continue;
    tree(side * (halfWidth(side, y - 0.35, z, cs) + 0.5), y, z, side, 3.2 + R() * 3.4, 0.2 + R() * 0.5, 3.6 + R() * 1.6, R() < 0.3 ? (R() < 0.5 ? 6 : 7) : 0); t++;
  }
  for (i = 0; i < 16; i++) {
    side = i % 2 ? 1 : -1; z = -R() * L; var d = 0.6 + R() * 5;
    tree(side * (halfWidth(side, rimY(side, z), z, cs) + d), platY(side, z, d), z, side, 5 + R() * 5, R() * 0.3, 5 + R() * 2.5, R() < 0.2 ? 7 : 0);
  }
  for (i = 0; i < 170; i++) {
    side = i % 2 ? 1 : -1; z = -R() * L; d = 0.3 + R() * R() * 30; s = 5 + R() * 4 + d * 0.1;
    card(R() < 0.1 ? 6 : (R() < 0.55 ? 4 : 5), side * (halfWidth(side, rimY(side, z), z, cs) + d), platY(side, z, d) - s * 0.3, z, s, s, (R() - 0.5) * 0.9, 0.4);
  }
  // shuffle so that a lower quality level thins every kind of plant evenly
  for (i = F.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), tmp = F[i]; F[i] = F[j]; F[j] = tmp; }
  var fol = cardMesh(F, matLeaf); g.add(fol);

  var tm = new THREE.InstancedMesh(trunkGeo, matBark, trunks.length);
  for (i = 0; i < trunks.length; i++) {
    t = trunks[i]; dummy.position.set(t[0], t[1], t[2]); dummy.quaternion.setFromUnitVectors(UP, tv.set(t[3], t[4], t[5]).normalize());
    dummy.scale.set(t[6], t[7], t[6]); dummy.updateMatrix(); tm.setMatrixAt(i, dummy.matrix);
  }
  dummy.rotation.set(0, 0, 0); tm.frustumCulled = false; g.add(tm);

  // boulders at the waterline and on the ledges, with foam where the river meets them
  var B = [];
  for (i = 0; i < 30; i++) {
    side = i % 2 ? 1 : -1; z = -R() * L; s = 0.8 + R() * R() * 2.2;
    x = side * Math.max(halfWidth(side, 0.3, z, cs) - 0.2 - R() * 2.2, 5.8);
    B.push([x, -0.22 * s + R() * 0.15, z, s * (1 + R() * 0.4), s * (0.7 + R() * 0.3), s]);
    ring(x, z, s * 0.75, s * 1.75 + 0.3, 12);
  }
  for (i = 0; i < 14; i++) {
    side = i % 2 ? 1 : -1; z = -R() * L; k = 1 + Math.floor(R() * 8); y = ledgeY(k, z); s = 0.7 + R() * 1.1;
    B.push([side * (halfWidth(side, y - 0.35, z, cs) + 0.3), y + s * 0.3, z, s * 1.2, s, s]);
  }
  var bm = new THREE.InstancedMesh(boulderGeo, matBoulder, B.length);
  for (i = 0; i < B.length; i++) {
    dummy.position.set(B[i][0], B[i][1], B[i][2]); dummy.rotation.set(R() * 0.5, R() * 6.28, R() * 0.5); dummy.scale.set(B[i][3], B[i][4], B[i][5]);
    dummy.updateMatrix(); bm.setMatrixAt(i, dummy.matrix);
  }
  dummy.rotation.set(0, 0, 0); bm.frustumCulled = false; g.add(bm);

  // foam along both banks
  for (side = -1; side <= 1; side += 2) for (i = 0; i <= 60; i++) {
    z = -i * L / 60; hw = halfWidth(side, 0.05, z, cs);
    foamP.push(side * (hw + 0.4), 0.05, z, side * (hw - 1.1 - 0.9 * vnoise(i * 0.6, side, 60, 9)), 0.05, z); foamU.push(i * 2, 0, i * 2, 1);
    if (i) foamI.push(foamN - 2, foamN, foamN - 1, foamN - 1, foamN, foamN + 1);
    foamN += 2;
  }
  g.add(new THREE.Mesh(rawGeo({ position: [foamP, 3], uv: [foamU, 2] }, foamI), matFoam));

  // low mist drifting on the river
  for (i = 0; i < 12; i++) mist.push((R() - 0.5) * 16, 0.3 + R() * 1.2, -R() * L, 8 + R() * 7, R(), 0.04 + R() * 0.05);
  var mg = new THREE.InstancedBufferGeometry(), mn = mist.length / 6, ma = new Float32Array(mn * 4), ms = new Float32Array(mn * 2);
  mg.index = spriteGeo.index; mg.attributes.position = spriteGeo.attributes.position; mg.attributes.uv = spriteGeo.attributes.uv;
  for (i = 0; i < mn; i++) { ma.set(mist.slice(i * 6, i * 6 + 4), i * 4); ms[i * 2] = mist[i * 6 + 4]; ms[i * 2 + 1] = mist[i * 6 + 5]; }
  mg.setAttribute('aMist', new THREE.InstancedBufferAttribute(ma, 4)); mg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(ms, 2));
  mg.instanceCount = mn;
  var mm = new THREE.Mesh(mg, matMist); mm.frustumCulled = false; mm.renderOrder = 3; g.add(mm);

  // shafts of sun slanting down from the rim on the sun side
  var rp = [], ru = [], rsd = [], ri = [], rn = 0, dxr = 0.74, dyr = -0.67;
  for (i = 0; i < 6; i++) {
    z = -(i + 0.2 + R() * 0.6) * L / 6; var wR = 2.5 + R() * 4.5, len = 30 + R() * 10, x0 = -21 + R() * 12, yT = 33 + R() * 4, sd2 = R();
    var px = -dyr * wR * 0.5, py = dxr * wR * 0.5;
    rp.push(x0 - px, yT - py, z, x0 + px, yT + py, z, x0 + dxr * len - px, yT + dyr * len - py, z, x0 + dxr * len + px, yT + dyr * len + py, z);
    ru.push(0, 0, 1, 0, 0, 1, 1, 1); rsd.push(sd2, sd2, sd2, sd2); ri.push(rn, rn + 2, rn + 1, rn + 1, rn + 2, rn + 3); rn += 4;
  }
  var rays = new THREE.Mesh(rawGeo({ position: [rp, 3], uv: [ru, 2], aSeedR: [rsd, 1] }, ri), matRay);
  rays.frustumCulled = false; rays.renderOrder = 4; g.add(rays);

  g.userData = { fol: fol, folN: F.length, rays: rays, mist: mm };
  scene.add(g); return g;
}
var chunks = [];
for (var ci = 0; ci < NCHUNK; ci++) { chunks.push(buildChunk(ci)); chunks[ci].position.z = 24 - ci * L; }

// ---------- drifting pollen and spray, lit by the low sun ----------
var motesU = { uScrollM: { value: 0 }, uPx: { value: 1 } }, motes;
(function () {
  var n = 260, a = new Float32Array(n * 4), p = new Float32Array(n * 3);
  for (var i = 0; i < n; i++) { a[i * 4] = (R() - 0.5) * 17; a[i * 4 + 1] = 0.6 + R() * 15; a[i * 4 + 2] = R() * 48; a[i * 4 + 3] = R(); }
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.BufferAttribute(a, 4));
  var m = shaderMat(
    ['attribute vec4 aP; uniform float uScrollM; uniform float uPx; varying float vA;',
     'void main(){ vec3 p=aP.xyz; p.z=mod(p.z+uScrollM,48.0)-40.0;',
     '  p.x+=sin(uTime*0.5+aP.w*30.0)*0.7; p.y+=sin(uTime*0.4+aP.w*17.0)*0.6;',
     '  vec4 mv=viewMatrix*vec4(p,1.0); gl_PointSize=min((1.4+2.6*aP.w)*uPx*52.0/max(-mv.z,0.5),22.0*uPx);',
     '  vA=(0.45+0.55*sin(uTime*2.0+aP.w*80.0))*smoothstep(-40.0,-30.0,p.z)*smoothstep(8.0,3.0,p.z); gl_Position=projectionMatrix*mv; }'].join('\n'),
    'varying float vA;\nvoid main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=smoothstep(1.0,0.0,d); gl_FragColor=vec4(vec3(1.5,1.05,0.5)*a*a*vA*0.8,1.0);',
    motesU, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  motes = new THREE.Points(g, m); motes.frustumCulled = false; motes.renderOrder = 5; scene.add(motes);
})();
