// The page's bar, the sample video and the replica of the add-on's panel. Nothing here touches the network.
(() => {
  const $ = id => document.getElementById(id);
  const moving = document.documentElement.classList.contains('moves');

  // ---- how far down the page ----
  const strip = $('readstrip');
  strip.append(...Array.from({ length: 48 }, () => document.createElement('i')));
  const installs = [...document.querySelectorAll('.install li')];
  function onScroll() {
    const read = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const at = Math.floor(read * 48);
    [...strip.children].forEach((c, i) => (c.className = i < at || read > 0.995 ? 'ok' : i === at ? 'get' : ''));
    // The three install steps fill one after another as they come into view.
    installs.forEach((li, i) => {
      const seen = (innerHeight - li.getBoundingClientRect().top) / (innerHeight * 0.35);
      li.style.setProperty('--f', Math.min(1, Math.max(0, seen - i * 0.45)));
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  // ---- sample video: a film countdown, drawn here ----
  const reel = $('reel'), ctx = reel.getContext('2d');
  function leader(g, w, h, t) {
    const cx = w / 2, cy = h / 2, r = h * 0.38, turn = t % 1;
    g.fillStyle = '#8d8a80';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#6f6c63';
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, Math.hypot(w, h), -Math.PI / 2, -Math.PI / 2 + turn * Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1c1b18';
    g.lineWidth = h / 200;
    g.beginPath();
    g.moveTo(0, cy); g.lineTo(w, cy); g.moveTo(cx, 0); g.lineTo(cx, h);
    g.stroke();
    g.strokeStyle = '#f4f2ea';
    g.lineWidth = h / 90;
    for (const k of [1, 0.82]) { g.beginPath(); g.arc(cx, cy, r * k, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#141310';
    g.font = `800 ${h * 0.46}px Archivo, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(8 - (Math.floor(t) % 7)), cx, cy + h * 0.02);
  }
  leader($('thumb').getContext('2d'), 256, 144, 0.62);

  const play = $('play');
  let playing = moving, visible = true, clock = 0.62, last = 0, raf = 0;
  const tick = now => {
    clock += Math.min(0.05, (now - last) / 1000);
    last = now;
    leader(ctx, reel.width, reel.height, clock);
    raf = requestAnimationFrame(tick);
  };
  function sync() {
    cancelAnimationFrame(raf);
    play.classList.toggle('paused', !playing);
    play.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} the sample video`);
    if (playing && visible) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  play.onclick = () => { playing = !playing; sync(); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(reel);
  leader(ctx, reel.width, reel.height, clock);
  document.fonts.ready.then(() => leader(ctx, reel.width, reel.height, clock));
  sync();

  // ---- opening: requests arrive, the toolbar counts one, the panel drops ----
  const browser = $('browser'), tool = $('tool');
  const setOpen = open => {
    browser.classList.toggle('open', open);
    tool.setAttribute('aria-expanded', open);
  };
  const lines = [...$('netlog').children];
  let opening = [];
  if (moving) {
    opening = [
      ...lines.map((li, i) => setTimeout(() => li.classList.add('in'), 250 + i * 190)),
      setTimeout(() => browser.classList.add('found'), 850),
      setTimeout(() => setOpen(true), 1150),
    ];
  } else {
    browser.classList.add('found');
    setOpen(true);
  }
  tool.onclick = () => {
    opening.forEach(clearTimeout); // the visitor has taken over
    lines.forEach(li => li.classList.add('in'));
    browser.classList.add('found');
    setOpen(!browser.classList.contains('open'));
  };

  // ---- the panel ----
  const QUALITY = { 1080: [254e6, 120], 720: [131e6, 120], 480: [68e6, 120], audio: [9.6e6, 100] };
  const quality = $('quality'), audio = $('audio'), name = $('name');
  const mb = n => `${(n / 1e6).toFixed(1)} MB`;
  const fileName = () => `${name.value.replace(/[<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').trim() || 'video'}.${quality.value === 'audio' ? 'm4a' : 'mp4'}`;
  const history = [];
  let timer = 0;

  const describe = () => {
    $('info').textContent = `about ${mb(QUALITY[quality.value][0])}  ·  cdn.example.org`;
    audio.hidden = quality.value === 'audio';
  };

  // The same three states the add-on has: running, done, cancelled.
  function paint(state, text, value) {
    $('job').hidden = state === 'idle';
    $('actions').hidden = state === 'running';
    $('bar').hidden = state !== 'running';
    if (value === null) $('bar').removeAttribute('value');
    else if (value !== undefined) $('bar').value = value;
    if ($('jtext').textContent !== text) $('jtext').textContent = text;
    $('jbtn').textContent = { running: 'Cancel', done: 'Show', cancelled: 'Retry' }[state] ?? '';
    $('jbtn').dataset.state = state;
  }

  function save() {
    clearInterval(timer);
    const [bytes, total] = QUALITY[quality.value];
    const started = Date.now(), joinAt = 7000, saveAt = 8300, doneAt = 9000;
    paint('running', 'Reading the stream…', null);
    timer = setInterval(() => {
      const t = Date.now() - started - 500;
      if (t < 0) return;
      if (t < joinAt) {
        // Slow at first, then quicker as connections are added.
        const x = t / joinAt, f = x * x * (1.6 - 0.6 * x);
        const done = Math.floor(f * total);
        const left = Math.ceil((joinAt - t) / 1000);
        const rate = (bytes * f) / Math.max(t / 1000, 0.3) / 1e6;
        paint('running', [`Downloading`, `${done}/${total}`, mb(bytes * f), `${rate.toFixed(1)} MB/s`, left > 5 && `0:${String(left).padStart(2, '0')} left`].filter(Boolean).join('  ·  '), f);
      } else if (t < saveAt) {
        paint('running', quality.value === 'audio' ? 'Converting to MP4…' : 'Joining audio and video…', null);
      } else if (t < doneAt) {
        paint('running', 'Saving…', null);
      } else {
        clearInterval(timer);
        history.unshift({ name: fileName(), size: mb(bytes) });
        paint('done', `Saved ${mb(bytes)}`);
      }
    }, 120);
  }

  $('save').onclick = save;
  $('jbtn').onclick = () => {
    const state = $('jbtn').dataset.state;
    if (state === 'running') { clearInterval(timer); paint('cancelled', 'Cancelled'); }
    else if (state === 'cancelled') save();
    else show('history');
  };
  quality.onchange = audio.onchange = () => { clearInterval(timer); paint('idle', ''); describe(); };

  const source = () => `https://cdn.example.org/reel/${quality.value === 'audio' ? `audio_${audio.value === 'Hindi' ? 'hi' : 'en'}` : `${quality.value}p`}/index.m3u8`;
  const more = $('more');
  for (const b of more.querySelectorAll('[data-copy]')) {
    b.onclick = async () => {
      const label = b.textContent;
      const sh = s => `'${s.replaceAll("'", `'\\''`)}'`;
      const text = b.dataset.copy === 'url' ? source()
        : `ffmpeg -referer 'https://example.org/talks/test-reel' -i ${sh(source())} -c copy ${sh(fileName())}`;
      try {
        await navigator.clipboard.writeText(text);
        b.textContent = 'Copied';
      } catch {
        b.textContent = 'Clipboard is blocked';
      }
      setTimeout(() => { b.textContent = label; more.open = false; }, 900);
    };
  }
  document.addEventListener('click', e => { if (!more.contains(e.target)) more.open = false; });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && more.open) { more.open = false; more.querySelector('summary').focus(); }
  });

  let view = 'media';
  function show(next) {
    view = next;
    for (const id of ['media', 'history', 'settings']) $(`v-${id}`).hidden = id !== view;
    $('b-history').textContent = view === 'history' ? 'Back' : 'History';
    $('b-settings').textContent = view === 'settings' ? 'Back' : 'Settings';
    if (view !== 'history') return;
    $('history-empty').hidden = history.length > 0;
    $('history').replaceChildren(...history.map(f => {
      const li = document.createElement('li'), meta = document.createElement('small');
      meta.textContent = `${f.size}  ·  cdn.example.org`;
      li.append(f.name, meta);
      return li;
    }));
  }
  $('b-history').onclick = () => show(view === 'history' ? 'media' : 'history');
  $('b-settings').onclick = () => show(view === 'settings' ? 'media' : 'settings');
  $('theme').onchange = e => ($('panel').dataset.theme = e.target.value);
  $('pref').onchange = e => { quality.value = e.target.value; quality.onchange(); };
  describe();
})();
