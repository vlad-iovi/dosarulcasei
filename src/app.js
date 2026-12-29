const RATES = { minim: 250, standard: 450, modern: 700, premium: 1100 };

const INCIDENTS = {
  teava: {
    title: "Scenariu: Țeavă spartă / avarie apă",
    steps: [
      "Închide robinetul general de apă (și oprește centrala/boilerul dacă există risc electric).",
      "Fotografiază și filmează zona afectată, contoarele și traseul apei înainte de curățenie.",
      "Notează ora incidentului și pregătește documentele pentru constatare / fluxul oficial."
    ]
  },
  vecini: {
    title: "Scenariu: Vecini / Inundație",
    steps: [
      "Anunță imediat vecinii afectați și administratorul asociației pentru oprirea coloanei.",
      "Realizează poze clare atât în locuința ta, cât și la vecini (cu acordul lor).",
      "Păstrează comunicarea în scris și evită promisiuni de despăgubire în nume propriu."
    ]
  },
  supratensiune: {
    title: "Scenariu: Supratensiune / Descărcare electrică",
    steps: [
      "Deconectează de la priză echipamentele sensibile și verifică siguranțele din tablou.",
      "Nu reporni aparatura defectă dacă miroase a ars sau prezintă urme de arc electric.",
      "Păstrează bonurile/facturile și solicită o fișă de constatare de la un electrician autorizat."
    ]
  },
  furt: {
    title: "Scenariu: Furt / Efracție",
    steps: [
      "Nu atinge zonele forțate (ușă, geam, încuietoare) până la sosirea poliției.",
      "Sună la 112 și întocmește lista bunurilor lipsă (serii, modele, an achiziție).",
      "Salvează pozele/facturile din cloud pentru dosarul de daună."
    ]
  }
};

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const mpVal = document.getElementById("mp-val");
const mpRange = document.getElementById("mp");
const mpText = document.getElementById("mp-text");

let lastReport = null;
let bnrRate = 5.35;

(async () => {
  for (const url of ["data/cursbnr.json", "../data/cursbnr.json", "data/cursbrn.json", "../data/cursbrn.json"]) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        if (typeof d?.rate === "number" && d.rate > 0) bnrRate = d.rate;
        break;
      }
    } catch (_) {}
  }
})();

function renderIncident(key) {
  const item = INCIDENTS[key] || INCIDENTS.teava;
  document.getElementById("incident-title").textContent = item.title;
  document.getElementById("incident-steps").innerHTML = item.steps.map((s) => `<li>${s}</li>`).join("");
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const active = btn.dataset.incident === key;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => renderIncident(btn.dataset.incident));
});
renderIncident("teava");

