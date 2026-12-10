/* HyPr – App-Logik: Pläne, Training mit Stoppuhr, Analyse. Daten liegen nur lokal (localStorage). */
(() => {
"use strict";

/* ---------------- Speicher ---------------- */
const KEY = { plans: "hypr.plans", sessions: "hypr.sessions", active: "hypr.active", seeded: "hypr.seeded", filter: "hypr.filter" };
const load = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast("Speichern fehlgeschlagen – Speicher voll?"); return false; } };

let plans = load(KEY.plans, null);
let sessions = load(KEY.sessions, []);
let active = load(KEY.active, null);
if (!plans) { plans = JSON.parse(JSON.stringify(DEFAULT_PLANS)); save(KEY.plans, plans); }
if (!load(KEY.seeded, false)) { sessions = sessions.concat(SEED_SESSIONS.filter(s => !sessions.some(x => x.id === s.id))); save(KEY.sessions, sessions); save(KEY.seeded, true); }
const persistPlans = () => save(KEY.plans, plans);
const persistSessions = () => save(KEY.sessions, sessions);
const persistActive = () => active ? save(KEY.active, active) : localStorage.removeItem(KEY.active);

/* ---------------- Helfer ---------------- */
const $ = id => document.getElementById(id);
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmt = sec => { if (sec == null || isNaN(sec)) return "–"; sec = Math.max(0, Math.round(sec)); const hh = Math.floor(sec / 3600), mm = Math.floor(sec % 3600 / 60), ss = sec % 60; return hh ? `${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${mm}:${String(ss).padStart(2, "0")}`; };
const fmtDate = (iso, opt) => new Date(iso).toLocaleDateString("de-CH", opt || { weekday: "short", day: "numeric", month: "short" });
const KIND = { run: "Lauf", station: "Station", erg: "Erg", rest: "Pause", other: "Sonstiges" };
const kindVar = k => "--k-" + (KIND[k] ? k : "other");
const planById = id => plans.find(p => p.id === id);
const runKm = p => p.steps.filter(s => s.kind === "run").reduce((a, s) => a + (s.distM || 0), 0) / 1000;
const sessionsOf = id => sessions.filter(s => s.planId === id).sort((a, b) => a.date < b.date ? -1 : 1);
function esc(s) { return String(s ?? ""); }

let toastTm;
function toast(msg) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTm); toastTm = setTimeout(() => t.hidden = true, 2600); }

/* Ton beim Antippen (WebAudio, wird bei der ersten Berührung erzeugt) */
let actx = null;
function beep(freq = 880, dur = 0.12) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = freq; o.type = "sine"; g.gain.setValueAtTime(0.25, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch (e) { /* kein Ton verfügbar */ }
}

/* Dateien teilen/speichern (iOS: Teilen-Menü → „In Dateien sichern“) */
async function shareFile(name, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function readJsonFile(input) {
  return new Promise((res, rej) => { const f = input.files && input.files[0]; if (!f) return rej(new Error("Keine Datei")); const r = new FileReader(); r.onload = () => { try { res(JSON.parse(r.result)); } catch (e) { rej(new Error("Datei ist kein gültiges JSON")); } }; r.onerror = () => rej(new Error("Datei nicht lesbar")); r.readAsText(f); });
}

/* ---------------- Navigation ---------------- */
let current = "home";
function go(tab) {
  current = tab;
  ["home", "train", "stats"].forEach(t => { $("view-" + t).hidden = t !== tab; });
  document.querySelectorAll(".tab").forEach(b => { if (b.dataset.tab === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  $("tabDot").hidden = !(active && active.status === "running");
  if (tab === "home") renderHome();
  if (tab === "train") renderTrain();
  if (tab === "stats") renderStats();
}
document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => go(b.dataset.tab)));
document.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) go(g.dataset.go); });

/* ---------------- Sheet (Dialoge) ---------------- */
function openSheet(build) {
  const s = $("sheet"); s.innerHTML = ""; build(s); s.hidden = false; $("sheetBackdrop").hidden = false; s.scrollTop = 0;
}
function closeSheet() { $("sheet").hidden = true; $("sheetBackdrop").hidden = true; $("sheet").innerHTML = ""; }
$("sheetBackdrop").addEventListener("click", () => { if (!$("sheet").dataset.locked) closeSheet(); });
function confirmSheet(title, text, okLabel, onOk, danger) {
  openSheet(s => {
    s.appendChild(h("h2", null, title)); s.appendChild(h("p", null, text));
    const row = h("div", "btn-row");
    const ok = h("button", "btn" + (danger ? " danger" : ""), okLabel); ok.onclick = () => { closeSheet(); onOk(); };
    const no = h("button", "btn ghost", "Abbrechen"); no.onclick = closeSheet;
    row.append(no, ok); s.appendChild(row);
  });
}

