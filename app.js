(() => {
  "use strict";

  // ── 1. CHECK SPLIT DATA FILES ──────────────────────────────────────────────
  const missing = [];
  if (!window.POLISH_HUB_PROFILE) missing.push("profile.js");
  if (!window.POLISH_HUB_LESSONS) missing.push("lessons.js");
  if (!window.POLISH_HUB_VOCAB) missing.push("vocab.js");
  if (missing.length) {
    const errEl = document.getElementById("load-error");
    if (errEl) {
      errEl.textContent = `Could not load ${missing.join(", ")}. Make sure all 6 files sit in the same folder with exact lowercase names.`;
      errEl.classList.remove("hidden");
    }
    return;
  }

  const STORAGE_KEY_V2 = "pl_hub_state_v2";
  const STORAGE_KEY_V1 = "pl_hub_overrides_v1";

  const SOURCE_LABELS = {
    notebook: "Notebook",
    lesson10: "Lesson 10",
    lingvist: "Lingvist",
    inferred: "Inferred A2",
    gf: "From Her",
    krok1: "Krok 1",
    krok2: "Krok 2"
  };

  const LEVEL_TEST_QUESTIONS = [
    // Section 1: Vocabulary (8)
    {
      section: "vocab",
      prompt: "Nie mam drobnych, więc zapłacę _____.",
      options: ["kartą", "paragonem", "kasą", "sklepem"],
      answer: 0,
      explain: "'Zapłacić kartą' (Instrumental) means 'to pay by card'."
    },
    {
      section: "vocab",
      prompt: "W sklepie poprosiłem o _____, bo chcę sprawdzić cenę.",
      options: ["pokój", "paragon", "rozwój", "zysk"],
      answer: 1,
      explain: "'Paragon' is a receipt."
    },
    {
      section: "vocab",
      prompt: "Po pracy chcę po prostu _____, bo to był długi dzień.",
      options: ["opisać", "wydawać", "odpocząć", "przewyższać"],
      answer: 2,
      explain: "'Odpocząć' means 'to rest / relax'."
    },
    {
      section: "vocab",
      prompt: "Jeśli chcesz kupić coś taniej, sprawdź, czy jest na _____.",
      options: ["granicy", "kontroli", "teorii", "promocji"],
      answer: 3,
      explain: "'Na promocji' means 'on sale'."
    },
    {
      section: "vocab",
      prompt: "Trzeba odróżnić przyczynę problemu od jego _____.",
      options: ["skutków", "wniosków", "teorii", "rozmów"],
      answer: 0,
      explain: "'Przyczyna' (cause) contrasts with 'skutek / skutki' (effects/outcomes)."
    },
    {
      section: "vocab",
      prompt: "Ta teoria brzmi logicznie, ale nie ma _____ w danych.",
      options: ["pomysłu", "pokrycia", "spaceru", "smaku"],
      answer: 1,
      explain: "'Nie ma pokrycia w danych' is the natural phrase for 'isn't backed by data'."
    },
    {
      section: "vocab",
      prompt: "Moim zdaniem kluczowym _____ jest tutaj kontekst historyczny.",
      options: ["zegarem", "przystankiem", "czynnikiem", "smakiem"],
      answer: 2,
      explain: "'Czynnik' means 'factor' (here Instrumental: 'kluczowym czynnikiem')."
    },
    {
      section: "vocab",
      prompt: "Podsumowując, koszty _____ potencjalne korzyści.",
      options: ["oglądają", "wspierają", "szukają", "przewyższają"],
      answer: 3,
      explain: "'Przewyższać' means 'to outweigh / exceed'."
    },

    // Section 2: Grammar Patterns (10)
    {
      section: "grammar",
      prompt: "Mieszkam w _____ od roku.",
      options: ["Łodzi", "Łódź", "Łodzią", "Łódzi"],
      answer: 0,
      explain: "'w + Locative' changes 'Łódź' to 'w Łodzi'."
    },
    {
      section: "grammar",
      prompt: "Dzisiaj rano nie mam _____ na kawę.",
      options: ["czas", "czasu", "czasem", "czasie"],
      answer: 1,
      explain: "Negation ('nie mam / nie ma') requires Genitive: 'nie mam czasu'."
    },
    {
      section: "grammar",
      prompt: "To nie jest kwestia _____, tylko chłodnej kalkulacji.",
      options: ["emocja", "emocje", "emocji", "emocjom"],
      answer: 2,
      explain: "'Kwestia + Genitive' gives 'kwestia emocji' (plural Genitive)."
    },
    {
      section: "grammar",
      prompt: "Moja opinia opiera się na błędnym _____.",
      options: ["założenie", "założenia", "założeniem", "założeniu"],
      answer: 3,
      explain: "'Opierać się na + Locative' → 'na błędnym założeniu'."
    },
    {
      section: "grammar",
      prompt: "To, czy pójdziemy na spacer, zależy od _____.",
      options: ["pogody", "pogoda", "pogodę", "pogodą"],
      answer: 0,
      explain: "'Zależeć od + Genitive' → 'od pogody'."
    },
    {
      section: "grammar",
      prompt: "Wczoraj Anna długo _____ z przyjaciółmi w parku.",
      options: ["rozmawiał", "rozmawiała", "rozmawiałem", "rozmawiali"],
      answer: 1,
      explain: "Past tense feminine singular ends in '-ła' ('Anna rozmawiała')."
    },
    {
      section: "grammar",
      prompt: "Chciałbym, żebyśmy jutro _____ razem o wszystkim.",
      options: ["rozmawiamy", "rozmawiać", "porozmawiali", "porozmawiam"],
      answer: 2,
      explain: "'Żebyśmy' pairs with past-tense plural form ('żebyśmy porozmawiali')."
    },
    {
      section: "grammar",
      prompt: "Pytasz formalnie nieznajomą kobietę: „Czy _____ to powtórzyć?”",
      options: ["możesz", "może pan", "możecie", "może pani"],
      answer: 3,
      explain: "Formal singular addressing a woman uses 'czy może pani...'."
    },
    {
      section: "grammar",
      prompt: "Idę do sklepu, _____ kupić chleb i wodę.",
      options: ["żeby", "bo", "ale", "więc"],
      answer: 0,
      explain: "'Żeby + infinitive' expresses purpose ('in order to')."
    },
    {
      section: "grammar",
      prompt: "Nie piję kawy _____ cukru.",
      options: ["dla", "bez", "po", "przy"],
      answer: 1,
      explain: "'Bez + Genitive' means 'without' ('bez cukru')."
    },

    // Section 3: Reading Comprehension (6 across 3 passages)
    {
      section: "reading",
      passageId: "A",
      passageTitle: "Text A — Everyday routine",
      passage: "Marek mieszka w Łodzi i studiuje ekonomię. W tygodniu wstaje wcześnie, uczy się na uczelni i pracuje w biurze blisko centrum. W weekendy nie lubi siedzieć w domu — woli spotkać się z przyjaciółmi na kawę albo iść na długi spacer do parku, jeśli pogoda jest ładna.",
      prompt: "Co Marek robi w tygodniu?",
      options: [
        "Tylko odpoczywa w domu",
        "Studiuje i pracuje w biurze",
        "Podróżuje po Polsce",
        "Uczy języka angielskiego"
      ],
      answer: 1,
      explain: "The text says: 'uczy się na uczelni i pracuje w biurze blisko centrum'."
    },
    {
      section: "reading",
      passageId: "A",
      prompt: "Kiedy Marek idzie na spacer do parku?",
      options: [
        "Codziennie rano przed pracą",
        "Tylko wtedy, gdy pada deszcz",
        "W weekend, jeśli jest ładna pogoda",
        "W poniedziałek wieczorem"
      ],
      answer: 2,
      explain: "'W weekendy ... iść na długi spacer do parku, jeśli pogoda jest ładna'."
    },
    {
      section: "reading",
      passageId: "B",
      passageTitle: "Text B — At the shop",
      passage: "W sobotę rano Anna poszła do małego sklepu blisko mieszkania. Chciała kupić herbatę i chleb, ale herbata była za droga. Na szczęście znalazła inną na promocji i zapłaciła kartą, bo nie miała gotówki. Na końcu poprosiła o paragon.",
      prompt: "Dlaczego Anna nie kupiła pierwszej herbaty?",
      options: [
        "Była za droga",
        "Nie było jej w sklepie",
        "Nie miała czasu",
        "Produkt był uszkodzony"
      ],
      answer: 0,
      explain: "'herbata była za droga' = the tea was too expensive."
    },
    {
      section: "reading",
      passageId: "B",
      prompt: "Jak Anna zapłaciła w sklepie?",
      options: [
        "Drobnych miała dużo",
        "Nie zapłaciła, bo to był prezent",
        "Gotówką za chleb i kartą za herbatę",
        "Kartą, bo nie miała gotówki"
      ],
      answer: 3,
      explain: "'zapłaciła kartą, bo nie miała gotówki'."
    },
    {
      section: "reading",
      passageId: "C",
      passageTitle: "Text C — Short opinion",
      passage: "Niektórzy mówią, że niższe podatki zawsze pomagają gospodarce. Jednak w praktyce sytuacja zależy od wielu czynników. Z jednej strony firmy mają więcej pieniędzy na rozwój, ale z drugiej państwo może mieć mniejsze dochody na ważne usługi. Dlatego przed decyzją warto spojrzeć na dane, a nie tylko na emocje.",
      prompt: "Co według tekstu wpływa na efekt niższych podatków?",
      options: [
        "Tylko opinia jednego polityka",
        "Wiele różnych czynników",
        "Wyłącznie pogoda w kraju",
        "Ceny biletów w kinie"
      ],
      answer: 1,
      explain: "'sytuacja zależy od wielu czynników' = it depends on many factors."
    },
    {
      section: "reading",
      passageId: "C",
      prompt: "Co autor radzi zrobić przed podjęciem decyzji?",
      options: [
        "Zawsze podnosić wszystkie podatki",
        "Ignorować dochody państwa",
        "Spojrzeć na dane zamiast tylko na emocje",
        "Słuchać tylko prostych haseł"
      ],
      answer: 2,
      explain: "'warto spojrzeć na dane, a nie tylko na emocje'."
    }
  ];

  // ── 2. LOAD & MERGE STATE (with v1 migration) ──────────────────────────────
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function loadStore() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY_V2) || "null"); } catch { raw = null; }
    if (!raw) {
      raw = {
        addedLessons: [],
        addedWords: [],
        addedSentences: [],
        completedLessons: {},
        flaggedSentences: {},
        flaggedWords: {},
        workbookProgress: {},
        profileOverrides: null,
        testHistory: [],
        quizStats: { right: 0, total: 0, streak: 0 },
        audioPrefs: { speed: "0.9", voiceURI: "", tryMp3: false },
        dark: false
      };
      // Migrate from v1 if present
      try {
        const v1 = JSON.parse(localStorage.getItem(STORAGE_KEY_V1) || "null");
        if (v1) {
          if (Array.isArray(v1.addedWords)) raw.addedWords = v1.addedWords;
          if (Array.isArray(v1.addedSentences)) raw.addedSentences = v1.addedSentences;
          if (typeof v1.dark === "boolean") raw.dark = v1.dark;
        }
      } catch { /* ignore */ }
    }
    raw.addedLessons = Array.isArray(raw.addedLessons) ? raw.addedLessons : [];
    raw.addedWords = Array.isArray(raw.addedWords) ? raw.addedWords : [];
    raw.addedSentences = Array.isArray(raw.addedSentences) ? raw.addedSentences : [];
    raw.completedLessons = raw.completedLessons || {};
    raw.flaggedSentences = raw.flaggedSentences || {};
    raw.flaggedWords = raw.flaggedWords || {};
    raw.workbookProgress = raw.workbookProgress || {};
    raw.testHistory = Array.isArray(raw.testHistory) ? raw.testHistory : [];
    raw.quizStats = raw.quizStats || { right: 0, total: 0, streak: 0 };
    raw.audioPrefs = raw.audioPrefs || { speed: "0.9", voiceURI: "", tryMp3: false };
    return raw;
  }

  let store = loadStore();
  let DATA = null;

  function saveStore() {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(store));
  }

  function rebuildData() {
    const profileBase = clone(window.POLISH_HUB_PROFILE);
    if (store.profileOverrides) {
      profileBase.profile = Object.assign({}, profileBase.profile, store.profileOverrides);
    }
    const lessons = clone(window.POLISH_HUB_LESSONS);
    store.addedLessons.forEach((nl) => {
      if (!lessons.some((l) => l.id === nl.id)) lessons.push(clone(nl));
    });
    store.addedSentences.forEach((s) => {
      const target = lessons.find((l) => l.id === s.lessonId);
      if (target) {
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
    store.addedWords.forEach((w) => vocab.push(clone(w)));

    DATA = {
      meta: profileBase.meta,
      categories: profileBase.categories,
      profile: profileBase.profile,
      workbooks: profileBase.workbooks,
      lessons,
      vocab
    };
  }
  rebuildData();

  // ── 3. UI STATE ────────────────────────────────────────────────────────────
  const ui = {
    tab: "lessons",
    category: "All",
    patternFilter: null,
    lessonReviewOnly: false,
    activeLessonId: DATA.lessons[0]?.id || "",
    vocabSource: "all",
    vocabCat: "All",
    vocabRoot: null,
    vocabUnit: null,
    vocabReviewOnly: false,
    search: "",
    recall: "off",
    gfMode: false,
    quizCurrent: null,
    quizAnswered: false,
    quizFeedback: null,
    testActive: false,
    testSubmitted: false,
    testAnswers: {}
  };

  // ── 4. UTILITIES ───────────────────────────────────────────────────────────
  const esc = (s) => String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  const norm = (s) => String(s ?? "").toLowerCase().trim();

  function sentKey(lessonId, idx) {
    return `${lessonId}::${idx}`;
  }

  function wordKey(w) {
    return `${norm(w.pl)}||${norm(w.en)}`;
  }

  function slugify(s) {
    return String(s || "item")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/ł/g, "l")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "item";
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function badgeHtml(src) {
    const key = src || "notebook";
    return `<span class="badge badge-${esc(key)}">${esc(SOURCE_LABELS[key] || key)}</span>`;
  }

  function allPatterns() {
    const set = new Set();
    DATA.lessons.forEach((l) => l.sentences.forEach((s) => (s.patterns || []).forEach((p) => set.add(p))));
    return [...set].sort();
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

  // ── 5. AUDIO ENGINE (Web Speech pl-PL + Optional MP3 Folder Fallback) ──────
  let polishVoices = [];
  let activeAudioEl = null;

  function loadVoices() {
    const sel = document.getElementById("voice-select");
    if (!sel) return;
    if (!("speechSynthesis" in window)) {
      sel.innerHTML = `<option value="">TTS unsupported</option>`;
      return;
    }
    const all = window.speechSynthesis.getVoices() || [];
    polishVoices = all.filter((v) => v.lang && v.lang.toLowerCase().startsWith("pl"));
    if (!polishVoices.length) {
      sel.innerHTML = `<option value="">No pl-PL voice installed</option>`;
      document.getElementById("audio-status").textContent = "No Polish browser voice found.";
      return;
    }
    document.getElementById("audio-status").textContent = `${polishVoices.length} Polish voice(s)`;
    sel.innerHTML = polishVoices.map((v) =>
      `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`
    ).join("");
    if (store.audioPrefs.voiceURI && polishVoices.some((v) => v.voiceURI === store.audioPrefs.voiceURI)) {
      sel.value = store.audioPrefs.voiceURI;
    }
  }

  function stopAudio() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    if (activeAudioEl) {
      activeAudioEl.pause();
      activeAudioEl = null;
    }
  }

  function speakTTS(text) {
    const cleaned = cleanPolishForTTS(text);
    if (!cleaned) return;
    if (!("speechSynthesis" in window)) {
      showToast("Your browser doesn't support Speech Synthesis.");
      return;
    }
    stopAudio();
    const utt = new SpeechSynthesisUtterance(cleaned);
    utt.lang = "pl-PL";
    utt.rate = parseFloat(store.audioPrefs.speed || "0.9");
    const chosen = polishVoices.find((v) => v.voiceURI === store.audioPrefs.voiceURI) || polishVoices[0];
    if (chosen) utt.voice = chosen;
    window.speechSynthesis.speak(utt);
  }

  function playPolish(text, mp3Path) {
    stopAudio();
    if (store.audioPrefs.tryMp3 && mp3Path) {
      const audio = new Audio(mp3Path);
      audio.playbackRate = parseFloat(store.audioPrefs.speed || "0.9");
      activeAudioEl = audio;
      audio.onerror = () => {
        activeAudioEl = null;
        speakTTS(text);
      };
      audio.play().catch(() => {
        activeAudioEl = null;
        speakTTS(text);
      });
      return;
    }
    speakTTS(text);
  }

  // ── 6. HEADER, THEME, RECALL & HASH ROUTING ────────────────────────────────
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
    document.getElementById("stats-bar").textContent =
      `${DATA.lessons.length} lessons (${doneCount} done) · ${totalSentences} sentences · ${DATA.vocab.length} words · ${revSent + revWord} ★`;
  }

  function updateHash(hashStr) {
    if (window.location.hash !== hashStr) {
      history.pushState(null, "", hashStr);
    }
  }

  function switchTab(tabName, pushHash = true) {
    ui.tab = tabName;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tabName));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
    if (pushHash) {
      if (tabName === "lessons" && ui.activeLessonId) {
        updateHash(`#${ui.activeLessonId}`);
      } else {
        updateHash(`#${tabName}`);
      }
    }
    if (tabName === "quiz" && !ui.quizCurrent) loadNewQuizQuestion();
    if (tabName === "profile") renderProfileTab();
    if (tabName === "test") renderTestTab();
  }

  function applyHashRoute() {
    const raw = (window.location.hash || "").replace(/^#/, "").trim();
    if (!raw) return;
    if (["lessons", "vocab", "quiz", "test", "profile", "builder"].includes(raw)) {
      switchTab(raw, false);
      return;
    }
    if (raw.startsWith("lessons/")) {
      const lid = raw.slice(8);
      if (DATA.lessons.some((l) => l.id === lid)) {
        ui.activeLessonId = lid;
        switchTab("lessons", false);
        renderLessons();
        return;
      }
    }
    if (DATA.lessons.some((l) => l.id === raw)) {
      ui.activeLessonId = raw;
      switchTab("lessons", false);
      renderLessons();
    }
  }

  // ── 7. LESSONS TAB (Grouping, Completion, Patterns, Audio, Flags, Copy) ────
  function getFilteredLessons() {
    const q = norm(ui.search);
    return DATA.lessons.filter((l) => {
      if (ui.category !== "All" && l.category !== ui.category) return false;
      if (ui.patternFilter) {
        if (!l.sentences.some((s) => (s.patterns || []).includes(ui.patternFilter))) return false;
      }
      if (ui.lessonReviewOnly) {
        if (!l.sentences.some((_, idx) => store.flaggedSentences[sentKey(l.id, idx)])) return false;
      }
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
    const flaggedSentCount = Object.values(store.flaggedSentences).filter(Boolean).length;
    document.getElementById("category-filters").innerHTML =
      cats.map((c) =>
        `<button class="chip ${ui.category === c && !ui.lessonReviewOnly ? "active" : ""}" data-lcat="${esc(c)}">${esc(c)}</button>`
      ).join("") +
      `<button class="chip chip-review ${ui.lessonReviewOnly ? "active" : ""}" id="lesson-review-chip">★ Review Queue (${flaggedSentCount})</button>`;

    const pats = allPatterns();
    document.getElementById("pattern-filters").innerHTML =
      `<span class="helper-text" style="margin:0 0.2rem 0 0;">Patterns:</span>` +
      pats.map((p) =>
        `<button class="chip chip-pattern ${ui.patternFilter === p ? "active" : ""}" data-pat="${esc(p)}">${esc(p)}</button>`
      ).join("") +
      (ui.patternFilter ? `<button class="chip" id="clear-pat-btn">Clear Pattern ✕</button>` : "");

    const patList = document.getElementById("pattern-datalist");
    if (patList) patList.innerHTML = pats.map((p) => `<option value="${esc(p)}"></option>`).join("");
  }

  function buildSentenceRow(lesson, s, idx, showLessonOrigin = false) {
    const key = sentKey(lesson.id, idx);
    const isFlagged = Boolean(store.flaggedSentences[key]);
    const mp3 = `audio/${lesson.id}-${String(idx + 1).padStart(2, "0")}.mp3`;
    const pats = (s.patterns || []).map((p) =>
      `<button class="pattern-tag" data-jump-pat="${esc(p)}" title="Filter all sentences with pattern: ${esc(p)}">${esc(p)}</button>`
    ).join("");
    const srcBadge = s.source && s.source !== lesson.source ? badgeHtml(s.source) : "";
    const noteLine = s.note ? `<div class="s-origin">Note: ${esc(s.note)}</div>` : "";
    const originLine = showLessonOrigin ? `<div class="s-origin">Lesson ${esc(lesson.number)}: ${esc(lesson.title)}</div>` : "";

    return `
      <li class="sentence-item">
        <span class="s-num">${idx + 1}.</span>
        <div class="s-body">
          <div class="s-pl" data-pl-reveal>${esc(s.pl)}</div>
          <div class="s-en" data-en-reveal>${esc(s.en)}</div>
          ${originLine}
          ${noteLine}
          ${(pats || srcBadge) ? `<div class="s-tags">${srcBadge}${pats}</div>` : ""}
        </div>
        <div class="s-controls">
          <button class="audio-btn" data-speak-text="${esc(s.pl)}" data-mp3="${esc(mp3)}" title="Play Polish audio (or ${esc(mp3)})">🔊</button>
          <button class="flag-btn ${isFlagged ? "flagged" : ""}" data-flag-sent="${esc(key)}" title="Flag for Review Again queue">${isFlagged ? "★" : "☆"}</button>
        </div>
      </li>`;
  }

  function renderLessons() {
    renderLessonFilters();
    const list = getFilteredLessons();
    const sidebar = document.getElementById("lesson-sidebar");
    const view = document.getElementById("lesson-view");

    // Cross-lesson view when Pattern Filter or Review Queue is active
    if (ui.patternFilter || ui.lessonReviewOnly) {
      const matches = [];
      DATA.lessons.forEach((l) => {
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
            ${ui.lessonReviewOnly ? `<button class="btn btn-sm btn-primary" id="quiz-review-btn">Quiz Review Queue</button>` : ""}
            <button class="btn btn-sm" id="back-to-lessons-btn">Back to Lessons</button>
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

    // Group sidebar by category when viewing All with no search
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
    const q = norm(ui.search);
    const matchingPairs = active.sentences
      .map((s, idx) => ({ s, idx }))
      .filter(({ s }) => !q || norm(s.pl).includes(q) || norm(s.en).includes(q) || norm(s.note).includes(q) || norm(active.title).includes(q));
    const displayPairs = matchingPairs.length ? matchingPairs : active.sentences.map((s, idx) => ({ s, idx }));

    const notesHtml = active.notes.length
      ? `<div class="notes-box"><strong>Notes</strong><ul>${active.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>`
      : "";
    const isDone = Boolean(store.completedLessons[active.id]);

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
          <button class="btn btn-sm" id="copy-notebook-btn" title="Copy clean numbered lines for your Oxford notebook">Copy for Notebook</button>
          <button class="btn btn-sm" id="quiz-this-lesson-btn">Quiz This Lesson</button>
          <button class="btn btn-sm" id="toggle-active-done-btn">${isDone ? "✓ Completed" : "Mark Done"}</button>
        </div>
      </div>
      <ul class="sentence-list">
        ${displayPairs.map(({ s, idx }) => buildSentenceRow(active, s, idx, false)).join("")}
      </ul>
      ${notesHtml}
    `;
  }

  function renderSidebarItem(l) {
    const done = Boolean(store.completedLessons[l.id]);
    return `
      <div class="lesson-nav-row ${l.id === ui.activeLessonId ? "active" : ""} ${done ? "is-done" : ""}">
        <input type="checkbox" class="lesson-check" data-done-id="${esc(l.id)}" ${done ? "checked" : ""} title="Mark lesson complete" />
        <button class="lesson-nav-btn" data-lesson-id="${esc(l.id)}">
          <span class="ln-num">Lesson ${esc(l.number)} · ${l.sentences.length}${done ? '<span class="done-dot">✓</span>' : ""}</span>
          <span class="ln-title">${esc(l.title)}</span>
          <span class="ln-en">${esc(l.englishTitle)}</span>
        </button>
      </div>`;
  }

  function copyLessonForNotebook(lesson) {
    const lines = [
      `Lesson ${lesson.number} — ${lesson.title} (${lesson.englishTitle})`,
      ""
    ];
    lesson.sentences.forEach((s, i) => {
      lines.push(`${i + 1}. ${s.pl}`);
      lines.push(`   → ${s.en}`);
    });
    if (lesson.notes.length) {
      lines.push("", "Notes:");
      lesson.notes.forEach((n) => lines.push(`- ${n}`));
    }
    const text = lines.join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast(`Copied ${lesson.sentences.length} lines for your notebook!`))
        .catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast("Copied lesson text for your notebook!");
    } catch {
      showToast("Copy failed — select manually.");
    }
    document.body.removeChild(ta);
  }

  // ── 8. VOCAB TAB (Root Families, Unit Tag, Review Queue, Audio) ────────────
  function renderVocab() {
    const srcCounts = { all: DATA.vocab.length };
    DATA.vocab.forEach((v) => { srcCounts[v.source] = (srcCounts[v.source] || 0) + 1; });
    const revCount = Object.values(store.flaggedWords).filter(Boolean).length;

    const srcList = [
      ["all", `All (${srcCounts.all})`],
      ["notebook", `Notebook (${srcCounts.notebook || 0})`],
      ["lesson10", `Lesson 10 (${srcCounts.lesson10 || 0})`],
      ["lingvist", `Lingvist (${srcCounts.lingvist || 0})`],
      ["inferred", `Inferred A2 (${srcCounts.inferred || 0})`],
      ["gf", `From Her (${srcCounts.gf || 0})`],
      ["krok1", `Krok 1 (${srcCounts.krok1 || 0})`],
      ["krok2", `Krok 2 (${srcCounts.krok2 || 0})`]
    ].filter(([key]) => key === "all" || srcCounts[key] || key === ui.vocabSource);

    document.getElementById("vocab-source-filters").innerHTML =
      srcList.map(([k, lbl]) =>
        `<button class="chip ${ui.vocabSource === k && !ui.vocabReviewOnly ? "active" : ""}" data-vsrc="${esc(k)}">${esc(lbl)}</button>`
      ).join("") +
      `<button class="chip chip-review ${ui.vocabReviewOnly ? "active" : ""}" id="vocab-review-chip">★ Review Queue (${revCount})</button>`;

    const cats = ["All", ...new Set(DATA.vocab.map((v) => v.category))];
    document.getElementById("vocab-cat-filters").innerHTML = cats.map((c) =>
      `<button class="chip ${ui.vocabCat === c ? "active" : ""}" data-vcat="${esc(c)}">${esc(c)}</button>`
    ).join("");

    // Active root / unit banner
    const banner = document.getElementById("vocab-active-filter");
    const relatedCard = document.getElementById("vocab-related-sentences");
    if (ui.vocabRoot || ui.vocabUnit) {
      const desc = ui.vocabRoot ? `Root family: ${ui.vocabRoot}` : `Workbook tag: ${ui.vocabUnit}`;
      banner.innerHTML = `<span><strong>Filtered by ${esc(desc)}</strong></span><button class="btn btn-sm" id="clear-vocab-special-btn">Clear Filter</button>`;
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
    }

    // Show matching sentences when clicking a root family!
    if (ui.vocabRoot) {
      const stems = ui.vocabRoot.split("/").map((p) => norm(p.replace(/-/g, ""))).filter((p) => p.length >= 2);
      const hits = [];
      DATA.lessons.forEach((l) => {
        l.sentences.forEach((s, idx) => {
          const low = norm(s.pl);
          if (stems.some((st) => low.includes(st))) {
            hits.push({ lesson: l, s, idx });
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

    const q = norm(ui.search);
    const filtered = DATA.vocab.filter((v) => {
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
        norm(v.krokUnit).includes(q)
      );
    });

    document.getElementById("vocab-summary").textContent =
      `Showing ${filtered.length} of ${DATA.vocab.length} words`;

    const tbody = document.getElementById("vocab-tbody");
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No vocabulary entries match this filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((v) => {
      const wk = wordKey(v);
      const flagged = Boolean(store.flaggedWords[wk]);
      const mp3 = `audio/vocab-${slugify(v.pl)}.mp3`;
      const rootParts = [];
      if (v.rootFamily) {
        rootParts.push(`<button class="root-chip" data-root="${esc(v.rootFamily)}" title="Filter word family">${esc(v.rootFamily)}</button>`);
      }
      if (v.root) rootParts.push(`<span class="en-sub">${esc(v.root)}</span>`);
      if (v.krokUnit) rootParts.push(`<button class="root-chip" data-unit-filter="${esc(v.krokUnit)}">${esc(v.krokUnit)}</button>`);

      return `
        <tr>
          <td class="v-pl" data-pl-reveal>${esc(v.pl)}</td>
          <td class="v-en" data-en-reveal>${esc(v.en)}</td>
          <td>${esc(v.category)}</td>
          <td>${rootParts.join(" ") || "—"}</td>
          <td>${badgeHtml(v.source)}</td>
          <td>
            <div class="row-actions">
              <button class="audio-btn" data-speak-text="${esc(v.pl)}" data-mp3="${esc(mp3)}" title="Listen">🔊</button>
              <button class="flag-btn ${flagged ? "flagged" : ""}" data-flag-word="${esc(wk)}" title="Flag for Review Queue">${flagged ? "★" : "☆"}</button>
            </div>
          </td>
        </tr>`;
    }).join("");
  }

  // ── 9. CONTEXT FILL-IN-THE-BLANK QUIZ TAB ──────────────────────────────────
  const QUIZ_STOPWORDS = new Set([
    "jest", "są", "będzie", "było", "był", "była", "nie", "tak", "czy", "albo",
    "ale", "więc", "dla", "bez", "pod", "nad", "przy", "przed", "przez", "jako",
    "tego", "tej", "tym", "tę", "ten", "ta", "to", "już", "jeszcze", "tutaj", "tam",
    "może", "tylko", "żeby", "który", "która", "które", "bardzo", "trochę", "się",
    "mnie", "tobie", "tobą", "ciebie", "nami", "wami", "jaki", "jakie", "gdzie", "kiedy",
    "sobie", "moim", "mojej", "naszej", "nasze", "pana", "pani", "państwa", "oraz"
  ]);

  function populateQuizScopes() {
    const sel = document.getElementById("quiz-scope");
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML =
      `<option value="all">All Lessons</option>` +
      `<option value="review">★ Review Queue Only</option>` +
      DATA.lessons.map((l) => `<option value="${esc(l.id)}">Lesson ${esc(l.number)} — ${esc(l.title)}</option>`).join("");
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  }

  function extractQuizCandidates(scope) {
    const pool = [];
    DATA.lessons.forEach((l) => {
      if (scope !== "all" && scope !== "review" && l.id !== scope) return;
      l.sentences.forEach((s, idx) => {
        if (scope === "review" && !store.flaggedSentences[sentKey(l.id, idx)]) return;
        const cleanPl = cleanPolishForTTS(s.pl).replace(/—/g, " ");
        const tokens = cleanPl.match(/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+/g) || [];
        const goodTokens = tokens.filter((w) => w.length >= 4 && !QUIZ_STOPWORDS.has(w.toLowerCase()));
        if (goodTokens.length) {
          pool.push({ lesson: l, s, idx, cleanPl, goodTokens });
        }
      });
    });
    return pool;
  }

  function buildWordPool() {
    const words = new Set();
    DATA.lessons.forEach((l) => l.sentences.forEach((s) => {
      (cleanPolishForTTS(s.pl).match(/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+/g) || []).forEach((w) => {
        if (w.length >= 4 && !QUIZ_STOPWORDS.has(w.toLowerCase())) words.add(w);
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
    const re = new RegExp(`(?<![A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż])${targetWord}(?![A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż])`);
    const blanked = pick.cleanPl.replace(re, "____");

    // Pick 3 distractors of similar length
    const allWords = buildWordPool().filter((w) => w.toLowerCase() !== targetWord.toLowerCase());
    const similar = allWords.filter((w) => Math.abs(w.length - targetWord.length) <= 2);
    const sourcePool = similar.length >= 10 ? similar : allWords;
    const distractors = [];
    let guard = 0;
    while (distractors.length < 3 && guard < 100) {
      guard++;
      const d = sourcePool[Math.floor(Math.random() * sourcePool.length)];
      if (d && !distractors.some((x) => x.toLowerCase() === d.toLowerCase())) {
        distractors.push(d.toLowerCase());
      }
    }
    const answerLower = targetWord.toLowerCase();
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
          return `<button class="${cls}" data-quiz-choice="${esc(opt)}" ${ui.quizAnswered ? "disabled" : ""}>${esc(opt)}</button>`;
        }).join("")}
      </div>`;
    } else {
      const diacritics = ["ą", "ć", "ę", "ł", "ń", "ó", "ś", "ź", "ż"];
      inputArea = `
        <form id="quiz-type-form" class="stacked-form" style="max-width:420px;margin-top:0.8rem;">
          <input type="text" id="quiz-type-input" placeholder="Type the missing Polish word..." autocomplete="off" ${ui.quizAnswered ? "disabled" : ""} />
          <div class="diacritic-bar">
            ${diacritics.map((ch) => `<button type="button" class="diacritic-btn" data-insert-char="${ch}">${ch}</button>`).join("")}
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
            <button class="audio-btn" data-speak-text="${esc(q.s.pl)}" data-mp3="audio/${esc(q.lesson.id)}-${String(q.idx + 1).padStart(2, "0")}.mp3">🔊 Listen</button>
            <button class="flag-btn ${isFlagged ? "flagged" : ""}" data-flag-sent="${esc(skey)}">${isFlagged ? "★ Flagged" : "☆ Flag for Review"}</button>
            <button class="btn btn-sm btn-primary" id="quiz-next-inline">Next Question →</button>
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
    saveStore();
    renderQuizStats();
    renderQuizStage(ui.quizFeedback);
  }

  // ── 10. A2 PLACEMENT & PROGRESS LEVEL TEST TAB ─────────────────────────────
  function getBand(pct) {
    if (pct >= 88) return "A2+ / Ready for B1";
    if (pct >= 75) return "Solid A2";
    if (pct >= 55) return "Mid A2";
    if (pct >= 35) return "Early A2";
    return "Foundation (A1 / Entering A2)";
  }

  function renderTestTab() {
    renderTestHistory();
    const container = document.getElementById("test-container");
    if (!ui.testActive && !ui.testSubmitted) {
      container.innerHTML = "";
      return;
    }

    if (ui.testSubmitted) {
      const counts = { vocab: [0, 0], grammar: [0, 0], reading: [0, 0] };
      let totalRight = 0;
      LEVEL_TEST_QUESTIONS.forEach((q, idx) => {
        counts[q.section][1] += 1;
        if (ui.testAnswers[idx] === q.answer) {
          counts[q.section][0] += 1;
          totalRight += 1;
        }
      });
      const pct = Math.round((totalRight / LEVEL_TEST_QUESTIONS.length) * 100);
      const band = getBand(pct);

      const barRow = (lbl, [r, t]) => {
        const p = t ? Math.round((r / t) * 100) : 0;
        return `<div class="score-bar-row">
          <strong>${lbl}</strong>
          <div class="bar-track"><div class="bar-fill" style="width:${p}%"></div></div>
          <span>${r}/${t} (${p}%)</span>
        </div>`;
      };

      const reviewHtml = LEVEL_TEST_QUESTIONS.map((q, idx) => {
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
          <h3>Result: ${totalRight} / ${LEVEL_TEST_QUESTIONS.length} (${pct}%) — <span class="pl-accent">${esc(band)}</span></h3>
          <div class="score-bars">
            ${barRow("Vocabulary", counts.vocab)}
            ${barRow("Grammar Patterns", counts.grammar)}
            ${barRow("Reading", counts.reading)}
          </div>
          <p class="helper-text">Saved to your local score history below. (Informal self-check, not an official CEFR exam.)</p>
          <details>
            <summary style="cursor:pointer;font-weight:600;">Review all 24 answers &amp; explanations</summary>
            ${reviewHtml}
          </details>
        </div>`;
      return;
    }

    // Active test form
    const seenPassages = new Set();
    const renderSection = (sec, heading) => {
      let html = `<div class="card"><h3>${heading}</h3>`;
      LEVEL_TEST_QUESTIONS.forEach((q, idx) => {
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
        ${renderSection("vocab", "Part 1 — Vocabulary in Context (8)")}
        ${renderSection("grammar", "Part 2 — Grammar Patterns in Sentences (10)")}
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

  // ── 11. MOJA POLSKA PROFILE & KROK PO KROKU TRACKER ────────────────────────
  function renderProfileTab() {
    document.getElementById("prof-name").value = DATA.profile.name || "";
    document.getElementById("prof-city").value = DATA.profile.city || "";
    document.getElementById("prof-country").value = DATA.profile.country || "";
    document.getElementById("prof-school").value = DATA.profile.school || "";
    document.getElementById("prof-bio-pl").value = DATA.profile.bioPl || "";
    document.getElementById("prof-bio-en").value = DATA.profile.bioEn || "";

    ["visitedCities", "wishlistCities", "favoritePlaces"].forEach((key) => {
      const items = DATA.profile[key] || [];
      document.getElementById(`list-${key}`).innerHTML = items.length
        ? items.map((item, idx) =>
            `<span class="removable-chip">${esc(item)}<button type="button" data-del-list="${key}" data-del-idx="${idx}" title="Remove">×</button></span>`
          ).join("")
        : `<span class="helper-text" style="margin:0;">None added yet.</span>`;
    });

    renderWorkbookTracker();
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
            <div style="display:flex;align-items:center;gap:0.5rem;">
              <span class="en-sub">${done}/${unitNums.length} done · ${inProg} in progress (${pct}%)</span>
              <button class="btn btn-sm" data-filter-book="${esc(wb.id)}">View Tagged Vocab</button>
            </div>
          </div>
          <div class="bar-track" style="margin-top:0.4rem;"><div class="bar-fill" style="width:${pct}%;background:var(--ok);"></div></div>
          <div class="wb-grid">
            ${unitNums.map((u) => {
              const st = store.workbookProgress[`${wb.id}:${u}`] || "none";
              const label = st === "done" ? `U${u} ✓` : st === "progress" ? `U${u} …` : `U${u}`;
              return `<button class="unit-btn status-${st}" data-wb-unit="${esc(wb.id)}:${u}" title="Click to cycle status">${label}</button>`;
            }).join("")}
          </div>
        </div>`;
    }).join("");
  }

  // ── 12. BUILDER, CONTRIBUTION MODE, PATCH & SPLIT EXPORT ───────────────────
  function renderBuilderSelects() {
    const lCat = document.getElementById("new-l-cat");
    const cats = [...new Set([...DATA.categories, ...DATA.lessons.map((l) => l.category)])];
    lCat.innerHTML = cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");

    const sLesson = document.getElementById("new-s-lesson");
    sLesson.innerHTML = DATA.lessons.map((l) =>
      `<option value="${esc(l.id)}">Lesson ${esc(l.number)} — ${esc(l.title)}</option>`
    ).join("");

    const vCats = [...new Set(DATA.vocab.map((v) => v.category))];
    document.getElementById("vocab-cat-list").innerHTML = vCats.map((c) => `<option value="${esc(c)}"></option>`).join("");

    const banner = document.getElementById("contribution-banner");
    banner.classList.toggle("active-gf", ui.gfMode);
    if (ui.gfMode) {
      document.getElementById("new-l-source").value = "gf";
      document.getElementById("new-w-source").value = "gf";
      document.getElementById("new-s-source").value = "gf";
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
    URL.revokeObjectURL(url);
  }

  function exportJsModule(filename, varName, obj) {
    const serialized = JSON.stringify(obj, null, 2).replace(/<\/script/gi, "<\\/script");
    downloadFile(filename, `window.${varName} = ${serialized};\n`);
  }

  function refreshAll() {
    rebuildData();
    renderHeader();
    renderLessons();
    renderVocab();
    populateQuizScopes();
    renderBuilderSelects();
    if (ui.tab === "profile") renderProfileTab();
  }

  // ── 13. EVENT WIRING ───────────────────────────────────────────────────────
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
  });
  document.getElementById("mp3-mode-toggle").addEventListener("change", (e) => {
    store.audioPrefs.tryMp3 = e.target.checked;
    saveStore();
    showToast(e.target.checked ? "Will try audio/*.mp3 first, then browser TTS" : "Using browser pl-PL voice directly");
  });
  document.getElementById("stop-audio-btn").addEventListener("click", stopAudio);

  document.getElementById("global-search").addEventListener("input", (e) => {
    ui.search = e.target.value;
    renderLessons();
    renderVocab();
  });

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });

  window.addEventListener("hashchange", applyHashRoute);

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
      cycleRecall();
      return;
    }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && ui.tab === "lessons" && !ui.patternFilter && !ui.lessonReviewOnly) {
      const list = getFilteredLessons();
      if (!list.length) return;
      e.preventDefault();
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

    // Reveal individual blurred text in recall mode
    if ((t.matches("[data-en-reveal]") && ui.recall === "pl-en") ||
        (t.matches("[data-pl-reveal]") && ui.recall === "en-pl")) {
      t.classList.toggle("revealed");
      return;
    }

    // Audio buttons
    const speakBtn = t.closest("[data-speak-text]");
    if (speakBtn) {
      playPolish(speakBtn.dataset.speakText, speakBtn.dataset.mp3);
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
      if (ui.tab === "quiz" && ui.quizAnswered) renderQuizStage(ui.quizFeedback);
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
      renderVocab();
      return;
    }

    // Lessons category filter
    const lcat = t.closest("[data-lcat]");
    if (lcat) {
      ui.category = lcat.dataset.lcat;
      ui.lessonReviewOnly = false;
      renderLessons();
      return;
    }

    if (t.id === "lesson-review-chip") {
      ui.lessonReviewOnly = !ui.lessonReviewOnly;
      ui.patternFilter = null;
      renderLessons();
      return;
    }

    // Pattern filters
    const patBtn = t.closest("[data-pat]");
    if (patBtn) {
      const p = patBtn.dataset.pat;
      ui.patternFilter = ui.patternFilter === p ? null : p;
      ui.lessonReviewOnly = false;
      renderLessons();
      return;
    }

    const jumpPat = t.closest("[data-jump-pat]");
    if (jumpPat) {
      ui.patternFilter = jumpPat.dataset.jumpPat;
      ui.lessonReviewOnly = false;
      switchTab("lessons");
      renderLessons();
      return;
    }

    if (t.id === "clear-pat-btn" || t.id === "back-to-lessons-btn") {
      ui.patternFilter = null;
      ui.lessonReviewOnly = false;
      renderLessons();
      return;
    }

    // Sidebar lesson select
    const lessonBtn = t.closest("[data-lesson-id]");
    if (lessonBtn) {
      ui.activeLessonId = lessonBtn.dataset.lessonId;
      updateHash(`#${ui.activeLessonId}`);
      renderLessons();
      return;
    }

    // Lesson header actions
    if (t.id === "copy-notebook-btn") {
      const active = DATA.lessons.find((l) => l.id === ui.activeLessonId);
      if (active) copyLessonForNotebook(active);
      return;
    }

    if (t.id === "toggle-active-done-btn") {
      const id = ui.activeLessonId;
      store.completedLessons[id] = !store.completedLessons[id];
      if (!store.completedLessons[id]) delete store.completedLessons[id];
      saveStore();
      renderHeader();
      renderLessons();
      return;
    }

    if (t.id === "quiz-this-lesson-btn") {
      document.getElementById("quiz-scope").value = ui.activeLessonId;
      switchTab("quiz");
      loadNewQuizQuestion();
      return;
    }

    if (t.id === "quiz-review-btn") {
      document.getElementById("quiz-scope").value = "review";
      switchTab("quiz");
      loadNewQuizQuestion();
      return;
    }

    // Vocab filters
    const vsrc = t.closest("[data-vsrc]");
    if (vsrc) {
      ui.vocabSource = vsrc.dataset.vsrc;
      ui.vocabReviewOnly = false;
      renderVocab();
      return;
    }
    if (t.id === "vocab-review-chip") {
      ui.vocabReviewOnly = !ui.vocabReviewOnly;
      renderVocab();
      return;
    }
    const vcat = t.closest("[data-vcat]");
    if (vcat) {
      ui.vocabCat = vcat.dataset.vcat;
      renderVocab();
      return;
    }
    const rootBtn = t.closest("[data-root]");
    if (rootBtn) {
      ui.vocabRoot = rootBtn.dataset.root;
      ui.vocabUnit = null;
      ui.vocabSource = "all";
      ui.vocabCat = "All";
      renderVocab();
      return;
    }
    const unitFilterBtn = t.closest("[data-unit-filter]");
    if (unitFilterBtn) {
      ui.vocabUnit = unitFilterBtn.dataset.unitFilter;
      ui.vocabRoot = null;
      ui.vocabSource = "all";
      ui.vocabCat = "All";
      renderVocab();
      return;
    }
    if (t.id === "clear-vocab-special-btn") {
      ui.vocabRoot = null;
      ui.vocabUnit = null;
      renderVocab();
      return;
    }

    // Quiz choices & diacritics
    const qc = t.closest("[data-quiz-choice]");
    if (qc) {
      gradeQuizAnswer(qc.dataset.quizChoice);
      return;
    }
    const dia = t.closest("[data-insert-char]");
    if (dia) {
      const inp = document.getElementById("quiz-type-input");
      if (inp && !inp.disabled) {
        const start = inp.selectionStart ?? inp.value.length;
        const end = inp.selectionEnd ?? inp.value.length;
        inp.value = inp.value.slice(0, start) + dia.dataset.insertChar + inp.value.slice(end);
        inp.focus();
        inp.setSelectionRange(start + 1, start + 1);
      }
      return;
    }
    if (t.id === "quiz-next-inline") {
      loadNewQuizQuestion();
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
      store.profileOverrides = Object.assign({}, DATA.profile, { [key]: cur });
      saveStore();
      inp.value = "";
      rebuildData();
      renderProfileTab();
      showToast("List updated.");
      return;
    }
    const delListBtn = t.closest("[data-del-list]");
    if (delListBtn) {
      const key = delListBtn.dataset.delList;
      const idx = Number(delListBtn.dataset.delIdx);
      const cur = clone(DATA.profile[key] || []);
      cur.splice(idx, 1);
      store.profileOverrides = Object.assign({}, DATA.profile, { [key]: cur });
      saveStore();
      rebuildData();
      renderProfileTab();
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
      switchTab("vocab");
      renderVocab();
    }
  });

  // Checkbox completion in sidebar
  document.addEventListener("change", (e) => {
    if (e.target.matches("[data-done-id]")) {
      const id = e.target.dataset.doneId;
      if (e.target.checked) store.completedLessons[id] = true;
      else delete store.completedLessons[id];
      saveStore();
      renderHeader();
      renderLessons();
    }
  });

  // Quiz form & buttons
  document.addEventListener("submit", (e) => {
    if (e.target.id === "quiz-type-form") {
      e.preventDefault();
      gradeQuizAnswer(document.getElementById("quiz-type-input").value);
    }
    if (e.target.id === "level-test-form") {
      e.preventDefault();
      ui.testAnswers = {};
      LEVEL_TEST_QUESTIONS.forEach((_, idx) => {
        const picked = e.target.querySelector(`input[name="tq-${idx}"]:checked`);
        if (picked) ui.testAnswers[idx] = Number(picked.value);
      });
      const counts = { vocab: [0, 0], grammar: [0, 0], reading: [0, 0] };
      let totalRight = 0;
      LEVEL_TEST_QUESTIONS.forEach((q, idx) => {
        counts[q.section][1] += 1;
        if (ui.testAnswers[idx] === q.answer) {
          counts[q.section][0] += 1;
          totalRight += 1;
        }
      });
      const pct = Math.round((totalRight / LEVEL_TEST_QUESTIONS.length) * 100);
      const band = getBand(pct);
      store.testHistory.push({
        date: new Date().toLocaleDateString("en-GB"),
        totalRight,
        total: LEVEL_TEST_QUESTIONS.length,
        pct,
        band,
        vocab: Math.round((counts.vocab[0] / counts.vocab[1]) * 100),
        grammar: Math.round((counts.grammar[0] / counts.grammar[1]) * 100),
        reading: Math.round((counts.reading[0] / counts.reading[1]) * 100)
      });
      saveStore();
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

  // Profile form & bio audio
  document.getElementById("play-bio-btn").addEventListener("click", () => {
    playPolish(document.getElementById("prof-bio-pl").value || DATA.profile.bioPl, "audio/profile-bio.mp3");
  });
  document.getElementById("profile-form").addEventListener("submit", (e) => {
    e.preventDefault();
    store.profileOverrides = Object.assign({}, DATA.profile, {
      name: document.getElementById("prof-name").value.trim(),
      city: document.getElementById("prof-city").value.trim(),
      country: document.getElementById("prof-country").value.trim(),
      school: document.getElementById("prof-school").value.trim(),
      bioPl: document.getElementById("prof-bio-pl").value.trim(),
      bioEn: document.getElementById("prof-bio-en").value.trim()
    });
    saveStore();
    refreshAll();
    showToast("Moja Polska profile saved!");
  });

  // Builder: Contribution mode
  document.getElementById("gf-mode-toggle").addEventListener("change", (e) => {
    ui.gfMode = e.target.checked;
    renderBuilderSelects();
    showToast(ui.gfMode ? "From Her mode ON — new entries auto-tagged." : "From Her mode OFF.");
  });

  // Builder: batch preview
  document.getElementById("new-l-batch").addEventListener("input", (e) => {
    const parsed = parseBatchSentences(e.target.value);
    document.getElementById("batch-preview").textContent = `${parsed.length} sentence pair(s) detected`;
  });

  // Builder: Create Lesson
  document.getElementById("add-lesson-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("new-l-title").value.trim();
    const englishTitle = document.getElementById("new-l-en").value.trim();
    const category = document.getElementById("new-l-cat").value;
    const source = document.getElementById("new-l-source").value;
    const krokUnit = document.getElementById("new-l-krok").value.trim();
    const note = document.getElementById("new-l-note").value.trim();
    const sentences = parseBatchSentences(document.getElementById("new-l-batch").value);
    if (!title || !englishTitle) return;

    const maxNum = Math.floor(Math.max(10, ...DATA.lessons.map((l) => Number(l.number) || 0)));
    const nextNum = maxNum + 1;
    const id = `lesson-${nextNum}-${slugify(title).slice(0, 12)}`;
    const lessonObj = {
      id,
      number: nextNum,
      title,
      englishTitle,
      category,
      source,
      sentences: sentences.length ? sentences : [],
      notes: note ? [note] : []
    };
    if (krokUnit) lessonObj.krokUnit = krokUnit;

    store.addedLessons.push(lessonObj);
    saveStore();
    e.target.reset();
    document.getElementById("batch-preview").textContent = "0 sentences detected";
    ui.activeLessonId = id;
    refreshAll();
    document.getElementById("sync-status").textContent = `Created Lesson ${nextNum}: "${title}" (${sentences.length} sentences).`;
    showToast(`Created Lesson ${nextNum}!`);
  });

  // Builder: Add Word
  document.getElementById("add-word-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const pl = document.getElementById("new-w-pl").value.trim();
    const en = document.getElementById("new-w-en").value.trim();
    const category = document.getElementById("new-w-cat").value.trim();
    const source = document.getElementById("new-w-source").value;
    const root = document.getElementById("new-w-root").value.trim();
    const rootFamily = document.getElementById("new-w-rf").value.trim();
    const krokUnit = document.getElementById("new-w-krok").value.trim();
    if (!pl || !en || !category) return;

    const word = { pl, en, category, source };
    if (root) word.root = root;
    if (rootFamily) word.rootFamily = rootFamily;
    if (krokUnit) word.krokUnit = krokUnit;

    store.addedWords.push(word);
    saveStore();
    e.target.reset();
    refreshAll();
    document.getElementById("sync-status").textContent = `Added word "${pl}" → "${en}".`;
    showToast(`Added "${pl}"`);
  });

  // Builder: Add Sentence
  document.getElementById("add-sentence-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const lessonId = document.getElementById("new-s-lesson").value;
    const pl = document.getElementById("new-s-pl").value.trim();
    const en = document.getElementById("new-s-en").value.trim();
    const source = document.getElementById("new-s-source").value;
    const pattern = document.getElementById("new-s-pattern").value.trim();
    const note = document.getElementById("new-s-note").value.trim();
    if (!pl || !en) return;

    const sent = { lessonId, pl, en, source };
    if (pattern) sent.patterns = [pattern];
    if (note) sent.note = note;

    store.addedSentences.push(sent);
    saveStore();
    e.target.reset();
    refreshAll();
    document.getElementById("sync-status").textContent = `Added sentence to ${lessonId}.`;
    showToast("Sentence added!");
  });

  // Sync: Export Patch JSON (only custom additions)
  document.getElementById("export-patch-btn").addEventListener("click", () => {
    const patch = {
      type: "polish-hub-patch",
      version: 2,
      exportedAt: new Date().toISOString(),
      addedLessons: store.addedLessons,
      addedWords: store.addedWords,
      addedSentences: store.addedSentences
    };
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadFile(`polish-hub-patch-${dateStamp}.json`, JSON.stringify(patch, null, 2), "application/json");
    document.getElementById("sync-status").textContent =
      `Exported patch: ${patch.addedLessons.length} lessons, ${patch.addedWords.length} words, ${patch.addedSentences.length} sentences.`;
  });

  // Sync: Import Patch JSON (merge with deduplication)
  document.getElementById("import-patch-input").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const patch = JSON.parse(String(reader.result));
        if (!patch || typeof patch !== "object") throw new Error("Invalid patch format");
        let lAdded = 0, wAdded = 0, sAdded = 0;

        (patch.addedLessons || []).forEach((nl) => {
          if (!DATA.lessons.some((l) => l.id === nl.id) && !store.addedLessons.some((l) => l.id === nl.id)) {
            store.addedLessons.push(nl);
            lAdded++;
          }
        });
        (patch.addedWords || []).forEach((nw) => {
          const dup = DATA.vocab.some((v) => wordKey(v) === wordKey(nw));
          if (!dup) {
            store.addedWords.push(nw);
            wAdded++;
          }
        });
        (patch.addedSentences || []).forEach((ns) => {
          const dup = store.addedSentences.some((s) => s.lessonId === ns.lessonId && norm(s.pl) === norm(ns.pl));
          if (!dup) {
            store.addedSentences.push(ns);
            sAdded++;
          }
        });
        saveStore();
        refreshAll();
        const msg = `Merged patch: +${lAdded} lesson(s), +${wAdded} word(s), +${sAdded} sentence(s).`;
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

  // Permanent Split File Exports
  document.getElementById("export-lessons-btn").addEventListener("click", () => {
    const cleanLessons = DATA.lessons.map((l) => ({
      ...l,
      sentences: l.sentences.map(({ isAdded, ...rest }) => rest)
    }));
    exportJsModule("lessons.js", "POLISH_HUB_LESSONS", cleanLessons);
    document.getElementById("sync-status").textContent = "Downloaded updated lessons.js.";
  });

  document.getElementById("export-vocab-btn").addEventListener("click", () => {
    exportJsModule("vocab.js", "POLISH_HUB_VOCAB", DATA.vocab);
    document.getElementById("sync-status").textContent = "Downloaded updated vocab.js.";
  });

  document.getElementById("export-profile-btn").addEventListener("click", () => {
    exportJsModule("profile.js", "POLISH_HUB_PROFILE", {
      meta: DATA.meta,
      categories: DATA.categories,
      profile: DATA.profile,
      workbooks: DATA.workbooks
    });
    document.getElementById("sync-status").textContent = "Downloaded updated profile.js.";
  });

  document.getElementById("reset-local-btn").addEventListener("click", () => {
    if (!confirm("Clear locally saved words, lessons, sentences, and flags in this browser? Make sure you downloaded your files or patch first.")) return;
    localStorage.removeItem(STORAGE_KEY_V2);
    store = loadStore();
    refreshAll();
    document.getElementById("sync-status").textContent = "Browser additions cleared.";
    showToast("Cleared browser additions.");
  });

  // ── 14. INIT ───────────────────────────────────────────────────────────────
  applyTheme();
  document.getElementById("speed-select").value = store.audioPrefs.speed || "0.9";
  document.getElementById("mp3-mode-toggle").checked = Boolean(store.audioPrefs.tryMp3);
  if ("speechSynthesis" in window) {
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
  }
  renderHeader();
  renderLessons();
  renderVocab();
  populateQuizScopes();
  renderBuilderSelects();
  renderTestTab();
  applyHashRoute();
})();
