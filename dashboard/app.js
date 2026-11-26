(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = globalThis.LaunchlensData;
  const model = globalThis.LaunchlensModel;
  if (!data || !Array.isArray(data.rows) || !model || data.schema !== 'launchlens/v1') {
    $('results').textContent = 'Generated snapshot not found. Run main.ts and open the generated dashboard/index.html.';
    return;
  }
  const { rows } = data;
  const rowBySlug = new Map(rows.map(row => [row.slug, row]));
  const indexedText = new Map(rows.map(r => [r.slug, [r.name, r.symbol, r.slug].join(' ').toLowerCase()]));
  const state = { lens: 'candidate', key: 'implied_value_usd', dir: -1, page: 0 };
  const pageSize = 8;
  const dialog = $('dialog'), detail = $('detail');
  const filters = ['query', 'category', 'chain', 'scope'].map($);
  const labels = { candidate: 'Candidate', all: 'All ranked', recorded: 'Token recorded', reference: 'Reference only' };
  const counts = { all: rows.length, candidate: 0, recorded: 0, reference: 0 };
  for (const row of rows) counts[row.status]++;
  const count = new Intl.NumberFormat('en-US');
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const short = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
  const pct = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  const money = n => n == null ? '—' : '$' + short.format(n);
  const exact = n => n == null ? 'Not reported' : usd.format(n);
  const dots = ['candidate', 'recorded', 'reference'];

  function el(tag, cls, content) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content != null) node.textContent = content;
    return node;
  }
  function append(parent, ...children) {
    parent.append(...children);
    return parent;
  }
  function option(value, text) {
    const item = el('option', '', text);
    item.value = value;
    return item;
  }
  function displayDate(date) {
    return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(date + 'T00:00:00Z')).toUpperCase();
  }
  const dateLabel = displayDate(data.as_of);
  $('snapshot-date').textContent = dateLabel;
  $('universe').textContent = count.format(data.universe_count) + ' tracked';
  $('floor-label').textContent = money(data.floor_usd) + ' watchlist floor';
  $('early-count').textContent = count.format(rows.filter(r => r.status === 'candidate' && r.below_floor).length);
  const lensButtons = [...document.querySelectorAll('[data-lens]')];
  for (const b of lensButtons) b.lastElementChild.textContent = count.format(counts[b.dataset.lens]);
  for (const category of [...new Set(rows.map(r => r.category || 'Unclassified'))].sort(model.cmp)) {
    $('category').append(option(category, category));
  }
  for (const chain of [...new Set(rows.flatMap(r => r.chains))].sort(model.cmp)) {
    $('chain').append(option(chain, chain));
  }

  function coverage() {
    const host = $('coverage');
    const tally = rows.filter(r => r.watch).length;
    const top = append(el('div', 'watch-metric'), el('strong', '', tally + '/' + data.watchlist_count), el('span', '', 'watchlist covered'));
    const stripe = el('div', 'stripe');
    stripe.setAttribute('aria-hidden', 'true');
    const legend = el('div', 'legend');
    for (const status of dots) {
      const block = el('span', status);
      block.style.flexGrow = String(counts[status]);
      stripe.append(block);
      legend.append(append(el('div', 'legend-line'),
        append(el('span'), el('i', 'status-dot ' + status), document.createTextNode(labels[status])),
        el('strong', '', count.format(counts[status]))));
    }
    host.replaceChildren(top, stripe, legend);
  }

  function match(row, query, category, chain, scope) {
    if (state.lens !== 'all' && state.lens !== row.status) return false;
    if (query && !indexedText.get(row.slug).includes(query)) return false;
    if (category && category !== (row.category || 'Unclassified')) return false;
    if (chain && !row.chains.includes(chain)) return false;
    if (scope === 'early') return row.below_floor;
    if (scope === 'floor') return !row.below_floor;
    if (scope === 'watch') return row.watch;
    if (scope === 'small') return row.tvl_usd < 20e6;
    if (scope === 'large') return row.tvl_usd >= 100e6;
    return true;
  }

  function renderRow(r) {
    const tr = el('tr');
    const rank = el('td', 'rank mono', '#' + r.rank);
    const proto = el('td', 'protocol');
    const button = el('button', 'protocol-button');
    button.type = 'button';
    button.dataset.slug = r.slug;
    button.setAttribute('aria-haspopup', 'dialog');
    const leading = el('span', 'monogram ' + r.status, Array.from(r.name.trim()).slice(0, 2).join('').toUpperCase());
    leading.setAttribute('aria-hidden', 'true');
    const title = append(el('span', 'proto-title'), el('strong', '', r.name));
    if (r.symbol) title.append(el('span', 'ticker mono', r.symbol));
    const subtitle = append(el('span', 'proto-sub'), el('span', '', r.category || 'Unclassified'));
    if (r.watch) subtitle.append(el('span', 'row-tag watch', 'Watchlist'));
    else if (r.below_floor && r.status === 'candidate') subtitle.append(el('span', 'row-tag early', 'Below floor'));
    if (state.lens === 'all') subtitle.append(el('span', 'row-tag ' + r.status, labels[r.status]));
    else if (r.plan.mode === 'Read-only research') subtitle.append(el('span', 'row-tag early', 'Read-only'));
    button.append(leading, append(el('span', 'proto-copy'), title, subtitle));
    proto.append(button);
    const selected = $('chain').value;
    const chainText = selected && r.chains.includes(selected) ? selected : (r.chains[0] || '—');
    const chain = append(el('td', 'chain-col chain'), el('span', 'chain-name', chainText));
    if (r.chains.length > 1) chain.append(el('span', 'extra mono', '+' + (r.chains.length - 1)));
    const tvl = el('td', 'num mono tvl-col', money(r.tvl_usd));
    tvl.title = exact(r.tvl_usd);
    const change = r.change_7d === null ? '—' : pct.format(r.change_7d) + '%';
    const delta = el('td', 'num mono move-col ' + (r.change_7d < 0 ? 'negative' : r.change_7d > 0 ? 'mint' : ''), change);
    if (r.change_7d != null) delta.title = r.change_7d + '% from snapshot';
    const value = el('td', 'num mono value-col', money(r.implied_value_usd));
    value.title = exact(r.implied_value_usd) + ' model estimate';
    return append(tr, rank, proto, chain, tvl, delta, value);
  }

  function render() {
    const [query, category, chain, scope] = filters.map(field => field.value);
    const found = rows.filter(r => match(r, query.toLowerCase().trim(), category, chain, scope));
    const { key, dir } = state;
    found.sort((a, b) => {
      const x = a[key], y = b[key];
      if (x == null || y == null) return Number(x == null) - Number(y == null) || a.rank - b.rank;
      return (key === 'name' ? model.cmp(x.toLowerCase(), y.toLowerCase()) : x - y) * dir || a.rank - b.rank;
    });
    const pages = Math.max(1, Math.ceil(found.length / pageSize));
    state.page = Math.max(0, Math.min(state.page, pages - 1));
    const first = state.page * pageSize;
    $('rows').replaceChildren(...found.slice(first, first + pageSize).map(renderRow));
    $('results').textContent = found.length
      ? (first + 1) + '–' + Math.min(first + pageSize, found.length) + ' of ' + count.format(found.length) + ' protocols'
      : '0 protocols';
    $('selection').textContent = [
      category, chain, scope ? $('scope').selectedOptions[0].textContent : '',
      !category && !chain && !scope ? 'Global rank retained' : ''
    ].filter(Boolean).join(' / ');
    $('empty').hidden = Boolean(found.length);
    $('pages').textContent = 'Page ' + (state.page + 1) + ' of ' + pages;
    $('prev').disabled = state.page <= 0;
    $('next').disabled = state.page >= pages - 1;
    for (const b of lensButtons) b.setAttribute('aria-pressed', String(state.lens === b.dataset.lens));
    for (const th of document.querySelectorAll('th[data-key]')) {
      const active = key === th.dataset.key;
      if (active) th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    }
  }

  function reset() {
    filters.forEach(field => { field.value = ''; });
    Object.assign(state, { lens: 'candidate', key: 'implied_value_usd', dir: -1, page: 0 });
    render();
  }

  let returnFocus;
  function show(trigger, body) {
    returnFocus = trigger;
    detail.replaceChildren(body);
    dialog.showModal();
    dialog.scrollTop = 0;
    $('close').focus();
  }

  function detailHead(kicker, name, description) {
    const h = el('h2', '', name);
    h.id = 'detail-title';
    return append(el('div', 'detail-head'), el('div', 'eyebrow mint', kicker), h, el('p', '', description));
  }
  function metric(title, value, caption) {
    return append(el('div', 'detail-metric'), el('span', 'eyebrow', title), el('strong', 'mono', value), el('small', '', caption));
  }
  function entry(list, term, value) {
    list.append(el('dt', '', term), el('dd', '', value));
  }

  function valuationPanel(row) {
    const base = model.evaluate(row);
    const low = model.evaluate(row, 'low'), high = model.evaluate(row, 'high');
    const panel = append(el('section', 'detail-panel'), el('div', 'eyebrow', '01 / MODEL TRACE'), el('h3', '', 'How the value builds'));
    const toggles = el('div', 'scenario-buttons');
    toggles.setAttribute('role', 'group');
    toggles.setAttribute('aria-label', 'Valuation scenario');
    const output = el('div', 'waterfall');
    const readout = el('p', 'scenario-readout mono');
    readout.setAttribute('role', 'status');
    const explanation = el('p', 'fine', 'Sensitivity only. These cases vary the peer multiple, not the snapshot or board rank.');
    panel.append(toggles, readout, output, explanation);
    function display(scenario) {
      const v = model.evaluate(row, scenario);
      const stages = [
        ['TVL × ' + v.ratio.toFixed(3) + '× peer', v.anchor],
        ['7D signal × ' + v.momentum.toFixed(3), v.afterMomentum],
        ['Tracking age × ' + v.maturity.toFixed(3), v.afterMaturity],
        [v.scope === 1 ? 'Model estimate' : 'Reference scope × ' + v.scope.toFixed(2), v.value]
      ];
      const max = Math.max(1, ...stages.map(s => s[1]));
      readout.textContent = (scenario === 'base' ? 'Base' : scenario === 'low' ? 'Conservative' : 'Expansive') + ' / ' + exact(v.value);
      output.replaceChildren(...stages.map(([label, value]) => {
        const bar = append(el('div', 'stage-rail'), el('span'));
        bar.setAttribute('aria-hidden', 'true');
        bar.firstChild.style.width = (value / max * 100) + '%';
        return append(el('div', 'stage'), append(el('div', 'stage-label'), el('span', '', label),
          el('strong', 'mono', exact(Math.round(value)))), bar);
      }));
      for (const b of toggles.children) b.setAttribute('aria-pressed', String(b.dataset.case === scenario));
    }
    for (const [scenario, label] of [['low', 'Low'], ['base', 'Base'], ['high', 'High']]) {
      const b = el('button', 'subtle', label);
      b.type = 'button';
      b.dataset.case = scenario;
      b.addEventListener('click', () => display(scenario));
      toggles.append(b);
    }
    display('base');
    const assumptions = append(el('div', 'assumption'), el('strong', '', row.peer.group + ' peer set'),
      el('span', '', row.peer.n + ' sector / ' + row.peer.broad_n + ' total comparable observations'),
      el('span', '', 'Sector weight ' + Math.round(row.peer.weight * 100) + '% · broad anchor ' + row.peer.fallback.toFixed(3) + '×'),
      el('span', '', 'Range ' + money(low.value) + ' – ' + money(high.value) + ' · base ' + base.ratio.toFixed(3) + '×'));
    panel.append(assumptions);
    return panel;
  }

  function planPanel(row) {
    const p = row.plan;
    const panel = append(el('section', 'detail-panel action-panel'), el('div', 'eyebrow amber', '02 / FIELD PLAN'),
      el('h3', '', p.title), el('p', 'plan-route', (p.chain || 'No chain recorded') + ' · ' + p.mode));
    const budget = el('dl', 'budget');
    entry(budget, 'Capital', p.capital);
    entry(budget, 'Fees', p.fee);
    entry(budget, 'Effort', p.time);
    const steps = el('ol', 'steps');
    for (const i of [0, 2, 3]) {
      const [lead, ...tail] = row.farm_steps[i].split(' — ');
      steps.append(append(el('li'), el('strong', '', lead), el('span', '', tail.join(' — '))));
    }
    panel.append(budget, steps, el('p', 'fine', 'Planning ranges only, not required minimums or live quotes. Capital can be lost. No eligibility is assumed.'));
    panel.append(p.doc ? append(el('div', 'source-link'), el('strong', '', 'Primary mechanics reference'), el('code', '', p.doc)) :
      el('p', 'fine', row.farm_steps[4]));
    return panel;
  }

  function showRow(row, trigger) {
    const body = el('div');
    const label = labels[row.status] + (row.watch ? ' / Watchlist' : row.below_floor ? ' / Below floor' : '');
    const intro = detailHead('PROTOCOL FILE / #' + row.rank + ' / ' + label.toUpperCase(), row.name, row.reason);
    const cards = append(el('div', 'detail-metrics'),
      metric('IMPLIED PROTOCOL VALUE', exact(row.implied_value_usd), 'Base model · not a token price'),
      metric('TOTAL VALUE LOCKED', exact(row.tvl_usd), 'Frozen on ' + data.as_of),
      metric('7D TVL CHANGE', row.change_7d == null ? 'Not reported' : pct.format(row.change_7d) + '%',
        row.age_days == null ? 'Tracking age not reported' : count.format(row.age_days) + ' days tracked'));
    const panes = append(el('div', 'detail-grid'), valuationPanel(row), planPanel(row));
    const fields = el('dl', 'fields');
    entry(fields, 'Snapshot slug', row.slug);
    entry(fields, 'Category', row.category || 'Not reported');
    entry(fields, 'Chains', row.chains.join(', ') || 'Not reported');
    entry(fields, 'Tracked since', row.listed_at || 'Not reported');
    entry(fields, 'Raw 7D change', row.change_7d == null ? 'Not reported (neutral)' : row.change_7d + '%');
    entry(fields, 'Token record', [row.symbol, row.gecko_id].filter(Boolean).join(' / ') || 'No ticker or identifier recorded');
    entry(fields, 'Token market cap', row.mcap_usd === -1 ? 'Unavailable (raw −1)' : exact(row.mcap_usd));
    entry(fields, 'Snapshot source', data.source);
    const facts = append(el('section', 'detail-panel fact-sheet'), el('div', 'eyebrow', '03 / FROZEN INPUTS'), el('h3', '', 'Source fields'), fields);
    show(trigger, append(body, intro, cards, panes, facts));
  }

  function methodology(trigger) {
    const root = append(el('div'), detailHead('MODEL NOTES / ' + dateLabel, 'What the radar measures',
      'A conditional estimate of protocol scale. Not a probability of launch, token price, airdrop, or instruction to transact.'));
    const notes = [
      ['01 / Classification', 'No ticker, CoinGecko ID or positive market cap in this cut is not proof of token absence. Structural leads are omitted unless on the watchlist. Parent metadata is unavailable.'],
      ['02 / Comparable anchor', 'Clip positive cap / TVL to 0.02–3× for recorded, non-structural sector peers with TVL ≥ $5M. Sector median gets n/(n+10) weight if n ≥ 3; balance to broad median (0.20× if fewer than five peers). Base multiple: 0.04–1.60×.'],
      ['03 / Snapshot factors', 'TVL × multiple × momentum × maturity × scope. Weekly % clips to ±40, then adds 0.00625 per point to 1. Age uses log(1+days), capped at 730 days: 0.82–1.20×. Nulls are neutral. Reference scope: 0.35×.'],
      ['04 / Range and ranking', 'Bounded peer quartile-to-median shifts; use broad peers in sparse groups or 0.60×/1.65× if scarce. Each missing input widens the range by 0.94×/1.06×. Not a confidence interval. Rank on rounded base dollars, ties by slug.']
    ];
    const grid = el('div', 'detail-grid');
    for (const [heading, copy] of notes) grid.append(append(el('section', 'detail-panel'), el('h3', '', heading), el('p', '', copy)));
    root.append(grid, append(el('div', 'detail-panel fact-sheet'), el('h3', '', 'Provenance'),
      el('p', '', data.source), el('code', '', 'SHA-256 ' + data.snapshot_sha256)));
    show(trigger, root);
  }

  for (const field of filters) field.addEventListener(field.id === 'query' ? 'input' : 'change', () => { state.page = 0; render(); });
  for (const button of lensButtons) button.addEventListener('click', () => { state.lens = button.dataset.lens; state.page = 0; render(); });
  for (const button of document.querySelectorAll('[data-sort]')) button.addEventListener('click', () => {
    const key = button.dataset.sort;
    state.dir = key === state.key ? -state.dir : (key === 'name' || key === 'rank' ? 1 : -1);
    state.key = key; state.page = 0; render();
  });
  $('rows').addEventListener('click', event => {
    const trigger = event.target.closest('[data-slug]');
    if (trigger) showRow(rowBySlug.get(trigger.dataset.slug), trigger);
  });
  $('prev').addEventListener('click', () => { state.page--; render(); if ($('prev').disabled) $('next').focus(); });
  $('next').addEventListener('click', () => { state.page++; render(); if ($('next').disabled) $('prev').focus(); });
  $('reset').addEventListener('click', reset);
  $('empty-reset').addEventListener('click', () => { reset(); $('query').focus(); });
  $('show-early').addEventListener('click', () => {
    reset(); $('scope').value = 'early'; render(); $('board-title').focus();
  });
  $('method').addEventListener('click', event => methodology(event.currentTarget));
  $('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { if (returnFocus?.isConnected) returnFocus.focus(); });
  coverage();
  render();
})();
