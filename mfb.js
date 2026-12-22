// MFB bandpass filter calculator, for tool-mfb-calculator.html.
// Ported from Willow Pichardo's MFB_Calculator.py. The function names match that file.
// The top half is the math and runs anywhere. The bottom half draws the page.

var MFB = (function(){
  var MULT = { p:1e-12, n:1e-9, u:1e-6, '\u00b5':1e-6, '\u03bc':1e-6, m:1e-3, k:1e3, K:1e3, M:1e6, G:1e9 };
  var UNITS = ['ohms', 'ohm', 'Ohm', '\u03a9', '\u2126', 'Hz', 'F', 'Vpk', 'V'];
  var NUM = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

  // Reads 10k, 4k7, 2.2n, 1uF, 47 ohm, 1meg, 1e-9. Returns NaN if it can't.
  function parseEng(text){
    var s = text.replace(/\s/g, '');
    for(var i = 0; i < UNITS.length; i++){
      if(s.endsWith(UNITS[i]) && s.length > UNITS[i].length){ s = s.slice(0, -UNITS[i].length); break; }
    }
    function num(t, k){ return NUM.test(t) ? parseFloat(t) * k : NaN; }
    if(/meg$/i.test(s)) return num(s.slice(0, -3), 1e6);
    var m = /^(\d+)([pnu\u00b5\u03bcmkKMG])(\d+)$/.exec(s);          // 4k7 style
    if(m) return parseFloat(m[1] + '.' + m[3]) * MULT[m[2]];
    var last = s.slice(-1);
    if(MULT[last]) return num(s.slice(0, -1), MULT[last]);
    return num(s, 1);
  }

  function sig(x, n){ return String(Number(x.toPrecision(n || 4))); }

  function fmtEng(x, unit){
    unit = unit || '';
    if(x === 0 || !isFinite(x)) return (x + ' ' + unit).trim();
    var p = [[1e9,'G'],[1e6,'M'],[1e3,'k'],[1,''],[1e-3,'m'],[1e-6,'\u00b5'],[1e-9,'n'],[1e-12,'p']];
    for(var i = 0; i < p.length; i++){
      if(Math.abs(x) >= p[i][0] * 0.99995) return sig(x / p[i][0]) + ' ' + p[i][1] + unit;
    }
    return sig(x) + ' ' + unit;
  }

  var E24 = [1.0,1.1,1.2,1.3,1.5,1.6,1.8,2.0,2.2,2.4,2.7,3.0,3.3,3.6,3.9,4.3,4.7,5.1,5.6,6.2,6.8,7.5,8.2,9.1,10];
  function snapE24(x){
    var dec = Math.pow(10, Math.floor(Math.log10(x))), best = null, err = Infinity;
    E24.forEach(function(v){
      var e = Math.abs(Math.log(v * dec / x));
      if(e < err){ err = e; best = v * dec; }
    });
    return Number(best.toPrecision(6));
  }

  // |H| at frequency f, from
  //   H(s) = -(s / (R1 C1)) / (s^2 + s (C1+C2)/(R3 C1 C2) + (1/R1 + 1/R2)/(R3 C1 C2))
  function magLin(R1, R2, R3, C1, C2, f){
    var w = 2 * Math.PI * f, k = R3 * C1 * C2;
    return (w / (R1 * C1)) / Math.hypot((1/R1 + 1/R2) / k - w * w, w * (C1 + C2) / k);
  }

  // 1/beta at w: Vin grounded, solve node A and the inverting input for Vout = 1.
  // Removing node A leaves VB = N/D, split below into real and imaginary parts.
  function noiseGain(R1, R2, R3, C1, C2, w){
    var G = 1/R1 + 1/R2, g = 1/R3;
    // N = g (G + s(C1+C2)) + s^2 C1 C2      D = (g + sC2)(G + s(C1+C2)) - s^2 C2^2
    var nr = g * G - w * w * C1 * C2, ni = w * g * (C1 + C2);
    var dr = g * G - w * w * C1 * C2, di = w * (g * (C1 + C2) + C2 * G);
    return Math.hypot(dr, di) / Math.hypot(nr, ni);
  }

  function analyze(R1, R2, R3, C1, C2){
    var w0 = Math.sqrt((1/R1 + 1/R2) / (R3 * C1 * C2));
    var bw = (C1 + C2) / (R3 * C1 * C2);                     // rad/s
    var Q = w0 / bw, f0 = w0 / (2 * Math.PI), d = 1 / (2 * Q);
    var A0 = R3 * C2 / (R1 * (C1 + C2));                     // |gain| at f0, output inverted
    var ng = noiseGain(R1, R2, R3, C1, C2, w0);
    // Slew demand per volt of input: the largest 2 pi f |H(f)| over all f, not just at f0.
    // Above the band it levels off at 1/(R1 C1), so sweep it.
    var n = 4000, sr = 0, fsr = f0;
    for(var i = 0; i < n; i++){
      var f = f0 * 1e-3 * Math.pow(1e6, i / (n - 1)), v = 2 * Math.PI * f * magLin(R1, R2, R3, C1, C2, f);
      if(v > sr){ sr = v; fsr = f; }
    }
    return { f0:f0, Q:Q, A0:A0, bw:bw / (2 * Math.PI),
      fLo:f0 * (Math.sqrt(1 + d*d) - d), fHi:f0 * (Math.sqrt(1 + d*d) + d),
      ng:ng, gbwNg:10 * ng * f0,                             // 10x loop gain at f0
      gbwRule:20 * f0 * Q * Math.sqrt(A0 + 1),               // GBW >= 20 f0 Q sqrt(A+1)
      srPerV:sr, fSr:fsr };
  }

  // Equal-capacitor design. Needs 2Q^2 > A.
  function design(f0, Q, A, C){
    var w0 = 2 * Math.PI * f0;
    return [Q / (w0 * C * A), Q / (w0 * C * (2*Q*Q - A)), 2 * Q / (w0 * C)];
  }

  return { parseEng:parseEng, fmtEng:fmtEng, sig:sig, snapE24:snapE24, magLin:magLin,
           noiseGain:noiseGain, analyze:analyze, design:design };
})();

