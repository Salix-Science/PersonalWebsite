// Mood meter on the home page. It shows the top entry in mood.txt; the file says how to update it.
(function(){
  var box = document.querySelector('.mood');
  if(!box || !window.fetch) return;

  function parse(text){
    var out = [];
    text.split(/\r?\n/).forEach(function(line){
      line = line.trim();
      if(!line || line[0] === '#') return;
      var p = line.split('|').map(function(s){ return s.trim(); });
      var d = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(p[0]) || null, date = null;
      if(d){ date = new Date(+d[1], d[2] - 1, +d[3]); p.shift(); }
      var n = parseFloat(p[0]);
      if(isNaN(n)) return;
      out.push({ date: date, n: Math.max(0, Math.min(10, n)), note: p.slice(1).join(' | ') });
    });
    return out;
  }
  function day(d){
    var o = { month: 'short', day: 'numeric' };
    if(d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
    return d.toLocaleDateString('en-US', o);
  }
  // 0 is far left, 10 is far right, on a 100 degree arc
  function angle(n){ return -50 + n * 10; }
  function at(n, r){
    var a = angle(n) * Math.PI / 180;
    return (80 + r * Math.sin(a)).toFixed(1) + ' ' + (92 - r * Math.cos(a)).toFixed(1);
  }
  function face(){
    var s = '<path class="mood-arc" d="M' + at(0, 62) + 'A62 62 0 0 1 ' + at(10, 62) + '"/>' +
      '<path class="mood-hot" d="M' + at(8, 62) + 'A62 62 0 0 1 ' + at(10, 62) + '"/>', ticks = '';
    for(var i = 0; i <= 10; i++) ticks += 'M' + at(i, 62) + 'L' + at(i, i % 5 ? 67 : 71);
    s += '<path class="mood-arc" d="' + ticks + '"/>';
    [0, 5, 10].forEach(function(i){ var p = at(i, i % 10 ? 80 : 85).split(' '); s += '<text x="' + p[0] + '" y="' + (+p[1] + 5) + '">' + i + '</text>'; });
    return '<svg viewBox="0 0 160 100" aria-hidden="true">' + s +
      '<g class="mood-needle"><path d="M80 92V34"/></g><circle class="mood-hub" cx="80" cy="92" r="7"/></svg>';
  }
  function add(tag, cls, text){
    var e = document.createElement(tag);
    e.className = cls;
    if(text) e.textContent = text;
    box.appendChild(e);
    return e;
  }

  fetch('mood.txt', { cache: 'no-cache' }).then(function(r){ if(!r.ok) throw 0; return r.text(); }).then(function(t){
    var all = parse(t), now = all[0];
    if(!now) return;
    box.innerHTML = '<h2 class="mood-title">Mood</h2>' + face();
    add('p', 'mood-now', now.n + ' out of 10');
    if(now.note) add('p', 'mood-note', now.note);
    if(now.date) add('p', 'mood-date', day(now.date));
    if(all.length > 1){
      var past = all.slice(0, 14).reverse(), bars = add('div', 'mood-bars');
      bars.setAttribute('role', 'img');
      bars.setAttribute('aria-label', 'Last ' + past.length + ' moods, oldest first: ' + past.map(function(m){ return m.n; }).join(', '));
      past.forEach(function(m){
        var b = document.createElement('span');
        b.style.height = (4 + m.n * 2.8) + 'px';
        b.title = (m.date ? day(m.date) + ': ' : '') + m.n + (m.note ? ', ' + m.note : '');
        bars.appendChild(b);
      });
    }
    box.hidden = false;
    var needle = box.querySelector('.mood-needle');
    needle.getBoundingClientRect();               // start at zero, then swing
    needle.style.transform = 'rotate(' + angle(now.n) + 'deg)';

    // wide screens: top of the right border. Small screens: just under the introduction.
    var wide = window.matchMedia('(min-width:1160px)'), right = document.querySelector('.banners-right'), hero = document.querySelector('.home .hero');
    function place(){ if(wide.matches) right.insertBefore(box, right.firstChild); else hero.appendChild(box); }
    place();
    if(wide.addEventListener) wide.addEventListener('change', place);
  }).catch(function(){});
})();
