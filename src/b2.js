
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
    var A = newA(); addFeather(A, 0, 0, -0.24, 0, 0.48, 0.11, i % 3 === 0 ? 3 : (i % 3 === 1 ? 2 : 1), 0.1);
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
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, resolution: { value: new THREE.Vector2(1, 1) }, streak: { value: 0.30 }, grain: { value: 0.026 }, tint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: [
    'uniform sampler2D tDiffuse; uniform float time; uniform vec2 resolution; uniform float streak; uniform float grain; uniform vec3 tint;',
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
    '  col*=tint;',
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
var rollNow = 0, y = 7, vy = 0, flapT = 0, wingPhase = 0, camY = 7, lastCentre = 7, wet = false, pulse = 0;
var steadyCam = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
try { best = parseInt(localStorage.getItem('canyon-kingfisher-best') || '0', 10) || 0; } catch (e) { best = 0; }

// Stages: every 10 gates the gorge moves on to a new stage. Each one is a little faster with a tighter gap,
// starts with one wider "breather" gate, and has its own colour mood.
var STAGES = [
  { n: 'Sunlit Reach',    tint: [1.00, 1.00, 1.00] },
  { n: 'Emerald Narrows', tint: [0.92, 1.06, 0.97] },
  { n: 'Mist Falls',      tint: [0.94, 1.01, 1.09] },
  { n: 'Amber Dusk',      tint: [1.13, 1.00, 0.85] },
  { n: 'Twilight Gorge',  tint: [0.95, 0.90, 1.15] },
  { n: 'Moonlit Run',     tint: [0.80, 0.92, 1.20] }
], STAGE_LEN = 10, ROLL_EVERY = 5;
var stage = 0, bestStage = 0, rollT = -1, rollDur = 0.7, rollTurns = 1, rollDir = 1, toastT = 0, tintNow = new THREE.Vector3(1, 1, 1);
try { bestStage = parseInt(localStorage.getItem('canyon-kingfisher-stage') || '0', 10) || 0; } catch (e) { bestStage = 0; }
function stageName(i) { return i < STAGES.length ? STAGES[i].n : 'Deep Gorge ' + (i - STAGES.length + 1); }
function stageTint(i) { return STAGES[i < STAGES.length ? i : 1 + (i % (STAGES.length - 1))].tint; }
function stageSpeed() { return Math.min(15.5, 9 + stage * 1.0 + (score % STAGE_LEN) * 0.03); }
function gapFor(n) { var st = Math.floor(n / STAGE_LEN); return Math.max(4.1, 5.6 - st * 0.3) + (n > 0 && n % STAGE_LEN === 0 ? 0.9 : 0); }
function toast(text, secs) { var t = $('toast'); t.textContent = text; t.classList.add('on'); toastT = secs || 1.6; }
function showStage() {
  $('scoreLabel').textContent = 'Stage ' + (stage + 1) + ' · ' + stageName(stage);
  var pips = $('pips').children, k = score % STAGE_LEN;
  for (var i = 0; i < pips.length; i++) { pips[i].className = i < k ? 'on' : ''; if ((i + 1) % ROLL_EVERY === 0) pips[i].className += ' mark'; }
}
function enterStage(st) {
  stage = st; toast('Stage ' + (st + 1) + ': ' + stageName(st), 2.2);
  beep('sine', 660, 990, 0.2, 0.06); setTimeout(function () { beep('sine', 990, 1480, 0.3, 0.06); }, 150);
}
function startRoll(turns) {
  rollT = 0; rollTurns = turns; rollDur = turns === 2 ? 1.0 : 0.7; rollDir = -rollDir; burst(3);
  if (turns === 1) toast(ROLL_EVERY + ' in a row: barrel roll', 1.4);
  beep('triangle', 700, 1400, 0.25, 0.06);
}
function nextCentre() { var c = clamp(lastCentre + (R() - 0.5) * 8, 3.6, 11); lastCentre = c; return c; }
function showBest() { $('bestN').textContent = best; }
function reset() {
  stage = 0; rollT = -1; rollNow = 0; toastT = 0; $('toast').classList.remove('on');
  state = 'ready'; score = 0; speed = 9; deadT = 0; y = 7; vy = 0; camY = 7; lastCentre = 7; wet = false; splashT = -1;
  bird.rotation.set(0, 0, 0); bird.visible = true; splashRing.visible = false; drops.visible = false; waterU.uSplash.value = 0;
  for (var i = 0; i < gates.length; i++) setGate(gates[i], -46 - i * SPACING, nextCentre(), gapFor(i));
  for (var f = 0; f < feathers.length; f++) feathers[f].m.visible = false;
  $('score').textContent = '0'; showStage(); $('overPanel').classList.remove('on'); $('hint').classList.add('on');
  showBest();
}
function flap() { vy = FLAP; flapT = 0.35; beep('triangle', 560, 300, 0.09, 0.08); }
function die(inWater) {
  if (state !== 'play') return;
  state = 'dead'; deadT = 0; rollT = -1; rollNow = 0;
  if (stage > bestStage) { bestStage = stage; try { localStorage.setItem('canyon-kingfisher-stage', String(bestStage)); } catch (e) {} }
  $('overStage').textContent = (stage + 1) + ' · ' + stageName(stage);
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
        gt.passed = true; score++; pulse = 1;
        var newStage = Math.floor(score / STAGE_LEN);
        if (newStage !== stage) { enterStage(newStage); startRoll(2); }           // a double roll to celebrate each new stage
        else if (score % ROLL_EVERY === 0) startRoll(1);                          // a barrel roll for every 5 gates in a row
        speed = stageSpeed(); showStage();
        var s = $('score'); s.textContent = score; s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop');
        beep('sine', 880 * Math.pow(2, (score % ROLL_EVERY) / 12), 1320 * Math.pow(2, (score % ROLL_EVERY) / 12), 0.12, 0.07);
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
    if (rollT >= 0) {                                                             // the bird rolls; the camera stays level
      rollT += dt; var rp = clamp(rollT / rollDur, 0, 1), re = rp * rp * (3 - 2 * rp);
      rollNow = rollDir * Math.PI * 2 * rollTurns * re; if (rp >= 1) { rollT = -1; rollNow = 0; }
    }
    bird.rotation.z = rollNow;
  }
  bird.position.y = y;

  // wing stroke, tail and small body motion live with the bird model (bird.js)
  flapT = Math.max(0, flapT - dt);
  var amp = clamp(flapT / 0.35, 0, 1);
  wingPhase += dt * (9 + 16 * amp);
  animateBird(dt, { amp: amp, phase: wingPhase, vy: vy, time: time, alive: state !== 'dead', roll: rollNow });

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

  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
  var tt = stageTint(stage), te = 1 - Math.exp(-1.2 * dt);
  tintNow.x += (tt[0] - tintNow.x) * te; tintNow.y += (tt[1] - tintNow.y) * te; tintNow.z += (tt[2] - tintNow.z) * te;
  if (grade) grade.uniforms.tint.value.copy(tintNow);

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