if(typeof module !== 'undefined') module.exports = MFB;

// ---------------------------------------------------------------- the page ----
if(typeof document !== 'undefined') (function(){
  var $ = function(id){ return document.getElementById(id); };
  var eng = MFB.fmtEng, sig = MFB.sig;
  var mode = 'analyze', last = null, lastDesign = null;

  // Reads one box. Marks it and returns NaN when the value is no good.
  function read(id, allowZero){
    var el = $(id), v = MFB.parseEng(el.value), msg = '';
    if(!isFinite(v)) msg = 'Enter a number, like ' + el.dataset.eg + '.';
    else if(allowZero ? v < 0 : v <= 0) msg = allowZero ? 'Peak amplitude can\u2019t be negative. A \u00b115 V swing is 15.' : 'Must be more than zero.';
    mark(el, msg);
    return msg ? NaN : v;
  }
  function mark(el, msg){
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    $(el.id + '-err').textContent = msg;
  }

  function row(k, v, strong){ return '<div class="mfb-row' + (strong ? ' mfb-key' : '') + '"><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }

  function report(r, lo, hi){
    $('mfb-filter').innerHTML =
      row('Center frequency f<sub>0</sub>', eng(r.f0, 'Hz'), true) +
      row('Quality factor Q', sig(r.Q), true) +
      row('Gain at f<sub>0</sub>', '\u2212' + sig(r.A0) + ' V/V (' + (20 * Math.log10(r.A0)).toFixed(2).replace('-', '\u2212') + ' dB, inverted)', true) +
      row('\u22123 dB bandwidth', eng(r.bw, 'Hz')) +
      row('\u22123 dB edges', eng(r.fLo, 'Hz') + ' to ' + eng(r.fHi, 'Hz')) +
      row('Noise gain at f<sub>0</sub>', sig(r.ng) + ' V/V');
    var h = row('Gain bandwidth, at least', eng(Math.max(r.gbwRule, r.gbwNg), 'Hz'), true);
    if(isFinite(lo) && isFinite(hi)){
      var a = Math.min(lo, hi), b = Math.max(lo, hi), k = r.srPerV / 1e6;
      h += row('Slew rate, at least', eng(k * b, 'V/\u00b5s') + ', plus margin', true) +
        row('Vout peak at f<sub>0</sub>', eng(r.A0 * a, 'V') + ' to ' + eng(r.A0 * b, 'V') + ' (check your rails)') +
        row('Slew rate at ' + eng(a, 'Vpk') + ' in', eng(k * a, 'V/\u00b5s')) +
        row('Slew rate at ' + eng(b, 'Vpk') + ' in', eng(k * b, 'V/\u00b5s')) +
        row('Worst case for slew', eng(r.fSr, 'Hz') + ', ' + eng(k, 'V/\u00b5s') + ' per Vpk in');
    }
    h += row('GBW from 20\u00b7f<sub>0</sub>\u00b7Q\u00b7\u221a(A+1)', eng(r.gbwRule, 'Hz') + ' (loop gain at f<sub>0</sub> about ' + sig(r.gbwRule / (r.ng * r.f0), 2) + ')') +
      row('GBW from 10\u00b7NG\u00b7f<sub>0</sub>', eng(r.gbwNg, 'Hz'));
    $('mfb-opamp').innerHTML = h;
  }

  function run(){
    var lo = read('mfb-vlo', true), hi = read('mfb-vhi', true), vals = null, note = '';
    if(mode === 'analyze'){
      var same = $('mfb-same').checked;
      $('mfb-c2').disabled = same;
      if(same) $('mfb-c2').value = $('mfb-c1').value;
      vals = ['mfb-r1', 'mfb-r2', 'mfb-r3', 'mfb-c1', 'mfb-c2'].map(function(id){ return read(id); });
      if(same) mark($('mfb-c2'), '');
    }else{
      var d = ['mfb-f0', 'mfb-q', 'mfb-a', 'mfb-c'].map(function(id){ return read(id); });
      if(d.every(isFinite) && 2 * d[1] * d[1] <= d[2]){
        mark($('mfb-a'), 'Gain must be under 2Q\u00b2, which is ' + sig(2 * d[1] * d[1], 3) + ' here. Raise Q or lower the gain.');
        d[2] = NaN;
      }
      if(d.every(isFinite)){
        var ideal = MFB.design(d[0], d[1], d[2], d[3]), snap = $('mfb-snap').checked;
        var used = snap ? ideal.map(MFB.snapE24) : ideal;
        vals = used.concat(d[3], d[3]);
        lastDesign = vals;
        $('mfb-parts').innerHTML = '<table class="mfb-table"><thead><tr><th scope="col">Part</th><th scope="col">Exact</th>' + (snap ? '<th scope="col">E24</th>' : '') + '</tr></thead><tbody>' +
          ideal.map(function(v, i){ return '<tr><th scope="row">R' + (i + 1) + '</th><td>' + eng(v, '\u03a9') + '</td>' + (snap ? '<td><b>' + eng(used[i], '\u03a9') + '</b></td>' : '') + '</tr>'; }).join('') + '</tbody></table>';
        if(Math.min.apply(0, used) < 100 || Math.max.apply(0, used) > 10e6) note = 'A resistor is outside 100 \u03a9 to 10 M\u03a9. Try a different capacitor.';
      }
    }
    $('mfb-warn').textContent = note;
    var ok = vals && vals.every(isFinite);
    $('mfb-send').disabled = mode === 'design' && !ok;
    $('mfb-stale').textContent = ok ? '' : 'Fix the marked box. These are the last good results.';
    if(!ok) return;
    last = { vals:vals, r:MFB.analyze.apply(null, vals) };
    report(last.r, lo, hi);
    ['R1', 'R2', 'R3', 'C1', 'C2'].forEach(function(n, i){ $('sch-' + n).textContent = ' ' + eng(vals[i], i < 3 ? '\u03a9' : 'F'); });
    plot();
  }

  // ---- magnitude plot
  var box = $('mfb-plot'), geo = null;
  function plot(){
    var W = Math.floor(box.clientWidth);
    if(!last || !W) return;
    var H = Math.round(Math.max(270, Math.min(400, W * 0.62))), L = 48, R = 12, T = 40, B = 34;
    var f0 = last.r.f0, v = last.vals, fmin = f0 / 100, i;
    var db = function(f){ return 20 * Math.log10(MFB.magLin(v[0], v[1], v[2], v[3], v[4], f)); };
    // even steps across four decades, plus extra ones near f0 so a sharp peak isn't missed
    var fs = [];
    for(i = 0; i <= 400; i++) fs.push(fmin * Math.pow(1e4, i / 400));
    for(i = -60; i <= 60; i++) fs.push(f0 * Math.pow(10, i / 60 * Math.min(0.5, 1.5 / last.r.Q)));
    fs.sort(function(a, b){ return a - b; });
    var peak = db(f0), top = Math.ceil(peak / 10 + 1e-9) * 10, bot = top - 60;
    var X = function(f){ return L + (W - L - R) * Math.log10(f / fmin) / 4; };
    var Y = function(d){ return T + (H - T - B) * (top - Math.max(bot, Math.min(top, d))) / 60; };
    var s = '', end = 0;
    for(i = bot; i <= top; i += 10) s += '<line class="pg" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(i) + '" y2="' + Y(i) + '"/><text x="' + (L - 8) + '" y="' + (Y(i) + 5) + '" text-anchor="end">' + String(i).replace('-', '\u2212') + '</text>';
    for(i = Math.ceil(Math.log10(fmin) - 1e-9); i <= Math.log10(fmin) + 4 + 1e-9; i++){
      var x = X(Math.pow(10, i)), t = eng(Math.pow(10, i), 'Hz'), half = t.length * 4.6, tx = Math.max(L, Math.min(W - half, x));
      s += '<line class="pg" x1="' + x + '" x2="' + x + '" y1="' + T + '" y2="' + (H - B) + '"/>' +
        (tx - half < end ? '' : '<text x="' + tx + '" y="' + (H - B + 21) + '" text-anchor="middle">' + t + '</text>');
      if(tx - half >= end) end = tx + half + 6;      // skip a label that would touch the last one
    }
    var d = fs.map(function(f, j){ return (j ? 'L' : 'M') + X(f).toFixed(1) + ' ' + Y(db(f)).toFixed(1); }).join('');
    s += '<line class="p3" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(peak - 3) + '" y2="' + Y(peak - 3) + '"/>' +
      '<text x="' + (L + 6) + '" y="' + (Y(peak - 3) + 17) + '">\u22123 dB</text>' +
      '<line class="p3" x1="' + X(f0) + '" x2="' + X(f0) + '" y1="' + T + '" y2="' + (H - B) + '"/>' +
      '<text x="' + X(f0) + '" y="' + (T - 9) + '" text-anchor="middle">f<tspan dy="4">0</tspan><tspan dy="-4"> = </tspan>' + eng(f0, 'Hz') + '</text>' +
      '<rect class="pb" x="' + L + '" y="' + T + '" width="' + (W - L - R) + '" height="' + (H - T - B) + '"/>' +
      '<text x="' + (L - 8) + '" y="' + (T - 20) + '" text-anchor="end">dB</text>' +
      '<path class="pc" d="' + d + '"/><g id="mfb-cur" visibility="hidden"><line class="pu" y1="' + T + '" y2="' + (H - B) + '"/><circle r="5"/></g>';
    box.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="Gain against frequency. It peaks at ' + peak.toFixed(1) + ' dB at ' + eng(f0, 'Hz') + ' and falls off on both sides.">' + s + '</svg>';
    geo = { L:L, R:R, W:W, fmin:fmin, X:X, Y:Y, db:db };
    readout(null);
  }
  function readout(px){
    var g = geo, cur = $('mfb-cur');
    if(!g || !cur) return;
    if(px === null){ cur.setAttribute('visibility', 'hidden'); $('mfb-read').textContent = 'Point at the graph to read a value.'; return; }
    var x = Math.max(g.L, Math.min(g.W - g.R, px)), f = g.fmin * Math.pow(10, 4 * (x - g.L) / (g.W - g.L - g.R)), y = g.db(f);
    cur.setAttribute('visibility', 'visible');
    cur.firstChild.setAttribute('x1', x); cur.firstChild.setAttribute('x2', x);
    cur.lastChild.setAttribute('cx', x); cur.lastChild.setAttribute('cy', g.Y(y));
    $('mfb-read').textContent = eng(f, 'Hz') + ': ' + y.toFixed(1).replace('-', '\u2212') + ' dB';
  }
  ['pointermove', 'pointerdown'].forEach(function(t){ box.addEventListener(t, function(e){ readout(e.clientX - box.getBoundingClientRect().left); }); });
  box.addEventListener('pointerleave', function(e){ if(e.pointerType === 'mouse') readout(null); });

  // ---- controls
  function setMode(m){
    mode = m;
    ['analyze', 'design'].forEach(function(k){
      $('mfb-tab-' + k).setAttribute('aria-pressed', String(k === m));
      $('mfb-' + k).hidden = k !== m;
    });
    run();
  }
  $('mfb-tab-analyze').addEventListener('click', function(){ setMode('analyze'); });
  $('mfb-tab-design').addEventListener('click', function(){ setMode('design'); });
  $('mfb-send').addEventListener('click', function(){
    if(!lastDesign) return;
    ['mfb-r1', 'mfb-r2', 'mfb-r3', 'mfb-c1'].forEach(function(id, i){ $(id).value = eng(lastDesign[i]).replace(/\s/g, ''); });
    $('mfb-same').checked = true;
    setMode('analyze');
    $('mfb-tab-analyze').focus();
  });
  $('mfb-form').addEventListener('input', run);
  $('mfb-form').addEventListener('submit', function(e){ e.preventDefault(); });
  if(window.ResizeObserver){
    var seen = 0;
    new ResizeObserver(function(){ if(box.clientWidth !== seen){ seen = box.clientWidth; plot(); } }).observe(box);
  }else window.addEventListener('resize', plot);
  setMode('analyze');
})();
