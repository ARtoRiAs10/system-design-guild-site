import { ALL_MODULES, ALL_LESSONS, ALL_CASES, FLASHCARDS, MOCK_PROMPTS, FIND_LESSON, FIND_MODULE, FIND_CASE } from './data/index.js'
import { REAL_WORLD } from './data/realworld.js'
import * as E from './engine.js'
import { CAPACITY_PRESETS, qps, readWrite, storagePerDay, storageOverYears, bandwidthMbps, cacheMemoryGB, serversNeeded, formatNumber, formatBytesGB } from './capacity.js'
import { createSystemsDefender } from './arcade.js'

const STORE_KEY = 'sdg.state.v1'
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

let memoryStore = null
function storageGet() {
  try { return localStorage.getItem(STORE_KEY) } catch { return memoryStore }
}
function storageSet(v) {
  try { localStorage.setItem(STORE_KEY, v) } catch { memoryStore = v }
}
function loadState() {
  const raw = storageGet()
  if (!raw) return E.createState()
  try { return E.importState(raw) } catch { return E.createState() }
}
let state = loadState()
let cleanupFn = null
let toastTimer = null
function save() { storageSet(E.exportState(state)) }

const NAV = [
  { group: 'Learn', items: [
    { href: '#/dashboard', label: 'Dashboard', icon: '◈' },
    { href: '#/learn', label: 'Curriculum', icon: '📚' },
    { href: '#/cases', label: 'Case Studies', icon: '🏗️' },
    { href: '#/practice', label: 'Practice Quiz', icon: '🎯' },
    { href: '#/cards', label: 'Flashcards', icon: '🃏' },
  ] },
  { group: 'Drills', items: [
    { href: '#/mock', label: 'Mock Interview', icon: '⏱️' },
    { href: '#/capacity', label: 'Capacity Lab', icon: '🧮' },
    { href: '#/arcade', label: 'Systems Defender', icon: '🕹️' },
    { href: '#/progress', label: 'Progress', icon: '📈' },
  ] },
]
const BOTTOM = [
  { href: '#/dashboard', label: 'Home', icon: '◈' },
  { href: '#/learn', label: 'Learn', icon: '📚' },
  { href: '#/practice', label: 'Practice', icon: '🎯' },
  { href: '#/arcade', label: 'Arcade', icon: '🕹️' },
  { href: '#/progress', label: 'Progress', icon: '📈' },
]

function toast(msg) {
  const t = $('#toast')
  t.textContent = msg
  t.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200)
}
function award(amount, label = '') {
  E.addXp(state, amount)
  save()
  updateChrome()
  if (amount > 0) toast(`+${amount} XP${label ? ' · ' + label : ''}`)
}
function updateChrome() {
  const lv = E.levelForXp(state.xp)
  const overall = E.overallProgress(state, ALL_MODULES)
  $('#hudLevelText').textContent = `Lv ${lv.index} · ${lv.title}`
  $('#hudXpText').textContent = `${state.xp} XP`
  $('#hudStreakText').textContent = `${state.streak || 0}d`
  $('#sidePct').textContent = `${overall.percent}%`
  $('#sideBar').style.width = `${overall.percent}%`
  const hash = location.hash || '#/dashboard'
  $$('.side-nav a, .bottom-nav a').forEach((a) => a.classList.toggle('active', hash === a.getAttribute('href') || (a.getAttribute('href') !== '#/dashboard' && hash.startsWith(a.getAttribute('href')))))
}
function buildNav() {
  $('#sideNav').innerHTML = NAV.map((g) => `<div class="sep">${g.group}</div>` + g.items.map((i) => `<a href="${i.href}"><span class="ic">${i.icon}</span>${i.label}</a>`).join('')).join('')
  $('#bottomNav').innerHTML = BOTTOM.map((i) => `<a href="${i.href}"><span class="ic">${i.icon}</span>${i.label}</a>`).join('')
}
function applyTheme() {
  const theme = state.settings?.theme || 'light'
  if (theme === 'dark' || theme === 'light') document.documentElement.setAttribute('data-theme', theme)
  else document.documentElement.removeAttribute('data-theme')
}
function ring(score, size = 34) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, score)) / 100)
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="bg" cx="${size / 2}" cy="${size / 2}" r="${r}"/><circle class="fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>`
}
function moduleCard(m) {
  const mast = E.moduleMastery(state, m)
  const mins = m.lessons.reduce((n, l) => n + l.minutes, 0)
  return `<article class="card hover mod-card" data-go="#/module/${m.id}" tabindex="0" role="button">
    <div class="top"><span class="mod-ico">${m.icon}</span>${ring(mast.score)}</div>
    <span class="tag muted">${m.level} · ${m.lessons.length} lessons · ${mins} min</span>
    <h3>${esc(m.title)}</h3>
    <p class="tagline">${esc(m.tagline)}</p>
    <div class="meta-row"><span>${mast.done}/${mast.total} lessons${mast.accuracy ? ` · ${Math.round(mast.accuracy * 100)}% quiz` : ''}</span><span style="color:var(--accent)">${mast.complete ? 'Complete ✓' : 'Open →'}</span></div>
  </article>`
}
function lessonRow(l, m, idx) {
  const done = Boolean(state.completedLessons[l.id])
  return `<div class="lesson-row ${done ? 'done' : ''}" data-go="#/lesson/${l.id}" tabindex="0" role="button">
    <span class="lesson-num">${done ? '✓' : idx + 1}</span>
    <span class="lt"><b>${esc(l.title)}</b><span>${esc(l.oneLiner)}</span></span>
    <span class="tag muted">${l.minutes} min</span>
  </div>`
}

