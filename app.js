  // ---- Mode selector ----
  (function(){
    var btns = Array.prototype.slice.call(document.querySelectorAll('.modebtn'));
    function apply(mode){
      document.documentElement.setAttribute('data-theme', mode);
      btns.forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.mode === mode)); });
      try{ localStorage.setItem('willow-theme', mode); }catch(e){}
    }
    var current = document.documentElement.getAttribute('data-theme') || 'light';
    apply(current);
    btns.forEach(function(b){ b.addEventListener('click', function(){ apply(b.dataset.mode); }); });
  })();

// ---- Back to top ----
(function(){
  var btn = document.querySelector('.to-top');
  if(!btn) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function onScroll(){
    if(window.pageYOffset > 400) btn.classList.add('show');
    else btn.classList.remove('show');
  }
  window.addEventListener('scroll', onScroll, {passive:true});
  onScroll();
  btn.addEventListener('click', function(){
    window.scrollTo({ top:0, behavior: reduce ? 'auto' : 'smooth' });
  });
})();

// ---- Email contact form (Web3Forms) ----
(function(){
  var toggle = document.getElementById('emailToggle');
  var form   = document.getElementById('emailForm');
  if(!form) return;
  if(toggle) toggle.addEventListener('click', function(){
    var willOpen = form.hasAttribute('hidden');
    if(willOpen){ form.removeAttribute('hidden'); } else { form.setAttribute('hidden',''); }
    toggle.setAttribute('aria-expanded', String(willOpen));
    if(willOpen){
      var first = form.querySelector('input:not([type=hidden]):not(.ef-hp), textarea');
      if(first) first.focus();
    }
  });
  var status = document.getElementById('emailStatus');
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var btn = form.querySelector('.ef-send');
    if(status){ status.className='ef-status'; status.textContent='Sending\u2026'; }
    if(btn) btn.disabled = true;
    var payload = Object.fromEntries(new FormData(form).entries());
    fetch('https://api.web3forms.com/submit', {
      method:'POST',
      headers:{'Content-Type':'application/json','Accept':'application/json'},
      body: JSON.stringify(payload)
    })
    .then(function(r){ return r.json(); })
    .then(function(j){
      if(j.success){
        if(status){ status.className='ef-status ok'; status.textContent="Sent \u2014 thanks! I'll get back to you."; }
        form.reset();
      } else {
        if(status){ status.className='ef-status err'; status.textContent='Couldn\u2019t send. Email me directly at willowpichardo06@gmail.com'; }
      }
    })
    .catch(function(){
      if(status){ status.className='ef-status err'; status.textContent='Network error. Email me directly at willowpichardo06@gmail.com'; }
    })
    .finally(function(){ if(btn) btn.disabled = false; });
  });
})();


// ---- Photo viewer: opens on the same page; arrows loop, or scroll, swipe or use the arrow keys ----
// Works on any <div class="gallery">, <div class="results-grid"> or element marked data-viewer whose photos are wrapped in
// <a href="full-size image">. The caption shown is each photo's <figcaption>.
// Without JavaScript the links simply open the image.
(function(){
  if(!window.HTMLDialogElement) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag, cls, text){
    var n = document.createElement(tag);
    n.className = cls;
    if(text) n.textContent = text;
    return n;
  }
  function button(cls, label, text){
    var b = el('button', cls, text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    return b;
  }
  document.querySelectorAll('.gallery, .results-grid, [data-viewer]').forEach(function(gallery){
    var links = Array.prototype.slice.call(gallery.querySelectorAll('figure > a'));
    if(!links.length) return;
    var box = el('dialog', 'viewer'), bar = el('div', 'viewer-bar'), track = el('div', 'viewer-track');
    var count = el('p', 'viewer-count');
    var prev = button('viewer-btn viewer-arrow viewer-prev', 'Previous photo', '\u2190');
    var next = button('viewer-btn viewer-arrow viewer-next', 'Next photo', '\u2192');
    var close = button('viewer-btn', 'Close photos', '\u2715');
    var now = 0;
    box.setAttribute('aria-label', 'Photo viewer');
    count.setAttribute('aria-live', 'polite');
    track.tabIndex = 0;
    track.setAttribute('role', 'group');
    track.setAttribute('aria-label', 'Photos');

    links.forEach(function(a){
      var slide = el('figure', 'viewer-slide'), img = document.createElement('img');
      var caption = a.parentNode.querySelector('figcaption');
      img.src = a.href;
      img.alt = a.querySelector('img').alt;
      img.loading = 'lazy';
      slide.appendChild(img);
      if(caption) slide.appendChild(caption.cloneNode(true));   // keeps links, bold and subscripts
      track.appendChild(slide);
    });
    if(links.length < 2) prev.hidden = next.hidden = true;
    bar.appendChild(count);
    bar.appendChild(close);
    [bar, prev, track, next].forEach(function(n){ box.appendChild(n); });
    document.body.appendChild(box);

    function mark(i){
      now = i;
      var text = 'Photo ' + (i + 1) + ' of ' + links.length;
      if(count.textContent !== text) count.textContent = text;
    }
    function go(i, jump){
      if(i < 0 || i >= links.length){ i = (i + links.length) % links.length; jump = true; }   // loop around
      mark(i);
      track.scrollTo({ left: i * track.clientWidth, behavior: jump || reduce ? 'instant' : 'smooth' });
    }
    // Read the position once scrolling settles, so quick key presses are not undone mid-slide
    var settle;
    track.addEventListener('scroll', function(){
      clearTimeout(settle);
      settle = setTimeout(function(){
        if(box.open && track.clientWidth) mark(Math.round(track.scrollLeft / track.clientWidth));
      }, 120);
    }, { passive: true });
    window.addEventListener('resize', function(){ if(box.open) go(now, true); });

    links.forEach(function(a, i){
      a.addEventListener('click', function(e){
        if(e.ctrlKey || e.metaKey || e.shiftKey) return;   // still allow "open in new tab"
        e.preventDefault();
        box.showModal();
        document.documentElement.classList.add('viewer-open');
        go(i, true);
      });
    });
    prev.addEventListener('click', function(){ go(now - 1); });
    next.addEventListener('click', function(){ go(now + 1); });
    close.addEventListener('click', function(){ box.close(); });
    box.addEventListener('keydown', function(e){
      if(e.key === 'ArrowLeft'){ e.preventDefault(); go(now - 1); }
      if(e.key === 'ArrowRight'){ e.preventDefault(); go(now + 1); }
    });
    box.addEventListener('close', function(){
      document.documentElement.classList.remove('viewer-open');
      links[now].focus();
    });
  });
})();
