(() => {
  const STORAGE_KEY = 'pomodoro-settings-v1';
  const MODES = {
    work: { label: '作業中', cls: 'mode-work' },
    short: { label: '短い休憩', cls: 'mode-short' },
    long: { label: '長い休憩', cls: 'mode-long' },
  };

  const defaults = { workMin: 25, shortMin: 5, longMin: 15, cycleCount: 4 };
  let settings = loadSettings();

  let mode = 'work';
  let remaining = settings.workMin * 60;
  let timerId = null;
  let running = false;
  let workSessionsDone = 0;

  const el = {
    display: document.getElementById('display'),
    modeLabel: document.getElementById('mode-label'),
    sessionCount: document.getElementById('session-count'),
    sessionTotal: document.getElementById('session-total'),
    start: document.getElementById('start'),
    pause: document.getElementById('pause'),
    skip: document.getElementById('skip'),
    reset: document.getElementById('reset'),
    workMin: document.getElementById('work-min'),
    shortMin: document.getElementById('short-min'),
    longMin: document.getElementById('long-min'),
    cycleCount: document.getElementById('cycle-count'),
    apply: document.getElementById('apply-settings'),
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaults };
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return { ...defaults };
    }
  }

  function saveSettings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
  }

  function format(s) {
    const m = Math.floor(s / 60), r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function modeDuration(m) {
    if (m === 'work') return settings.workMin * 60;
    if (m === 'short') return settings.shortMin * 60;
    return settings.longMin * 60;
  }

  function applyModeClass() {
    document.body.classList.remove('mode-work', 'mode-short', 'mode-long');
    document.body.classList.add(MODES[mode].cls);
    el.modeLabel.textContent = MODES[mode].label;
  }

  function render() {
    el.display.textContent = format(remaining);
    document.title = `${format(remaining)} - ${MODES[mode].label}`;
    el.sessionCount.textContent = String(Math.min(workSessionsDone + (mode === 'work' ? 1 : 0), settings.cycleCount));
    el.sessionTotal.textContent = String(settings.cycleCount);
  }

  function setMode(next) {
    mode = next;
    remaining = modeDuration(next);
    applyModeClass();
    render();
  }

  function alarm() {
    document.body.classList.add('alarm');
    setTimeout(() => document.body.classList.remove('alarm'), 2400);
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.4);
      o.start();
      setTimeout(() => { o.stop(); ctx.close(); }, 1500);
    } catch {}
    if ('Notification' in window && Notification.permission === 'granted') {
      const body = mode === 'work' ? 'お疲れ様でした！休憩時間です。' : '休憩終了。次の作業を始めましょう。';
      try { new Notification('ポモドーロ・タイマー', { body }); } catch {}
    }
  }

  function advanceMode() {
    if (mode === 'work') {
      workSessionsDone += 1;
      if (workSessionsDone >= settings.cycleCount) {
        workSessionsDone = 0;
        setMode('long');
      } else {
        setMode('short');
      }
    } else {
      setMode('work');
    }
  }

  function tick() {
    remaining -= 1;
    render();
    if (remaining <= 0) {
      clearInterval(timerId);
      running = false;
      alarm();
      advanceMode();
    }
  }

  function start() {
    if (running) return;
    if (remaining <= 0) remaining = modeDuration(mode);
    running = true;
    timerId = setInterval(tick, 1000);
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }

  function pause() {
    clearInterval(timerId);
    running = false;
  }

  function reset() {
    pause();
    workSessionsDone = 0;
    setMode('work');
  }

  function skip() {
    pause();
    advanceMode();
  }

  function applySettings() {
    const w = parseInt(el.workMin.value, 10);
    const s = parseInt(el.shortMin.value, 10);
    const l = parseInt(el.longMin.value, 10);
    const c = parseInt(el.cycleCount.value, 10);
    if ([w, s, l, c].some(v => !Number.isFinite(v) || v < 1)) return;
    settings = { workMin: w, shortMin: s, longMin: l, cycleCount: c };
    saveSettings();
    pause();
    workSessionsDone = 0;
    setMode('work');
  }

  function loadInputsFromSettings() {
    el.workMin.value = settings.workMin;
    el.shortMin.value = settings.shortMin;
    el.longMin.value = settings.longMin;
    el.cycleCount.value = settings.cycleCount;
  }

  el.start.addEventListener('click', start);
  el.pause.addEventListener('click', pause);
  el.reset.addEventListener('click', reset);
  el.skip.addEventListener('click', skip);
  el.apply.addEventListener('click', applySettings);

  loadInputsFromSettings();
  applyModeClass();
  render();
})();