/* ---------------- HOME ---------------- */
function renderHome() {
  const list = $("planList"); list.innerHTML = "";
  // laufendes Training
  const ban = $("activeBanner");
  if (active && active.status === "running") {
    ban.hidden = false; ban.innerHTML = "";
    const d = h("div"); d.append(h("b", null, active.plan.name), h("span", null, `Läuft · Abschnitt ${Math.min(active.marks.length + 1, active.plan.steps.length)} von ${active.plan.steps.length}`));
    const b = h("button", "btn", "Weiter"); b.onclick = () => go("train");
    ban.append(d, b);
  } else ban.hidden = true;

  if (!plans.length) { const e = h("div", "empty-state"); e.append(h("h2", null, "Keine Pläne"), h("p", null, "Lege mit + einen Plan an oder importiere eine JSON-Datei.")); list.appendChild(e); return; }
  plans.forEach(p => {
    const card = h("div", "plan-card"); card.setAttribute("role", "button"); card.tabIndex = 0;
    card.appendChild(h("h3", null, p.name));
    if (p.description) card.appendChild(h("p", null, p.description));
    const bar = h("div", "kindbar"); const counts = {};
    p.steps.forEach(s => counts[s.kind] = (counts[s.kind] || 0) + 1);
    ["run", "station", "erg", "other", "rest"].forEach(k => { if (counts[k]) { const i = h("i"); i.style.flex = counts[k]; i.style.background = `var(${kindVar(k)})`; i.title = KIND[k]; bar.appendChild(i); } });
    card.appendChild(bar);
    const meta = h("div", "plan-meta");
    if (p.doubles) meta.appendChild(h("span", "tag doubles", "Doubles"));
    meta.appendChild(h("span", "tag", p.steps.length + " Abschnitte"));
    const km = runKm(p); if (km) meta.appendChild(h("span", "tag", km.toLocaleString("de-CH") + " km Laufen"));
    card.appendChild(meta);
    const ss = sessionsOf(p.id);
    if (ss.length) {
      const st = h("div", "plan-stats"); const last = ss[ss.length - 1]; const best = Math.min(...ss.map(s => s.totalSec));
      const cell = (l, v) => { const d = h("div"); d.append(h("span", null, l), h("b", null, v)); return d; };
      st.append(cell("Zuletzt", fmt(last.totalSec)), cell("Bestzeit", fmt(best)), cell("Trainings", String(ss.length)));
      card.appendChild(st);
    }
    const more = h("button", "more-btn", "⋯"); more.setAttribute("aria-label", "Optionen für " + p.name);
    more.onclick = e => { e.stopPropagation(); planMenu(p); };
    card.appendChild(more);
    const pick = () => selectPlan(p);
    card.addEventListener("click", pick); card.addEventListener("keydown", e => { if (e.key === "Enter") pick(); });
    list.appendChild(card);
  });
}

function selectPlan(p) {
  if (active && active.status === "running") {
    if (active.planId === p.id) return go("train");
    return confirmSheet("Laufendes Training ersetzen?", `„${active.plan.name}“ läuft noch. Wenn du „${p.name}“ öffnest, gehen die bisherigen Zeiten verloren.`, "Ersetzen", () => { setActive(p); go("train"); }, true);
  }
  setActive(p); go("train");
}
function setActive(p) { active = { planId: p.id, plan: JSON.parse(JSON.stringify(p)), status: "ready", startedAt: null, marks: [] }; persistActive(); }

function planMenu(p) {
  openSheet(s => {
    s.appendChild(h("h2", null, p.name));
    const m = h("div", "menu-list");
    const add = (label, fn, cls) => { const b = h("button", cls || "", label); b.onclick = fn; m.appendChild(b); };
    add("Training öffnen", () => { closeSheet(); selectPlan(p); });
    add("Bearbeiten", () => openEditor(p));
    add("Duplizieren", () => { const c = JSON.parse(JSON.stringify(p)); c.id = uid(); c.name = p.name + " (Kopie)"; plans.push(c); persistPlans(); closeSheet(); renderHome(); toast("Plan dupliziert"); });
    add("Als Datei exportieren", () => { closeSheet(); shareFile(`hypr-plan-${p.id}.json`, { app: "HyPr", type: "plan", plan: p }); });
    add("Löschen", () => confirmSheet("Plan löschen?", `„${p.name}“ wird entfernt. Gespeicherte Trainings bleiben in der Analyse.`, "Löschen", () => { plans = plans.filter(x => x.id !== p.id); persistPlans(); renderHome(); toast("Plan gelöscht"); }, true), "danger");
    s.appendChild(m);
  });
}

