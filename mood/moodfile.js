// Reads and changes the text of mood.txt. No network in here, so it is easy to test.
(function(root){
  function parse(text){
    var out = [];
    text.split(/\r?\n/).forEach(function(line){
      line = line.trim();
      if(!line || line[0] === '#') return;
      var p = line.split('|').map(function(s){ return s.trim(); }), date = '';
      if(/^\d{4}-\d{1,2}-\d{1,2}$/.test(p[0])) date = p.shift();
      var n = parseFloat(p[0]);
      if(!isNaN(n)) out.push({ date: date, n: n, note: p.slice(1).join(' | ') });
    });
    return out;
  }
  function line(date, n, note){
    return date + ' | ' + n + ' | ' + String(note || '').replace(/\s+/g, ' ').trim();
  }
  // the new line goes straight under the row of dashes; nothing else moves
  function insert(text, entry){
    var nl = /\r\n/.test(text) ? '\r\n' : '\n', rows = text.split(/\r?\n/), at = -1;
    rows.forEach(function(r, i){ if(at < 0 && /^#\s*-{10,}\s*$/.test(r)) at = i + 1; });
    if(at < 0){ at = 0; while(at < rows.length && rows[at][0] === '#') at++; }
    rows.splice(at, 0, entry);
    return rows.join(nl);
  }
  function remove(text, entry){
    var nl = /\r\n/.test(text) ? '\r\n' : '\n', rows = text.split(/\r?\n/), i = rows.indexOf(entry);
    if(i < 0) return null;
    rows.splice(i, 1);
    return rows.join(nl);
  }
  var api = { parse: parse, line: line, insert: insert, remove: remove };
  if(typeof module === 'object' && module.exports) module.exports = api; else root.MoodFile = api;
})(this);
