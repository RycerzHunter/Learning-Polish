(() => {
  "use strict";

  // ── 1. CHECK ALL 4 SPLIT DATA FILES ────────────────────────────────────────
  const missing = [];
  if (!window.POLISH_HUB_PROFILE) missing.push("profile.js");
  if (!window.POLISH_HUB_LESSONS) missing.push("lessons.js");
  if (!window.POLISH_HUB_VOCAB) missing.push("vocab.js");
  if (!window.POLISH_HUB_READING) missing.push("reading.js");
  if (missing.length) {
    const errEl = document.getElementById("load-error");
    if (errEl) {
      errEl.textContent = `Could not load ${missing.join(", ")}. Make sure all site files sit in the same folder with exact lowercase names.`;
      errEl.classList.remove("hidden");
    }
    return;
  }

  const STORAGE_KEY_V3 = "pl_hub_state_v3";
  const STORAGE_KEY_V2 = "pl_hub_state_v2";
  const STORAGE_KEY_V1 = "pl_hub_overrides_v1";
  const DAILY_GOAL = 10;
  const VALID_SPEEDS = ["0.5", "0.65", "0.8", "1", "1.25", "1.5"];
  const WORD_CHARS = "A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż";

  const SOURCE_LABELS = {
    notebook: "Notebook",
    lesson10: "Lesson 10",
    lingvist: "Lingvist",
    inferred: "Inferred A2",
    gf: "From Her",
    krok1: "Krok 1",
    krok2: "Krok 2"
  };

  const ROOT_REGEX_OVERRIDES = {
    "czyn-": `(?:czynnik|przyczyn|czyn)[${WORD_CHARS}]*`,
    "ży-": `(?:życi|żyć|żyj|żył|żyw|przeży)[${WORD_CHARS}]*`,
    "znaj-/zna-": `(?:zna(?:ć|m|sz|my|cie|ł|n)|poznam|pozna|znajom|uzna|ozna)[${WORD_CHARS}]*`,
    "mów-/mow-": `(?:mów|rozmow|rozmaw|omów|powied|odpowied)[${WORD_CHARS}]*`,
    "wiedz-/powied-": `(?:wiedzi|wiem(?![${WORD_CHARS}])|wiesz(?![${WORD_CHARS}])|wie(?![${WORD_CHARS}])|wiemy(?![${WORD_CHARS}])|wiecie(?![${WORD_CHARS}])|powied|odpowied|wypowied)[${WORD_CHARS}]*`,
    "rob-": `(?:robi|zrobi|robót|przerob|dorob)[${WORD_CHARS}]*`,
    "być-": `(?:być|był|będ|bądź)[${WORD_CHARS}]*`
  };

  const PROPER_NOUNS = new Set([
    "hunter", "łodzi", "łódź", "polsce", "polska", "polską", "polski", "polskiego",
    "ameryce", "amerykaninem", "mustanga", "konfederacja", "sławomira", "mentzena",
    "wielkanoc", "krakowa", "kraków", "warszawy", "warszawa", "gdańska", "gdańsk",
    "tomka", "anna", "marek"
  ]);

  const QUIZ_STOPWORDS = new Set([
    "jest", "są", "będzie", "było", "był", "była", "nie", "tak", "czy", "albo",
    "ale", "więc", "dla", "bez", "pod", "nad", "przy", "przed", "przez", "jako",
    "tego", "tej", "tym", "tę", "ten", "ta", "to", "już", "jeszcze", "tutaj", "tam",
    "może", "tylko", "żeby", "który", "która", "które", "bardzo", "trochę", "się",
    "mnie", "tobie", "tobą", "ciebie", "nami", "wami", "jaki", "jakie", "gdzie", "kiedy",
    "sobie", "moim", "mojej", "naszej", "nasze", "pana", "pani", "państwa", "oraz"
  ]);

  const TAB_SUBTABS = {
    study: ["lessons", "reading", "vocab"],
    practice: ["blank", "cards", "wordbuilder", "dictation", "scramble", "cases"],
    together: ["fromher", "daily5", "mistake", "journal"],
    progress: ["test", "profile"],
    builder: []
  };

  // ── 2. DATE & STORAGE HELPERS (Preserves v3, migrates v2 & v1) ─────────────
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function localDateStr(offsetDays = 0) {
    const d = new Date();
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function defaultStore() {
    return {
      addedLessons: [],
      addedWords: [],
      addedSentences: [],
      addedFromHerLessons: [],
      addedFromHerWords: [],
      addedFromHerSentences: [],
      savedChallenges: [],
      savedMistakes: [],
      deletedFromHerIds: {},
      completedLessons: {},
      flaggedSentences: {},
      flaggedWords: {},
      workbookProgress: {},
      profileOverrides: null,
      testHistory: [],
      quizStats: { right: 0, total: 0, streak: 0 },
      journalEntries: [],
      dailyLog: { date: localDateStr(), count: 0, lastCompletedDate: "", streak: 0 },
      dirtyFlags: { lessons: false, vocab: false, profile: false, fromher: false },
      audioPrefs: { speed: "1", voiceURI: "" },
      dark: false
    };
  }

  function loadStore() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY_V3) || "null"); } catch { raw = null; }

    if (!raw) {
      let v2 = null;
      try { v2 = JSON.parse(localStorage.getItem(STORAGE_KEY_V2) || "null"); } catch { v2 = null; }
      raw = defaultStore();

      if (v2 && typeof v2 === "object") {
        if (Array.isArray(v2.addedLessons)) raw.addedLessons = v2.addedLessons;
        if (Array.isArray(v2.addedWords)) raw.addedWords = v2.addedWords;
        if (Array.isArray(v2.addedSentences)) raw.addedSentences = v2.addedSentences;
        if (v2.completedLessons && typeof v2.completedLessons === "object") raw.completedLessons = v2.completedLessons;
        if (v2.flaggedSentences && typeof v2.flaggedSentences === "object") raw.flaggedSentences = v2.flaggedSentences;
        if (v2.flaggedWords && typeof v2.flaggedWords === "object") raw.flaggedWords = v2.flaggedWords;
        if (v2.workbookProgress && typeof v2.workbookProgress === "object") raw.workbookProgress = v2.workbookProgress;
        if (v2.profileOverrides && typeof v2.profileOverrides === "object") raw.profileOverrides = v2.profileOverrides;
        if (Array.isArray(v2.testHistory)) raw.testHistory = v2.testHistory;
        if (v2.quizStats && typeof v2.quizStats === "object") raw.quizStats = v2.quizStats;
        if (typeof v2.dark === "boolean") raw.dark = v2.dark;
        if (v2.audioPrefs && typeof v2.audioPrefs === "object") {
          raw.audioPrefs.voiceURI = String(v2.audioPrefs.voiceURI || "");
          raw.audioPrefs.speed = String(v2.audioPrefs.speed || "1");
        }
        raw.dirtyFlags.lessons = raw.addedLessons.length > 0 || raw.addedSentences.length > 0;
        raw.dirtyFlags.vocab = raw.addedWords.length > 0;
        raw.dirtyFlags.profile = Boolean(raw.profileOverrides);
      } else {
        try {
          const v1 = JSON.parse(localStorage.getItem(STORAGE_KEY_V1) || "null");
          if (v1 && typeof v1 === "object") {
            if (Array.isArray(v1.addedWords)) raw.addedWords = v1.addedWords;
            if (Array.isArray(v1.addedSentences)) {
              raw.addedSentences = v1.addedSentences;
            } else if (v1.addedSentences && typeof v1.addedSentences === "object") {
              Object.entries(v1.addedSentences).forEach(([lessonId, arr]) => {
                if (Array.isArray(arr)) {
                  arr.forEach((s) => {
                    if (s && s.pl && s.en) raw.addedSentences.push({ lessonId, pl: s.pl, en: s.en });
                  });
                }
              });
            }
            if (typeof v1.dark === "boolean") raw.dark = v1.dark;
            raw.dirtyFlags.lessons = raw.addedSentences.length > 0;
            raw.dirtyFlags.vocab = raw.addedWords.length > 0;
          }
        } catch { /* ignore */ }
      }
    }

    const base = defaultStore();
    raw.addedLessons = Array.isArray(raw.addedLessons) ? raw.addedLessons : [];
    raw.addedWords = Array.isArray(raw.addedWords) ? raw.addedWords : [];
    raw.addedSentences = Array.isArray(raw.addedSentences) ? raw.addedSentences : [];
    raw.addedFromHerLessons = Array.isArray(raw.addedFromHerLessons) ? raw.addedFromHerLessons : [];
    raw.addedFromHerWords = Array.isArray(raw.addedFromHerWords) ? raw.addedFromHerWords : [];
    raw.addedFromHerSentences = Array.isArray(raw.addedFromHerSentences) ? raw.addedFromHerSentences : [];
    raw.savedChallenges = Array.isArray(raw.savedChallenges) ? raw.savedChallenges : [];
    raw.savedMistakes = Array.isArray(raw.savedMistakes) ? raw.savedMistakes : [];
    raw.deletedFromHerIds = raw.deletedFromHerIds && typeof raw.deletedFromHerIds === "object" ? raw.deletedFromHerIds : {};
    raw.completedLessons = raw.completedLessons && typeof raw.completedLessons === "object" ? raw.completedLessons : {};
    raw.flaggedSentences = raw.flaggedSentences && typeof raw.flaggedSentences === "object" ? raw.flaggedSentences : {};
    raw.flaggedWords = raw.flaggedWords && typeof raw.flaggedWords === "object" ? raw.flaggedWords : {};
    raw.workbookProgress = raw.workbookProgress && typeof raw.workbookProgress === "object" ? raw.workbookProgress : {};
    raw.testHistory = Array.isArray(raw.testHistory) ? raw.testHistory : [];
    raw.journalEntries = Array.isArray(raw.journalEntries) ? raw.journalEntries : [];
    raw.quizStats = Object.assign({}, base.quizStats, raw.quizStats || {});
    raw.dailyLog = Object.assign({}, base.dailyLog, raw.dailyLog || {});
    raw.dirtyFlags = Object.assign({}, base.dirtyFlags, raw.dirtyFlags || {});
    raw.audioPrefs = Object.assign({}, base.audioPrefs, raw.audioPrefs || {});
    if (!VALID_SPEEDS.includes(String(raw.audioPrefs.speed))) {
      raw.audioPrefs.speed = "1";
    }
    return raw;
  }

  let store = loadStore();
  let DATA = null;

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY_V3, JSON.stringify(store));
    } catch { /* ignore */ }
  }

  const esc = (s) => String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  const norm = (s) => String(s ?? "").toLowerCase().trim();
  const escapeRegExp = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const sentKey = (lessonId, idx) => `${lessonId}::${idx}`;
  const wordKey = (w) => `${norm(w.pl)}||${norm(w.en)}`;

  function slugify(s) {
    return String(s || "item")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/ł/g, "l")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "item";
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function rebuildData() {
    const profileBase = clone(window.POLISH_HUB_PROFILE);
    if (store.profileOverrides && typeof store.profileOverrides === "object") {
      profileBase.profile = Object.assign({}, profileBase.profile, store.profileOverrides);
    }

    const lessons = clone(window.POLISH_HUB_LESSONS);
    const seenLessonIds = new Set(lessons.map((l) => l.id));
    const legacyGfLessons = [];
    store.addedLessons.forEach((nl) => {
      if (!nl || !nl.id) return;
      if (nl.source === "gf") {
        legacyGfLessons.push(nl);
        return;
      }
      if (!seenLessonIds.has(nl.id)) {
        lessons.push(clone(nl));
        seenLessonIds.add(nl.id);
      }
    });

    store.addedSentences.forEach((s) => {
      if (!s || !s.lessonId || !s.pl || !s.en) return;
      if (s.source === "gf") return;
      const target = lessons.find((l) => l.id === s.lessonId);
      if (!target) return;
      const dup = target.sentences.some((ex) => norm(ex.pl) === norm(s.pl) && norm(ex.en) === norm(s.en));
      if (!dup) {
        target.sentences.push({
          pl: s.pl,
          en: s.en,
          source: s.source || undefined,
          patterns: s.patterns || undefined,
          note: s.note || undefined,
          isAdded: true
        });
      }
    });

    const vocab = clone(window.POLISH_HUB_VOCAB);
    const seenWordKeys = new Set(vocab.map((w) => wordKey(w)));
    const legacyGfWords = [];
    store.addedWords.forEach((w) => {
      if (!w || !w.pl || !w.en) return;
      if (w.source === "gf") {
        legacyGfWords.push(w);
        return;
      }
      const k = wordKey(w);
      if (!seenWordKeys.has(k)) {
        vocab.push(clone(w));
        seenWordKeys.add(k);
      }
    });

    // Separate From Her space (loaded from fromher.js + local additions)
    const fhBase = clone(window.POLISH_HUB_FROM_HER || { lessons: [], words: [], challenges: [], mistakes: [] });
    const fhLessons = Array.isArray(fhBase.lessons) ? fhBase.lessons : [];
    const seenFhLessonIds = new Set(fhLessons.map((l) => l.id));
    const seenFhTitles = new Set(fhLessons.map((l) => norm(l.title)));
    [...store.addedFromHerLessons, ...legacyGfLessons].forEach((nl) => {
      if (!nl || !nl.id) return;
      if (!seenFhLessonIds.has(nl.id) && !seenFhTitles.has(norm(nl.title))) {
        fhLessons.push(clone({ ...nl, source: "gf" }));
        seenFhLessonIds.add(nl.id);
        seenFhTitles.add(norm(nl.title));
      }
    });
    store.addedFromHerSentences.forEach((s) => {
      if (!s || !s.lessonId || !s.pl || !s.en) return;
      const target = fhLessons.find((l) => l.id === s.lessonId);
      if (!target) return;
      const dup = target.sentences.some((ex) => norm(ex.pl) === norm(s.pl) && norm(ex.en) === norm(s.en));
      if (!dup) {
        target.sentences.push({
          pl: s.pl,
          en: s.en,
          patterns: s.patterns || undefined,
          note: s.note || undefined
        });
      }
    });
    fhLessons.forEach((l, i) => { l.number = i + 1; });

    const fhWords = Array.isArray(fhBase.words) ? fhBase.words : [];
    const seenFhWords = new Set(fhWords.map((w) => wordKey(w)));
    [...store.addedFromHerWords, ...legacyGfWords].forEach((w) => {
      if (!w || !w.pl || !w.en) return;
      const k = wordKey(w);
      if (!seenFhWords.has(k)) {
        fhWords.push(clone({ ...w, source: "gf" }));
        seenFhWords.add(k);
      }
    });

    const delIds = store.deletedFromHerIds || {};
    const fhChallenges = [];
    const seenChalIds = new Set();
    [...(Array.isArray(fhBase.challenges) ? fhBase.challenges : []), ...store.savedChallenges].forEach((ch) => {
      if (!ch || !ch.id || delIds[ch.id] || seenChalIds.has(ch.id)) return;
      fhChallenges.push(clone(ch));
      seenChalIds.add(ch.id);
    });

    const fhMistakes = [];
    const seenMistIds = new Set();
    [...(Array.isArray(fhBase.mistakes) ? fhBase.mistakes : []), ...store.savedMistakes].forEach((ms) => {
      if (!ms || !ms.id || delIds[ms.id] || seenMistIds.has(ms.id)) return;
      fhMistakes.push(clone(ms));
      seenMistIds.add(ms.id);
    });

    const reading = clone(window.POLISH_HUB_READING);

    DATA = {
      meta: profileBase.meta,
      categories: profileBase.categories,
      profile: profileBase.profile,
      workbooks: profileBase.workbooks,
      lessons,
      vocab,
      fromHer: {
        lessons: fhLessons,
        words: fhWords,
        challenges: fhChallenges,
        mistakes: fhMistakes
      },
      passages: Array.isArray(reading.passages) ? reading.passages : [],
      grammarPatterns: Array.isArray(reading.grammarPatterns) ? reading.grammarPatterns : [],
      a2Test: Array.isArray(reading.a2Test) ? reading.a2Test : [],
      teacherPrompts: reading.teacherPrompts && typeof reading.teacherPrompts === "object" ? reading.teacherPrompts : {},
      caseSprints: Array.isArray(reading.caseSprints) ? reading.caseSprints : [],
      builtInMistakes: Array.isArray(reading.builtInMistakes) ? reading.builtInMistakes : []
    };
  }
  rebuildData();

  // ── 3. UI STATE & PLUGIN HOOKS ─────────────────────────────────────────────
  const ui = {
    tab: "study",
    subtab: {
      study: "lessons",
      practice: "blank",
      together: "fromher",
      progress: "test"
    },
    category: "All",
    patternFilter: null,
    lessonReviewOnly: false,
    lessonTeacherMode: false,
    activeLessonId: DATA.lessons[0]?.id || "",
    vocabSource: "all",
    vocabCat: "All",
    vocabRoot: null,
    vocabUnit: null,
    vocabReviewOnly: false,
    expandedVariants: {},
    readingTopic: "All",
    readingAnswers: {},
    readingShowEn: {},
    readingTeacherMode: {},
    search: "",
    recall: "off",
    gfMode: false,
    quizCurrent: null,
    quizAnswered: false,
    quizFeedback: null,
    cardDeck: [],
    cardMastered: 0,
    cardFlipped: false,
    cardCustomList: null,
    testActive: false,
    testSubmitted: false,
    testAnswers: {}
  };

  const subtabHooks = {};
  const hashHooks = [];
  const refreshHooks = [];

  // ── 4. UTILITIES, CLIPBOARD, DAILY GOAL & DIRTY INDICATORS ─────────────────
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function copyText(text, successMsg = "Copied!") {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast(successMsg))
        .catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg = "Copied!") {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg);
    } catch {
      showToast("Copy failed — select manually.");
    }
    document.body.removeChild(ta);
  }

  function badgeHtml(src) {
    const key = src || "notebook";
    return `<span class="badge badge-${esc(key)}">${esc(SOURCE_LABELS[key] || key)}</span>`;
  }

  function syncDailyDay() {
    const today = localDateStr();
    const yest = localDateStr(-1);
    if (store.dailyLog.date !== today) {
      store.dailyLog.date = today;
      store.dailyLog.count = 0;
    }
    if (store.dailyLog.lastCompletedDate && store.dailyLog.lastCompletedDate !== today && store.dailyLog.lastCompletedDate !== yest) {
      store.dailyLog.streak = 0;
    }
  }

  function logStudyAction(amount = 1) {
    syncDailyDay();
    const today = localDateStr();
    const yest = localDateStr(-1);
    store.dailyLog.count += amount;
    if (store.dailyLog.count >= DAILY_GOAL && store.dailyLog.lastCompletedDate !== today) {
      store.dailyLog.streak = store.dailyLog.lastCompletedDate === yest
        ? (store.dailyLog.streak || 0) + 1
        : 1;
      store.dailyLog.lastCompletedDate = today;
      showToast(`Daily goal hit (${DAILY_GOAL}/${DAILY_GOAL})! Streak: ${store.dailyLog.streak}d`);
    }
    saveStore();
    renderHeader();
  }

  function updateDirtyIndicators() {
    const df = store.dirtyFlags || {};
    const anyDirty = Boolean(df.lessons || df.vocab || df.profile || df.fromher);
    document.getElementById("unsaved-tab-dot")?.classList.toggle("hidden", !anyDirty);
    document.querySelectorAll("[data-dot]").forEach((el) => {
      const k = el.dataset.dot;
      el.classList.toggle("hidden", !df[k]);
    });
    const profHint = document.getElementById("profile-unsaved-hint");
    if (profHint) {
      if (df.profile) {
        profHint.textContent = "● Unsaved profile changes in this browser — click Download profile.js to save to GitHub.";
        profHint.classList.add("dirty");
      } else {
        profHint.textContent = "Saves in this browser first; click Download profile.js to update GitHub.";
        profHint.classList.remove("dirty");
      }
    }
  }

  function allPatterns() {
    const set = new Set();
    DATA.lessons.forEach((l) => l.sentences.forEach((s) => (s.patterns || []).forEach((p) => set.add(p))));
    return [...set].sort();
  }

  function matchesRootFamily(rf, text) {
    if (!rf) return false;
    if (ROOT_REGEX_OVERRIDES[rf]) {
      const rx = new RegExp(`(?<![${WORD_CHARS}])${ROOT_REGEX_OVERRIDES[rf]}`, "i");
      return rx.test(text);
    }
    const prefixes = "(?:przy|roz|przed|prze|nad|pod|nie|od|po|za|na|wy|do|z|o|u|w)?";
    const stems = rf.split("/").map((p) => p.replace(/-/g, "").trim()).filter((p) => p.length >= 2);
    return stems.some((st) => {
      const rx = new RegExp(`(?<![${WORD_CHARS}])${prefixes}${escapeRegExp(st)}`, "i");
      return rx.test(text);
    });
  }

  function cleanPolishForTTS(text) {
    return String(text || "")
      .replace(/\(Formal:[^)]*\)/gi, "")
      .replace(/\(formal[^)]*\)/gi, "")
      .replace(/\(informal[^)]*\)/gi, "")
      .replace(/\(masculine\)|\(feminine\)/gi, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function updateHeaderOffset() {
    const hdr = document.querySelector(".site-header");
    if (hdr) {
      document.documentElement.style.setProperty("--header-h", `${Math.ceil(hdr.getBoundingClientRect().height)}px`);
    }
  }

  // ── 5. AUDIO ENGINE (Browser / Microsoft pl-PL Voices + Shadowing Auto-Play) ─
  let polishVoices = [];
  let speakDelayTimer = null;
  let shadowTimer = null;
  let shadowToken = 0;
  let isShadowing = false;

  function loadVoices() {
    const sel = document.getElementById("voice-select");
    const status = document.getElementById("audio-status");
    if (!sel) return;
    if (!("speechSynthesis" in window)) {
      sel.innerHTML = `<option value="">TTS unsupported</option>`;
      if (status) status.textContent = "Speech Synthesis unavailable in this browser.";
      return;
    }
    const all = window.speechSynthesis.getVoices() || [];
    polishVoices = all.filter((v) => v.lang && v.lang.toLowerCase().startsWith("pl"));
    if (!polishVoices.length) {
      sel.innerHTML = `<option value="">No pl-PL voice found</option>`;
      if (status) status.textContent = "Install Polish Text-to-speech in Windows Settings.";
      return;
    }
    if (status) status.textContent = `${polishVoices.length} Polish voice(s)`;
    sel.innerHTML = polishVoices.map((v) =>
      `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`
    ).join("");
    if (store.audioPrefs.voiceURI && polishVoices.some((v) => v.voiceURI === store.audioPrefs.voiceURI)) {
      sel.value = store.audioPrefs.voiceURI;
    } else {
      const preferred = polishVoices.find((v) => /natural|neural|paulina|zofia|marek|adam/i.test(v.name)) || polishVoices[0];
      store.audioPrefs.voiceURI = preferred.voiceURI;
      sel.value = preferred.voiceURI;
    }
  }

  function clearSpeakingHighlight() {
    document.querySelectorAll(".sentence-item.is-speaking").forEach((el) => el.classList.remove("is-speaking"));
  }

  function stopShadowing() {
    shadowToken += 1;
    isShadowing = false;
    clearTimeout(shadowTimer);
    shadowTimer = null;
    clearSpeakingHighlight();
    const btn = document.getElementById("play-lesson-btn");
    if (btn) btn.textContent = "▶ Play Lesson";
  }

  function stopAudio() {
    stopShadowing();
    clearTimeout(speakDelayTimer);
    speakDelayTimer = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function speakTTS(text, onDone = null, rateOverride = null) {
    const cleaned = cleanPolishForTTS(text);
    if (!cleaned) {
      if (onDone) onDone();
      return;
    }
    if (!("speechSynthesis" in window)) {
      showToast("Your browser doesn't support built-in text-to-speech.");
      if (onDone) onDone();
      return;
    }

    const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
    clearTimeout(speakDelayTimer);
    if (wasBusy) window.speechSynthesis.cancel();

    const startUtterance = () => {
      const utt = new SpeechSynthesisUtterance(cleaned);
      const chosen = polishVoices.find((v) => v.voiceURI === store.audioPrefs.voiceURI) || polishVoices[0];
      if (chosen) {
        utt.voice = chosen;
        utt.lang = chosen.lang || "pl-PL";
      } else {
        utt.lang = "pl-PL";
      }
      const rateNum = rateOverride !== null ? parseFloat(rateOverride) : parseFloat(store.audioPrefs.speed);
      utt.rate = Number.isFinite(rateNum) && rateNum >= 0.4 && rateNum <= 2 ? rateNum : 1;
      if (onDone) {
        utt.onend = () => onDone();
        utt.onerror = () => onDone();
      }
      window.speechSynthesis.speak(utt);
    };

    if (wasBusy) {
      speakDelayTimer = setTimeout(startUtterance, 45);
    } else {
      startUtterance();
    }
  }

  function startLessonShadowing(lesson, pairs) {
    if (isShadowing) {
      stopAudio();
      return;
    }
    if (!pairs.length) return;
    stopAudio();
    isShadowing = true;
    const myToken = shadowToken;
    const btn = document.getElementById("play-lesson-btn");
    if (btn) btn.textContent = "■ Stop Lesson";

    let cursor = 0;
    const playStep = () => {
      if (myToken !== shadowToken || !isShadowing) return;
      if (cursor >= pairs.length) {
        stopShadowing();
        showToast("Lesson audio finished!");
        return;
      }
      const { s, idx } = pairs[cursor];
      clearSpeakingHighlight();
      const row = document.querySelector(`[data-sent-row="${lesson.id}::${idx}"]`);
      if (row) {
        row.classList.add("is-speaking");
        row.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      cursor += 1;
      speakTTS(s.pl, () => {
        if (myToken !== shadowToken || !isShadowing) return;
        shadowTimer = setTimeout(playStep, 3000);
      });
    };
    playStep();
  }

  // ── 6. HEADER, THEME, RECALL & 5-TAB / SUB-TAB NAVIGATION ──────────────────
  function applyTheme() {
    document.body.classList.toggle("dark", Boolean(store.dark));
    document.getElementById("theme-toggle").textContent = store.dark ? "Light" : "Dark";
  }

  function setRecall(mode) {
    ui.recall = mode;
    document.body.classList.toggle("recall-pl-en", mode === "pl-en");
    document.body.classList.toggle("recall-en-pl", mode === "en-pl");
    document.querySelectorAll(".recall-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.recall === mode);
    });
    document.querySelectorAll(".revealed").forEach((el) => el.classList.remove("revealed"));
  }

  function cycleRecall() {
    const order = ["off", "pl-en", "en-pl"];
    const next = order[(order.indexOf(ui.recall) + 1) % order.length];
    setRecall(next);
    showToast(`Recall Mode: ${next === "off" ? "Normal" : next === "pl-en" ? "PL → EN" : "EN → PL"}`);
  }

  function renderHeader() {
    syncDailyDay();
    document.getElementById("site-title").textContent = DATA.meta.title;
    document.getElementById("site-meta").textContent =
      `Started ${DATA.meta.startDate} · ${DATA.meta.level} · Home: ${DATA.profile.city || "Poland"}`;
    document.getElementById("goal-pl").textContent = DATA.meta.goal.pl;
    document.getElementById("goal-pl-full").textContent = DATA.meta.goal.pl;
    document.getElementById("goal-en-full").textContent = `(${DATA.meta.goal.en})`;
    document.getElementById("idea-pl-full").textContent = DATA.meta.idea.pl;
    document.getElementById("idea-en-full").textContent = `(${DATA.meta.idea.en})`;
    document.getElementById("mission-pl").textContent = DATA.meta.mission.pl;
    document.getElementById("mission-en").textContent = DATA.meta.mission.en;

    const totalSentences = DATA.lessons.reduce((n, l) => n + l.sentences.length, 0);
    const doneCount = DATA.lessons.filter((l) => store.completedLessons[l.id]).length;
    const revSent = Object.values(store.flaggedSentences).filter(Boolean).length;
    const revWord = Object.values(store.flaggedWords).filter(Boolean).length;
    document.getElementById("stats-bar").innerHTML = `
      <span>${DATA.lessons.length} lessons (${doneCount} done) · ${totalSentences} sentences · ${DATA.vocab.length} words · ${revSent + revWord} ★</span>
      <span class="streak-pill" title="Logs +1 for each drill answer, journal entry, reading check, level test, or completed lesson">Today: ${store.dailyLog.count}/${DAILY_GOAL} · Streak: ${store.dailyLog.streak || 0}d</span>
    `;
    updateDirtyIndicators();
  }

  function updateHash(hashStr) {
    if (window.location.hash !== hashStr) {
      history.pushState(null, "", hashStr);
    }
  }

  function switchSection(tabName, subName = null, pushHash = true) {
    if (!(tabName in TAB_SUBTABS)) tabName = "study";
    const subs = TAB_SUBTABS[tabName];
    const resolvedSub = subs.length
      ? (subName && subs.includes(subName) ? subName : ui.subtab[tabName] || subs[0])
      : null;

    if ((tabName !== "study" || resolvedSub !== "lessons") && isShadowing) {
      stopAudio();
    }

    ui.tab = tabName;
    if (resolvedSub) ui.subtab[tabName] = resolvedSub;

    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tabName));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));

    if (subs.length) {
      document.querySelectorAll(`.subtab-btn[data-parent="${tabName}"]`).forEach((b) => {
        b.classList.toggle("active", b.dataset.subtab === resolvedSub);
      });
      subs.forEach((s) => {
        document.getElementById(`sub-${s}`)?.classList.toggle("hidden", s !== resolvedSub);
      });
    }

    if (pushHash) {
      if (tabName === "study" && resolvedSub === "lessons" && ui.activeLessonId) {
        updateHash(`#${ui.activeLessonId}`);
      } else if (tabName === "practice" && resolvedSub === "cards") {
        updateHash("#flashcards");
      } else if (tabName === "practice" && resolvedSub === "blank") {
        updateHash("#quiz");
      } else if (resolvedSub) {
        updateHash(`#${resolvedSub}`);
      } else {
        updateHash(`#${tabName}`);
      }
    }

    // Trigger lazy renders for built-in & plugin subtabs
    if (tabName === "study" && resolvedSub === "reading") renderReadingTab();
    if (tabName === "study" && resolvedSub === "vocab") renderVocab();
    if (tabName === "practice" && resolvedSub === "blank" && !ui.quizCurrent) loadNewQuizQuestion();
    if (tabName === "practice" && resolvedSub === "cards" && !ui.cardDeck.length) buildCardDeck();
    if (tabName === "progress" && resolvedSub === "test") renderTestTab();
    if (tabName === "progress" && resolvedSub === "profile") renderProfileTab();
    if (resolvedSub && typeof subtabHooks[resolvedSub] === "function") {
      subtabHooks[resolvedSub]();
    }
  }

  function applyHashRoute() {
    const raw = (window.location.hash || "").replace(/^#/, "").trim();
    if (!raw) return;

    // Allow activities.js to intercept shareable links (#challenge=... / #mistake=...)
    for (const fn of hashHooks) {
      if (fn(raw) === true) return;
    }

    const directMap = {
      study: ["study", null],
      lessons: ["study", "lessons"],
      reading: ["study", "reading"],
      vocab: ["study", "vocab"],
      practice: ["practice", null],
      quiz: ["practice", "blank"],
      blank: ["practice", "blank"],
      flashcards: ["practice", "cards"],
      cards: ["practice", "cards"],
      wordbuilder: ["practice", "wordbuilder"],
      dictation: ["practice", "dictation"],
      scramble: ["practice", "scramble"],
      cases: ["practice", "cases"],
      together: ["together", null],
      fromher: ["together", "fromher"],
      daily5: ["together", "daily5"],
      mistake: ["together", "mistake"],
      journal: ["together", "journal"],
      progress: ["progress", null],
      test: ["progress", "test"],
      profile: ["progress", "profile"],
      builder: ["builder", null]
    };

    if (directMap[raw]) {
      switchSection(directMap[raw][0], directMap[raw][1], false);
      return;
    }

    if (raw.startsWith("lessons/")) {
      const lid = raw.slice(8);
      if (DATA.lessons.some((l) => l.id === lid)) {
        ui.activeLessonId = lid;
        switchSection("study", "lessons", false);
        renderLessons();
        return;
      }
    }
    if (DATA.lessons.some((l) => l.id === raw)) {
      ui.activeLessonId = raw;
      switchSection("study", "lessons", false);
      renderLessons();
    }
  }

  // ── 7. WORD OF THE DAY & LESSONS TAB (Cheat-Sheet, Shadowing, Teacher Mode) ─
  function getDailyWord() {
    if (!DATA.vocab.length) return null;
    const key = localDateStr();
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++) {
      hash ^= key.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % DATA.vocab.length;
    return DATA.vocab[idx];
  }

  function renderWordOfTheDay() {
    const bar = document.getElementById("wotd-bar");
    if (!bar) return;
    const w = getDailyWord();
    if (!w) {
      bar.classList.add("hidden");
      return;
    }
    const wk = wordKey(w);
    const flagged = Boolean(store.flaggedWords[wk]);
    const varSummary = Array.isArray(w.variants) && w.variants.length
      ? `<span class="badge">+${w.variants.length} ${w.variants.length === 1 ? "form" : "forms"}: ${esc(w.variants.slice(0, 3).map((x) => x.form).join(", "))}${w.variants.length > 3 ? "…" : ""}</span>`
      : "";
    bar.innerHTML = `
      <div class="wotd-main">
        <span class="wotd-tag">Word of the Day</span>
        <span class="wotd-word">${esc(w.pl)}</span>
        <span class="en-sub">— ${esc(w.en)}</span>
        ${badgeHtml(w.source)}
        ${varSummary}
      </div>
      <div class="wotd-actions">
        <button type="button" class="audio-btn" data-speak-text="${esc(w.pl)}" title="Listen">🔊</button>
        <button type="button" class="flag-btn ${flagged ? "flagged" : ""}" data-flag-word="${esc(wk)}" title="Star for Review Queue">${flagged ? "★" : "☆"}</button>
        <button type="button" class="btn btn-sm" data-wotd-open="${esc(w.pl)}">Open in Vocab</button>
      </div>`;
  }

  function renderCheatSheet() {
    const grid = document.getElementById("cheat-sheet-grid");
    if (!grid) return;
    grid.innerHTML = DATA.grammarPatterns.map((gp) => `
      <div class="cheat-item">
        <div class="cheat-item-head">
          <strong>${esc(gp.pattern)}</strong>
          ${gp.filterable
            ? `<button type="button" class="pattern-tag" data-jump-pat="${esc(gp.pattern)}">Show Examples</button>`
            : `<span class="badge">Reference</span>`}
        </div>
        <div class="en-sub">${esc(gp.rule)}</div>
        <div class="cheat-ex">${esc(gp.examplePl)} <span class="en-sub">— ${esc(gp.exampleEn)}</span></div>
        ${gp.note ? `<div class="en-sub" style="margin-top:0.15rem;"><em>${esc(gp.note)}</em></div>` : ""}
      </div>
    `).join("");
  }

  function renderTeacherPromptsBox(keyId, titleText) {
    const prompts = DATA.teacherPrompts[keyId] || [
      { pl: "Opowiedz po polsku w dwóch zdaniach, czego dotyczy ta lekcja.", en: "Tell me in Polish in two sentences what this lesson is about." },
      { pl: "Wybierz trzy słowa stąd i ułóż z nimi własne zdania.", en: "Pick three words from here and make your own sentences with them." }
    ];
    return `
      <div class="teacher-prompts-box">
        <h4>
          <span>💬 Teacher Prompts — ${esc(titleText)}</span>
          <span class="en-sub">Ask out loud while your partner answers from memory</span>
        </h4>
        <ul class="teacher-prompt-list">
          ${prompts.map((pr, i) => `
            <li class="teacher-prompt-item">
              <div>
                <div><strong>${i + 1}. ${esc(pr.pl)}</strong></div>
                <div class="en-sub">${esc(pr.en)}</div>
              </div>
              <button type="button" class="audio-btn" data-speak-text="${esc(pr.pl)}" title="Listen to question">🔊</button>
            </li>`).join("")}
        </ul>
      </div>`;
  }

  function getFilteredLessons() {
    const q = norm(ui.search);
    return DATA.lessons.filter((l) => {
      if (ui.category !== "All" && l.category !== ui.category) return false;
      if (ui.patternFilter && !l.sentences.some((s) => (s.patterns || []).includes(ui.patternFilter))) return false;
      if (ui.lessonReviewOnly && !l.sentences.some((_, idx) => store.flaggedSentences[sentKey(l.id, idx)])) return false;
      if (!q) return true;
      return (
        norm(l.title).includes(q) ||
        norm(l.englishTitle).includes(q) ||
        norm(l.category).includes(q) ||
        norm(l.krokUnit).includes(q) ||
        l.notes.some((n) => norm(n).includes(q)) ||
        l.sentences.some((s) => norm(s.pl).includes(q) || norm(s.en).includes(q) || norm(s.note).includes(q))
      );
    });
  }

  function renderLessonFilters() {
    const cats = ["All", ...new Set([...DATA.categories, ...DATA.lessons.map((l) => l.category)])];
    const catSel = document.getElementById("lesson-cat-select");
    catSel.innerHTML = cats.map((c) =>
      `<option value="${esc(c)}" ${ui.category === c ? "selected" : ""}>${c === "All" ? "All Categories" : esc(c)}</option>`
    ).join("");

    const pats = allPatterns();
    const patSel = document.getElementById("lesson-pattern-select");
    patSel.innerHTML =
      `<option value="">All Grammar Patterns</option>` +
      pats.map((p) =>
        `<option value="${esc(p)}" ${ui.patternFilter === p ? "selected" : ""}>${esc(p)}</option>`
      ).join("");

    const flaggedSentCount = Object.values(store.flaggedSentences).filter(Boolean).length;
    const revBtn = document.getElementById("lesson-review-chip");
    revBtn.textContent = `★ Review Queue (${flaggedSentCount})`;
    revBtn.classList.toggle("active", ui.lessonReviewOnly);

    const activePill = document.getElementById("lesson-active-filter");
    const activeLabels = [];
    if (ui.category !== "All") activeLabels.push(ui.category);
    if (ui.patternFilter) activeLabels.push(`Pattern: ${ui.patternFilter}`);
    if (ui.lessonReviewOnly) activeLabels.push("Review Queue");
    if (activeLabels.length) {
      activePill.innerHTML = `${esc(activeLabels.join(" · "))} <button type="button" id="clear-lesson-filters-btn" title="Clear filters">✕</button>`;
      activePill.classList.remove("hidden");
    } else {
      activePill.classList.add("hidden");
    }

    const patList = document.getElementById("pattern-datalist");
    if (patList) patList.innerHTML = pats.map((p) => `<option value="${esc(p)}"></option>`).join("");
  }

  function buildSentenceRow(lesson, s, idx, showLessonOrigin = false) {
    const key = sentKey(lesson.id, idx);
    const isFlagged = Boolean(store.flaggedSentences[key]);
    const pats = (s.patterns || []).map((p) =>
      `<button type="button" class="pattern-tag" data-jump-pat="${esc(p)}" title="Filter all sentences with pattern: ${esc(p)}">${esc(p)}</button>`
    ).join("");
    const srcBadge = s.source && s.source !== lesson.source ? badgeHtml(s.source) : "";
    const noteLine = s.note ? `<div class="s-origin">Note: ${esc(s.note)}</div>` : "";
    const originLine = showLessonOrigin ? `<div class="s-origin">Lesson ${esc(lesson.number)}: ${esc(lesson.title)}</div>` : "";

    return `
      <li class="sentence-item" data-sent-row="${esc(key)}">
        <span class="s-num">${idx + 1}.</span>
        <div class="s-body">
          <div class="s-pl" data-pl-reveal>${esc(s.pl)}</div>
          <div class="s-en" data-en-reveal>${esc(s.en)}</div>
          ${originLine}
          ${noteLine}
          ${(pats || srcBadge) ? `<div class="s-tags">${srcBadge}${pats}</div>` : ""}
        </div>
        <div class="s-controls">
          <button type="button" class="audio-btn" data-speak-text="${esc(s.pl)}" title="Play Polish audio">🔊</button>
          <button type="button" class="flag-btn ${isFlagged ? "flagged" : ""}" data-flag-sent="${esc(key)}" title="Flag for Review Again queue">${isFlagged ? "★" : "☆"}</button>
        </div>
      </li>`;
  }

  function getActiveLessonDisplayPairs(lesson) {
    const q = norm(ui.search);
    const matchingPairs = lesson.sentences
      .map((s, idx) => ({ s, idx }))
      .filter(({ s }) => !q || norm(s.pl).includes(q) || norm(s.en).includes(q) || norm(s.note).includes(q) || norm(lesson.title).includes(q));
    return matchingPairs.length ? matchingPairs : lesson.sentences.map((s, idx) => ({ s, idx }));
  }

  function renderLessons() {
    renderLessonFilters();
    const list = getFilteredLessons();
    const sidebar = document.getElementById("lesson-sidebar");
    const view = document.getElementById("lesson-view");

    if (ui.patternFilter || ui.lessonReviewOnly) {
      const matches = [];
      DATA.lessons.forEach((l) => {
        if (ui.category !== "All" && l.category !== ui.category) return;
        l.sentences.forEach((s, idx) => {
          if (ui.patternFilter && !(s.patterns || []).includes(ui.patternFilter)) return;
          if (ui.lessonReviewOnly && !store.flaggedSentences[sentKey(l.id, idx)]) return;
          matches.push({ lesson: l, s, idx });
        });
      });

      sidebar.innerHTML = `<div class="empty-state" style="padding:1rem;">${matches.length} matching sentence(s). Clear the filter to browse lessons.</div>`;
      const heading = ui.patternFilter
        ? `Pattern Explorer: ${ui.patternFilter}`
        : `★ Review Again Sentences`;
      view.innerHTML = `
        <div class="lesson-header">
          <div>
            <h2>${esc(heading)}</h2>
            <div class="en-sub">${matches.length} sentence(s) across your lessons</div>
          </div>
          <div class="lesson-actions">
            ${ui.lessonReviewOnly ? `<button type="button" class="btn btn-sm btn-primary" id="quiz-review-btn">Quiz Review Queue</button>` : ""}
            <button type="button" class="btn btn-sm" id="back-to-lessons-btn">Back to Lessons</button>
          </div>
        </div>
        ${matches.length
          ? `<ul class="sentence-list">${matches.map((m) => buildSentenceRow(m.lesson, m.s, m.idx, true)).join("")}</ul>`
          : `<div class="empty-state">No sentences match yet. Click ☆ on any sentence to add it to your Review Queue.</div>`}`;
      return;
    }

    if (!list.length) {
      sidebar.innerHTML = `<div class="empty-state">No matches</div>`;
      view.innerHTML = `<div class="empty-state">No lessons match your search or category filter.</div>`;
      return;
    }

    if (!list.some((l) => l.id === ui.activeLessonId)) {
      ui.activeLessonId = list[0].id;
    }

    const showGroups = ui.category === "All" && !norm(ui.search);
    if (showGroups) {
      const grouped = new Map();
      list.forEach((l) => {
        if (!grouped.has(l.category)) grouped.set(l.category, []);
        grouped.get(l.category).push(l);
      });
      let html = "";
      grouped.forEach((items, cat) => {
        html += `<div class="sidebar-group-title">${esc(cat)}</div>`;
        html += items.map((l) => renderSidebarItem(l)).join("");
      });
      sidebar.innerHTML = html;
    } else {
      sidebar.innerHTML = list.map((l) => renderSidebarItem(l)).join("");
    }

    const active = list.find((l) => l.id === ui.activeLessonId) || list[0];
    const displayPairs = getActiveLessonDisplayPairs(active);
    const notesHtml = active.notes.length
      ? `<div class="notes-box"><strong>Notes</strong><ul>${active.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>`
      : "";
    const isDone = Boolean(store.completedLessons[active.id]);
    const teacherHtml = ui.lessonTeacherMode
      ? renderTeacherPromptsBox(active.id, active.title)
      : "";

    view.innerHTML = `
      <div class="lesson-header">
        <div>
          <div style="display:flex;gap:0.4rem;align-items:center;flex-wrap:wrap;">
            <span class="badge">Lesson ${esc(active.number)}</span>
            ${badgeHtml(active.source)}
            ${active.krokUnit ? `<span class="badge badge-krok1">${esc(active.krokUnit)}</span>` : ""}
            <span class="badge">${esc(active.category)}</span>
          </div>
          <h2>${esc(active.title)}</h2>
          <div class="en-sub">${esc(active.englishTitle)}</div>
        </div>
        <div class="lesson-actions">
          <button type="button" class="btn btn-sm btn-primary" id="play-lesson-btn" title="Auto-play each Polish line with a 3-second shadowing pause">${isShadowing ? "■ Stop Lesson" : "▶ Play Lesson"}</button>
          <button type="button" class="btn btn-sm ${ui.lessonTeacherMode ? "btn-gf-active" : ""}" id="toggle-teacher-prompts-btn" title="Show spoken follow-up questions in Polish for a study partner">💬 Teacher Prompts</button>
          <button type="button" class="btn btn-sm" id="copy-notebook-btn" title="Copy clean numbered lines for your Oxford notebook">Copy for Notebook</button>
          <button type="button" class="btn btn-sm" id="quiz-this-lesson-btn">Quiz This Lesson</button>
          <button type="button" class="btn btn-sm" id="toggle-active-done-btn">${isDone ? "✓ Completed" : "Mark Done"}</button>
        </div>
      </div>
      ${teacherHtml}
      <ul class="sentence-list">
        ${displayPairs.map(({ s, idx }) => buildSentenceRow(active, s, idx, false)).join("")}
      </ul>
      ${notesHtml}
    `;
  }

  function renderSidebarItem(l) {
    const done = Boolean(store.completedLessons[l.id]);
    return `
      <div class="lesson-nav-row ${l.id === ui.activeLessonId ? "active" : ""}">
        <input type="checkbox" class="lesson-check" data-done-id="${esc(l.id)}" ${done ? "checked" : ""} title="Mark lesson complete" />
        <button type="button" class="lesson-nav-btn" data-lesson-id="${esc(l.id)}">
          <span class="ln-num">Lesson ${esc(l.number)} · ${l.sentences.length}${done ? '<span class="done-dot">✓</span>' : ""}</span>
          <span class="ln-title">${esc(l.title)}</span>
          <span class="ln-en">${esc(l.englishTitle)}</span>
        </button>
      </div>`;
  }

  function copyLessonForNotebook(lesson) {
    const lines = [`Lesson ${lesson.number} — ${lesson.title} (${lesson.englishTitle})`, ""];
    lesson.sentences.forEach((s, i) => {
      lines.push(`${i + 1}. ${s.pl}`);
      lines.push(`   → ${s.en}`);
    });
    if (lesson.notes.length) {
      lines.push("", "Notes:");
      lesson.notes.forEach((n) => lines.push(`- ${n}`));
    }
    copyText(lines.join("\n"), `Copied ${lesson.sentences.length} lines for your notebook!`);
  }

  // ── 8. VOCAB TAB (Root Families + Expandable Variants) ─────────────────────
  function getFilteredVocab() {
    const q = norm(ui.search);
    return DATA.vocab.filter((v) => {
      if (ui.vocabReviewOnly && !store.flaggedWords[wordKey(v)]) return false;
      if (ui.vocabSource !== "all" && v.source !== ui.vocabSource) return false;
      if (ui.vocabCat !== "All" && v.category !== ui.vocabCat) return false;
      if (ui.vocabRoot && v.rootFamily !== ui.vocabRoot) return false;
      if (ui.vocabUnit) {
        const tag = norm(ui.vocabUnit);
        if (!norm(v.krokUnit).includes(tag) && norm(v.source) !== tag) return false;
      }
      if (!q) return true;
      return (
        norm(v.pl).includes(q) ||
        norm(v.en).includes(q) ||
        norm(v.category).includes(q) ||
        norm(v.root).includes(q) ||
        norm(v.rootFamily).includes(q) ||
        norm(v.krokUnit).includes(q) ||
        (Array.isArray(v.variants) && v.variants.some((vr) => norm(vr.form).includes(q) || norm(vr.note).includes(q)))
      );
    });
  }

  function renderVocab() {
    const srcCounts = { all: DATA.vocab.length };
    DATA.vocab.forEach((v) => { srcCounts[v.source] = (srcCounts[v.source] || 0) + 1; });
    const revCount = Object.values(store.flaggedWords).filter(Boolean).length;

    const srcOpts = [
      ["all", `All Sources (${srcCounts.all})`],
      ["notebook", `Notebook (${srcCounts.notebook || 0})`],
      ["lesson10", `Lesson 10 (${srcCounts.lesson10 || 0})`],
      ["lingvist", `Lingvist (${srcCounts.lingvist || 0})`],
      ["inferred", `Inferred A2 (${srcCounts.inferred || 0})`],
      ["gf", `From Her (${srcCounts.gf || 0})`],
      ["krok1", `Krok 1 (${srcCounts.krok1 || 0})`],
      ["krok2", `Krok 2 (${srcCounts.krok2 || 0})`]
    ];
    document.getElementById("vocab-source-select").innerHTML = srcOpts.map(([k, lbl]) =>
      `<option value="${esc(k)}" ${ui.vocabSource === k ? "selected" : ""}>${esc(lbl)}</option>`
    ).join("");

    const cats = ["All", ...new Set(DATA.vocab.map((v) => v.category))];
    document.getElementById("vocab-cat-select").innerHTML = cats.map((c) =>
      `<option value="${esc(c)}" ${ui.vocabCat === c ? "selected" : ""}>${c === "All" ? "All Categories" : esc(c)}</option>`
    ).join("");

    const revBtn = document.getElementById("vocab-review-chip");
    revBtn.textContent = `★ Review Queue (${revCount})`;
    revBtn.classList.toggle("active", ui.vocabReviewOnly);

    const activePill = document.getElementById("vocab-active-filter");
    const activeLabels = [];
    if (ui.vocabSource !== "all") activeLabels.push(SOURCE_LABELS[ui.vocabSource] || ui.vocabSource);
    if (ui.vocabCat !== "All") activeLabels.push(ui.vocabCat);
    if (ui.vocabRoot) activeLabels.push(`Root: ${ui.vocabRoot}`);
    if (ui.vocabUnit) activeLabels.push(`Unit: ${ui.vocabUnit}`);
    if (ui.vocabReviewOnly) activeLabels.push("Review Queue");
    if (activeLabels.length) {
      activePill.innerHTML = `${esc(activeLabels.join(" · "))} <button type="button" id="clear-vocab-filters-btn" title="Clear filters">✕</button>`;
      activePill.classList.remove("hidden");
    } else {
      activePill.classList.add("hidden");
    }

    const relatedCard = document.getElementById("vocab-related-sentences");
    if (ui.vocabRoot) {
      const hits = [];
      DATA.lessons.forEach((l) => {
        l.sentences.forEach((s) => {
          if (matchesRootFamily(ui.vocabRoot, s.pl)) {
            hits.push({ lesson: l, s });
          }
        });
      });
      if (hits.length) {
        relatedCard.innerHTML = `<strong>Sentences matching root family <code>${esc(ui.vocabRoot)}</code> (${hits.length})</strong>
          <ul style="margin:0.45rem 0 0;padding-left:1.2rem;">
            ${hits.slice(0, 10).map((h) => `<li><strong>${esc(h.s.pl)}</strong> <span class="en-sub">— ${esc(h.s.en)} (Lesson ${esc(h.lesson.number)})</span></li>`).join("")}
          </ul>`;
        relatedCard.classList.remove("hidden");
      } else {
        relatedCard.classList.add("hidden");
      }
    } else {
      relatedCard.classList.add("hidden");
    }

    const filtered = getFilteredVocab();
    document.getElementById("vocab-summary").textContent =
      `Showing ${filtered.length} of ${DATA.vocab.length} word families`;

    const tbody = document.getElementById("vocab-tbody");
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No vocabulary entries match this filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((v) => {
      const wk = wordKey(v);
      const flagged = Boolean(store.flaggedWords[wk]);
      const rootParts = [];
      if (v.rootFamily) {
        rootParts.push(`<button type="button" class="root-chip" data-root="${esc(v.rootFamily)}" title="Filter word family">${esc(v.rootFamily)}</button>`);
      }
      if (v.root) rootParts.push(`<span class="en-sub">${esc(v.root)}</span>`);
      if (v.krokUnit) rootParts.push(`<button type="button" class="root-chip" data-unit-filter="${esc(v.krokUnit)}">${esc(v.krokUnit)}</button>`);

      const hasVars = Array.isArray(v.variants) && v.variants.length > 0;
      const isExp = Boolean(ui.expandedVariants[wk]);
      const varToggle = hasVars
        ? `<button type="button" class="variant-toggle ${isExp ? "open" : ""}" data-toggle-var="${esc(wk)}" title="Show word variations">+${v.variants.length} ${v.variants.length === 1 ? "form" : "forms"}</button>`
        : "";
      const varListHtml = hasVars && isExp
        ? `<div class="variant-list">${v.variants.map((vr) =>
            `<span class="variant-item"><strong>${esc(vr.form)}</strong>${vr.note ? ` <span class="en-sub">(${esc(vr.note)})</span>` : ""} <button type="button" class="audio-btn" data-speak-text="${esc(vr.form)}" title="Listen">🔊</button></span>`
          ).join("")}</div>`
        : "";

      return `
        <tr>
          <td><span class="v-pl" data-pl-reveal>${esc(v.pl)}</span>${varToggle}${varListHtml}</td>
          <td class="v-en" data-en-reveal>${esc(v.en)}</td>
          <td>${esc(v.category)}</td>
          <td>${rootParts.join(" ") || "—"}</td>
          <td>${badgeHtml(v.source)}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="audio-btn" data-speak-text="${esc(v.pl)}" title="Listen">🔊</button>
              <button type="button" class="flag-btn ${flagged ? "flagged" : ""}" data-flag-word="${esc(wk)}" title="Flag for Review Queue">${flagged ? "★" : "☆"}</button>
            </div>
          </td>
        </tr>`;
    }).join("");
  }

  // ── 9. B1 READING CORNER TAB (with Teacher Prompts) ────────────────────────
  function renderReadingTab() {
    const topics = ["All", ...new Set(DATA.passages.map((p) => p.topic))];
    const topicSel = document.getElementById("reading-topic-select");
    topicSel.innerHTML = topics.map((t) =>
      `<option value="${esc(t)}" ${ui.readingTopic === t ? "selected" : ""}>${t === "All" ? "All Topics" : esc(t)}</option>`
    ).join("");

    const list = DATA.passages.filter((p) => ui.readingTopic === "All" || p.topic === ui.readingTopic);
    const container = document.getElementById("reading-list");
    if (!list.length) {
      container.innerHTML = `<div class="card empty-state">No reading passages for this topic.</div>`;
      return;
    }

    container.innerHTML = list.map((p) => {
      const showEn = Boolean(ui.readingShowEn[p.id]);
      const showPrompts = Boolean(ui.readingTeacherMode[p.id]);
      const kwHtml = (p.keyWords || []).map((kw) =>
        `<span class="kw-pill"><strong>${esc(kw.pl)}</strong> — ${esc(kw.en)}</span>`
      ).join("");

      const qsHtml = (p.questions || []).map((q, qi) => {
        const key = `${p.id}::${qi}`;
        const picked = ui.readingAnswers[key];
        const answered = picked !== undefined;
        return `
          <div class="reading-q">
            <div class="reading-q-prompt">${qi + 1}. ${esc(q.prompt)}</div>
            <div class="reading-q-opts">
              ${q.options.map((opt, oi) => {
                let cls = "reading-opt";
                if (answered) {
                  if (oi === q.answer) cls += " correct";
                  else if (oi === picked) cls += " wrong";
                }
                return `<button type="button" class="${cls}" data-read-q="${esc(key)}" data-read-opt="${oi}" ${answered ? "disabled" : ""}>${esc(opt)}</button>`;
              }).join("")}
            </div>
            ${answered ? `<div class="reading-explain">${picked === q.answer ? "✓ Correct — " : "✗ "}${esc(q.explain)}</div>` : ""}
          </div>`;
      }).join("");

      return `
        <article class="card">
          <div class="card-header-row">
            <div>
              <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-bottom:0.25rem;">
                <span class="badge badge-lesson10">${esc(p.level || "B1")}</span>
                <span class="badge">${esc(p.topic)}</span>
              </div>
              <h3 style="margin-bottom:0.15rem;">${esc(p.title)}</h3>
              <div class="en-sub">${esc(p.englishTitle)}</div>
            </div>
            <div class="btn-row">
              <button type="button" class="audio-btn" data-speak-text="${esc(p.text)}" title="Read paragraph aloud">🔊 Read Aloud</button>
              <button type="button" class="btn btn-sm ${showPrompts ? "btn-gf-active" : ""}" data-read-prompts="${esc(p.id)}">💬 Teacher Prompts</button>
              <button type="button" class="btn btn-sm" data-read-en="${esc(p.id)}">${showEn ? "Hide English" : "Show English"}</button>
            </div>
          </div>
          ${showPrompts ? renderTeacherPromptsBox(p.id, p.title) : ""}
          <p class="reading-text">${esc(p.text)}</p>
          ${showEn ? `<div class="reading-english">${esc(p.english)}</div>` : ""}
          <div class="helper-text" style="margin-bottom:0.25rem;"><strong>Key Vocabulary:</strong></div>
          <div class="reading-keywords">${kwHtml}</div>
          ${qsHtml}
        </article>`;
    }).join("");
  }

  // ── 10. CONTEXT FILL-IN-THE-BLANK QUIZ ─────────────────────────────────────
  function populateQuizScopes() {
    const sel = document.getElementById("quiz-scope");
    if (sel) {
      const prev = sel.value;
      sel.innerHTML =
        `<option value="all">All Lessons</option>` +
        `<option value="review">★ Review Queue Only</option>` +
        DATA.lessons.map((l) => `<option value="${esc(l.id)}">Lesson ${esc(l.number)} — ${esc(l.title)}</option>`).join("");
      if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
    }

    const cSel = document.getElementById("card-scope");
    if (cSel) {
      const prev = cSel.value;
      cSel.innerHTML =
        `<option value="all">All Vocab (${DATA.vocab.length})</option>` +
        `<option value="review">★ Review Queue</option>` +
        `<option value="notebook">Notebook</option>` +
        `<option value="lesson10">Lesson 10</option>` +
        `<option value="lingvist">Lingvist</option>` +
        `<option value="inferred">Inferred A2</option>` +
        `<option value="gf">From Her</option>` +
        `<option value="krok1">Krok 1</option>` +
        `<option value="krok2">Krok 2</option>` +
        (ui.cardCustomList ? `<option value="filtered">Current Vocab Filter (${ui.cardCustomList.length})</option>` : "");
      if ([...cSel.options].some((o) => o.value === prev)) cSel.value = prev;
    }
  }

  function extractQuizCandidates(scope) {
    const pool = [];
    DATA.lessons.forEach((l) => {
      if (scope !== "all" && scope !== "review" && l.id !== scope) return;
      l.sentences.forEach((s, idx) => {
        if (scope === "review" && !store.flaggedSentences[sentKey(l.id, idx)]) return;
        const cleanPl = cleanPolishForTTS(s.pl).replace(/—/g, " ");
        const matches = [...cleanPl.matchAll(new RegExp(`[${WORD_CHARS}]+`, "g"))];
        const goodTokens = matches
          .map((m) => ({ word: m[0], pos: m.index ?? 0 }))
          .filter(({ word, pos }) => {
            const low = word.toLowerCase();
            if (word.length < 4 || QUIZ_STOPWORDS.has(low) || PROPER_NOUNS.has(low)) return false;
            if (pos > 0 && word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase()) return false;
            return true;
          })
          .map((x) => x.word);
        if (goodTokens.length) pool.push({ lesson: l, s, idx, cleanPl, goodTokens });
      });
    });
    return pool;
  }

  function buildWordPool() {
    const words = new Set();
    DATA.lessons.forEach((l) => l.sentences.forEach((s) => {
      (cleanPolishForTTS(s.pl).match(new RegExp(`[${WORD_CHARS}]+`, "g")) || []).forEach((w) => {
        const low = w.toLowerCase();
        if (w.length >= 4 && !QUIZ_STOPWORDS.has(low) && !PROPER_NOUNS.has(low)) words.add(low);
      });
    }));
    return [...words];
  }

  function loadNewQuizQuestion() {
    const scope = document.getElementById("quiz-scope").value || "all";
    const candidates = extractQuizCandidates(scope);
    const stage = document.getElementById("quiz-stage");
    renderQuizStats();

    if (!candidates.length) {
      ui.quizCurrent = null;
      stage.innerHTML = `<div class="empty-state">No eligible sentences found in this scope. ${scope === "review" ? "Star a few sentences (☆) first!" : ""}</div>`;
      return;
    }

    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    const targetWord = pick.goodTokens[Math.floor(Math.random() * pick.goodTokens.length)];
    const re = new RegExp(`(?<![${WORD_CHARS}])${escapeRegExp(targetWord)}(?![${WORD_CHARS}])`);
    const blanked = pick.cleanPl.replace(re, "____");

    const answerLower = targetWord.toLowerCase();
    const allWords = buildWordPool().filter((w) => w !== answerLower);
    const similar = allWords.filter((w) => Math.abs(w.length - targetWord.length) <= 2);
    const sourcePool = similar.length >= 10 ? similar : allWords;
    const distractors = [];
    let guard = 0;
    while (distractors.length < 3 && guard < 120) {
      guard++;
      const d = sourcePool[Math.floor(Math.random() * sourcePool.length)];
      if (d && !distractors.includes(d)) distractors.push(d);
    }
    const options = [answerLower, ...distractors].sort(() => Math.random() - 0.5);

    ui.quizCurrent = { ...pick, targetWord, answerLower, blanked, options };
    ui.quizAnswered = false;
    ui.quizFeedback = null;
    renderQuizStage();
  }

  function renderQuizStats() {
    const { right, total, streak } = store.quizStats;
    const pct = total ? Math.round((right / total) * 100) : 0;
    document.getElementById("quiz-stats").textContent =
      `Score: ${right} / ${total} (${pct}%) · Streak: ${streak}`;
  }

  function renderQuizStage(feedback = null) {
    const q = ui.quizCurrent;
    const stage = document.getElementById("quiz-stage");
    if (!q) return;
    const mode = document.getElementById("quiz-mode").value;
    const sentenceHtml = esc(q.blanked).replace("____", `<span class="quiz-blank">${ui.quizAnswered ? esc(q.targetWord) : "&nbsp;&nbsp;&nbsp;&nbsp;"}</span>`);
    const skey = sentKey(q.lesson.id, q.idx);
    const isFlagged = Boolean(store.flaggedSentences[skey]);

    let inputArea = "";
    if (mode === "choice") {
      inputArea = `<div class="quiz-options">
        ${q.options.map((opt) => {
          let cls = "quiz-opt";
          if (ui.quizAnswered) {
            if (opt === q.answerLower) cls += " correct";
            else if (feedback && feedback.chosen === opt) cls += " wrong";
          }
          return `<button type="button" class="${cls}" data-quiz-choice="${esc(opt)}" ${ui.quizAnswered ? "disabled" : ""}>${esc(opt)}</button>`;
        }).join("")}
      </div>`;
    } else {
      const diacritics = ["ą", "ć", "ę", "ł", "ń", "ó", "ś", "ź", "ż"];
      inputArea = `
        <form id="quiz-type-form" class="stacked-form" style="max-width:420px;margin-top:0.8rem;">
          <input type="text" id="quiz-type-input" placeholder="Type the missing Polish word..." autocomplete="off" ${ui.quizAnswered ? "disabled" : ""} />
          <div class="diacritic-bar">
            ${diacritics.map((ch) => `<button type="button" class="diacritic-btn" data-insert-target="quiz-type-input" data-insert-char="${ch}">${ch}</button>`).join("")}
          </div>
          <div class="btn-row">
            <button type="submit" class="btn btn-primary" ${ui.quizAnswered ? "disabled" : ""}>Check Answer</button>
          </div>
        </form>`;
    }

    const fbHtml = feedback
      ? `<div class="quiz-feedback ${feedback.ok ? "ok" : "bad"}">
          <strong>${feedback.ok ? "Dobrze! ✓" : `Not quite — expected "${esc(q.targetWord)}"`}</strong>
          <div style="margin-top:0.3rem;">Full sentence: <strong>${esc(q.s.pl)}</strong></div>
          <div class="btn-row" style="margin-top:0.5rem;">
            <button type="button" class="audio-btn" data-speak-text="${esc(q.s.pl)}">🔊 Listen</button>
            <button type="button" class="flag-btn ${isFlagged ? "flagged" : ""}" data-flag-sent="${esc(skey)}">${isFlagged ? "★ Flagged" : "☆ Flag for Review"}</button>
            <button type="button" class="btn btn-sm btn-primary" id="quiz-next-inline">Next Question →</button>
          </div>
        </div>`
      : "";

    stage.innerHTML = `
      <div style="display:flex;gap:0.4rem;align-items:center;">
        <span class="badge">Lesson ${esc(q.lesson.number)}</span>
        <span class="badge">${esc(q.lesson.category)}</span>
      </div>
      <div class="quiz-sentence">${sentenceHtml}</div>
      <div class="en-sub">Hint: ${esc(q.s.en)}</div>
      ${inputArea}
      ${fbHtml}
    `;
    const inp = document.getElementById("quiz-type-input");
    if (inp && !ui.quizAnswered) inp.focus();
  }

  function gradeQuizAnswer(chosenRaw) {
    if (ui.quizAnswered || !ui.quizCurrent) return;
    const chosen = norm(chosenRaw);
    const ok = chosen === ui.quizCurrent.answerLower;
    ui.quizAnswered = true;
    ui.quizFeedback = { ok, chosen };
    store.quizStats.total += 1;
    if (ok) {
      store.quizStats.right += 1;
      store.quizStats.streak += 1;
    } else {
      store.quizStats.streak = 0;
    }
    logStudyAction(1);
    renderQuizStats();
    renderQuizStage(ui.quizFeedback);
  }

  // ── 11. SIMPLE FLIP FLASHCARDS (Got It / Again + Variants on Back) ─────────
  function buildCardDeck(customList = null) {
    if (customList) {
      ui.cardCustomList = customList;
      populateQuizScopes();
      document.getElementById("card-scope").value = "filtered";
    }
    const scope = document.getElementById("card-scope").value || "all";
    let base = [];
    if (scope === "filtered" && ui.cardCustomList) {
      base = ui.cardCustomList.slice();
    } else if (scope === "review") {
      base = DATA.vocab.filter((v) => store.flaggedWords[wordKey(v)]);
    } else if (scope === "all") {
      base = DATA.vocab.slice();
    } else {
      base = DATA.vocab.filter((v) => v.source === scope);
    }
    ui.cardDeck = shuffle(base);
    ui.cardMastered = 0;
    ui.cardFlipped = false;
    renderCardStage();
  }

  function renderCardStage() {
    const stats = document.getElementById("card-stats");
    const stage = document.getElementById("card-stage");
    stats.textContent = `${ui.cardDeck.length} remaining · ${ui.cardMastered} got it this session`;

    if (!ui.cardDeck.length) {
      stage.innerHTML = `<div class="card empty-state">
        <h3>${ui.cardMastered > 0 ? "Session complete! 🎉" : "No cards in this deck."}</h3>
        <p class="helper-text">${ui.cardMastered > 0 ? `You cleared ${ui.cardMastered} card(s).` : "Star words (☆) in the Vocab Bank or pick another deck."}</p>
        <button type="button" class="btn btn-primary" id="card-restart-btn">Shuffle Deck Again</button>
      </div>`;
      return;
    }

    const card = ui.cardDeck[0];
    const wk = wordKey(card);
    const flagged = Boolean(store.flaggedWords[wk]);
    const dir = document.getElementById("card-dir").value || "pl-en";
    const frontText = dir === "pl-en" ? card.pl : card.en;
    const backText = dir === "pl-en" ? card.en : card.pl;

    stage.innerHTML = `
      <div class="flashcard-wrap">
        <div class="flashcard" id="flashcard-box" role="button" tabindex="0" aria-label="Flip flashcard">
          <div class="flashcard-top">
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              ${badgeHtml(card.source)}
              <span class="badge">${esc(card.category)}</span>
            </div>
            <div style="display:flex;gap:0.3rem;">
              <button type="button" class="audio-btn" data-speak-text="${esc(card.pl)}" title="Listen to Polish">🔊</button>
              <button type="button" class="flag-btn ${flagged ? "flagged" : ""}" data-flag-word="${esc(wk)}" title="Flag for Review Queue">${flagged ? "★" : "☆"}</button>
            </div>
          </div>
          <div class="flashcard-main">${esc(frontText)}</div>
          ${ui.cardFlipped
            ? `<div class="flashcard-back">${esc(backText)}${card.root ? `<div class="en-sub" style="margin-top:0.25rem;">root: ${esc(card.root)}</div>` : ""}${Array.isArray(card.variants) && card.variants.length ? `<div class="card-variants">${card.variants.map((vr) => `<span class="variant-item"><strong>${esc(vr.form)}</strong>${vr.note ? ` <span class="en-sub">(${esc(vr.note)})</span>` : ""}</span>`).join("")}</div>` : ""}</div>`
            : `<div class="flashcard-hint">Click card (or press Space) to flip</div>`}
        </div>
        ${ui.cardFlipped
          ? `<div class="flashcard-actions">
              <button type="button" class="btn btn-danger" id="card-again-btn">Again (Back of Pile)</button>
              <button type="button" class="btn btn-ok" id="card-got-btn">Got It ✓</button>
            </div>`
          : `<div class="flashcard-actions">
              <button type="button" class="btn btn-primary" id="card-flip-btn">Show Answer</button>
            </div>`}
      </div>`;
  }

  // ── 12. RECALIBRATED A2 LEVEL TEST ─────────────────────────────────────────
  function getBand(pct) {
    if (pct >= 88) return "Solid A2 / Ready for B1";
    if (pct >= 72) return "Solid A2";
    if (pct >= 52) return "Mid A2";
    if (pct >= 32) return "Early A2";
    return "Foundation (A1+ / Entering A2)";
  }

  function renderTestTab() {
    renderTestHistory();
    const container = document.getElementById("test-container");
    const questions = DATA.a2Test;
    if (!ui.testActive && !ui.testSubmitted) {
      container.innerHTML = "";
      return;
    }

    if (ui.testSubmitted) {
      const counts = { vocab: [0, 0], grammar: [0, 0], reading: [0, 0] };
      let totalRight = 0;
      questions.forEach((q, idx) => {
        counts[q.section][1] += 1;
        if (ui.testAnswers[idx] === q.answer) {
          counts[q.section][0] += 1;
          totalRight += 1;
        }
      });
      const pct = questions.length ? Math.round((totalRight / questions.length) * 100) : 0;
      const band = getBand(pct);

      const barRow = (lbl, [r, t]) => {
        const p = t ? Math.round((r / t) * 100) : 0;
        return `<div class="score-bar-row">
          <strong>${lbl}</strong>
          <div class="bar-track"><div class="bar-fill" style="width:${p}%"></div></div>
          <span>${r}/${t} (${p}%)</span>
        </div>`;
      };

      const reviewHtml = questions.map((q, idx) => {
        const picked = ui.testAnswers[idx];
        const ok = picked === q.answer;
        return `<div class="test-q">
          <div class="test-q-prompt">${idx + 1}. ${esc(q.prompt)} ${ok ? '<span style="color:var(--ok);">✓</span>' : '<span style="color:var(--accent);">✗</span>'}</div>
          <div class="en-sub">
            Your answer: <strong>${picked !== undefined ? esc(q.options[picked]) : "Unanswered"}</strong> ·
            Correct: <strong>${esc(q.options[q.answer])}</strong> — ${esc(q.explain)}
          </div>
        </div>`;
      }).join("");

      container.innerHTML = `
        <div class="card">
          <h3>Result: ${totalRight} / ${questions.length} (${pct}%) — <span class="pl-accent">${esc(band)}</span></h3>
          <div class="score-bars">
            ${barRow("Vocabulary", counts.vocab)}
            ${barRow("Grammar Patterns", counts.grammar)}
            ${barRow("Reading", counts.reading)}
          </div>
          <p class="helper-text">Saved to your local score history below. (Informal A2 check — not an official CEFR exam.)</p>
          <details>
            <summary style="cursor:pointer;font-weight:600;">Review all ${questions.length} answers &amp; explanations</summary>
            ${reviewHtml}
          </details>
        </div>`;
      return;
    }

    const seenPassages = new Set();
    const renderSection = (sec, heading) => {
      let html = `<div class="card"><h3>${heading}</h3>`;
      questions.forEach((q, idx) => {
        if (q.section !== sec) return;
        if (q.passage && !seenPassages.has(q.passageId)) {
          seenPassages.add(q.passageId);
          html += `<div class="test-passage"><strong>${esc(q.passageTitle)}</strong><br/>${esc(q.passage)}</div>`;
        }
        html += `<div class="test-q">
          <div class="test-q-prompt">${idx + 1}. ${esc(q.prompt)}</div>
          <div class="test-q-options">
            ${q.options.map((opt, oi) => `
              <label>
                <input type="radio" name="tq-${idx}" value="${oi}" ${ui.testAnswers[idx] === oi ? "checked" : ""} />
                <span>${esc(opt)}</span>
              </label>`).join("")}
          </div>
        </div>`;
      });
      html += `</div>`;
      return html;
    };

    container.innerHTML = `
      <form id="level-test-form">
        ${renderSection("vocab", "Part 1 — Everyday Vocabulary (8)")}
        ${renderSection("grammar", "Part 2 — Core A2 Grammar Patterns (10)")}
        ${renderSection("reading", "Part 3 — Reading Comprehension (6)")}
        <div class="card">
          <button type="submit" class="btn btn-primary">Grade My Test</button>
        </div>
      </form>`;
  }

  function renderTestHistory() {
    const el = document.getElementById("test-history-list");
    if (!store.testHistory.length) {
      el.innerHTML = `<p class="helper-text">No attempts saved yet. Complete the test above to track progress over time.</p>`;
      return;
    }
    el.innerHTML = store.testHistory.slice().reverse().map((h) => `
      <div class="history-item">
        <span><strong>${esc(h.date)}</strong> — ${h.totalRight}/${h.total} (<strong>${h.pct}%</strong>) · ${esc(h.band)}</span>
        <span class="en-sub">Vocab ${h.vocab}% · Grammar ${h.grammar}% · Reading ${h.reading}%</span>
      </div>`).join("");
  }

  // ── 13. MOJA POLSKA PROFILE & KROK TRACKER ─────────────────────────────────
  function renderProfileListsOnly() {
    ["visitedCities", "wishlistCities", "favoritePlaces"].forEach((key) => {
      const items = DATA.profile[key] || [];
      document.getElementById(`list-${key}`).innerHTML = items.length
        ? items.map((item, idx) =>
            `<span class="removable-chip">${esc(item)}<button type="button" data-del-list="${key}" data-del-idx="${idx}" title="Remove">×</button></span>`
          ).join("")
        : `<span class="helper-text" style="margin:0;">None added yet.</span>`;
    });
  }

  function renderProfileTab() {
    document.getElementById("prof-name").value = DATA.profile.name || "";
    document.getElementById("prof-city").value = DATA.profile.city || "";
    document.getElementById("prof-country").value = DATA.profile.country || "";
    document.getElementById("prof-school").value = DATA.profile.school || "";
    document.getElementById("prof-bio-pl").value = DATA.profile.bioPl || "";
    document.getElementById("prof-bio-en").value = DATA.profile.bioEn || "";
    renderProfileListsOnly();
    renderWorkbookTracker();
    updateDirtyIndicators();
  }

  function renderWorkbookTracker() {
    const container = document.getElementById("workbook-tracker");
    const books = Object.values(DATA.workbooks);
    container.innerHTML = books.map((wb) => {
      const unitNums = wb.hasLessonZero
        ? [0, ...Array.from({ length: wb.totalUnits }, (_, i) => i + 1)]
        : Array.from({ length: wb.totalUnits }, (_, i) => i + 1);
      const done = unitNums.filter((u) => store.workbookProgress[`${wb.id}:${u}`] === "done").length;
      const inProg = unitNums.filter((u) => store.workbookProgress[`${wb.id}:${u}`] === "progress").length;
      const pct = Math.round((done / unitNums.length) * 100);

      return `
        <div class="workbook-block">
          <div class="wb-header">
            <div>
              <strong>${esc(wb.title)}</strong> <span class="badge badge-${esc(wb.id)}">${esc(wb.level)}</span>
              <div class="helper-text" style="margin:0.15rem 0;">${esc(wb.note)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <span class="en-sub">${done}/${unitNums.length} done · ${inProg} in progress (${pct}%)</span>
              <button type="button" class="btn btn-sm" data-filter-book="${esc(wb.id)}">View Tagged Vocab</button>
            </div>
          </div>
          <div class="bar-track" style="margin-top:0.4rem;"><div class="bar-fill" style="width:${pct}%;background:var(--ok);"></div></div>
          <div class="wb-grid">
            ${unitNums.map((u) => {
              const st = store.workbookProgress[`${wb.id}:${u}`] || "none";
              const label = st === "done" ? `U${u} ✓` : st === "progress" ? `U${u} …` : `U${u}`;
              return `<button type="button" class="unit-btn status-${st}" data-wb-unit="${esc(wb.id)}:${u}" title="Click to cycle status">${label}</button>`;
            }).join("")}
          </div>
        </div>`;
    }).join("");
  }

  // ── 14. BUILDER, CONTRIBUTION MODE, PATCH & SPLIT EXPORT ───────────────────
  function renderBuilderSelects(preferredLessonId = null) {
    const lCat = document.getElementById("new-l-cat");
    const prevCat = lCat.value;
    const cats = [...new Set([...DATA.categories, ...DATA.lessons.map((l) => l.category)])];
    lCat.innerHTML = cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    if (prevCat && cats.includes(prevCat)) lCat.value = prevCat;

    const sLesson = document.getElementById("new-s-lesson");
    const keepId = preferredLessonId || sLesson.value;
    const lessonPool = ui.gfMode ? DATA.fromHer.lessons : DATA.lessons;
    if (lessonPool.length) {
      sLesson.innerHTML = lessonPool.map((l) =>
        `<option value="${esc(l.id)}">${ui.gfMode ? "💌 " : ""}Lesson ${esc(l.number)} — ${esc(l.title)}</option>`
      ).join("");
      if (keepId && lessonPool.some((l) => l.id === keepId)) {
        sLesson.value = keepId;
      }
    } else {
      sLesson.innerHTML = `<option value="">Create a From Her lesson first →</option>`;
    }

    const vCats = [...new Set([...DATA.vocab.map((v) => v.category), ...DATA.fromHer.words.map((v) => v.category)])];
    document.getElementById("vocab-cat-list").innerHTML = vCats.map((c) => `<option value="${esc(c)}"></option>`).join("");

    const banner = document.getElementById("contribution-banner");
    banner.classList.toggle("active-gf", ui.gfMode);
    if (ui.gfMode) {
      document.getElementById("new-l-source").value = "gf";
      document.getElementById("new-w-source").value = "gf";
      document.getElementById("new-s-source").value = "gf";
    } else {
      if (document.getElementById("new-l-source").value === "gf") document.getElementById("new-l-source").value = "notebook";
      if (document.getElementById("new-w-source").value === "gf") document.getElementById("new-w-source").value = "notebook";
      if (document.getElementById("new-s-source").value === "gf") document.getElementById("new-s-source").value = "notebook";
    }
  }

  function parseBatchSentences(text) {
    const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    if (lines.some((l) => l.includes("|"))) {
      lines.forEach((l) => {
        const parts = l.split("|");
        const pl = (parts[0] || "").trim();
        const en = parts.slice(1).join("|").trim();
        if (pl && en) out.push({ pl, en });
      });
    } else {
      for (let i = 0; i + 1 < lines.length; i += 2) {
        out.push({ pl: lines[i], en: lines[i + 1] });
      }
    }
    return out;
  }

  function downloadFile(filename, content, mime = "application/javascript") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJsModule(filename, varName, obj) {
    const serialized = JSON.stringify(obj, null, 2).replace(/<\/script/gi, "<\\/script");
    downloadFile(filename, `window.${varName} = ${serialized};\n`);
  }

  function downloadProfileJs() {
    exportJsModule("profile.js", "POLISH_HUB_PROFILE", {
      meta: DATA.meta,
      categories: DATA.categories,
      profile: DATA.profile,
      workbooks: DATA.workbooks
    });
    store.dirtyFlags.profile = false;
    saveStore();
    updateDirtyIndicators();
    const st = document.getElementById("sync-status");
    if (st) st.textContent = "Downloaded updated profile.js.";
    showToast("Downloaded profile.js — upload to GitHub to save permanently.");
  }

  function refreshAll() {
    rebuildData();
    renderHeader();
    renderWordOfTheDay();
    renderCheatSheet();
    renderLessons();
    renderVocab();
    populateQuizScopes();
    renderBuilderSelects();
    if (ui.tab === "study" && ui.subtab.study === "reading") renderReadingTab();
    if (ui.tab === "progress" && ui.subtab.progress === "profile") renderProfileListsOnly();
    refreshHooks.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
    updateHeaderOffset();
  }

  // ── 15. EVENT WIRING ───────────────────────────────────────────────────────
  document.getElementById("theme-toggle").addEventListener("click", () => {
    store.dark = !store.dark;
    saveStore();
    applyTheme();
  });

  document.querySelectorAll(".recall-btn").forEach((btn) => {
    btn.addEventListener("click", () => setRecall(btn.dataset.recall));
  });

  document.getElementById("voice-select").addEventListener("change", (e) => {
    store.audioPrefs.voiceURI = e.target.value;
    saveStore();
  });
  document.getElementById("speed-select").addEventListener("change", (e) => {
    store.audioPrefs.speed = e.target.value;
    saveStore();
    showToast(`Audio speed: ${e.target.value}×`);
  });
  document.getElementById("stop-audio-btn").addEventListener("click", stopAudio);

  document.getElementById("global-search").addEventListener("input", (e) => {
    ui.search = e.target.value;
    renderLessons();
    renderVocab();
  });

  document.getElementById("lesson-cat-select").addEventListener("change", (e) => {
    stopShadowing();
    ui.category = e.target.value;
    renderLessons();
  });
  document.getElementById("lesson-pattern-select").addEventListener("change", (e) => {
    stopShadowing();
    ui.patternFilter = e.target.value || null;
    ui.lessonReviewOnly = false;
    renderLessons();
  });
  document.getElementById("vocab-source-select").addEventListener("change", (e) => {
    ui.vocabSource = e.target.value;
    ui.vocabReviewOnly = false;
    renderVocab();
  });
  document.getElementById("vocab-cat-select").addEventListener("change", (e) => {
    ui.vocabCat = e.target.value;
    renderVocab();
  });
  document.getElementById("reading-topic-select").addEventListener("change", (e) => {
    ui.readingTopic = e.target.value;
    renderReadingTab();
  });

  document.getElementById("practice-filtered-cards-btn").addEventListener("click", () => {
    const filtered = getFilteredVocab();
    if (!filtered.length) {
      showToast("No words in the current filter.");
      return;
    }
    switchSection("practice", "cards", true);
    buildCardDeck(filtered);
    showToast(`Loaded ${filtered.length} filtered card(s).`);
  });

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => switchSection(tab.dataset.tab, null, true));
  });

  document.querySelectorAll(".subtab-btn[data-parent]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchSection(btn.dataset.parent, btn.dataset.subtab, true);
    });
  });

  window.addEventListener("hashchange", applyHashRoute);
  window.addEventListener("resize", updateHeaderOffset);

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || tag === "select";

    if (e.key === "Escape") {
      stopAudio();
      if (typing) document.activeElement.blur();
      return;
    }
    if (typing) return;

    if (e.key === "/") {
      e.preventDefault();
      document.getElementById("global-search").focus();
      return;
    }
    if (e.key === " " && tag !== "button" && tag !== "a") {
      e.preventDefault();
      if (ui.tab === "practice" && ui.subtab.practice === "cards" && ui.cardDeck.length) {
        ui.cardFlipped = !ui.cardFlipped;
        renderCardStage();
      } else {
        cycleRecall();
      }
      return;
    }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && ui.tab === "study" && ui.subtab.study === "lessons" && !ui.patternFilter && !ui.lessonReviewOnly) {
      const list = getFilteredLessons();
      if (!list.length) return;
      e.preventDefault();
      stopShadowing();
      const idx = list.findIndex((l) => l.id === ui.activeLessonId);
      const nextIdx = e.key === "ArrowDown"
        ? (idx + 1) % list.length
        : (idx - 1 + list.length) % list.length;
      ui.activeLessonId = list[nextIdx].id;
      updateHash(`#${ui.activeLessonId}`);
      renderLessons();
    }
  });

  // Global delegated click handler
  document.addEventListener("click", (e) => {
    const t = e.target;

    // Diacritic buttons under global search
    const searchDia = t.closest("[data-search-char]");
    if (searchDia) {
      const inp = document.getElementById("global-search");
      const start = inp.selectionStart ?? inp.value.length;
      const end = inp.selectionEnd ?? inp.value.length;
      inp.value = inp.value.slice(0, start) + searchDia.dataset.searchChar + inp.value.slice(end);
      inp.focus();
      inp.setSelectionRange(start + 1, start + 1);
      ui.search = inp.value;
      renderLessons();
      renderVocab();
      return;
    }

    // Generic diacritic insertion button (works across Quiz, Word-Builder, Dictation, Mistake, Journal)
    const dia = t.closest("[data-insert-char]");
    if (dia) {
      const targetId = dia.dataset.insertTarget || "quiz-type-input";
      const inp = document.getElementById(targetId);
      if (inp && !inp.disabled) {
        const start = inp.selectionStart ?? inp.value.length;
        const end = inp.selectionEnd ?? inp.value.length;
        inp.value = inp.value.slice(0, start) + dia.dataset.insertChar + inp.value.slice(end);
        inp.focus();
        inp.setSelectionRange(start + 1, start + 1);
        inp.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return;
    }

    // Word of the Day -> Open in Vocab Bank
    const wotdOpen = t.closest("[data-wotd-open]");
    if (wotdOpen) {
      const pl = wotdOpen.dataset.wotdOpen;
      const searchEl = document.getElementById("global-search");
      searchEl.value = pl;
      ui.search = pl;
      ui.vocabSource = "all";
      ui.vocabCat = "All";
      ui.vocabRoot = null;
      ui.vocabUnit = null;
      ui.vocabReviewOnly = false;
      const match = DATA.vocab.find((v) => v.pl === pl);
      if (match && match.variants && match.variants.length) {
        ui.expandedVariants[wordKey(match)] = true;
      }
      switchSection("study", "vocab", true);
      renderVocab();
      return;
    }

    // Reveal individual blurred text in recall mode
    if ((t.matches("[data-en-reveal]") && ui.recall === "pl-en") ||
        (t.matches("[data-pl-reveal]") && ui.recall === "en-pl")) {
      t.classList.toggle("revealed");
      return;
    }

    // Audio buttons
    const speakBtn = t.closest("[data-speak-text]");
    if (speakBtn) {
      stopShadowing();
      const rate = speakBtn.dataset.speakRate ? parseFloat(speakBtn.dataset.speakRate) : null;
      speakTTS(speakBtn.dataset.speakText, null, rate);
      return;
    }

    // Sentence flag
    const flagSent = t.closest("[data-flag-sent]");
    if (flagSent) {
      const key = flagSent.dataset.flagSent;
      store.flaggedSentences[key] = !store.flaggedSentences[key];
      if (!store.flaggedSentences[key]) delete store.flaggedSentences[key];
      saveStore();
      renderHeader();
      renderLessons();
      if (ui.tab === "practice" && ui.subtab.practice === "blank" && ui.quizAnswered) renderQuizStage(ui.quizFeedback);
      return;
    }

    // Toggle vocab variants drawer
    const varBtn = t.closest("[data-toggle-var]");
    if (varBtn) {
      const k = varBtn.dataset.toggleVar;
      ui.expandedVariants[k] = !ui.expandedVariants[k];
      renderVocab();
      return;
    }

    // Vocab flag
    const flagWord = t.closest("[data-flag-word]");
    if (flagWord) {
      const key = flagWord.dataset.flagWord;
      store.flaggedWords[key] = !store.flaggedWords[key];
      if (!store.flaggedWords[key]) delete store.flaggedWords[key];
      saveStore();
      renderHeader();
      renderWordOfTheDay();
      renderVocab();
      if (ui.tab === "practice" && ui.subtab.practice === "cards") renderCardStage();
      return;
    }

    // Lesson filters & review chips
    if (t.id === "lesson-review-chip") {
      stopShadowing();
      ui.lessonReviewOnly = !ui.lessonReviewOnly;
      ui.patternFilter = null;
      renderLessons();
      return;
    }
    if (t.id === "clear-lesson-filters-btn" || t.id === "back-to-lessons-btn") {
      stopShadowing();
      ui.category = "All";
      ui.patternFilter = null;
      ui.lessonReviewOnly = false;
      renderLessons();
      return;
    }
    const jumpPat = t.closest("[data-jump-pat]");
    if (jumpPat) {
      stopShadowing();
      ui.patternFilter = jumpPat.dataset.jumpPat;
      ui.lessonReviewOnly = false;
      switchSection("study", "lessons", true);
      renderLessons();
      return;
    }

    // Sidebar lesson select
    const lessonBtn = t.closest("[data-lesson-id]");
    if (lessonBtn) {
      stopShadowing();
      ui.activeLessonId = lessonBtn.dataset.lessonId;
      updateHash(`#${ui.activeLessonId}`);
      renderLessons();
      return;
    }

    // Lesson header actions
    if (t.id === "play-lesson-btn") {
      const active = DATA.lessons.find((l) => l.id === ui.activeLessonId);
      if (active) startLessonShadowing(active, getActiveLessonDisplayPairs(active));
      return;
    }
    if (t.id === "toggle-teacher-prompts-btn") {
      ui.lessonTeacherMode = !ui.lessonTeacherMode;
      renderLessons();
      return;
    }
    if (t.id === "copy-notebook-btn") {
      const active = DATA.lessons.find((l) => l.id === ui.activeLessonId);
      if (active) copyLessonForNotebook(active);
      return;
    }
    if (t.id === "toggle-active-done-btn") {
      const id = ui.activeLessonId;
      const markingDone = !store.completedLessons[id];
      if (markingDone) {
        store.completedLessons[id] = true;
        logStudyAction(1);
      } else {
        delete store.completedLessons[id];
        saveStore();
        renderHeader();
      }
      renderLessons();
      return;
    }
    if (t.id === "quiz-this-lesson-btn") {
      document.getElementById("quiz-scope").value = ui.activeLessonId;
      switchSection("practice", "blank", true);
      loadNewQuizQuestion();
      return;
    }
    if (t.id === "quiz-review-btn") {
      document.getElementById("quiz-scope").value = "review";
      switchSection("practice", "blank", true);
      loadNewQuizQuestion();
      return;
    }

    // Vocab filters
    if (t.id === "vocab-review-chip") {
      ui.vocabReviewOnly = !ui.vocabReviewOnly;
      renderVocab();
      return;
    }
    if (t.id === "clear-vocab-filters-btn") {
      ui.vocabSource = "all";
      ui.vocabCat = "All";
      ui.vocabRoot = null;
      ui.vocabUnit = null;
      ui.vocabReviewOnly = false;
      renderVocab();
      return;
    }
    const rootBtn = t.closest("[data-root]");
    if (rootBtn) {
      ui.vocabRoot = rootBtn.dataset.root;
      ui.vocabUnit = null;
      ui.vocabSource = "all";
      ui.vocabCat = "All";
      ui.vocabReviewOnly = false;
      renderVocab();
      return;
    }
    const unitFilterBtn = t.closest("[data-unit-filter]");
    if (unitFilterBtn) {
      ui.vocabUnit = unitFilterBtn.dataset.unitFilter;
      ui.vocabRoot = null;
      ui.vocabSource = "all";
      ui.vocabCat = "All";
      ui.vocabReviewOnly = false;
      renderVocab();
      return;
    }

    // Reading Corner toggles & answers
    const readPromptsBtn = t.closest("[data-read-prompts]");
    if (readPromptsBtn) {
      const pid = readPromptsBtn.dataset.readPrompts;
      ui.readingTeacherMode[pid] = !ui.readingTeacherMode[pid];
      renderReadingTab();
      return;
    }
    const readEnBtn = t.closest("[data-read-en]");
    if (readEnBtn) {
      const pid = readEnBtn.dataset.readEn;
      ui.readingShowEn[pid] = !ui.readingShowEn[pid];
      renderReadingTab();
      return;
    }
    const readOptBtn = t.closest("[data-read-opt]");
    if (readOptBtn) {
      const qkey = readOptBtn.dataset.readQ;
      if (ui.readingAnswers[qkey] === undefined) {
        ui.readingAnswers[qkey] = Number(readOptBtn.dataset.readOpt);
        logStudyAction(1);
        renderReadingTab();
      }
      return;
    }

    // Quiz choices
    const qc = t.closest("[data-quiz-choice]");
    if (qc) {
      gradeQuizAnswer(qc.dataset.quizChoice);
      return;
    }
    if (t.id === "quiz-next-inline") {
      loadNewQuizQuestion();
      return;
    }

    // Flashcard interactions
    if (t.closest("#flashcard-box") && !t.closest(".audio-btn") && !t.closest(".flag-btn")) {
      ui.cardFlipped = !ui.cardFlipped;
      renderCardStage();
      return;
    }
    if (t.id === "card-flip-btn") {
      ui.cardFlipped = true;
      renderCardStage();
      return;
    }
    if (t.id === "card-again-btn") {
      if (ui.cardDeck.length) {
        const cur = ui.cardDeck.shift();
        ui.cardDeck.push(cur);
        ui.cardFlipped = false;
        logStudyAction(1);
        renderCardStage();
      }
      return;
    }
    if (t.id === "card-got-btn") {
      if (ui.cardDeck.length) {
        ui.cardDeck.shift();
        ui.cardMastered += 1;
        ui.cardFlipped = false;
        logStudyAction(1);
        renderCardStage();
      }
      return;
    }
    if (t.id === "card-restart-btn") {
      buildCardDeck();
      return;
    }

    // Profile list add/remove
    const addListBtn = t.closest("[data-add-list]");
    if (addListBtn) {
      const key = addListBtn.dataset.addList;
      const inp = document.getElementById(`add-${key}`);
      const val = (inp.value || "").trim();
      if (!val) return;
      const cur = clone(DATA.profile[key] || []);
      val.split(",").map((x) => x.trim()).filter(Boolean).forEach((entry) => {
        if (!cur.includes(entry)) cur.push(entry);
      });
      store.profileOverrides = Object.assign({}, store.profileOverrides || {}, { [key]: cur });
      store.dirtyFlags.profile = true;
      saveStore();
      inp.value = "";
      rebuildData();
      renderProfileListsOnly();
      updateDirtyIndicators();
      showToast("List updated (download profile.js to save to GitHub).");
      return;
    }
    const delListBtn = t.closest("[data-del-list]");
    if (delListBtn) {
      const key = delListBtn.dataset.delList;
      const idx = Number(delListBtn.dataset.delIdx);
      const cur = clone(DATA.profile[key] || []);
      cur.splice(idx, 1);
      store.profileOverrides = Object.assign({}, store.profileOverrides || {}, { [key]: cur });
      store.dirtyFlags.profile = true;
      saveStore();
      rebuildData();
      renderProfileListsOnly();
      updateDirtyIndicators();
      return;
    }

    // Workbook unit toggle
    const wbUnit = t.closest("[data-wb-unit]");
    if (wbUnit) {
      const key = wbUnit.dataset.wbUnit;
      const cur = store.workbookProgress[key] || "none";
      const next = cur === "none" ? "progress" : cur === "progress" ? "done" : "none";
      if (next === "none") delete store.workbookProgress[key];
      else store.workbookProgress[key] = next;
      saveStore();
      renderWorkbookTracker();
      return;
    }
    const filterBook = t.closest("[data-filter-book]");
    if (filterBook) {
      ui.vocabSource = filterBook.dataset.filterBook;
      ui.vocabCat = "All";
      ui.vocabRoot = null;
      ui.vocabUnit = null;
      ui.vocabReviewOnly = false;
      switchSection("study", "vocab", true);
      renderVocab();
    }
  });

  // Checkbox completion in sidebar
  document.addEventListener("change", (e) => {
    if (e.target.matches("[data-done-id]")) {
      const id = e.target.dataset.doneId;
      if (e.target.checked) {
        store.completedLessons[id] = true;
        logStudyAction(1);
      } else {
        delete store.completedLessons[id];
        saveStore();
        renderHeader();
      }
      renderLessons();
    }
  });

  // Quiz & Level Test form submissions
  document.addEventListener("submit", (e) => {
    if (e.target.id === "quiz-type-form") {
      e.preventDefault();
      gradeQuizAnswer(document.getElementById("quiz-type-input").value);
    }
    if (e.target.id === "level-test-form") {
      e.preventDefault();
      ui.testAnswers = {};
      const questions = DATA.a2Test;
      questions.forEach((_, idx) => {
        const picked = e.target.querySelector(`input[name="tq-${idx}"]:checked`);
        if (picked) ui.testAnswers[idx] = Number(picked.value);
      });
      const counts = { vocab: [0, 0], grammar: [0, 0], reading: [0, 0] };
      let totalRight = 0;
      questions.forEach((q, idx) => {
        counts[q.section][1] += 1;
        if (ui.testAnswers[idx] === q.answer) {
          counts[q.section][0] += 1;
          totalRight += 1;
        }
      });
      const pct = questions.length ? Math.round((totalRight / questions.length) * 100) : 0;
      const band = getBand(pct);
      store.testHistory.push({
        date: new Date().toLocaleDateString("en-GB"),
        totalRight,
        total: questions.length,
        pct,
        band,
        vocab: counts.vocab[1] ? Math.round((counts.vocab[0] / counts.vocab[1]) * 100) : 0,
        grammar: counts.grammar[1] ? Math.round((counts.grammar[0] / counts.grammar[1]) * 100) : 0,
        reading: counts.reading[1] ? Math.round((counts.reading[0] / counts.reading[1]) * 100) : 0
      });
      logStudyAction(1);
      ui.testSubmitted = true;
      ui.testActive = false;
      renderTestTab();
      showToast(`Test graded: ${pct}% (${band})`);
    }
  });

  document.getElementById("quiz-new-btn").addEventListener("click", loadNewQuizQuestion);
  document.getElementById("quiz-scope").addEventListener("change", loadNewQuizQuestion);
  document.getElementById("quiz-mode").addEventListener("change", () => {
    if (ui.quizCurrent) renderQuizStage(ui.quizAnswered ? ui.quizFeedback : null);
  });
  document.getElementById("quiz-reset-score-btn").addEventListener("click", () => {
    store.quizStats = { right: 0, total: 0, streak: 0 };
    saveStore();
    renderQuizStats();
    showToast("Quiz score reset.");
  });

  document.getElementById("card-scope").addEventListener("change", () => buildCardDeck());
  document.getElementById("card-dir").addEventListener("change", () => {
    ui.cardFlipped = false;
    renderCardStage();
  });
  document.getElementById("card-shuffle-btn").addEventListener("click", () => buildCardDeck());

  document.getElementById("start-test-btn").addEventListener("click", () => {
    ui.testActive = true;
    ui.testSubmitted = false;
    ui.testAnswers = {};
    renderTestTab();
  });
  document.getElementById("clear-test-history-btn").addEventListener("click", () => {
    if (!confirm("Clear saved Level Test score history?")) return;
    store.testHistory = [];
    saveStore();
    renderTestHistory();
  });

  // Profile form & direct profile.js export
  document.getElementById("play-bio-btn").addEventListener("click", () => {
    stopShadowing();
    speakTTS(document.getElementById("prof-bio-pl").value || DATA.profile.bioPl);
  });
  document.getElementById("profile-download-btn").addEventListener("click", downloadProfileJs);
  document.getElementById("profile-form").addEventListener("submit", (e) => {
    e.preventDefault();
    store.profileOverrides = Object.assign({}, store.profileOverrides || {}, {
      name: document.getElementById("prof-name").value.trim(),
      city: document.getElementById("prof-city").value.trim(),
      country: document.getElementById("prof-country").value.trim(),
      school: document.getElementById("prof-school").value.trim(),
      bioPl: document.getElementById("prof-bio-pl").value.trim(),
      bioEn: document.getElementById("prof-bio-en").value.trim()
    });
    store.dirtyFlags.profile = true;
    saveStore();
    rebuildData();
    renderHeader();
    showToast("Saved in browser! Click Download profile.js to update GitHub.");
  });

  // Builder: Contribution mode
  document.getElementById("gf-mode-toggle").addEventListener("change", (e) => {
    ui.gfMode = e.target.checked;
    renderBuilderSelects();
    showToast(ui.gfMode ? "From Her mode ON — new entries auto-tagged." : "From Her mode OFF.");
  });

  document.getElementById("new-l-batch").addEventListener("input", (e) => {
    const parsed = parseBatchSentences(e.target.value);
    document.getElementById("batch-preview").textContent = `${parsed.length} sentence pair(s) detected`;
  });

  document.getElementById("add-lesson-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("new-l-title").value.trim();
    const englishTitle = document.getElementById("new-l-en").value.trim();
    const category = document.getElementById("new-l-cat").value;
    const source = ui.gfMode ? "gf" : document.getElementById("new-l-source").value;
    const krokUnit = document.getElementById("new-l-krok").value.trim();
    const note = document.getElementById("new-l-note").value.trim();
    const sentences = parseBatchSentences(document.getElementById("new-l-batch").value);
    if (!title || !englishTitle) return;

    const isFromHer = ui.gfMode || source === "gf";
    if (isFromHer) {
      const nextNum = DATA.fromHer.lessons.length + 1;
      const id = `gf-${slugify(title).slice(0, 14)}-${Date.now().toString(36).slice(-4)}`;
      const lessonObj = { id, number: nextNum, title, englishTitle, category, source: "gf", sentences, notes: note ? [note] : [] };
      if (krokUnit) lessonObj.krokUnit = krokUnit;
      store.addedFromHerLessons.push(lessonObj);
      store.dirtyFlags.fromher = true;
      saveStore();
      e.target.reset();
      document.getElementById("batch-preview").textContent = "0 sentences detected";
      refreshAll();
      renderBuilderSelects(id);
      document.getElementById("sync-status").textContent = `Created From Her Lesson ${nextNum}: "${title}" (${sentences.length} items) — saved in Together → From Her.`;
      showToast(`Saved "${title}" to Together → From Her!`);
      return;
    }

    const maxNum = Math.floor(Math.max(20, ...DATA.lessons.map((l) => Number(l.number) || 0)));
    const nextNum = maxNum + 1;
    const id = `lesson-${nextNum}-${slugify(title).slice(0, 12)}`;
    const lessonObj = { id, number: nextNum, title, englishTitle, category, source, sentences, notes: note ? [note] : [] };
    if (krokUnit) lessonObj.krokUnit = krokUnit;

    store.addedLessons.push(lessonObj);
    store.dirtyFlags.lessons = true;
    saveStore();
    e.target.reset();
    document.getElementById("batch-preview").textContent = "0 sentences detected";
    ui.activeLessonId = id;
    refreshAll();
    renderBuilderSelects(id);
    document.getElementById("sync-status").textContent = `Created Lesson ${nextNum}: "${title}" (${sentences.length} sentences).`;
    showToast(`Created Lesson ${nextNum}!`);
  });

  document.getElementById("add-word-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const pl = document.getElementById("new-w-pl").value.trim();
    const en = document.getElementById("new-w-en").value.trim();
    const category = document.getElementById("new-w-cat").value.trim();
    const source = ui.gfMode ? "gf" : document.getElementById("new-w-source").value;
    const root = document.getElementById("new-w-root").value.trim();
    const rootFamily = document.getElementById("new-w-rf").value.trim();
    const krokUnit = document.getElementById("new-w-krok").value.trim();
    if (!pl || !en || !category) return;

    const word = { pl, en, category, source };
    if (root) word.root = root;
    if (rootFamily) word.rootFamily = rootFamily;
    if (krokUnit) word.krokUnit = krokUnit;

    const isFromHer = ui.gfMode || source === "gf";
    if (isFromHer) {
      if (DATA.fromHer.words.some((v) => wordKey(v) === wordKey(word))) {
        document.getElementById("sync-status").textContent = `"${pl}" is already in Together → From Her.`;
        showToast(`"${pl}" already in From Her.`);
        return;
      }
      store.addedFromHerWords.push(word);
      store.dirtyFlags.fromher = true;
      saveStore();
      e.target.reset();
      refreshAll();
      document.getElementById("sync-status").textContent = `Added "${pl}" → "${en}" to Together → From Her.`;
      showToast(`Added "${pl}" to From Her!`);
      return;
    }

    if (DATA.vocab.some((v) => wordKey(v) === wordKey(word))) {
      document.getElementById("sync-status").textContent = `"${pl}" is already in your Vocab Bank.`;
      showToast(`"${pl}" already exists.`);
      return;
    }

    store.addedWords.push(word);
    store.dirtyFlags.vocab = true;
    saveStore();
    e.target.reset();
    refreshAll();
    document.getElementById("sync-status").textContent = `Added word "${pl}" → "${en}".`;
    showToast(`Added "${pl}"`);
  });

  document.getElementById("add-sentence-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const lessonId = document.getElementById("new-s-lesson").value;
    const pl = document.getElementById("new-s-pl").value.trim();
    const en = document.getElementById("new-s-en").value.trim();
    const source = ui.gfMode ? "gf" : document.getElementById("new-s-source").value;
    const pattern = document.getElementById("new-s-pattern").value.trim();
    const note = document.getElementById("new-s-note").value.trim();
    if (!lessonId || !pl || !en) {
      if (!lessonId) showToast("Create a lesson first before adding items.");
      return;
    }

    const isFromHer = ui.gfMode || source === "gf" || DATA.fromHer.lessons.some((l) => l.id === lessonId);
    if (isFromHer) {
      const target = DATA.fromHer.lessons.find((l) => l.id === lessonId);
      if (!target) {
        showToast("Select one of Her Lessons first.");
        return;
      }
      if (target.sentences.some((s) => norm(s.pl) === norm(pl) && norm(s.en) === norm(en))) {
        document.getElementById("sync-status").textContent = "That item is already in this From Her lesson.";
        showToast("Item already exists.");
        return;
      }
      const sent = { lessonId, pl, en, source: "gf" };
      if (pattern) sent.patterns = [pattern];
      if (note) sent.note = note;
      store.addedFromHerSentences.push(sent);
      store.dirtyFlags.fromher = true;
      saveStore();
      e.target.reset();
      refreshAll();
      renderBuilderSelects(lessonId);
      document.getElementById("sync-status").textContent = `Added "${pl}" to Together → From Her (${target.title}).`;
      showToast(`Added to ${target.title}!`);
      return;
    }

    const target = DATA.lessons.find((l) => l.id === lessonId);
    if (target && target.sentences.some((s) => norm(s.pl) === norm(pl) && norm(s.en) === norm(en))) {
      document.getElementById("sync-status").textContent = "That sentence is already in this lesson.";
      showToast("Sentence already exists.");
      return;
    }

    const sent = { lessonId, pl, en, source };
    if (pattern) sent.patterns = [pattern];
    if (note) sent.note = note;

    store.addedSentences.push(sent);
    store.dirtyFlags.lessons = true;
    saveStore();
    e.target.reset();
    refreshAll();
    renderBuilderSelects(lessonId);
    document.getElementById("sync-status").textContent = `Added sentence to ${target ? target.title : lessonId}.`;
    showToast("Sentence added!");
  });

  // Sync: Export / Import JSON Patch (includes From Her additions!)
  document.getElementById("export-patch-btn").addEventListener("click", () => {
    const patch = {
      type: "polish-hub-patch",
      version: 4,
      exportedAt: new Date().toISOString(),
      addedLessons: store.addedLessons,
      addedWords: store.addedWords,
      addedSentences: store.addedSentences,
      addedFromHerLessons: store.addedFromHerLessons,
      addedFromHerWords: store.addedFromHerWords,
      addedFromHerSentences: store.addedFromHerSentences,
      savedChallenges: store.savedChallenges,
      savedMistakes: store.savedMistakes
    };
    const dateStamp = localDateStr();
    downloadFile(`polish-hub-patch-${dateStamp}.json`, JSON.stringify(patch, null, 2), "application/json");
    const fhCount = patch.addedFromHerLessons.length + patch.addedFromHerWords.length + patch.addedFromHerSentences.length + patch.savedChallenges.length + patch.savedMistakes.length;
    document.getElementById("sync-status").textContent =
      `Exported patch: ${patch.addedLessons.length} lesson(s), ${patch.addedWords.length} word(s), ${patch.addedSentences.length} sentence(s), ${fhCount} From Her item(s).`;
  });

  document.getElementById("import-patch-input").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const patch = JSON.parse(String(reader.result));
        if (!patch || typeof patch !== "object") throw new Error("Invalid patch format");
        let lAdded = 0, wAdded = 0, sAdded = 0, fhAdded = 0;

        (patch.addedLessons || []).forEach((nl) => {
          if (!nl || !nl.id) return;
          if (nl.source === "gf") {
            if (!DATA.fromHer.lessons.some((l) => l.id === nl.id) && !store.addedFromHerLessons.some((l) => l.id === nl.id)) {
              store.addedFromHerLessons.push(nl);
              fhAdded++;
            }
          } else if (!DATA.lessons.some((l) => l.id === nl.id) && !store.addedLessons.some((l) => l.id === nl.id)) {
            store.addedLessons.push(nl);
            lAdded++;
          }
        });
        (patch.addedWords || []).forEach((nw) => {
          if (!nw || !nw.pl || !nw.en) return;
          if (nw.source === "gf") {
            if (!DATA.fromHer.words.some((v) => wordKey(v) === wordKey(nw))) {
              store.addedFromHerWords.push(nw);
              fhAdded++;
            }
          } else if (!DATA.vocab.some((v) => wordKey(v) === wordKey(nw))) {
            store.addedWords.push(nw);
            wAdded++;
          }
        });
        (patch.addedSentences || []).forEach((ns) => {
          if (!ns || !ns.lessonId || !ns.pl || !ns.en) return;
          if (ns.source === "gf") return;
          const target = DATA.lessons.find((l) => l.id === ns.lessonId);
          const dupInBase = target && target.sentences.some((s) => norm(s.pl) === norm(ns.pl) && norm(s.en) === norm(ns.en));
          const dupInStore = store.addedSentences.some((s) => s.lessonId === ns.lessonId && norm(s.pl) === norm(ns.pl) && norm(s.en) === norm(ns.en));
          if (!dupInBase && !dupInStore) {
            store.addedSentences.push(ns);
            sAdded++;
          }
        });

        // V4 From Her patch fields
        (patch.addedFromHerLessons || []).forEach((nl) => {
          if (nl && nl.id && !DATA.fromHer.lessons.some((l) => l.id === nl.id) && !store.addedFromHerLessons.some((l) => l.id === nl.id)) {
            store.addedFromHerLessons.push(nl);
            fhAdded++;
          }
        });
        (patch.addedFromHerWords || []).forEach((nw) => {
          if (nw && nw.pl && nw.en && !DATA.fromHer.words.some((v) => wordKey(v) === wordKey(nw))) {
            store.addedFromHerWords.push(nw);
            fhAdded++;
          }
        });
        (patch.addedFromHerSentences || []).forEach((ns) => {
          if (!ns || !ns.lessonId || !ns.pl || !ns.en) return;
          const dupInStore = store.addedFromHerSentences.some((s) => s.lessonId === ns.lessonId && norm(s.pl) === norm(ns.pl) && norm(s.en) === norm(ns.en));
          if (!dupInStore) {
            store.addedFromHerSentences.push(ns);
            fhAdded++;
          }
        });
        (patch.savedChallenges || []).forEach((ch) => {
          if (ch && ch.id && !DATA.fromHer.challenges.some((x) => x.id === ch.id)) {
            store.savedChallenges.push(ch);
            fhAdded++;
          }
        });
        (patch.savedMistakes || []).forEach((ms) => {
          if (ms && ms.id && !DATA.fromHer.mistakes.some((x) => x.id === ms.id)) {
            store.savedMistakes.push(ms);
            fhAdded++;
          }
        });

        if (lAdded || sAdded) store.dirtyFlags.lessons = true;
        if (wAdded) store.dirtyFlags.vocab = true;
        if (fhAdded) store.dirtyFlags.fromher = true;
        saveStore();
        refreshAll();
        const msg = `Merged patch: +${lAdded} lesson(s), +${wAdded} word(s), +${sAdded} sentence(s), +${fhAdded} From Her item(s).`;
        document.getElementById("sync-status").textContent = msg;
        showToast(msg);
      } catch (err) {
        document.getElementById("sync-status").textContent = `Patch import failed: ${err.message}`;
        showToast("Invalid patch JSON file.");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  document.getElementById("export-lessons-btn").addEventListener("click", () => {
    const cleanLessons = DATA.lessons.map((l) => ({
      ...l,
      sentences: l.sentences.map(({ isAdded, ...rest }) => rest)
    }));
    exportJsModule("lessons.js", "POLISH_HUB_LESSONS", cleanLessons);
    store.dirtyFlags.lessons = false;
    saveStore();
    updateDirtyIndicators();
    document.getElementById("sync-status").textContent = "Downloaded updated lessons.js.";
  });

  document.getElementById("export-vocab-btn").addEventListener("click", () => {
    exportJsModule("vocab.js", "POLISH_HUB_VOCAB", DATA.vocab);
    store.dirtyFlags.vocab = false;
    saveStore();
    updateDirtyIndicators();
    document.getElementById("sync-status").textContent = "Downloaded updated vocab.js.";
  });

  document.getElementById("export-profile-btn").addEventListener("click", downloadProfileJs);

  document.getElementById("export-fromher-btn").addEventListener("click", () => {
    exportJsModule("fromher.js", "POLISH_HUB_FROM_HER", DATA.fromHer);
    store.dirtyFlags.fromher = false;
    saveStore();
    updateDirtyIndicators();
    document.getElementById("sync-status").textContent = "Downloaded updated fromher.js.";
    showToast("Downloaded fromher.js — upload to GitHub to save permanently.");
  });

  document.getElementById("reset-local-btn").addEventListener("click", () => {
    if (!confirm("Clear locally saved words, lessons, sentences, profile edits, and flags in this browser? Download your updated JS files or patch first.")) return;
    localStorage.removeItem(STORAGE_KEY_V3);
    store = loadStore();
    refreshAll();
    document.getElementById("sync-status").textContent = "Browser additions cleared.";
    showToast("Cleared browser additions.");
  });

  function saveFromHerChallenge(title, items) {
    if (!items || !items.length) return false;
    const id = `ch-${slugify(title).slice(0, 14)}-${Date.now().toString(36).slice(-4)}`;
    store.savedChallenges.push({
      id,
      title: String(title || "Her Daily 5").trim(),
      savedAt: localDateStr(),
      items: items.map((it) => ({ pl: it.pl, en: it.en }))
    });
    store.dirtyFlags.fromher = true;
    saveStore();
    refreshAll();
    showToast("Saved challenge to Together → From Her!");
    return true;
  }

  function saveFromHerMistake(title, items) {
    if (!items || !items.length) return false;
    const id = `ms-${slugify(title).slice(0, 14)}-${Date.now().toString(36).slice(-4)}`;
    store.savedMistakes.push({
      id,
      title: String(title || "Spot the Mistake").trim(),
      savedAt: localDateStr(),
      items: items.map((it) => ({
        sentence: it.sentence,
        wrongIndex: it.wrongIndex,
        fix: it.fix,
        en: it.en || "",
        explain: it.explain || ""
      }))
    });
    store.dirtyFlags.fromher = true;
    saveStore();
    refreshAll();
    showToast("Saved mistake set to Together → From Her!");
    return true;
  }

  function deleteFromHerSaved(id) {
    if (!id) return;
    store.deletedFromHerIds[id] = true;
    store.savedChallenges = store.savedChallenges.filter((x) => x.id !== id);
    store.savedMistakes = store.savedMistakes.filter((x) => x.id !== id);
    store.dirtyFlags.fromher = true;
    saveStore();
    refreshAll();
    showToast("Removed from From Her.");
  }

  function launchCards(customList, label = "Custom Set") {
    if (!customList || !customList.length) {
      showToast("No items to practice yet.");
      return;
    }
    switchSection("practice", "cards", true);
    buildCardDeck(customList);
    showToast(`Loaded ${customList.length} card(s) from ${label}.`);
  }

  // ── 16. PUBLIC API FOR activities.js ───────────────────────────────────────
  window.PolishHubAPI = {
    getData: () => DATA,
    getStore: () => store,
    saveStore,
    refreshAll,
    logStudyAction,
    speakTTS,
    stopAudio,
    startLessonShadowing,
    isShadowing: () => isShadowing,
    showToast,
    copyText,
    esc,
    norm,
    wordKey,
    sentKey,
    badgeHtml,
    localDateStr,
    shuffle,
    cleanPolishForTTS,
    switchSection,
    updateHash,
    applyHashRoute,
    launchCards,
    saveFromHerChallenge,
    saveFromHerMistake,
    deleteFromHerSaved,
    onSubtab: (subName, fn) => { subtabHooks[subName] = fn; },
    onHash: (fn) => { hashHooks.push(fn); },
    onRefresh: (fn) => { refreshHooks.push(fn); }
  };

  // ── 17. INIT ───────────────────────────────────────────────────────────────
  applyTheme();
  document.getElementById("speed-select").value = store.audioPrefs.speed || "1";
  if ("speechSynthesis" in window) {
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
  }
  renderHeader();
  renderWordOfTheDay();
  renderCheatSheet();
  renderLessons();
  renderVocab();
  renderReadingTab();
  populateQuizScopes();
  renderBuilderSelects();
  renderTestTab();
  applyHashRoute();
  updateHeaderOffset();
  if ("ResizeObserver" in window) {
    const hdr = document.querySelector(".site-header");
    if (hdr) new ResizeObserver(updateHeaderOffset).observe(hdr);
  }
})();