document.getElementById("audit-form").addEventListener("submit", (e) => {
  e.preventDefault();

  const tip = document.getElementById("tip").value;
  const mp = Math.max(1, Math.min(500, Math.round(Number(mpText.value) || Number(mpRange.value) || 65)));
  const moneda = document.getElementById("moneda").value;
  const regim = document.getElementById("regim").value;
  const an = document.getElementById("an").value;
  const seismic = document.getElementById("seismic").value;
  const polita = document.getElementById("polita").value;

  const centrala = document.getElementById("centrala").checked;
  const panouri = document.getElementById("panouri").checked;
  const vecini = document.getElementById("vecini").checked;
  const senzori = document.getElementById("senzori").checked;
  const alarma = document.getElementById("alarma").checked;

  // 1. Valoare estimată conținut (EUR de bază + conversie BNR dacă e selectat RON)
  const equipEur = getEquipmentTotalEur();
  const fotoInput = Number(document.getElementById("val-foto").value) || 0;
  const fotoEur = moneda === "RON" ? fotoInput / bnrRate : fotoInput;
  let contentEur = equipEur;
  if (centrala) contentEur += 2500;
  if (panouri || fotoEur > 0) contentEur += fotoEur > 0 ? fotoEur : 6000;
  contentEur = Math.round(contentEur);
  const contentFormatted =
    moneda === "RON"
      ? `${Math.round(contentEur * bnrRate).toLocaleString("ro-RO")} lei`
      : `${contentEur.toLocaleString("ro-RO")} €`;

  // 2. Sub-scoruri pe 4 axe (10..95, mai mare = risc mai ridicat)
  const eraMap = { vechi: 82, mediu: 58, nou: 36, foarte_nou: 20 };
  const structureRisk = clamp(
    eraMap[an] +
      (tip === "casa" ? 6 : 0) +
      (seismic === "da" ? 15 : 0) +
      (regim === "renovare" ? 18 : 0) -
      (senzori ? 10 : 0),
    10,
    95
  );

  const liabilityRisk = clamp(
    (vecini ? 55 : 20) +
      (regim === "chirie" ? 15 : regim === "sezonier" ? 25 : regim === "renovare" ? 20 : 0) +
      (centrala ? 6 : 0) -
      (polita === "mixt" ? 18 : 0),
    10,
    95
  );

  const equipTierScore = equipEur >= 75000 ? 84 : equipEur >= 35000 ? 68 : equipEur >= 15000 ? 50 : 35;
  const contentsRisk = clamp(
    equipTierScore +
      (panouri ? 10 : 0) +
      (polita === "nimic" ? 15 : polita === "pad" ? 8 : -12) -
      (alarma ? 8 : 0),
    10,
    95
  );

  const protectionRisk = clamp(
    ({ mixt: 25, pad: 62, nimic: 85 }[polita]) -
      (senzori ? 12 : 0) -
      (alarma ? 10 : 0) +
      (regim === "renovare" ? 10 : 0),
    10,
    95
  );

  const score = Math.round(
    structureRisk * 0.25 + liabilityRisk * 0.25 + contentsRisk * 0.25 + protectionRisk * 0.25
  );

  // 3. Verdict & badge
  const badge = document.getElementById("risk-badge");
  const verdict = document.getElementById("verdict-out");
  if (score >= 66) {
    badge.className = "badge b-bad";
    badge.textContent = "Risc ridicat";
    verdict.textContent = "Verdict: Expunere ridicată — există diferențe clare între riscurile reale ale locuinței și o protecție de bază.";
  } else if (score >= 36) {
    badge.className = "badge b-warn";
    badge.textContent = "Risc mediu";
    verdict.textContent = "Verdict: Expunere moderată — câteva clauze punctuale (vecini, instalații sau conținut) merită verificate.";
  } else {
    badge.className = "badge b-ok";
    badge.textContent = "Risc redus";
    verdict.textContent = "Verdict: Profil echilibrat — păstrează actualizarea periodică a sumelor și verificarea la reînnoire.";
  }

  document.getElementById("score-out").textContent = `${score} / 100`;
  document.getElementById("content-out").textContent = contentFormatted;
  document.getElementById("print-date").textContent = new Date().toLocaleDateString("ro-RO");

  // 4. Randare 4 axe
  const axes = [
    { label: "Structură & vechime", val: structureRisk },
    { label: "Vecini & RC", val: liabilityRisk },
    { label: "Conținut & dotări", val: contentsRisk },
    { label: "Acoperire & prevenție", val: protectionRisk }
  ];
  document.getElementById("axes-out").innerHTML = axes
    .map(
      (a) => `
      <div class="axis-card">
        <div class="axis-top"><span>${a.label}</span><strong>${a.val}/100</strong></div>
        <div class="bar"><span style="width:${a.val}%"></span></div>
      </div>`
    )
    .join("");

  // 5. Matrice acoperire vs gap-uri
  const rows = [
    {
      comp: "PAD (catastrofe legale)",
      status: polita === "nimic" ? "Gap critic" : "Acoperire de bază",
      note: "Nu acoperă avarii la instalații sau daune către vecini."
    },
    {
      comp: "Facultativă clădire & conținut",
      status: polita === "mixt" ? "Activă (de verificat)" : "Lipsă / Necunoscut",
      note: `Valoare conținut estimată: ${contentFormatted} (curs BNR: 1 EUR = ${bnrRate.toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lei).`
    },
    {
      comp: "Răspundere civilă față de vecini",
      status: vecini && polita !== "mixt" ? "Risc ridicat" : "De confirmat",
      note: vecini ? "Important la bloc / perete comun / chirii." : "Mai redus fără vecini direcți."
    },
    {
      comp: "Instalații (centrală / panouri)",
      status: centrala || panouri ? "Clauze recomandate" : "Standard",
      note: panouri ? "Verifică limita pentru fotovoltaice și supratensiune." : "Verifică avariile accidentale."
    }
  ];
  document.getElementById("coverage-rows").innerHTML = rows
    .map((r) => `<tr><td>${r.comp}</td><td><strong>${r.status}</strong></td><td>${r.note}</td></tr>`)
    .join("");

  // 6. Top 3 riscuri + verificări
  const risks = [];
  if (vecini && polita !== "mixt") risks.push("Expunere la daune de apă către vecini fără confirmarea unei polițe facultative cu RC.");
  if (regim === "renovare") risks.push("Lucrările de renovare cresc riscul de avarii accidentale și furt de materiale.");
  if (regim === "chirie" || regim === "sezonier") risks.push("Utilizarea de către terți necesită verificare atentă a condițiilor de daună și a inventarului.");
  if (panouri) risks.push("Sistemele fotovoltaice cer confirmarea expresă a limitei și a fenomenelor electrice.");
  if (centrala) risks.push("Centrala proprie justifică verificarea clauzelor de avarie accidentală și revizii.");
  if (risks.length < 3) risks.push("Actualizează periodic estimarea bunurilor față de inflație și dotările noi.");

  document.getElementById("risks-out").innerHTML = risks.slice(0, 3).map((r) => `<li>${r}</li>`).join("");

  const checks = [
    "Fotografiază tabloul electric, robinetul general și starea contoarelor (cu data vizibilă).",
    "Arhivează facturile/garanțiile pentru centrală, AC și electronice într-un folder cloud.",
    polita === "mixt"
      ? "Compară suma asigurată pe conținut cu estimarea de mai sus la următoarea reînnoire."
      : "Solicită o discuție orientativă pentru alinierea PAD-ului cu o facultativă potrivită."
  ];
  document.getElementById("checks-out").innerHTML = checks.map((c) => `<li>${c}</li>`).join("");

  const resultEl = document.getElementById("result");
  resultEl.classList.remove("hidden");
  resultEl.scrollIntoView({ behavior: "smooth", block: "start" });

  lastReport = { tip, mp, moneda, bnrRate, equipEur, regim, an, seismic, polita, contentEur, score, axes, risks };
});