/* ---------- Plan-Editor ---------- */
function openEditor(plan) {
  const isNew = !plan;
  const draft = plan ? JSON.parse(JSON.stringify(plan)) : { id: uid(), name: "", doubles: false, description: "", steps: [{ kind: "run", name: "Lauf 1", amount: "1 km", distM: 1000, weight: "", note: "" }] };
  openSheet(s => {
    s.dataset.locked = "1";
    s.appendChild(h("h2", null, isNew ? "Neuer Plan" : "Plan bearbeiten"));
    const f = (label, input) => { const d = h("div", "field"); const l = h("label", null, label); l.htmlFor = input.id; d.append(l, input); return d; };
    const name = h("input"); name.id = "edName"; name.value = draft.name; name.placeholder = "z.B. Hyrox Dienstag";
    const desc = h("textarea"); desc.id = "edDesc"; desc.rows = 2; desc.value = draft.description || "";
    const sw = h("label", "switch"); const cb = h("input"); cb.type = "checkbox"; cb.id = "edDoubles"; cb.checked = !!draft.doubles; sw.append(cb, document.createTextNode("Doubles-Training"));
    s.append(f("Name", name), f("Beschreibung", desc), sw);
    s.appendChild(h("h3", null, "Abschnitte"));
    const box = h("div", "plan-list"); s.appendChild(box);
    const renderSteps = () => {
      box.innerHTML = "";
      draft.steps.forEach((st, i) => {
        const card = h("div", "ed-step"); card.style.borderLeftColor = `var(${kindVar(st.kind)})`;
        const kind = h("select"); kind.id = `edKind${i}`; Object.entries(KIND).forEach(([k, v]) => { const o = h("option", null, v); o.value = k; if (k === st.kind) o.selected = true; kind.appendChild(o); });
        kind.onchange = () => { st.kind = kind.value; renderSteps(); };
        const nm = h("input"); nm.id = `edN${i}`; nm.value = st.name || ""; nm.placeholder = "Name"; nm.oninput = () => st.name = nm.value;
        const r1 = h("div", "ed-row"); r1.append(kind, nm);
        const am = h("input"); am.id = `edA${i}`; am.value = st.amount || ""; am.placeholder = "Menge (500 m)"; am.oninput = () => st.amount = am.value;
        const r2 = h("div", "ed-row3");
        if (st.kind === "run") {
          const dm = h("input"); dm.id = `edD${i}`; dm.type = "number"; dm.inputMode = "numeric"; dm.value = st.distM || ""; dm.placeholder = "Meter";
          dm.oninput = () => { st.distM = Number(dm.value) || 0; if (!am.dataset.touched) { st.amount = st.distM >= 1000 ? (st.distM / 1000).toLocaleString("de-CH") + " km" : st.distM + " m"; am.value = st.amount; } };
          am.addEventListener("input", () => am.dataset.touched = "1");
          r2.append(dm, am);
        } else {
          const wt = h("input"); wt.id = `edW${i}`; wt.value = st.weight || ""; wt.placeholder = "Gewicht"; wt.oninput = () => st.weight = wt.value;
          r2.append(am, wt);
        }
        const nt = h("input"); nt.id = `edT${i}`; nt.value = st.note || ""; nt.placeholder = "Notiz"; nt.oninput = () => st.note = nt.value; r2.appendChild(nt);
        const acts = h("div", "ed-acts");
        const mv = (d) => { const j = i + d; if (j < 0 || j >= draft.steps.length) return; [draft.steps[i], draft.steps[j]] = [draft.steps[j], draft.steps[i]]; renderSteps(); };
        const up = h("button", null, "↑"); up.setAttribute("aria-label", "nach oben"); up.onclick = () => mv(-1);
        const dn = h("button", null, "↓"); dn.setAttribute("aria-label", "nach unten"); dn.onclick = () => mv(1);
        const cp = h("button", null, "Kopie"); cp.onclick = () => { draft.steps.splice(i + 1, 0, JSON.parse(JSON.stringify(st))); renderSteps(); };
        const del = h("button", null, "Entfernen"); del.style.color = "var(--bad)"; del.onclick = () => { draft.steps.splice(i, 1); renderSteps(); };
        acts.append(up, dn, cp, del);
        card.append(r1, r2, acts); box.appendChild(card);
      });
    };
    renderSteps();
    const addB = h("button", "btn ghost", "+ Abschnitt hinzufügen");
    addB.onclick = () => { const last = draft.steps[draft.steps.length - 1]; draft.steps.push(last ? Object.assign({}, last, { name: "" }) : { kind: "station", name: "", amount: "" }); renderSteps(); };
    s.appendChild(addB);
    const msg = h("p"); msg.style.color = "var(--bad)";
    const row = h("div", "btn-row");
    const cancel = h("button", "btn ghost", "Abbrechen"); cancel.onclick = () => { delete $("sheet").dataset.locked; closeSheet(); };
    const ok = h("button", "btn", "Speichern");
    ok.onclick = () => {
      draft.name = name.value.trim(); draft.description = desc.value.trim(); draft.doubles = cb.checked;
      draft.steps = draft.steps.filter(x => (x.name || "").trim() || (x.amount || "").trim());
      if (!draft.name) { msg.textContent = "Gib dem Plan einen Namen."; return; }
      if (!draft.steps.length) { msg.textContent = "Ein Plan braucht mindestens einen Abschnitt."; return; }
      draft.steps.forEach((x, i) => { if (!x.name) x.name = KIND[x.kind] + " " + (i + 1); });
      const idx = plans.findIndex(x => x.id === draft.id); if (idx >= 0) plans[idx] = draft; else plans.push(draft);
      persistPlans(); delete $("sheet").dataset.locked; closeSheet(); renderHome(); toast(isNew ? "Plan angelegt" : "Plan gespeichert");
    };
    row.append(cancel, ok); s.append(msg, row);
  });
}
$("btnNewPlan").onclick = () => openEditor(null);
$("btnImportPlan").onclick = () => { $("filePlan").value = ""; $("filePlan").click(); };
$("filePlan").onchange = async () => {
  try {
    const data = await readJsonFile($("filePlan"));
    const list = Array.isArray(data) ? data : data.plans ? data.plans : data.plan ? [data.plan] : [data];
    let n = 0;
    list.forEach(p => {
      if (!p || typeof p.name !== "string" || !Array.isArray(p.steps) || !p.steps.length) return;
      const plan = { id: p.id && !planById(p.id) ? String(p.id) : uid(), name: p.name + (p.id && planById(p.id) ? " (Import)" : ""), doubles: !!p.doubles, description: p.description || "",
        steps: p.steps.map(s => ({ kind: KIND[s.kind] ? s.kind : "other", name: String(s.name || ""), amount: String(s.amount || ""), distM: Number(s.distM) || 0, weight: String(s.weight || ""), note: String(s.note || "") })) };
      plans.push(plan); n++;
    });
    if (!n) throw new Error("Kein gültiger Plan gefunden (braucht „name“ und „steps“)");
    persistPlans(); renderHome(); toast(n === 1 ? "Plan importiert" : n + " Pläne importiert");
  } catch (e) { toast("Import fehlgeschlagen: " + e.message); }
};

