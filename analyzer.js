/*
 * ClaimCheck analyzer — transparent, on-device heuristics.
 *
 * This is NOT an LLM and NOT a fact-checker. It never touches the network.
 * It only inspects linguistic / presentational risk signals in the pasted
 * text (sensational wording, share-bait, unsourced numbers, absolutes,
 * anonymous attribution, shouting formatting, emotional loading, missing
 * context) and credits protective signals (named sources, links, dates,
 * measured language). Every point is explained with the matched evidence
 * so a human can disagree with it. Works in the browser and in Node
 * (UMD) so the exact same code is unit-tested.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ClaimCheck = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_INPUT = 20000;

  var LEXICONS = {
    sensational: [
      // Indonesian
      'viral', 'heboh', 'mengejutkan', 'terbongkar', 'gempar', 'mencengangkan',
      'tidak disangka', 'tak disangka', 'bikin geger', 'menggemparkan',
      'dokter terkejut', 'dokter pun kaget', 'ternyata selama ini',
      'anda tidak akan percaya', 'kamu tidak akan percaya', 'luar biasa',
      'dahsyat', 'mengerikan', 'skandal',
      // English
      'shocking', 'you won\'t believe', 'you wont believe', 'mind-blowing',
      'mind blowing', 'jaw-dropping', 'jaw dropping', 'bombshell',
      'doctors are shocked', 'doctors hate', 'what happened next',
      'will shock you', 'unbelievable', 'outrageous', 'scandal'
    ],
    shareBait: [
      'sebarkan', 'viralkan', 'bagikan sebelum', 'share sebelum dihapus',
      'sebelum dihapus', 'sebelum diblokir', 'jangan sampai terhapus',
      'teruskan ke', 'forward ke', 'kirim ke semua', 'bagikan ke semua',
      'wajib share', 'wajib dibagikan', 'sebarkan seluas', 'viralkan ini',
      'share before', 'before it\'s deleted', 'before its deleted',
      'before they delete', 'share this everywhere', 'forward this',
      'send to everyone', 'must share', 'share now'
    ],
    urgency: [
      'segera', 'buruan', 'jangan terlambat', 'hanya hari ini',
      'kesempatan terakhir', 'sebelum terlambat', 'act now', 'hurry',
      'limited time', 'last chance', 'before it\'s too late', 'urgent'
    ],
    absolute: [
      '100%', 'pasti sembuh', 'dijamin', 'jaminan pasti', 'selalu berhasil',
      'tidak pernah gagal', 'tanpa efek samping', 'tanpa risiko', 'no risk',
      'menyembuhkan semua',
      'sembuh total', 'pasti kaya', 'anti gagal', 'semua penyakit',
      'guaranteed', 'never fails', 'always works', 'cures all',
      'cure all', 'no side effects', '100 percent', 'miracle cure',
      'obat ajaib', 'ramuan ajaib'
    ],
    anonymous: [
      'katanya', 'kata orang', 'sumber terpercaya', 'sumber anonim',
      'pihak tertentu', 'mereka tidak ingin', 'mereka menyembunyikan',
      'disembunyikan dari publik', 'rahasia yang disembunyikan',
      'konspirasi', 'elite global', 'agenda tersembunyi',
      'they don\'t want you to know', 'they dont want you to know',
      'hidden from the public', 'secret agenda', 'conspiracy',
      'anonymous source', 'sources say', 'insider reveals',
      'orang dalam membocorkan', 'bocoran orang dalam'
    ],
    emotional: [
      'marah besar', 'benci', 'menjijikkan', 'memalukan', 'pengkhianat',
      'musuh rakyat', 'hancurkan', 'lawan mereka', 'takutlah',
      'mereka menyerang kita', 'kita harus melawan',
      'disgusting', 'traitor', 'enemy of the people', 'hate them',
      'be afraid', 'they are coming for', 'shameful', 'furious'
    ]
  };

  // Named / checkable attribution. Deliberately specific: a bare word like
  // "sumber" (source) does NOT count — that is exactly the anonymous trick.
  var NAMED_SOURCES = [
    'menurut bmkg', 'menurut bps', 'menurut kementerian', 'menurut who',
    'menurut reuters', 'menurut afp', 'menurut data', 'berdasarkan data',
    'data bps', 'data bmkg', 'siaran pers', 'laporan resmi',
    'penelitian di jurnal', 'jurnal ilmiah', 'universitas',
    'according to reuters', 'according to the who', 'according to data',
    'study published', 'published in the journal', 'peer-reviewed',
    'official report', 'press release', 'statistics agency',
    'kementerian kesehatan', 'bank indonesia', 'ojk', 'who.int'
  ];

  var HEDGING = [
    'mungkin', 'diperkirakan', 'diduga', 'sementara ini', 'belum pasti',
    'perkiraan awal', 'may ', 'might ', 'estimated', 'preliminary',
    'suggests', 'could ', 'approximately', 'sekitar'
  ];

  var TOPICS = {
    health: ['obat', 'penyakit', 'sembuh', 'vaksin', 'dokter', 'kanker',
      'diabetes', 'virus', 'cure', 'disease', 'vaccine', 'cancer', 'health'],
    finance: ['investasi', 'uang', 'kaya', 'saham', 'kripto', 'crypto',
      'keuntungan', 'profit', 'money', 'investment', 'trading', 'pinjaman'],
    disaster: ['gempa', 'banjir', 'tsunami', 'erupsi', 'earthquake',
      'flood', 'disaster', 'kebakaran'],
    politics: ['pemilu', 'presiden', 'pemerintah', 'partai', 'election',
      'president', 'government', 'vote']
  };

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function findPhrases(text, lower, phrases) {
    var hits = [];
    var seen = {};
    phrases.forEach(function (phrase) {
      var idx = lower.indexOf(phrase);
      if (idx !== -1 && !seen[phrase]) {
        seen[phrase] = true;
        hits.push({ phrase: phrase, evidence: text.slice(idx, idx + phrase.length), index: idx });
      }
    });
    return hits;
  }

  function findNumbers(text) {
    var re = /(?:rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s?(?:%|persen|percent|juta|miliar|triliun|ribu|million|billion|trillion)?/gi;
    var out = [];
    var m;
    while ((m = re.exec(text)) !== null) {
      var token = m[0].trim();
      // Skip bare years 1900-2099: a year is context, not a statistic.
      if (/^(19|20)\d{2}$/.test(token)) continue;
      if (token) out.push({ evidence: token, index: m.index });
      if (out.length >= 12) break;
    }
    return out;
  }

  function hasDate(text, lower) {
    if (/\b\d{4}-\d{2}-\d{2}\b/.test(text)) return true;
    if (/\b\d{1,2}\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}\b/i.test(text)) return true;
    if (/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4}\b/i.test(text)) return true;
    return false;
  }

  function detectTopics(lower) {
    var found = [];
    Object.keys(TOPICS).forEach(function (topic) {
      var hit = TOPICS[topic].some(function (w) { return lower.indexOf(w) !== -1; });
      if (hit) found.push(topic);
    });
    return found;
  }

  function levelFor(score) {
    if (score >= 75) return { id: 'very-high', labelId: 'Sangat tinggi', labelEn: 'Very high' };
    if (score >= 50) return { id: 'high', labelId: 'Tinggi', labelEn: 'High' };
    if (score >= 25) return { id: 'medium', labelId: 'Sedang', labelEn: 'Medium' };
    return { id: 'low', labelId: 'Rendah', labelEn: 'Low' };
  }

  function analyzeClaim(rawText) {
    var text = (rawText == null ? '' : String(rawText));
    var truncated = text.length > MAX_INPUT;
    if (truncated) text = text.slice(0, MAX_INPUT);
    var trimmed = text.trim();
    if (!trimmed) {
      return { ok: false, error: 'empty', messageId: 'Tempel klaim dulu, lalu analisis.', messageEn: 'Paste a claim first, then analyze.' };
    }
    var lower = trimmed.toLowerCase();
    var signals = [];
    function add(id, labelId, labelEn, points, max, hits, explainId, explainEn) {
      if (points <= 0) return;
      signals.push({
        id: id, labelId: labelId, labelEn: labelEn,
        points: Math.min(points, max), max: max,
        evidence: hits.map(function (h) { return h.evidence; }),
        explainId: explainId, explainEn: explainEn
      });
    }

    var sensational = findPhrases(trimmed, lower, LEXICONS.sensational);
    add('sensational', 'Bahasa sensasional / clickbait', 'Sensational / clickbait language',
      sensational.length * 6, 18, sensational,
      'Kata pemicu emosi/rasa penasaran membuat klaim terasa besar sebelum buktinya diperiksa.',
      'Emotion/curiosity triggers make a claim feel big before its evidence is checked.');

    var share = findPhrases(trimmed, lower, LEXICONS.shareBait);
    var urgency = findPhrases(trimmed, lower, LEXICONS.urgency);
    add('share-bait', 'Ajakan menyebar / urgensi', 'Share-bait / urgency',
      share.length * 9 + urgency.length * 4, 22, share.concat(urgency),
      'Tekanan "sebarkan sebelum dihapus" adalah pola klasik agar orang membagikan sebelum berpikir.',
      '"Share before it is deleted" pressure is a classic pattern to get shares before thought.');

    var sources = findPhrases(trimmed, lower, NAMED_SOURCES);
    var hasLink = /https?:\/\/\S+/i.test(trimmed) || /\bdoi\s*:/i.test(trimmed);
    var numbers = findNumbers(trimmed);
    if (numbers.length && !sources.length && !hasLink) {
      add('unsourced-numbers', 'Angka tanpa sumber', 'Numbers without a source',
        7 + numbers.length * 3, 18, numbers,
        'Angka terlihat presisi, tetapi tidak ada sumber bernama/tautan untuk memeriksa asalnya.',
        'Numbers look precise, but there is no named source/link to check where they came from.');
    }

    var absolute = findPhrases(trimmed, lower, LEXICONS.absolute);
    add('absolute', 'Klaim mutlak / janji ajaib', 'Absolute claims / miracle promises',
      absolute.length * 6, 18, absolute,
      'Klaim "100%/dijamin/tanpa efek samping" hampir tidak pernah benar untuk hal kompleks.',
      '"100% / guaranteed / no side effects" is almost never true for complex things.');

    var anonymous = findPhrases(trimmed, lower, LEXICONS.anonymous);
    add('anonymous', 'Atribusi anonim / konspirasi', 'Anonymous attribution / conspiracy framing',
      anonymous.length * 7, 18, anonymous,
      '"Katanya / sumber terpercaya / mereka menyembunyikan" tidak bisa diverifikasi siapa pun.',
      '"They say / trusted source / they are hiding it" cannot be verified by anyone.');

    var emotional = findPhrases(trimmed, lower, LEXICONS.emotional);
    add('emotional', 'Muatan emosi / permusuhan', 'Emotional / hostile loading',
      emotional.length * 5, 15, emotional,
      'Kemarahan dan rasa takut menurunkan keinginan memeriksa fakta.',
      'Anger and fear reduce the desire to check facts.');

    // Formatting: shouting caps, punctuation pile-ups, emoji density.
    var letters = trimmed.replace(/[^A-Za-zÀ-ÿ]/g, '');
    var caps = trimmed.replace(/[^A-ZÀ-Þ]/g, '');
    var capsRatio = letters.length ? caps.length / letters.length : 0;
    var bangs = (trimmed.match(/!/g) || []).length;
    var questions = (trimmed.match(/\?/g) || []).length;
    var emojis = (trimmed.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length;
    var fmtPoints = 0; var fmtEvidence = [];
    if (letters.length >= 20 && capsRatio > 0.35) { fmtPoints += 8; fmtEvidence.push(Math.round(capsRatio * 100) + '% CAPS'); }
    else if (letters.length >= 20 && capsRatio > 0.2) { fmtPoints += 4; fmtEvidence.push(Math.round(capsRatio * 100) + '% CAPS'); }
    if (bangs >= 3) { fmtPoints += 5; fmtEvidence.push(bangs + '× !!!'); }
    if (questions >= 3) { fmtPoints += 3; fmtEvidence.push(questions + '× ???'); }
    if (emojis >= 4) { fmtPoints += 3; fmtEvidence.push(emojis + '× emoji'); }
    add('formatting', 'Format berteriak', 'Shouting formatting',
      fmtPoints, 14, fmtEvidence.map(function (e) { return { evidence: e }; }),
      'Huruf besar dan tanda seru beruntun menekan pembaca, bukan memberi bukti.',
      'ALL CAPS and exclamation pile-ups pressure the reader instead of providing evidence.');

    var datePresent = hasDate(trimmed, lower);
    // Missing context only amplifies other signals: a plain announcement
    // with no source is not, by itself, manipulation.
    var hasOtherSignals = signals.length > 0;
    if (hasOtherSignals && trimmed.length >= 80 && !sources.length && !hasLink && !datePresent) {
      add('missing-context', 'Tanpa konteks yang bisa dicek', 'No checkable context',
        9, 9, [{ evidence: 'sumber/link/tanggal: ∅' }],
        'Klaim panjang tanpa sumber/tautan/tanggal sulit ditelusuri ke kejadian aslinya.',
        'A long claim with no source/link/date is hard to trace back to the original event.');
    } else if (hasOtherSignals && !sources.length && !hasLink && trimmed.length >= 40) {
      add('missing-context', 'Tanpa konteks yang bisa dicek', 'No checkable context',
        4, 9, [{ evidence: 'sumber/link: ∅' }],
        'Tidak ada sumber bernama/tautan yang bisa dibuka untuk memeriksa.',
        'No named source/link to open and inspect.');
    }

    // Protective signals (transparent deductions).
    var protective = [];
    function protect(id, labelId, labelEn, points, evidence) {
      protective.push({ id: id, labelId: labelId, labelEn: labelEn, points: points, evidence: evidence });
    }
    if (sources.length) protect('named-source', 'Sumber bernama', 'Named source', -10,
      sources.map(function (h) { return h.evidence; }));
    if (hasLink) protect('link', 'Ada tautan/DOI', 'Link/DOI present', -6,
      [(trimmed.match(/https?:\/\/\S+/i) || ['doi:'])[0]]);
    if (datePresent) protect('date', 'Ada tanggal spesifik', 'Specific date present', -4, ['📅']);
    var hedging = findPhrases(trimmed, lower, HEDGING);
    if (hedging.length) protect('hedging', 'Bahasa terukur/hati-hati', 'Measured, hedged language', -5,
      hedging.map(function (h) { return h.evidence.trim(); }));

    var riskPoints = signals.reduce(function (a, s) { return a + s.points; }, 0);
    var deduction = protective.reduce(function (a, p) { return a + p.points; }, 0);
    var rawScore = Math.round(riskPoints + deduction);
    var score = Math.max(0, Math.min(100, rawScore));
    var level = levelFor(score);
    var topics = detectTopics(lower);

    var checklist = buildChecklist({
      share: share.length > 0, numbers: numbers.length > 0,
      sourced: sources.length > 0 || hasLink, topics: topics,
      anonymous: anonymous.length > 0, datePresent: datePresent
    });

    return {
      ok: true,
      score: score,
      rawScore: rawScore,
      level: level,
      signals: signals.sort(function (a, b) { return b.points - a.points; }),
      protective: protective,
      checklist: checklist,
      topics: topics,
      stats: {
        chars: trimmed.length,
        words: trimmed.split(/\s+/).filter(Boolean).length,
        numbers: numbers.length,
        capsRatio: Math.round(capsRatio * 100) / 100,
        truncated: truncated
      },
      verdictId: verdict(score, 'id'),
      verdictEn: verdict(score, 'en'),
      disclaimerId: 'Skor ini heuristik bahasa lokal, bukan penilaian kebenaran. Klaim bisa saja benar meski skor tinggi, atau salah meski skor rendah — verifikasi tetap wajib.',
      disclaimerEn: 'This score is a local language heuristic, not a truth verdict. A claim can be true with a high score, or false with a low one — verification is still required.'
    };
  }

  function verdict(score, lang) {
    if (lang === 'en') {
      if (score >= 75) return 'Pause. Many manipulation patterns — do not share before verifying.';
      if (score >= 50) return 'Be careful. Several risk signals — verify the source first.';
      if (score >= 25) return 'Some caution signals — a quick cross-check is worthwhile.';
      return 'Few risk signals in the wording. Still not proof it is true.';
    }
    if (score >= 75) return 'Berhenti dulu. Banyak pola manipulasi — jangan bagikan sebelum verifikasi.';
    if (score >= 50) return 'Hati-hati. Beberapa sinyal risiko — periksa sumbernya dulu.';
    if (score >= 25) return 'Ada sinyal kehati-hatian — layak dicek silang sebentar.';
    return 'Sedikit sinyal risiko pada bahasanya. Tetap bukan bukti klaim ini benar.';
  }

  function buildChecklist(ctx) {
    var items = [];
    function item(id, idText, enText) { items.push({ id: id, labelId: idText, labelEn: enText }); }
    if (ctx.share) item('pause-share',
      'Jangan bagikan dulu — tekanan "sebarkan sekarang" adalah alasan untuk berhenti, bukan mempercepat.',
      'Do not share yet — "share now" pressure is a reason to pause, not to hurry.');
    item('find-original',
      'Temukan sumber aslinya (siapa pertama kali mengklaim, kapan, di mana).',
      'Find the original source (who claimed it first, when, where).');
    item('cross-check',
      'Cari liputan yang sama di minimal 2 media/lembaga independen.',
      'Look for the same story in at least 2 independent outlets/institutions.');
    if (ctx.numbers) item('check-numbers',
      'Periksa angkanya di data resmi (BPS/BMKG/kementerian/lembaga terkait), bukan di tangkapan layar.',
      'Check the numbers against official data, not a screenshot.');
    if (!ctx.datePresent) item('check-date',
      'Periksa tanggal & konteks: foto/video lama sering beredar lagi seolah baru.',
      'Check date & context: old photos/videos often recirculate as if new.');
    if (ctx.topics.indexOf('health') !== -1) item('health-authority',
      'Untuk klaim kesehatan: cek Kemenkes/WHO dan tanya tenaga medis sebelum mencoba apa pun.',
      'For health claims: check the health ministry/WHO and ask a clinician before trying anything.');
    if (ctx.topics.indexOf('finance') !== -1) item('finance-authority',
      'Untuk klaim uang/investasi: cek izinnya di OJK/Bank Indonesia; janji untung pasti = tanda bahaya.',
      'For money/investment claims: check licensing with the regulator; guaranteed profit = red flag.');
    if (ctx.topics.indexOf('disaster') !== -1) item('disaster-authority',
      'Untuk bencana: hanya ikuti info resmi BMKG/BNPB/pemerintah daerah setempat.',
      'For disasters: follow only official agency/local government information.');
    if (ctx.anonymous) item('name-the-source',
      'Tanyakan: siapa persisnya "sumber terpercaya" itu? Kalau tidak bisa disebut, anggap belum terbukti.',
      'Ask: who exactly is that "trusted source"? If unnamed, treat it as unproven.');
    item('search-factcheck',
      'Cari judul/klaimnya di situs cek fakta (mis. TurnBackHoax, AFP Fact Check, Reuters Fact Check).',
      'Search the claim on fact-check sites (e.g. TurnBackHoax, AFP/Reuters Fact Check).');
    return items;
  }

  // Highlight evidence phrases in the original text, HTML-escaped first so a
  // pasted <script> can never execute. Overlapping hits are merged simply
  // by preferring the earliest, longest match.
  function highlightEvidence(text, phrases) {
    var clean = String(text == null ? '' : text).slice(0, MAX_INPUT);
    var lower = clean.toLowerCase();
    var spans = [];
    (phrases || []).forEach(function (p) {
      if (!p || p.length < 3) return;
      var idx = lower.indexOf(String(p).toLowerCase());
      if (idx !== -1) spans.push({ start: idx, end: idx + String(p).length });
    });
    spans.sort(function (a, b) { return a.start - b.start || b.end - a.end; });
    var merged = [];
    spans.forEach(function (s) {
      var last = merged[merged.length - 1];
      if (last && s.start < last.end) last.end = Math.max(last.end, s.end);
      else merged.push({ start: s.start, end: s.end });
    });
    var out = ''; var pos = 0;
    merged.forEach(function (s) {
      out += escapeHtml(clean.slice(pos, s.start));
      out += '<mark>' + escapeHtml(clean.slice(s.start, s.end)) + '</mark>';
      pos = s.end;
    });
    out += escapeHtml(clean.slice(pos));
    return out;
  }

  var EXAMPLES = [
    {
      id: 'hoax-health',
      labelId: 'Contoh: obat ajaib viral',
      labelEn: 'Example: viral miracle cure',
      text: 'VIRAL!!! TERBONGKAR rahasia yang disembunyikan dari publik! Ramuan ajaib ini menyembuhkan semua penyakit 100% tanpa efek samping, dokter terkejut! Katanya 9 dari 10 pasien sembuh total dalam 3 hari. SEBARKAN sebelum dihapus, mereka tidak ingin kamu tahu!!!'
    },
    {
      id: 'sourced-news',
      labelId: 'Contoh: berita bersumber',
      labelEn: 'Example: sourced news',
      text: 'Menurut BMKG, gempa berkekuatan magnitudo 5,2 terjadi pada 12 Desember 2026 pukul 08.14 WIB di kedalaman 18 km. Berdasarkan data BMKG, gempa ini diperkirakan tidak berpotensi tsunami, dan warga diimbau tetap tenang serta mengikuti informasi resmi.'
    },
    {
      id: 'investment-scam',
      labelId: 'Contoh: investasi pasti untung',
      labelEn: 'Example: guaranteed-profit investment',
      text: 'Kesempatan terakhir! Investasi ini dijamin pasti kaya, keuntungan 300% dalam 30 hari tanpa risiko, anti gagal! Sumber terpercaya bilang elite global menyembunyikan cara ini. Buruan daftar dan bagikan ke semua kontakmu sebelum diblokir!'
    },
    {
      id: 'english-bait',
      labelId: 'Contoh: clickbait Inggris',
      labelEn: 'Example: English clickbait',
      text: 'SHOCKING bombshell they don\'t want you to know! Doctors are shocked by this miracle cure that cures all disease, guaranteed, no side effects. Share before it\'s deleted — send to everyone NOW!!!'
    },
    {
      id: 'neutral',
      labelId: 'Contoh: pengumuman netral',
      labelEn: 'Example: neutral announcement',
      text: 'Perpustakaan kampus akan tutup lebih awal pada hari Jumat untuk pemeliharaan sistem. Layanan peminjaman daring tetap tersedia, dan jam operasional normal kembali pada hari Senin.'
    }
  ];

  return {
    analyzeClaim: analyzeClaim,
    highlightEvidence: highlightEvidence,
    escapeHtml: escapeHtml,
    EXAMPLES: EXAMPLES,
    MAX_INPUT: MAX_INPUT,
    version: '1.0.0'
  };
});
