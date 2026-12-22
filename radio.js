// ---- MP3 player ----
// Plays every MP3 in the mp3 folder. The list comes from playlist.json, which GitHub rebuilds on each publish.
// Put <section class="radio" hidden></section> on a page to show the player there. It stays hidden with no songs.
(function(){
  var box = document.querySelector('.radio');
  if(!box || !window.fetch) return;
  var popped = document.documentElement.classList.contains('radio-window');

  function el(tag, cls, text){
    var n = document.createElement(tag);
    if(cls) n.className = cls;
    if(text) n.textContent = text;
    return n;
  }
  function icon(path){
    return '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="' + path + '"/></svg>';
  }
  var ICON = {
    note: icon('M9 3l11-2v14.5a3.5 3.5 0 1 1-2-3.2V6L11 7.3v10.2a3.5 3.5 0 1 1-2-3.2z'), down: icon('M4 11h16v3H4z'),
    play: icon('M7 4l13 8-13 8z'), pause: icon('M6 4h4v16H6zM14 4h4v16h-4z'),
    prev: icon('M5 4h3v16H5zM20 4v16L9 12z'), next: icon('M16 4h3v16h-3zM4 4l11 8-11 8z')
  };
  function button(cls, label, html){
    var b = el('button', cls);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.innerHTML = html;
    return b;
  }
  function slider(cls, label, max, step){
    var r = el('input', cls);
    r.type = 'range'; r.min = 0; r.max = max; r.step = step; r.value = 0;
    r.setAttribute('aria-label', label);
    return r;
  }
  function clock(s){
    if(!isFinite(s)) return '0:00';
    s = Math.floor(s);
    return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
  }
  function track(path){
    var file = path.split('/').pop();
    return {
      url: path.replace(/^\//, '').split('/').map(encodeURIComponent).join('/'),
      name: file.replace(/\.mp3$/i, '').replace(/^(?:\d{1,3}\.\s+|0\d\s+)/, '').replace(/_/g, ' ').trim() || file,
      sort: path
    };
  }

  fetch('playlist.json', { cache: 'no-cache' }).then(function(r){
    if(!r.ok) throw new Error('no playlist');
    return r.json();
  }).then(function(list){
    var tracks = list.filter(Boolean).map(track).sort(function(a, b){
      return a.sort.localeCompare(b.sort, undefined, { numeric: true, sensitivity: 'base' });
    });
    if(tracks.length) build(tracks);
    else if(popped) box.hidden = false, box.textContent = 'No songs yet.';
  }).catch(function(){});   // no list, no player

  function build(tracks){
    var audio = new Audio(), now = 0, dragging = false, failed = 0;
    audio.preload = 'none';

    var title = el('p', 'radio-title'), text = el('span', '');
    var status = el('p', 'radio-status');
    var controls = el('div', 'radio-controls'), bar = el('div', 'radio-time');
    var prev = button('radio-btn', 'Previous song', ICON.prev);
    var play = button('radio-btn radio-play', 'Play', ICON.play);
    var next = button('radio-btn', 'Next song', ICON.next);
    var at = el('span', '', '0:00'), total = el('span', '', '0:00');
    var seek = slider('radio-seek', 'Position in song', 100, 1);
    var volume = slider('radio-volume', 'Volume', 100, 5);
    var more = el('details', 'radio-list'), ol = el('ol');

    box.setAttribute('aria-label', 'Music player');
    status.setAttribute('role', 'status');
    title.appendChild(text);
    [prev, play, next].forEach(function(n){ controls.appendChild(n); });
    var vol = el('label', 'radio-vol', 'Vol');
    vol.appendChild(volume);
    controls.appendChild(vol);
    [at, seek, total].forEach(function(n){ bar.appendChild(n); });
    more.appendChild(el('summary', '', 'All songs (' + tracks.length + ')'));
    more.appendChild(ol);
    var buttons = tracks.map(function(t, i){
      var li = el('li'), b = el('button', '', t.name);
      b.type = 'button';
      b.addEventListener('click', function(){ load(i, true); });
      li.appendChild(b); ol.appendChild(li);
      return b;
    });
    [title, controls, bar, status, more].forEach(function(n){ box.appendChild(n); });

    // Floating version: shrinks to a small button. Starts open only where there is an empty margin to sit in.
    if(!popped){
      box.classList.add('radio-float');
      document.documentElement.classList.add('has-radio');
      var fold = button('radio-btn radio-fold', '', '');
      var setMini = function(mini){
        box.classList.toggle('is-mini', mini);
        fold.innerHTML = mini ? ICON.note : ICON.down;
        fold.setAttribute('aria-label', mini ? 'Open music player' : 'Shrink music player');
        fold.setAttribute('aria-expanded', String(!mini));
      };
      var saved = null;
      try{ saved = localStorage.getItem('willow-radio-mini'); }catch(e){}
      setMini(window.matchMedia('(min-width:1160px)').matches ? saved === '1' : true);
      fold.addEventListener('click', function(){
        var mini = !box.classList.contains('is-mini');
        setMini(mini);
        if(!mini) fit();
        try{ localStorage.setItem('willow-radio-mini', mini ? '1' : '0'); }catch(e){}
      });
      box.appendChild(fold);
    }

    if(!popped){
      var out = el('button', 'radio-out', 'Pop out player');
      out.type = 'button';
      out.addEventListener('click', function(){
        try{ localStorage.setItem('willow-radio', JSON.stringify({ url: tracks[now].url, time: audio.currentTime || 0 })); }catch(e){}
        var w = window.open('radio.html', 'willow-radio', 'width=420,height=460');
        if(w){ audio.pause(); w.focus(); }
        else status.textContent = 'Your browser blocked the pop-out window.';
      });
      box.appendChild(out);
    }

    // iPhones ignore volume set by a page, so hide the slider there
    audio.volume = .5;
    if(audio.volume !== .5) vol.hidden = true;
    audio.volume = .8; volume.value = 80;

    function load(i, start, time){
      now = (i + tracks.length) % tracks.length;
      audio.src = tracks[now].url;
      text.textContent = tracks[now].name;
      fit();
      at.textContent = total.textContent = '0:00';
      seek.value = 0;
      seek.disabled = true;
      status.textContent = '';
      buttons.forEach(function(b, n){
        if(n === now) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      if(time) audio.addEventListener('loadedmetadata', function(){ audio.currentTime = time; }, { once: true });
      if('mediaSession' in navigator && window.MediaMetadata)
        navigator.mediaSession.metadata = new MediaMetadata({ title: tracks[now].name });
      if(start) begin();
    }
    function fit(){   // scroll the title only when it is too long for the box
      title.classList.remove('is-long');
      if(text.offsetWidth > title.clientWidth){
        title.style.setProperty('--slide', (title.clientWidth - text.offsetWidth) + 'px');
        title.classList.add('is-long');
      }
    }
    window.addEventListener('resize', fit);
    function begin(){
      var p = audio.play();
      if(p) p.catch(function(e){
        if(e.name === 'NotAllowedError') status.textContent = 'Press play to start.';
      });
    }
    function toggle(){ if(audio.paused) begin(); else audio.pause(); }
    function showState(){
      var on = !audio.paused;
      play.innerHTML = on ? ICON.pause : ICON.play;
      play.setAttribute('aria-label', on ? 'Pause' : 'Play');
      box.classList.toggle('is-playing', on);
    }

    play.addEventListener('click', toggle);
    prev.addEventListener('click', function(){
      if(audio.currentTime > 3) audio.currentTime = 0; else load(now - 1, !audio.paused);
    });
    next.addEventListener('click', function(){ load(now + 1, !audio.paused); });
    volume.addEventListener('input', function(){ audio.volume = volume.value / 100; });
    seek.addEventListener('input', function(){ dragging = true; at.textContent = clock(+seek.value); });
    seek.addEventListener('change', function(){ audio.currentTime = +seek.value; dragging = false; });
    audio.addEventListener('play', showState);
    audio.addEventListener('pause', showState);
    audio.addEventListener('playing', function(){ failed = 0; });
    audio.addEventListener('ended', function(){ load(now + 1, true); });
    audio.addEventListener('durationchange', function(){
      if(!isFinite(audio.duration)) return;
      seek.max = Math.floor(audio.duration); seek.disabled = false;
      total.textContent = clock(audio.duration);
    });
    audio.addEventListener('timeupdate', function(){
      if(dragging) return;
      seek.value = audio.currentTime;
      seek.setAttribute('aria-valuetext', clock(audio.currentTime) + ' of ' + clock(audio.duration));
      at.textContent = clock(audio.currentTime);
    });
    audio.addEventListener('error', function(){
      var bad = tracks[now].name;
      failed++;
      if(failed < tracks.length) load(now + 1, true);
      status.textContent = 'Could not play "' + bad + '".';
    });
    if('mediaSession' in navigator) try{
      navigator.mediaSession.setActionHandler('previoustrack', function(){ prev.click(); });
      navigator.mediaSession.setActionHandler('nexttrack', function(){ next.click(); });
    }catch(e){}

    box.hidden = false;
    var resume = null;
    if(popped) try{
      resume = JSON.parse(localStorage.getItem('willow-radio'));
      localStorage.removeItem('willow-radio');
    }catch(e){}
    var i = resume ? tracks.findIndex(function(t){ return t.url === resume.url; }) : -1;
    if(i > -1) load(i, true, resume.time); else load(0, false);
    if(document.fonts) document.fonts.ready.then(fit);
  }
})();
