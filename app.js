(function () {
  'use strict';
  var CC = window.ClaimCheck;
  var HISTORY_KEY = 'claimcheck-history-v1';
  var LANG_KEY = 'claimcheck-lang';
  var HISTORY_MAX = 20;

  var STRINGS = {
    id: {
      tagline: 'Periksa sinyal klaim viral sebelum ikut menyebarkannya.',
      badge: '100% di perangkat · tanpa API · tanpa pelacakan',
      honestyTitle: 'Jujur dulu:',
      honestyBody: 'ClaimCheck adalah heuristik bahasa lokal yang transparan — bukan LLM, bukan pemeriksa fakta final, dan tidak mengakses internet. Skor tinggi berarti “bahasanya memakai banyak pola manipulasi”, bukan “klaim ini pasti bohong”. Keputusan akhir tetap verifikasi manusia.',
      inputHeading: '1 · Tempel klaimnya',
      inputLabel: 'Teks dari WhatsApp, TikTok, X, atau grup keluarga:',
      analyze: 'Analisis sinyal', clear: 'Bersihkan',
      examplesHeading: 'Coba contoh',
      historyHeading: 'Riwayat (tersimpan lokal saja)',
      historyNote: 'Riwayat hanya ada di localStorage browser ini. Tidak dikirim ke mana pun.',
      clearHistory: 'Hapus semua riwayat',
      resultHeading: '2 · Hasil & alasannya',
      resultEmpty: 'Belum ada analisis. Tempel klaim atau pilih contoh, lalu tekan “Analisis sinyal”.',
      riskLevel: 'Tingkat risiko bahasa:',
      signalsHeading: 'Sinyal risiko yang terdeteksi',
      noSignals: 'Tidak ada sinyal risiko bahasa yang terdeteksi.',
      protectiveHeading: 'Sinyal baik (mengurangi skor)',
      noProtective: 'Tidak ada sumber bernama/tautan/tanggal/bahasa terukur yang terdeteksi.',
      evidenceHeading: 'Bukti pada teks',
      checklistHeading: '3 · Checklist verifikasi',
      copySummary: 'Salin ringkasan',
      howHeading: 'Cara kerjanya (transparan)',
      how1: 'Mesin heuristik lokal memeriksa pola bahasa Indonesia & Inggris: sensasional, ajakan menyebar, angka tanpa sumber, klaim mutlak, atribusi anonim, emosi, format berteriak, dan konteks yang hilang.',
      how2: 'Sumber bernama, tautan/DOI, tanggal spesifik, dan bahasa terukur mengurangi skor.',
      how3: 'Setiap poin ditampilkan bersama bukti teksnya, supaya kamu bisa tidak setuju dengan mesinnya.',
      how4: 'Tidak ada teks yang meninggalkan perangkat. Kode analisis yang sama diuji otomatis di Node (lihat folder tests/).',
      footerNote: 'Heuristik lokal, bukan penentu kebenaran.',
      chars: 'karakter', words: 'kata', numbers: 'angka',
      progress: function (done, total) { return done + ' dari ' + total + ' langkah verifikasi selesai.'; },
      copied: 'Ringkasan tersalin.', copyFailed: 'Gagal menyalin — salin manual dari hasil di atas.',
      deleteItem: 'Hapus', noHistory: 'Belum ada riwayat.',
      scoreAria: function (s, level) { return 'Skor risiko bahasa ' + s + ' dari 100, tingkat ' + level; },
      summaryTitle: 'ClaimCheck — ringkasan sinyal klaim'
    },
    en: {
      tagline: 'Check a viral claim’s signals before you help spread it.',
      badge: '100% on-device · no API · no tracking',
      honestyTitle: 'Honest first:',
      honestyBody: 'ClaimCheck is a transparent local language heuristic — not an LLM, not a final fact-checker, and it never accesses the internet. A high score means “the wording uses many manipulation patterns”, not “this claim is definitely false”. The final call is still human verification.',
      inputHeading: '1 · Paste the claim',
      inputLabel: 'Text from WhatsApp, TikTok, X, or a family group chat:',
      analyze: 'Analyze signals', clear: 'Clear',
      examplesHeading: 'Try an example',
      historyHeading: 'History (stored locally only)',
      historyNote: 'History lives only in this browser’s localStorage. It is sent nowhere.',
      clearHistory: 'Delete all history',
      resultHeading: '2 · Result & reasoning',
      resultEmpty: 'No analysis yet. Paste a claim or pick an example, then press “Analyze signals”.',
      riskLevel: 'Language risk level:',
      signalsHeading: 'Detected risk signals',
      noSignals: 'No language risk signals detected.',
      protectiveHeading: 'Good signals (reduce the score)',
      noProtective: 'No named source/link/date/measured language detected.',
      evidenceHeading: 'Evidence in the text',
      checklistHeading: '3 · Verification checklist',
      copySummary: 'Copy summary',
      howHeading: 'How it works (transparently)',
      how1: 'A local heuristic engine checks Indonesian & English patterns: sensational wording, share-bait, unsourced numbers, absolutes, anonymous attribution, emotion, shouting format, and missing context.',
      how2: 'Named sources, links/DOIs, specific dates, and measured language reduce the score.',
      how3: 'Every point is shown with its text evidence, so you can disagree with the machine.',
      how4: 'No text leaves the device. The exact same analyzer code is auto-tested in Node (see tests/).',
      footerNote: 'Local heuristic, not a truth verdict.',
      chars: 'characters', words: 'words', numbers: 'numbers',
      progress: function (done, total) { return done + ' of ' + total + ' verification steps done.'; },
      copied: 'Summary copied.', copyFailed: 'Copy failed — copy manually from the result above.',
      deleteItem: 'Delete', noHistory: 'No history yet.',
      scoreAria: function (s, level) { return 'Language risk score ' + s + ' of 100, level ' + level; },
      summaryTitle: 'ClaimCheck — claim signal summary'
    }
  };

  var lang = 'id';
  try { lang = localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'id'; } catch (e) { /* private mode */ }
  var lastResult = null;
  var lastText = '';

  function $(id) { return document.getElementById(id); }
  function t(key) { return STRINGS[lang][key]; }
  function esc(s) { return CC.escapeHtml(s); }

  function applyLanguage() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (typeof t(key) === 'string') el.textContent = t(key);
    });
    $('langToggle').textContent = lang === 'id' ? 'EN' : 'ID';
    renderExamples();
    renderHistory();
    if (lastResult) renderResult(lastResult, lastText, false);
  }

  function renderExamples() {
    var wrap = $('examples');
    wrap.innerHTML = '';
    CC.EXAMPLES.forEach(function (ex) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = lang === 'id' ? ex.labelId : ex.labelEn;
      b.addEventListener('click', function () {
        $('claimInput').value = ex.text;
        updateCount();
        analyze();
      });
      wrap.appendChild(b);
    });
  }

  function updateCount() {
    $('charCount').textContent = $('claimInput').value.length + ' / 20000';
  }

  function levelColor(id) {
    return { 'low': 'var(--low)', 'medium': 'var(--medium)', 'high': 'var(--high)', 'very-high': 'var(--very-high)' }[id] || 'var(--low)';
  }

  function signalCard(s, good) {
    var label = lang === 'id' ? s.labelId : s.labelEn;
    var explain = good ? '' : (lang === 'id' ? s.explainId : s.explainEn);
    var pct = good ? Math.min(100, Math.abs(s.points) * 8) : Math.round((s.points / s.max) * 100);
    var tags = (s.evidence || []).map(function (e) { return '<span>' + esc(e) + '</span>'; }).join('');
    return '<article class="signal' + (good ? ' good' : '') + '">' +
      '<header><strong>' + esc(label) + '</strong>' +
      '<span class="pts">' + (s.points > 0 ? '+' : '') + s.points + '</span></header>' +
      '<div class="bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      (explain ? '<p>' + esc(explain) + '</p>' : '') +
      (tags ? '<div class="evidenceTags">' + tags + '</div>' : '') +
      '</article>';
  }

  function renderResult(result, text, save) {
    lastResult = result; lastText = text;
    $('resultEmpty').hidden = true;
    $('result').hidden = false;
    var gauge = $('scoreGauge');
    gauge.style.setProperty('--pct', result.score);
    gauge.style.setProperty('--color', levelColor(result.level.id));
    $('scoreValue').textContent = result.score;
    var levelLabel = lang === 'id' ? result.level.labelId : result.level.labelEn;
    $('levelLabel').textContent = levelLabel;
    $('levelLabel').style.color = levelColor(result.level.id);
    gauge.setAttribute('aria-label', t('scoreAria')(result.score, levelLabel));
    $('verdict').textContent = lang === 'id' ? result.verdictId : result.verdictEn;
    $('statsLine').textContent = result.stats.chars + ' ' + t('chars') + ' · ' +
      result.stats.words + ' ' + t('words') + ' · ' + result.stats.numbers + ' ' + t('numbers') +
      (result.rawScore > 100
        ? ' · ' + (lang === 'id'
          ? 'total sinyal ' + result.rawScore + ', dibatasi 100'
          : 'signal total ' + result.rawScore + ', capped at 100')
        : '');
    $('signals').innerHTML = result.signals.map(function (s) { return signalCard(s, false); }).join('');
    $('noSignals').hidden = result.signals.length > 0;
    $('protective').innerHTML = result.protective.map(function (s) { return signalCard(s, true); }).join('');
    $('noProtective').hidden = result.protective.length > 0;

    var phrases = [];
    result.signals.forEach(function (s) { (s.evidence || []).forEach(function (e) { phrases.push(e); }); });
    $('evidenceText').innerHTML = CC.highlightEvidence(text, phrases);
    $('disclaimer').textContent = lang === 'id' ? result.disclaimerId : result.disclaimerEn;
    $('copyStatus').textContent = '';

    var list = $('checklist');
    list.innerHTML = '';
    result.checklist.forEach(function (item, i) {
      var li = document.createElement('li');
      var cb = document.createElement('input');
      cb.type = 'checkbox'; cb.id = 'check-' + i;
      var label = document.createElement('label');
      label.htmlFor = cb.id;
      label.textContent = lang === 'id' ? item.labelId : item.labelEn;
      cb.addEventListener('change', function () {
        li.classList.toggle('done', cb.checked);
        updateProgress();
      });
      li.appendChild(cb); li.appendChild(label);
      list.appendChild(li);
    });
    updateProgress();
    if (save) saveHistory(text, result.score, result.level.id);
  }

  function updateProgress() {
    var boxes = $('checklist').querySelectorAll('input[type=checkbox]');
    var done = 0;
    boxes.forEach(function (b) { if (b.checked) done++; });
    $('checklistProgress').textContent = t('progress')(done, boxes.length);
  }

  function loadHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(function (h) {
        return h && typeof h.text === 'string' && typeof h.score === 'number';
      }) : [];
    } catch (e) { return []; }
  }

  function saveHistory(text, score, levelId) {
    try {
      var history = loadHistory().filter(function (h) { return h.text !== text; });
      history.unshift({ text: text.slice(0, 2000), score: score, level: levelId, at: new Date().toISOString() });
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, HISTORY_MAX)));
    } catch (e) { /* storage full/blocked: analysis still works */ }
    renderHistory();
  }

  function renderHistory() {
    var list = $('historyList');
    var history = loadHistory();
    list.innerHTML = '';
    if (!history.length) {
      var li = document.createElement('li');
      li.className = 'muted small';
      li.textContent = t('noHistory');
      list.appendChild(li);
      return;
    }
    history.forEach(function (h, i) {
      var li = document.createElement('li');
      var pill = document.createElement('span');
      pill.className = 'scorePill';
      pill.style.background = levelColor(h.level);
      pill.textContent = h.score;
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'snippet';
      btn.textContent = h.text.replace(/\s+/g, ' ').slice(0, 90);
      btn.title = h.at || '';
      btn.addEventListener('click', function () {
        $('claimInput').value = h.text;
        updateCount();
        analyze();
      });
      var del = document.createElement('button');
      del.type = 'button'; del.textContent = '×';
      del.setAttribute('aria-label', t('deleteItem'));
      del.addEventListener('click', function () {
        var next = loadHistory(); next.splice(i, 1);
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch (e) {}
        renderHistory();
      });
      li.appendChild(pill); li.appendChild(btn); li.appendChild(del);
      list.appendChild(li);
    });
  }

  function analyze() {
    var text = $('claimInput').value;
    var result = CC.analyzeClaim(text);
    if (!result.ok) {
      $('inputError').textContent = lang === 'id' ? result.messageId : result.messageEn;
      $('claimInput').focus();
      return;
    }
    $('inputError').textContent = '';
    renderResult(result, text.trim(), true);
  }

  function copySummary() {
    if (!lastResult) return;
    var r = lastResult;
    var lines = [t('summaryTitle'),
      (lang === 'id' ? 'Skor risiko bahasa: ' : 'Language risk score: ') + r.score + '/100 (' +
        (lang === 'id' ? r.level.labelId : r.level.labelEn) + ')',
      lang === 'id' ? r.verdictId : r.verdictEn];
    r.signals.forEach(function (s) {
      lines.push('- +' + s.points + ' ' + (lang === 'id' ? s.labelId : s.labelEn) +
        (s.evidence.length ? ': ' + s.evidence.join(', ') : ''));
    });
    lines.push(lang === 'id' ? r.disclaimerId : r.disclaimerEn);
    var text = lines.join('\n');
    function done(ok) { $('copyStatus').textContent = ok ? t('copied') : t('copyFailed'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { done(document.execCommand('copy')); } catch (e) { done(false); }
      ta.remove();
    }
  }

  $('analyzeBtn').addEventListener('click', analyze);
  $('clearBtn').addEventListener('click', function () {
    $('claimInput').value = '';
    $('inputError').textContent = '';
    updateCount();
    $('claimInput').focus();
  });
  $('claimInput').addEventListener('input', updateCount);
  $('claimInput').addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') analyze();
  });
  $('copyBtn').addEventListener('click', copySummary);
  $('clearHistoryBtn').addEventListener('click', function () {
    try { localStorage.removeItem(HISTORY_KEY); } catch (e) {}
    renderHistory();
  });
  $('langToggle').addEventListener('click', function () {
    lang = lang === 'id' ? 'en' : 'id';
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    applyLanguage();
  });

  applyLanguage();
  updateCount();

  // Demo deep-link for judges/screenshots: ?demo=1 loads the first example,
  // ?demo=en loads the English clickbait example in English UI.
  var params = new URLSearchParams(window.location.search);
  if (params.has('demo')) {
    if (params.get('demo') === 'en' && lang !== 'en') {
      lang = 'en'; applyLanguage();
    }
    var ex = params.get('demo') === 'en' ? CC.EXAMPLES[3] : CC.EXAMPLES[0];
    $('claimInput').value = ex.text;
    updateCount();
    analyze();
  }
})();
