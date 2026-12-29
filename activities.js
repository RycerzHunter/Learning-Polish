(() => {
  "use strict";

  const API = window.PolishHubAPI;
  if (!API) return;

  const DIACRITICS = ["ą", "ć", "ę", "ł", "ń", "ó", "ś", "ź", "ż"];
  const WORD_CHARS = "A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż";

  function diacriticBarHtml(targetId) {
    return `<div class="diacritic-bar">${DIACRITICS.map((ch) =>
      `<button type="button" class="diacritic-btn" data-insert-target="${API.esc(targetId)}" data-insert-char="${ch}">${ch}</button>`
    ).join("")}</div>`;
  }

  function encodePayload(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodePayload(str) {
    let clean = String(str || "").trim();
    if (clean.includes("#")) clean = clean.slice(clean.indexOf("#") + 1);
    clean = clean.replace(/^(challenge|mistake)=/i, "").trim();
    let b64 = clean.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function buildShareUrl(prefix, payload) {
    const code = encodePayload(payload);
    const base = window.location.href.split("#")[0];
    return `${base}#${prefix}=${code}`;
  }

  function cleanCompare(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[.,?!;:"„”()—…]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 1. WORD-BUILDER DRILL (Uses your 147 root-folded variant families!)
  // ══════════════════════════════════════════════════════════════════════════
  const wb = {
    mode: "choice",
    category: "All",
    right: 0,
    total: 0,
    streak: 0,
    current: null,
    answered: false,
    feedback: null
  };

  function getWordBuilderPool() {
    const DATA = API.getData();
    const out = [];
    DATA.vocab.forEach((v) => {
      if (wb.category !== "All" && v.category !== wb.category) return;
      if (!Array.isArray(v.variants) || !v.variants.length) return;
      v.variants.forEach((vr) => {
        if (vr && vr.form && vr.note) {
          out.push({ base: v, variant: vr });
        }
      });
    });
    return out;
  }

  function loadNewWordBuilder() {
    const pool = getWordBuilderPool();
    if (!pool.length) {
      wb.current = null;
      renderWordBuilder();
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const ansLower = API.norm(pick.variant.form);

    // Gather plausible distractors from all variant forms & vocab headwords
    const allForms = [];
    API.getData().vocab.forEach((v) => {
      if (Array.isArray(v.variants)) {
        v.variants.forEach((vr) => {
          if (vr.form && API.norm(vr.form) !== ansLower && API.norm(vr.form) !== API.norm(pick.base.pl)) {
            allForms.push(vr.form);
          }
        });
      }
    });
    const uniqueForms = [...new Set(allForms)];
    const distractors = API.shuffle(uniqueForms).slice(0, 3);
    const options = API.shuffle([pick.variant.form, ...distractors]);

    wb.current = { ...pick, ansLower, options };
    wb.answered = false;
    wb.feedback = null;
    renderWordBuilder();
  }

  function gradeWordBuilder(rawAnswer) {
    if (wb.answered || !wb.current) return;
    const chosen = API.norm(rawAnswer);
    const ok = chosen === wb.current.ansLower;
    wb.answered = true;
    wb.feedback = { ok, chosen: rawAnswer.trim() };
    wb.total += 1;
    if (ok) {
      wb.right += 1;
      wb.streak += 1;
    } else {
      wb.streak = 0;
    }
    API.logStudyAction(1);
    renderWordBuilder();
  }

  function renderWordBuilder() {
    const root = document.getElementById("wordbuilder-root");
    if (!root) return;
    const DATA = API.getData();
    const cats = ["All", ...new Set(DATA.vocab.filter((v) => v.variants?.length).map((v) => v.category))];
    const pct = wb.total ? Math.round((wb.right / wb.total) * 100) : 0;

    let stageHtml = "";
    if (!wb.current) {
      stageHtml = `<div class="card empty-state">No words with variants in this category. Pick "All Categories" above.</div>`;
    } else {
      const { base, variant, options } = wb.current;
      let inputHtml = "";
      if (wb.mode === "choice") {
        inputHtml = `<div class="quiz-options">${options.map((opt) => {
          let cls = "quiz-opt";
          if (wb.answered) {
            if (API.norm(opt) === wb.current.ansLower) cls += " correct";
            else if (wb.feedback && API.norm(wb.feedback.chosen) === API.norm(opt)) cls += " wrong";
          }
          return `<button type="button" class="${cls}" data-wb-choice="${API.esc(opt)}" ${wb.answered ? "disabled" : ""}>${API.esc(opt)}</button>`;
        }).join("")}</div>`;
      } else {
        inputHtml = `
          <form id="wb-type-form" class="stacked-form" style="max-width:420px;margin-top:0.8rem;">
            <input type="text" id="wb-type-input" placeholder="Type the derived Polish form..." autocomplete="off" ${wb.answered ? "disabled" : ""} />
            ${diacriticBarHtml("wb-type-input")}
            <div class="btn-row">
              <button type="submit" class="btn btn-primary" ${wb.answered ? "disabled" : ""}>Check Answer</button>
            </div>
          </form>`;
      }

      const familyPills = (base.variants || []).map((vr) =>
        `<span class="variant-item"><strong>${API.esc(vr.form)}</strong> <span class="en-sub">(${API.esc(vr.note)})</span> <button type="button" class="audio-btn" data-speak-text="${API.esc(vr.form)}">🔊</button></span>`
      ).join("");

      const fbHtml = wb.feedback
        ? `<div class="quiz-feedback ${wb.feedback.ok ? "ok" : "bad"}">
            <strong>${wb.feedback.ok ? "Świetnie! ✓" : `Expected "${API.esc(variant.form)}"`}</strong>
            <div class="en-sub" style="margin-top:0.35rem;">Full <strong>${API.esc(base.pl)}</strong> family:</div>
            <div class="variant-list">${familyPills}</div>
            <div class="btn-row" style="margin-top:0.65rem;">
              <button type="button" class="audio-btn" data-speak-text="${API.esc(variant.form)}">🔊 Listen</button>
              <button type="button" class="btn btn-sm btn-primary" id="wb-next-inline">Next Family →</button>
            </div>
          </div>`
        : "";

      stageHtml = `
        <div class="card">
          <div style="display:flex;gap:0.4rem;align-items:center;flex-wrap:wrap;">
            ${API.badgeHtml(base.source)}
            <span class="badge">${API.esc(base.category)}</span>
          </div>
          <div class="wb-base-pill">
            <span class="wb-base-word">${API.esc(base.pl)}</span>
            <span class="en-sub">(${API.esc(base.en)})</span>
            <button type="button" class="audio-btn" data-speak-text="${API.esc(base.pl)}" title="Listen to base word">🔊</button>
          </div>
          <div class="quiz-sentence" style="font-size:1.1rem;margin-top:0.45rem;">
            Build the form for: <span class="pl-accent">${API.esc(variant.note)}</span>
          </div>
          ${inputHtml}
          ${fbHtml}
        </div>`;
    }

    root.innerHTML = `
      <div class="card quiz-controls-card">
        <div class="quiz-controls">
          <label>Category:
            <select id="wb-cat-select">${cats.map((c) => `<option value="${API.esc(c)}" ${wb.category === c ? "selected" : ""}>${c === "All" ? "All Families" : API.esc(c)}</option>`).join("")}</select>
          </label>
          <label>Mode:
            <select id="wb-mode-select">
              <option value="choice" ${wb.mode === "choice" ? "selected" : ""}>Multiple Choice</option>
              <option value="type" ${wb.mode === "type" ? "selected" : ""}>Type It In</option>
            </select>
          </label>
          <button type="button" id="wb-new-btn" class="btn btn-primary">New Prompt</button>
          <button type="button" id="wb-reset-btn" class="btn btn-sm">Reset Score</button>
        </div>
        <div class="quiz-stats">Score: ${wb.right} / ${wb.total} (${pct}%) · Streak: ${wb.streak} · Trains your ${DATA.vocab.filter((v) => v.variants?.length).length} root families</div>
      </div>
      ${stageHtml}`;

    const inp = document.getElementById("wb-type-input");
    if (inp && !wb.answered) inp.focus();
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 2. LISTENING DICTATION ("Hear & Type")
  // ══════════════════════════════════════════════════════════════════════════
  const dict = {
    source: "sentences", // "sentences" | "vocab" | "review"
    right: 0,
    total: 0,
    current: null,
    showHint: false,
    answered: false,
    userText: "",
    ok: false
  };

  function loadNewDictation(autoPlay = false) {
    const DATA = API.getData();
    const store = API.getStore();
    let pool = [];

    if (dict.source === "sentences") {
      DATA.lessons.forEach((l) => {
        l.sentences.forEach((s) => {
          const cleanPl = API.cleanPolishForTTS(s.pl).split("—")[0].trim();
          if (cleanPl.length >= 4) {
            pool.push({ pl: cleanPl, en: s.en.split("—")[0].trim(), label: `Lesson ${l.number}: ${l.title}` });
          }
        });
      });
    } else if (dict.source === "vocab") {
      DATA.vocab.forEach((v) => {
        pool.push({ pl: v.pl, en: v.en, label: v.category });
      });
    } else {
      DATA.lessons.forEach((l) => {
        l.sentences.forEach((s, idx) => {
          if (store.flaggedSentences[API.sentKey(l.id, idx)]) {
            const cleanPl = API.cleanPolishForTTS(s.pl).split("—")[0].trim();
            pool.push({ pl: cleanPl, en: s.en.split("—")[0].trim(), label: `★ Lesson ${l.number}` });
          }
        });
      });
      DATA.vocab.forEach((v) => {
        if (store.flaggedWords[API.wordKey(v)]) {
          pool.push({ pl: v.pl, en: v.en, label: `★ ${v.category}` });
        }
      });
    }

    if (!pool.length) {
      dict.current = null;
      renderDictation();
      return;
    }

    dict.current = pool[Math.floor(Math.random() * pool.length)];
    dict.showHint = false;
    dict.answered = false;
    dict.userText = "";
    dict.ok = false;
    renderDictation();
    if (autoPlay) API.speakTTS(dict.current.pl);
  }

  function buildWordDiffHtml(expected, typed) {
    const expWords = cleanCompare(expected).split(" ").filter(Boolean);
    const typWords = cleanCompare(typed).split(" ").filter(Boolean);
    return expWords.map((w, i) => {
      const match = typWords[i] === w;
      return `<span class="${match ? "diff-word-ok" : "diff-word-bad"}">${API.esc(w)}</span>`;
    }).join(" ");
  }

  function renderDictation() {
    const root = document.getElementById("dictation-root");
    if (!root) return;
    const pct = dict.total ? Math.round((dict.right / dict.total) * 100) : 0;

    let stageHtml = "";
    if (!dict.current) {
      stageHtml = `<div class="card empty-state">No items in this source yet. ${dict.source === "review" ? "Star a few words or sentences (☆) first!" : ""}</div>`;
    } else {
      const c = dict.current;
      const fbHtml = dict.answered
        ? `<div class="quiz-feedback ${dict.ok ? "ok" : "bad"}">
            <strong>${dict.ok ? "Exact match! ✓" : "Compare word by word:"}</strong>
            <div style="margin-top:0.35rem;">Answer: <strong>${API.esc(c.pl)}</strong></div>
            ${!dict.ok ? `<div style="margin-top:0.25rem;">Match check: ${buildWordDiffHtml(c.pl, dict.userText)}</div>` : ""}
            <div class="en-sub" style="margin-top:0.25rem;">Meaning: ${API.esc(c.en)}</div>
            <div class="btn-row" style="margin-top:0.6rem;">
              <button type="button" class="audio-btn" data-speak-text="${API.esc(c.pl)}">🔊 Replay</button>
              <button type="button" class="btn btn-sm btn-primary" id="dict-next-inline">Next Audio →</button>
            </div>
          </div>`
        : "";

      stageHtml = `
        <div class="card">
          <div style="display:flex;gap:0.4rem;align-items:center;flex-wrap:wrap;">
            <span class="badge">${API.esc(c.label)}</span>
            <span class="en-sub">Listen without peeking, then type what you hear</span>
          </div>
          <div class="dictation-player">
            <button type="button" class="btn btn-primary" data-speak-text="${API.esc(c.pl)}">🔊 Play Audio</button>
            <button type="button" class="btn" data-speak-text="${API.esc(c.pl)}" data-speak-rate="0.65">🐢 Slow (0.65×)</button>
            <button type="button" class="btn btn-sm" id="dict-hint-btn">${dict.showHint ? "Hide English Hint" : "Show English Hint"}</button>
          </div>
          ${dict.showHint ? `<div class="en-sub" style="margin-bottom:0.6rem;">Hint: <strong>${API.esc(c.en)}</strong></div>` : ""}
          <form id="dict-form" class="stacked-form" style="max-width:540px;">
            <input type="text" id="dict-input" value="${API.esc(dict.userText)}" placeholder="Type the Polish you heard..." autocomplete="off" ${dict.answered ? "disabled" : ""} />
            ${diacriticBarHtml("dict-input")}
            <div class="btn-row">
              <button type="submit" class="btn btn-primary" ${dict.answered ? "disabled" : ""}>Check</button>
              <button type="button" class="btn btn-sm" id="dict-reveal-btn" ${dict.answered ? "disabled" : ""}>Give Up / Reveal</button>
            </div>
          </form>
          ${fbHtml}
        </div>`;
    }

    root.innerHTML = `
      <div class="card quiz-controls-card">
        <div class="quiz-controls">
          <label>Source:
            <select id="dict-source-select">
              <option value="sentences" ${dict.source === "sentences" ? "selected" : ""}>Lesson Sentences</option>
              <option value="vocab" ${dict.source === "vocab" ? "selected" : ""}>Vocab Words</option>
              <option value="review" ${dict.source === "review" ? "selected" : ""}>★ Review Queue</option>
            </select>
          </label>
          <button type="button" id="dict-new-btn" class="btn btn-primary">New Audio</button>
          <button type="button" id="dict-reset-btn" class="btn btn-sm">Reset Score</button>
        </div>
        <div class="quiz-stats">Score: ${dict.right} / ${dict.total} (${pct}%) · Ignores punctuation &amp; capitalization</div>
      </div>
      ${stageHtml}`;

    const inp = document.getElementById("dict-input");
    if (inp && !dict.answered) inp.focus();
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 3. SENTENCE SCRAMBLE (Clickable Word Tiles)
  // ══════════════════════════════════════════════════════════════════════════
  const scr = {
    scope: "all",
    right: 0,
    total: 0,
    current: null,
    bank: [],     // [{ id, word, used }]
    built: [],    // [tileId, ...]
    checked: false,
    ok: false
  };

  function loadNewScramble() {
    const DATA = API.getData();
    const store = API.getStore();
    const pool = [];

    DATA.lessons.forEach((l) => {
      if (scr.scope !== "all" && scr.scope !== "review" && l.id !== scr.scope) return;
      l.sentences.forEach((s, idx) => {
        if (scr.scope === "review" && !store.flaggedSentences[API.sentKey(l.id, idx)]) return;
        const cleanPl = API.cleanPolishForTTS(s.pl).split("—")[0].trim();
        const words = cleanPl.split(/\s+/).filter(Boolean);
        if (words.length >= 3 && words.length <= 13) {
          pool.push({ pl: cleanPl, en: s.en.split("—")[0].trim(), words, lesson: l });
        }
      });
    });

    if (!pool.length) {
      scr.current = null;
      renderScramble();
      return;
    }

    const pick = pool[Math.floor(Math.random() * pool.length)];
    let tiles = pick.words.map((word, id) => ({ id, word, used: false }));
    let shuffled = API.shuffle(tiles);
    let tries = 0;
    while (shuffled.map((x) => x.word).join(" ") === pick.words.join(" ") && tries < 10) {
      shuffled = API.shuffle(tiles);
      tries++;
    }

    scr.current = pick;
    scr.bank = shuffled;
    scr.built = [];
    scr.checked = false;
    scr.ok = false;
    renderScramble();
  }

  function renderScramble() {
    const root = document.getElementById("scramble-root");
    if (!root) return;
    const DATA = API.getData();
    const pct = scr.total ? Math.round((scr.right / scr.total) * 100) : 0;

    let stageHtml = "";
    if (!scr.current) {
      stageHtml = `<div class="card empty-state">No eligible sentences in this scope.</div>`;
    } else {
      const c = scr.current;
      const builtHtml = scr.built.length
        ? scr.built.map((tid) => {
            const tile = scr.bank.find((b) => b.id === tid);
            const extraCls = scr.checked ? (scr.ok ? " tile-ok" : " tile-bad") : "";
            return `<button type="button" class="word-tile${extraCls}" data-scr-remove="${tid}" ${scr.checked ? "disabled" : ""}>${API.esc(tile.word)}</button>`;
          }).join("")
        : `<span class="en-sub">Tap the Polish words below in the right order...</span>`;

      const bankHtml = scr.bank.map((tile) =>
        `<button type="button" class="word-tile ${tile.used ? "used" : ""}" data-scr-add="${tile.id}" ${tile.used || scr.checked ? "disabled" : ""}>${API.esc(tile.word)}</button>`
      ).join("");

      const fbHtml = scr.checked
        ? `<div class="quiz-feedback ${scr.ok ? "ok" : "bad"}">
            <strong>${scr.ok ? "Idealnie! ✓" : "Almost — here is the natural order:"}</strong>
            <div style="margin-top:0.3rem;"><strong>${API.esc(c.pl)}</strong></div>
            <div class="btn-row" style="margin-top:0.55rem;">
              <button type="button" class="audio-btn" data-speak-text="${API.esc(c.pl)}">🔊 Listen</button>
              <button type="button" class="btn btn-sm btn-primary" id="scr-next-inline">Next Sentence →</button>
            </div>
          </div>`
        : "";

      stageHtml = `
        <div class="card">
          <div class="card-header-row">
            <div>
              <span class="badge">Lesson ${API.esc(c.lesson.number)} — ${API.esc(c.lesson.title)}</span>
              <div style="font-size:1.12rem;font-weight:600;margin-top:0.4rem;">${API.esc(c.en)}</div>
            </div>
            <button type="button" class="audio-btn" data-speak-text="${API.esc(c.pl)}" title="Hear Polish sentence as an audio hint">🔊 Audio Hint</button>
          </div>
          <div class="tile-zone">${builtHtml}</div>
          <div class="tile-bank">${bankHtml}</div>
          <div class="btn-row">
            <button type="button" class="btn btn-primary" id="scr-check-btn" ${scr.checked || scr.built.length !== c.words.length ? "disabled" : ""}>Check Order</button>
            <button type="button" class="btn btn-sm" id="scr-hint-btn" ${scr.checked ? "disabled" : ""}>Hint (Next Word)</button>
            <button type="button" class="btn btn-sm" id="scr-clear-btn" ${scr.checked || !scr.built.length ? "disabled" : ""}>Clear</button>
          </div>
          ${fbHtml}
        </div>`;
    }

    root.innerHTML = `
      <div class="card quiz-controls-card">
        <div class="quiz-controls">
          <label>Source:
            <select id="scr-scope-select">
              <option value="all" ${scr.scope === "all" ? "selected" : ""}>All Lessons</option>
              <option value="review" ${scr.scope === "review" ? "selected" : ""}>★ Review Queue</option>
              ${DATA.lessons.map((l) => `<option value="${API.esc(l.id)}" ${scr.scope === l.id ? "selected" : ""}>Lesson ${API.esc(l.number)} — ${API.esc(l.title)}</option>`).join("")}
            </select>
          </label>
          <button type="button" id="scr-new-btn" class="btn btn-primary">New Sentence</button>
          <button type="button" id="scr-reset-btn" class="btn btn-sm">Reset Score</button>
        </div>
        <div class="quiz-stats">Score: ${scr.right} / ${scr.total} (${pct}%) · Zero-typing word-order drill</div>
      </div>
      ${stageHtml}`;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 4. FOCUSED CASE SPRINTS (10-Question Trigger Drills)
  // ══════════════════════════════════════════════════════════════════════════
  const cs = {
    selectedId: "locative-w",
    items: [],
    idx: 0,
    right: 0,
    picked: null,
    finished: false
  };

  function startCaseSprint(sprintId = cs.selectedId) {
    cs.selectedId = sprintId;
    const sprints = API.getData().caseSprints || [];
    if (sprintId === "mix") {
      const all = [];
      sprints.forEach((sp) => sp.items.forEach((it) => all.push({ ...it, triggerTitle: sp.title })));
      cs.items = API.shuffle(all).slice(0, 10);
    } else {
      const found = sprints.find((s) => s.id === sprintId) || sprints[0];
      cs.items = found ? API.shuffle(found.items.map((it) => ({ ...it, triggerTitle: found.title }))) : [];
    }
    cs.idx = 0;
    cs.right = 0;
    cs.picked = null;
    cs.finished = false;
    renderCaseSprints();
  }

  function renderCaseSprints() {
    const root = document.getElementById("cases-root");
    if (!root) return;
    const sprints = API.getData().caseSprints || [];
    const activeMeta = sprints.find((s) => s.id === cs.selectedId);

    const headerHtml = `
      <div class="card quiz-controls-card">
        <div class="quiz-controls">
          <label>Trigger:
            <select id="cs-select">
              ${sprints.map((s) => `<option value="${API.esc(s.id)}" ${cs.selectedId === s.id ? "selected" : ""}>${API.esc(s.title)}</option>`).join("")}
              <option value="mix" ${cs.selectedId === "mix" ? "selected" : ""}>Mix — 10 Random Triggers</option>
            </select>
          </label>
          <button type="button" id="cs-start-btn" class="btn btn-primary">Restart 10-Q Sprint</button>
        </div>
        <div class="helper-text" style="margin:0.55rem 0 0;">
          ${activeMeta ? API.esc(activeMeta.rule) : "Mixed sprint pulling 10 real sentences across w + Loc., nie mam + Gen., z + Inst., and do + Gen."}
        </div>
      </div>`;

    if (!cs.items.length) {
      root.innerHTML = headerHtml + `<div class="card empty-state">No sprint items loaded.</div>`;
      return;
    }

    if (cs.finished) {
      const pct = Math.round((cs.right / cs.items.length) * 100);
      root.innerHTML = headerHtml + `
        <div class="card empty-state">
          <h3>Sprint Complete: ${cs.right} / ${cs.items.length} (${pct}%)</h3>
          <p class="helper-text">${pct >= 80 ? "Solid instinct! Ready to try another trigger or Mix mode." : "Good reps — run it once more to lock the endings in."}</p>
          <div class="btn-row" style="justify-content:center;">
            <button type="button" class="btn btn-primary" id="cs-again-btn">Run Same Sprint Again</button>
            <button type="button" class="btn" id="cs-mix-btn">Try Mix (10 Random)</button>
          </div>
        </div>`;
      return;
    }

    const q = cs.items[cs.idx];
    const answered = cs.picked !== null;
    const ok = cs.picked === q.answer;
    const promptHtml = API.esc(q.prompt).replace("_____", `<span class="quiz-blank">${answered ? API.esc(q.options[q.answer]) : "&nbsp;&nbsp;&nbsp;&nbsp;"}</span>`);

    root.innerHTML = headerHtml + `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
          <span class="badge">${API.esc(q.triggerTitle)}</span>
          <span class="en-sub"><strong>Question ${cs.idx + 1} / ${cs.items.length}</strong> · Score: ${cs.right}/${cs.idx + (answered ? 1 : 0)}</span>
        </div>
        <div class="quiz-sentence">${promptHtml}</div>
        <div class="en-sub">${API.esc(q.en)}</div>
        <div class="quiz-options">
          ${q.options.map((opt, oi) => {
            let cls = "quiz-opt";
            if (answered) {
              if (oi === q.answer) cls += " correct";
              else if (oi === cs.picked) cls += " wrong";
            }
            return `<button type="button" class="${cls}" data-cs-opt="${oi}" ${answered ? "disabled" : ""}>${API.esc(opt)}</button>`;
          }).join("")}
        </div>
        ${answered ? `
          <div class="quiz-feedback ${ok ? "ok" : "bad"}">
            <strong>${ok ? "Dobrze! ✓" : `Expected "${API.esc(q.options[q.answer])}"`}</strong>
            <div style="margin-top:0.25rem;">${API.esc(q.explain)}</div>
            <div class="btn-row" style="margin-top:0.55rem;">
              <button type="button" class="audio-btn" data-speak-text="${API.esc(q.fullPl)}">🔊 Listen</button>
              <button type="button" class="btn btn-sm btn-primary" id="cs-next-btn">${cs.idx + 1 < cs.items.length ? "Next Question →" : "See Sprint Score →"}</button>
            </div>
          </div>` : ""}
      </div>`;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 5. TOGETHER -> HER DAILY 5 (Shareable Challenge Links)
  // ══════════════════════════════════════════════════════════════════════════
  const d5 = {
    draftTitle: "Daily 5 Challenge",
    draftItems: [], // [{ pl, en }]
    shareUrl: "",
    active: null,   // { title, items: [{ pl, en }] }
    playMode: "type", // "type" | "flip"
    playIdx: 0,
    playRight: 0,
    playResults: [],
    playAnswered: false,
    playFlipped: false,
    playInput: ""
  };

  function startDaily5Challenge(title, items) {
    if (!items || !items.length) return;
    d5.active = { title: title || "Her Daily 5", items: items.slice(0, 8) };
    d5.playIdx = 0;
    d5.playRight = 0;
    d5.playResults = [];
    d5.playAnswered = false;
    d5.playFlipped = false;
    d5.playInput = "";
    renderDaily5();
  }

  function renderDaily5() {
    const root = document.getElementById("daily5-root");
    if (!root) return;

    // Play Mode (Active Challenge)
    if (d5.active) {
      const total = d5.active.items.length;
      if (d5.playIdx >= total) {
        const pct = Math.round((d5.playRight / total) * 100);
        const reviewRows = d5.playResults.map((r, i) => `
          <div class="mini-item-row">
            <div>
              <strong>${i + 1}. ${API.esc(r.pl)}</strong> <span class="en-sub">— ${API.esc(r.en)}</span>
              ${!r.ok && r.typed ? `<div class="en-sub">Typed: ${API.esc(r.typed)}</div>` : ""}
            </div>
            <div style="display:flex;align-items:center;gap:0.35rem;">
              <button type="button" class="audio-btn" data-speak-text="${API.esc(r.pl)}">🔊</button>
              <span style="font-weight:700;color:${r.ok ? "var(--ok)" : "var(--accent)"};">${r.ok ? "✓" : "✗"}</span>
            </div>
          </div>`).join("");

        root.innerHTML = `
          <div class="card challenge-banner">
            <h2>${API.esc(d5.active.title)} — Finished!</h2>
            <p style="font-size:1.1rem;font-weight:700;margin:0.3rem 0;">Score: ${d5.playRight} / ${total} (${pct}%)</p>
            <div class="btn-row" style="margin-top:0.6rem;">
              <button type="button" class="btn btn-primary" id="d5-copy-result-btn">Copy Result to Send Her</button>
              <button type="button" class="btn btn-sm" id="d5-save-active-btn">★ Save to From Her</button>
              <button type="button" class="btn btn-sm" id="d5-replay-btn">Play Again</button>
              <button type="button" class="btn btn-sm" id="d5-exit-play-btn">Back to Creator</button>
            </div>
          </div>
          <div class="card">
            <h3>Review</h3>
            ${reviewRows}
          </div>`;
        return;
      }

      const item = d5.active.items[d5.playIdx];
      let bodyHtml = "";
      if (d5.playMode === "type") {
        bodyHtml = `
          <form id="d5-type-form" class="stacked-form" style="max-width:500px;margin-top:0.8rem;">
            <input type="text" id="d5-type-input" value="${API.esc(d5.playInput)}" placeholder="Type the Polish..." autocomplete="off" ${d5.playAnswered ? "disabled" : ""} />
            ${diacriticBarHtml("d5-type-input")}
            <div class="btn-row">
              <button type="submit" class="btn btn-primary" ${d5.playAnswered ? "disabled" : ""}>Check Answer</button>
            </div>
          </form>`;
      } else {
        bodyHtml = d5.playFlipped
          ? `<div class="quiz-feedback" style="margin-top:0.85rem;">
              <div style="font-size:1.25rem;font-weight:700;">${API.esc(item.pl)} <button type="button" class="audio-btn" data-speak-text="${API.esc(item.pl)}">🔊</button></div>
              <div class="btn-row" style="margin-top:0.65rem;">
                <button type="button" class="btn btn-danger" id="d5-self-miss">Missed It</button>
                <button type="button" class="btn btn-ok" id="d5-self-hit">Got It ✓</button>
              </div>
            </div>`
          : `<div class="btn-row" style="margin-top:0.85rem;"><button type="button" class="btn btn-primary" id="d5-flip-btn">Reveal Polish Answer</button></div>`;
      }

      const lastRes = d5.playAnswered ? d5.playResults[d5.playResults.length - 1] : null;
      const fbHtml = lastRes && d5.playMode === "type"
        ? `<div class="quiz-feedback ${lastRes.ok ? "ok" : "bad"}">
            <strong>${lastRes.ok ? "Dobrze! ✓" : `Expected: "${API.esc(item.pl)}"`}</strong>
            <div class="btn-row" style="margin-top:0.55rem;">
              <button type="button" class="audio-btn" data-speak-text="${API.esc(item.pl)}">🔊 Listen</button>
              <button type="button" class="btn btn-sm btn-primary" id="d5-next-btn">${d5.playIdx + 1 < total ? "Next Item →" : "Finish Challenge →"}</button>
            </div>
          </div>`
        : "";

      root.innerHTML = `
        <div class="card challenge-banner">
          <div class="card-header-row">
            <div>
              <h2 style="margin-bottom:0.15rem;">💌 ${API.esc(d5.active.title)}</h2>
              <div class="en-sub">Item ${d5.playIdx + 1} of ${total} · Score: ${d5.playRight}/${d5.playResults.length}</div>
            </div>
            <div class="btn-row">
              <select id="d5-play-mode" class="filter-select" aria-label="Answer mode">
                <option value="type" ${d5.playMode === "type" ? "selected" : ""}>Type Polish</option>
                <option value="flip" ${d5.playMode === "flip" ? "selected" : ""}>Flip &amp; Self-Check</option>
              </select>
              <button type="button" class="btn btn-sm" id="d5-save-active-btn" title="Bookmark this challenge in Together → From Her">★ Save</button>
              <button type="button" class="btn btn-sm" id="d5-exit-play-btn">Exit</button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="en-sub">Translate into Polish:</div>
          <div class="quiz-sentence">${API.esc(item.en)}</div>
          ${bodyHtml}
          ${fbHtml}
        </div>`;

      const inp = document.getElementById("d5-type-input");
      if (inp && !d5.playAnswered) inp.focus();
      return;
    }

    // Creator & Link Opener Mode
    const draftHtml = d5.draftItems.length
      ? d5.draftItems.map((it, i) => `
          <div class="mini-item-row">
            <span><strong>${i + 1}. ${API.esc(it.pl)}</strong> <span class="en-sub">— ${API.esc(it.en)}</span></span>
            <button type="button" class="btn btn-sm" data-d5-del="${i}" title="Remove">×</button>
          </div>`).join("")
      : `<p class="helper-text">Add up to 5 words or short sentences below, or tap Quick-Pick to fill from your hub.</p>`;

    root.innerHTML = `
      <div class="together-grid">
        <div class="card">
          <h3>Create "Her Daily 5" Link</h3>
          <p class="helper-text">Build a 5-item mini-quiz on your phone, generate a link, and text it to your partner — no server or login needed.</p>
          <div class="stacked-form">
            <label>Challenge Title
              <input type="text" id="d5-title-input" value="${API.esc(d5.draftTitle)}" placeholder="e.g., Tuesday Daily 5" />
            </label>
          </div>
          <form id="d5-add-form" class="stacked-form" style="margin-top:0.65rem;">
            <div class="form-row-2">
              <label>Polish <input type="text" id="d5-add-pl" placeholder="e.g., sprawa" required /></label>
              <label>English <input type="text" id="d5-add-en" placeholder="e.g., matter / case" required /></label>
            </div>
            <div class="btn-row">
              <button type="submit" class="btn btn-sm btn-primary" ${d5.draftItems.length >= 8 ? "disabled" : ""}>+ Add Item</button>
              <button type="button" class="btn btn-sm" id="d5-pick-word">+ Random Word</button>
              <button type="button" class="btn btn-sm" id="d5-pick-sent">+ Random Sentence</button>
              <button type="button" class="btn btn-sm" id="d5-fill-5">Fill 5 Random</button>
            </div>
          </form>
          <div style="margin-top:0.8rem;">${draftHtml}</div>
          <div class="btn-row" style="margin-top:0.75rem;">
            <button type="button" class="btn btn-primary" id="d5-make-link-btn" ${!d5.draftItems.length ? "disabled" : ""}>Generate &amp; Copy Link</button>
            <button type="button" class="btn" id="d5-preview-btn" ${!d5.draftItems.length ? "disabled" : ""}>Play Now</button>
            <button type="button" class="btn btn-sm" id="d5-save-draft-btn" ${!d5.draftItems.length ? "disabled" : ""}>★ Save to From Her</button>
            <button type="button" class="btn btn-sm" id="d5-clear-draft-btn" ${!d5.draftItems.length ? "disabled" : ""}>Clear</button>
          </div>
          ${d5.shareUrl ? `
            <div class="share-link-box">
              <input type="text" id="d5-share-url" value="${API.esc(d5.shareUrl)}" readonly />
              <button type="button" class="btn btn-sm" id="d5-copy-url-btn">Copy</button>
            </div>` : ""}
        </div>

        <div class="card">
          <h3>Open a Received Challenge</h3>
          <p class="helper-text">Opening a shared link launches automatically. If a chat app didn't make it clickable, paste the link or code here:</p>
          <form id="d5-open-form" class="stacked-form">
            <textarea id="d5-paste-code" rows="3" placeholder="Paste #challenge=... link or code here..."></textarea>
            <div class="btn-row">
              <button type="submit" class="btn btn-primary">Launch Challenge</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 6. TOGETHER -> SPOT THE MISTAKE (Teacher Edition + Built-in A2 Set)
  // ══════════════════════════════════════════════════════════════════════════
  const sm = {
    view: "play", // "play" | "create"
    title: "Built-in A2 Grammar Traps",
    items: [],
    idx: 0,
    right: 0,
    selectedWordIdx: null,
    checked: false,
    ok: false,
    userFix: "",
    // Creator state
    draftTitle: "Spot My Grammar Trap",
    draftSentence: "",
    draftWrongIdx: null,
    draftItems: [],
    shareUrl: ""
  };

  function loadBuiltInMistakes() {
    sm.view = "play";
    sm.title = "Built-in A2 Grammar Traps";
    sm.items = API.shuffle(API.getData().builtInMistakes || []);
    sm.idx = 0;
    sm.right = 0;
    sm.selectedWordIdx = null;
    sm.checked = false;
    sm.ok = false;
    sm.userFix = "";
    renderMistake();
  }

  function loadCustomMistakes(title, items) {
    if (!items || !items.length) return;
    sm.view = "play";
    sm.title = title || "Teacher Mistake Challenge";
    sm.items = items;
    sm.idx = 0;
    sm.right = 0;
    sm.selectedWordIdx = null;
    sm.checked = false;
    sm.ok = false;
    sm.userFix = "";
    renderMistake();
  }

  function buildCorrectedSentence(item) {
    const words = item.sentence.split(/\s+/);
    const orig = words[item.wrongIndex] || "";
    const trail = orig.match(/[.,?!;:"„”]+$/)?.[0] || "";
    const fixClean = item.fix.replace(/[.,?!;:"„”]+$/, "");
    words[item.wrongIndex] = fixClean + trail;
    return words.join(" ");
  }

  function renderMistake() {
    const root = document.getElementById("mistake-root");
    if (!root) return;

    const topBar = `
      <div class="card quiz-controls-card">
        <div class="btn-row" style="justify-content:space-between;">
          <div class="btn-row">
            <button type="button" class="btn btn-sm ${sm.view === "play" ? "btn-primary" : ""}" id="sm-tab-play">Play Mode</button>
            <button type="button" class="btn btn-sm ${sm.view === "create" ? "btn-primary" : ""}" id="sm-tab-create">Create Teacher Link</button>
          </div>
          <button type="button" class="btn btn-sm" id="sm-load-builtin">Load Built-in A2 Set (8)</button>
        </div>
      </div>`;

    if (sm.view === "create") {
      const previewWords = sm.draftSentence.trim() ? sm.draftSentence.trim().split(/\s+/) : [];
      const previewHtml = previewWords.length
        ? `<div class="tile-bank">${previewWords.map((w, i) =>
            `<button type="button" class="word-tile ${sm.draftWrongIdx === i ? "selected" : ""}" data-sm-pick-wrong="${i}">${API.esc(w)}</button>`
          ).join("")}</div>`
        : `<div class="helper-text">Type a sentence above, then tap the intentional wrong word here.</div>`;

      const draftRows = sm.draftItems.length
        ? sm.draftItems.map((it, i) => `
            <div class="mini-item-row">
              <span><strong>${i + 1}.</strong> ${API.esc(it.sentence)} → <strong style="color:var(--ok);">${API.esc(it.fix)}</strong></span>
              <button type="button" class="btn btn-sm" data-sm-del="${i}">×</button>
            </div>`).join("")
        : `<p class="helper-text">No sentences in your set yet.</p>`;

      root.innerHTML = topBar + `
        <div class="together-grid">
          <div class="card">
            <h3>Create a "Spot the Mistake" Link</h3>
            <p class="helper-text">Type a Polish sentence with <strong>one intentional grammar error</strong>, tap the wrong word, enter the fix, and share the link.</p>
            <div class="stacked-form">
              <label>Set Title <input type="text" id="sm-draft-title" value="${API.esc(sm.draftTitle)}" /></label>
              <label>Polish Sentence (with 1 mistake)
                <input type="text" id="sm-draft-sent" value="${API.esc(sm.draftSentence)}" placeholder="e.g., Mieszkam w Łódź od roku." />
              </label>
            </div>
            <div class="helper-text" style="margin-top:0.5rem;"><strong>Step 2 — Tap the wrong word:</strong></div>
            ${previewHtml}
            <form id="sm-add-form" class="stacked-form">
              <div class="form-row-2">
                <label>Correct Fix <input type="text" id="sm-draft-fix" required placeholder="e.g., Łodzi" /></label>
                <label>English Meaning (optional) <input type="text" id="sm-draft-en" placeholder="e.g., I live in Łódź." /></label>
              </div>
              <label>Grammar Explanation (optional) <input type="text" id="sm-draft-exp" placeholder="e.g., w + Locative → w Łodzi" /></label>
              <div class="btn-row">
                <button type="submit" class="btn btn-sm btn-primary">+ Add to Set</button>
              </div>
            </form>
            <div style="margin-top:0.8rem;">${draftRows}</div>
            <div class="btn-row" style="margin-top:0.7rem;">
              <button type="button" class="btn btn-primary" id="sm-make-link-btn" ${!sm.draftItems.length ? "disabled" : ""}>Generate &amp; Copy Link</button>
              <button type="button" class="btn" id="sm-preview-btn" ${!sm.draftItems.length ? "disabled" : ""}>Play This Set</button>
              <button type="button" class="btn btn-sm" id="sm-save-draft-btn" ${!sm.draftItems.length ? "disabled" : ""}>★ Save to From Her</button>
              <button type="button" class="btn btn-sm" id="sm-clear-draft-btn" ${!sm.draftItems.length ? "disabled" : ""}>Clear</button>
            </div>
            ${sm.shareUrl ? `
              <div class="share-link-box">
                <input type="text" id="sm-share-url" value="${API.esc(sm.shareUrl)}" readonly />
                <button type="button" class="btn btn-sm" id="sm-copy-url-btn">Copy</button>
              </div>` : ""}
          </div>

          <div class="card">
            <h3>Open a Received Mistake Link</h3>
            <p class="helper-text">Paste a <code>#mistake=...</code> link or code here if it didn't auto-open:</p>
            <form id="sm-open-form" class="stacked-form">
              <textarea id="sm-paste-code" rows="3" placeholder="Paste #mistake=... link or code..."></textarea>
              <div class="btn-row"><button type="submit" class="btn btn-primary">Open Set</button></div>
            </form>
          </div>
        </div>`;
      return;
    }

    // Play Mode
    if (!sm.items.length) {
      loadBuiltInMistakes();
      return;
    }

    if (sm.idx >= sm.items.length) {
      const pct = Math.round((sm.right / sm.items.length) * 100);
      root.innerHTML = topBar + `
        <div class="card empty-state">
          <h3>${API.esc(sm.title)} — Complete!</h3>
          <p style="font-size:1.1rem;font-weight:700;">Score: ${sm.right} / ${sm.items.length} (${pct}%)</p>
          <div class="btn-row" style="justify-content:center;">
            <button type="button" class="btn btn-primary" id="sm-copy-result-btn">Copy Result to Send Her</button>
            ${sm.title !== "Built-in A2 Grammar Traps" ? `<button type="button" class="btn btn-sm" id="sm-save-active-btn">★ Save to From Her</button>` : ""}
            <button type="button" class="btn" id="sm-replay-btn">Play Again</button>
          </div>
        </div>`;
      return;
    }

    const item = sm.items[sm.idx];
    const words = item.sentence.split(/\s+/);
    const correctedFull = buildCorrectedSentence(item);

    const tilesHtml = words.map((w, i) => {
      let cls = "word-tile";
      if (sm.checked) {
        if (i === item.wrongIndex) cls += " tile-ok";
        else if (i === sm.selectedWordIdx) cls += " tile-bad";
      } else if (i === sm.selectedWordIdx) {
        cls += " selected";
      }
      return `<button type="button" class="${cls}" data-sm-tap="${i}" ${sm.checked ? "disabled" : ""}>${API.esc(w)}</button>`;
    }).join("");

    const fixFormHtml = sm.selectedWordIdx !== null
      ? `<form id="sm-fix-form" class="stacked-form" style="max-width:440px;margin-top:0.8rem;">
          <label>Replace <strong>"${API.esc(words[sm.selectedWordIdx])}"</strong> with:
            <input type="text" id="sm-fix-input" value="${API.esc(sm.userFix)}" placeholder="Type the corrected Polish word..." autocomplete="off" ${sm.checked ? "disabled" : ""} />
          </label>
          ${diacriticBarHtml("sm-fix-input")}
          <div class="btn-row">
            <button type="submit" class="btn btn-primary" ${sm.checked ? "disabled" : ""}>Check Fix</button>
          </div>
        </form>`
      : `<div class="helper-text" style="margin-top:0.65rem;">Step 1: Tap the word that contains the grammar mistake.</div>`;

    const fbHtml = sm.checked
      ? `<div class="quiz-feedback ${sm.ok ? "ok" : "bad"}">
          <strong>${sm.ok ? "Bystre oko! ✓" : `The mistake was "${API.esc(words[item.wrongIndex])}" → "${API.esc(item.fix)}"`}</strong>
          <div style="margin-top:0.3rem;">Corrected: <strong>${API.esc(correctedFull)}</strong></div>
          ${item.explain ? `<div class="en-sub" style="margin-top:0.2rem;">${API.esc(item.explain)}</div>` : ""}
          <div class="btn-row" style="margin-top:0.55rem;">
            <button type="button" class="audio-btn" data-speak-text="${API.esc(correctedFull)}">🔊 Listen to Correct</button>
            <button type="button" class="btn btn-sm btn-primary" id="sm-next-btn">${sm.idx + 1 < sm.items.length ? "Next Sentence →" : "See Final Score →"}</button>
          </div>
        </div>`
      : "";

    root.innerHTML = topBar + `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">
            <span class="badge badge-gf">${API.esc(sm.title)}</span>
            ${sm.title !== "Built-in A2 Grammar Traps" ? `<button type="button" class="btn btn-sm" id="sm-save-active-btn" title="Bookmark this mistake set in Together → From Her">★ Save to From Her</button>` : ""}
          </div>
          <span class="en-sub"><strong>Sentence ${sm.idx + 1} / ${sm.items.length}</strong> · Score: ${sm.right}/${sm.idx + (sm.checked ? 1 : 0)}</span>
        </div>
        ${item.en ? `<div class="en-sub" style="margin-top:0.45rem;">Meaning: ${API.esc(item.en)}</div>` : ""}
        <div class="tile-bank" style="margin-top:0.8rem;">${tilesHtml}</div>
        ${fixFormHtml}
        ${fbHtml}
      </div>`;

    const inp = document.getElementById("sm-fix-input");
    if (inp && !sm.checked) inp.focus();
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 7. TOGETHER -> DAILY 3-SENTENCE JOURNAL
  // ══════════════════════════════════════════════════════════════════════════
  const jrn = {
    words: [],
    text: ""
  };

  function pickJournalWord(excludeKeys = new Set()) {
    const DATA = API.getData();
    const candidates = DATA.vocab.filter((v) => !excludeKeys.has(API.wordKey(v)) && v.pl.length >= 3);
    const pool = candidates.length ? candidates : DATA.vocab;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function dealJournalWords() {
    const picked = [];
    const seen = new Set();
    for (let i = 0; i < 3; i++) {
      const w = pickJournalWord(seen);
      if (w) {
        picked.push(w);
        seen.add(API.wordKey(w));
      }
    }
    jrn.words = picked;
    renderJournal();
  }

  function wordUsedInJournal(wordObj, text) {
    const low = String(text || "").toLowerCase();
    if (!low.trim()) return false;
    const forms = [wordObj.pl, ...(wordObj.variants || []).map((v) => v.form)];
    return forms.some((f) => {
      const baseTok = String(f || "").toLowerCase().trim().split(/\s+/)[0];
      if (!baseTok) return false;
      if (baseTok.length <= 3) {
        const rx = new RegExp(`(?<![${WORD_CHARS}])${baseTok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![${WORD_CHARS}])`, "i");
        return rx.test(low);
      }
      // Match Polish stem (handles case endings like książka -> książk... or praca -> prac...)
      const stemLen = baseTok.length >= 6 ? baseTok.length - 2 : baseTok.length - 1;
      const stem = baseTok.slice(0, Math.max(3, stemLen));
      return low.includes(stem);
    });
  }

  function updateJournalCardHighlights() {
    jrn.words.forEach((w, i) => {
      const used = wordUsedInJournal(w, jrn.text);
      const card = document.getElementById(`jrn-card-${i}`);
      const status = document.getElementById(`jrn-status-${i}`);
      if (card) card.classList.toggle("used", used);
      if (status) status.textContent = used ? "✓ Used" : "To use";
    });
  }

  function renderJournal() {
    const root = document.getElementById("journal-root");
    if (!root) return;
    if (!jrn.words.length) {
      dealJournalWords();
      return;
    }

    const store = API.getStore();
    const entries = store.journalEntries || [];

    const cardsHtml = jrn.words.map((w, i) => {
      const used = wordUsedInJournal(w, jrn.text);
      const varsHint = Array.isArray(w.variants) && w.variants.length
        ? `<div class="en-sub" style="font-size:0.75rem;margin-top:0.2rem;">forms: ${API.esc(w.variants.slice(0, 3).map((x) => x.form).join(", "))}</div>`
        : "";
      return `
        <div class="journal-word-card ${used ? "used" : ""}" id="jrn-card-${i}">
          <div class="journal-word-top">
            <span class="journal-word-pl">${API.esc(w.pl)}</span>
            <div style="display:flex;gap:0.22rem;">
              <button type="button" class="audio-btn" data-speak-text="${API.esc(w.pl)}" title="Listen">🔊</button>
              <button type="button" class="btn btn-sm" data-jrn-reroll="${i}" title="Swap this word">↻</button>
            </div>
          </div>
          <div class="en-sub">${API.esc(w.en)}</div>
          ${varsHint}
          <div class="en-sub" id="jrn-status-${i}" style="margin-top:0.25rem;font-weight:700;">${used ? "✓ Used" : "To use"}</div>
        </div>`;
    }).join("");

    const historyHtml = entries.length
      ? entries.slice().reverse().map((en, revIdx) => {
          const origIdx = entries.length - 1 - revIdx;
          return `
            <div class="journal-entry-item">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <span><strong>${API.esc(en.date)}</strong> · <span class="en-sub">Words: ${API.esc((en.words || []).join(", "))}</span></span>
                <div class="btn-row">
                  <button type="button" class="audio-btn" data-speak-text="${API.esc(en.text)}">🔊</button>
                  <button type="button" class="btn btn-sm" data-jrn-copy-idx="${origIdx}">Copy</button>
                  <button type="button" class="btn btn-sm" data-jrn-del-idx="${origIdx}">×</button>
                </div>
              </div>
              <div style="margin-top:0.35rem;white-space:pre-wrap;">${API.esc(en.text)}</div>
            </div>`;
        }).join("")
      : `<p class="helper-text">No saved journal entries yet. Write 3 short Polish sentences above and hit Save!</p>`;

    root.innerHTML = `
      <div class="card">
        <div class="card-header-row">
          <div>
            <h2>Daily 3-Sentence Journal</h2>
            <p class="helper-text" style="margin-bottom:0;">
              Tied to your <em>Cel</em> ("Codziennie pisać..."): weave these 3 words (or any of their inflected forms) into 3 short Polish sentences, then copy to send your girlfriend.
            </p>
          </div>
          <button type="button" class="btn btn-sm" id="jrn-deal-btn">Deal 3 New Words</button>
        </div>

        <div class="journal-words">${cardsHtml}</div>

        <div class="stacked-form">
          <label>Your Polish Paragraph (3 sentences)
            <textarea id="journal-textarea" rows="4" placeholder="Napisz tutaj 3 krótkie zdania po polsku...">${API.esc(jrn.text)}</textarea>
          </label>
          ${diacriticBarHtml("journal-textarea")}
          <div class="btn-row">
            <button type="button" class="btn btn-primary" id="jrn-save-btn">Save Entry (+2 Daily Goal)</button>
            <button type="button" class="btn" id="jrn-copy-btn">Copy to Send Her</button>
            <button type="button" class="audio-btn" id="jrn-speak-btn">🔊 Read My Entry</button>
            <button type="button" class="btn btn-sm" id="jrn-clear-btn">Clear Box</button>
          </div>
        </div>
      </div>

      <div class="card">
        <h3>Saved Journal Entries (${entries.length})</h3>
        ${historyHtml}
      </div>`;
  }


  // ══════════════════════════════════════════════════════════════════════════
  // 7b. TOGETHER -> FROM HER SPACE (Her Lessons · Her Words · Saved Links)
  // ══════════════════════════════════════════════════════════════════════════
  const fh = {
    view: "lessons", // "lessons" | "words" | "saved"
    activeLessonId: ""
  };

  function renderFromHer() {
    const root = document.getElementById("fromher-root");
    if (!root) return;
    const data = API.getData().fromHer || { lessons: [], words: [], challenges: [], mistakes: [] };
    const lessons = data.lessons || [];
    const words = data.words || [];
    const savedTotal = (data.challenges || []).length + (data.mistakes || []).length;

    if (lessons.length && !lessons.some((l) => l.id === fh.activeLessonId)) {
      fh.activeLessonId = lessons[0].id;
    }

    const headerHtml = `
      <div class="card fh-hero">
        <div class="card-header-row">
          <div>
            <h2 style="margin-bottom:0.2rem;">💌 From Her</h2>
            <p class="helper-text" style="margin-bottom:0;">
              Dedicated space for lessons, vocabulary, and saved challenges from your partner — completely separate from your 20 core lessons and main Vocab Bank.
            </p>
          </div>
          <button type="button" class="btn btn-sm" id="fh-open-builder-btn">+ Add in Builder (From Her Mode)</button>
        </div>
      </div>
      <div class="fh-pills">
        <button type="button" class="fh-pill ${fh.view === "lessons" ? "active" : ""}" data-fh-view="lessons">Her Lessons (${lessons.length})</button>
        <button type="button" class="fh-pill ${fh.view === "words" ? "active" : ""}" data-fh-view="words">Her Words (${words.length})</button>
        <button type="button" class="fh-pill ${fh.view === "saved" ? "active" : ""}" data-fh-view="saved">Saved Challenges &amp; Traps (${savedTotal})</button>
      </div>`;

    let bodyHtml = "";

    if (fh.view === "lessons") {
      if (!lessons.length) {
        bodyHtml = `<div class="card empty-state">No lessons from her yet. Toggle <strong>From Her Mode</strong> ON in Builder &amp; Sync to create one!</div>`;
      } else {
        const active = lessons.find((l) => l.id === fh.activeLessonId) || lessons[0];
        const sidebarHtml = lessons.map((l) => `
          <div class="lesson-nav-row ${l.id === active.id ? "active" : ""}">
            <button type="button" class="lesson-nav-btn" data-fh-lesson="${API.esc(l.id)}">
              <span class="ln-num">Lesson ${API.esc(l.number)} · ${l.sentences.length} items</span>
              <span class="ln-title">${API.esc(l.title)}</span>
              <span class="ln-en">${API.esc(l.englishTitle || "")}</span>
            </button>
          </div>`).join("");

        const rowsHtml = active.sentences.length
          ? `<ul class="sentence-list">${active.sentences.map((s, idx) => `
              <li class="sentence-item" data-sent-row="${API.esc(active.id)}::${idx}">
                <span class="s-num">${idx + 1}.</span>
                <div class="s-body">
                  <div class="s-pl" data-pl-reveal>${API.esc(s.pl)}</div>
                  <div class="s-en" data-en-reveal>${API.esc(s.en)}</div>
                  ${s.note ? `<div class="s-origin">Note: ${API.esc(s.note)}</div>` : ""}
                </div>
                <div class="s-controls">
                  <button type="button" class="audio-btn" data-speak-text="${API.esc(s.pl)}" title="Listen">🔊</button>
                </div>
              </li>`).join("")}</ul>`
          : `<div class="empty-state">No items in this lesson yet.</div>`;

        bodyHtml = `
          <div class="lessons-layout">
            <aside class="lesson-sidebar">${sidebarHtml}</aside>
            <article class="lesson-view">
              <div class="lesson-header">
                <div>
                  <div style="display:flex;gap:0.4rem;align-items:center;flex-wrap:wrap;">
                    <span class="badge badge-gf">From Her</span>
                    ${active.krokUnit ? `<span class="badge badge-krok1">${API.esc(active.krokUnit)}</span>` : ""}
                    <span class="badge">${active.sentences.length} items</span>
                  </div>
                  <h2>${API.esc(active.title)}</h2>
                  <div class="en-sub">${API.esc(active.englishTitle || "")}</div>
                </div>
                <div class="lesson-actions">
                  <button type="button" class="btn btn-sm btn-primary" id="fh-play-lesson-btn">${API.isShadowing() ? "■ Stop" : "▶ Play Lesson"}</button>
                  <button type="button" class="btn btn-sm" id="fh-cards-lesson-btn">Flip Cards (This Lesson)</button>
                  <button type="button" class="btn btn-sm" id="fh-copy-lesson-btn">Copy</button>
                </div>
              </div>
              ${rowsHtml}
            </article>
          </div>`;
      }
    } else if (fh.view === "words") {
      if (!words.length) {
        bodyHtml = `<div class="card empty-state">No standalone words added in From Her Mode yet. Any words she adds with <strong>From Her Mode</strong> ON will appear right here.</div>`;
      } else {
        bodyHtml = `
          <div class="vocab-summary-row">
            <div class="vocab-summary">${words.length} word(s) from her</div>
            <button type="button" class="btn btn-sm btn-primary" id="fh-cards-words-btn">Flip Cards (Her Words)</button>
          </div>
          <div class="table-wrap">
            <table class="vocab-table">
              <thead>
                <tr>
                  <th>Polish</th>
                  <th>English</th>
                  <th>Category</th>
                  <th>Unit / Root</th>
                  <th class="col-actions">Audio</th>
                </tr>
              </thead>
              <tbody>
                ${words.map((w) => `
                  <tr>
                    <td class="v-pl" data-pl-reveal>${API.esc(w.pl)}</td>
                    <td class="v-en" data-en-reveal>${API.esc(w.en)}</td>
                    <td>${API.esc(w.category || "—")}</td>
                    <td>${API.esc(w.krokUnit || w.root || "—")}</td>
                    <td><button type="button" class="audio-btn" data-speak-text="${API.esc(w.pl)}">🔊</button></td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>`;
      }
    } else {
      const chCards = (data.challenges || []).map((ch) => `
        <div class="saved-item-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
              <span class="badge badge-gf">Her Daily 5</span>
              <span class="en-sub">${API.esc(ch.savedAt || "")}</span>
            </div>
            <h3 style="margin:0.4rem 0 0.2rem;">${API.esc(ch.title)}</h3>
            <div class="en-sub">${(ch.items || []).length} item(s): ${API.esc((ch.items || []).slice(0, 3).map((x) => x.pl).join(", "))}${(ch.items || []).length > 3 ? "…" : ""}</div>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-sm btn-primary" data-fh-play-ch="${API.esc(ch.id)}">▶ Play</button>
            <button type="button" class="btn btn-sm" data-fh-copy-ch="${API.esc(ch.id)}">Copy Link</button>
            <button type="button" class="btn btn-sm" data-fh-del-saved="${API.esc(ch.id)}" title="Remove">×</button>
          </div>
        </div>`).join("");

      const msCards = (data.mistakes || []).map((ms) => `
        <div class="saved-item-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
              <span class="badge badge-lesson10">Spot the Mistake</span>
              <span class="en-sub">${API.esc(ms.savedAt || "")}</span>
            </div>
            <h3 style="margin:0.4rem 0 0.2rem;">${API.esc(ms.title)}</h3>
            <div class="en-sub">${(ms.items || []).length} trap sentence(s)</div>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-sm btn-primary" data-fh-play-ms="${API.esc(ms.id)}">▶ Play</button>
            <button type="button" class="btn btn-sm" data-fh-copy-ms="${API.esc(ms.id)}">Copy Link</button>
            <button type="button" class="btn btn-sm" data-fh-del-saved="${API.esc(ms.id)}" title="Remove">×</button>
          </div>
        </div>`).join("");

      bodyHtml = savedTotal
        ? `<div class="saved-card-grid">${chCards}${msCards}</div>`
        : `<div class="card empty-state">No saved challenges or mistake sets yet. When she sends you a <strong>Her Daily 5</strong> or <strong>Spot the Mistake</strong> link, click <strong>★ Save to From Her</strong> to keep it here permanently!</div>`;
    }

    root.innerHTML = headerHtml + bodyHtml;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 8. EVENT DELEGATION FOR ALL 7 ACTIVITIES
  // ══════════════════════════════════════════════════════════════════════════
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "wb-cat-select") { wb.category = t.value; loadNewWordBuilder(); }
    if (t.id === "wb-mode-select") { wb.mode = t.value; renderWordBuilder(); }
    if (t.id === "dict-source-select") { dict.source = t.value; loadNewDictation(false); }
    if (t.id === "scr-scope-select") { scr.scope = t.value; loadNewScramble(); }
    if (t.id === "cs-select") { startCaseSprint(t.value); }
    if (t.id === "d5-play-mode") {
      d5.playMode = t.value;
      d5.playFlipped = false;
      renderDaily5();
    }
  });

  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "d5-title-input") d5.draftTitle = t.value;
    if (t.id === "sm-draft-title") sm.draftTitle = t.value;
    if (t.id === "sm-draft-sent") {
      sm.draftSentence = t.value;
      sm.draftWrongIdx = null;
      // Refresh only the preview tiles without losing cursor focus
      const words = sm.draftSentence.trim() ? sm.draftSentence.trim().split(/\s+/) : [];
      const bank = document.querySelector("#mistake-root .tile-bank");
      if (bank) {
        bank.innerHTML = words.map((w, i) =>
          `<button type="button" class="word-tile" data-sm-pick-wrong="${i}">${API.esc(w)}</button>`
        ).join("");
      } else if (words.length) {
        renderMistake();
        const inp = document.getElementById("sm-draft-sent");
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    }
    if (t.id === "journal-textarea") {
      jrn.text = t.value;
      updateJournalCardHighlights();
    }
  });

  document.addEventListener("submit", (e) => {
    const f = e.target;

    // Word-Builder type submit
    if (f.id === "wb-type-form") {
      e.preventDefault();
      gradeWordBuilder(document.getElementById("wb-type-input").value);
    }

    // Dictation submit
    if (f.id === "dict-form") {
      e.preventDefault();
      if (dict.answered || !dict.current) return;
      dict.userText = document.getElementById("dict-input").value.trim();
      dict.ok = cleanCompare(dict.userText) === cleanCompare(dict.current.pl);
      dict.answered = true;
      dict.total += 1;
      if (dict.ok) dict.right += 1;
      API.logStudyAction(1);
      renderDictation();
    }

    // Daily 5 Creator: Add item
    if (f.id === "d5-add-form") {
      e.preventDefault();
      const pl = document.getElementById("d5-add-pl").value.trim();
      const en = document.getElementById("d5-add-en").value.trim();
      if (!pl || !en || d5.draftItems.length >= 8) return;
      d5.draftItems.push({ pl, en });
      d5.shareUrl = "";
      renderDaily5();
    }

    // Daily 5 Play: Type answer
    if (f.id === "d5-type-form") {
      e.preventDefault();
      if (d5.playAnswered || !d5.active) return;
      const item = d5.active.items[d5.playIdx];
      d5.playInput = document.getElementById("d5-type-input").value.trim();
      const ok = cleanCompare(d5.playInput) === cleanCompare(item.pl);
      d5.playAnswered = true;
      if (ok) d5.playRight += 1;
      d5.playResults.push({ pl: item.pl, en: item.en, typed: d5.playInput, ok });
      API.logStudyAction(1);
      renderDaily5();
    }

    // Daily 5 Open pasted link/code
    if (f.id === "d5-open-form") {
      e.preventDefault();
      try {
        const data = decodePayload(document.getElementById("d5-paste-code").value);
        if (!data || !Array.isArray(data.i) || !data.i.length) throw new Error("Empty challenge");
        startDaily5Challenge(data.t || "Her Daily 5", data.i.map(([pl, en]) => ({ pl, en })));
        API.showToast("Challenge loaded!");
      } catch {
        API.showToast("Could not read that challenge link/code.");
      }
    }

    // Spot the Mistake Creator: Add sentence
    if (f.id === "sm-add-form") {
      e.preventDefault();
      const sent = sm.draftSentence.trim();
      const fix = document.getElementById("sm-draft-fix").value.trim();
      const en = document.getElementById("sm-draft-en").value.trim();
      const explain = document.getElementById("sm-draft-exp").value.trim();
      if (!sent || sm.draftWrongIdx === null || !fix) {
        API.showToast("Enter a sentence, tap the wrong word, and provide the fix.");
        return;
      }
      sm.draftItems.push({ sentence: sent, wrongIndex: sm.draftWrongIdx, fix, en, explain });
      sm.draftSentence = "";
      sm.draftWrongIdx = null;
      sm.shareUrl = "";
      renderMistake();
    }

    // Spot the Mistake Play: Check fix
    if (f.id === "sm-fix-form") {
      e.preventDefault();
      if (sm.checked || sm.selectedWordIdx === null) return;
      const item = sm.items[sm.idx];
      sm.userFix = document.getElementById("sm-fix-input").value.trim();
      const rightSpot = sm.selectedWordIdx === item.wrongIndex;
      const rightFix = cleanCompare(sm.userFix) === cleanCompare(item.fix);
      sm.ok = rightSpot && rightFix;
      sm.checked = true;
      if (sm.ok) sm.right += 1;
      API.logStudyAction(1);
      renderMistake();
    }

    // Spot the Mistake Open pasted link/code
    if (f.id === "sm-open-form") {
      e.preventDefault();
      try {
        const data = decodePayload(document.getElementById("sm-paste-code").value);
        if (!data || !Array.isArray(data.i) || !data.i.length) throw new Error("Empty set");
        const parsed = data.i.map(([sentence, wrongIndex, fix, en, explain]) => ({
          sentence, wrongIndex, fix, en: en || "", explain: explain || ""
        }));
        loadCustomMistakes(data.t || "Teacher Mistake Challenge", parsed);
        API.showToast("Mistake set loaded!");
      } catch {
        API.showToast("Could not read that mistake link/code.");
      }
    }
  });

  document.addEventListener("click", (e) => {
    const t = e.target;

    // ── Word-Builder clicks ──
    const wbChoice = t.closest("[data-wb-choice]");
    if (wbChoice) { gradeWordBuilder(wbChoice.dataset.wbChoice); return; }
    if (t.id === "wb-new-btn" || t.id === "wb-next-inline") { loadNewWordBuilder(); return; }
    if (t.id === "wb-reset-btn") { wb.right = 0; wb.total = 0; wb.streak = 0; renderWordBuilder(); return; }

    // ── Dictation clicks ──
    if (t.id === "dict-new-btn" || t.id === "dict-next-inline") { loadNewDictation(true); return; }
    if (t.id === "dict-reset-btn") { dict.right = 0; dict.total = 0; renderDictation(); return; }
    if (t.id === "dict-hint-btn") { dict.showHint = !dict.showHint; renderDictation(); return; }
    if (t.id === "dict-reveal-btn" && dict.current && !dict.answered) {
      dict.userText = document.getElementById("dict-input")?.value.trim() || "";
      dict.answered = true;
      dict.ok = false;
      dict.total += 1;
      renderDictation();
      return;
    }

    // ── Scramble clicks ──
    const scrAdd = t.closest("[data-scr-add]");
    if (scrAdd && !scr.checked) {
      const id = Number(scrAdd.dataset.scrAdd);
      const tile = scr.bank.find((b) => b.id === id);
      if (tile && !tile.used) {
        tile.used = true;
        scr.built.push(id);
        renderScramble();
      }
      return;
    }
    const scrRem = t.closest("[data-scr-remove]");
    if (scrRem && !scr.checked) {
      const id = Number(scrRem.dataset.scrRemove);
      const tile = scr.bank.find((b) => b.id === id);
      if (tile) tile.used = false;
      scr.built = scr.built.filter((x) => x !== id);
      renderScramble();
      return;
    }
    if (t.id === "scr-clear-btn" && !scr.checked) {
      scr.bank.forEach((b) => { b.used = false; });
      scr.built = [];
      renderScramble();
      return;
    }
    if (t.id === "scr-hint-btn" && scr.current && !scr.checked) {
      const nextWord = scr.current.words[scr.built.length];
      if (nextWord) {
        const match = scr.bank.find((b) => !b.used && b.word === nextWord);
        if (match) {
          match.used = true;
          scr.built.push(match.id);
          renderScramble();
        }
      }
      return;
    }
    if (t.id === "scr-check-btn" && scr.current && !scr.checked) {
      const builtText = scr.built.map((id) => scr.bank.find((b) => b.id === id).word).join(" ");
      scr.ok = cleanCompare(builtText) === cleanCompare(scr.current.pl);
      scr.checked = true;
      scr.total += 1;
      if (scr.ok) scr.right += 1;
      API.logStudyAction(1);
      renderScramble();
      return;
    }
    if (t.id === "scr-new-btn" || t.id === "scr-next-inline") { loadNewScramble(); return; }
    if (t.id === "scr-reset-btn") { scr.right = 0; scr.total = 0; renderScramble(); return; }

    // ── Case Sprints clicks ──
    const csOpt = t.closest("[data-cs-opt]");
    if (csOpt && cs.picked === null && !cs.finished) {
      const picked = Number(csOpt.dataset.csOpt);
      cs.picked = picked;
      if (picked === cs.items[cs.idx].answer) cs.right += 1;
      API.logStudyAction(1);
      renderCaseSprints();
      return;
    }
    if (t.id === "cs-next-btn") {
      if (cs.idx + 1 < cs.items.length) {
        cs.idx += 1;
        cs.picked = null;
      } else {
        cs.finished = true;
      }
      renderCaseSprints();
      return;
    }
    if (t.id === "cs-start-btn" || t.id === "cs-again-btn") { startCaseSprint(cs.selectedId); return; }
    if (t.id === "cs-mix-btn") { startCaseSprint("mix"); return; }

    // ── Her Daily 5 clicks ──
    if (t.id === "d5-pick-word" && d5.draftItems.length < 8) {
      const v = API.getData().vocab;
      const pick = v[Math.floor(Math.random() * v.length)];
      if (pick) { d5.draftItems.push({ pl: pick.pl, en: pick.en }); d5.shareUrl = ""; renderDaily5(); }
      return;
    }
    if (t.id === "d5-pick-sent" && d5.draftItems.length < 8) {
      const allS = [];
      API.getData().lessons.forEach((l) => l.sentences.forEach((s) => allS.push(s)));
      const pick = allS[Math.floor(Math.random() * allS.length)];
      if (pick) {
        d5.draftItems.push({ pl: API.cleanPolishForTTS(pick.pl).split("—")[0].trim(), en: pick.en.split("—")[0].trim() });
        d5.shareUrl = "";
        renderDaily5();
      }
      return;
    }
    if (t.id === "d5-fill-5") {
      const picks = API.shuffle(API.getData().vocab).slice(0, 5);
      d5.draftItems = picks.map((p) => ({ pl: p.pl, en: p.en }));
      d5.shareUrl = "";
      renderDaily5();
      return;
    }
    const d5Del = t.closest("[data-d5-del]");
    if (d5Del) {
      d5.draftItems.splice(Number(d5Del.dataset.d5Del), 1);
      d5.shareUrl = "";
      renderDaily5();
      return;
    }
    if (t.id === "d5-clear-draft-btn") { d5.draftItems = []; d5.shareUrl = ""; renderDaily5(); return; }
    if (t.id === "d5-make-link-btn" && d5.draftItems.length) {
      const payload = { t: d5.draftTitle.trim() || "Her Daily 5", i: d5.draftItems.map((x) => [x.pl, x.en]) };
      d5.shareUrl = buildShareUrl("challenge", payload);
      renderDaily5();
      API.copyText(d5.shareUrl, "Challenge link copied! Send it to your partner.");
      return;
    }
    if (t.id === "d5-copy-url-btn" && d5.shareUrl) { API.copyText(d5.shareUrl, "Challenge link copied!"); return; }
    if (t.id === "d5-preview-btn" && d5.draftItems.length) { startDaily5Challenge(d5.draftTitle, d5.draftItems); return; }
    if (t.id === "d5-exit-play-btn") { d5.active = null; API.updateHash("#daily5"); renderDaily5(); return; }
    if (t.id === "d5-replay-btn" && d5.active) { startDaily5Challenge(d5.active.title, d5.active.items); return; }
    if (t.id === "d5-next-btn" && d5.active) {
      d5.playIdx += 1;
      d5.playAnswered = false;
      d5.playFlipped = false;
      d5.playInput = "";
      renderDaily5();
      return;
    }
    if (t.id === "d5-flip-btn") { d5.playFlipped = true; renderDaily5(); return; }
    if ((t.id === "d5-self-hit" || t.id === "d5-self-miss") && d5.active) {
      const ok = t.id === "d5-self-hit";
      const item = d5.active.items[d5.playIdx];
      if (ok) d5.playRight += 1;
      d5.playResults.push({ pl: item.pl, en: item.en, ok });
      d5.playIdx += 1;
      d5.playFlipped = false;
      API.logStudyAction(1);
      renderDaily5();
      return;
    }
    if (t.id === "d5-copy-result-btn" && d5.active) {
      const total = d5.active.items.length;
      const lines = [`${d5.active.title}: ${d5.playRight}/${total} (${Math.round((d5.playRight / total) * 100)}%)`];
      d5.playResults.forEach((r, i) => lines.push(`${i + 1}. ${r.ok ? "✓" : "✗"} ${r.pl}`));
      API.copyText(lines.join("\n"), "Score summary copied!");
      return;
    }

    // ── Spot the Mistake clicks ──
    if (t.id === "sm-tab-play") { sm.view = "play"; renderMistake(); return; }
    if (t.id === "sm-tab-create") { sm.view = "create"; renderMistake(); return; }
    if (t.id === "sm-load-builtin") { loadBuiltInMistakes(); API.showToast("Loaded 8 built-in A2 sentences."); return; }
    const smTap = t.closest("[data-sm-tap]");
    if (smTap && !sm.checked) {
      sm.selectedWordIdx = Number(smTap.dataset.smTap);
      sm.userFix = "";
      renderMistake();
      return;
    }
    if (t.id === "sm-next-btn") {
      sm.idx += 1;
      sm.selectedWordIdx = null;
      sm.checked = false;
      sm.ok = false;
      sm.userFix = "";
      renderMistake();
      return;
    }
    if (t.id === "sm-replay-btn") {
      sm.idx = 0; sm.right = 0; sm.selectedWordIdx = null; sm.checked = false; sm.userFix = "";
      renderMistake();
      return;
    }
    if (t.id === "sm-copy-result-btn") {
      const pct = Math.round((sm.right / sm.items.length) * 100);
      API.copyText(`Spot the Mistake (${sm.title}): ${sm.right}/${sm.items.length} (${pct}%)`, "Result copied!");
      return;
    }
    const smPickWrong = t.closest("[data-sm-pick-wrong]");
    if (smPickWrong) {
      sm.draftWrongIdx = Number(smPickWrong.dataset.smPickWrong);
      renderMistake();
      return;
    }
    const smDel = t.closest("[data-sm-del]");
    if (smDel) {
      sm.draftItems.splice(Number(smDel.dataset.smDel), 1);
      sm.shareUrl = "";
      renderMistake();
      return;
    }
    if (t.id === "sm-clear-draft-btn") { sm.draftItems = []; sm.shareUrl = ""; renderMistake(); return; }
    if (t.id === "sm-make-link-btn" && sm.draftItems.length) {
      const payload = {
        t: sm.draftTitle.trim() || "Spot the Mistake",
        i: sm.draftItems.map((x) => [x.sentence, x.wrongIndex, x.fix, x.en || "", x.explain || ""])
      };
      sm.shareUrl = buildShareUrl("mistake", payload);
      renderMistake();
      API.copyText(sm.shareUrl, "Mistake challenge link copied!");
      return;
    }
    if (t.id === "sm-copy-url-btn" && sm.shareUrl) { API.copyText(sm.shareUrl, "Link copied!"); return; }
    if (t.id === "sm-preview-btn" && sm.draftItems.length) { loadCustomMistakes(sm.draftTitle, sm.draftItems); return; }

    // ── Save to From Her buttons (Daily 5 & Spot the Mistake) ──
    if (t.id === "d5-save-active-btn" && d5.active) {
      API.saveFromHerChallenge(d5.active.title, d5.active.items);
      return;
    }
    if (t.id === "d5-save-draft-btn" && d5.draftItems.length) {
      API.saveFromHerChallenge(d5.draftTitle, d5.draftItems);
      return;
    }
    if (t.id === "sm-save-active-btn" && sm.items.length) {
      API.saveFromHerMistake(sm.title, sm.items);
      return;
    }
    if (t.id === "sm-save-draft-btn" && sm.draftItems.length) {
      API.saveFromHerMistake(sm.draftTitle, sm.draftItems);
      return;
    }

    // ── Together -> From Her Space clicks ──
    if (t.id === "fh-open-builder-btn") {
      const toggle = document.getElementById("gf-mode-toggle");
      if (toggle && !toggle.checked) {
        toggle.checked = true;
        toggle.dispatchEvent(new Event("change"));
      }
      API.switchSection("builder", null, true);
      return;
    }
    const fhViewBtn = t.closest("[data-fh-view]");
    if (fhViewBtn) {
      fh.view = fhViewBtn.dataset.fhView;
      renderFromHer();
      return;
    }
    const fhLessonBtn = t.closest("[data-fh-lesson]");
    if (fhLessonBtn) {
      API.stopAudio();
      fh.activeLessonId = fhLessonBtn.dataset.fhLesson;
      renderFromHer();
      return;
    }
    if (t.id === "fh-play-lesson-btn") {
      const lessons = API.getData().fromHer?.lessons || [];
      const active = lessons.find((l) => l.id === fh.activeLessonId);
      if (active) {
        API.startLessonShadowing(active, active.sentences.map((s, idx) => ({ s, idx })));
        t.textContent = API.isShadowing() ? "■ Stop" : "▶ Play Lesson";
      }
      return;
    }
    if (t.id === "fh-cards-lesson-btn") {
      const lessons = API.getData().fromHer?.lessons || [];
      const active = lessons.find((l) => l.id === fh.activeLessonId);
      if (active && active.sentences.length) {
        const deck = active.sentences.map((s) => ({ pl: s.pl, en: s.en, category: active.title, source: "gf" }));
        API.launchCards(deck, active.title);
      }
      return;
    }
    if (t.id === "fh-copy-lesson-btn") {
      const lessons = API.getData().fromHer?.lessons || [];
      const active = lessons.find((l) => l.id === fh.activeLessonId);
      if (active) {
        const lines = [`From Her — ${active.title} (${active.englishTitle || ""})`, ""];
        active.sentences.forEach((s, i) => lines.push(`${i + 1}. ${s.pl} — ${s.en}`));
        API.copyText(lines.join("\n"), `Copied ${active.sentences.length} items!`);
      }
      return;
    }
    if (t.id === "fh-cards-words-btn") {
      const words = API.getData().fromHer?.words || [];
      API.launchCards(words, "Her Words");
      return;
    }
    const playCh = t.closest("[data-fh-play-ch]");
    if (playCh) {
      const ch = (API.getData().fromHer?.challenges || []).find((x) => x.id === playCh.dataset.fhPlayCh);
      if (ch) {
        API.switchSection("together", "daily5", true);
        startDaily5Challenge(ch.title, ch.items);
      }
      return;
    }
    const copyCh = t.closest("[data-fh-copy-ch]");
    if (copyCh) {
      const ch = (API.getData().fromHer?.challenges || []).find((x) => x.id === copyCh.dataset.fhCopyCh);
      if (ch) {
        const url = buildShareUrl("challenge", { t: ch.title, i: ch.items.map((x) => [x.pl, x.en]) });
        API.copyText(url, "Challenge link copied!");
      }
      return;
    }
    const playMs = t.closest("[data-fh-play-ms]");
    if (playMs) {
      const ms = (API.getData().fromHer?.mistakes || []).find((x) => x.id === playMs.dataset.fhPlayMs);
      if (ms) {
        API.switchSection("together", "mistake", true);
        loadCustomMistakes(ms.title, ms.items);
      }
      return;
    }
    const copyMs = t.closest("[data-fh-copy-ms]");
    if (copyMs) {
      const ms = (API.getData().fromHer?.mistakes || []).find((x) => x.id === copyMs.dataset.fhCopyMs);
      if (ms) {
        const url = buildShareUrl("mistake", { t: ms.title, i: ms.items.map((x) => [x.sentence, x.wrongIndex, x.fix, x.en || "", x.explain || ""]) });
        API.copyText(url, "Mistake challenge link copied!");
      }
      return;
    }
    const delSaved = t.closest("[data-fh-del-saved]");
    if (delSaved) {
      API.deleteFromHerSaved(delSaved.dataset.fhDelSaved);
      return;
    }

    // ── 3-Sentence Journal clicks ──
    if (t.id === "jrn-deal-btn") { dealJournalWords(); return; }
    const jrnReroll = t.closest("[data-jrn-reroll]");
    if (jrnReroll) {
      const idx = Number(jrnReroll.dataset.jrnReroll);
      const exclude = new Set(jrn.words.map((w) => API.wordKey(w)));
      jrn.words[idx] = pickJournalWord(exclude);
      renderJournal();
      return;
    }
    if (t.id === "jrn-speak-btn") {
      if (!jrn.text.trim()) { API.showToast("Write something in Polish first!"); return; }
      API.speakTTS(jrn.text);
      return;
    }
    if (t.id === "jrn-clear-btn") { jrn.text = ""; renderJournal(); return; }
    if (t.id === "jrn-copy-btn") {
      if (!jrn.text.trim()) { API.showToast("Write your 3 sentences first!"); return; }
      const formatted = `🇵🇱 3-Sentence Journal (${API.localDateStr()})\nWords: ${jrn.words.map((w) => w.pl).join(", ")}\n\n${jrn.text.trim()}`;
      API.copyText(formatted, "Journal entry copied — ready to send!");
      return;
    }
    if (t.id === "jrn-save-btn") {
      const clean = jrn.text.trim();
      if (!clean) { API.showToast("Write at least one Polish sentence first!"); return; }
      const store = API.getStore();
      store.journalEntries = store.journalEntries || [];
      store.journalEntries.push({
        date: API.localDateStr(),
        words: jrn.words.map((w) => w.pl),
        text: clean
      });
      jrn.text = "";
      API.logStudyAction(2);
      dealJournalWords();
      API.showToast("Journal saved! (+2 daily goal)");
      return;
    }
    const jrnCopyIdx = t.closest("[data-jrn-copy-idx]");
    if (jrnCopyIdx) {
      const en = (API.getStore().journalEntries || [])[Number(jrnCopyIdx.dataset.jrnCopyIdx)];
      if (en) {
        API.copyText(`🇵🇱 Journal (${en.date})\nWords: ${(en.words || []).join(", ")}\n\n${en.text}`, "Copied saved entry!");
      }
      return;
    }
    const jrnDelIdx = t.closest("[data-jrn-del-idx]");
    if (jrnDelIdx) {
      const store = API.getStore();
      store.journalEntries.splice(Number(jrnDelIdx.dataset.jrnDelIdx), 1);
      API.saveStore();
      renderJournal();
      return;
    }
  });

  // ══════════════════════════════════════════════════════════════════════════
  // 9. REGISTER SUBTAB HOOKS & SHAREABLE LINK HASH ROUTING
  // ══════════════════════════════════════════════════════════════════════════
  API.onSubtab("wordbuilder", () => { if (!wb.current) loadNewWordBuilder(); else renderWordBuilder(); });
  API.onSubtab("dictation", () => { if (!dict.current) loadNewDictation(false); else renderDictation(); });
  API.onSubtab("scramble", () => { if (!scr.current) loadNewScramble(); else renderScramble(); });
  API.onSubtab("cases", () => { if (!cs.items.length) startCaseSprint(cs.selectedId); else renderCaseSprints(); });
  API.onSubtab("fromher", () => renderFromHer());
  API.onSubtab("daily5", () => renderDaily5());
  API.onSubtab("mistake", () => { if (!sm.items.length && sm.view === "play") loadBuiltInMistakes(); else renderMistake(); });
  API.onSubtab("journal", () => renderJournal());

  API.onHash((rawHash) => {
    if (rawHash.startsWith("challenge=")) {
      try {
        const data = decodePayload(rawHash.slice(10));
        if (data && Array.isArray(data.i) && data.i.length) {
          API.switchSection("together", "daily5", false);
          startDaily5Challenge(data.t || "Her Daily 5", data.i.map(([pl, en]) => ({ pl, en })));
          API.showToast(`Loaded shared challenge: ${data.t || "Her Daily 5"}`);
          return true;
        }
      } catch {
        API.showToast("Invalid challenge link.");
      }
    }
    if (rawHash.startsWith("mistake=")) {
      try {
        const data = decodePayload(rawHash.slice(8));
        if (data && Array.isArray(data.i) && data.i.length) {
          const parsed = data.i.map(([sentence, wrongIndex, fix, en, explain]) => ({
            sentence, wrongIndex, fix, en: en || "", explain: explain || ""
          }));
          API.switchSection("together", "mistake", false);
          loadCustomMistakes(data.t || "Teacher Mistake Challenge", parsed);
          API.showToast(`Loaded mistake set: ${data.t || "Spot the Mistake"}`);
          return true;
        }
      } catch {
        API.showToast("Invalid mistake link.");
      }
    }
    return false;
  });

  API.onRefresh(() => {
    if (document.getElementById("fromher-root")?.innerHTML) renderFromHer();
    if (document.getElementById("scramble-root")?.innerHTML) renderScramble();
    if (document.getElementById("wordbuilder-root")?.innerHTML) renderWordBuilder();
  });

  // Re-run hash routing once now that #challenge= and #mistake= handlers are registered
  API.applyHashRoute();
})();
