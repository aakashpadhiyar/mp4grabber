// The long scene. `scene(p)` is what the board shows at scroll position p (0 to 1) and nothing else,
// so scrolling back plays it backwards. Checked by test/site.test.mjs.
(() => {
  const VIDEO = 48, AUDIO = 24, COLS = 8, FAILED = 17;
  const clamp = v => Math.min(1, Math.max(0, v));
  const span = (p, from, to) => clamp((p - from) / (to - from));
  const smooth = t => t * t * (3 - 2 * t);

  // Parts arrive out of order: a fixed shuffle, the same on every visit.
  const order = (() => {
    const list = Array.from({ length: VIDEO + AUDIO }, (_, i) => i);
    let seed = 7;
    for (let i = list.length - 1; i > 0; i--) {
      seed = (seed * 48271) % 2147483647;
      const j = seed % (i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    const rank = [];
    list.forEach((tile, n) => (rank[tile] = n));
    return rank;
  })();

  function scene(p) {
    const tiles = order.map((rank, i) => {
      const start = 0.2 + (rank / order.length) * 0.3;
      const fill = span(p, start, start + 0.06);
      let state = fill === 0 ? 'wait' : fill < 1 ? 'get' : 'enc';
      // Decryption sweeps the board in reading order.
      if (state === 'enc' && p >= 0.54 + (i / order.length) * 0.14) state = 'ok';
      // One part fails, is asked for again, and arrives.
      if (i === FAILED && p >= start + 0.03 && p < 0.52) return { state: 'fail', fill: 0 };
      return { state, fill: state === 'wait' ? 0 : fill };
    });
    const busy = tiles.some(t => t.state === 'get' || t.state === 'fail');
    return {
      beat: p < 0.2 ? 0 : p < 0.54 ? 1 : p < 0.72 ? 2 : 3,
      appear: span(p, 0.01, 0.17),
      tiles,
      connections: busy ? 4 + Math.round(8 * span(p, 0.21, 0.4)) : 0,
      join: smooth(span(p, 0.74, 0.9)),
      file: smooth(span(p, 0.9, 0.97)),
    };
  }

  if (typeof module !== 'undefined') return void (module.exports = { scene, VIDEO, AUDIO, FAILED });

  // ---- drawing it ----
  const $ = id => document.getElementById(id);
  const how = $('how'), board = $('board'), field = $('field'), beats = [...$('beats').children], bars = [...$('beatbar').children];
  const pad = n => String(n).padStart(3, '0');
  const cells = Array.from({ length: VIDEO + AUDIO }, (_, i) => {
    const el = document.createElement('div');
    el.className = i < VIDEO ? 'tile' : 'tile audio';
    el.append(document.createElement('span'));
    field.append(el);
    return el;
  });
  $('lamps').append(...Array.from({ length: 12 }, () => document.createElement('i')));
  const lamps = [...$('lamps').children];

  // Two homes per tile: its place in the grid of parts, and its place in the finished track.
  let grid = [], strip = [];
  function measure() {
    const W = field.clientWidth, H = field.clientHeight;
    const gap = W > 500 ? 6 : 4;
    const rows = VIDEO / COLS, audioRows = Math.ceil(AUDIO / COLS / 2), breathe = gap * 3;
    const w = (W - gap * (COLS - 1)) / COLS;
    // Audio parts are half as tall and sit twelve to a row.
    const h = (H - breathe - gap * (rows + audioRows - 2)) / (rows + audioRows / 2);
    const aw = (W - gap * 11) / 12, ah = h / 2, top = rows * (h + gap) - gap + breathe;
    const th = Math.min(90, H * 0.22), mid = H / 2;
    grid = cells.map((_, i) => i < VIDEO
      ? [(i % COLS) * (w + gap), Math.floor(i / COLS) * (h + gap), w, h]
      : [((i - VIDEO) % 12) * (aw + gap), top + Math.floor((i - VIDEO) / 12) * (ah + gap), aw, ah]);
    strip = cells.map((_, i) => i < VIDEO
      ? [(i * W) / VIDEO, mid - th * 0.75, W / VIDEO, th]
      : [((i - VIDEO) * W) / AUDIO, mid + th * 0.25, W / AUDIO, th / 2]);
    cells.forEach((el, i) => Object.assign(el.style, { width: `${grid[i][2]}px`, height: `${grid[i][3]}px` }));
  }

  let shownBeat = -1;
  function draw(p) {
    const s = scene(p);
    let latest = null;
    cells.forEach((el, i) => {
      const t = s.tiles[i];
      const [x, y, w, h] = grid[i], [sx, sy, sw, sh] = strip[i];
      // Joining: every row first squeezes into its own slice (a staircase), then the slices drop into
      // one track. Their x ranges never overlap, so no part ever crosses another.
      const jx = smooth(clamp(s.join * 2)), jy = smooth(clamp(s.join * 2 - 1));
      const arrive = clamp(s.appear * 2.2 - (i / cells.length) * 1.2);
      const nx = x + (sx - x) * jx, ny = y + (sy - y) * jy + (1 - smooth(arrive)) * 40;
      // The extra half pixel hides hairline seams between finished parts.
      el.style.transform = `translate(${nx}px, ${ny}px) scale(${1 + ((sw + jy * 0.6) / w - 1) * jx}, ${1 + (sh / h - 1) * jy})`;
      el.style.opacity = arrive;
      el.style.setProperty('--f', t.fill);
      const cls = `tile${i < VIDEO ? '' : ' audio'} ${t.state}`;
      if (el.className !== cls) el.className = cls;
      const label = t.state === 'fail' ? '503' : pad(i < VIDEO ? i : i - VIDEO);
      if (el.firstChild.textContent !== label) el.firstChild.textContent = label;
      if (t.state === 'get' && (!latest || t.fill < latest.fill)) latest = { i, fill: t.fill };
    });
    board.classList.toggle('joined', s.join > 0.05);
    board.style.setProperty('--file', s.file);
    lamps.forEach((l, i) => l.classList.toggle('on', i < s.connections));
    $('conn').textContent = `${s.connections} connections`;
    $('conn').parentElement.style.visibility = s.connections ? '' : 'hidden';
    $('now').textContent = s.beat === 0 ? 'master.m3u8'
      : s.beat === 1 ? (latest ? (latest.i < VIDEO ? `1080p/seg_${pad(latest.i)}.ts` : `audio_en/seg_${pad(latest.i - VIDEO)}.aac`) : 'all parts received')
      : s.beat === 2 ? 'decrypting with the stream’s key'
      : s.file > 0.5 ? 'saved' : 'joining audio and video';
    if (s.beat !== shownBeat) {
      shownBeat = s.beat;
      beats.forEach((b, i) => b.classList.toggle('on', i === s.beat));
    }
    const edges = [0, 0.2, 0.54, 0.72, 0.97];
    bars.forEach((b, i) => b.style.setProperty('--f', span(p, edges[i], edges[i + 1])));
  }

  const moving = document.documentElement.classList.contains('moves');
  let queued = false;
  function frame() {
    queued = false;
    if (!moving) return draw(1); // reduced motion: the finished file, with every step listed beside it
    const box = how.getBoundingClientRect();
    const travel = box.height - $('pin').offsetHeight;
    draw(clamp((64 - box.top) / travel));
  }
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  new ResizeObserver(() => { measure(); request(); }).observe(field);
  if (moving) addEventListener('scroll', request, { passive: true });
  measure();
  frame();
})();
