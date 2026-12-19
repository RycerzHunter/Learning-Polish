"use strict";

const STORAGE_KEY = "pl_hub_overrides_v1";
let appData = null;
const state = {
  tab: "lessons",
  lessonCat: "All",
  selectedLessonId: null,
  vocabSource: "All",
  vocabCat: "All",
  search: "",
  knownInferred: {}
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalize(value) {
  return String(value ?? "").trim().toLowerCase();
}

function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

function loadOverrides() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveOverrides(overrides) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // Ignore storage quota or privacy-mode restrictions
  }
}

function applyOverrides(data) {
  const ov = loadOverrides();
  state.knownInferred =
    ov.knownInferred && typeof ov.knownInferred === "object"
      ? { ...ov.knownInferred }
      : {};

  if (Array.isArray(ov.addedWords)) {
    const seenWords = new Set(
      data.vocabulary.map(v => `${normalize(v.pl)}||${normalize(v.en)}`)
    );
    for (const word of ov.addedWords) {
      if (!word || !word.pl || !word.en) continue;
      const key = `${normalize(word.pl)}||${normalize(word.en)}`;
      if (!seenWords.has(key)) {
        data.vocabulary.push(word);
        seenWords.add(key);
      }
    }
  }

  if (ov.addedSentences && typeof ov.addedSentences === "object") {
    for (const [lessonId, list] of Object.entries(ov.addedSentences)) {
      const target = data.lessons.find(l => l.id === lessonId);
      if (!target || !Array.isArray(list)) continue;
      const seenLines = new Set(
        target.sentences.map(s => `${normalize(s.pl)}||${normalize(s.en)}`)
      );
      for (const entry of list) {
        if (!entry || !entry.pl || !entry.en) continue;
        const key = `${normalize(entry.pl)}||${normalize(entry.en)}`;
        if (!seenLines.has(key)) {
          target.sentences.push(entry);
          seenLines.add(key);
        }
      }
    }
  }

  if (ov.dark) {
    document.body.classList.add("dark");
    document.getElementById("theme-btn").textContent = "Light";
  }

  return data;
}

function showLoadError(message) {
  document.getElementById("site-subtitle").textContent = "Load error — check data.js";
  document.getElementById("lesson-detail").innerHTML =
    `<div class="error-box"><strong>Could not load your notebook data.</strong><br>${escapeHtml(message)}</div>`;
}

function init() {
  try {
    const source = window.POLISH_HUB_DATA;
    if (!source || !Array.isArray(source.lessons) || !Array.isArray(source.vocabulary)) {
      showLoadError("Make sure data.js is in the exact same folder as index.html (lowercase filename), wasn't cut off when pasted, and ends with };");
      return;
    }

    appData = applyOverrides(cloneData(source));
    state.selectedLessonId = appData.lessons[0]?.id || null;

    renderMeta();
    renderFilters();
    renderStats();
    renderLessons();
    renderVocab();
    populateBuilderControls();
    bindEvents();
  } catch (err) {
    console.error(err);
    showLoadError(err.message || "Unexpected JavaScript error.");
  }
}

function renderMeta() {
  const m = appData.meta;
  document.getElementById("site-title").textContent = m.title;
  document.getElementById("site-subtitle").textContent =
    `Started ${m.startDate} • ${m.level}`;
  document.getElementById("mission-meta").textContent =
    `Moja Misja • Started ${m.startDate}`;
  document.getElementById("mission-goal").innerHTML =
    `<strong>Cel:</strong> ${escapeHtml(m.goal.pl)}`;
  document.getElementById("mission-pl").textContent = m.mission.pl;
  document.getElementById("mission-en").textContent = m.mission.en;
}

function renderStats() {
  const totalSentences = appData.lessons.reduce((a, l) => a + l.sentences.length, 0);
  const nbWords = appData.vocabulary.filter(v => v.source === "notebook").length;
  const l10Words = appData.vocabulary.filter(v => v.source === "lesson10").length;
  const lgWords = appData.vocabulary.filter(v => v.source === "lingvist").length;
  const infWords = appData.vocabulary.filter(v => v.source === "inferred").length;
  const knownInf = appData.vocabulary.filter(
    v => v.source === "inferred" && state.knownInferred[v.pl]
  ).length;

  document.getElementById("stats-bar").innerHTML = `
    <span><strong>${appData.lessons.length}</strong> Lessons</span>
    <span><strong>${totalSentences}</strong> Sentences</span>
    <span><strong>${nbWords}</strong> Notebook words</span>
    <span><strong>${l10Words}</strong> Lesson 10 roots</span>
    <span><strong>${lgWords}</strong> Lingvist</span>
    <span><strong>${infWords}</strong> Inferred A2 (${knownInf} marked known)</span>
  `;
}

