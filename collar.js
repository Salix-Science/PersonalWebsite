// ---- The collar on the personal home page: hit the tag with your cursor ----
// The tag is a double pendulum. The big ring turns on the heart, and the tag turns on the big ring.
// The cursor is a solid ball. On a phone, a tap is the ball.
// All lengths are in pixels of the original photo (1270 wide), whatever size it is shown at.
// To tune it: G is gravity, DRAG how fast it settles, BOUNCE how springy a hit is, BALL the size of the cursor on screen,
// SMACK how hard a tap hits, PUSH the most force a slow cursor has,
// SWING how much more a fast one has. Less PUSH and SWING make the tag feel heavier.
(function(){
  var rig = document.querySelector('.collar-rig');
  if(!rig || !window.requestAnimationFrame) return;
  if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var ringEl = rig.querySelector('.collar-ring'), tagEl = rig.querySelector('.collar-tag');

  var G = 12000, DRAG = 0.95, RUB = 0.9, BOUNCE = 0.2, BALL = 13, TAP = 24, SPIN = 26, SMACK = 1800, PUSH = 42000, SWING = 0.0030;
  var W = 1270, PX = 612, PY = 398;            // width of the photo; where the ring turns on the heart
  var L = 66, D = 213;                         // heart to big ring's bottom; from there to the tag's middle
  var M = 1, RINGM = 0.12;                     // mass of the tag and the ring
  var I1 = RINGM*L*L*0.5 + M*L*L, I2 = M*(D*D + 42000), K = M*L*D;
  // The bone, as three thick lines, measured from the point where the tag hangs: x1, y1, x2, y2, half thickness
  var OX = 605 - PX, SHAPE = [[-160,116,223,116,97],[-160,311,223,311,97],[-125,213,190,213,95]];

  var a = 0, b = 0, va = 0, vb = 0;            // angles and speeds: ring, tag
  var impact = 0, touched = -1e9, rang = -1e9;  // how hard this frame's hit was, when the cursor last touched the tag, when it last rang
  var ball = null, prev = null, radius = 0, running = false, last = 0, still = 0;

  function clamp(v, m){ return v > m ? m : v < -m ? -m : v; }

  // One small step of motion, with the ball at (x, y) moving at (vx, vy)
  function step(dt, x, y, vx, vy, r){
    var s = Math.sin(a - b), c = Math.cos(a - b), k = K*c, det = I1*I2 - k*k;
    var f1 = -K*s*vb*vb - (RINGM*L*0.5 + M*L)*G*Math.sin(a) - DRAG*I1*va - RUB*I1*(va - vb);
    var f2 =  K*s*va*va - M*D*G*Math.sin(b) - DRAG*I2*vb + RUB*I1*(va - vb);
    va += dt*(I2*f1 - k*f2)/det; vb += dt*(I1*f2 - k*f1)/det;
    var hit = false;
    if(r){
      // where the ball is, seen from the tag
      var hx = PX + L*Math.sin(a) + OX*Math.cos(a), hy = PY + L*Math.cos(a) - OX*Math.sin(a);
      var cb = Math.cos(b), sb = Math.sin(b), dx = x - hx, dy = y - hy, lx = dx*cb - dy*sb, ly = dx*sb + dy*cb;
      var best = 1e9, nx = 0, ny = 1;
      for(var i = 0; i < SHAPE.length; i++){
        var q = SHAPE[i], t = Math.max(0, Math.min(1, (lx - q[0])/(q[2] - q[0])));
        var ex = lx - (q[0] + t*(q[2] - q[0])), ey = ly - q[1], n = Math.sqrt(ex*ex + ey*ey) || 1e-6, d = n - q[4];
        if(d < best){ best = d; nx = -ex/n; ny = -ey/n; }      // from the ball towards the tag
      }
      var pen = r - best;
      if(pen > 0){
        hit = true;
        var wx = nx*cb + ny*sb, wy = -nx*sb + ny*cb;            // that direction on screen
        var sp = Math.sqrt(vx*vx + vy*vy), f = Math.min(1, sp*sp/2250000);
        if(sp > 1){                                             // the faster the swing, the more it pushes the way it is going
          wx = wx*(1 - f) + f*vx/sp; wy = wy*(1 - f) + f*vy/sp;
          var wn = Math.sqrt(wx*wx + wy*wy) || 1e-6; wx /= wn; wy /= wn;
        }
        var px = x - hx + wx*r, py = y - hy + wy*r;             // contact point, from where the tag hangs
        var j1 = wx*L*Math.cos(a) - wy*L*Math.sin(a), j2 = wx*py - wy*px;
        var m1 = (I2*j1 - k*j2)/det, m2 = (I1*j2 - k*j1)/det, e = j1*m1 + j2*m2;
        var rel = j1*va + j2*vb - (vx*wx + vy*wy);              // how fast they part; negative means closing in
        var want = Math.max(rel < -150 ? -BOUNCE*rel : 0, Math.min(pen*14, 1100));
        var leaving = vx*wx + vy*wy < 0 && vx*vx + vy*vy > 90000;   // a fast cursor on its way out doesn't push back
        if(!leaving && -rel > impact) impact = -rel;
        if(!leaving && rel < want && e > 1e-9){ var p = Math.min((want - rel)/e, (PUSH + SWING*(vx*vx + vy*vy))*dt); va += m1*p; vb += m2*p; }
      }
    }
    va = clamp(va, SPIN); vb = clamp(vb, SPIN);
    a += va*dt; b += vb*dt;
    return hit;
  }

  function draw(){
    var x = L*Math.sin(a) + OX*Math.cos(a) - OX, y = L*Math.cos(a) - OX*Math.sin(a) - L, u = rig.clientWidth/W;
    ringEl.style.transform = 'rotate(' + (-a) + 'rad)';
    tagEl.style.transform = 'translate(' + x*u + 'px,' + y*u + 'px) rotate(' + (-b) + 'rad)';
  }

  function frame(now){
    var dt = Math.min((now - last)/1000, 1/20); last = now;
    if(dt > 0){
      var n = Math.max(1, Math.ceil(dt*720)), h = dt/n, hit = false, x = 0, y = 0, vx = 0, vy = 0, r = 0, from = prev, to = null;
      if(ball){
        var box = rig.getBoundingClientRect(), u = box.width/W;
        to = { x: (ball.x - box.left)/u, y: (ball.y - box.top)/u }; r = radius/u;
        if(!from) from = to;
        vx = clamp((to.x - from.x)/dt, 9000); vy = clamp((to.y - from.y)/dt, 9000);
        if(ball.tap){                                          // a tap pushes away from the finger, towards the far side
          if(!ball.dir){
            var gx = PX + L*Math.sin(a) + D*Math.sin(b) + 30 - to.x;
            ball.dir = (Math.abs(gx) < 40 ? (Math.random() < 0.5 ? -1 : 1) : gx > 0 ? 1 : -1)*Math.min(1, 0.55 + Math.abs(gx)/500);
          }
          vx = ball.dir*SMACK; vy = 0;
        }
      }
      for(var i = 1; i <= n; i++){
        if(to){ x = from.x + (to.x - from.x)*i/n; y = from.y + (to.y - from.y)*i/n; }
        if(step(h, x, y, vx, vy, r)) hit = true;
      }
      prev = to;
      // Ring on a new hit, or on a hard shove while already touching
      if(impact > 250 && (now - touched > 90 || impact > 2500 && now - rang > 260)){ rang = now; ring(impact); }
      if(hit) touched = now;
      impact = 0;
      still = !hit && Math.abs(va) + Math.abs(vb) < 0.02 && Math.abs(Math.sin(a/2)) + Math.abs(Math.sin(b/2)) < 0.002 ? still + 1 : 0;
      draw();
    }
    if(still > 20 && !near()){ a = b = va = vb = 0; draw(); running = false; prev = null; return; }
    requestAnimationFrame(frame);
  }

  // ---- Sound: a random jingle from the real collar, louder for harder hits ----
  // The file holds CLIPS recordings, one starting every second. Browsers allow no sound until the visitor clicks, taps or types.
  var CLIPS = 11, SOUND = 'audio/collar-jingles.mp3';
  var button = document.querySelector('.collar-sound'), Audio = window.AudioContext || window.webkitAudioContext;
  var ctx = null, bytes = null, jingles = null, starts = [], recent = [], muted = false, waiting = null;
  try{ muted = localStorage.getItem('willow-collar-sound') === 'off'; }catch(e){}
  function fetchSound(){
    if(bytes || !Audio) return;
    bytes = fetch(SOUND).then(function(r){ if(!r.ok) throw r.status; return r.arrayBuffer(); });
    bytes.catch(function(){ Audio = null; label(); });
  }
  function unlock(){
    if(!Audio || muted) return;
    if(!ctx){
      ctx = new Audio(); fetchSound(); ctx.onstatechange = label;
      bytes.then(function(b){ return new Promise(function(ok, no){ ctx.decodeAudioData(b, ok, no); }); }).then(function(d){
        // find where each jingle really starts, because browsers pad the file differently
        var x = d.getChannelData(0), sr = d.sampleRate;
        for(var i = 0; i < CLIPS; i++){
          var from = Math.floor(i*sr), to = Math.min(x.length, Math.floor((i + 0.4)*sr)), j = from;
          while(j < to && Math.abs(x[j]) < 0.04) j++;
          starts.push(Math.max(0, j/sr - 0.003));
        }
        jingles = d;
        late();
      }).catch(function(){ Audio = null; label(); });
    }
    if(ctx.state !== 'running') ctx.resume().then(function(){ label(); late(); }, function(){});
  }
  // A phone can take a moment to start sound. Play the hit that was waiting for it, unless it is too old.
  function late(){
    if(!waiting || !jingles || ctx.state !== 'running') return;
    var w = waiting; waiting = null;
    if(performance.now() - w.t < 900) ring(w.v);
  }
  // iPhones mute this kind of sound in silent mode unless the page says it is playback, like a video.
  // That also pauses the visitor's own music, so it is only set when they tap the tag or the button.
  function session(type){ try{ if(navigator.audioSession) navigator.audioSession.type = type; }catch(e){} }
  function ring(v){
    if(!Audio || muted) return;
    if(!jingles || ctx.state !== 'running'){ waiting = { v: v, t: performance.now() }; return; }
    var i; do { i = Math.floor(Math.random()*CLIPS); } while(recent.indexOf(i) >= 0);
    recent.push(i); if(recent.length > 3) recent.shift();
    var s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = jingles; s.playbackRate.value = 0.94 + Math.random()*0.1;
    g.gain.value = 0.7*Math.min(1, 0.15 + Math.pow(v/4500, 0.8));
    s.connect(g); g.connect(ctx.destination); s.start(0, starts[i], 0.88);
  }
  function label(){
    if(!button) return;
    button.hidden = !Audio;
    var on = !muted && ctx && ctx.state === 'running';
    button.textContent = on ? 'Jingle: on' : 'Jingle: off';
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  if(button) button.addEventListener('click', function(){
    var on = button.getAttribute('aria-pressed') === 'true' && !fresh;
    muted = on; fresh = false;
    try{ localStorage.setItem('willow-collar-sound', muted ? 'off' : 'on'); }catch(e){}
    if(muted) session('auto'); else { session('playback'); unlock(); }
    label();
  });
  // The first click or key press switches sound on. On a phone, only a tap on the tag or the button does.
  // If that first click is on the button itself, the button must not switch it off again.
  var fresh = false, touch = false, onTag = false;
  window.addEventListener('pointerdown', function(e){
    var box = rig.getBoundingClientRect(), u = box.width/W;
    fresh = false; touch = e.pointerType === 'touch';
    onTag = Math.abs((e.clientX - box.left)/u - PX) < 480 && Math.abs((e.clientY - box.top)/u - PY - 180) < 400;
  }, { capture: true, passive: true });
  window.addEventListener('pointercancel', function(){ onTag = false; }, { capture: true, passive: true });
  ['pointerup', 'touchend', 'keydown', 'click'].forEach(function(n){ window.addEventListener(n, function(e){
    var onButton = button && button.contains(e.target);
    if(n === 'keydown'){ fresh = false; touch = false; }
    if(ctx && ctx.state === 'running' || touch && !onTag && !onButton) return;
    if(onButton) fresh = !muted;
    if(touch && !muted) session('playback');
    unlock();
  }, { capture: true, passive: true }); });
  label();

  function near(){
    if(!ball) return false;
    var box = rig.getBoundingClientRect(), u = box.width/W, x = (ball.x - box.left)/u - PX, y = (ball.y - box.top)/u - PY;
    return x*x + y*y < 750*750;
  }
  function wake(){ if(!running){ running = true; still = 0; last = performance.now(); requestAnimationFrame(frame); } }

  window.addEventListener('pointermove', function(e){
    if(e.pointerType === 'touch' && !ball) return;
    var fresh = !ball, wobble = ball && ball.tap && Math.abs(e.clientX - ball.x) + Math.abs(e.clientY - ball.y) < 6;
    if(wobble) return;                                         // a finger that is only wobbling is still a tap
    ball = { x: e.clientX, y: e.clientY }; if(fresh) prev = null;
    if(e.pointerType !== 'touch') radius = BALL;
    if(near()) wake();
  }, { passive: true });
  window.addEventListener('pointerdown', function(e){
    if(e.pointerType !== 'touch') return;
    ball = { x: e.clientX, y: e.clientY, tap: true }; prev = null; radius = TAP; if(near()) wake();
  }, { passive: true });
  function lift(e){ if(e.pointerType === 'touch'){ setTimeout(function(){ ball = null; }, 60); } }
  window.addEventListener('pointerup', lift, { passive: true });
  window.addEventListener('pointercancel', lift, { passive: true });
  document.documentElement.addEventListener('pointerleave', function(e){ if(e.pointerType !== 'touch') ball = null; });

  // A small swing when the page opens, so people notice that it moves
  setTimeout(function(){ if(!muted) fetchSound(); if(!running){ vb = 2.2; va = 1.2; wake(); } }, 900);
})();