/* ---------------- Dashboard ---------------- */
function viewDashboard(root) {
  const lv = E.levelForXp(state.xp)
  const overall = E.overallProgress(state, ALL_MODULES)
  const nextLesson = ALL_LESSONS.find((l) => !state.completedLessons[l.id]) || ALL_LESSONS[0]
  const quests = E.dailyQuests(state)
  root.innerHTML = `
    <section class="mast">
      <div class="kicker">System Design Guild</div>
      <h1>Think in systems. Design with confidence.</h1>
      <p class="dek">A complete path from requirements and estimation to consensus, multi-region reliability and staff-level design reviews — <b>${ALL_LESSONS.length} lessons</b>, <b>${ALL_CASES.length} production case studies</b>, quizzes, mocks and hands-on labs.</p>
      <div class="mast-actions">
        <a class="btn primary" href="#/lesson/${nextLesson.id}">Continue learning →</a>
        <a class="btn" href="#/cases">Browse case studies</a>
        <a class="btn" href="#/mock">Start a timed mock</a>
      </div>
      <dl class="ticker">
        <div><dt>Level</dt><dd>${lv.index} <span style="font-family:var(--sans);font-size:13px;color:var(--muted)">· ${lv.title}</span></dd></div>
        <div><dt>XP</dt><dd>${state.xp}</dd></div>
        <div><dt>Streak</dt><dd>${state.streak || 0} days</dd></div>
        <div><dt>Curriculum</dt><dd>${overall.percent}%</dd></div>
      </dl>
    </section>
    <div class="grid g2" style="align-items:start">
      <div>
        <div class="sec-head"><h2>Today's quests</h2><span class="tag">${quests.filter((q) => q.done && !q.claimed).length} ready to claim</span></div>
        <div class="quests">
          ${quests.map((q) => `<div class="quest ${q.done ? 'done' : ''}">
            <div class="qtitle">${q.done ? '✅' : '◻'} ${esc(q.label)}</div>
            <button class="btn sm ${q.done && !q.claimed ? 'primary' : ''}" data-claim="${q.id}" ${!q.done || q.claimed ? 'disabled' : ''}>${q.claimed ? 'Claimed' : q.done ? 'Claim +50 XP' : 'In progress'}</button>
            <div class="qmeta"><div class="bar"><i style="width:${Math.round((q.value / q.target) * 100)}%"></i></div><span>${q.value}/${q.target} ${q.unit}</span></div>
          </div>`).join('')}
        </div>
        <div class="sec-head"><h2>Continue where you left off</h2><a href="#/learn">All modules →</a></div>
        <div class="card hover" data-go="#/lesson/${nextLesson.id}" role="button" tabindex="0" style="cursor:pointer">
          <div class="meta-row"><span class="tag">${esc(nextLesson.moduleTitle)}</span><span>${nextLesson.minutes} min</span></div>
          <h3 style="margin-top:10px">${esc(nextLesson.title)}</h3>
          <p>${esc(nextLesson.oneLiner)}</p>
          <div class="mast-actions" style="margin-top:14px"><span class="btn sm primary">Open lesson →</span></div>
        </div>
      </div>
      <div>
        <div class="sec-head"><h2>Quick drills</h2></div>
        <div class="grid" style="gap:12px">
          <a class="card hover" href="#/practice"><h3>🎯 Adaptive quiz practice</h3><p>${ALL_LESSONS.reduce((n, l) => n + l.quiz.length, 0)} checkpoint questions with instant explanations and combo XP.</p></a>
          <a class="card hover" href="#/capacity"><h3>🧮 Capacity estimation lab</h3><p>Compute QPS, storage, bandwidth, cache and servers for real interview scenarios.</p></a>
          <a class="card hover" href="#/arcade"><h3>🕹️ Systems Defender arcade</h3><p>Shoot SPOFs, hot keys and cascading failures. Convert score into XP.</p></a>
          <a class="card hover" href="#/cards"><h3>🃏 Spaced-repetition flashcards</h3><p>${FLASHCARDS.length} cards with SM-2 style scheduling for long-term recall.</p></a>
        </div>
      </div>
    </div>
    <div class="sec-head"><h2>Curriculum · 10 modules</h2><a href="#/learn">Open curriculum →</a></div>
    <div class="mod-grid">${ALL_MODULES.map(moduleCard).join('')}</div>`
  $$('[data-claim]', root).forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation()
    if (E.claimQuest(state, b.dataset.claim)) { save(); updateChrome(); toast('+50 XP · Quest claimed!'); viewDashboard(root) }
  }))
}

/* ---------------- Learn / Module ---------------- */
function viewLearn(root) {
  root.innerHTML = `
    <section class="mast"><div class="kicker">Curriculum</div><h1>Learn system design, end to end.</h1>
      <p class="dek">Ten modules take you from first principles to staff-level architecture. Each lesson has mental models, tradeoff tables, pitfalls, an interview lens and a checkpoint quiz.</p></section>
    <div class="mod-grid">${ALL_MODULES.map(moduleCard).join('')}</div>`
}
function viewModule(root, id) {
  const m = FIND_MODULE(id)
  if (!m) return notFound(root)
  const mast = E.moduleMastery(state, m)
  root.innerHTML = `
    <nav class="meta-row" style="margin-bottom:14px"><a href="#/learn" style="color:var(--accent)">← Curriculum</a><span>${m.level}</span></nav>
    <section class="mast"><div class="kicker">${esc(m.icon)} ${esc(m.level)} module</div><h1>${esc(m.title)}</h1><p class="dek">${esc(m.tagline)}</p>
      <div class="meta-row" style="margin-top:16px;max-width:420px"><span>${mast.done}/${mast.total} lessons · ${Math.round(mast.score)}% mastery</span><span>${mast.accuracy ? Math.round(mast.accuracy * 100) + '% quiz accuracy' : 'No quiz attempts yet'}</span></div>
    </section>
    <div class="lesson-list">${m.lessons.map((l, i) => lessonRow(l, m, i)).join('')}</div>
    <div class="mast-actions"><a class="btn primary" href="#/lesson/${m.lessons.find((l) => !state.completedLessons[l.id])?.id || m.lessons[0].id}">Start module →</a><a class="btn" href="#/cases">Related case studies</a></div>`
}