function renderFilters() {
  const lessonCats = ["All", ...appData.categories];
  document.getElementById("lesson-filters").innerHTML = lessonCats
    .map(c => `<button type="button" class="pill ${state.lessonCat === c ? "active" : ""}" data-lcat="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
    .join("");

  const sources = [
    { key: "All", label: "All Sources" },
    { key: "notebook", label: "Notebook" },
    { key: "lesson10", label: "Lesson 10" },
    { key: "lingvist", label: "Lingvist" },
    { key: "inferred", label: "Inferred (A2)" }
  ];
  document.getElementById("vocab-source-filters").innerHTML = sources
    .map(s => `<button type="button" class="pill ${state.vocabSource === s.key ? "active" : ""}" data-vsrc="${escapeHtml(s.key)}">${escapeHtml(s.label)}</button>`)
    .join("");

  const vocabCats = ["All", ...new Set(appData.vocabulary.map(v => v.category))];
  document.getElementById("vocab-category-filters").innerHTML = vocabCats
    .map(c => `<button type="button" class="pill ${state.vocabCat === c ? "active" : ""}" data-vcat="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
    .join("");
}

function renderLessons() {
  const q = normalize(state.search);
  const filtered = appData.lessons.filter(l => {
    const matchCat = state.lessonCat === "All" || l.category === state.lessonCat;
    const matchSearch =
      !q ||
      normalize(l.title).includes(q) ||
      normalize(l.englishTitle).includes(q) ||
      l.sentences.some(s => normalize(s.pl).includes(q) || normalize(s.en).includes(q));
    return matchCat && matchSearch;
  });

  if (!filtered.some(l => l.id === state.selectedLessonId)) {
    state.selectedLessonId = filtered[0]?.id || null;
  }

  document.getElementById("lesson-list").innerHTML = filtered.length
    ? filtered
        .map(l => `
          <button type="button" class="lesson-item ${l.id === state.selectedLessonId ? "selected" : ""}" data-lid="${escapeHtml(l.id)}">
            <div class="num">Lesson ${escapeHtml(l.number)} • ${l.sentences.length} lines</div>
            <div class="title">${escapeHtml(l.title)}</div>
            <div class="sub">${escapeHtml(l.englishTitle)}</div>
          </button>
        `)
        .join("")
    : `<div class="card">No matching lessons.</div>`;

  const current = appData.lessons.find(l => l.id === state.selectedLessonId);
  const detail = document.getElementById("lesson-detail");
  if (!current) {
    detail.innerHTML = `<p class="muted-note">Select a lesson to read.</p>`;
    return;
  }

  const notesHtml =
    Array.isArray(current.notes) && current.notes.length
      ? `<div class="notes-box"><strong>Notes</strong><ul>${current.notes.map(n => `<li>${escapeHtml(n)}</li>`).join("")}</ul></div>`
      : "";

  detail.innerHTML = `
    <div class="lesson-header">
      <div>
        <h2>${escapeHtml(current.title)}</h2>
        <div class="en-title">Lesson ${escapeHtml(current.number)} — ${escapeHtml(current.englishTitle)}</div>
      </div>
      <span class="badge">${escapeHtml(current.category)}</span>
    </div>
    ${current.sentences
      .map((s, i) => `
        <div class="sentence">
          <div class="s-num">${i + 1}.</div>
          <div>
            <div class="s-pl">${escapeHtml(s.pl)}</div>
            <span class="s-en">${escapeHtml(s.en)}</span>
          </div>
        </div>
      `)
      .join("")}
    ${notesHtml}
  `;
}

function renderVocab() {
  const q = normalize(state.search);
  const rows = appData.vocabulary.filter(v => {
    const matchSrc = state.vocabSource === "All" || v.source === state.vocabSource;
    const matchCat = state.vocabCat === "All" || v.category === state.vocabCat;
    const matchSearch =
      !q ||
      normalize(v.pl).includes(q) ||
      normalize(v.en).includes(q) ||
      (v.root && normalize(v.root).includes(q));
    return matchSrc && matchCat && matchSearch;
  });

  document.getElementById("vocab-tbody").innerHTML = rows.length
    ? rows
        .map(v => {
          const isInferred = v.source === "inferred";
          const isLingvist = v.source === "lingvist";
          const isKnown = !isInferred || Boolean(state.knownInferred[v.pl]);
          const sourceLabel =
            v.source === "notebook"
              ? "Notebook"
              : v.source === "lesson10"
              ? "Lesson 10"
              : isLingvist
              ? "Lingvist"
              : "Inferred A2";
          const badgeClass = isInferred ? "inferred" : isLingvist ? "lingvist" : "";
          const rootNote = v.root
            ? `<div class="root-note">root: ${escapeHtml(v.root)}</div>`
            : "";

          return `
            <tr>
              <td><strong>${escapeHtml(v.pl)}</strong>${rootNote}</td>
              <td><span class="s-en">${escapeHtml(v.en)}</span></td>
              <td>${escapeHtml(v.category)}</td>
              <td><span class="badge ${badgeClass}">${escapeHtml(sourceLabel)}</span></td>
              <td>
                ${
                  isInferred
                    ? `<button type="button" data-toggle-known="${escapeHtml(v.pl)}" class="known-toggle ${isKnown ? "badge known" : ""}">${isKnown ? "✓ Known" : "Mark Known"}</button>`
                    : `<span class="badge known">✓ Learned</span>`
                }
              </td>
            </tr>
          `;
        })
        .join("")
    : `<tr><td colspan="5" class="muted-note">No matching words.</td></tr>`;
}

function populateBuilderControls() {
  const select = document.getElementById("s-lesson");
  select.innerHTML = appData.lessons
    .map(l => `<option value="${escapeHtml(l.id)}">Lesson ${escapeHtml(l.number)}: ${escapeHtml(l.title)}</option>`)
    .join("");

  const dl = document.getElementById("vocab-cats-datalist");
  dl.innerHTML = [...new Set(appData.vocabulary.map(v => v.category))]
    .map(c => `<option value="${escapeHtml(c)}"></option>`)
    .join("");
}

function setStatus(id, message, isWarn = false) {
  const el = document.getElementById(id);
  el.textContent = message;
  el.classList.toggle("warn", isWarn);
}

function bindEvents() {
  document.getElementById("mission-toggle").addEventListener("click", (e) => {
    const el = document.getElementById("mission-en");
    el.classList.toggle("hidden");
    e.currentTarget.textContent = el.classList.contains("hidden")
      ? "Show English"
      : "Hide English";
  });

  document.getElementById("recall-btn").addEventListener("click", (e) => {
    document.body.classList.toggle("recall");
    e.currentTarget.classList.toggle("active");
    document.querySelectorAll(".s-en.revealed").forEach(el => el.classList.remove("revealed"));
  });

  document.getElementById("theme-btn").addEventListener("click", (e) => {
    const isDark = document.body.classList.toggle("dark");
    e.currentTarget.textContent = isDark ? "Light" : "Dark";
    const ov = loadOverrides();
    ov.dark = isDark;
    saveOverrides(ov);
  });

  document.getElementById("export-btn").addEventListener("click", () => {
    const serialized = JSON.stringify(appData, null, 2).replace(/<\/script/gi, "<\\/script");
    const content = `window.POLISH_HUB_DATA = ${serialized};\n`;
    const blob = new Blob([content], { type: "text/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "data.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  document.querySelectorAll("[data-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-tab]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.tab = btn.dataset.tab;
      ["lessons", "vocab", "builder"].forEach(t => {
        document.getElementById(`tab-${t}`).classList.toggle("hidden", t !== state.tab);
      });
    });
  });

  document.getElementById("search-input").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderLessons();
    renderVocab();
  });

  document.body.addEventListener("click", (e) => {
    if (document.body.classList.contains("recall")) {
      const revealTarget = e.target.closest(".s-en");
      if (revealTarget) {
        revealTarget.classList.toggle("revealed");
        return;
      }
    }

    const lcatBtn = e.target.closest("[data-lcat]");
    if (lcatBtn) {
      state.lessonCat = lcatBtn.dataset.lcat;
      renderFilters();
      renderLessons();
      return;
    }

    const vsrcBtn = e.target.closest("[data-vsrc]");
    if (vsrcBtn) {
      state.vocabSource = vsrcBtn.dataset.vsrc;
      renderFilters();
      renderVocab();
      return;
    }

    const vcatBtn = e.target.closest("[data-vcat]");
    if (vcatBtn) {
      state.vocabCat = vcatBtn.dataset.vcat;
      renderFilters();
      renderVocab();
      return;
    }

    const lessonBtn = e.target.closest("[data-lid]");
    if (lessonBtn) {
      state.selectedLessonId = lessonBtn.dataset.lid;
      renderLessons();
      return;
    }

    const knownBtn = e.target.closest("[data-toggle-known]");
    if (knownBtn) {
      const word = knownBtn.dataset.toggleKnown;
      state.knownInferred[word] = !state.knownInferred[word];
      const ov = loadOverrides();
      ov.knownInferred = state.knownInferred;
      saveOverrides(ov);
      renderStats();
      renderVocab();
    }
  });

  document.getElementById("add-word-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const pl = document.getElementById("w-pl").value.trim();
    const en = document.getElementById("w-en").value.trim();
    const category = document.getElementById("w-cat").value.trim();
    const root = document.getElementById("w-root").value.trim();
    if (!pl || !en || !category) return;

    const exists = appData.vocabulary.some(
      v => normalize(v.pl) === normalize(pl) && normalize(v.en) === normalize(en)
    );
    if (exists) {
      setStatus("word-status", `"${pl}" is already in your Vocabulary Bank.`, true);
      return;
    }

    const word = { pl, en, category, source: "notebook" };
    if (root) word.root = root;

    appData.vocabulary.push(word);
    const ov = loadOverrides();
    ov.addedWords = Array.isArray(ov.addedWords) ? ov.addedWords : [];
    ov.addedWords.push(word);
    saveOverrides(ov);

    e.currentTarget.reset();
    renderFilters();
    renderStats();
    renderVocab();
    populateBuilderControls();
    setStatus("word-status", `Added "${pl}". Click Export data.js when ready to save to GitHub.`);
  });

  document.getElementById("add-sentence-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const lessonId = document.getElementById("s-lesson").value;
    const pl = document.getElementById("s-pl").value.trim();
    const en = document.getElementById("s-en").value.trim();
    if (!lessonId || !pl || !en) return;

    const target = appData.lessons.find(l => l.id === lessonId);
    if (!target) return;

    const exists = target.sentences.some(
      s => normalize(s.pl) === normalize(pl) && normalize(s.en) === normalize(en)
    );
    if (exists) {
      setStatus("sentence-status", "That sentence is already in this lesson.", true);
      return;
    }

    const entry = { pl, en };
    target.sentences.push(entry);
    const ov = loadOverrides();
    ov.addedSentences = ov.addedSentences && typeof ov.addedSentences === "object"
      ? ov.addedSentences
      : {};
    ov.addedSentences[lessonId] = Array.isArray(ov.addedSentences[lessonId])
      ? ov.addedSentences[lessonId]
      : [];
    ov.addedSentences[lessonId].push(entry);
    saveOverrides(ov);

    state.selectedLessonId = lessonId;
    e.currentTarget.reset();
    renderStats();
    renderLessons();
    setStatus("sentence-status", `Added sentence to "${target.title}". Click Export data.js when ready to save to GitHub.`);
  });

  document.getElementById("clear-local-btn").addEventListener("click", () => {
    if (!window.confirm("Remove words and sentences saved only in this browser? (This will not delete anything inside data.js.)")) {
      return;
    }
    const ov = loadOverrides();
    delete ov.addedWords;
    delete ov.addedSentences;
    saveOverrides(ov);

    appData = applyOverrides(cloneData(window.POLISH_HUB_DATA));
    renderFilters();
    renderStats();
    renderLessons();
    renderVocab();
    populateBuilderControls();
    setStatus("word-status", "Cleared browser-saved additions.");
    setStatus("sentence-status", "");
  });
}

init();
