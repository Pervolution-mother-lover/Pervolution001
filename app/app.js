// Pervolution Coach (PWA): onboarding -> 7-day plan -> today -> log -> adapt -> dashboard -> Thai coach chat.
// All data stays in this device's localStorage.
(() => {
  "use strict";
  const KEY = "pervo_app_v1";
  const $ = (s, r = document) => r.querySelector(s);
  const NS = "http://www.w3.org/2000/svg";

  const h = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, "");
      else n.setAttribute(k, v);
    }
    kids.flat(Infinity).forEach(c => {
      if (c == null || c === false) return;
      n.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
    return n;
  };
  const svg = (tag, attrs, ...kids) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
    kids.forEach(c => { if (c != null) n.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return n;
  };

  /* ---------- state ---------- */
  const fresh = () => ({ v: 1, profile: null, plan: null, logs: [], sessions: [], weeks: [], reviews: [], chat: [], avoidIds: [], showReview: false });
  const load = () => {
    try { const s = JSON.parse(localStorage.getItem(KEY)); return s ? Object.assign(fresh(), s) : fresh(); }
    catch { return fresh(); }
  };
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  let tab = "today", editing = false, draft = {}, apiMode = "unknown", deferredPrompt = null;

  /* ---------- dates / labels ---------- */
  const pad2 = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);
  const thDate = s => new Date(s + "T00:00:00").toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short" });
  const shortDate = s => new Date(s + "T00:00:00").toLocaleDateString("th-TH", { day: "numeric", month: "short" });
  const GOAL_TH = { strength: "เพิ่มแรง", muscle: "เพิ่มกล้ามเนื้อ", fatloss: "ลดไขมัน", general: "สุขภาพและความฟิต" };
  const EQUIP_TH = { gym: "ยิมครบ", db: "ดัมเบลที่บ้าน", bw: "ไม่มีอุปกรณ์" };
  const EXP_TH = { beginner: "มือใหม่", intermediate: "ปานกลาง", advanced: "ขั้นสูง" };
  const INJ_TH = { knee: "เข่า", shoulder: "ไหล่", back: "หลังล่าง" };
  const RPE_TH = {
    1: "เบามาก", 2: "เบามาก", 3: "เบา", 4: "เบา", 5: "พอดี ๆ (เหลืออีกเกิน 4 ครั้ง)", 6: "ค่อนข้างสบาย (เหลือประมาณ 4 ครั้ง)",
    7: "หนักกำลังดี (เหลือประมาณ 3 ครั้ง)", 8: "หนัก (เหลือประมาณ 2 ครั้ง)", 9: "หนักมาก (เหลืออีก 1 ครั้ง)", 10: "สุดแรง (ไม่เหลือเลย)"
  };

  /* ---------- exercise library ---------- */
  // id|name|pattern|equipment|avoid when injured|compound|level(b/-/a)|kind(kg/bw/time)
  const LIB = [
    "bb_squat|Barbell Squat|squat|gym|knee,back|1|a|kg",
    "leg_press|Leg Press|squat|gym|knee|1|b|kg",
    "goblet|Goblet Squat|squat|db|knee|1|b|kg",
    "bw_squat|Bodyweight Squat|squat|bw||1|-|bw",
    "rdl|Romanian Deadlift|hinge|gym|back|1|a|kg",
    "db_rdl|Dumbbell Romanian Deadlift|hinge|db,gym|back|1|b|kg",
    "bw_hinge|Hip Hinge (ไม่ใช้น้ำหนัก)|hinge|bw||1|b|bw",
    "hip_thrust|Hip Thrust|glute|gym,db||1|-|kg",
    "glute_bridge|Glute Bridge|glute|bw||0|b|bw",
    "bench|Bench Press|hpush|gym|shoulder|1|-|kg",
    "db_bench|Dumbbell Bench Press|hpush|gym|shoulder|1|-|kg",
    "db_floor|Dumbbell Floor Press|hpush|db||1|b|kg",
    "pushup|Push-up|hpush|bw|shoulder|1|a|bw",
    "incline_pu|Incline Push-up (มือยกสูง)|hpush|bw||1|b|bw",
    "ohp|Overhead Press|vpush|gym|shoulder,back|1|a|kg",
    "db_ohp|Dumbbell Shoulder Press|vpush|gym,db|shoulder|1|-|kg",
    "pike|Pike Push-up|vpush|bw|shoulder|1|-|bw",
    "bb_row|Barbell Row|hpull|gym|back|1|a|kg",
    "cable_row|Seated Cable Row|hpull|gym||1|b|kg",
    "db_row|One-Arm Dumbbell Row|hpull|gym,db||1|-|kg",
    "inv_row|Inverted Row (บาร์ต่ำ/โต๊ะที่แข็งแรง)|hpull|bw||1|-|bw",
    "lat_pd|Lat Pulldown|vpull|gym||1|b|kg",
    "pullup|Pull-up (ถ้ามีบาร์)|vpull|gym|shoulder|1|a|bw",
    "pullover|Dumbbell Pullover|vpull|db||0|-|kg",
    "split_db|Dumbbell Split Squat|lunge|db,gym|knee|1|-|kg",
    "split_bw|Split Squat (ไม่ใช้น้ำหนัก)|lunge|bw|knee|1|-|bw",
    "stepup_db|Dumbbell Step-up|lunge|db,gym||1|-|kg",
    "stepup_bw|Step-up (ขั้นบันได/เก้าอี้ที่มั่นคง)|lunge|bw||1|b|bw",
    "plank|Plank|core|bw,db,gym||0|-|time",
    "dead_bug|Dead Bug|core|bw,db,gym||0|b|bw",
    "db_curl|Dumbbell Curl|bicep|db,gym||0|-|kg",
    "pushdown|Triceps Pushdown|tricep|gym||0|-|kg",
    "db_ext|Overhead Triceps Extension|tricep|db,gym|shoulder|0|-|kg",
    "close_pu|Close-grip Push-up|tricep|bw|shoulder|0|-|bw",
    "lat_raise|Lateral Raise|delt|db,gym|shoulder|0|-|kg",
    "face_pull|Face Pull|delt|gym||0|b|kg",
    "rear_fly|Rear Delt Fly (ดัมเบล)|delt|db||0|-|kg",
    "calf_gym|Standing Calf Raise|calf|gym||0|-|kg",
    "calf_db|Dumbbell Calf Raise|calf|db||0|-|kg",
    "calf_bw|Calf Raise (ไม่ใช้น้ำหนัก)|calf|bw||0|-|bw"
  ].map(s => {
    const [id, name, pattern, equip, avoid, comp, lvl, kind] = s.split("|");
    return { id, name, pattern, equip: equip.split(","), avoid: avoid ? avoid.split(",") : [], compound: comp === "1", lvl, kind };
  });

  const TEMPLATES = {
    fullA: ["squat", "hpush", "hpull", "hinge", "core", "delt", "calf"],
    fullB: ["hinge", "vpush", "vpull", "lunge", "core", "bicep", "tricep"],
    fullC: ["squat", "hpull", "hpush", "glute", "core", "delt", "tricep"],
    upper: ["hpush", "hpull", "vpush", "vpull", "delt", "bicep", "tricep"],
    lower: ["squat", "hinge", "lunge", "glute", "calf", "core", "core"],
    push: ["hpush", "vpush", "hpush", "delt", "tricep", "delt", "tricep"],
    pull: ["hpull", "vpull", "hpull", "delt", "bicep", "bicep", "core"],
    legs: ["squat", "hinge", "lunge", "glute", "calf", "core", "calf"]
  };
  const TITLES = { fullA: "Full Body A", fullB: "Full Body B", fullC: "Full Body C", upper: "ท่อนบน", lower: "ท่อนล่าง", push: "Push (ดัน)", pull: "Pull (ดึง)", legs: "Legs (ขา)" };
  const SPLITS = {
    2: ["fullA", "fullB"], 3: ["fullA", "fullB", "fullC"], 4: ["upper", "lower", "upper", "lower"],
    5: ["upper", "lower", "push", "pull", "legs"], 6: ["push", "pull", "legs", "push", "pull", "legs"]
  };
  const TRAIN_DAYS = { 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
  const COUNT = { 30: 4, 45: 5, 60: 6, 90: 7 };
  const LVL = { beginner: { b: 0, "-": 1, a: 2 }, intermediate: { "-": 0, b: 1, a: 1 }, advanced: { a: 0, "-": 1, b: 2 } };

  function candidates(pattern, prof, used, avoid) {
    const allowed = prof.equip === "gym" ? ["gym", "db", "bw"] : prof.equip === "db" ? ["db", "bw"] : ["bw"];
    return LIB.map((x, i) => ({ x, i }))
      .filter(({ x }) => x.pattern === pattern && x.equip.some(q => allowed.includes(q)) &&
        !x.avoid.some(a => prof.injuries.includes(a)) && !avoid.includes(x.id) && !used.has(x.id))
      .map(({ x, i }) => ({ x, i, s: Math.min(...x.equip.map(q => allowed.indexOf(q)).filter(k => k >= 0)) * 10 + LVL[prof.experience][x.lvl] }))
      .sort((a, b) => a.s - b.s || a.i - b.i)
      .map(o => o.x);
  }

  function prescribe(x, prof, main) {
    const g = prof.goal, exp = prof.experience;
    if (x.kind === "time") return { sets: 3, repMin: 30, repMax: 45, restSec: 45 };
    if (x.compound) {
      let r = g === "strength" ? { sets: 4, repMin: 4, repMax: 6, restSec: 150 }
        : g === "muscle" ? { sets: 3, repMin: 8, repMax: 10, restSec: 90 }
        : { sets: 3, repMin: 8, repMax: 12, restSec: 75 };
      if (x.kind === "bw") r = { sets: 3, repMin: 8, repMax: 15, restSec: 75 };
      if (exp === "beginner") r.sets = Math.min(r.sets, 3);
      if (exp === "advanced" && main && x.kind === "kg" && (g === "strength" || g === "muscle")) r.sets += 1;
      return r;
    }
    const rng = g === "strength" ? [8, 12] : [10, 15];
    return {
      sets: exp === "beginner" ? 2 : 3,
      repMin: x.kind === "bw" ? 10 : rng[0], repMax: x.kind === "bw" ? 20 : rng[1],
      restSec: g === "fatloss" ? 45 : 60
    };
  }

  function buildDay(key, variant, prof, avoid) {
    const budget = COUNT[prof.minutes] || 5, used = new Set(), out = [];
    const add = x => {
      used.add(x.id);
      const main = out.length < 2 && x.compound;
      out.push(Object.assign({ id: x.id, name: x.name, kind: x.kind, compound: x.compound, targetKg: null, note: "" }, prescribe(x, prof, main)));
    };
    for (const pat of TEMPLATES[key]) {
      if (out.length >= budget) break;
      const c = candidates(pat, prof, used, avoid);
      if (c.length) add(c[variant % c.length]);
    }
    for (const pat of ["core", "glute", "calf", "delt", "bicep", "tricep"]) {
      if (out.length >= budget) break;
      const c = candidates(pat, prof, used, avoid);
      if (c.length) add(c[0]);
    }
    return out;
  }

  function generateWeek(prof, weekNo, startDate, avoid) {
    const train = TRAIN_DAYS[prof.days], split = SPLITS[prof.days], occ = {};
    let k = 0;
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(startDate, i);
      if (train.includes(i)) {
        const key = split[k++];
        occ[key] = (occ[key] || 0) + 1;
        days.push({ idx: i, date, type: "train", key, title: TITLES[key], exercises: buildDay(key, occ[key] - 1, prof, avoid) });
      } else days.push({ idx: i, date, type: "rest", title: "วันพัก", exercises: [] });
    }
    return { week: weekNo, startDate, days };
  }

  /* ---------- adaptation ---------- */
  const rnd = (v, s) => Math.round(v / s) * s;
  const inPlan = (l, plan) => l.date >= plan.startDate && l.date <= addDays(plan.startDate, 6);
  function lastLogsByEx(plan) {
    const m = {};
    S.logs.filter(l => inPlan(l, plan)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).forEach(l => { m[l.exId] = l; });
    return m;
  }
  function markPain(byEx) {
    Object.values(byEx).forEach(l => { if (l.pain && !S.avoidIds.includes(l.exId)) S.avoidIds.push(l.exId); });
  }
  function computeNext(ex, lg) {
    const r = { kg: ex.targetKg, repMin: ex.repMin, repMax: ex.repMax, note: "" };
    if (ex.kind === "kg") {
      const kg = Number(lg.kg);
      if (!(kg > 0)) { r.note = "บันทึกน้ำหนักที่ใช้ เพื่อให้ปรับเป้าหมายได้แม่นขึ้น"; return r; }
      const s = kg >= 20 ? 2.5 : 1;
      if (lg.rpe >= 10 || lg.reps < ex.repMin) {
        let n = Math.max(s, rnd(kg * 0.95, s));
        if (n >= kg) n = kg - s;
        r.kg = Math.max(0, n);
        r.note = "ลดน้ำหนักลงเล็กน้อย ให้ทำครบครั้งด้วยฟอร์มสวย";
      } else if (lg.reps >= ex.repMax && lg.rpe <= 8) {
        r.kg = kg + (kg >= 60 ? 5 : kg >= 20 ? 2.5 : 1);
        r.note = "ทำได้ดี เพิ่มน้ำหนักขึ้นเล็กน้อย";
      } else if (lg.reps >= ex.repMax) {
        r.kg = kg; r.note = "ใช้น้ำหนักเดิมต่ออีกสัปดาห์ ให้คล่องก่อนเพิ่ม";
      } else if (lg.rpe <= 7) {
        r.kg = kg; r.note = `ใช้น้ำหนักเดิม ตั้งเป้า ${Math.min(Math.round(lg.reps) + 1, ex.repMax)} ครั้ง`;
      } else {
        r.kg = kg; r.note = "คงน้ำหนักเดิม เพิ่มจำนวนครั้งให้ถึงเป้า";
      }
    } else if (ex.kind === "bw") {
      if (lg.reps >= ex.repMax && lg.rpe <= 8) {
        r.repMin = Math.min(ex.repMin + 1, 20); r.repMax = Math.min(ex.repMax + 2, 25);
        r.note = "เพิ่มเป้าจำนวนครั้ง หรือลองท่าที่ยากขึ้น";
      } else if (lg.rpe >= 10 || lg.reps < ex.repMin) r.note = "ลดความยากลง เช่น ใช้ท่าที่ง่ายกว่า หรือพักให้นานขึ้น";
    } else if (ex.kind === "time") {
      if (lg.reps >= ex.repMax && lg.rpe <= 8) {
        r.repMin = Math.min(ex.repMin + 5, 80); r.repMax = Math.min(ex.repMax + 10, 90);
        r.note = "ทำได้ดี เพิ่มเวลาขึ้นเล็กน้อย";
      }
    }
    return r;
  }
  function adaptExercises(np, old, byEx, notes, keepRanges) {
    const oldEx = {};
    if (old) old.days.forEach(d => d.exercises.forEach(e => { oldEx[e.id] = e; }));
    np.days.forEach(d => d.exercises.forEach(ex => {
      const o = oldEx[ex.id];
      if (o) {
        if (ex.kind === "kg") ex.targetKg = o.targetKg;
        else if (keepRanges) { ex.repMin = o.repMin; ex.repMax = o.repMax; }
        if (o.deloaded) {
          if (ex.kind === "kg") ex.targetKg = o.baseKg;
          ex.note = "กลับมาใช้น้ำหนักปกติหลังสัปดาห์พักฟื้น";
          return;
        }
      }
      const lg = byEx[ex.id];
      if (lg && o) {
        const r = computeNext(o, lg);
        if (ex.kind === "kg") ex.targetKg = r.kg;
        else if (keepRanges) { ex.repMin = r.repMin; ex.repMax = r.repMax; }
        ex.note = r.note;
        if (r.note) notes.push(`${ex.name}: ${r.note}`);
      }
    }));
  }
  const trimAccessories = np => np.days.forEach(d => d.exercises.forEach((e, i) => { if (i >= 2) e.sets = Math.max(2, e.sets - 1); }));
  const deloadPlan = np => np.days.forEach(d => d.exercises.forEach(e => {
    e.deloaded = true; e.baseKg = e.targetKg;
    e.sets = Math.max(2, e.sets - 1);
    if (e.kind === "kg" && e.targetKg > 0) e.targetKg = rnd(e.targetKg * 0.9, e.targetKg >= 20 ? 2.5 : 1);
  }));

  function planStats(plan, today, whole) {
    const train = plan.days.filter(d => d.type === "train" && (whole || d.date <= today));
    const done = train.filter(d => d.status === "done").length;
    const wl = S.logs.filter(l => inPlan(l, plan));
    const avgRpe = wl.length ? wl.reduce((a, l) => a + Number(l.rpe), 0) / wl.length : null;
    return { planned: train.length, done, avgRpe };
  }
  function archiveWeek(plan, today) {
    const st = planStats(plan, today, false);
    if (!st.planned && !st.avgRpe) return;
    S.weeks = S.weeks.filter(w => w.startDate !== plan.startDate);
    S.weeks.push({ week: plan.week, startDate: plan.startDate, planned: st.planned, done: st.done, avgRpe: st.avgRpe });
    S.weeks.sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  }

  function startNextWeek() {
    const old = S.plan, prof = S.profile, today = iso(new Date());
    const st = planStats(old, today, true);
    const adherence = st.planned ? st.done / st.planned : 1;
    const byEx = lastLogsByEx(old);
    markPain(byEx);
    const k = Math.max(1, Math.floor(diffDays(old.startDate, today) / 7));
    const start = addDays(old.startDate, 7 * k), weekNo = old.week + 1;
    const np = generateWeek(prof, weekNo, start, S.avoidIds);
    const notes = [];
    adaptExercises(np, old, byEx, notes, true);
    const extra = [];
    Object.values(byEx).forEach(l => { if (l.pain) extra.push(`${l.name}: เจ็บระหว่างฝึก จึงเปลี่ยนท่าให้ ถ้ายังเจ็บต่อเนื่องควรพบแพทย์หรือนักกายภาพ`); });
    let headline = "ทำต่อเนื่องได้ดี ค่อย ๆ เพิ่มภาระตามผลจริง";
    if (weekNo % 4 === 0) { deloadPlan(np); headline = "สัปดาห์นี้เป็นสัปดาห์พักฟื้น ลดเซตและน้ำหนักลงเล็กน้อยเพื่อให้ร่างกายฟื้นตัว"; }
    else if (adherence < 0.5) { trimAccessories(np); headline = "สัปดาห์ที่แล้วทำได้น้อยกว่าครึ่ง ผมลดปริมาณลงให้กลับเข้าจังหวะได้ง่ายขึ้น"; }
    else if (st.avgRpe != null && st.avgRpe >= 9) { trimAccessories(np); headline = "ความหนักเฉลี่ยสูงมาก ผมลดจำนวนเซตท่าเสริมลงเพื่อป้องกันความล้าสะสม"; }
    else if (adherence >= 0.8 && st.avgRpe != null && st.avgRpe <= 8) headline = "ทำได้ดีมาก ผมเพิ่มเป้าหมายให้ตามผลจริง";
    archiveWeek(old, today);
    S.reviews.push({ week: old.week, startDate: old.startDate, planned: st.planned, done: st.done, avgRpe: st.avgRpe, headline, notes: notes.concat(extra) });
    S.plan = np; S.showReview = true; save(); render();
  }

  /* ---------- helpers for UI ---------- */
  const todayIso = () => iso(new Date());
  const findDay = date => S.plan.days.find(d => d.date === date);
  const logFor = (date, exId) => S.logs.find(l => l.date === date && l.exId === exId);
  const unit = ex => (ex.kind === "time" ? "วินาที" : "ครั้ง");
  const presText = ex => `${ex.sets} เซต × ${ex.repMin}-${ex.repMax} ${unit(ex)} · พัก ${ex.restSec} วิ`;
  const targetText = ex => ex.kind === "kg"
    ? (ex.targetKg > 0 ? `เป้าหมายน้ำหนัก: ${ex.targetKg} กก.` : "เริ่มจากน้ำหนักที่ยังเหลืออีก 2-3 ครั้งก่อนล้า (RPE 7)")
    : ex.kind === "bw" ? "ใช้น้ำหนักตัว" : null;
  const logText = l => `${l.kind === "kg" && l.kg != null ? l.kg + " กก. × " : ""}${l.reps} ${l.kind === "time" ? "วินาที" : "ครั้ง"} · ความหนัก ${l.rpe}/10${l.pain ? " · เจ็บ" : ""}`;
  const visibleEx = day => (day.short ? day.exercises.slice(0, 3) : day.exercises);
  const est1rm = (kg, reps) => (reps <= 1 ? kg : kg * (1 + reps / 30));
  const restTip = () => (S.profile.goal === "fatloss" ? "เดินเร็วหรือปั่นจักรยานเบา ๆ 30 นาที ช่วยเผาผลาญโดยไม่รบกวนการฟื้นตัว" : "พักผ่อน เดินเบา ๆ 20 นาที และยืดเหยียด นอนให้พอ 7-9 ชั่วโมง");

  function toast(msg) {
    const t = h("div", { class: "toast" }, msg);
    document.body.append(t);
    setTimeout(() => t.remove(), 2600);
  }
  function closeSheet() { const s = $("#sheet"); s.hidden = true; s.replaceChildren(); }
  function openSheet(...nodes) {
    const s = $("#sheet");
    s.replaceChildren(h("div", { class: "sheet-bg", onclick: closeSheet }), h("div", { class: "sheet-body" }, ...nodes));
    s.hidden = false;
  }

  /* ---------- onboarding ---------- */
  const QUESTIONS = [
    { key: "goal", title: "เป้าหมายหลัก", opts: [["strength", "เพิ่มแรง"], ["muscle", "เพิ่มกล้ามเนื้อ"], ["fatloss", "ลดไขมัน"], ["general", "สุขภาพทั่วไป"]] },
    { key: "days", title: "ซ้อมได้กี่วันต่อสัปดาห์", opts: [[2, "2 วัน"], [3, "3 วัน"], [4, "4 วัน"], [5, "5 วัน"], [6, "6 วัน"]] },
    { key: "minutes", title: "มีเวลาต่อครั้งเท่าไร", opts: [[30, "30 นาที"], [45, "45 นาที"], [60, "60 นาที"], [90, "90 นาที"]] },
    { key: "equip", title: "อุปกรณ์ที่มี", opts: [["gym", "ยิมครบ"], ["db", "ดัมเบลที่บ้าน"], ["bw", "ไม่มีอุปกรณ์"]] },
    { key: "experience", title: "ประสบการณ์เวทเทรนนิ่ง", opts: [["beginner", "มือใหม่ (ไม่ถึง 6 เดือน)"], ["intermediate", "6 เดือน-2 ปี"], ["advanced", "มากกว่า 2 ปี"]] }
  ];

  function viewOnboarding() {
    if (draft.goal == null && S.profile) draft = Object.assign({}, S.profile, { injuries: S.profile.injuries.slice() });
    if (!draft.injuries) draft.injuries = [];
    const wrap = h("div", { class: "stack" });
    wrap.append(h("div", { class: "hero-card" },
      h("h2", null, editing ? "ปรับแผนตามชีวิตตอนนี้" : "ตอบ 6 ข้อ แล้วเริ่มฝึกได้เลย"),
      h("p", { class: "muted" }, editing ? "แผน 7 วันใหม่จะเริ่มนับจากวันนี้ ประวัติเดิมยังอยู่ครบ" : "ผมจะสร้างแผนฝึก 7 วันให้ตรงกับเวลา อุปกรณ์ และประสบการณ์ของคุณ")));
    QUESTIONS.forEach((q, qi) => {
      const row = h("div", { class: "chips" });
      q.opts.forEach(([val, label]) => {
        const b = h("button", {
          type: "button", class: "chip" + (String(draft[q.key]) === String(val) ? " on" : ""),
          onclick: () => { draft[q.key] = val; row.querySelectorAll(".chip").forEach(c => c.classList.remove("on")); b.classList.add("on"); }
        }, label);
        row.append(b);
      });
      wrap.append(h("div", { class: "card" }, h("h3", null, `${qi + 1}. ${q.title}`), row));
    });
    const inj = h("div", { class: "chips" });
    Object.entries(INJ_TH).forEach(([k, label]) => {
      const b = h("button", {
        type: "button", class: "chip" + (draft.injuries.includes(k) ? " on" : ""),
        onclick: () => {
          const i = draft.injuries.indexOf(k);
          if (i >= 0) draft.injuries.splice(i, 1); else draft.injuries.push(k);
          b.classList.toggle("on", i < 0);
        }
      }, label);
      inj.append(b);
    });
    wrap.append(h("div", { class: "card" }, h("h3", null, "6. มีส่วนที่ต้องระวังไหม (เลือกได้หลายข้อ หรือเว้นว่าง)"), inj,
      h("p", { class: "muted small" }, "ผมจะหลีกเลี่ยงท่าที่กดทับส่วนนั้น แต่ไม่ใช่คำแนะนำทางการแพทย์ ถ้ามีอาการเจ็บควรปรึกษาแพทย์")));
    const err = h("p", { class: "error", hidden: true });
    wrap.append(err,
      h("button", { type: "button", class: "btn primary big", onclick: () => submitOnboarding(err) }, editing ? "สร้างแผนใหม่" : "สร้างแผน 7 วันของฉัน"));
    if (editing) wrap.append(h("button", { type: "button", class: "btn ghost", onclick: () => { editing = false; draft = {}; render(); } }, "ยกเลิก"));
    return wrap;
  }
  function submitOnboarding(err) {
    const need = QUESTIONS.find(q => draft[q.key] == null);
    if (need) { err.textContent = `กรุณาตอบข้อ: ${need.title}`; err.hidden = false; return; }
    const prof = { goal: draft.goal, days: Number(draft.days), minutes: Number(draft.minutes), equip: draft.equip, experience: draft.experience, injuries: draft.injuries.slice() };
    const old = S.plan, oldGoal = S.profile && S.profile.goal, today = todayIso();
    let byEx = {};
    if (old) { archiveWeek(old, today); byEx = lastLogsByEx(old); markPain(byEx); }
    S.profile = prof;
    const np = generateWeek(prof, old ? old.week : 1, today, S.avoidIds);
    if (old) adaptExercises(np, old, byEx, [], oldGoal === prof.goal);
    S.plan = np; editing = false; draft = {}; tab = "today"; save(); render();
  }

  /* ---------- TODAY ---------- */
  function viewToday() {
    const box = h("div", { class: "stack" }), p = S.plan, today = todayIso();
    if (S.showReview && S.reviews.length) box.append(reviewCard(S.reviews[S.reviews.length - 1]));
    if (today > addDays(p.startDate, 6)) {
      const st = planStats(p, today, true);
      box.append(h("div", { class: "card" },
        h("h2", null, `สัปดาห์ที่ ${p.week} จบแล้ว`),
        h("p", null, `ทำได้ ${st.done} จาก ${st.planned} วัน${st.avgRpe != null ? ` · ความหนักเฉลี่ย ${st.avgRpe.toFixed(1)}/10` : ""}`),
        h("p", { class: "muted" }, "กดเพื่อสรุปผลจริง แล้วผมจะปรับน้ำหนัก จำนวนเซต และท่าสำหรับสัปดาห์ถัดไป"),
        h("button", { class: "btn primary big", onclick: startNextWeek }, "สรุปผลและสร้างแผนสัปดาห์ถัดไป")));
      return box;
    }
    const day = findDay(today) || p.days[0];
    box.append(h("div", { class: "date-line" }, thDate(day.date)));
    if (day.type === "rest") {
      const nxt = p.days.find(d => d.type === "train" && d.date > day.date);
      box.append(h("div", { class: "card hero-card" }, h("h2", null, "วันนี้พัก 😴"), h("p", null, restTip()),
        nxt ? h("p", { class: "muted" }, `ถัดไป: ${thDate(nxt.date)} · ${nxt.title}`) : h("p", { class: "muted" }, "สัปดาห์นี้ฝึกครบแล้ว")));
      return box;
    }
    const exs = visibleEx(day);
    const doneCount = exs.filter(e => logFor(day.date, e.id)).length;
    box.append(h("div", { class: "card hero-card" },
      h("h2", null, `วันนี้: ${day.title}`),
      h("p", { class: "muted" }, `${exs.length} ท่า · ประมาณ ${S.profile.minutes} นาที${day.short ? " · โหมดฝึกสั้น" : ""}`),
      day.status === "done" ? h("span", { class: "tag ok" }, "ฝึกวันนี้เสร็จแล้ว ✓") : day.status === "skipped" ? h("span", { class: "tag" }, "ข้ามวันนี้") : h("span", { class: "tag" }, `บันทึกแล้ว ${doneCount}/${exs.length} ท่า`)));
    exs.forEach((ex, i) => box.append(exCard(ex, day, i)));
    if (!day.status) {
      box.append(
        h("button", { class: "btn primary big", disabled: doneCount === 0, onclick: () => finishDay(day) }, "จบการฝึกวันนี้"),
        h("button", { class: "btn ghost", onclick: () => openInconvenient(day) }, "วันนี้ไม่สะดวก"));
    } else if (day.status === "done") {
      box.append(h("button", { class: "btn ghost", onclick: () => { delete day.status; S.sessions = S.sessions.filter(s => s.date !== day.date); save(); render(); } }, "ยกเลิกสถานะเสร็จ (แก้ไขต่อ)"));
    }
    return box;
  }
  function exCard(ex, day, i) {
    const lg = logFor(day.date, ex.id), tt = targetText(ex);
    return h("div", { class: "card ex" + (lg ? " logged" : "") },
      h("div", { class: "ex-head" }, h("strong", null, `${i + 1}. ${ex.name}`), lg ? h("span", { class: "tag ok" }, "บันทึกแล้ว") : null),
      h("div", { class: "muted" }, presText(ex)),
      tt ? h("div", { class: "target" }, tt) : null,
      ex.note ? h("div", { class: "note" }, "💡 " + ex.note) : null,
      lg ? h("div", { class: "logline" }, "ครั้งนี้: " + logText(lg)) : null,
      h("button", { class: "btn " + (lg ? "ghost" : "primary"), onclick: () => openLog(ex, day) }, lg ? "แก้ไขบันทึก" : "บันทึกผล"));
  }
  function openLog(ex, day) {
    const ex0 = logFor(day.date, ex.id);
    const prev = S.logs.filter(l => l.exId === ex.id && l.kg > 0).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    const kgVal = ex0 ? ex0.kg : (ex.targetKg > 0 ? ex.targetKg : prev ? prev.kg : "");
    const kg = h("input", { type: "number", inputmode: "decimal", min: "0", max: "1000", step: "0.5", value: kgVal === "" || kgVal == null ? null : kgVal, id: "lg-kg" });
    const reps = h("input", { type: "number", inputmode: "numeric", min: "1", max: "300", step: "1", value: ex0 ? ex0.reps : null, id: "lg-reps" });
    const rpe = h("input", { type: "range", min: "1", max: "10", step: "1", value: ex0 ? ex0.rpe : 7, id: "lg-rpe" });
    const rpeLbl = h("div", { class: "rpe-lbl", id: "lg-rpe-lbl" });
    const setRpe = () => { rpeLbl.textContent = `${rpe.value}/10 · ${RPE_TH[rpe.value]}`; };
    rpe.addEventListener("input", setRpe); setRpe();
    const pain = h("input", { type: "checkbox", id: "lg-pain", checked: ex0 ? !!ex0.pain : false });
    const err = h("p", { class: "error", hidden: true });
    openSheet(
      h("h3", null, ex.name), h("p", { class: "muted" }, presText(ex)),
      ex.kind === "kg" ? h("label", null, "น้ำหนักที่ใช้ (กก.)", kg) : null,
      h("label", null, ex.kind === "time" ? "ทำได้เฉลี่ยกี่วินาทีต่อเซต" : "ทำได้เฉลี่ยกี่ครั้งต่อเซต", reps),
      h("label", null, "รู้สึกหนักแค่ไหน (RPE)", rpe), rpeLbl,
      h("label", { class: "check" }, pain, " รู้สึกเจ็บหรือไม่สบายตัวระหว่างท่านี้"),
      h("p", { class: "muted small" }, "ถ้าเจ็บแปลบ ให้หยุดท่านั้น ผมจะเปลี่ยนท่าให้สัปดาห์หน้า และถ้าไม่หายควรพบแพทย์"),
      err,
      h("div", { class: "row" },
        h("button", { class: "btn ghost", onclick: closeSheet }, "ยกเลิก"),
        h("button", { class: "btn primary", id: "lg-save", onclick: () => {
          const r = Number(reps.value), k = kg.value === "" ? 0 : Number(kg.value);
          if (!(r >= 1)) { err.textContent = "กรอกจำนวนที่ทำได้"; err.hidden = false; return; }
          if (ex.kind === "kg" && !(k >= 0)) { err.textContent = "น้ำหนักไม่ถูกต้อง"; err.hidden = false; return; }
          const entry = { date: day.date, week: S.plan.week, dayIdx: day.idx, exId: ex.id, name: ex.name, kind: ex.kind, kg: ex.kind === "kg" ? k : null, reps: r, rpe: Number(rpe.value), pain: pain.checked, sets: ex.sets };
          S.logs = S.logs.filter(l => !(l.date === entry.date && l.exId === entry.exId));
          S.logs.push(entry); save(); closeSheet(); render();
        } }, "บันทึก")));
  }
  function finishDay(day) {
    day.status = "done";
    S.sessions = S.sessions.filter(s => s.date !== day.date); S.sessions.push({ date: day.date, status: "done" });
    save(); render(); toast("เยี่ยมมาก! บันทึกการฝึกวันนี้แล้ว 💪");
  }
  function openInconvenient(day) {
    const msg = h("p", { class: "muted" });
    openSheet(h("h3", null, "วันนี้ไม่สะดวกใช่ไหม"), h("p", { class: "muted" }, "เลือกวิธีที่เหมาะกับวันนี้ที่สุด"),
      h("button", { class: "btn primary", onclick: () => { day.short = true; save(); closeSheet(); render(); toast("ปรับเป็นโหมดฝึกสั้น 3 ท่าหลักแล้ว"); } }, "ฝึกสั้นลง (3 ท่าหลัก)"),
      h("button", { class: "btn", onclick: () => {
        const nx = S.plan.days[day.idx + 1];
        if (S.logs.some(l => l.date === day.date)) { msg.textContent = "ย้ายไม่ได้ เพราะวันนี้บันทึกผลไปแล้ว ลองฝึกสั้นลงหรือจบการฝึกแทน"; return; }
        if (!nx || nx.status) { msg.textContent = "ย้ายไม่ได้ในวันสุดท้ายของสัปดาห์ ลองฝึกสั้นลงหรือข้ามวันนี้แทน"; return; }
        ["type", "key", "title", "exercises", "short"].forEach(f => { const t = day[f]; day[f] = nx[f]; nx[f] = t; });
        save(); closeSheet(); render(); toast("ย้ายตารางไปพรุ่งนี้แล้ว");
      } }, "ย้ายไปพรุ่งนี้"),
      h("button", { class: "btn ghost", onclick: () => {
        day.status = "skipped";
        S.sessions = S.sessions.filter(s => s.date !== day.date); S.sessions.push({ date: day.date, status: "skipped" });
        save(); closeSheet(); render();
      } }, "ข้ามวันนี้"),
      msg, h("button", { class: "btn ghost", onclick: closeSheet }, "ปิด"));
  }
  function reviewCard(r) {
    return h("div", { class: "card review" },
      h("h3", null, `สรุปสัปดาห์ที่ ${r.week}`),
      h("p", null, `ทำได้ ${r.done} จาก ${r.planned} วัน${r.avgRpe != null ? ` · ความหนักเฉลี่ย ${r.avgRpe.toFixed(1)}/10` : ""}`),
      h("p", { class: "strong" }, r.headline),
      r.notes.length ? h("ul", { class: "list" }, r.notes.slice(0, 8).map(n => h("li", null, n))) : null,
      h("button", { class: "btn ghost", onclick: () => { S.showReview = false; save(); render(); } }, "รับทราบ"));
  }

  /* ---------- PLAN ---------- */
  function viewPlan() {
    const box = h("div", { class: "stack" }), p = S.plan, today = todayIso(), pr = S.profile;
    box.append(h("div", { class: "card hero-card" },
      h("h2", null, `แผนสัปดาห์ที่ ${p.week}`),
      h("p", { class: "muted" }, `${GOAL_TH[pr.goal]} · ${pr.days} วัน/สัปดาห์ · ${pr.minutes} นาที · ${EQUIP_TH[pr.equip]} · ${EXP_TH[pr.experience]}${pr.injuries.length ? " · ระวัง: " + pr.injuries.map(i => INJ_TH[i]).join(", ") : ""}`)));
    p.days.forEach(d => {
      const tag = d.status === "done" ? h("span", { class: "tag ok" }, "ทำแล้ว") : d.status === "skipped" ? h("span", { class: "tag" }, "ข้าม") : d.date === today ? h("span", { class: "tag red" }, "วันนี้") : null;
      const det = h("details", { class: "card day", open: d.date === today && d.type === "train" },
        h("summary", null, h("span", null, `${thDate(d.date)} · ${d.title}`), tag),
        d.type === "rest" ? h("p", { class: "muted" }, restTip())
          : h("ul", { class: "list" }, d.exercises.map(e => h("li", null, h("strong", null, e.name), h("br"), h("span", { class: "muted" }, presText(e) + (e.targetKg > 0 ? ` · ${e.targetKg} กก.` : ""))))));
      box.append(det);
    });
    box.append(h("button", { class: "btn primary", onclick: () => { editing = true; draft = {}; render(); } }, "ชีวิตเปลี่ยน? ปรับแผนใหม่"));
    if (deferredPrompt) box.append(h("button", { class: "btn", onclick: async () => { deferredPrompt.prompt(); try { await deferredPrompt.userChoice; } catch {} deferredPrompt = null; render(); } }, "ติดตั้งแอปบนหน้าจอโฮม"));
    box.append(h("p", { class: "muted small" }, "iPhone: กดปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม” · Android: เมนู ⋮ แล้วเลือก “ติดตั้งแอป”"));
    box.append(h("button", { class: "btn ghost", onclick: exportData }, "ดาวน์โหลดข้อมูลสำรอง (JSON)"),
      h("button", { class: "btn danger", onclick: () => { if (confirm("ล้างข้อมูลทั้งหมดในเครื่องนี้? ย้อนกลับไม่ได้")) { try { localStorage.removeItem(KEY); } catch {} S = fresh(); tab = "today"; render(); } } }, "ล้างข้อมูลทั้งหมด"),
      h("p", { class: "muted small" }, "ข้อมูลเก็บในเครื่องนี้เท่านั้น ถ้าล้างข้อมูลเบราว์เซอร์หรือเปลี่ยนเครื่องจะหายไป แนะนำให้ดาวน์โหลดสำรองไว้เป็นระยะ"));
    return box;
  }
  function exportData() {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: "application/json" }));
      const a = h("a", { href: url, download: `pervolution-backup-${todayIso()}.json` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast("ดาวน์โหลดไม่สำเร็จ"); }
  }

  /* ---------- STATS ---------- */
  function lineChart(pts, label) {
    const W = 320, H = 160, P = 28, ys = pts.map(p => p.y), min = Math.min(...ys), max = Math.max(...ys), span = max - min || 1;
    const X = i => (pts.length === 1 ? W / 2 : P + (i * (W - 2 * P)) / (pts.length - 1));
    const Y = v => H - P - ((v - min) / span) * (H - 2 * P);
    const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img", "aria-label": "กราฟพัฒนาการ" });
    s.append(svg("polyline", { points: pts.map((p, i) => `${X(i)},${Y(p.y)}`).join(" "), fill: "none", stroke: "#e10600", "stroke-width": 3 }));
    pts.forEach((p, i) => s.append(svg("circle", { cx: X(i), cy: Y(p.y), r: 4, fill: "#fff" })));
    s.append(svg("text", { x: 4, y: 14, fill: "#a3a3a3", "font-size": 11 }, `${label}: สูงสุด ${Math.round(max * 10) / 10}`));
    s.append(svg("text", { x: P - 10, y: H - 8, fill: "#a3a3a3", "font-size": 11 }, shortDate(pts[0].x)));
    if (pts.length > 1) s.append(svg("text", { x: W - P - 30, y: H - 8, fill: "#a3a3a3", "font-size": 11 }, shortDate(pts[pts.length - 1].x)));
    return s;
  }
  function viewStats() {
    const box = h("div", { class: "stack" }), today = todayIso(), p = S.plan;
    const cur = planStats(p, today, true);
    const recs = S.weeks.slice(-6).concat([{ startDate: p.startDate, planned: cur.planned, done: cur.done, current: true }]);
    let streak = 0;
    for (let i = S.weeks.length - 1; i >= 0; i--) { const w = S.weeks[i]; if (w.planned && w.done / w.planned >= 0.7) streak++; else break; }
    const totalDone = S.sessions.filter(s => s.status === "done").length;
    box.append(h("div", { class: "grid3" },
      statBox(`${cur.done}/${cur.planned}`, "วันที่ฝึกสัปดาห์นี้"), statBox(String(totalDone), "ฝึกแล้วทั้งหมด"), statBox(String(streak), "สัปดาห์ติดต่อกัน ≥70%")));
    box.append(h("div", { class: "card" }, h("h3", null, "ความสม่ำเสมอรายสัปดาห์"),
      h("div", { class: "bars" }, recs.map(w => {
        const pct = w.planned ? Math.round((100 * w.done) / w.planned) : 0;
        return h("div", { class: "bar" + (w.current ? " cur" : "") }, h("span", { class: "pct" }, pct + "%"), h("div", { class: "track" }, h("div", { class: "fill", style: `height:${Math.max(pct, 3)}%` })), h("span", { class: "lbl" }, w.current ? "นี้" : shortDate(w.startDate)));
      }))));
    const cal = h("div", { class: "cal" });
    for (let i = 27; i >= 0; i--) {
      const d = addDays(today, -i), s = S.sessions.find(x => x.date === d);
      cal.append(h("div", { class: "cell" + (s ? (s.status === "done" ? " done" : " skip") : "") + (i === 0 ? " today" : ""), title: shortDate(d) }));
    }
    box.append(h("div", { class: "card" }, h("h3", null, "28 วันล่าสุด"), cal, h("p", { class: "muted small" }, "แดง = ฝึกแล้ว · เทา = ข้าม · ขอบขาว = วันนี้")));
    const names = []; S.logs.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).forEach(l => { if (!names.find(n => n.id === l.exId)) names.push({ id: l.exId, name: l.name, kind: l.kind }); });
    const prog = h("div", { class: "card" }, h("h3", null, "พัฒนาการรายท่า"));
    if (!names.length) prog.append(h("p", { class: "muted" }, "ยังไม่มีบันทึก ฝึกและบันทึกผลสักวัน กราฟจะขึ้นที่นี่"));
    else {
      const sel = h("select", { id: "prog-ex" }, names.map(n => h("option", { value: n.id }, n.name)));
      const holder = h("div", null);
      const draw = () => {
        const n = names.find(x => x.id === sel.value), by = {};
        S.logs.filter(l => l.exId === n.id).forEach(l => {
          const y = n.kind === "kg" && l.kg > 0 ? est1rm(l.kg, l.reps) : l.reps;
          if (by[l.date] == null || y > by[l.date]) by[l.date] = y;
        });
        const pts = Object.keys(by).sort().map(d => ({ x: d, y: by[d] }));
        const lab = n.kind === "kg" ? "1RM โดยประมาณ (กก.)" : n.kind === "time" ? "วินาที" : "จำนวนครั้ง";
        holder.replaceChildren(lineChart(pts, lab), h("p", { class: "muted small" }, n.kind === "kg" ? "1RM คำนวณจากน้ำหนักและจำนวนครั้ง เป็นค่าประมาณ ไม่ต้องลองยกสุดแรง" : "ยิ่งสูงยิ่งดี"));
      };
      sel.addEventListener("change", draw); prog.append(sel, holder); draw();
    }
    box.append(prog);
    if (S.reviews.length) box.append(h("div", { class: "card" }, h("h3", null, "สรุปสัปดาห์ก่อนหน้า"), S.reviews.slice(-4).reverse().map(r => h("p", null, h("strong", null, `สัปดาห์ ${r.week}: `), `${r.done}/${r.planned} วัน · ${r.headline}`))));
    return box;
  }
  const statBox = (v, l) => h("div", { class: "stat" }, h("div", { class: "stat-v" }, v), h("div", { class: "stat-l" }, l));

  /* ---------- COACH CHAT ---------- */
  const CHIPS = ["วันนี้ฝึกอะไร", "ไม่มีเวลาเลย ทำไงดี", "ควรเพิ่มน้ำหนักเมื่อไร", "ปวดเข่าหลังฝึก", "ควรกินโปรตีนเท่าไร"];
  function ctxText() {
    const pr = S.profile, p = S.plan, day = findDay(todayIso()) || p.days[0];
    const recent = S.logs.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 6).map(l => `${l.date} ${l.name} ${logText(l)}`).join("; ");
    return (`เป้าหมาย: ${GOAL_TH[pr.goal]}; ซ้อม ${pr.days} วัน/สัปดาห์ ครั้งละ ${pr.minutes} นาที; อุปกรณ์: ${EQUIP_TH[pr.equip]}; ประสบการณ์: ${EXP_TH[pr.experience]}; ข้อจำกัด: ${pr.injuries.map(i => INJ_TH[i]).join(",") || "ไม่มี"}.\n` +
      `สัปดาห์ที่ ${p.week}. วันนี้: ${day.type === "rest" ? "วันพัก" : day.title + " (" + day.exercises.map(e => e.name).join(", ") + ")"}.\nบันทึกล่าสุด: ${recent || "ยังไม่มี"}`).slice(0, 1400);
  }
  function localCoach(q) {
    const t = q.toLowerCase(), day = findDay(todayIso()) || S.plan.days[0];
    if (/แน่นหน้าอก|หายใจไม่ออก|หน้ามืด|เป็นลม|ใจสั่นรุนแรง/.test(t)) return "อาการแบบนี้อันตรายได้ ให้หยุดออกกำลังกายทันที นั่งพัก และถ้าไม่ดีขึ้นหรือรุนแรงให้โทร 1669 หรือไปโรงพยาบาลทันที อย่าฝืนฝึกต่อครับ";
    if (/เจ็บ|ปวด|บาดเจ็บ|ชา|เสียว|เคล็ด/.test(t)) return "ถ้าเจ็บแปลบหรือเจ็บเพิ่มขึ้นระหว่างท่า ให้หยุดท่านั้นก่อน อย่าฝืน ปวดล้ากล้ามเนื้อทั่วไป 1-2 วันถือว่าปกติ แต่ถ้าเจ็บที่ข้อต่อ บวม หรือไม่ดีขึ้นใน 3-5 วัน ควรพบแพทย์หรือนักกายภาพ ตอนบันทึกผลให้ติ๊ก “รู้สึกเจ็บ” ไว้ ผมจะเปลี่ยนท่าให้สัปดาห์หน้า (ผมไม่ได้วินิจฉัยโรคนะครับ)";
    if (/วันนี้|ฝึกอะไร|ตารางวันนี้/.test(t)) return day.type === "rest" ? `วันนี้เป็นวันพักครับ ${restTip()}` : `วันนี้ ${day.title}: ${visibleEx(day).map((e, i) => `${i + 1}) ${e.name} ${e.sets}×${e.repMin}-${e.repMax}`).join(" · ")} เริ่มวอร์มอัพเบา ๆ 5-10 นาทีก่อนนะครับ`;
    if (/ไม่มีเวลา|ไม่ว่าง|รีบ|เวลาน้อย/.test(t)) return "ไม่เป็นไรครับ ไปที่หน้า “วันนี้” แล้วกด “วันนี้ไม่สะดวก” เลือก “ฝึกสั้นลง” จะเหลือ 3 ท่าหลักที่คุ้มที่สุด ฝึกสั้นยังดีกว่าไม่ฝึกเลย";
    if (/เหนื่อย|ไม่มีแรง|ขี้เกียจ|ไม่อยาก/.test(t)) return "ถ้าเหนื่อยแค่ใจ ลองวอร์มอัพ 10 นาทีก่อน แล้วค่อยตัดสินใจ ส่วนมากจะรู้สึกดีขึ้น ถ้าเหนื่อยจริงหรือนอนไม่พอ ให้ลดเหลือโหมดฝึกสั้น หรือพักวันนี้แล้วกลับมาพรุ่งนี้ครับ";
    if (/เพิ่มน้ำหนัก|น้ำหนักเท่าไร|ยกเท่าไร|น้ำหนักบาร์/.test(t)) return "หลักง่าย ๆ ครับ ถ้าทำครบทุกเซตถึงจำนวนครั้งสูงสุดของช่วงเป้าหมาย และรู้สึกหนักไม่เกิน 8/10 ให้เพิ่มน้ำหนักเล็กน้อยในครั้งหน้า (ประมาณ 2.5 กก.) ถ้าทำไม่ถึงจำนวนครั้งต่ำสุด ให้ลดลงเล็กน้อย แอปจะคำนวณให้ตอนสรุปสัปดาห์";
    if (/rpe|ความหนัก|หนักแค่ไหน/.test(t)) return "RPE คือความรู้สึกหนักของเซตสุดท้าย 1-10 ครับ 7 = ยังเหลืออีกประมาณ 3 ครั้ง, 8 = เหลือ 2 ครั้ง, 9 = เหลือ 1 ครั้ง, 10 = ไม่เหลือเลย ส่วนใหญ่ควรฝึกที่ 7-9";
    if (/โปรตีน|กิน|อาหาร|แคลอรี่/.test(t)) return "โดยทั่วไปคนที่ฝึกเวทกินโปรตีนประมาณ 1.6-2.2 กรัมต่อน้ำหนักตัว 1 กก. ต่อวัน กระจายหลายมื้อ ถ้าอยากได้ตัวเลขตามน้ำหนักตัว ใช้เครื่องคำนวณสารอาหารที่หน้าเว็บหลักได้ครับ (เป็นข้อมูลทั่วไป ถ้ามีโรคประจำตัวควรปรึกษาแพทย์หรือนักกำหนดอาหาร)";
    if (/วอร์ม|อุ่นเครื่อง/.test(t)) return "วอร์มอัพ 5-10 นาที เดินเร็วหรือปั่นเบา ๆ แล้วหมุนข้อต่อ จากนั้นทำท่าหลักด้วยน้ำหนักเบา 1-2 เซตก่อนเริ่มน้ำหนักจริงครับ";
    if (/นอน|พักผ่อน|ฟื้น/.test(t)) return "การนอน 7-9 ชั่วโมงสำคัญมากต่อการฟื้นตัว ถ้านอนน้อยติดกันหลายวัน ให้ลดปริมาณฝึกลงสักหน่อย และสัปดาห์ที่ 4 ของทุกรอบแอปจะให้เป็นสัปดาห์พักฟื้นอัตโนมัติครับ";
    return "ผมตอบได้เรื่องตารางวันนี้ การเพิ่มน้ำหนัก ความหนัก (RPE) การวอร์มอัพ การพักฟื้น และโปรตีนเบื้องต้นครับ ลองกดหัวข้อด้านบน หรือพิมพ์ถามสั้น ๆ ได้เลย";
  }
  async function askAI(history) {
    const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history.slice(-10), context: ctxText() }) });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const d = await r.json();
    if (!d.reply) throw new Error("empty");
    return String(d.reply).replace(/\*\*/g, "");
  }
  function viewCoach() {
    const box = h("div", { class: "stack chat" });
    const list = h("div", { class: "msgs", id: "msgs" });
    const mode = h("p", { class: "muted small", id: "chat-mode" });
    const setMode = () => { mode.textContent = apiMode === "ai" ? "โค้ช AI ภาษาไทย · ข้อความและสรุปแผนฝึกของคุณถูกส่งไปประมวลผลบนเซิร์ฟเวอร์เพื่อตอบคำถาม" : apiMode === "local" ? "โหมดออฟไลน์: ตอบจากกฎพื้นฐานของโค้ช (ยังไม่ได้เปิดใช้ AI)" : ""; };
    const paint = () => {
      list.replaceChildren(...S.chat.map(m => h("div", { class: "msg " + (m.role === "user" ? "u" : "b") }, m.content)));
      if (!S.chat.length) list.append(h("div", { class: "msg b" }, "สวัสดีครับ ผมโค้ช Tyler ถามเรื่องการฝึก น้ำหนัก หรือแผนวันนี้ได้เลย"));
      list.scrollTop = list.scrollHeight;
    };
    const input = h("textarea", { id: "chat-input", rows: "2", placeholder: "พิมพ์คำถามถึงโค้ช..." });
    const send = h("button", { class: "btn primary", id: "chat-send" }, "ส่ง");
    const go = async text => {
      text = (text || input.value).trim();
      if (!text || send.disabled) return;
      input.value = ""; S.chat.push({ role: "user", content: text.slice(0, 600) }); paint(); send.disabled = true;
      const typing = h("div", { class: "msg b" }, "โค้ชกำลังพิมพ์..."); list.append(typing); list.scrollTop = list.scrollHeight;
      let reply;
      if (apiMode !== "local") {
        try { reply = await askAI(S.chat); apiMode = "ai"; } catch { apiMode = "local"; }
      }
      if (!reply) reply = localCoach(text);
      S.chat.push({ role: "assistant", content: reply }); S.chat = S.chat.slice(-30); save();
      send.disabled = false; setMode(); paint();
    };
    send.addEventListener("click", () => go());
    input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } });
    box.append(list, mode, h("div", { class: "chips" }, CHIPS.map(c => h("button", { class: "chip", type: "button", onclick: () => go(c) }, c))), h("div", { class: "chat-row" }, input, send),
      h("p", { class: "muted small" }, "โค้ชให้ข้อมูลทั่วไป ไม่ใช่คำแนะนำทางการแพทย์ ถ้ามีอาการผิดปกติควรพบแพทย์"));
    setMode(); paint();
    return box;
  }

  /* ---------- main render ---------- */
  function render() {
    const v = $("#view");
    v.replaceChildren();
    $("#weekBadge").textContent = S.plan ? `สัปดาห์ที่ ${S.plan.week}` : "";
    const onboarding = !S.profile || editing;
    $("#tabs").hidden = onboarding;
    document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
    if (onboarding) { v.append(viewOnboarding()); return; }
    v.append(tab === "plan" ? viewPlan() : tab === "stats" ? viewStats() : tab === "coach" ? viewCoach() : viewToday());
  }
  document.querySelectorAll("#tabs button").forEach(b => b.addEventListener("click", () => { tab = b.dataset.tab; render(); try { window.scrollTo(0, 0); } catch {} }));
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; if (tab === "plan") render(); });
  if ("serviceWorker" in navigator) window.addEventListener("load", () => { navigator.serviceWorker.register("/app/sw.js", { scope: "/app/" }).catch(() => {}); });
  render();
})();