/* ---------------- Lesson ---------------- */
function viewLesson(root, id) {
  const l = FIND_LESSON(id)
  if (!l) return notFound(root)
  const m = FIND_MODULE(l.moduleId)
  const idx = m.lessons.findIndex((x) => x.id === l.id)
  const prev = m.lessons[idx - 1], next = m.lessons[idx + 1]
  const done = Boolean(state.completedLessons[l.id])
  root.innerHTML = `
    <div class="lesson-layout">
      <article class="reading">
        <nav class="meta-row" style="margin-bottom:14px"><a href="#/module/${m.id}" style="color:var(--accent)">← ${esc(m.title)}</a><span>Lesson ${idx + 1} of ${m.lessons.length} · ${l.minutes} min</span></nav>
        <div class="kicker">${esc(l.moduleTitle)}</div>
        <h1 style="font-size:clamp(1.9rem,3.8vw,2.8rem)">${esc(l.title)}</h1>
        <p class="one">${esc(l.oneLiner)}</p>
        <ul class="objectives">${l.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
        ${l.sections.map((s) => `<section><h2>${esc(s.h)}</h2>${s.body.map((p) => `<p>${esc(p)}</p>`).join('')}</section>`).join('')}
        <section><h2>Tradeoff table</h2>
          <div class="tbl-wrap"><table class="tbl"><thead><tr>${l.tradeoffs.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${l.tradeoffs.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        </section>
        <div class="callout"><b>Pitfalls to avoid</b><ul style="margin:6px 0 0;padding-left:1.1em">${l.pitfalls.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
        <div class="callout" style="background:var(--accent-soft);border-color:color-mix(in srgb,var(--accent) 30%,transparent)"><b>Interview lens</b><p style="margin:6px 0 0">${esc(l.interviewLens)}</p></div>
        ${REAL_WORLD[l.id] ? `<section class="realworld"><h2>🌍 Where this is used in the real world</h2>
          <ul class="rw-list">${REAL_WORLD[l.id].usedIn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          ${REAL_WORLD[l.id].scenario ? `<div class="scenario"><div class="meta-row" style="margin-bottom:6px"><span class="tag amber">Whiteboard drill</span></div><h3>${esc(REAL_WORLD[l.id].scenario.title)}</h3><p><b>Prompt:</b> ${esc(REAL_WORLD[l.id].scenario.prompt)}</p><details><summary>Show model approach</summary><p style="margin-top:8px">${esc(REAL_WORLD[l.id].scenario.approach)}</p></details></div>` : ''}
          <h3 class="rw-h">Real interview questions on this concept</h3>
          <div class="qa-list">${REAL_WORLD[l.id].interview.map((qa) => `<div class="qa-card"><div class="qtext">“${esc(qa.q)}”</div><div class="meta-row" style="justify-content:flex-start;margin-bottom:7px"><span class="tag violet">${esc(qa.context)}</span></div><details><summary>How to answer</summary><p>${esc(qa.answer)}</p></details></div>`).join('')}</div>
        </section>` : ''}
        <div class="takeaways"><h3>Key takeaways</h3><ul>${l.takeaways.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
        <div class="quiz-box" data-quiz>
          <h3>✅ Checkpoint quiz</h3>
          ${l.quiz.map((q, qi) => `<div class="quiz-q" data-q="${qi}">
            <div class="qtext">${qi + 1}. ${esc(q.q)}</div>
            <div class="opts">${q.options.map((o, oi) => `<button class="opt" type="button" data-opt="${oi}">${String.fromCharCode(65 + oi)}. ${esc(o)}</button>`).join('')}</div>
            <div class="explain" hidden></div>
          </div>`).join('')}
        </div>
        <div class="mast-actions" style="margin-bottom:26px">
          <button class="btn primary" id="completeLesson" ${done ? 'disabled' : ''}>${done ? '✓ Lesson completed' : 'Mark lesson complete (+40 XP)'}</button>
          ${prev ? `<a class="btn" href="#/lesson/${prev.id}">← Previous</a>` : ''}
          ${next ? `<a class="btn" href="#/lesson/${next.id}">Next lesson →</a>` : `<a class="btn" href="#/practice">Practice this module →</a>`}
        </div>
      </article>
      <aside class="aside-sticky">
        <div class="card"><h3 style="font-size:1rem">${esc(m.icon)} ${esc(m.title)}</h3>
          <div class="lesson-list" style="border:0;border-radius:0;background:transparent">
            ${m.lessons.map((x, i) => `<div class="lesson-row ${state.completedLessons[x.id] ? 'done' : ''}" style="padding:9px 4px;gap:9px" data-go="#/lesson/${x.id}"><span class="lesson-num" style="width:24px;height:24px;font-size:10px">${state.completedLessons[x.id] ? '✓' : i + 1}</span><span class="lt"><b style="font-size:.92rem">${esc(x.title)}</b></span></div>`).join('')}
          </div>
        </div>
        <div class="card"><h3 style="font-size:1rem">Your progress</h3><div class="meta-row"><span>Completed lessons</span><b>${Object.keys(state.completedLessons).length}/${ALL_LESSONS.length}</b></div>
        <div class="bar" style="margin-top:8px"><i style="width:${Math.round((Object.keys(state.completedLessons).length / ALL_LESSONS.length) * 100)}%"></i></div></div>
        <div class="card"><h3 style="font-size:1rem">Next up</h3><p style="font-size:13px;color:var(--muted)">${next ? esc(next.title) : 'Module complete — try a case study or mock interview.'}</p></div>
      </aside>
    </div>`
  $$('[data-quiz] .quiz-q', root).forEach((qEl) => {
    const qi = Number(qEl.dataset.q), q = l.quiz[qi]
    $$('[data-opt]', qEl).forEach((btn) => btn.addEventListener('click', () => {
      if (qEl.dataset.answered) return
      qEl.dataset.answered = '1'
      const chosen = Number(btn.dataset.opt), correct = chosen === q.answer
      $$('[data-opt]', qEl).forEach((b, i) => { b.disabled = true; if (i === q.answer) b.classList.add('correct'); if (i === chosen && !correct) b.classList.add('wrong') })
      const ex = $('.explain', qEl); ex.hidden = false; ex.textContent = (correct ? 'Correct — ' : 'Not quite — ') + q.explain
      E.recordQuizAnswer(state, { moduleId: l.moduleId, correct })
      save(); updateChrome(); toast(correct ? '+12 XP · Correct!' : '+2 XP · Keep going')
    }))
  })
  $('#completeLesson', root)?.addEventListener('click', () => {
    const { first } = E.completeLesson(state, l.id); save(); updateChrome(); toast(first ? '+40 XP · Lesson complete!' : 'Lesson already completed')
    viewLesson(root, l.id)
  })
}

/* ---------------- Cases ---------------- */
function viewCases(root) {
  root.innerHTML = `
    <section class="mast"><div class="kicker">Case studies</div><h1>Classic designs, solved like a senior engineer.</h1>
      <p class="dek">${ALL_CASES.length} production-style design problems with requirements, capacity math, architecture, deep dives, tradeoff tables, failure modes and follow-up interview questions.</p></section>
    <div class="case-grid">
      ${ALL_CASES.map((c) => `<article class="card hover case-card" data-go="#/case/${c.id}" tabindex="0" role="button">
        <div class="meta-row"><span class="tag amber">${c.difficulty}</span><span>${c.minutes} min</span></div>
        <h3>${esc(c.title)}</h3><p>${esc(c.tagline)}</p>
        <div class="chips">${c.tags.map((t) => `<span class="tag muted">${esc(t)}</span>`).join('')}</div>
        <div class="meta-row"><span>${state.casesRead[c.id] ? '✓ Read' : 'Not read'}</span><span style="color:var(--accent)">Open case →</span></div>
      </article>`).join('')}
    </div>`
}
function viewCase(root, id) {
  const c = FIND_CASE(id)
  if (!c) return notFound(root)
  const read = Boolean(state.casesRead[c.id])
  root.innerHTML = `
    <nav class="meta-row" style="margin-bottom:14px"><a href="#/cases" style="color:var(--accent)">← Case studies</a><span>${c.minutes} min · ${c.difficulty}</span></nav>
    <article class="reading" style="max-width:900px">
      <div class="case-hero">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      <h1 style="font-size:clamp(2rem,4vw,3rem)">${esc(c.title)}</h1>
      <p class="one">${esc(c.summary)}</p>
      <section><h2>1. Requirements</h2>
        <div class="grid g2"><div class="card"><h3 style="font-size:.95rem">Functional</h3><ul>${c.requirements.functional.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div class="card"><h3 style="font-size:.95rem">Non-functional</h3><ul>${c.requirements.nonFunctional.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      </section>
      <section><h2>2. Back-of-envelope estimation</h2><ul>${c.estimation.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
      <section><h2>3. Architecture at a glance</h2><div class="arch-flow">${c.architecture.map((x) => `<span class="arch-node">${esc(x)}</span>`).join('')}</div></section>
      ${c.deepDives.map((d, i) => `<section><h2>${4 + i}. Deep dive: ${esc(d.title)}</h2><p>${esc(d.body)}</p></section>`).join('')}
      <section><h2>Tradeoff table</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Decision</th><th>Choice</th><th>Why</th><th>Alternative</th></tr></thead>
        <tbody>${c.tradeoffs.map((t) => `<tr><td><b>${esc(t.decision)}</b></td><td>${esc(t.choice)}</td><td>${esc(t.why)}</td><td>${esc(t.alternative)}</td></tr>`).join('')}</tbody></table></div></section>
      <section><h2>Failure modes & mitigations</h2><ul>${c.failureModes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
      <div class="takeaways"><h3>Key takeaways</h3><ul>${c.takeaways.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
      <div class="callout"><b>Follow-up interview questions</b><ul style="margin:6px 0 0;padding-left:1.1em">${c.interviewQuestions.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></div>
      <div class="mast-actions" style="margin-bottom:30px">
        <button class="btn primary" id="markCase" ${read ? 'disabled' : ''}>${read ? '✓ Case completed' : 'Mark case complete (+60 XP)'}</button>
        <a class="btn" href="#/mock">Try a timed mock →</a>
        <a class="btn" href="#/capacity">Open capacity lab</a>
      </div>
    </article>`
  $('#markCase', root)?.addEventListener('click', () => {
    const { first } = E.completeCase(state, c.id); save(); updateChrome(); toast(first ? '+60 XP · Case study complete!' : 'Already completed')
    viewCase(root, id)
  })
}

/* ---------------- Practice Quiz ---------------- */
let practice = null
function allQuestions() {
  return ALL_LESSONS.flatMap((l) => l.quiz.map((q, i) => ({ id: `${l.id}-${i}`, moduleId: l.moduleId, moduleTitle: l.moduleTitle, lessonId: l.id, lessonTitle: l.title, ...q })))
}
function viewPractice(root) {
  if (!practice) {
    root.innerHTML = `
      <section class="mast"><div class="kicker">Practice arena</div><h1>Adaptive quiz practice.</h1>
        <p class="dek">Shuffle checkpoint questions from the whole curriculum or focus on one module. Instant explanations, combo XP and a session summary at the end.</p></section>
      <div class="card" style="max-width:640px">
        <div class="field"><label for="pModule">Question pool</label>
          <select class="select" id="pModule" style="width:100%">
            <option value="all">All modules · ${allQuestions().length} questions</option>
            ${ALL_MODULES.map((m) => `<option value="${m.id}">${esc(m.title)} · ${m.lessons.reduce((n, l) => n + l.quiz.length, 0)} questions</option>`).join('')}
          </select>
        </div>
        <div class="field"><label for="pCount">Questions in session</label>
          <select class="select" id="pCount" style="width:100%"><option value="10">10 questions (quick)</option><option value="20">20 questions (standard)</option><option value="999">All available</option></select>
        </div>
        <button class="btn primary" id="startPractice">Start practice →</button>
      </div>`
    $('#startPractice', root).addEventListener('click', () => {
      const moduleId = $('#pModule', root).value, count = Number($('#pCount', root).value)
      const pool = allQuestions().filter((q) => moduleId === 'all' || q.moduleId === moduleId)
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]] }
      practice = { questions: pool.slice(0, count), index: 0, correct: 0, answered: false, combo: 0, bestCombo: 0, moduleId: moduleId === 'all' ? 'mixed' : moduleId }
      viewPractice(root)
    })
    return
  }
  const p = practice
  if (p.index >= p.questions.length) {
    const pct = Math.round((p.correct / p.questions.length) * 100)
    root.innerHTML = `<section class="mast"><div class="kicker">Session complete</div><h1>${pct >= 80 ? 'Sharp thinking.' : pct >= 50 ? 'Solid foundation.' : 'Keep drilling.'}</h1>
      <p class="dek">You answered <b>${p.correct}/${p.questions.length}</b> correctly (${pct}%) with a best combo of ×${p.bestCombo}.</p></section>
      <div class="card" style="max-width:520px"><div class="result-grid"><div class="result"><div class="lbl">Accuracy</div><div class="val">${pct}%</div></div><div class="result"><div class="lbl">Best combo</div><div class="val">×${p.bestCombo}</div></div></div>
      <div class="mast-actions"><button class="btn primary" id="againPractice">New session</button><a class="btn" href="#/learn">Review lessons</a></div></div>`
    $('#againPractice', root).addEventListener('click', () => { practice = null; viewPractice(root) })
    return
  }
  const q = p.questions[p.index]
  root.innerHTML = `<div class="pq-card">
    <div class="pq-progress"><span>Question ${p.index + 1} / ${p.questions.length}</span><span>${p.correct} correct · combo ×${Math.max(1, p.combo)}</span></div>
    <div class="pub bar" style="margin-bottom:14px;height:6px"><i style="width:${Math.round((p.index / p.questions.length) * 100)}%;height:100%;display:block;background:var(--accent);border-radius:99px"></i></div>
    <div class="card">
      <div class="meta-row" style="margin-bottom:10px"><span class="tag">${esc(q.moduleTitle)}</span><span>${esc(q.lessonTitle)}</span></div>
      <h2 style="font-size:1.35rem">${esc(q.q)}</h2>
      <div class="opts" id="practiceOpts">${q.options.map((o, i) => `<button class="opt" type="button" data-opt="${i}">${String.fromCharCode(65 + i)}. ${esc(o)}</button>`).join('')}</div>
      <div class="explain" id="practiceExplain" hidden></div>
      <div class="mast-actions" id="practiceNextWrap" hidden><button class="btn primary" id="practiceNext">Next question →</button></div>
    </div></div>`
  $$('#practiceOpts .opt', root).forEach((btn) => btn.addEventListener('click', () => {
    if (p.answered) return
    p.answered = true
    const chosen = Number(btn.dataset.opt), ok = chosen === q.answer
    if (ok) { p.correct += 1; p.combo += 1; p.bestCombo = Math.max(p.bestCombo, p.combo) } else p.combo = 0
    $$('#practiceOpts .opt', root).forEach((b, i) => { b.disabled = true; if (i === q.answer) b.classList.add('correct'); if (i === chosen && !ok) b.classList.add('wrong') })
    E.recordQuizAnswer(state, { moduleId: q.moduleId, correct: ok }); save(); updateChrome()
    const ex = $('#practiceExplain', root); ex.hidden = false; ex.innerHTML = `<b>${ok ? 'Correct' : 'Not quite'}.</b> ${esc(q.explain)}`
    $('#practiceNextWrap', root).hidden = false
    toast(ok ? `+12 XP · Combo ×${Math.max(1, p.combo)}` : '+2 XP')
  }))
  $('#practiceNext', root)?.addEventListener('click', () => { p.index += 1; p.answered = false; viewPractice(root) })
  const quit = document.createElement('button'); quit.className = 'btn sm ghost'; quit.textContent = 'End session'; quit.style.marginTop = '14px'
  quit.addEventListener('click', () => { practice = null; viewPractice(root) })
  $('.pq-card', root).appendChild(quit)
}

