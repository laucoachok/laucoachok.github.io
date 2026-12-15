/* Mi Nueva Etapa - prototipo funcional local
   Sin backend. Datos guardados en este dispositivo (localStorage).
   La versión con cuentas/Supabase se conecta reemplazando la capa de storage. */
(() => {
  'use strict';

  const STORAGE_KEY = 'mne_v1';
  const AREAS = [
    { key: 'cuerpo', name: 'Cuerpo y energía', desc: 'Cómo te sentís en el cuerpo, el descanso y la energía del día.' },
    { key: 'vinculos', name: 'Vínculos', desc: 'Las personas que te sostienen y las que te pesan.' },
    { key: 'trabajo', name: 'Trabajo y proyecto', desc: 'Lo que hacés, cómo te sentís haciéndolo y hacia dónde va.' },
    { key: 'dinero', name: 'Dinero', desc: 'Orden, tranquilidad y control sobre tus finanzas.' },
    { key: 'casa', name: 'Casa y entorno', desc: 'El lugar donde vivís y cómo te sentís en tu espacio.' },
    { key: 'tiempo', name: 'Tiempo propio', desc: 'El tiempo para lo que te gusta, sin culpa.' }
  ];
  const STATES = [
    { key: 'me-sostiene', label: 'Me sostiene' },
    { key: 'en-cambio', label: 'Está en cambio' },
    { key: 'me-pesa', label: 'Me pesa' },
    { key: 'sin-responder', label: 'Prefiero no responder' }
  ];
  const NEEDS = {
    pausa: { label: 'Necesito una pausa', response: 'Está bien. Sesenta segundos pueden ser suficientes. Si querés, abrí una pausa breve acá abajo.' },
    foco: { label: 'Necesito foco', response: 'Un paso chico alcanza. Mirá tu paso de esta semana y elegí solo lo próximo.' },
    compania: { label: 'Necesito compañía', response: 'No hace falta resolver todo sola. Podés escribir en tu cuaderno o mandarle un mensaje a Lau.' },
    descanso: { label: 'Necesito descansar', response: 'Descansar también es una forma de cuidar. No hace falta aprovechar este momento para nada más.' }
  };
  const PASO_LABELS = { 'si': 'Sí', 'en-partes': 'En partes', 'todavia-no': 'Todavía no' };

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function fmtShort(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
  }
  function monthKey(iso) { return (iso || todayStr()).slice(0, 7); }
  function currentMonthKey() { return monthKey(todayStr()); }
  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      acceptedAt: null,
      areas: {},
      areasFirst: null,
      areasFirstDate: null,
      metas: [],
      checkins: [],
      notes: [],
      panelUnlocked: false
    };
  }
  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

  let state = load();
  // migration safety
  state.areas = state.areas || {};
  state.metas = state.metas || [];
  state.checkins = state.checkins || [];
  state.notes = state.notes || [];

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const qsa = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

  function show(id, on) { const el = $(id); if (el) el.classList.toggle('hidden', !on); }
  function setText(id, txt) { const el = $(id); if (el) el.textContent = txt; }

  // Navigation
  const viewNames = ['hoy', 'partida', 'metas', 'recorrido', 'cuaderno', 'panel'];
  let currentView = 'hoy';

  function go(view) {
    currentView = view;
    viewNames.forEach(v => show('view-' + v, v === view));
    qsa('.nav-item[data-view]').forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
    const titles = { hoy: 'Hoy', partida: 'Mi punto de partida', metas: 'Mis metas', recorrido: 'Mi recorrido', cuaderno: 'Mi cuaderno', panel: 'Panel de Lau' };
    setText('topbarTitle', titles[view] || 'Mi Nueva Etapa');
    closeSidebar();
    if (view === 'hoy') renderHoy();
    if (view === 'partida') renderPartida();
    if (view === 'metas') renderMetas();
    if (view === 'recorrido') renderRecorrido();
    if (view === 'cuaderno') renderCuaderno();
    if (view === 'panel') renderPanel();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeSidebar() { $('sidebar').classList.remove('open'); $('menuBtn').setAttribute('aria-expanded', 'false'); }
  function openSidebar() { $('sidebar').classList.add('open'); $('menuBtn').setAttribute('aria-expanded', 'true'); }

  $('menuBtn').addEventListener('click', () => {
    const open = $('sidebar').classList.toggle('open');
    $('menuBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  qsa('.nav-item[data-view]').forEach(btn => btn.addEventListener('click', () => go(btn.dataset.view)));

  // Day pill
  function updateDayPill() {
    const d = new Date();
    setText('dayPill', d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }));
  }

  // Onboarding
  let obStep = 0;
  function renderOnboarding() {
    const accepted = !!state.acceptedAt;
    show('view-onboarding', !accepted);
    viewNames.forEach(v => show('view-' + v, accepted && v === currentView));
    if (!accepted) {
      $('sidebar').style.display = 'none';
      document.querySelector('.topbar').style.display = 'none';
      document.querySelector('.app-footer').style.display = 'none';
    } else {
      $('sidebar').style.display = '';
      document.querySelector('.topbar').style.display = '';
      document.querySelector('.app-footer').style.display = '';
    }
  }
  function updateOb() {
    [0,1,2].forEach(i => {
      $('obStep'+i).classList.toggle('hidden', i !== obStep);
      $('obDot'+i).classList.toggle('active', i <= obStep);
    });
    show('obNext', obStep < 2);
    show('obAccept', obStep === 2);
    $('obBack').style.visibility = obStep === 0 ? 'hidden' : 'visible';
  }
  $('obNext').addEventListener('click', () => { if (obStep < 2) { obStep++; updateOb(); } });
  $('obBack').addEventListener('click', () => { if (obStep > 0) { obStep--; updateOb(); } });
  $('obAccept').addEventListener('click', () => {
    state.acceptedAt = new Date().toISOString();
    save();
    renderOnboarding();
    go('hoy');
  });

  // HOY
  let hoyNeed = null;
  let hoyPaso = null;

  function getTodayCheckin() { return state.checkins.find(c => c.date === todayStr()) || null; }
  function getActiveStep() {
    const m = state.metas.find(x => x && x.step);
    return m ? m : null;
  }

  function renderHoy() {
    const h = new Date().getHours();
    setText('hoyGreeting', h < 12 ? 'Buen día' : (h < 19 ? 'Buena tarde' : 'Buena noche'));
    setText('hoyTitle', h >= 21 ? '¿Cómo terminás el día?' : '¿Cómo venís hoy?');

    const existing = getTodayCheckin();
    if (existing) {
      show('hoyStep1', false);
      show('hoyStep2', false);
      show('hoyDone', true);
      const needTxt = existing.need && NEEDS[existing.need] ? NEEDS[existing.need].label : 'Sin responder';
      const pasoTxt = existing.paso ? (PASO_LABELS[existing.paso] || existing.paso) : 'Sin responder';
      setText('hoyDoneText', 'Hoy registraste: "' + needTxt + '". Paso: ' + pasoTxt + '.');
    } else {
      show('hoyStep1', true);
      show('hoyStep2', false);
      show('hoyDone', false);
      hoyNeed = null; hoyPaso = null;
      qsa('#needChoices .choice').forEach(b => b.classList.remove('selected'));
      qsa('#pasoChoices .choice').forEach(b => b.classList.remove('selected'));
      $('hoyNote').value = '';
      setText('hoyNoteCount', '0 / 140');
      setText('pasoHelper', '');
      show('pasoHelper', false);
    }

    const step = getActiveStep();
    setText('hoyStepText', step ? step.step + (step.date ? ' (para ' + fmtShort(step.date) + ')' : '') : 'Todavía no elegiste un paso. Podés elegir uno en Mis metas.');
    renderMonthStats();
  }

  function renderMonthStats() {
    const mk = currentMonthKey();
    const days = new Set(state.checkins.filter(c => monthKey(c.date) === mk).map(c => c.date));
    let returns = 0;
    const sorted = state.checkins.filter(c => monthKey(c.date) === mk).map(c => c.date).sort();
    for (let i = 1; i < sorted.length; i++) {
      const a = new Date(sorted[i-1] + 'T12:00:00');
      const b = new Date(sorted[i] + 'T12:00:00');
      const diff = (b - a) / (1000*60*60*24);
      if (diff >= 3) returns++;
    }
    // also count return if there was a gap before first checkin of month but after previous month? keep simple
    setText('monthCount', 'Te acompañaste ' + days.size + ' día' + (days.size === 1 ? '' : 's'));
    setText('monthReturns', 'Volviste ' + returns + ' vez' + (returns === 1 ? '' : 'es') + '. Eso también cuenta.');
  }

  qsa('#needChoices .choice').forEach(btn => {
    btn.addEventListener('click', () => {
      qsa('#needChoices .choice').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      hoyNeed = btn.dataset.need;
      showNeedStep();
    });
  });
  $('needSkip').addEventListener('click', () => {
    hoyNeed = null;
    qsa('#needChoices .choice').forEach(b => b.classList.remove('selected'));
    showNeedStep();
  });

  function showNeedStep() {
    show('hoyStep1', false);
    show('hoyStep2', true);
    const box = $('needResponse');
    if (hoyNeed && NEEDS[hoyNeed]) {
      box.textContent = NEEDS[hoyNeed].response;
      box.style.display = '';
    } else {
      box.textContent = 'Está bien no responder. Podés igual registrar cómo viene tu paso.';
      box.style.display = '';
    }
  }

  qsa('#pasoChoices .choice').forEach(btn => {
    btn.addEventListener('click', () => {
      qsa('#pasoChoices .choice').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      hoyPaso = btn.dataset.paso;
      const helper = $('pasoHelper');
      if (hoyPaso === 'todavia-no') {
        helper.textContent = 'Está bien. Un paso que no se dio sigue estando. Podés moverlo a la semana que viene o hacerlo más chico en Mis metas.';
        show('pasoHelper', true);
      } else if (hoyPaso === 'en-partes') {
        helper.textContent = 'En partes también cuenta. A veces el paso real era más chico de lo que parecía.';
        show('pasoHelper', true);
      } else if (hoyPaso === 'si') {
        helper.textContent = 'Bien. Sin apuro.';
        show('pasoHelper', true);
      } else {
        show('pasoHelper', false);
      }
    });
  });

  $('hoyNote').addEventListener('input', () => {
    const v = $('hoyNote').value || '';
    setText('hoyNoteCount', v.length + ' / 140');
  });

  $('saveCheckin').addEventListener('click', () => {
    const note = ($('hoyNote').value || '').trim().slice(0, 140);
    const entry = { date: todayStr(), need: hoyNeed, paso: hoyPaso, note, createdAt: new Date().toISOString() };
    state.checkins = state.checkins.filter(c => c.date !== todayStr());
    state.checkins.push(entry);
    state.checkins.sort((a,b) => a.date.localeCompare(b.date));
    save();
    renderHoy();
  });

  $('hoyReset').addEventListener('click', () => { hoyNeed = null; hoyPaso = null; renderHoy(); });
  $('hoyAnother').addEventListener('click', () => { // allow re-edit today
    state.checkins = state.checkins.filter(c => c.date !== todayStr());
    save();
    renderHoy();
  });


  // PARTIDA
  function renderPartida() {
    const list = $('areasList');
    list.innerHTML = '';
    let answered = 0;
    AREAS.forEach(area => {
      const current = state.areas[area.key] || { state: '', note: '' };
      if (current.state) answered++;
      const card = document.createElement('div');
      card.className = 'area-card';
      card.innerHTML = `
        <div class="area-head">
          <p class="area-name">${escapeHtml(area.name)}</p>
          <p class="area-desc">${escapeHtml(area.desc)}</p>
        </div>
        <div class="state-row" role="radiogroup" aria-label="${escapeHtml(area.name)}">
          ${STATES.map(s => `<button type="button" class="state-btn ${current.state === s.key ? 'selected' : ''}" data-area="${area.key}" data-state="${s.key}">${escapeHtml(s.label)}</button>`).join('')}
        </div>
        <div class="area-note">
          <input type="text" data-note="${area.key}" placeholder="Una palabra o frase sobre esta área (opcional)" value="${escapeHtml(current.note || '')}" maxlength="120">
        </div>`;
      list.appendChild(card);
    });
    setText('partidaProgress', answered + ' de 6');
    show('partidaDone', !!state.areasFirst);
  }

  $('areasList').addEventListener('click', (e) => {
    const btn = e.target.closest('.state-btn');
    if (!btn) return;
    const area = btn.dataset.area;
    const val = btn.dataset.state;
    const current = state.areas[area] || { state: '', note: '' };
    current.state = val;
    state.areas[area] = current;
    save();
    renderPartida();
  });
  $('areasList').addEventListener('input', (e) => {
    const inp = e.target.closest('input[data-note]');
    if (!inp) return;
    const area = inp.dataset.note;
    const current = state.areas[area] || { state: '', note: '' };
    current.note = inp.value.slice(0, 120);
    state.areas[area] = current;
    save();
  });

  $('savePartida').addEventListener('click', () => {
    // if first snapshot not taken, take it
    if (!state.areasFirst) {
      state.areasFirst = JSON.parse(JSON.stringify(state.areas));
      state.areasFirstDate = todayStr();
    }
    // keep history snapshot (one per save day)
    state.areasHistory = state.areasHistory || [];
    const snap = { date: todayStr(), areas: JSON.parse(JSON.stringify(state.areas)) };
    state.areasHistory = state.areasHistory.filter(s => s.date !== todayStr());
    state.areasHistory.push(snap);
    save();
    renderPartida();
    show('partidaDone', true);
    $('partidaDone').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('partidaEdit').addEventListener('click', () => { $('partidaDone').scrollIntoView({ behavior: 'smooth', block: 'start' }); window.scrollTo({top:0,behavior:'smooth'}); });

  // METAS
  function renderMetas() {
    const list = $('metasList');
    list.innerHTML = '';
    if (!state.metas.length) {
      list.innerHTML = '<p class="empty">Todavía no cargaste metas. Podés empezar con una sola.</p>';
    }
    state.metas.forEach((meta, idx) => {
      const el = document.createElement('div');
      el.className = 'meta-card';
      el.innerHTML = `
        <div class="meta-card-head">
          <p class="meta-num">Meta ${idx + 1}</p>
          <button class="meta-remove" data-remove="${meta.id}">Quitar</button>
        </div>
        <div class="meta-field"><label>¿Qué querés mover?</label><input type="text" data-meta="${meta.id}" data-field="title" value="${escapeHtml(meta.title || '')}" placeholder="Ej: ordenar mis tardes"></div>
        <div class="meta-field"><label>¿Para qué?</label><input type="text" data-meta="${meta.id}" data-field="why" value="${escapeHtml(meta.why || '')}" placeholder="Ej: tener más calma al final del día"></div>
        <div class="meta-field"><label>¿Cuál es el primer paso?</label><input type="text" data-meta="${meta.id}" data-field="step" value="${escapeHtml(meta.step || '')}" placeholder="Un paso chico y concreto"></div>
        <div class="meta-field"><label>¿Para cuándo?</label><input type="date" data-meta="${meta.id}" data-field="date" value="${escapeHtml(meta.date || '')}"></div>`;
      list.appendChild(el);
    });
    setText('metasCount', state.metas.length + ' de 3');
    $('addMetaBtn').style.display = state.metas.length >= 3 ? 'none' : '';
  }

  $('addMetaBtn').addEventListener('click', () => {
    if (state.metas.length >= 3) return;
    state.metas.push({ id: uid(), title: '', why: '', step: '', date: '' });
    save(); renderMetas();
  });

  $('metasList').addEventListener('input', (e) => {
    const inp = e.target.closest('[data-meta]');
    if (!inp) return;
    const meta = state.metas.find(m => m.id === inp.dataset.meta);
    if (!meta) return;
    meta[inp.dataset.field] = inp.value;
    save();
  });
  $('metasList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    askConfirm('Quitar esta meta', 'Se va a borrar esta meta de este dispositivo. Podés volver a cargarla después si querés.', () => {
      state.metas = state.metas.filter(m => m.id !== btn.dataset.remove);
      save(); renderMetas();
    });
  });

  qsa('.example').forEach(btn => {
    btn.addEventListener('click', () => {
      if (state.metas.length >= 3) return;
      const [title, why, step, date] = btn.dataset.example.split('|');
      state.metas.push({ id: uid(), title: title||'', why: why||'', step: step||'', date: date||'' });
      save(); renderMetas();
    });
  });


  // RECORRIDO
  function stateLabel(key) {
    const s = STATES.find(x => x.key === key);
    return s ? s.label : 'Sin responder';
  }
  function stateClass(key) {
    return ['me-sostiene','en-cambio','me-pesa','sin-responder'].includes(key) ? key : 'sin-responder';
  }

  function renderRueda(containerId, source) {
    const el = $(containerId);
    el.innerHTML = '';
    AREAS.forEach(area => {
      const item = source && source[area.key] ? source[area.key] : { state: '', note: '' };
      const st = item.state || 'sin-responder';
      const row = document.createElement('div');
      row.className = 'rueda-row';
      row.innerHTML = `<div class="rueda-name">${escapeHtml(area.name)}</div><div class="rueda-bar ${stateClass(st)}">${escapeHtml(stateLabel(st))}</div>`;
      el.appendChild(row);
    });
  }

  function renderRecorrido() {
    const before = state.areasFirst || {};
    const now = state.areas || {};
    renderRueda('ruedaBefore', state.areasFirst ? before : null);
    renderRueda('ruedaNow', now);

    // changes
    const changes = $('changesList');
    changes.innerHTML = '';
    let count = 0;
    if (!state.areasFirst) {
      changes.innerHTML = '<p class="empty">Cuando guardes tu primera foto y después vuelvas a actualizarla, vas a ver acá lo que cambió.</p>';
    } else {
      AREAS.forEach(area => {
        const b = (before[area.key] && before[area.key].state) || 'sin-responder';
        const n = (now[area.key] && now[area.key].state) || 'sin-responder';
        if (b !== n) {
          count++;
          const div = document.createElement('div');
          div.className = 'change-item';
          div.innerHTML = '<strong>' + escapeHtml(area.name) + ':</strong> de <em>' + escapeHtml(stateLabel(b)) + '</em> a <em>' + escapeHtml(stateLabel(n)) + '</em>.';
          changes.appendChild(div);
        }
      });
      if (!count) changes.innerHTML = '<p class="empty">Por ahora no hay cambios entre la primera foto y hoy. Está bien. Mirar también es parte del proceso.</p>';
    }

    // words
    const words = $('wordsList');
    words.innerHTML = '';
    let wordCount = 0;
    AREAS.forEach(area => {
      const b = before[area.key] && before[area.key].note ? before[area.key].note : '';
      const n = now[area.key] && now[area.key].note ? now[area.key].note : '';
      if (b || n) {
        wordCount++;
        const div = document.createElement('div');
        div.className = 'word-item';
        let html = '<p class="word-area">' + escapeHtml(area.name) + '</p>';
        if (b) html += '<p class="word-text"><strong>Antes:</strong> ' + escapeHtml(b) + '</p>';
        if (n) html += '<p class="word-text" style="margin-top:6px"><strong>Ahora:</strong> ' + escapeHtml(n) + '</p>';
        div.innerHTML = html;
        words.appendChild(div);
      }
    });
    if (!wordCount) words.innerHTML = '<p class="empty">Si querés, podés escribir una palabra en cada área. No es obligatorio.</p>';
  }

  // CUADERNO
  function renderCuaderno() {
    const list = $('notesList');
    list.innerHTML = '';
    if (!state.notes.length) {
      list.innerHTML = '<p class="empty">Todavía no hay notas. Si hoy no tenés palabras, también está bien.</p>';
      return;
    }
    const sorted = [...state.notes].sort((a,b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt||'').localeCompare(a.createdAt||''));
    sorted.forEach(note => {
      const item = document.createElement('div');
      item.className = 'note-item';
      item.innerHTML = `
        <div class="note-meta">
          <span class="note-date">${escapeHtml(fmtDate(note.date))}</span>
          <button class="note-del" data-del-note="${note.id}">Borrar</button>
        </div>
        <div class="note-body">${escapeHtml(note.text)}</div>`;
      list.appendChild(item);
    });
  }

  $('saveNote').addEventListener('click', () => {
    const text = ($('noteInput').value || '').trim();
    if (!text) { setText('noteSavedMsg', 'Escribí algo antes de guardar.'); return; }
    state.notes.push({ id: uid(), date: todayStr(), text, createdAt: new Date().toISOString() });
    save();
    $('noteInput').value = '';
    setText('noteSavedMsg', 'Guardada.');
    setTimeout(() => setText('noteSavedMsg', ''), 2000);
    renderCuaderno();
  });

  $('notesList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-del-note]');
    if (!btn) return;
    askConfirm('Borrar esta nota', 'Esta nota se va a borrar de este dispositivo.', () => {
      state.notes = state.notes.filter(n => n.id !== btn.dataset.delNote);
      save(); renderCuaderno();
    });
  });

  $('deleteAllNotes').addEventListener('click', () => {
    if (!state.notes.length) return;
    askConfirm('Borrar todas las notas', 'Se van a borrar todas las notas de este dispositivo. Esta acción no se puede deshacer.', () => {
      state.notes = [];
      save(); renderCuaderno();
    });
  });

  $('exportNotes').addEventListener('click', () => {
    const data = {
      exportedAt: new Date().toISOString(),
      app: 'Mi Nueva Etapa - CreaTuSer',
      notes: state.notes,
      metas: state.metas,
      checkins: state.checkins,
      areas: state.areas,
      areasFirst: state.areasFirst,
      areasFirstDate: state.areasFirstDate
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mi-nueva-etapa-' + todayStr() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });


  // PANEL
  function renderPanel() {
    const unlocked = !!state.panelUnlocked;
    show('panelLock', !unlocked);
    show('panelContent', unlocked);
    if (!unlocked) return;

    const mk = currentMonthKey();
    const days = new Set(state.checkins.filter(c => monthKey(c.date) === mk).map(c => c.date));
    setText('statDays', String(days.size));
    const last = [...state.checkins].sort((a,b) => b.date.localeCompare(a.date))[0];
    setText('statLast', last ? fmtShort(last.date) : '—');
    const step = getActiveStep();
    const lastPaso = last && last.paso ? (PASO_LABELS[last.paso] || last.paso) : '—';
    setText('statStep', lastPaso);

    // summary
    const summary = $('panelSummary');
    const name = 'Clienta';
    const needCounts = {};
    state.checkins.filter(c => monthKey(c.date) === mk).forEach(c => { if (c.need) needCounts[c.need] = (needCounts[c.need] || 0) + 1; });
    const needsText = Object.keys(needCounts).length
      ? Object.entries(needCounts).map(([k,v]) => (NEEDS[k] ? NEEDS[k].label : k) + ' (' + v + ')').join(', ')
      : 'Sin registros este mes';
    const stepText = step ? (step.step + (step.date ? ' · para ' + fmtShort(step.date) : '')) : 'Sin paso cargado';
    const lastNote = last && last.note ? last.note : 'Sin nota en el último check-in.';
    summary.innerHTML =
      '<p><strong>' + escapeHtml(name) + ' · resumen</strong></p>' +
      '<p><strong>Lo que pidió este mes:</strong> ' + escapeHtml(needsText) + '.</p>' +
      '<p><strong>Último check-in:</strong> ' + (last ? escapeHtml(fmtDate(last.date)) : 'sin registros') + '.</p>' +
      '<p><strong>Su paso:</strong> ' + escapeHtml(stepText) + '. Estado: ' + escapeHtml(lastPaso) + '.</p>' +
      '<p><strong>Lo que escribió:</strong> ' + escapeHtml(lastNote) + '</p>' +
      '<p><strong>Meta activa:</strong> ' + escapeHtml(step ? (step.title || 'Sin título') : 'Sin meta cargada') + '.</p>';

    // needs
    const needs = $('panelNeeds');
    needs.innerHTML = '';
    if (!Object.keys(needCounts).length) {
      needs.innerHTML = '<p class="empty">Todavía no hay check-ins este mes.</p>';
    } else {
      Object.entries(needCounts).sort((a,b)=>b[1]-a[1]).forEach(([k,v]) => {
        const span = document.createElement('span');
        span.className = 'need-pill';
        span.innerHTML = '<strong>' + v + '</strong> ' + escapeHtml(NEEDS[k] ? NEEDS[k].label : k);
        needs.appendChild(span);
      });
    }

    // notes
    const pn = $('panelNotes');
    pn.innerHTML = '';
    const sorted = [...state.notes].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,5);
    if (!sorted.length) pn.innerHTML = '<p class="empty">No hay notas guardadas.</p>';
    sorted.forEach(note => {
      const item = document.createElement('div');
      item.className = 'note-item';
      item.innerHTML = '<div class="note-meta"><span class="note-date">' + escapeHtml(fmtDate(note.date)) + '</span></div><div class="note-body">' + escapeHtml(note.text) + '</div>';
      pn.appendChild(item);
    });
  }

  $('panelUnlock').addEventListener('click', () => {
    const pin = ($('panelPin').value || '').trim();
    if (pin === 'lau2026') {
      state.panelUnlocked = true;
      save();
      renderPanel();
    } else {
      alert('La clave no coincide.');
    }
  });

  $('copySummary').addEventListener('click', async () => {
    const text = $('panelSummary').innerText || '';
    try {
      await navigator.clipboard.writeText(text);
      setText('copyMsg', 'Resumen copiado.');
    } catch (e) {
      // fallback
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      setText('copyMsg', 'Resumen copiado.');
    }
    setTimeout(() => setText('copyMsg', ''), 2000);
  });


  // MODALS
  function openModal(id) { $(id).classList.remove('hidden'); }
  function closeModal(id) { $(id).classList.add('hidden'); }

  // Help
  $('helpFab').addEventListener('click', () => openModal('helpModal'));
  $('helpClose').addEventListener('click', () => closeModal('helpModal'));
  $('helpClose2').addEventListener('click', () => closeModal('helpModal'));
  $('helpBackdrop').addEventListener('click', () => closeModal('helpModal'));

  // Pause
  const pauseSteps = [
    'Sentá los pies en el piso. Soltá los hombros.',
    'Llevá la atención a la respiración, sin cambiarla.',
    'Inhalá suave. Exhalá un poco más largo.',
    'Mirá alrededor y nombrá tres cosas que ves.',
    'Volvé a los pies apoyados en el piso. Ya está.'
  ];
  let pauseTimer = null;
  let pauseRemaining = 60;
  function resetPause() {
    clearInterval(pauseTimer); pauseTimer = null; pauseRemaining = 60;
    setText('pauseTimer', '60');
    setText('pauseText', pauseSteps[0]);
    $('pauseStart').textContent = 'Empezar la pausa';
  }
  function startPause() {
    if (pauseTimer) { clearInterval(pauseTimer); pauseTimer = null; $('pauseStart').textContent = 'Seguir'; return; }
    $('pauseStart').textContent = 'Pausar';
    pauseTimer = setInterval(() => {
      pauseRemaining--;
      if (pauseRemaining < 0) pauseRemaining = 0;
      setText('pauseTimer', String(pauseRemaining));
      const idx = Math.min(pauseSteps.length - 1, Math.floor((60 - pauseRemaining) / 12));
      setText('pauseText', pauseSteps[idx]);
      if (pauseRemaining <= 0) { clearInterval(pauseTimer); pauseTimer = null; $('pauseStart').textContent = 'Volver a empezar'; setText('pauseText', 'Listo. Podés seguir con tu día.'); }
    }, 1000);
  }
  $('openPause').addEventListener('click', () => { resetPause(); openModal('pauseModal'); });
  $('pauseStart').addEventListener('click', () => {
    if (pauseRemaining === 0) { resetPause(); startPause(); return; }
    startPause();
  });
  $('pauseClose').addEventListener('click', () => { resetPause(); closeModal('pauseModal'); });
  $('pauseClose2').addEventListener('click', () => { resetPause(); closeModal('pauseModal'); });
  $('pauseBackdrop').addEventListener('click', () => { resetPause(); closeModal('pauseModal'); });

  // Confirm
  let confirmAction = null;
  function askConfirm(title, text, onOk) {
    setText('confirmTitle', title);
    setText('confirmText', text);
    confirmAction = onOk;
    openModal('confirmModal');
  }
  function closeConfirm() { confirmAction = null; closeModal('confirmModal'); }
  $('confirmOk').addEventListener('click', () => { const fn = confirmAction; closeConfirm(); if (fn) fn(); });
  $('confirmCancel').addEventListener('click', closeConfirm);
  $('confirmClose').addEventListener('click', closeConfirm);
  $('confirmBackdrop').addEventListener('click', closeConfirm);

  // Close modals on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      ['helpModal','pauseModal','confirmModal'].forEach(closeModal);
      resetPause();
      closeSidebar();
    }
  });

  // Init
  function init() {
    updateDayPill();
    updateOb();
    renderOnboarding();
    if (state.acceptedAt) {
      go('hoy');
    }
    // register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
