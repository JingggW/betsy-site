// Betsy Verse: renders /data/verse.json. Plain JS, no build.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var STATES = ['NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT'];
  var STATE_NAMES = { NSW: 'New South Wales', VIC: 'Victoria', QLD: 'Queensland', SA: 'South Australia', WA: 'Western Australia', TAS: 'Tasmania', NT: 'Northern Territory', ACT: 'ACT' };
  var EVENT_TYPES = ['born', 'named', 'trainer', 'race', 'highlight', 'injury', 'retired', 'bred', 'litter', 'owner', 'rescue', 'adopted', 'deceased'];
  // text-style glyphs (︎ keeps iOS from turning them into emoji)
  var ICON = { born: '✿', named: '✎', trainer: '⚑︎', race: '◎', highlight: '★', injury: '✚', retired: '◐', bred: '♡︎', litter: '∴', owner: '◇', rescue: '☂︎', adopted: '⌂', deceased: '○' };
  var CHAPTERS = [
    { id: 'family', title: 'Born into a famous family', kicker: 'chapter one' },
    { id: 'racing', title: 'Racing', kicker: 'chapter two · New South Wales' },
    { id: 'breeding', title: 'Breeding', kicker: 'chapter three · Victoria' },
    { id: 'pups', title: 'Her pups, out in the world', kicker: 'meanwhile' },
    { id: 'rescue', title: 'Rescue', kicker: 'chapter four' },
    { id: 'home', title: 'Home', kicker: 'chapter five · now' }
  ];
  var ORD = ['1st', '2nd', '3rd'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(d) {
    if (!d) return '';
    var p = d.split('-');
    if (p.length === 1) return p[0];
    var m = MONTHS[+p[1] - 1] + ' ' + p[0];
    return p.length === 3 ? (+p[2]) + ' ' + m : m;
  }
  function when(e) { return e.dateLabel || fmtDate(e.date); }
  function money(n) { return '$' + Number(n).toLocaleString('en-AU'); }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function stateOf(place) {
    var m = String(place || '').match(/\b(NSW|VIC|QLD|SA|WA|TAS|NT|ACT)\b/);
    return m ? m[1] : null;
  }
  function sourceLink(s) {
    if (!s) return '';
    return s.url
      ? '<a class="vs-src" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + ' ↗</a>'
      : '<span class="vs-src">' + esc(s.label) + '</span>';
  }

  // ---------- validation ----------
  function validate(data) {
    var errs = [];
    function need(obj, fields, where) {
      fields.forEach(function (f) {
        if (obj[f] === undefined) errs.push(where + ' is missing "' + f + '"');
      });
    }
    function needSource(s, where) {
      if (!s || typeof s.label !== 'string' || !s.label) errs.push(where + ' has no source label');
      else if (typeof s.url !== 'string') errs.push(where + ' source has no "url" (use "" for family facts)');
    }
    ['dogs', 'litters', 'events'].forEach(function (k) {
      if (!Array.isArray(data[k])) errs.push('the file has no "' + k + '" list');
    });
    if (errs.length) return { errs: errs, ok: false };
    var ids = {};
    data.dogs = data.dogs.filter(function (d, i) {
      var where = 'dog #' + (i + 1) + (d.name ? ' (' + d.name + ')' : '');
      var before = errs.length;
      need(d, ['id', 'name', 'sex', 'colour', 'whelped', 'sire', 'dam', 'litterId', 'status', 'summary', 'sources'], where);
      if (d.id && ids[d.id]) errs.push(where + ' reuses the id "' + d.id + '"');
      if (!Array.isArray(d.sources)) errs.push(where + ': "sources" should be a list');
      if (errs.length > before) return false;
      ids[d.id] = true;
      return true;
    });
    data.litters = data.litters.filter(function (l, i) {
      var before = errs.length;
      need(l, ['id', 'sire', 'dam', 'serviceDate', 'whelpDate', 'pups', 'breeder', 'authority', 'source'], 'litter #' + (i + 1));
      if (l.source) needSource(l.source, 'litter ' + l.id);
      return errs.length === before;
    });
    data.events = data.events.filter(function (e, i) {
      var where = 'event #' + (i + 1) + (e.title ? ' ("' + e.title + '")' : '');
      var before = errs.length;
      need(e, ['dogId', 'date', 'type', 'title', 'detail', 'confidence', 'source'], where);
      if (e.type && EVENT_TYPES.indexOf(e.type) < 0) errs.push(where + ' has an unknown type "' + e.type + '"');
      if (e.confidence && ['stated', 'inferred'].indexOf(e.confidence) < 0) errs.push(where + ': confidence must be "stated" or "inferred"');
      if (e.dogId && !ids[e.dogId]) errs.push(where + ' points at an unknown dog "' + e.dogId + '"');
      if (e.date === '' && !e.dateLabel) errs.push(where + ' has no date and no dateLabel');
      if (e.source !== undefined) needSource(e.source, where);
      return errs.length === before;
    });
    return { errs: errs, ok: true };
  }
  function showErrors(errs) {
    if (!errs.length) return;
    var box = $('vs-error');
    box.hidden = false;
    box.innerHTML = '<p><b>Betsy sniffed the data file and found ' + errs.length + ' problem' + (errs.length > 1 ? 's' : '') +
      '.</b> The rest of the page still works; these items are left out:</p><ul>' +
      errs.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>';
  }

  // ---------- derived ----------
  var D, byId, subject, pups, eventsOf;
  function derive(data) {
    D = data;
    byId = {};
    D.dogs.forEach(function (d) { byId[d.id] = d; });
    subject = byId[D.subject];
    var subjName = subject ? subject.name : '';
    pups = D.dogs.filter(function (d) { return d.dam === subjName; });
    eventsOf = {};
    D.events.forEach(function (e) { (eventsOf[e.dogId] = eventsOf[e.dogId] || []).push(e); });
    Object.keys(eventsOf).forEach(function (k) { eventsOf[k].sort(byDate); });
  }
  function byDate(a, b) { return (a.date || '9999').localeCompare(b.date || '9999'); }
  function isRacingNow(d) {
    if (d.status !== 'racing') return false;
    return !d.standDownUntil || d.standDownUntil <= new Date().toISOString().slice(0, 10);
  }
  function pupStats() {
    var states = {};
    var raced = pups.filter(function (d) { return d.starts > 0; });
    raced.forEach(function (d) {
      (eventsOf[d.id] || []).forEach(function (e) { var s = stateOf(e.place); if (s) states[s] = 1; });
    });
    (D.races || []).forEach(function (r) { if (r.dogId === D.subject) { var s = stateOf(r.track); if (s) states[s] = 1; } });
    return {
      total: pups.length,
      raced: raced.length,
      unnamed: pups.filter(function (d) { return !d.name; }).length,
      states: Object.keys(states).sort(function (a, b) { return STATES.indexOf(a) - STATES.indexOf(b); }),
      racing: pups.filter(isRacingNow).length,
      injured: pups.filter(function (d) { return (eventsOf[d.id] || []).some(function (e) { return e.type === 'injury' && /fracture/i.test(e.detail); }); }).length,
      deceased: pups.filter(function (d) { return d.status === 'deceased'; }).length,
      namedBred: pups.filter(function (d) { return d.name && d.bredOn === true; }).length
    };
  }

  // ---------- numbers strip ----------
  function renderStrip() {
    var s = pupStats();
    var items = [
      [s.total, 'pups'],
      [s.raced, 'ever raced'],
      [s.unnamed, 'never named'],
      [s.states.length, 'states (' + s.states.join(', ') + ')'],
      [s.racing, 'racing now'],
      [s.deceased, 'known deceased'],
      [s.namedBred, 'named pups kept for breeding']
    ];
    $('vs-strip').innerHTML = items.map(function (it) {
      return '<li><b>' + it[0] + '</b><span>' + esc(it[1]) + '</span></li>';
    }).join('');
  }

  // ---------- timeline ----------
  function chapterOf(e) {
    if (e.chapter) return e.chapter;
    return byId[e.dogId] && byId[e.dogId].dam === (subject && subject.name) ? 'pups' : 'family';
  }
  function card(e, showDog) {
    var dog = byId[e.dogId];
    var inferred = e.confidence === 'inferred';
    return '<li class="vs-card vs-card--' + esc(e.type) + (inferred ? ' vs-inferred' : '') + '">' +
      '<span class="vs-icon" aria-hidden="true">' + (ICON[e.type] || '·') + '</span>' +
      '<p class="vs-card__date">' + esc(when(e)) + (inferred ? ' <span class="vs-likely">likely</span>' : '') + '</p>' +
      '<h4>' + esc(e.title) + '</h4>' +
      '<p>' + esc(e.detail) + '</p>' +
      (e.place ? '<p class="vs-card__place">' + esc(e.place) + '</p>' : '') +
      '<p class="vs-card__foot">' + sourceLink(e.source) +
      (showDog && dog && dog.id !== D.subject && dog.name ? ' <button type="button" class="vs-link" data-dog="' + esc(dog.id) + '">' + esc(dog.name) + "'s card</button>" : '') +
      '</p></li>';
  }
  function renderTimeline() {
    var groups = {};
    D.events.slice().sort(byDate).forEach(function (e) { (groups[chapterOf(e)] = groups[chapterOf(e)] || []).push(e); });
    var html = CHAPTERS.map(function (c) {
      var list = groups[c.id] || [];
      var extra = c.id === 'home'
        ? '<li class="vs-card vs-card--now"><span class="vs-icon" aria-hidden="true">z</span><p class="vs-card__date">now</p>' +
          '<h4>Professional napper</h4><p>Sleeps upside down, thinks mostly about food, and her biggest race is to the food bowl. ' +
          'See the <a href="/naps">nap menu</a> and <a href="/wardrobe">her coats</a>.</p></li>'
        : '';
      if (!list.length && !extra) return '';
      return '<section class="vs-chapter" id="ch-' + c.id + '"><p class="kicker">' + esc(c.kicker) + '</p><h3>' + esc(c.title) + '</h3>' +
        '<ol class="vs-tl">' + list.map(function (e) { return card(e, true); }).join('') + extra + '</ol></section>';
    }).join('');
    $('vs-timeline').innerHTML = html;
    reveal(document.querySelectorAll('.vs-card'));
  }
  function reveal(nodes) {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.remove('vs-pre'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    Array.prototype.forEach.call(nodes, function (n) {
      if (n.getBoundingClientRect().top > window.innerHeight) { n.classList.add('vs-pre'); io.observe(n); }
    });
  }

  // ---------- family tree ----------
  function renderTree() {
    // hand-placed layout, viewBox 400 x 470
    var N = [
      { id: 'aston-elle', x: 210, y: 36, sub: '× Barcia Bale' },
      { id: 'aston-miley', x: 135, y: 130, sub: 'mum · Cup finalist' },
      { id: 'aston-dee-bee', x: 315, y: 130, sub: 'uncle · 2017 Cup winner' },
      { id: 'aston-tatum', x: 42, y: 275, label: 'Betsy', sub: 'Aston Tatum', me: true },
      { id: 'aston-maeve', x: 124, y: 275, sub: '+5 littermates' },
      { id: 'aston-rupee', x: 216, y: 275 },
      { id: 'aston-fastnet', x: 296, y: 275 },
      { id: 'aston-exceed', x: 380, y: 275 }
    ].filter(function (n) { return byId[n.id]; });
    var sires = [{ t: '× Brett Lee', x: 83, kids: ['aston-tatum', 'aston-maeve'] }, { t: '× KC And All', x: 256, kids: ['aston-rupee', 'aston-fastnet'] }, { t: '× Fernando Bale', x: 372, kids: ['aston-exceed'] }];
    var lit = D.litters.filter(function (l) { return subject && l.dam === subject.name; });
    var pos = {};
    N.forEach(function (n) { pos[n.id] = n; });
    function wob(x1, y1, x2, y2, k) {
      var mx = (x1 + x2) / 2 + (k || 6), my = (y1 + y2) / 2 - (k || 6) / 2;
      return 'M' + x1 + ',' + y1 + ' Q' + mx + ',' + my + ' ' + x2 + ',' + y2;
    }
    var p = [];
    if (pos['aston-elle'] && pos['aston-miley']) p.push(wob(196, 80, 135, 112, -8));
    if (pos['aston-elle'] && pos['aston-dee-bee']) p.push(wob(224, 80, 315, 112, 8));
    sires.forEach(function (s, i) {
      p.push(wob(135, 172, s.x, 196, i - 1 ? 6 : -6));
      s.kids.forEach(function (k) { if (pos[k]) p.push(wob(s.x, 220, pos[k].x, 257, 3)); });
    });
    var lx = [70, 210, 350];
    lit.forEach(function (l, i) { p.push(wob(42, 318, lx[i], 380, i ? 10 : -4)); });
    var svg = '<svg viewBox="0 0 420 445" role="img" aria-labelledby="tree-t"><title id="tree-t">Betsy\'s family tree: grandmother Aston Elle, mother Aston Miley, uncle Aston Dee Bee, siblings and half-siblings, and Betsy\'s three litters.</title>' +
      p.map(function (d) { return '<path class="vs-tree__line" d="' + d + '"/>'; }).join('') +
      '<path class="vs-tree__line vs-tree__dash" d="M180,130 L270,130"/>' +
      sires.map(function (s) { return '<text class="vs-tree__sire" x="' + s.x + '" y="212">' + esc(s.t) + '</text>'; }).join('') +
      N.map(function (n) {
        var d = byId[n.id], label = n.label || d.name;
        return '<g class="vs-node' + (n.me ? ' vs-node--me' : '') + '" tabindex="0" role="button" data-dog="' + esc(n.id) + '" aria-label="' + esc(label + (n.sub ? ', ' + n.sub : '')) + '">' +
          '<ellipse cx="' + n.x + '" cy="' + n.y + '" rx="' + (n.me ? 40 : 37) + '" ry="17" transform="rotate(' + ((n.x % 5) - 2) + ' ' + n.x + ' ' + n.y + ')"/>' +
          '<text x="' + n.x + '" y="' + (n.y + 6) + '">' + esc(label.replace(/^Aston /, '')) + '</text>' +
          (n.sub ? '<text class="vs-node__sub" x="' + n.x + '" y="' + (n.y + 34) + '">' + esc(n.sub) + '</text>' : '') + '</g>';
      }).join('') +
      lit.map(function (l, i) {
        var n = l.pups.dogs + l.pups.bitches;
        return '<g class="vs-node vs-node--litter" tabindex="0" role="button" data-litter="' + esc(l.id) + '" aria-label="' + esc(ordinal(i + 1) + ' litter, ' + n + ' pups by ' + l.sire) + '">' +
          '<rect x="' + (lx[i] - 58) + '" y="380" width="116" height="56" rx="14"/>' +
          '<text x="' + lx[i] + '" y="403">' + ordinal(i + 1) + ' litter · ' + n + '</text>' +
          '<text class="vs-node__sub" x="' + lx[i] + '" y="424">× ' + esc(l.sire) + '</text></g>';
      }).join('') +
      '<text class="vs-tree__aside" x="225" y="122">litter</text>' +
      '</svg>';
    $('vs-tree').innerHTML = svg;
  }

  // ---------- races ----------
  var raceSort = { k: 'date', dir: 1 };
  function renderRaces() {
    var rs = (D.races || []).filter(function (r) { return r.dogId === D.subject; });
    var box = $('vs-races');
    if (!rs.length) { box.innerHTML = '<p class="vs-note">Her full race list is still to come.</p>'; return; }
    var wins = rs.filter(function (r) { return r.finish === 1; }).length;
    var places = rs.filter(function (r) { return r.finish === 2 || r.finish === 3; }).length;
    var tracks = {};
    rs.forEach(function (r) { tracks[r.track] = (tracks[r.track] || 0) + 1; });
    var first = rs[0].date, last = rs[rs.length - 1].date;
    box.innerHTML =
      '<ul class="vs-strip vs-strip--small"><li><b>' + rs.length + '</b><span>starts</span></li><li><b>' + wins + '</b><span>wins</span></li>' +
      '<li><b>' + places + '</b><span>2nds &amp; 3rds</span></li><li><b>' + Object.keys(tracks).length + '</b><span>tracks, all NSW</span></li></ul>' +
      '<p class="vs-note">' + esc(fmtDate(first)) + ' to ' + esc(fmtDate(last)) + '. ' +
      Object.keys(tracks).sort(function (a, b) { return tracks[b] - tracks[a]; }).map(function (t) { return esc(t.replace(/ \(.*?NSW\)/, '')) + ' ' + tracks[t]; }).join(' · ') +
      '. ' + sourceLink(D.racesSource) + '</p>' +
      '<details class="vs-races"><summary>See all ' + rs.length + ' starts</summary><div class="vs-tablewrap"><table><caption class="sr-only">Every race start, sortable</caption><thead><tr>' +
      [['date', 'Date'], ['track', 'Track'], ['distance_m', 'm'], ['grade', 'Grade'], ['finish', 'Place']].map(function (h) {
        return '<th scope="col"><button type="button" data-sort="' + h[0] + '">' + h[1] + '</button></th>';
      }).join('') + '</tr></thead><tbody id="vs-race-body"></tbody></table></div></details>';
    function draw() {
      var k = raceSort.k, dir = raceSort.dir;
      var rows = rs.slice().sort(function (a, b) {
        var x = a[k], y = b[k];
        return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir || a.date.localeCompare(b.date);
      });
      $('vs-race-body').innerHTML = rows.map(function (r) {
        return '<tr' + (r.finish === 1 ? ' class="win"' : '') + '><td>' + esc(fmtDate(r.date)) + '</td><td>' + esc(r.track.replace(/ \(.*?NSW\)/, '')) +
          '</td><td>' + r.distance_m + '</td><td>' + esc(r.grade) + '</td><td>' + (ORD[r.finish - 1] || ordinal(r.finish)) + '</td></tr>';
      }).join('');
      box.querySelectorAll('th button').forEach(function (b) {
        b.parentNode.setAttribute('aria-sort', b.dataset.sort === k ? (dir > 0 ? 'ascending' : 'descending') : 'none');
      });
    }
    box.querySelector('thead').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-sort]');
      if (!b) return;
      raceSort = { k: b.dataset.sort, dir: raceSort.k === b.dataset.sort ? -raceSort.dir : 1 };
      draw();
    });
    draw();
  }

  // ---------- litters ----------
  function coatClass(c) { return 'coat-' + String(c || '').toLowerCase().replace(/[^a-z]+/g, '-'); }
  function pupTag(d) {
    if (!d.name) return '';
    if (d.status === 'deceased') return 'died 2026';
    var hurt = (eventsOf[d.id] || []).filter(function (e) { return e.type === 'injury'; }).pop();
    if (d.standDownUntil && !isRacingNow(d)) return 'injured ' + fmtDate(hurt ? hurt.date.slice(0, 7) : '');
    if (d.status === 'racing') return 'still racing';
    return d.status;
  }
  function renderLitters() {
    var lit = D.litters.filter(function (l) { return subject && l.dam === subject.name; });
    $('vs-litters').innerHTML = lit.map(function (l, i) {
      var ps = pups.filter(function (d) { return d.litterId === l.id; });
      return '<section class="vs-litter" id="litter-' + esc(l.id) + '"><header><h3>' + ordinal(i + 1) + ' litter</h3>' +
        '<p>' + esc(fmtDate(l.whelpDate)) + ' · by ' + esc(l.sire) + ' · ' + l.pups.dogs + ' dogs, ' + l.pups.bitches + ' bitches · ' + sourceLink(l.source) + '</p></header>' +
        '<ul class="vs-pups">' + ps.map(function (d) {
          var label = d.name || 'No recorded name';
          return '<li><button type="button" class="vs-pup' + (d.name ? ' vs-pup--named' : '') + (d.status === 'deceased' ? ' vs-pup--gone' : '') +
            '" data-dog="' + esc(d.id) + '" aria-label="' + esc(label + ', ' + d.sex + ', ' + d.colour) + '"><span class="vs-dot ' + coatClass(d.colour) + '" aria-hidden="true"></span>' +
            (d.name ? '<span class="vs-pup__name">' + esc(d.name) + '</span><span class="vs-pup__tag">' + esc(pupTag(d)) + '</span>' : '<span class="vs-pup__name vs-pup__name--none">?</span>') +
            '</button></li>';
        }).join('') + '</ul></section>';
    }).join('') +
      '<p class="vs-legend"><span class="vs-dot coat-black"></span> black <span class="vs-dot coat-blue"></span> blue <span class="vs-dot coat-white-and-black"></span> white &amp; black</p>';

    var s = pupStats();
    var words = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'];
    var w = function (n) { return words[n] || String(n); };
    $('vs-closing').innerHTML =
      '<p>' + (s.namedBred ? w(s.namedBred) + ' of her named pups went on to breeding.' : 'None of her named pups were kept for breeding. On paper, Aston Miley\'s line through Betsy ends with this generation.') + '</p>' +
      '<p>Of the ' + s.total + ', ' + w(s.raced) + ' raced. ' + cap(w(s.racing)) + ' is still racing, ' + w(s.injured) + ' was badly hurt, ' + w(s.deceased) + ' has died, and ' + w(s.unnamed) + ' never got a name.</p>' +
      '<p class="hand">Betsy got out. Now her biggest race is to the food bowl.</p>';
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---------- places ----------
  function renderPlaces() {
    var by = {};
    function add(state, track, who) {
      by[state] = by[state] || {};
      by[state][track] = by[state][track] || [];
      if (by[state][track].indexOf(who) < 0) by[state][track].push(who);
    }
    (D.races || []).forEach(function (r) {
      var st = stateOf(r.track); if (st) add(st, r.track.replace(/ \(.*?\)/, ''), 'Betsy');
    });
    pups.forEach(function (d) {
      (eventsOf[d.id] || []).forEach(function (e) {
        var st = stateOf(e.place);
        if (st && (e.type === 'race' || e.type === 'injury')) add(st, e.place.replace(/,.*$/, ''), d.name);
      });
    });
    var order = STATES.filter(function (s) { return by[s]; });
    $('vs-places').innerHTML = '<p class="vs-note">Tracks named in the records above. Betsy raced only in NSW; her pups ended up in four states.</p>' +
      '<div class="vs-places">' + order.map(function (s) {
        return '<section class="vs-place"><h3>' + s + ' <span>' + esc(STATE_NAMES[s]) + '</span></h3><ul>' +
          Object.keys(by[s]).sort().map(function (t) {
            return '<li><b>' + esc(t) + '</b> ' + by[s][t].map(function (n) { return '<span class="vs-who' + (n === 'Betsy' ? ' vs-who--me' : '') + '">' + esc(n) + '</span>'; }).join(' ') + '</li>';
          }).join('') + '</ul></section>';
      }).join('') + '</div>';
  }

  // ---------- sources ----------
  function renderSources() {
    var seen = {}, list = [];
    function add(s) {
      if (!s || !s.label) return;
      var key = s.url || ('label:' + s.label);
      if (seen[key]) return;
      seen[key] = 1; list.push(s);
    }
    D.events.forEach(function (e) { add(e.source); });
    D.litters.forEach(function (l) { add(l.source); });
    D.dogs.forEach(function (d) { (d.sources || []).forEach(add); });
    add(D.racesSource);
    var GROUPS = [
      ['Stewards reports (GRV, GWIC)', /stewards report/i],
      ['GRV FastTrack records', /^GRV (FastTrack|results)/],
      ['Race results and fields', /^(Results|Field),/],
      ['GRV news', /^GRV news/],
      ['The Greyhound Recorder', /Greyhound Recorder/],
      ['Other', /./]
    ];
    var groups = GROUPS.map(function (g) { return { name: g[0], items: list.filter(function (s) { return g[1].test(s.label); }) }; });
    var used = [];
    groups.forEach(function (g) {
      g.items = g.items.filter(function (s) { if (used.indexOf(s) >= 0) return false; used.push(s); return true; });
      g.items.sort(function (a, b) { return a.label.localeCompare(b.label); });
    });
    $('vs-sources').innerHTML = groups.filter(function (g) { return g.items.length; }).map(function (g) {
      if (g.items.length === 1) return '<li class="vs-srcrow">' + sourceLink(g.items[0]) + '</li>';
      return '<li><details><summary>' + esc(g.name) + ' <span>' + g.items.length + '</span></summary><ul>' +
        g.items.map(function (s) { return '<li>' + sourceLink(s) + '</li>'; }).join('') + '</ul></details></li>';
    }).join('');
    $('vs-updated').innerHTML = 'Checked ' + esc(fmtDate(D.updated)) + '. Private owners are left out on purpose. ' +
      '<a href="/data/verse.json">Raw data</a>.';
  }

  // ---------- dog sheet ----------
  function openDog(id) {
    var d = byId[id];
    if (!d) return;
    var title = d.name ? d.name + (d.callName ? ' <span class="hand">(' + esc(d.callName) + ')</span>' : '') : 'No recorded name';
    var facts = [
      ['Sex', d.sex], ['Coat', d.colour], ['Whelped', fmtDate(d.whelped)],
      ['Parents', (d.sire || '?') + ' × ' + (d.dam || '?')],
      ['Breeder', d.breeder],
      ['Record', d.starts != null ? d.starts + ' starts, ' + d.wins + ' wins' + (d.seconds != null ? ', ' + d.seconds + ' 2nds, ' + d.thirds + ' 3rds' : '') + (d.prizemoney != null ? ', ' + money(d.prizemoney) : '') + (d.asOf ? ' (at ' + fmtDate(d.asOf) + ')' : '') : ''],
      ['Status', d.name ? ({ racing: 'racing', retired: 'retired', deceased: 'retired (deceased)', unknown: 'unknown' }[d.status] || d.status) : ''],
      ['Kept for breeding', d.bredOn === false ? 'no' : d.bredOn === true ? 'yes' : '']
    ].filter(function (f) { return f[1]; });
    var tr = (d.trainers || []).map(function (t) {
      return '<li>' + esc(t.name) + ', ' + esc(t.town) + (t.from ? ' <span class="vs-muted">' + esc(fmtDate(t.from)) + ' – ' + esc(t.to ? fmtDate(t.to) : 'now') + '</span>' : '') + '</li>';
    }).join('');
    var evs = (eventsOf[id] || []).map(function (e) { return card(e, false); }).join('');
    $('vs-sheet-body').innerHTML =
      '<p class="kicker">' + esc(d.id === D.subject ? 'our girl' : d.dam === (subject && subject.name) ? 'Betsy\'s pup' : 'family') + '</p>' +
      '<h2 id="vs-sheet-title">' + title + '</h2>' +
      '<p class="vs-sheet__sum">' + esc(d.name ? d.summary : 'No recorded name — whereabouts unknown. Greyhound Racing Victoria lists this pup only by sex and colour.') + '</p>' +
      '<span class="vs-dot vs-dot--big ' + coatClass(d.colour) + '" aria-hidden="true"></span>' +
      '<dl class="vs-facts">' + facts.map(function (f) { return '<dt>' + f[0] + '</dt><dd>' + esc(f[1]) + '</dd>'; }).join('') + '</dl>' +
      (tr ? '<h3>Trainers</h3><ul class="vs-plain">' + tr + '</ul>' : '') +
      (evs ? '<h3>On the record</h3><ol class="vs-tl vs-tl--sheet">' + evs + '</ol>' : '') +
      '<h3>Sources</h3><ul class="vs-plain">' + (d.sources || []).map(function (s) { return '<li>' + sourceLink(s) + '</li>'; }).join('') + '</ul>';
    var dlg = $('vs-sheet');
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    dlg.scrollTop = 0;
  }
  function wire() {
    document.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-dog],[data-litter],[data-close]');
      if (!t) return;
      if (t.hasAttribute('data-close')) { $('vs-sheet').close(); return; }
      if (t.dataset.dog) openDog(t.dataset.dog);
      else if (t.dataset.litter) document.getElementById('litter-' + t.dataset.litter).scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.addEventListener('keydown', function (ev) {
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('g[role="button"]')) { ev.preventDefault(); ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    });
    var dlg = $('vs-sheet');
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); }); // backdrop
  }

  // ---------- go ----------
  fetch('/data/verse.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) {
      var v = validate(data);
      showErrors(v.errs);
      if (!v.ok) return;
      derive(data);
      renderStrip(); renderTimeline(); renderTree(); renderRaces(); renderLitters(); renderPlaces(); renderSources();
      wire();
    })
    .catch(function (err) {
      showErrors(['the data file could not be loaded or read (' + err.message + '). If you just edited data/verse.json, check for a missing comma or quote.']);
    });
})();