/* ---------------- Flashcards ---------------- */
let cardSession = null
function viewCards(root) {
  if (!cardSession) cardSession = { queue: E.dueCards(state, FLASHCARDS).sort(() => Math.random() - 0.5), index: 0, flipped: false, reviewed: 0 }
  const s = cardSession
  if (!s.queue.length || s.index >= s.queue.length) {
    const dueLeft = E.dueCards(state, FLASHCARDS).length
    root.innerHTML = `<section class="mast"><div class="kicker">Spaced repetition</div><h1>Flashcards</h1><p class="dek">${s.reviewed ? `Great session — you reviewed ${s.reviewed} cards.` : 'No cards due right now.'} Next reviews are scheduled with an SM-2 style algorithm.</p></section>
      <div class="card" style="max-width:560px"><p><b>${dueLeft}</b> cards due now · <b>${FLASHCARDS.length - dueLeft}</b> scheduled for later.</p>
      <div class="mast-actions"><button class="btn primary" id="cardRestart">Review due cards</button><button class="btn" id="cardAll">Practice all ${FLASHCARDS.length}</button></div></div>`
    $('#cardRestart', root).addEventListener('click', () => { cardSession = null; viewCards(root) })
    $('#cardAll', root).addEventListener('click', () => { cardSession = { queue: [...FLASHCARDS].sort(() => Math.random() - 0.5), index: 0, flipped: false, reviewed: 0 }; viewCards(root) })
    return
  }
  const c = s.queue[s.index]
  root.innerHTML = `<div class="flash-wrap">
    <div class="pq-progress"><span>Card ${s.index + 1} / ${s.queue.length}</span><span>${s.reviewed} reviewed</span></div>
    <div class="flashcard" id="flashcard" tabindex="0" role="button" aria-label="Flashcard — click to flip">
      <span class="side-label">${s.flipped ? 'Answer' : 'Question'}</span>
      ${s.flipped ? `<div class="back">${esc(c.back)}</div>` : `<div class="front">${esc(c.front)}</div>`}
      <span class="tiny">${s.flipped ? 'Grade your recall below' : 'Click or press Space to reveal'}</span>
    </div>
    <div class="flash-actions" id="gradeWrap" ${s.flipped ? '' : 'hidden'}>
      <button class="btn sm danger" data-grade="0">Again</button>
      <button class="btn sm" data-grade="1">Hard</button>
      <button class="btn sm primary" data-grade="2">Good</button>
      <button class="btn sm" data-grade="3">Easy</button>
    </div></div>`
  const flip = () => { s.flipped = !s.flipped; viewCards(root) }
  $('#flashcard', root).addEventListener('click', flip)
  $$('[data-grade]', root).forEach((b) => b.addEventListener('click', () => {
    E.reviewCard(state, c.id, Number(b.dataset.grade)); save(); updateChrome()
    s.reviewed += 1; s.index += 1; s.flipped = false
    toast('+6 XP · Card scheduled'); viewCards(root)
  }))
}

