// Pervolution extras: workout log (localStorage) + chat with coach Tyler (local Ollama)
(() => {
  const $ = id => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  // Chat needs a local Ollama server, so it is only shown when running on this computer
  if (["localhost", "127.0.0.1", ""].includes(location.hostname)) {
    $("coach").hidden = false;
    $("nav-coach").hidden = false;
  }
  const mk = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30)); // Epley estimate

  /* ---------------- Workout log ---------------- */
  let log = store.get("pervo_log", []);
  { const t = new Date(), z = n => String(n).padStart(2, "0"); $("log-date").value = `${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}`; }

  function renderLog() {
    const names = [...new Set(log.map(x => x.exercise))].sort();
    const filter = $("log-filter");
    const keep = filter.value;
    filter.replaceChildren();
    if (!names.length) filter.appendChild(mk("option", "— ยังไม่มีข้อมูล —"));
    names.forEach(n => filter.appendChild(mk("option", n)));
    if (names.includes(keep)) filter.value = keep;

    const dl = $("exercise-list");
    dl.replaceChildren();
    names.forEach(n => { const o = document.createElement("option"); o.value = n; dl.appendChild(o); });

    const list = $("log-list");
    list.replaceChildren();
    if (!log.length) list.appendChild(mk("p", "ยังไม่มีบันทึก เริ่มจดเซ็ตแรกได้เลย", "x-muted"));
    [...log].sort((a, b) => b.id - a.id).slice(0, 15).forEach(item => {
      const row = mk("div", null, "x-row");
      row.appendChild(mk("span", `${item.date} · ${item.exercise} · ${item.weight} kg × ${item.reps} × ${item.sets} เซ็ต`));
      const del = mk("button", "ลบ", "x-del");
      del.type = "button";
      del.addEventListener("click", () => {
        log = log.filter(x => x.id !== item.id);
        store.set("pervo_log", log);
        renderLog();
      });
      row.appendChild(del);
      list.appendChild(row);
    });
    drawChart();
  }

  function drawChart() {
    const canvas = $("log-chart");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const stats = $("log-stats");
    const name = $("log-filter").value;
    const byDate = {};
    log.filter(x => x.exercise === name).forEach(x => {
      const v = e1rm(x.weight, x.reps);
      if (!byDate[x.date] || v > byDate[x.date]) byDate[x.date] = v;
    });
    const pts = Object.entries(byDate).sort((a, b) => a[0].localeCompare(b[0]));
    if (!pts.length) { stats.textContent = ""; return; }
    const vals = pts.map(p => p[1]);
    const max = Math.max(...vals), min = Math.min(...vals);
    stats.textContent = `ท่า ${name}: 1RM โดยประมาณสูงสุด ${max.toFixed(1)} kg · ${pts.length} วันที่ซ้อม`;
    const W = canvas.width, H = canvas.height, pad = 36;
    const lo = min === max ? min - 5 : min, hi = min === max ? max + 5 : max;
    const x = i => pad + (pts.length === 1 ? (W - 2 * pad) / 2 : (i * (W - 2 * pad)) / (pts.length - 1));
    const y = v => H - pad - ((v - lo) / (hi - lo)) * (H - 2 * pad);
    ctx.strokeStyle = "#cbd5e1"; ctx.fillStyle = "#64748b"; ctx.font = "12px sans-serif";
    ctx.beginPath(); ctx.moveTo(pad, pad / 2); ctx.lineTo(pad, H - pad); ctx.lineTo(W - pad / 2, H - pad); ctx.stroke();
    ctx.fillText(hi.toFixed(0), 4, y(hi) + 4);
    ctx.fillText(lo.toFixed(0), 4, y(lo) + 4);
    ctx.fillText(pts[0][0], pad, H - 10);
    if (pts.length > 1) ctx.fillText(pts[pts.length - 1][0], W - pad - 62, H - 10);
    ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2; ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(x(i), y(p[1])) : ctx.moveTo(x(i), y(p[1]))));
    ctx.stroke();
    ctx.fillStyle = "#2563eb";
    pts.forEach((p, i) => { ctx.beginPath(); ctx.arc(x(i), y(p[1]), 4, 0, Math.PI * 2); ctx.fill(); });
  }

  $("log-form").addEventListener("submit", e => {
    e.preventDefault();
    const entry = {
      id: Date.now(),
      date: $("log-date").value,
      exercise: $("log-exercise").value.trim(),
      weight: Number($("log-weight").value),
      reps: Number($("log-reps").value),
      sets: Number($("log-sets").value)
    };
    if (!entry.exercise || !(entry.weight >= 0) || !(entry.reps >= 1) || !(entry.sets >= 1)) return;
    log.push(entry);
    store.set("pervo_log", log);
    $("log-weight").value = ""; $("log-reps").value = "";
    renderLog();
    $("log-filter").value = entry.exercise;
    drawChart();
  });
  $("log-filter").addEventListener("change", drawChart);
  renderLog();

  /* ---------------- Chat with Tyler ---------------- */
  const SYSTEM = "คุณคือ Tyler โค้ชเวทเทรนนิ่งมืออาชีพ ตอบเป็นภาษาไทย กระชับ เป็นมิตร ให้คำแนะนำเรื่องโปรแกรมฝึก ท่าออกกำลังกาย การพักฟื้น และโภชนาการเบื้องต้น " +
    "เน้นความปลอดภัยและฟอร์มที่ถูกต้อง หากผู้ใช้พูดถึงอาการเจ็บปวดรุนแรงหรือโรคประจำตัว ให้แนะนำพบแพทย์ ไม่วินิจฉัยโรค";
  const cfg = store.get("pervo_chat_cfg", { url: "http://localhost:11434/api/chat", model: "llama3.1" });
  $("chat-url").value = cfg.url;
  $("chat-model").value = cfg.model;
  const saveCfg = () => store.set("pervo_chat_cfg", { url: $("chat-url").value.trim(), model: $("chat-model").value.trim() });
  $("chat-url").addEventListener("change", saveCfg);
  $("chat-model").addEventListener("change", saveCfg);

  function buildContext() {
    const lines = [];
    const pick = id => { const el = $(id); return el && el.value ? el.selectedOptions ? el.selectedOptions[0].textContent : el.value : ""; };
    const profile = [
      ["เป้าหมาย", pick("goal")], ["ประสบการณ์", pick("experience")],
      ["วันซ้อมต่อสัปดาห์", pick("days-per-week")],
      ["น้ำหนักตัว (kg)", $("weight") && $("weight").value]
    ].filter(r => r[1]);
    if (profile.length) lines.push("โปรไฟล์: " + profile.map(r => r[0] + " " + r[1]).join(", "));
    if (log.length) {
      const best = {};
      log.forEach(x => { const v = e1rm(x.weight, x.reps); if (!best[x.exercise] || v > best[x.exercise]) best[x.exercise] = v; });
      lines.push("1RM โดยประมาณสูงสุดแต่ละท่า: " + Object.entries(best).map(([n, v]) => `${n} ${v.toFixed(0)} kg`).join(", "));
      const recent = [...log].sort((a, b) => b.id - a.id).slice(0, 8)
        .map(x => `${x.date} ${x.exercise} ${x.weight}kg×${x.reps}×${x.sets}`);
      lines.push("การซ้อมล่าสุด: " + recent.join("; "));
    }
    return lines.join("\n");
  }

  const history = [];
  const box = $("chat-box");
  function addMsg(role, text) {
    const m = mk("div", text, "x-msg " + (role === "user" ? "x-user" : "x-bot"));
    box.appendChild(m);
    box.scrollTop = box.scrollHeight;
    return m;
  }
  addMsg("assistant", "สวัสดีครับ ผม Tyler ถามเรื่องการเทรนได้เลย เช่น \"ท่าสควอตเข่าเลยปลายเท้าได้ไหม\"");

  async function send() {
    const input = $("chat-input");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    addMsg("user", text);
    history.push({ role: "user", content: text });
    const btn = $("chat-send");
    btn.disabled = true;
    const pending = addMsg("assistant", "Tyler กำลังพิมพ์...");
    const ctxText = buildContext();
    const useCtx = $("chat-use-ctx").checked && ctxText;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 90000);
    try {
      const res = await fetch($("chat-url").value.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          model: $("chat-model").value.trim(),
          stream: false,
          messages: [{ role: "system", content: SYSTEM + (useCtx ? "\n\nข้อมูลของผู้ใช้ (ใช้ประกอบคำตอบเมื่อเกี่ยวข้อง):\n" + ctxText : "") }, ...history.slice(-12)]
        })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const reply = data?.message?.content || data?.choices?.[0]?.message?.content;
      if (!reply) throw new Error("empty reply");
      pending.textContent = reply;
      history.push({ role: "assistant", content: reply });
    } catch (err) {
      history.pop();
      pending.textContent = "เชื่อมต่อโมเดลไม่ได้ ตรวจสอบว่า Ollama เปิดอยู่ ชื่อโมเดลถูกต้อง และตั้งค่า OLLAMA_ORIGINS ให้อนุญาตหน้าเว็บนี้แล้ว (" + err.message + ")";
    } finally {
      clearTimeout(timer);
      btn.disabled = false;
      box.scrollTop = box.scrollHeight;
    }
  }
  $("chat-form").addEventListener("submit", e => { e.preventDefault(); send(); });
  $("chat-input").addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  });
})();