/* ---------------- TRAINING ---------------- */
let ticker = null;
function stepStart() { return active.marks.length ? active.marks[active.marks.length - 1] : active.startedAt; }
function renderTrain() {
  const has = !!active;
  $("trainEmpty").hidden = has; $("trainActive").hidden = !has;
  $("tabDot").hidden = !(active && active.status === "running");
  if (!has) { stopTicker(); return; }
  const p = active.plan, n = p.steps.length, cur = active.marks.length;
  $("trainTitle").textContent = p.name;
  $("trainPlanMeta").textContent = (p.doubles ? "Doubles · " : "") + (active.status === "running" ? `Abschnitt ${Math.min(cur + 1, n)} von ${n}` : `${n} Abschnitte · bereit`);
  $("progressBar").style.width = (cur / n * 100) + "%";
  const ol = $("stepList"); ol.innerHTML = "";
  let curEl = null;
  p.steps.forEach((s, i) => {
    const li = h("li", "step"); const k = h("i", "k"); k.style.background = `var(${kindVar(s.kind)})`;
    const body = h("div", "body");
    const state = i < cur ? "done" : i === cur ? "current" : i === cur + 1 ? "next" : "";
    if (state) li.classList.add(state);
    if (active.status === "running" && state === "current") body.appendChild(h("span", "badge", "Jetzt"));
    if (active.status !== "running" && i === 0) { li.classList.add("next"); body.appendChild(h("span", "badge", "Start")); }
    if (state === "next" && active.status === "running") body.appendChild(h("span", "badge", "Als Nächstes"));
    body.appendChild(h("div", "name", s.name));
    const det = [s.amount, s.weight, s.note].filter(Boolean).join(" · "); if (det) body.appendChild(h("div", "det", det));
    const t = h("div", "time");
    if (i < cur) t.textContent = fmt((active.marks[i] - (i ? active.marks[i - 1] : active.startedAt)) / 1000);
    else if (i === cur && active.status === "running") { t.id = "curStepTime"; t.textContent = "0:00"; }
    else t.textContent = KIND[s.kind] || "";
    li.append(k, body, t); ol.appendChild(li); if (state === "current" || (active.status !== "running" && i === 0)) curEl = li;
  });
  const main = $("btnMain");
  main.classList.toggle("finish", active.status === "running" && cur === n - 1);
  main.textContent = active.status !== "running" ? "Training starten" : cur === n - 1 ? "Fertig → Training abschliessen" : "Fertig → nächster Abschnitt";
  $("btnUndo").disabled = active.status !== "running";
  $("tStepLabel").textContent = active.status === "running" ? (p.steps[cur] ? p.steps[cur].name : "") : "Abschnitt";
  if (curEl) requestAnimationFrame(() => { const top = curEl.offsetTop - ol.offsetTop - 70; ol.scrollTo({ top: Math.max(0, top), behavior: "smooth" }); });
  tick(); if (active.status === "running") startTicker(); else stopTicker();
}
function tick() {
  if (!active || active.status !== "running") { $("tTotal").textContent = "0:00"; $("tStep").textContent = "0:00"; return; }
  const now = Date.now();
  $("tTotal").textContent = fmt((now - active.startedAt) / 1000);
  const st = fmt((now - stepStart()) / 1000); $("tStep").textContent = st;
  const c = $("curStepTime"); if (c) c.textContent = st;
}
function startTicker() { if (!ticker) ticker = setInterval(tick, 250); }
function stopTicker() { clearInterval(ticker); ticker = null; }
document.addEventListener("visibilitychange", () => { if (!document.hidden && current === "train") renderTrain(); });

