// Token Radar dashboard: renders window.RADAR (written by main.ts from the
// same board the gate checks). No network, no framework, no external data.
(function () {
  var R = window.RADAR;
  if (!R) { document.getElementById('rows').innerHTML = '<tr><td>No data.</td></tr>'; return; }

  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var state = {
    tab: 'board',
    q: '',
    cat: '',
    chain: '',
    wl: params.get('shot') === 'filtered',
    sort: 'implied',
    sel: params.get('shot') === 'detail' ? (R.board[0] || {}).slug : null,
  };

  function money(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
    return '$' + n;
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function pct(v) {
    if (v === null || v === undefined) return '<span>—</span>';
    var cls = v > 0 ? 'pos' : v < 0 ? 'neg' : '';
    return '<span class="' + cls + '">' + (v > 0 ? '+' : '') + v.toFixed(1) + '%</span>';
  }
  function age(v) {
    if (v === null || v === undefined) return '—';
    if (v >= 365) return (v / 365).toFixed(1) + 'y';
    return v + 'd';
  }
  function badge(v) {
    var cls = v === 'Long shot' ? 'Long' : v;
    return '<span class="badge b-' + cls + '">' + v + '</span>';
  }

  // Header counts and filter options.
  $('counts').innerHTML =
    '<span><b>' + R.board.length + '</b> pre-token ranked</span>' +
    '<span><b>' + R.counts.watchlist + '</b> on watchlist</span>' +
    '<span><b>' + R.live.length + '</b> already launched</span>' +
    '<span>snapshot <b>' + esc(R.as_of) + '</b></span>';
  $('asof').textContent = R.as_of;
  if (R.audit && $('audit')) {
    var A = R.audit;
    $('audit').innerHTML = '<b>Snapshot audit</b> · ' + A.snapshot_protocols + ' protocols accounted for: ' +
      '<b>' + A.ranked + '</b> ranked pre-token · <b>' + A.already_trading + '</b> already trading · ' +
      '<b>' + A.tokened_without_mcap + '</b> tokened deployments with no market cap of their own · ' +
      '<b>' + A.derivatives_flagged + '</b> wrapped / staked / bridged products discounted to the bottom and flagged Unlikely · ' +
      'watchlist <b>' + A.watchlist_covered + '/' + A.watchlist_total + '</b> covered · board self-check passed before this page was written';
  }
  var cats = {}, chains = {};
  R.board.forEach(function (r) {
    if (r.category) cats[r.category] = 1;
    r.chains.forEach(function (c) { chains[c] = 1; });
  });
  Object.keys(cats).sort().forEach(function (c) {
    $('cat').appendChild(new Option(c, c));
  });
  Object.keys(chains).sort().forEach(function (c) {
    $('chain').appendChild(new Option(c, c));
  });
  if (state.wl) $('wl').checked = true;

  function filtered() {
    var rows = R.board.filter(function (r) {
      if (state.wl && !r.on_watchlist) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (state.q) {
        var q = state.q.toLowerCase();
        if (r.name.toLowerCase().indexOf(q) < 0 && r.slug.indexOf(q) < 0) return false;
      }
      return true;
    });
    var key = state.sort;
    var val = function (r) {
      return key === 'tvl' ? r.tvl_usd : key === 'growth' ? (r.change_7d || 0)
        : key === 'age' ? (r.age_days === null ? -1 : r.age_days) : r.implied_value_usd;
    };
    rows.sort(function (a, b) { return val(b) - val(a) || a.slug.localeCompare(b.slug); });
    return rows;
  }

  function render() {
    var tbody = $('rows');
    var thead = document.querySelector('#board thead tr');
    var cols = $('cols');
    if (state.tab === 'live') {
      cols.innerHTML = '<col style="width:34px"><col><col style="width:132px"><col style="width:128px">' +
        '<col style="width:84px"><col style="width:62px"><col style="width:110px"><col style="width:92px">';
      thead.innerHTML = '<th>#</th><th>Protocol</th><th>Category</th><th>Chains</th>' +
        '<th>TVL</th><th>7d</th><th>Market cap</th><th>Signal</th>';
      $('controls').style.display = 'none';
      $('meta').textContent = 'Protocols whose token already trades, by market cap. Reference only: the market prices these, not the model.';
      tbody.innerHTML = R.live.map(function (r, i) {
        return '<tr data-slug="' + esc(r.slug) + '"><td>' + (i + 1) + '</td>' +
          '<td><span class="nm">' + esc(r.name) + '</span> <span class="sl">' + esc(r.slug) + '</span></td>' +
          '<td>' + esc(r.category || '—') + '</td><td>' + esc(r.chains.slice(0, 2).join(', ')) + '</td>' +
          '<td class="num">' + money(r.tvl_usd) + '</td><td class="num">' + pct(r.change_7d) + '</td>' +
          '<td class="num">' + money(r.mcap_usd) + '</td><td>' + badge('Unlikely') + '</td></tr>';
      }).join('');
      $('more').textContent = R.live.length + ' live-token protocols · market caps from the same snapshot';
      $('detail').innerHTML = '<p class="empty">These protocols already trade. The radar ranks what has not launched yet — switch back to the pre-token board.</p>';
      return;
    }
    cols.innerHTML = '<col style="width:34px"><col><col style="width:132px"><col style="width:120px">' +
      '<col style="width:84px"><col style="width:68px"><col style="width:56px"><col style="width:112px"><col style="width:92px">';
    thead.innerHTML = '<th data-sort="rank">#</th><th>Protocol</th><th>Category</th><th>Chains</th>' +
      '<th data-sort="tvl">TVL</th><th data-sort="growth">7d</th><th data-sort="age">Age</th>' +
      '<th data-sort="implied">Implied value</th><th>Signal</th>';
    $('controls').style.display = 'flex';
    var rows = filtered();
    $('meta').textContent = 'Ranked by implied value — TVL × category multiple × launchability × growth × maturity × reach. Click a row for its model breakdown and farm plan.';
    var shown = rows.slice(0, 100);
    tbody.innerHTML = shown.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (state.sel === r.slug ? 'sel' : '') + '">' +
        '<td>' + r.rank + '</td>' +
        '<td><span class="nm">' + esc(r.name) + '</span> <span class="sl">' + esc(r.slug) + '</span>' +
        (r.on_watchlist ? '<span class="wl">★ watchlist</span>' : '') + '</td>' +
        '<td>' + esc(r.category || '—') + '</td><td>' + esc(r.chains.slice(0, 2).join(', ')) + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td><td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + age(r.age_days) + '</td>' +
        '<td class="num"><b>' + money(r.implied_value_usd) + '</b></td><td>' + badge(r.verdict) + '</td></tr>';
    }).join('');
    $('more').textContent = 'Showing ' + shown.length + ' of ' + rows.length + ' matching rows · ' + R.board.length + ' pre-token protocols in the full board (board.json)';
    renderDetail();
  }

  function factorRow(label, value, max) {
    var w = Math.max(4, Math.min(100, (value / max) * 100));
    return '<div class="f"><span>' + label + '</span><span class="bar"><i style="width:' + w.toFixed(0) + '%"></i></span>' +
      '<span class="v">' + value.toFixed(2) + '×</span></div>';
  }

  function renderDetail() {
    var box = $('detail');
    var r = null;
    if (state.sel) {
      for (var i = 0; i < R.board.length; i++) if (R.board[i].slug === state.sel) { r = R.board[i]; break; }
    }
    if (!r) {
      box.innerHTML = '<p class="empty">Click a row to see its model breakdown and farm plan — what the radar thinks the launch could be worth, and the concrete steps to farm it.</p>';
      return;
    }
    var html = '<h2>' + esc(r.name) + '</h2><p class="slug">' + esc(r.slug) + ' · rank #' + r.rank + ' · ' + badge(r.verdict) + '</p>';
    if (r.launch_reason) html += '<p class="note">' + esc(r.launch_reason) + '.</p>';
    html += '<div class="kv">' +
      '<div><label>Implied value</label><b>' + money(r.implied_value_usd) + '</b></div>' +
      '<div><label>TVL</label><b>' + money(r.tvl_usd) + '</b></div>' +
      '<div><label>7-day change</label><b>' + (r.change_7d === null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</b></div>' +
      '<div><label>Age</label><b>' + age(r.age_days) + '</b></div></div>';
    html += '<h3>Model breakdown · radar-2</h3><div class="factors">' +
      factorRow('Category ' + esc(r.category || '—'), r.category_multiple, 0.35) +
      factorRow('Launchability', r.launchability, 1) +
      factorRow('Growth', r.growth_mult, 1.6) +
      factorRow('Maturity', r.maturity_mult, 1.2) +
      factorRow('Reach (' + r.chains.length + ' chains)', r.chain_mult, 1.06) +
      '</div>';
    html += '<p class="slug">TVL ' + money(r.tvl_usd) + ' × ' + r.category_multiple.toFixed(2) +
      ' × ' + r.launchability.toFixed(2) + ' × ' + r.growth_mult.toFixed(2) +
      ' × ' + r.maturity_mult.toFixed(2) + ' × ' + r.chain_mult.toFixed(2) +
      ' = ' + money(r.implied_value_usd) + ' implied.</p>';
    html += '<h3>Farm plan</h3><ol>' + r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
    box.innerHTML = html;
  }

  // Events.
  document.querySelector('#tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]');
    if (!b) return;
    state.tab = b.getAttribute('data-tab');
    document.querySelectorAll('#tabs button').forEach(function (x) { x.classList.toggle('active', x === b); });
    render();
  });
  document.querySelector('#board thead').addEventListener('click', function (e) {
    var th = e.target.closest('th[data-sort]');
    if (!th) return;
    state.sort = th.getAttribute('data-sort');
    $('sort').value = state.sort === 'rank' ? 'implied' : state.sort;
    render();
  });
  $('rows').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-slug]');
    if (!tr) return;
    state.sel = tr.getAttribute('data-slug');
    render();
  });
  $('q').addEventListener('input', function () { state.q = $('q').value.trim(); render(); });
  $('cat').addEventListener('change', function () { state.cat = $('cat').value; render(); });
  $('chain').addEventListener('change', function () { state.chain = $('chain').value; render(); });
  $('wl').addEventListener('change', function () { state.wl = $('wl').checked; render(); });
  $('sort').addEventListener('change', function () { state.sort = $('sort').value; render(); });

  render();
})();
