// Mood app: adds a line to mood.txt through GitHub's API, and turns on the evening reminder.
(function(){
  var FILE = 'https://api.github.com/repos/Salix-Science/PersonalWebsite/contents/mood.txt';
  function $(id){ return document.getElementById(id); }
  var store = {
    get: function(k){ try { return localStorage.getItem('moodapp-' + k) || ''; } catch(e){ return ''; } },
    set: function(k, v){ try { v ? localStorage.setItem('moodapp-' + k, v) : localStorage.removeItem('moodapp-' + k); return true; } catch(e){ return false; } }
  };

  var dark = matchMedia('(prefers-color-scheme:dark)');
  function theme(){ document.documentElement.setAttribute('data-theme', dark.matches ? 'dark' : 'light'); }
  theme(); if(dark.addEventListener) dark.addEventListener('change', theme);

  /* ---- gauge ---- */
  function at(n, r){ var a = (-50 + n * 10) * Math.PI / 180; return (80 + r * Math.sin(a)).toFixed(1) + ' ' + (92 - r * Math.cos(a)).toFixed(1); }
  var ticks = '';
  for(var i = 0; i <= 10; i++) ticks += 'M' + at(i, 62) + 'L' + at(i, i % 5 ? 67 : 71);
  $('gauge').innerHTML = '<path class="arc" d="M' + at(0, 62) + 'A62 62 0 0 1 ' + at(10, 62) + '"/><path class="hot" d="M' + at(8, 62) + 'A62 62 0 0 1 ' + at(10, 62) + '"/><path class="arc" d="' + ticks + '"/><g class="needle"><path d="M80 92V34"/></g><circle class="hub" cx="80" cy="92" r="7"/>';
  function show(){
    $('num').textContent = $('n').value;
    document.querySelector('.needle').style.transform = 'rotate(' + (-50 + $('n').value * 10) + 'deg)';
  }
  $('n').addEventListener('input', show); show();

  function today(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var opened = today();
  $('date').value = opened;
  // left open overnight: move the date on, unless it was changed by hand
  document.addEventListener('visibilitychange', function(){
    if(document.hidden) return;
    if($('date').value === opened) $('date').value = today();
    opened = today();
  });
  $('note').value = store.get('draft');
  $('note').addEventListener('input', function(){ store.set('draft', $('note').value); });

  /* ---- GitHub ---- */
  function b64(s){ var o = ''; new TextEncoder().encode(s).forEach(function(c){ o += String.fromCharCode(c); }); return btoa(o); }
  function unb64(s){ return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), function(c){ return c.charCodeAt(0); })); }
  function call(method, body){
    return fetch(FILE + (method === 'GET' ? '?ref=main' : ''), {
      method: method, cache: 'no-store', body: body ? JSON.stringify(body) : undefined,
      headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + store.get('key') }
    }).catch(function(){ throw new Error("Couldn't reach GitHub. Your words are still here, so try again."); })
      .then(function(r){
        if(r.ok) return r.json();
        var e = new Error(r.status === 401 ? 'GitHub rejected the key. It may have expired. Make a new one below.'
          : r.status === 403 || r.status === 404 ? "The key can't change the site. It needs PersonalWebsite selected, with Contents set to Read and write."
          : 'GitHub said no (error ' + r.status + '). Nothing was saved.');
        e.status = r.status;
        throw e;
      });
  }
  // read the newest file, change it, write it back. If it changed in between, start over.
  function change(edit, message, tries){
    return call('GET').then(function(f){
      var text = edit(unb64(f.content));
      if(text === null) throw new Error("That line isn't in the file any more.");
      return call('PUT', { message: message, content: b64(text), sha: f.sha, branch: 'main' }).then(function(){ return text; });
    }).catch(function(e){
      if(e.status === 409 && tries > 1) return change(edit, message, tries - 1);
      throw e;
    });
  }
  function recent(text){
    var ol = $('recent'); ol.textContent = '';
    MoodFile.parse(text).slice(0, 5).forEach(function(m){
      var li = document.createElement('li');
      [['span', m.date || 'No date'], ['b', m.n + '/10'], ['span', m.note]].forEach(function(x){ var e = document.createElement(x[0]); e.textContent = x[1]; li.appendChild(e); });
      ol.appendChild(li);
    });
  }
  function say(t){ $('status').textContent = t; }

  var last = '', busy = false;
  function run(edit, message, done){
    if(busy) return;
    busy = true; $('save').disabled = $('undo').disabled = true; say('Saving…');
    change(edit, message, 3).then(function(text){ recent(text); done(); })
      .catch(function(e){ say(e.message); if([401, 403, 404].indexOf(e.status) > -1) $('connect').open = true; })
      .then(function(){ busy = false; $('save').disabled = $('undo').disabled = false; });
  }
  $('form').addEventListener('submit', function(ev){
    ev.preventDefault();
    if(!store.get('key')){ say('Add your GitHub key first.'); $('connect').open = true; $('connect').scrollIntoView(); return; }
    var entry = MoodFile.line($('date').value, $('n').value, $('note').value);
    run(function(t){ return MoodFile.insert(t, entry); }, 'Update mood', function(){
      last = entry; store.set('draft', ''); $('note').value = ''; $('undo').hidden = false;
      say('Saved. Your site catches up in a minute or two.');
    });
  });
  $('undo').addEventListener('click', function(){
    run(function(t){ return MoodFile.remove(t, last); }, 'Undo mood', function(){ $('undo').hidden = true; say('Undone.'); });
  });

  function keystate(){
    var k = store.get('key');
    $('keystate').textContent = k ? 'added' : 'not added';
    $('forget').hidden = !k;
    if(!k) $('connect').open = true;
  }
  $('keyform').addEventListener('submit', function(ev){
    ev.preventDefault();
    var k = $('key').value.trim();
    if(!k) return;
    var kept = store.set('key', k);
    $('key').value = '';
    if(!kept){ say("This browser won't keep the key. Turn off private browsing."); return; }
    keystate(); say('Checking the key…');
    call('GET').then(function(f){ recent(unb64(f.content)); $('connect').open = false; say('Key added. Your first save proves it can write.'); })
      .catch(function(e){ if(e.status === 401) store.set('key', ''); keystate(); say(e.message); });
  });
  $('forget').addEventListener('click', function(){ store.set('key', ''); keystate(); say('Key removed from this phone. Delete it on GitHub too if you are done with it.'); });
  keystate();

  fetch('../mood.txt', { cache: 'no-cache' }).then(function(r){ if(!r.ok) throw 0; return r.text(); }).then(recent).catch(function(){});

  /* ---- reminders ---- */
  function url64(buf){ var o = ''; new Uint8Array(buf).forEach(function(c){ o += String.fromCharCode(c); }); return btoa(o).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  var can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  function code(){ return store.get('code'); }
  function remstate(){
    var ok = can && Notification.permission === 'granted' && code();
    $('remstate').textContent = ok ? 'on for this phone' : 'off';
    $('codebox').hidden = !ok;
  }
  remstate();
  if(!can){ $('on').disabled = true; $('remstatus').textContent = 'Add this page to your home screen and open it from there to turn these on.'; }
  // The phone may drop a subscription. Say so, because the old code stops working.
  else navigator.serviceWorker.ready.then(function(r){ return r.pushManager.getSubscription(); }).then(function(s){
    if(code() && !s){ store.set('code', ''); remstate(); $('remstatus').textContent = 'Reminders stopped on this phone. Turn them on again and replace the code.'; }
  }).catch(function(){});

  $('on').addEventListener('click', function(){
    $('on').disabled = true; $('remstatus').textContent = 'Asking your phone…';
    Notification.requestPermission().then(function(p){
      if(p !== 'granted') throw new Error('Notifications are blocked. Allow them for Mood in your phone settings.');
      return Promise.all([navigator.serviceWorker.ready, crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])]);
    }).then(function(x){
      var reg = x[0], keys = x[1];
      return Promise.all([crypto.subtle.exportKey('raw', keys.publicKey), crypto.subtle.exportKey('jwk', keys.privateKey), reg.pushManager.getSubscription()]).then(function(k){
        return Promise.resolve(k[2] && k[2].unsubscribe()).then(function(){
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(k[0]) });
        }).then(function(sub){
          store.set('code', btoa(JSON.stringify({ endpoint: sub.endpoint, pub: url64(k[0]), jwk: { kty: 'EC', crv: 'P-256', x: k[1].x, y: k[1].y, d: k[1].d } })));
          remstate();
          $('remstatus').textContent = 'This phone is ready. Now give GitHub the code.';
        });
      });
    }).catch(function(e){ $('remstatus').textContent = e.message || 'That did not work.'; })
      .then(function(){ $('on').disabled = false; });
  });
  $('copy').addEventListener('click', function(){
    navigator.clipboard.writeText(code()).then(function(){ $('copy').textContent = 'Copied'; }, function(){ $('remstatus').textContent = "Couldn't copy. Try again."; });
  });
})();