document.getElementById("pdf-btn").addEventListener("click", () => window.print());
document.getElementById("toggle-lead").addEventListener("click", () => {
  document.getElementById("lead-form").classList.toggle("hidden");
});

document.getElementById("lead-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const payload = {
    source: "dosarulcasei.amvi.ro",
    lead: {
      name: document.getElementById("nume").value.trim(),
      contact: document.getElementById("contact").value.trim()
    },
    report: lastReport,
    createdAt: new Date().toISOString()
  };
  console.log("LEAD_PAYLOAD", payload);
  const statusEl = document.getElementById("lead-status");
  statusEl.textContent = "Demo local: rezumatul a fost pregătit în consolă (fără trimitere externă).";
  statusEl.classList.add("is-sent");
});

function syncFromRange() {
  const n = Math.max(1, Math.min(500, Math.round(Number(mpRange.value) || 65)));
  mpVal.textContent = String(n);
  mpText.value = String(n);
}

function syncFromText(commit) {
  const raw = mpText.value.trim();
  if (raw === "") {
    if (!commit) return;
    mpText.value = "65";
    mpVal.textContent = "65";
    mpRange.value = "65";
    return;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return;
  const clamped = Math.max(1, Math.min(500, Math.round(parsed)));
  if (commit) mpText.value = String(clamped);
  mpVal.textContent = String(clamped);
  mpRange.value = String(clamped);
}

mpRange.addEventListener("input", syncFromRange);
mpText.addEventListener("input", () => syncFromText(false));
mpText.addEventListener("change", () => syncFromText(true));
mpText.addEventListener("blur", () => syncFromText(true));

// Tooltip "i"
const popover = document.getElementById("tip-popover");
document.querySelectorAll(".info-btn[data-tip]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = btn.getBoundingClientRect();
    popover.textContent = btn.dataset.tip;
    popover.classList.remove("hidden");
    const left = Math.min(window.innerWidth - 320, Math.max(12, rect.left - 120));
    const top = Math.min(window.innerHeight - 120, rect.bottom + 8);
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  });
});
document.addEventListener("click", () => popover.classList.add("hidden"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") popover.classList.add("hidden");
});

// Estimare echipare din select box-uri
const EQ_MID = {
  mobilier: { low: 8000, mid: 18000, high: 37500, vhigh: 60000 },
  electro:  { low: 4000, mid: 8500, high: 18500, vhigh: 30000 },
  valoare:  { none: 0, low: 2500, mid: 6500, high: 15000 }
};

function getEquipmentTotalEur() {
  const mode = document.getElementById("valoare-totala-echipare").value;
  const overrides = {
    sub_15k: 12000,
    "15_35k": 25000,
    "35_75k": 55000,
    peste_75k: 85000
  };
  if (mode !== "auto" && overrides[mode]) return overrides[mode];

  return (
    EQ_MID.mobilier[document.getElementById("eq-mobilier").value] +
    EQ_MID.electro[document.getElementById("eq-electro").value] +
    EQ_MID.valoare[document.getElementById("eq-valoare").value] +
    (document.getElementById("ferestre").checked ? 8000 : 0)
  );
}

(() => {
  const carousel = document.querySelector("[data-carousel]");
  const track = document.getElementById("hero-track");
  if (!carousel || !track) return;
  const slides = track.children.length;
  const dots = [...document.querySelectorAll(".carousel-dots .dot")];
  let idx = 0;
  let timer = null;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function goTo(next) {
    idx = (next + slides) % slides;
    track.style.transform = `translateX(-${idx * 100}%)`;
    dots.forEach((d, i) => d.classList.toggle("is-active", i === idx));
  }

  function stopAuto() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function startAuto() {
    if (reduceMotion || timer) return;
    timer = setInterval(() => {
      if (!document.hidden) goTo(idx + 1);
    }, 5500);
  }

  function resetAuto() {
    stopAuto();
    startAuto();
  }

  document.getElementById("prev-slide")?.addEventListener("click", () => {
    goTo(idx - 1);
    resetAuto();
  });
  document.getElementById("next-slide")?.addEventListener("click", () => {
    goTo(idx + 1);
    resetAuto();
  });
  dots.forEach((d) =>
    d.addEventListener("click", () => {
      goTo(Number(d.dataset.slide));
      resetAuto();
    })
  );

  carousel.addEventListener("mouseenter", stopAuto);
  carousel.addEventListener("mouseleave", startAuto);
  carousel.addEventListener("focusin", stopAuto);
  carousel.addEventListener("focusout", startAuto);

  startAuto();
})();