$("btnMain").addEventListener("click", () => {
  if (!active) return;
  const now = Date.now();
  if (active.status !== "running") { active.status = "running"; active.startedAt = now; active.marks = []; beep(660, .15); }
  else { active.marks.push(now); beep(active.marks.length === active.plan.steps.length ? 1046 : 880); }
  persistActive();
  if (active.marks.length >= active.plan.steps.length) { stopTicker(); renderTrain(); finishSheet(); return; }
  renderTrain();
});
$("btnUndo").addEventListener("click", () => {
  if (!active || active.status !== "running") return;
  if (active.marks.length) active.marks.pop(); else { active.status = "ready"; active.startedAt = null; }
  persistActive(); renderTrain(); toast("Letzter Tipp rückgängig gemacht");
});
$("btnAbort").addEventListener("click", () => {
  if (!active) return;
  confirmSheet("Training abbrechen?", active.status === "running" ? "Die Zeiten dieses Trainings werden nicht gespeichert." : "Der Plan wird geschlossen.", "Training abbrechen", () => { active = null; persistActive(); renderTrain(); go("home"); }, true);
});

function finishSheet() {
  const p = active.plan, marks = active.marks, start = active.startedAt;
  const splits = p.steps.map((s, i) => ({ i, name: s.name, kind: s.kind, distM: s.kind === "run" ? (s.distM || 0) : 0, sec: Math.round((marks[i] - (i ? marks[i - 1] : start)) / 10) / 100 }));
  const total = (marks[marks.length - 1] - start) / 1000;
  const runs = splits.filter(s => s.kind === "run" && s.distM);
  const pace = runs.length ? runs.reduce((a, s) => a + s.sec, 0) / runs.reduce((a, s) => a + s.distM, 0) * 1000 : null;
  const prev = sessionsOf(p.id); const best = prev.length ? Math.min(...prev.map(s => s.totalSec)) : null;
  openSheet(s => {
    s.dataset.locked = "1";
    s.appendChild(h("h2", null, "Training geschafft"));
    s.appendChild(h("p", null, best == null ? "Erstes Training mit diesem Plan." : total < best ? `Neue Bestzeit – ${fmt(best - total)} schneller als bisher.` : `${fmt(total - best)} über deiner Bestzeit (${fmt(best)}).`));
    const sum = h("div", "summary");
    const k = (l, v) => { const d = h("div", "kpi"); d.append(h("span", null, l), h("b", null, v)); return d; };
    sum.append(k("Gesamt", fmt(total)), k("Abschnitte", String(splits.length)), k("Ø Pace", pace ? fmt(pace) + "/km" : "–"));
    s.appendChild(sum);
    const fl = h("div", "fields");
    const mk = (id, label, ph) => { const d = h("div", "field"); const l = h("label", null, label); l.htmlFor = id; const i = h("input"); i.id = id; i.type = "number"; i.inputMode = "numeric"; i.placeholder = ph; d.append(l, i); return d; };
    const rpeD = h("div", "field"); const rl = h("label", null, "RPE (1–10)"); rl.htmlFor = "finRpe"; const rs = h("select"); rs.id = "finRpe"; rs.appendChild(h("option", null, "–")); for (let i = 1; i <= 10; i++) { const o = h("option", null, String(i)); o.value = i; rs.appendChild(o); } rpeD.append(rl, rs);
    fl.append(mk("finHr", "Ø-Puls", "z.B. 150"), mk("finHrMax", "Max-Puls", "z.B. 178"), rpeD);
    s.appendChild(fl);
    s.appendChild(h("p", null, "Puls von deiner Huawei Watch übertragen – optional, du kannst ihn auch leer lassen."));
    const row = h("div", "btn-row");
    const discard = h("button", "btn ghost", "Verwerfen");
    discard.onclick = () => { if (discard.dataset.armed) { delete $("sheet").dataset.locked; closeSheet(); active = null; persistActive(); go("home"); toast("Training verworfen"); } else { discard.dataset.armed = "1"; discard.textContent = "Wirklich verwerfen?"; } };
    const ok = h("button", "btn", "In Analyse speichern");
    ok.onclick = () => {
      const num = id => { const v = Number($(id).value); return $(id).value && isFinite(v) && v > 0 ? Math.round(v) : null; };
      const sess = { id: uid(), planId: p.id, planName: p.name, date: new Date(start).toISOString(), totalSec: Math.round(total * 10) / 10, splits, hrAvg: num("finHr"), hrMax: num("finHrMax"), rpe: rs.value === "–" ? null : Number(rs.value) };
      sessions.push(sess); if (!persistSessions()) return;
      active = null; persistActive(); save(KEY.filter, p.id);
      delete $("sheet").dataset.locked; closeSheet(); go("stats"); toast("Training gespeichert");
    };
    row.append(discard, ok); s.appendChild(row);
  });
}

