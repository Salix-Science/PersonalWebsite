// ---- Visitor counter ----
// The number is stored by Abacus (abacus.jasoncameron.dev), a free counting service. This file only ever reads
// a number from it and draws the digits itself, so the service cannot put anything else on the page.
// Each browser counts once a day. If the service is down, the counter hides.
(function(){
  var COUNTER = 'willowpichardo.com/visitors';
  var START = 0;     // added to the count. If the service ever loses the total, put the old number here.
  var DIGITS = 6;

  var box = document.querySelector('.visitors');
  if(!box || !window.fetch) return;
  var live = /(^|\.)willowpichardo\.com$/.test(location.hostname);   // previews and test copies don't add visits
  var today = new Date().toDateString(), seen = null;
  try{ seen = localStorage.getItem('willow-visit'); }catch(e){}

  function ask(what){
    return fetch('https://abacus.jasoncameron.dev/' + what + '/' + COUNTER, { referrerPolicy: 'no-referrer' }).then(function(r){
      if(!r.ok) throw new Error(what + ' ' + r.status);
      return r.json();
    }).then(function(data){
      var n = Number(data.value);
      if(!isFinite(n) || n < 0) throw new Error('not a number');
      return Math.floor(n);
    });
  }
  function hit(){
    return ask('hit').then(function(n){
      try{ localStorage.setItem('willow-visit', today); }catch(e){}
      return n;
    });
  }
  function show(n){
    var text = String(n + START);
    while(text.length < DIGITS) text = '0' + text;
    var label = document.createElement('span'), row = document.createElement('span');
    label.textContent = 'Visitors';
    row.className = 'visitors-digits';
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', String(n + START));
    text.split('').forEach(function(d){
      var cell = document.createElement('span');
      cell.textContent = d;
      row.appendChild(cell);
    });
    box.appendChild(label);
    box.appendChild(row);
    box.hidden = false;
  }

  (live && seen !== today ? hit() : ask('get')).then(show).catch(function(){});
})();