/* ---------------- Mock interview ---------------- */
let mock = null
function viewMock(root) {
  if (cleanupFn) { cleanupFn(); cleanupFn = null }
  if (!mock) {
    root.innerHTML = `<section class="mast"><div class="kicker">Timed mock interviews</div><h1>Practice the real loop.</h1>
      <p class="dek">Pick a prompt, set the timer, write your design notes using the rubric as a checklist, then self-score. Great for 45-minute FAANG-style design rounds.</p></section>
      <div class="case-grid">${MOCK_PROMPTS.map((m) => `<article class="card hover case-card" data-go="#/mock/${m.id}" tabindex="0" role="button">
        <div class="meta-row"><span class="tag amber">${esc(m.difficulty)}</span><span>${m.minutes} min</span></div><h3>${esc(m.title)}</h3>
        <p>${esc(m.prompt.slice(0, 130))}…</p><div class="chips">${m.tags.map((t) => `<span class="tag muted">${esc(t)}</span>`).join('')}</div></article>`).join('')}</div>`
    return
  }
  const p = MOCK_PROMPTS.find((m) => m.id === mock.id)
  if (!p) { mock = null; return viewMock(root) }
  const m = mock
  root.innerHTML = `<div class="reading" style="max-width:900px">
    <nav class="meta-row" style="margin-bottom:12px"><a href="#/mock" style="color:var(--accent)">← All prompts</a><span>${esc(p.difficulty)} · ${p.minutes} min</span></nav>
    <div class="case-hero">${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    <h1 style="font-size:clamp(1.8rem,3.6vw,2.6rem)">${esc(p.title)}</h1>
    <div class="card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin:14px 0">
      <div class="timer-ring"><span class="mock-timer" id="mockTimer">${fmtTime(m.remaining)}</span><span class="tag muted">time remaining</span></div>
      <div class="mast-actions" style="margin:0"><button class="btn sm" id="mockPause">Pause</button><button class="btn sm primary" id="mockFinish">Finish & self-score</button></div>
    </div>
    <div class="callout"><b>Prompt.</b> ${esc(p.prompt)}</div>
    <h2 style="font-size:1.3rem">Your design notes</h2>
    <textarea class="notes" id="mockNotes" placeholder="Requirements, estimates, API, data model, architecture, deep dives, tradeoffs, failure modes…">${esc(m.notes || '')}</textarea>
    <h2 style="font-size:1.3rem;margin-top:22px">Rubric · check what you covered</h2>
    <div class="checklist">${p.rubric.map((r, i) => `<label><input type="checkbox" data-rubric="${i}" ${m.checked?.includes(i) ? 'checked' : ''}><span>${esc(r)}</span></label>`).join('')}</div>
    <div class="mast-actions"><button class="btn primary" id="mockSave">Save progress</button><span class="tag" id="mockScoreTag">Covered ${m.checked?.length || 0}/${p.rubric.length}</span></div>
  </div>`
  const saveMock = () => {
    m.notes = $('#mockNotes', root).value
    m.checked = $$('[data-rubric]', root).filter((x) => x.checked).map((x) => Number(x.dataset.rubric))
    $('#mockScoreTag', root).textContent = `Covered ${m.checked.length}/${p.rubric.length}`
  }
  $('#mockSave', root).addEventListener('click', () => { saveMock(); toast('Mock progress saved') })
  $$('[data-rubric]', root).forEach((c) => c.addEventListener('change', saveMock))
  $('#mockNotes', root).addEventListener('input', () => { m.notes = $('#mockNotes', root).value })
  $('#mockPause', root).addEventListener('click', () => { m.paused = !m.paused; $('#mockPause', root).textContent = m.paused ? 'Resume' : 'Pause' })
  const finish = () => {
    saveMock()
    const score = m.checked.length
    if (m.timer) clearInterval(m.timer)
    E.completeMock(state, p.id, score); save(); updateChrome()
    root.innerHTML = `<div class="reading" style="max-width:760px"><div class="kicker">Mock complete</div><h1>Self-score: ${score}/${p.rubric.length}</h1>
      <p class="dek">${score === p.rubric.length ? 'You covered every rubric item — strong signal for a real loop.' : score >= p.rubric.length - 1 ? 'Almost everything covered. Review the missed rubric item and re-run if needed.' : 'Good start. Re-read the case studies and try this prompt again with the full rubric.'}</p>
      <div class="card"><h3>What to improve next</h3><ul>${p.rubric.filter((_, i) => !m.checked.includes(i)).map((r) => `<li>${esc(r)}</li>`).join('') || '<li>Nothing missed — keep practicing under time pressure.</li>'}</ul></div>
      <div class="mast-actions"><button class="btn primary" id="mockAgain">Retake prompt</button><a class="btn" href="#/mock">Other prompts</a><a class="btn" href="#/cases">Review case studies</a></div></div>`
    $('#mockAgain', root).addEventListener('click', () => { mock = { id: p.id, remaining: p.minutes * 60, paused: false, notes: '', checked: [] }; viewMock(root) })
  }
  $('#mockFinish', root).addEventListener('click', finish)
  m.timer = setInterval(() => {
    if (m.paused) return
    m.remaining = Math.max(0, m.remaining - 1)
    const el = $('#mockTimer', root); if (el) el.textContent = fmtTime(m.remaining)
    if (m.remaining === 0) finish()
  }, 1000)
  cleanupFn = () => { if (m.timer) clearInterval(m.timer) }
}
function fmtTime(s) { const m = Math.floor(s / 60), r = s % 60; return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` }

/* ---------------- Capacity Lab ---------------- */
let capValues = { dau: 100000000, actions: 10, peak: 2, recordBytes: 500, replication: 3, payloadKB: 1, perServerQps: 5000, years: 5 }
function computeCapacity(v) {
  const q = qps(v.dau, v.actions, v.peak)
  const rw = readWrite(q.avg, 0.9)
  const perDay = storagePerDay(v.dau * v.actions, v.recordBytes, v.replication)
  const perYear = storageOverYears(perDay, v.years)
  const bandwidth = bandwidthMbps(q.peak, v.payloadKB)
  const cache = cacheMemoryGB(1e6, v.recordBytes)
  const servers = serversNeeded(q.peak, v.perServerQps)
  return { q, rw, perDay, perYear, bandwidth, cache, servers }
}
function viewCapacity(root) {
  const v = capValues
  const r = computeCapacity(v)
  root.innerHTML = `<section class="mast"><div class="kicker">Capacity lab</div><h1>Back-of-envelope, live.</h1>
    <p class="dek">Change the assumptions and watch QPS, storage, bandwidth, cache and server counts update. This is the mental math interviewers expect you to do out loud.</p></section>
    <div class="cap-grid">
      <div class="card">
        <div class="field"><label>Scenario preset</label><select class="select" id="capPreset" style="width:100%"><option value="">Custom</option>${CAPACITY_PRESETS.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
        ${[['dau', 'Daily active users'], ['actions', 'Actions / user / day'], ['peak', 'Peak multiplier'], ['recordBytes', 'Bytes per record'], ['replication', 'Replication factor'], ['payloadKB', 'Response payload (KB)'], ['perServerQps', 'QPS per app server'], ['years', 'Retention (years)']].map(([k, label]) => `<div class="field"><label for="cap_${k}">${label}</label><input id="cap_${k}" type="number" step="any" min="0" value="${v[k]}" data-cap="${k}"></div>`).join('')}
        <button class="btn primary" id="logCapacity">Log practice (+25 XP)</button>
      </div>
      <div>
        <div class="result-grid" id="capResults">
          ${capResult('Avg QPS', formatNumber(r.q.avg, 1))}
          ${capResult('Peak QPS', formatNumber(r.q.peak, 1))}
          ${capResult('Reads QPS (90%)', formatNumber(r.rw.reads, 1))}
          ${capResult('Writes QPS (10%)', formatNumber(r.rw.writes, 1))}
          ${capResult('Storage / day (with replicas)', formatBytesGB(r.perDay))}
          ${capResult(`Storage / ${v.years || 1} years`, formatBytesGB(r.perYear))}
          ${capResult('Peak egress bandwidth', `${formatNumber(r.bandwidth, 1)} Mbps`)}
          ${capResult('Cache for 1M hot records', formatBytesGB(r.cache))}
          ${capResult('App servers (1.5× headroom)', `${r.servers}`)}
          ${capResult('Availability 99.9% downtime', '8.76 h / yr')}
        </div>
        <div class="callout" style="margin-top:14px"><b>Formulas used:</b> avg QPS = DAU × actions ÷ 86,400; peak = avg × peak factor; storage/day = writes × bytes × replication; bandwidth = peak QPS × payload KB × 8 ÷ 1000 (Mbps); servers = ceil(peak × 1.5 ÷ per-server QPS).</div>
      </div>
    </div>`
  const refresh = () => {
    const next = { ...capValues }
    $$('[data-cap]', root).forEach((inp) => { next[inp.dataset.cap] = Math.max(0, Number(inp.value) || 0) })
    capValues = next
    const res = computeCapacity(next)
    $('#capResults', root).innerHTML = [
      ['Avg QPS', formatNumber(res.q.avg, 1)], ['Peak QPS', formatNumber(res.q.peak, 1)],
      ['Reads QPS (90%)', formatNumber(res.rw.reads, 1)], ['Writes QPS (10%)', formatNumber(res.rw.writes, 1)],
      ['Storage / day (with replicas)', formatBytesGB(res.perDay)], [`Storage / ${next.years || 1} years`, formatBytesGB(res.perYear)],
      ['Peak egress bandwidth', `${formatNumber(res.bandwidth, 1)} Mbps`], ['Cache for 1M hot records', formatBytesGB(res.cache)],
      ['App servers (1.5× headroom)', `${res.servers}`], ['Availability 99.9% downtime', '8.76 h / yr'],
    ].map(([l, val]) => capResult(l, val)).join('')
  }
  $$('[data-cap]', root).forEach((inp) => inp.addEventListener('input', refresh))
  $('#capPreset', root).addEventListener('change', (e) => {
    const p = CAPACITY_PRESETS.find((x) => x.id === e.target.value)
    if (!p) return
    capValues = { ...capValues, dau: p.dau, actions: p.actions, peak: p.peak, recordBytes: p.recordBytes, replication: p.replication, payloadKB: p.payloadKB, perServerQps: p.perServerQps, years: p.years }
    viewCapacity(root)
  })
  $('#logCapacity', root).addEventListener('click', () => { E.completeCapacity(state); save(); updateChrome(); toast('+25 XP · Capacity lab logged!') })
}
function capResult(l, val) { return `<div class="result"><div class="lbl">${esc(l)}</div><div class="val">${esc(val)}</div></div>` }

/* ---------------- Arcade (Systems Defender) ---------------- */
function viewArcade(root) {
  root.innerHTML = `<section class="mast"><div class="kicker">Arcade · systems-themed</div><h1>Systems Defender</h1>
    <p class="dek">A Space-Invaders-style arcade inside the Guild: blast SPOFs, hot keys, retry storms and cascading-failure bosses. Score converts to Guild XP.</p></section>
    <div class="arcade-shell">
      <div class="arcade-hud"><div class="hgrp"><span>SCORE <b id="aScore">0</b></span><span>WAVE <b id="aWave">1</b></span><span>LIVES <b id="aLives">♥♥♥</b></span></div><div class="hgrp"><button class="btn sm" id="aPause" type="button" style="height:28px;background:#0b1630;color:#dbeafe;border-color:#27405f">Pause</button></div></div>
      <div class="arcade-overlay">
        <canvas id="arcadeCanvas" width="960" height="540" aria-label="Systems Defender game"></canvas>
        <div class="arcade-cover" id="arcadeCover"><div class="box">
          <div class="kicker" style="color:#38e8ff">Arcade bonus</div><h2>Systems Defender</h2>
          <p>Move with ←/→ or A/D. Fire with Space. Collect Cache (rapid fire), Replica (shield) and Scale (extra life). Every 3rd wave spawns a Cascading Failure boss.</p>
          <div class="arcade-controls"><button class="btn primary" id="arcadeStart" type="button">▶ Start game</button></div>
          <p style="margin-top:12px;font-size:12px">Score → XP: 150 points = 1 XP (min 5, max 80 per run). Also available on the standalone Space Invaders site.</p>
        </div></div>
      </div>
      <div class="touch-pad"><button type="button" data-akey="left">◀</button><button type="button" class="fire" data-akey="fire">FIRE</button><button type="button" data-akey="right">▶</button></div>
    </div>
    <div class="howto-grid">
      <div class="card"><h3>🎯 Enemies</h3><p>SPOF, Hot Key, Retry Storm die in one hit. Split Brain and Thundering Herd take two. Bosses have a health bar at the top.</p></div>
      <div class="card"><h3>⚡ Power-ups</h3><p>Cache = rapid fire (6s). Replica = shield (8s). Scale = +1 life (max 5) and bonus score.</p></div>
      <div class="card"><h3>🧠 Combo</h3><p>Consecutive kills raise your combo multiplier up to ×8. Taking a hit resets it to ×1.</p></div>
    </div>`
  const canvas = $('#arcadeCanvas', root), cover = $('#arcadeCover', root)
  const hud = { score: $('#aScore', root), wave: $('#aWave', root), lives: $('#aLives', root) }
  const game = createSystemsDefender(canvas, {
    onGameOver: ({ score, wave }) => {
      const xp = Math.max(5, Math.min(80, Math.floor(score / 150)))
      E.addXp(state, xp); save(); updateChrome()
      const s = game.snapshot()
      hud.score.textContent = s.score; hud.wave.textContent = s.wave; hud.lives.textContent = '♡♡♡'
      cover.classList.remove('hidden')
      cover.innerHTML = `<div class="box"><div class="kicker" style="color:#38e8ff">Run complete</div><h2>${score} points</h2><p>Reached wave ${wave} · earned <b style="color:#38e8ff">+${xp} XP</b></p><div class="arcade-controls"><button class="btn primary" id="arcadeAgain" type="button">↻ Play again</button><a class="btn" href="#/dashboard" style="background:#0b1630;color:#dbeafe;border-color:#27405f">Back to dashboard</a></div></div>`
      $('#arcadeAgain', root).addEventListener('click', () => { cover.classList.add('hidden'); game.start() })
    },
  })
  const syncHud = () => { const s = game.snapshot(); hud.score.textContent = s.score; hud.wave.textContent = s.wave; hud.lives.textContent = '♥'.repeat(s.lives) + '♡'.repeat(Math.max(0, 3 - s.lives)) }
  const hudTimer = setInterval(syncHud, 200)
  $('#arcadeStart', root).addEventListener('click', () => { cover.classList.add('hidden'); game.start(); syncHud() })
  $('#aPause', root).addEventListener('click', () => game.pause())
  $$('[data-akey]', root).forEach((b) => {
    const key = b.dataset.akey
    const down = (e) => { e.preventDefault(); key === 'fire' ? game.fire(true) : game.setKey(key, true) }
    const up = (e) => { e.preventDefault(); key === 'fire' ? game.fire(false) : game.setKey(key, false) }
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up)
  })
  cleanupFn = () => { clearInterval(hudTimer); game.destroy() }
}

/* ---------------- Progress ---------------- */
function viewProgress(root) {
  const lv = E.levelForXp(state.xp)
  const acc = state.quiz.total ? Math.round((state.quiz.correct / state.quiz.total) * 100) : 0
  const badgeDefs = [
    ['first-step', 'First Step', 'Complete your first lesson'], ['five-lessons', 'Getting Serious', 'Complete 5 lessons'],
    ['ten-lessons', 'Deep Diver', 'Complete 10 lessons'], ['case-worker', 'Case Cracker', 'Read 3 case studies'],
    ['quiz-ace', 'Quiz Ace', '80%+ accuracy over 20 answers'], ['streak-3', 'Consistent', '3-day streak'],
    ['streak-7', 'Relentless', '7-day streak'], ['mock-ready', 'Mock Ready', 'Complete a timed mock'],
    ['estimator', 'Human Calculator', 'Use the capacity lab'], ['xp-1000', 'Thousand Club', 'Earn 1,000 XP'],
  ]
  const today = new Date()
  const cells = []
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000)
    const key = E.dayKey(d), xp = state.activity?.[key] || 0
    const lvl = xp === 0 ? 0 : xp < 40 ? 1 : xp < 100 ? 2 : xp < 200 ? 3 : 4
    cells.push(`<i class="l${lvl}" title="${key}: ${xp} XP"></i>`)
  }
  root.innerHTML = `<section class="mast"><div class="kicker">Progress</div><h1>Your systems engineering journey.</h1>
    <p class="dek">Level ${lv.index} · ${lv.title} — ${lv.xpIntoLevel}/${lv.levelSpan} XP to next level. ${Object.keys(state.completedLessons).length} of ${ALL_LESSONS.length} lessons complete.</p></section>
    <div class="grid g4">
      <div class="card"><div class="big-num">${state.xp}</div><p>Total XP</p></div>
      <div class="card"><div class="big-num">${acc}%</div><p>Quiz accuracy · ${state.quiz.total} answers</p></div>
      <div class="card"><div class="big-num">${Object.keys(state.casesRead).length}/${ALL_CASES.length}</div><p>Case studies completed</p></div>
      <div class="card"><div class="big-num">${state.streak || 0}d</div><p>Current streak · best ${state.bestStreak || 0}d</p></div>
    </div>
    <div class="sec-head"><h2>Activity · last 12 weeks</h2><span class="tag muted">${Object.values(state.activity || {}).reduce((a, b) => a + b, 0)} XP earned</span></div>
    <div class="card"><div class="heat">${cells.join('')}</div></div>
    <div class="sec-head"><h2>Module mastery</h2><a href="#/learn">Open curriculum →</a></div>
    <div class="card">${ALL_MODULES.map((m) => { const ma = E.moduleMastery(state, m); return `<div style="margin-bottom:13px"><div class="meta-row"><span><b>${m.icon} ${esc(m.title)}</b></span><span>${ma.done}/${ma.total} lessons · ${Math.round(ma.score)}%</span></div><div class="bar" style="margin-top:5px"><i style="width:${ma.score}%"></i></div></div>` }).join('')}</div>
    <div class="sec-head"><h2>Achievements</h2><span class="tag">${state.badges.length}/${badgeDefs.length} earned</span></div>
    <div class="badge-grid">${badgeDefs.map(([id, name, desc]) => `<div class="badge ${state.badges.includes(id) ? 'on' : ''}"><span class="bdot"></span><span><b>${esc(name)}</b><small>${esc(desc)}</small></span></div>`).join('')}</div>
    <div class="sec-head"><h2>Your data</h2></div>
    <div class="card"><p>Progress lives in this browser only. Export a JSON backup or import it on another device.</p>
      <div class="mast-actions"><button class="btn" id="exportBtn">⬇ Export progress</button><label class="btn" style="cursor:pointer">⬆ Import<input type="file" id="importFile" accept="application/json" hidden></label><button class="btn danger" id="resetBtn">Reset all progress</button></div></div>`
  $('#exportBtn', root).addEventListener('click', () => {
    const blob = new Blob([E.exportState(state)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'system-design-guild-progress.json'; a.click(); URL.revokeObjectURL(a.href)
  })
  $('#importFile', root).addEventListener('change', (e) => {
    const f = e.target.files?.[0]; if (!f) return
    const reader = new FileReader()
    reader.onload = () => { try { state = E.importState(String(reader.result)); save(); applyTheme(); updateChrome(); toast('Progress imported'); viewProgress(root) } catch { toast('Invalid progress file') } }
    reader.readAsText(f)
  })
  $('#resetBtn', root).addEventListener('click', () => { if (confirm('Reset all System Design Guild progress? This cannot be undone.')) { state = E.createState(); save(); applyTheme(); updateChrome(); toast('Progress reset'); viewProgress(root) } })
}

function notFound(root) { root.innerHTML = `<section class="mast"><div class="kicker">404</div><h1>Not found</h1><p class="dek">That page doesn’t exist. Head back to the dashboard.</p><div class="mast-actions"><a class="btn primary" href="#/dashboard">Dashboard</a></div></section>` }

/* ---------------- Router ---------------- */
function route() {
  if (cleanupFn) { cleanupFn(); cleanupFn = null }
  if (mock && !location.hash.startsWith('#/mock')) { mock = null }
  if (!location.hash.startsWith('#/practice')) practice = null
  if (!location.hash.startsWith('#/cards')) cardSession = null
  $('#sidebar').classList.remove('open')
  const root = $('#view')
  const [page, arg] = location.hash.replace(/^#\/?/, '').split('/')
  const meta = {
    dashboard: ['Dashboard', viewDashboard], learn: ['Curriculum', viewLearn], module: ['Module', viewModule],
    lesson: ['Lesson', viewLesson], cases: ['Case Studies', viewCases], case: ['Case Study', viewCase],
    practice: ['Practice', viewPractice], cards: ['Flashcards', viewCards], mock: ['Mock Interview', viewMock],
    capacity: ['Capacity Lab', viewCapacity], arcade: ['Systems Defender', viewArcade], progress: ['Progress', viewProgress],
  }[page || 'dashboard'] || ['Not found', notFound]
  $('#crumb').textContent = meta[0]
  window.scrollTo(0, 0)
  if (page === 'module' || page === 'lesson' || page === 'case' || page === 'mock') meta[1](root, arg)
  else if (page === 'mock' && arg) { mock = { id: arg, remaining: MOCK_PROMPTS.find((m) => m.id === arg)?.minutes * 60 || 1800, paused: false, notes: '', checked: [] }; viewMock(root) }
  else meta[1](root)
  updateChrome()
}

/* ---------------- Search palette ---------------- */
const searchIndex = [
  ...ALL_LESSONS.map((l) => ({ kind: 'Lesson', title: l.title, sub: l.moduleTitle, href: `#/lesson/${l.id}`, hay: `${l.title} ${l.oneLiner} ${l.moduleTitle} ${(REAL_WORLD[l.id]?.usedIn || []).join(' ')} ${(REAL_WORLD[l.id]?.interview || []).map((x) => x.q).join(' ')}` })),
  ...ALL_MODULES.map((m) => ({ kind: 'Module', title: m.title, sub: m.tagline, href: `#/module/${m.id}`, hay: `${m.title} ${m.tagline}` })),
  ...ALL_CASES.map((c) => ({ kind: 'Case', title: c.title, sub: c.tagline, href: `#/case/${c.id}`, hay: `${c.title} ${c.tagline} ${c.tags.join(' ')}` })),
  ...FLASHCARDS.map((c) => ({ kind: 'Card', title: c.front, sub: c.back.slice(0, 80), href: '#/cards', hay: `${c.front} ${c.back}` })),
  { kind: 'Tool', title: 'Capacity estimation lab', sub: 'QPS, storage, bandwidth calculator', href: '#/capacity', hay: 'capacity estimation calculator qps storage bandwidth' },
  { kind: 'Arcade', title: 'Systems Defender', sub: 'Space-invaders style game', href: '#/arcade', hay: 'arcade game systems defender space invaders' },
]
const palette = $('#palette'), pInput = $('#paletteInput'), pResults = $('#paletteResults')
let pCursor = 0, pMatches = []
function openPalette() { palette.showModal(); pInput.value = ''; pInput.focus(); renderPalette('') }
function renderPalette(q) {
  const query = q.trim().toLowerCase()
  pMatches = query ? searchIndex.filter((r) => r.hay.toLowerCase().includes(query)).slice(0, 10) : searchIndex.slice(0, 8)
  pCursor = Math.min(pCursor, Math.max(0, pMatches.length - 1))
  pResults.innerHTML = pMatches.map((r, i) => `<div class="palette-item ${i === pCursor ? 'sel' : ''}" data-href="${r.href}"><span class="pkind">${r.kind}</span><span><b>${esc(r.title)}</b><br><small style="color:var(--muted)">${esc(r.sub)}</small></span></div>`).join('') || '<p class="empty">No matches</p>'
  $$('.palette-item', pResults).forEach((el) => el.addEventListener('click', () => { palette.close(); location.hash = el.dataset.href }))
}
$('#openSearch').addEventListener('click', openPalette)
$('#paletteClose').addEventListener('click', () => palette.close())
pInput.addEventListener('input', () => { pCursor = 0; renderPalette(pInput.value) })
pInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); pCursor = (pCursor + 1) % Math.max(1, pMatches.length); renderPalette(pInput.value) }
  if (e.key === 'ArrowUp') { e.preventDefault(); pCursor = (pCursor - 1 + pMatches.length) % Math.max(1, pMatches.length); renderPalette(pInput.value) }
  if (e.key === 'Enter' && pMatches[pCursor]) { palette.close(); location.hash = pMatches[pCursor].href }
})
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName || '')) { e.preventDefault(); openPalette() }
  if (e.key === 'Escape' && palette.open) palette.close()
  if (e.key === ' ' || e.key === 'Enter') {
    const card = document.activeElement
    if (card && card.id === 'flashcard') { e.preventDefault(); card.click() }
    if (card && card.classList?.contains('mod-card')) { e.preventDefault(); card.click() }
  }
})

/* ---------------- Global wiring ---------------- */
document.addEventListener('click', (e) => {
  const go = e.target.closest?.('[data-go]')
  if (go) { location.hash = go.dataset.go; return }
  const link = e.target.closest?.('a[href^="#/"]')
  if (link) location.hash = link.getAttribute('href')
})
$('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'))
$('#themeBtn').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme')
  const isDark = cur === 'dark' || (!cur && matchMedia('(prefers-color-scheme: dark)').matches)
  state.settings = state.settings || {}
  state.settings.theme = isDark ? 'light' : 'dark'
  save(); applyTheme(); toast(isDark ? 'Light theme' : 'Dark theme')
})
window.addEventListener('hashchange', route)
buildNav(); applyTheme(); updateChrome()
if (!location.hash) location.hash = '#/dashboard'
route()