/* ---------------- ANALYSE ---------------- */
function weekStart(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x.getTime(); }
function renderStats() {
  let filter = load(KEY.filter, "all");
  const planIds = [...new Set(sessions.map(s => s.planId))];
  if (filter !== "all" && !planIds.includes(filter)) filter = "all";
  // Chips
  const chips = $("planFilter"); chips.innerHTML = "";
  const chip = (id, label) => { const b = h("button", "chip", label); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(filter === id)); b.onclick = () => { save(KEY.filter, id); renderStats(); }; chips.appendChild(b); };
  chip("all", "Alle");
  planIds.forEach(id => { const p = planById(id); const nm = p ? p.name : (sessions.find(s => s.planId === id) || {}).planName || "Plan"; chip(id, nm); });
  const list = (filter === "all" ? sessions : sessions.filter(s => s.planId === filter)).slice().sort((a, b) => a.date < b.date ? -1 : 1);

  // KPIs
  const now = Date.now(), wk = weekStart(now);
  const thisWeek = sessions.filter(s => new Date(s.date).getTime() >= wk).length;
  const min4 = sessions.filter(s => new Date(s.date).getTime() >= wk - 21 * 864e5).reduce((a, s) => a + s.totalSec / 60, 0);
  const k = $("kpis"); k.innerHTML = "";
  const kpi = (l, v, sm) => { const d = h("div", "kpi"); d.append(h("span", null, l), h("b", null, v)); if (sm) d.appendChild(h("small", null, sm)); k.appendChild(d); };
  kpi("Trainings", String(list.length), filter === "all" ? "gesamt" : "mit diesem Plan");
  kpi("Diese Woche", String(thisWeek), "Trainings");
  kpi("4 Wochen", String(Math.round(min4)), "Minuten");

  // Gesamtzeit
  $("cardTotal").hidden = false;
  if (filter === "all") {
    $("totalSub").textContent = "Wähle oben einen Plan, um seine Zeiten zu vergleichen.";
    Charts.lineChart($("chTotal"), { points: [], emptyText: "Gesamtzeiten erscheinen pro Plan." });
  } else {
    const best = list.length ? Math.min(...list.map(s => s.totalSec)) : null;
    $("totalSub").textContent = list.length ? `Bestzeit ${fmt(best)} · zuletzt ${fmt(list[list.length - 1].totalSec)}. Tiefer ist schneller.` : "";
    Charts.lineChart($("chTotal"), { points: list.map(s => ({ t: new Date(s.date).getTime(), y: s.totalSec / 60, tip: `${fmtDate(s.date)} · ${fmt(s.totalSec)}` })), yFmt: v => Math.round(v) + "′", best: true, lowerIsBetter: true, emptyText: "Noch kein Training mit diesem Plan." });
  }

  // Splits
  const st = $("splitTable"); st.innerHTML = "";
  const withSplits = list.filter(s => s.splits && s.splits.length);
  if (filter === "all") { $("splitSub").textContent = "Wähle oben einen Plan."; }
  else if (!withSplits.length) { $("splitSub").textContent = "Noch keine Stationszeiten – die kommen mit dem ersten Training in der App."; }
  else {
    const last = withSplits[withSplits.length - 1], prev = withSplits[withSplits.length - 2];
    $("splitSub").textContent = `Letztes Training (${fmtDate(last.date)})` + (prev ? ` vs. davor (${fmtDate(prev.date)}). Strich = Bestzeit.` : ". Strich = Bestzeit.");
    const keys = document.createElement("div"); keys.className = "legend-keys";
    ["run", "station", "erg", "other", "rest"].filter(kk => last.splits.some(x => x.kind === kk)).forEach(kk => { const sp = h("span"); const i = h("i"); i.style.background = `var(${kindVar(kk)})`; sp.append(i, document.createTextNode(KIND[kk])); keys.appendChild(sp); });
    st.appendChild(keys);
    const maxSec = Math.max(...last.splits.map(x => x.sec), 1);
    last.splits.forEach(sp => {
      const same = withSplits.map(s => s.splits[sp.i]).filter(x => x && x.name === sp.name);
      const best = Math.min(...same.map(x => x.sec));
      const pv = prev && prev.splits[sp.i] && prev.splits[sp.i].name === sp.name ? prev.splits[sp.i].sec : null;
      const row = h("div", "split");
      row.append(h("div", "sn", sp.name), h("div", "sv", fmt(sp.sec)));
      const bar = h("div", "sbar"); const fill = h("i"); fill.style.width = (sp.sec / maxSec * 100) + "%"; fill.style.background = `var(${kindVar(sp.kind)})`; bar.appendChild(fill);
      if (same.length > 1) { const u = h("u"); u.style.left = `calc(${best / maxSec * 100}% - 1px)`; bar.appendChild(u); }
      row.appendChild(bar);
      if (pv != null) { const d = sp.sec - pv; const sd = h("div", "sd"); const span = h("span", d <= 0 ? "delta-good" : "delta-bad", (d <= 0 ? "−" : "+") + fmt(Math.abs(d))); sd.append(span, document.createTextNode(" vs. davor · Bestzeit " + fmt(best))); row.appendChild(sd); }
      st.appendChild(row);
    });
  }

  // Pace
  const pacePts = list.map(s => { const r = (s.splits || []).filter(x => x.kind === "run" && x.distM); if (!r.length) return null; const p = r.reduce((a, x) => a + x.sec, 0) / r.reduce((a, x) => a + x.distM, 0) * 1000; return { t: new Date(s.date).getTime(), y: p / 60, tip: `${fmtDate(s.date)} · ${fmt(p)}/km · ${s.planName}` }; }).filter(Boolean);
  Charts.lineChart($("chPace"), { points: pacePts, yFmt: v => fmt(v * 60), color: "--k-run", best: true, lowerIsBetter: true, yw: 40, emptyText: "Erscheint, sobald du ein Training mit Laufabschnitten abschliesst." });

  // Wochen
  const weeks = []; for (let i = 11; i >= 0; i--) weeks.push(wk - i * 7 * 864e5);
  const wkMin = weeks.map(w => list.filter(s => { const t = new Date(s.date).getTime(); return t >= w && t < w + 7 * 864e5; }));
  Charts.barChart($("chWeek"), { bars: weeks.map((w, i) => ({ label: new Date(w).toLocaleDateString("de-CH", { day: "numeric", month: "numeric" }), value: Math.round(wkMin[i].reduce((a, s) => a + s.totalSec / 60, 0)), highlight: i === 11, tip: `Woche ab ${new Date(w).toLocaleDateString("de-CH", { day: "numeric", month: "short" })}: ${Math.round(wkMin[i].reduce((a, s) => a + s.totalSec / 60, 0))} min · ${wkMin[i].length} Trainings` })), yFmt: v => Math.round(v) + "′", emptyText: "Noch keine Trainings in den letzten 12 Wochen." });
  const active12 = wkMin.filter(x => x.length).length;
  $("weekMeta").textContent = `${wkMin.reduce((a, x) => a + x.length, 0)} Trainings in 12 Wochen · ${active12} aktive Wochen`;

  // Puls
  const hrPts = list.filter(s => s.hrAvg).map(s => ({ t: new Date(s.date).getTime(), y: s.hrAvg, label: s.rpe ? "RPE " + s.rpe : null, tip: `${fmtDate(s.date)} · Ø ${s.hrAvg}` + (s.hrMax ? ` / max ${s.hrMax}` : "") + " bpm" + (s.rpe ? ` · RPE ${s.rpe}` : "") }));
  Charts.lineChart($("chHr"), { points: hrPts, yFmt: v => String(Math.round(v)), color: "--k-other", yw: 36, emptyText: "Trag nach dem Training deinen Puls ein, dann erscheint er hier." });

  // Verlauf
  const hi = $("history"); hi.innerHTML = "";
  if (!list.length) hi.appendChild(h("p", "card-sub", "Noch keine Trainings gespeichert."));
  list.slice().reverse().forEach(s => {
    const row = h("div", "hist"); const l = h("div");
    l.append(h("div", "hn", s.planName), h("div", "hd", fmtDate(s.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) + (s.hrAvg ? ` · Ø ${s.hrAvg} bpm` : "") + (s.rpe ? ` · RPE ${s.rpe}` : "") + (s.note ? ` · ${s.note}` : "")));
    row.append(l, h("b", null, fmt(s.totalSec)));
    const acts = h("div", "acts"); const del = h("button", "link-btn danger", "Löschen");
    del.onclick = () => { if (del.dataset.armed) { sessions = sessions.filter(x => x.id !== s.id); persistSessions(); renderStats(); toast("Training gelöscht"); } else { del.dataset.armed = "1"; del.textContent = "Sicher löschen?"; setTimeout(() => { if (del.isConnected) { delete del.dataset.armed; del.textContent = "Löschen"; } }, 3000); } };
    acts.appendChild(del); row.appendChild(acts); hi.appendChild(row);
  });
}
$("btnBackup").onclick = () => shareFile(`hypr-backup-${new Date().toISOString().slice(0, 10)}.json`, { app: "HyPr", type: "backup", version: 1, exportedAt: new Date().toISOString(), plans, sessions });
$("btnRestore").onclick = () => { $("fileBackup").value = ""; $("fileBackup").click(); };
$("fileBackup").onchange = async () => {
  try {
    const d = await readJsonFile($("fileBackup"));
    if (!d || d.app !== "HyPr" || !Array.isArray(d.plans) || !Array.isArray(d.sessions)) throw new Error("Keine HyPr-Backup-Datei");
    confirmSheet("Backup einspielen?", `Ersetzt deine aktuellen Daten durch ${d.plans.length} Pläne und ${d.sessions.length} Trainings aus dem Backup.`, "Ersetzen", () => { plans = d.plans; sessions = d.sessions; persistPlans(); persistSessions(); renderStats(); toast("Backup eingespielt"); }, true);
  } catch (e) { toast("Import fehlgeschlagen: " + e.message); }
};
let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (current === "stats") renderStats(); }, 150); });

/* ---------------- Start ---------------- */
go(active && active.status === "running" ? "train" : "home");
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
