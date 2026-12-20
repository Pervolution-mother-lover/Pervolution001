// Pervolution main logic: all calculations run in the browser (no server needed)
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const on = (id, fn) => {
    const f = $(id);
    if (f) f.addEventListener("submit", e => { e.preventDefault(); fn(); });
  };
  const show = (id, ...nodes) => {
    const box = $(id);
    box.replaceChildren(...nodes);
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  const note = text => el("p", text, "r-note");
  const list = items => {
    const ul = el("ul", null, "r-list");
    items.forEach(t => ul.appendChild(el("li", t)));
    return ul;
  };
  const table = (head, rows) => {
    const t = el("table", null, "r-table");
    const thead = el("thead"), hr = el("tr");
    head.forEach(h => hr.appendChild(el("th", h)));
    thead.appendChild(hr);
    const tbody = el("tbody");
    rows.forEach(r => {
      const tr = el("tr");
      r.forEach(c => tr.appendChild(el("td", c)));
      tbody.appendChild(tr);
    });
    t.append(thead, tbody);
    const wrap = el("div", null, "r-scroll");
    wrap.appendChild(t);
    return wrap;
  };
  const stat = (label, value) => {
    const d = el("div", null, "r-stat");
    d.append(el("span", value, "r-stat-v"), el("span", label, "r-stat-l"));
    return d;
  };

  /* ---------------- Program ---------------- */
  const GOAL = {
    strength: { label: "เพิ่มแรง", main: [5, "3-5", "3-5 นาที"], acc: [3, "6-10", "2 นาที"] },
    hypertrophy: { label: "เพิ่มกล้ามเนื้อ", main: [4, "6-10", "2-3 นาที"], acc: [3, "10-15", "60-90 วินาที"] },
    cut: { label: "ลดไขมัน", main: [4, "6-10", "2-3 นาที"], acc: [3, "10-15", "60-90 วินาที"] },
    maintain: { label: "รักษาสภาพ", main: [3, "6-10", "2 นาที"], acc: [2, "8-12", "60-90 วินาที"] }
  };
  const EXP = { beginner: "เริ่มต้น", intermediate: "ปานกลาง", advanced: "ขั้นสูง" };
  const DAYS = {
    fullA: { name: "Full Body A", ex: ["Squat", "Bench Press", "Barbell Row", "Plank"] },
    fullB: { name: "Full Body B", ex: ["Romanian Deadlift", "Overhead Press", "Lat Pulldown", "Walking Lunge"] },
    push: { name: "Push (อก/ไหล่/ไทรเซป)", ex: ["Bench Press", "Overhead Press", "Incline Dumbbell Press", "Lateral Raise", "Triceps Pushdown"] },
    pull: { name: "Pull (หลัง/ไบเซป)", ex: ["Barbell Row", "Lat Pulldown / Pull-up", "Seated Cable Row", "Face Pull", "Biceps Curl"] },
    legs: { name: "Legs (ขา/สะโพก)", ex: ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raise"] },
    upper: { name: "Upper (ท่อนบน)", ex: ["Bench Press", "Barbell Row", "Overhead Press", "Lat Pulldown", "Biceps Curl", "Triceps Pushdown"] },
    lower: { name: "Lower (ท่อนล่าง)", ex: ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raise"] }
  };
  const splitFor = (days, exp) => {
    switch (days) {
      case 2: return ["fullA", "fullB"];
      case 3: return exp === "beginner" ? ["fullA", "fullB", "fullA"] : ["push", "pull", "legs"];
      case 4: return ["upper", "lower", "upper", "lower"];
      case 5: return ["upper", "lower", "push", "pull", "legs"];
      default: return ["push", "pull", "legs", "push", "pull", "legs"];
    }
  };

  on("program-form", () => {
    const goal = $("goal").value, exp = $("experience").value;
    const days = parseInt($("days-per-week").value, 10);
    if (!GOAL[goal] || !EXP[exp] || !(days >= 2 && days <= 6)) return;
    const g = GOAL[goal];
    const adj = s => (exp === "beginner" ? Math.max(2, s - 1) : s);
    const plan = splitFor(days, exp);
    const out = [el("h3", `โปรแกรม ${days} วัน/สัปดาห์ · เป้าหมาย: ${g.label} · ระดับ: ${EXP[exp]}`)];
    plan.forEach((key, i) => {
      const d = DAYS[key];
      const rows = d.ex.map((name, idx) => {
        if (name === "Plank") return [name, `${adj(3)} × 30-60 วินาที`, "60 วินาที"];
        const p = idx < 2 ? g.main : g.acc;
        return [name, `${adj(p[0])} × ${p[1]}`, p[2]];
      });
      out.push(el("h4", `วัน ${i + 1} — ${d.name}`), table(["ท่า", "เซ็ต × ครั้ง", "พัก"], rows));
    });
    const tips = [
      "วอร์มอัพ 5-10 นาที และทำเซ็ตเบาก่อนท่าหนักทุกครั้ง",
      "เมื่อทำครบทุกเซ็ตและทุกครั้งได้สบาย ให้เพิ่มน้ำหนักเล็กน้อยในครั้งถัดไป (เช่น 2.5 กก.)",
      "พักอย่างน้อย 1 วันต่อสัปดาห์ และพิจารณาลดปริมาณฝึกลงสัก 1 สัปดาห์ทุก 6-8 สัปดาห์",
      "ถ้ามีอาการเจ็บแปลบหรือเจ็บผิดปกติ ให้หยุดท่านั้นและปรึกษาแพทย์หรือนักกายภาพ"
    ];
    if (goal === "cut") tips.push("ช่วงลดไขมัน พยายามรักษาน้ำหนักบาร์ให้ใกล้เดิม และกินโปรตีนให้เพียงพอเพื่อรักษากล้ามเนื้อ");
    if (goal === "hypertrophy") tips.push("เลือกน้ำหนักที่ทำให้ทำได้ต่อประมาณ 1-2 ครั้งก่อนล้าในเซ็ตสุดท้าย");
    if (goal === "strength") tips.push("ท่าหลักควรพักให้เต็มที่ระหว่างเซ็ต เพื่อให้ยกได้หนักที่สุด");
    if (exp === "beginner") tips.push("มือใหม่ให้เน้นฟอร์มก่อนน้ำหนัก ถ้าไม่แน่ใจควรให้เทรนเนอร์ช่วยตรวจท่า");
    out.push(el("h4", "คำแนะนำ"), list(tips),
      note("โปรแกรมนี้เป็นแม่แบบทั่วไป ไม่ใช่คำแนะนำทางการแพทย์ หากมีโรคประจำตัวหรืออาการบาดเจ็บ ควรปรึกษาแพทย์ก่อนเริ่ม"));
    show("program-result", ...out);
  });

  /* ---------------- Nutrition ---------------- */
  on("nutrition-form", () => {
    const w = Number($("weight").value), goal = $("nutrition-goal").value;
    const cfgs = {
      cut: { label: "ลดไขมัน", factor: 0.85, p: 2.2 },
      gain: { label: "เพิ่มกล้ามเนื้อ", factor: 1.1, p: 2.0 },
      maintain: { label: "รักษาสภาพ", factor: 1, p: 1.8 }
    };
    const c = cfgs[goal];
    if (!c || !(w >= 30 && w <= 300)) return;
    const kcal = Math.round((w * 33 * c.factor) / 10) * 10;
    const protein = Math.round(w * c.p);
    const fat = Math.round(w * 0.9);
    const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
    const water = (w * 0.035).toFixed(1);
    const grid = el("div", null, "r-grid");
    grid.append(
      stat("แคลอรี่/วัน (kcal)", String(kcal)), stat("โปรตีน (g)", String(protein)),
      stat("ไขมัน (g)", String(fat)), stat("คาร์โบไฮเดรต (g)", String(carbs)),
      stat("น้ำดื่ม (ลิตร)", water)
    );
    const tips = [
      "ค่านี้ประมาณจากน้ำหนักตัวอย่างเดียว ไม่ได้รวมส่วนสูง อายุ เพศ หรือระดับกิจกรรม",
      "ลองกินตามนี้ 2-3 สัปดาห์ แล้วดูน้ำหนักที่เปลี่ยน ถ้าไม่เป็นไปตามเป้า ปรับแคลอรี่ครั้งละ 100-200 kcal"
    ];
    if (goal === "cut") tips.push("ไม่ควรลดน้ำหนักเร็วเกินไป โดยทั่วไปประมาณ 0.5-1% ของน้ำหนักตัวต่อสัปดาห์กำลังดี");
    if (goal === "gain") tips.push("น้ำหนักควรขึ้นช้า ๆ ประมาณ 0.25-0.5% ของน้ำหนักตัวต่อสัปดาห์ เพื่อลดไขมันที่ติดมา");
    const out = [el("h3", `เป้าหมาย: ${c.label} · น้ำหนัก ${w} kg`), grid, list(tips)];
    if (kcal < 1200) out.push(note("ค่าแคลอรี่ต่ำกว่าระดับที่ปลอดภัยโดยทั่วไป ไม่ควรกินต่ำกว่านี้โดยไม่ปรึกษาผู้เชี่ยวชาญ"));
    out.push(note("เป็นค่าประมาณเพื่อเริ่มต้น ไม่ใช่คำแนะนำทางการแพทย์หรือโภชนาการเฉพาะบุคคล"));
    show("nutrition-result", ...out);
  });

  /* ---------------- Body fat (US Navy method) ---------------- */
  const hipGroup = $("bf-hip-group");
  $("bf-sex").addEventListener("change", () => {
    const female = $("bf-sex").value === "female";
    hipGroup.hidden = !female;
    $("bf-hip").required = female;
  });
  let previewUrl = null;
  $("photo-upload").addEventListener("change", e => {
    const img = $("bf-preview");
    if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
    const file = e.target.files && e.target.files[0];
    if (file && file.type.startsWith("image/")) {
      previewUrl = URL.createObjectURL(file);
      img.src = previewUrl;
      img.hidden = false;
    } else {
      img.hidden = true;
    }
  });

  const BF_RANGES = {
    male: [[6, "ระดับนักกีฬา/แข็งแรงมาก"], [14, "นักกีฬา"], [18, "ฟิต"], [25, "ค่าเฉลี่ยทั่วไป"], [Infinity, "สูงกว่าค่าเฉลี่ย"]],
    female: [[14, "ระดับนักกีฬา/แข็งแรงมาก"], [21, "นักกีฬา"], [25, "ฟิต"], [32, "ค่าเฉลี่ยทั่วไป"], [Infinity, "สูงกว่าค่าเฉลี่ย"]]
  };
  on("bodyfat-form", () => {
    const sex = $("bf-sex").value;
    const h = Number($("bf-height").value), neck = Number($("bf-neck").value), waist = Number($("bf-waist").value);
    const hip = Number($("bf-hip").value);
    if (!(sex === "male" || sex === "female") || !(h > 0 && neck > 0 && waist > 0)) return;
    let bf;
    if (sex === "male") {
      if (waist <= neck) return show("bodyfat-result", note("รอบเอวต้องมากกว่ารอบคอ ตรวจสอบค่าที่กรอกอีกครั้ง"));
      bf = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(h)) - 450;
    } else {
      if (!(hip > 0) || waist + hip <= neck) return show("bodyfat-result", note("กรอกรอบสะโพกให้ถูกต้อง แล้วลองอีกครั้ง"));
      bf = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(h)) - 450;
    }
    if (!Number.isFinite(bf) || bf < 2 || bf > 60) {
      return show("bodyfat-result", note("ค่าที่กรอกให้ผลที่ไม่สมเหตุสมผล ตรวจสอบหน่วยเป็นเซนติเมตรและวัดใหม่อีกครั้ง"));
    }
    const label = BF_RANGES[sex].find(r => bf < r[0])[1];
    const grid = el("div", null, "r-grid");
    grid.append(stat("ไขมันในร่างกายโดยประมาณ", bf.toFixed(1) + "%"), stat("ช่วงโดยทั่วไป", label));
    show("bodyfat-result", grid,
      note("คำนวณด้วยสูตร US Navy จากรอบคอ เอว (และสะโพก) คลาดเคลื่อนได้หลายเปอร์เซ็นต์ ใช้ดูแนวโน้มเมื่อวัดซ้ำด้วยวิธีเดิม ไม่ใช่ผลวินิจฉัยทางการแพทย์"),
      note("วัดตอนเช้า ท่าเดียวกัน ใช้สายวัดพอดีตัวไม่รัดแน่น เพื่อให้เทียบกันได้"));
  });

  /* ---------------- Supplement ---------------- */
  const SUPP = {
    muscle: [
      ["Creatine monohydrate", "ประมาณ 3-5 กรัม/วัน กินทุกวัน", "หลักฐานดีมาก ช่วยแรงและกล้ามเนื้อ"],
      ["Whey / โปรตีนผง", "ใช้เสริมเมื่อกินโปรตีนจากอาหารไม่ถึงเป้า", "เป็นแค่ตัวช่วยเรื่องความสะดวก ไม่ได้วิเศษกว่าอาหารจริง"]
    ],
    recovery: [
      ["โปรตีนให้เพียงพอ", "กระจายตลอดวัน และมีมื้อหลังซ้อม", "พื้นฐานสำคัญที่สุดของการฟื้นตัว"],
      ["Creatine monohydrate", "ประมาณ 3-5 กรัม/วัน", "หลักฐานดี อาจช่วยลดความล้าสะสม"],
      ["Omega-3 (น้ำมันปลา)", "ตามฉลากผลิตภัณฑ์", "หลักฐานปานกลาง ถ้ากินปลาทะเลน้อยอาจพิจารณา"]
    ],
    energy: [
      ["คาเฟอีน", "ประมาณ 3 mg ต่อน้ำหนักตัว 1 กก. ก่อนซ้อม 30-60 นาที และรวมทั้งวันไม่ควรเกิน ~400 mg", "หลักฐานดี แต่เลี่ยงช่วงใกล้เวลานอน และระวังถ้าใจสั่นหรือความดันสูง"],
      ["คาร์โบไฮเดรตก่อนซ้อม", "กินมื้อที่มีคาร์บ 1-3 ชม.ก่อนซ้อม", "ได้ผลชัดกว่า supplement หลายตัว"],
      ["Creatine monohydrate", "ประมาณ 3-5 กรัม/วัน", "ช่วยงานแบบระเบิดพลังระยะสั้น"]
    ],
    "fat-loss": [
      ["โปรตีนให้เพียงพอ", "ช่วยอิ่มและรักษากล้ามเนื้อช่วงลดไขมัน", "ทำได้จากอาหารหรือเสริมด้วยโปรตีนผง"],
      ["คาเฟอีน", "ประมาณ 3 mg ต่อน้ำหนักตัว 1 กก. ไม่ควรเกิน ~400 mg/วัน", "ช่วยเรื่องพลังงานระหว่างซ้อมเล็กน้อย ไม่ได้เผาผลาญไขมันมหัศจรรย์"],
      ["สารเผาผลาญไขมัน (fat burner)", "ไม่แนะนำ", "หลักฐานไม่แข็งแรง และบางผลิตภัณฑ์มีความเสี่ยง การคุมแคลอรี่และการซ้อมสำคัญกว่า"]
    ]
  };
  on("supplement-form", () => {
    const goal = $("supplement-goal").value;
    const items = SUPP[goal];
    if (!items) return;
    const out = [el("h3", "ตัวเลือกที่มีหลักฐานรองรับ")];
    items.forEach(([name, dose, why]) => {
      const card = el("div", null, "r-card");
      card.append(el("strong", name), el("p", "วิธีใช้: " + dose), el("p", why, "r-muted"));
      out.push(card);
    });
    out.push(note("ข้อมูลทั่วไปเพื่อการศึกษา ไม่ใช่คำแนะนำทางการแพทย์ หากตั้งครรภ์ ให้นม มีโรคประจำตัว (เช่น โรคไตหรือความดัน) หรือกินยาประจำ ควรปรึกษาแพทย์หรือเภสัชกรก่อนใช้ supplement ทุกชนิด"));
    show("supplement-result", ...out);
  });

  /* ---------------- Gyms (opens Google Maps search) ---------------- */
  on("gym-form", () => {
    const q = $("gym-search").value.trim();
    const mapLink = (text, query) => {
      const a = el("a", text, "btn btn-primary r-link");
      a.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      return a;
    };
    const out = [el("h3", "ค้นหายิมใน Google Maps")];
    out.push(mapLink(q ? `ค้นหา "${q}" ใน Google Maps` : "ค้นหายิมใกล้ฉัน", q || "ยิม ฟิตเนส ใกล้ฉัน"));
    if (q) out.push(mapLink("ค้นหายิมใกล้ฉัน", "ยิม ฟิตเนส ใกล้ฉัน"));
    out.push(note("ลิงก์จะเปิดแผนที่ในแท็บใหม่ ตรวจสอบเวลาเปิด-ปิด ราคา และรีวิวก่อนเดินทางทุกครั้ง"));
    show("gyms-result", ...out);
  });
})();
