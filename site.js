// ---- Professional or personal version ----
// One site, two looks. The home pages are index.html (personal) and professional.html. The choice is stored as data-site on <html>, and styles.css does the rest.
// Loaded in <head> so the right version is set before anything is drawn.
//   Straight to one version, no question asked:  willowpichardo.com/?site=professional  or  ?site=personal
//   Show something in one version only:          data-only="professional"  or  data-only="personal"
// Without JavaScript, visitors get the personal site.
(function(){
  var root = document.documentElement, KEY = 'willow-site';
  function valid(v){ return v === 'professional' || v === 'personal' ? v : null; }
  function use(v){
    root.setAttribute('data-site', v);
    try{ localStorage.setItem(KEY, v); }catch(e){}
  }
  var asked = null, saved = null;
  try{ asked = valid(new URLSearchParams(location.search).get('site')); }catch(e){}
  try{ saved = valid(localStorage.getItem(KEY)); }catch(e){}

  // Project pages have two copies. The professional copy always looks professional, whatever was chosen before.
  if(root.getAttribute('data-copy') === 'professional'){
    if(asked === 'professional' || !saved) use('professional');
    else root.setAttribute('data-site', 'professional');
    return;
  }
  if(asked) use(asked);
  else if(saved) root.setAttribute('data-site', saved);
  // On the personal copy of a page, the home page included, send professional visitors to the other one.
  var other = root.getAttribute('data-professional-copy');
  if(other && root.getAttribute('data-site') === 'professional') location.replace(other + location.hash);

  document.addEventListener('DOMContentLoaded', function(){
    var chooser = document.querySelector('.chooser');
    if(!chooser || root.hasAttribute('data-site')) return;
    root.classList.add('choosing');
    chooser.addEventListener('click', function(e){
      var a = e.target.closest('[data-pick]');
      if(!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      use(a.getAttribute('data-pick'));
      if(a.getAttribute('data-pick') === 'professional'){ location.replace(other + location.hash); return; }
      root.classList.remove('choosing');
      var main = document.getElementById('top'), target = null;
      if(location.hash.length > 1) target = document.getElementById(location.hash.slice(1));
      main.focus({ preventScroll: true });
      if(target) target.scrollIntoView(); else window.scrollTo(0, 0);
      window.dispatchEvent(new Event('resize'));   // lets the music player measure itself now that it is visible
    });
  });
})();
