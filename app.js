/* Mon Défi Épargne — tout reste sur le téléphone (localStorage). */
(() => {
  "use strict";

  const STORE = "defi-epargne-v1";
  const START = "2026-12-07";
  const END = "2027-02-07";
  const TOTAL_DAYS = 62;
  const RATES = { livretA: 1.7, ldds: 1.7, lep: 2.5, dateLabel: "1er novembre 2026" };

  const SOURCES_IN = ["Salaire", "Vinted", "Investissement", "Remboursement", "Cadeau", "Autre"];
  const REASONS_OUT = ["Courses", "Transport", "Santé", "Imprévu", "Autre"];
  const RESIST = ["Vêtements", "Resto / livraison", "Sortie", "Tech", "Autre"];

  // ---------- Données ----------
  const defaults = () => ({
    startBnp: null,
    startWise: null,
    bfAmount: 34.99,
    bfDay: 1,
    entries: [],
  });
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) return Object.assign(defaults(), JSON.parse(raw));
    } catch (e) { /* stockage indisponible */ }
    return defaults();
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); return true; }
    catch (e) { toast("Impossible d'enregistrer sur ce téléphone."); return false; }
  }

  // ---------- Dates ----------
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const todayIso = () => iso(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const longDay = (s) => { const d = parse(s); return (d.getDate() === 1 ? "1er" : d.getDate()) + " " + d.toLocaleDateString("fr-FR", { month: "long" }); };
  const fmtDate = (s, opts = { day: "numeric", month: "short" }) => parse(s).toLocaleDateString("fr-FR", opts);

  // ---------- Argent ----------
  const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  const nb = (str) => str.replace(/\u202f/g, "\u00a0");
  const money = (n) => nb(eur.format(n || 0));
  const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + money(Math.abs(n));
  const toNum = (v) => {
    if (v === null || v === undefined) return NaN;
    const n = parseFloat(String(v).replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  };
  const bigMoney = (n) => {
    const parts = eur.formatToParts(n || 0);
    let main = "", cents = "";
    let afterDec = false;
    for (const p of parts) {
      p.value = nb(p.value);
      if (p.type === "decimal") { afterDec = true; cents += p.value; continue; }
      if (afterDec && p.type === "fraction") { cents += p.value; continue; }
      if (p.type === "literal" && afterDec) { cents += p.value; continue; }
      if (p.type === "currency") { (afterDec ? (cents += p.value) : (main += p.value)); continue; }
      main += p.value;
    }
    return `${esc(main)}<span class="cents">${esc(cents)}</span>`;
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Prélèvements Basic-Fit tombant dans le défi
  function bfDates() {
    const out = [];
    const day = Math.min(Math.max(parseInt(state.bfDay, 10) || 1, 1), 28);
    const s = parse(START);
    for (let i = 0; i < 4; i++) {
      const d = new Date(s.getFullYear(), s.getMonth() + i, day);
      const k = iso(d);
      if (k >= START && k <= END) out.push(k);
    }
    return out;
  }

  function compute() {
    const today = todayIso();
    const inWindow = (d) => d >= START && d <= END;
    const e = state.entries;
    const sum = (f) => e.filter(f).reduce((a, x) => a + x.amount, 0);

    const bnpIn = sum((x) => x.type === "in" && x.account === "bnp" && inWindow(x.date));
    const bnpOut = sum((x) => x.type === "out" && x.account === "bnp" && inWindow(x.date));
    const bfPassed = bfDates().filter((d) => d <= today);
    const bfTotal = bfPassed.length * state.bfAmount;
    const wiseIn = sum((x) => x.type === "in" && x.account === "wise" && inWindow(x.date));
    const wiseOut = sum((x) => x.type === "out" && x.account === "wise" && inWindow(x.date));
    const resisted = sum((x) => x.type === "resist");
    const totalIn = bnpIn + wiseIn;

    const bnpNow = (state.startBnp || 0) + bnpIn - bnpOut - bfTotal;
    const wiseNow = (state.startWise || 0) + wiseIn - wiseOut;

    let dayN = diffDays(START, today) + 1;
    const started = dayN >= 1;
    const finished = today > END;
    dayN = Math.max(0, Math.min(TOTAL_DAYS, dayN));

    const brokenDays = new Set(e.filter((x) => x.type === "out" && x.account === "bnp").map((x) => x.date));
    const wiseDays = new Set(e.filter((x) => x.type === "out" && x.account === "wise").map((x) => x.date));

    // Série : jours d'affilée sans dépense BNP, jusqu'à aujourd'hui inclus
    let streak = 0;
    if (started) {
      let d = finished ? END : today;
      while (d >= START && !brokenDays.has(d)) { streak++; d = addDays(d, -1); }
    }
    const cleanDays = started ? Array.from({ length: dayN }, (_, i) => addDays(START, i)).filter((d) => !brokenDays.has(d)).length : 0;

    return {
      today, started, finished, dayN, streak, cleanDays,
      bnpIn, bnpOut, bfPassed, bfTotal, bnpNow,
      bnpSaved: bnpNow - (state.startBnp || 0),
      wiseIn, wiseOut, wiseNow, resisted, totalIn,
      brokenDays, wiseDays,
      nextBf: bfDates().find((d) => d > today) || null,
    };
  }

  // ---------- Rendu ----------
  const view = document.getElementById("view");
  let tab = "accueil";
  let journalFilter = "all";
  let adviceTab = "economiser";
  let thunkDay = null;

  function render() {
    document.querySelectorAll(".tab").forEach((b) => {
      if (b.dataset.tab === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    const c = compute();
    if (tab === "accueil") view.innerHTML = homeView(c);
    else if (tab === "journal") view.innerHTML = journalView();
    else if (tab === "conseils") view.innerHTML = adviceView(c);
    else view.innerHTML = settingsView();
    bindView();
  }

  function homeView(c) {
    const needsSetup = state.startBnp === null;
    let headline, sub;
    if (!c.started) {
      const n = diffDays(c.today, START);
      headline = "Mon défi zéro dépense";
      sub = `Il commence dans ${n} jour${n > 1 ? "s" : ""}, le lundi 7 décembre.`;
    } else if (c.finished) {
      headline = "Défi terminé";
      sub = `Du 7 décembre au 7 février : ${c.cleanDays} jours sur ${TOTAL_DAYS} sans toucher à la BNP.`;
    } else {
      headline = `Jour ${c.dayN} sur ${TOTAL_DAYS}`;
      sub = c.streak > 0 ? `${c.streak} jour${c.streak > 1 ? "s" : ""} d'affilée sans toucher à la BNP.` : "Nouvelle série à partir de demain. On repart.";
    }
    const pct = Math.round((c.dayN / TOTAL_DAYS) * 100);

    const welcome = needsSetup ? `
      <section class="panel welcome" style="margin-bottom:16px">
        <h2>Pour commencer</h2>
        <p>Indique ce qu'il y a sur tes comptes au 7 décembre. C'est la base pour calculer ce que tu économises.</p>
        <button class="btn primary block" style="margin-top:14px" data-go="reglages">Indiquer mes soldes</button>
      </section>` : "";

    const savedLine = needsSetup
      ? "Ajoute ton solde de départ dans Réglages."
      : c.started
        ? `<strong>${signed(c.bnpSaved)}</strong> depuis le 7 décembre`
        : "Le compteur démarre le 7 décembre.";

    const recent = sortedEntries().slice(0, 4);

    return `
      <header class="page-head">
        <h1>${headline}</h1>
        <p>${sub}</p>
        <div class="progress" aria-hidden="true">
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div class="progress-meta"><span>7 déc.</span><span>7 févr.</span></div>
        </div>
      </header>
      ${welcome}
      <section class="panel bnp-panel" aria-label="Compte BNP">
        <div class="bnp-top"><span class="tag"><svg><use href="#i-lock"/></svg>BNP, on n'y touche pas</span></div>
        <div class="big-amount">${needsSetup ? "—" : bigMoney(c.bnpNow)}</div>
        <div class="bnp-sub">${savedLine}</div>
        <div class="bnp-foot"><svg><use href="#i-dumbbell"/></svg>
          <span>Basic-Fit ${money(state.bfAmount)} ${c.nextBf ? `· prochain prélèvement le ${longDay(c.nextBf)}` : "· aucun autre prélèvement pendant le défi"}</span>
        </div>
        <div class="bnp-seal" aria-hidden="true">Sous<br>scellés<br>62 j</div>
      </section>

      <div class="duo">
        <section class="panel mini" aria-label="Compte Wise">
          <div class="k"><span class="dot wise"></span>Wise</div>
          <div class="v">${money(c.wiseNow)}</div>
          <div class="s">${c.wiseOut > 0 ? `${money(c.wiseOut)} dépensés` : "Aucune dépense"}</div>
        </section>
        <section class="panel mini" aria-label="Argent reçu">
          <div class="k"><span class="dot gain"></span>Reçu pendant le défi</div>
          <div class="v">${money(c.totalIn)}</div>
          <div class="s">${c.resisted > 0 ? `${money(c.resisted)} d'achats évités` : "BNP + Wise"}</div>
        </section>
      </div>

      <h2 class="sec">Carte du défi <span class="aside"><span class="count">${c.cleanDays}</span> / ${TOTAL_DAYS} tampons</span></h2>
      ${stampCard(c)}

      <h2 class="sec">Dernières entrées ${recent.length ? `<button class="btn ghost" style="min-height:32px;padding:0 4px;font-size:.88rem" data-go="journal">Tout voir</button>` : ""}</h2>
      ${recent.length ? `<div class="list">${recent.map(rowHtml).join("")}</div>` : `
        <div class="list empty"><strong>Rien pour l'instant</strong>Dès que tu reçois de l'argent, note-le avec le bouton +.</div>`}
    `;
  }

  function stampCard(c) {
    const months = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
    const bf = new Set(bfDates());
    let cells = "";
    const lead = (parse(START).getDay() + 6) % 7; // lundi = 0
    for (let i = 0; i < lead; i++) cells += `<div class="cell blank"></div>`;
    for (let i = 0; i < TOTAL_DAYS; i++) {
      const d = addDays(START, i);
      const dt = parse(d);
      const past = d <= c.today;
      const broken = c.brokenDays.has(d);
      const stamped = past && !broken && d >= START;
      const isToday = d === c.today;
      const monthStart = dt.getDate() === 1 || i === 0;
      const rot = ((dt.getDate() * 37 + dt.getMonth() * 11) % 24) - 12;
      const cls = ["cell"];
      if (stamped) cls.push("stamped");
      if (broken) cls.push("broken");
      if (isToday && !stamped && !broken) cls.push("today");
      if (monthStart) cls.push("month-start");
      if (thunkDay === d && stamped) cls.push("thunk");
      const label = `${fmtDate(d, { weekday: "long", day: "numeric", month: "long" })}${stamped ? ", BNP intact" : broken ? ", dépense BNP" : ""}${c.wiseDays.has(d) ? ", dépense Wise" : ""}${bf.has(d) ? ", prélèvement Basic-Fit" : ""}`;
      cells += `<div class="${cls.join(" ")}" style="--rot:${rot}deg" role="img" aria-label="${esc(label)}">
        <span>${dt.getDate()}</span>${monthStart ? `<span class="mo">${months[dt.getMonth()]}</span>` : ""}
        ${stamped ? `<span class="ink"><svg><use href="#i-shield"/></svg></span>` : ""}
        ${c.wiseDays.has(d) ? `<span class="mark wise"></span>` : ""}
        ${bf.has(d) ? `<span class="mark bf"></span>` : ""}
      </div>`;
    }
    return `
      <section class="panel stampcard">
        <div class="weekdays" aria-hidden="true"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
        <div class="grid" style="margin-top:14px">${cells}</div>
        <div class="legend">
          <span><i class="sw"></i>BNP intact</span>
          <span><i class="sw fill"></i>Dépense BNP</span>
          <span><i class="dot wise"></i>Dépense Wise</span>
          <span><i class="dot" style="background:var(--ink-2)"></i>Basic-Fit</span>
        </div>
      </section>`;
  }

  function sortedEntries() {
    return [...state.entries].sort((a, b) => (b.date + b.created).localeCompare(a.date + a.created));
  }

  function rowHtml(x) {
    const acc = x.account === "bnp" ? "BNP" : "Wise";
    let icon, amt, title, cls;
    if (x.type === "in") { icon = "i-arrow-in"; cls = "in"; amt = `<span class="amt in">+${money(x.amount)}</span>`; title = x.source; }
    else if (x.type === "out") { icon = "i-arrow-out"; cls = `out ${x.account}`; amt = `<span class="amt">−${money(x.amount)}</span>`; title = x.source; }
    else { icon = "i-shield"; cls = "resist"; amt = `<span class="amt resist">${money(x.amount)}</span>`; title = `Résisté : ${x.source}`; }
    const meta = [fmtDate(x.date), x.type === "resist" ? "pas acheté" : acc, x.note].filter(Boolean).join(" · ");
    return `<button class="row" data-edit="${x.id}">
      <span class="ic ${cls}"><svg><use href="#${icon}"/></svg></span>
      <span style="min-width:0"><div class="t">${esc(title)}</div><div class="d">${esc(meta)}</div></span>
      ${amt}
    </button>`;
  }

  function journalView() {
    const all = sortedEntries();
    const filt = all.filter((x) =>
      journalFilter === "all" ? true :
      journalFilter === "resist" ? x.type === "resist" :
      x.type !== "resist" && x.account === journalFilter);
    const groups = {};
    filt.forEach((x) => {
      const k = parse(x.date).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
      (groups[k] = groups[k] || []).push(x);
    });
    const opt = (v, l) => `<label><input type="radio" name="jf" value="${v}" ${journalFilter === v ? "checked" : ""}><span>${l}</span></label>`;
    const body = filt.length
      ? Object.entries(groups).map(([k, xs]) => `<div class="group-label">${esc(k)}</div><div class="list">${xs.map(rowHtml).join("")}</div>`).join("")
      : `<div class="list empty" style="margin-top:16px"><strong>${all.length ? "Rien dans ce filtre" : "Ton journal est vide"}</strong>${all.length ? "Essaie un autre compte." : "Chaque rentrée d'argent ou dépense Wise s'affichera ici."}</div>`;
    return `
      <header class="page-head"><h1>Journal</h1><p>Touche une ligne pour la modifier.</p></header>
      <div class="seg filters" role="radiogroup" aria-label="Filtrer">${opt("all", "Tout")}${opt("bnp", "BNP")}${opt("wise", "Wise")}${opt("resist", "Évités")}</div>
      ${body}`;
  }

  // ---------- Conseils ----------
  const SAVE_TIPS = [
    ["La règle des 72 heures", "Avant tout achat qui n'est pas vital", `<p>Tu as envie de quelque chose ? Note-le avec le bouton + en « J'ai résisté » et attends 72 heures. La plupart des envies disparaissent toutes seules, et le montant s'ajoute à tes achats évités.</p>`],
    ["Rends l'achat difficile", "Moins de friction = plus de dépenses", `<ul><li>Supprime les cartes enregistrées dans les apps (Uber Eats, Zalando, Amazon…).</li><li>Désactive les notifications promo et désabonne-toi des newsletters de marques.</li><li>Déconnecte Apple Pay / Google Pay de la carte BNP pendant le défi.</li></ul>`],
    ["Manger sans dépenser plus", "Le poste qui dérape le plus vite", `<ul><li>Prépare tes repas du dimanche pour 3–4 jours (batch cooking).</li><li>Gourde et café faits maison dans le sac.</li><li>Resto U du CROUS : repas à tarif social, et à 1 € pour les boursiers.</li><li>Fais une liste avant les courses, et n'y va pas le ventre vide.</li></ul>`],
    ["Sortir sans payer", "Le défi n'est pas une punition", `<ul><li>Les musées et monuments nationaux sont gratuits pour les moins de 26 ans résidents de l'UE.</li><li>Séances Basic-Fit : c'est déjà payé, profites-en au maximum.</li><li>Soirées chez quelqu'un plutôt qu'au bar, balades, bibliothèques, événements gratuits de ta fac.</li></ul>`],
    ["Fais travailler ton placard", "Vinted, c'est ton compte Wise qui grossit", `<p>Chaque semaine, sors 2 ou 3 articles que tu ne portes plus et mets-les en vente. Note chaque vente reçue dans l'app, source « Vinted », compte Wise.</p>`],
    ["Les achats « nécessaires »", "Quand tu dois vraiment payer", `<ul><li>Paie avec Wise, jamais avec la BNP, et note la dépense tout de suite.</li><li>Demande-toi : est-ce que je peux l'emprunter, le réparer, ou attendre la fin du défi ?</li><li>Achète d'occasion en priorité.</li></ul>`],
    ["Si tu craques", "Ça arrive, ce qui compte c'est la suite", `<p>Note la dépense quand même : un compte honnête vaut plus qu'un compte parfait. Ta série repart à zéro, mais ton total économisé, lui, reste.</p>`],
  ];

  const INVEST_TIPS = [
    ["1. D'abord, une épargne de précaution", "Avant d'investir quoi que ce soit", `<p>Garde l'équivalent de <strong>3 à 6 mois de dépenses</strong> disponible à tout moment, sur un livret réglementé : sans risque, sans impôt, retirable quand tu veux.</p><ul><li><strong>Livret A</strong> : ${RATES.livretA.toLocaleString("fr-FR")} % net, plafond 22 950 €.</li><li><strong>LDDS</strong> : ${RATES.ldds.toLocaleString("fr-FR")} % net, plafond 12 000 €.</li><li><strong>LEP</strong> : ${RATES.lep.toLocaleString("fr-FR")} % net, plafond 10 000 €, réservé aux revenus modestes. Beaucoup d'étudiants y ont droit : vérifie avec ton avis d'imposition (ou celui de tes parents si tu es rattaché).</li></ul><p class="muted">Taux en vigueur au ${RATES.dateLabel}, révisables le 1er février et le 1er août.</p>`],
    ["2. Le PEA pour le long terme", "L'enveloppe la plus intéressante pour la bourse", `<ul><li>Plan d'épargne en actions, plafond de versements 150 000 €.</li><li>Après <strong>5 ans</strong>, les gains sont exonérés d'impôt sur le revenu (seuls les prélèvements sociaux restent dus).</li><li>Ouvre-le tôt, même avec 10 € : c'est la date d'ouverture qui fait courir les 5 ans.</li><li>Chez un courtier en ligne, les frais sont faibles.</li></ul>`],
    ["3. Les ETF : simple et diversifié", "Un seul produit, des centaines d'entreprises", `<p>Un ETF (ou « tracker ») réplique un indice entier. Un ETF « Monde » (MSCI World ou MSCI ACWI) éligible PEA te répartit sur des milliers d'entreprises de nombreux pays, avec des frais annuels souvent sous 0,5 %.</p><p>Ça monte et ça baisse : sur quelques mois tu peux perdre de l'argent. Sur 10 ans et plus, l'historique est bien plus favorable, sans garantie.</p>`],
    ["4. Investis un peu, chaque mois", "Le versement programmé", `<p>Plutôt que de chercher le « bon moment », mets un petit montant fixe chaque mois (même 20 ou 50 €). Tu lisses les hauts et les bas, et ça devient une habitude, comme ce défi.</p>`],
    ["5. L'assurance-vie, plus tard", "Utile, mais pas prioritaire à ton âge", `<p>Avantages fiscaux après 8 ans et grande souplesse. Choisis un contrat en ligne sans frais sur versements. Ouvrir un petit contrat tôt permet aussi de « prendre date ».</p>`],
    ["Les pièges à éviter", "Si c'est trop beau, c'est une arnaque", `<ul><li>Promesses de rendement garanti élevé, « formations » trading sur Instagram ou TikTok, CFD, Forex.</li><li>Crypto : extrêmement volatile, jamais avec l'argent dont tu as besoin.</li><li>Avant d'investir quelque part, vérifie la liste noire de l'AMF (amf-france.org).</li></ul>`],
  ];

  function adviceView(c) {
    const opt = (v, l) => `<label><input type="radio" name="at" value="${v}" ${adviceTab === v ? "checked" : ""}><span>${l}</span></label>`;
    const list = (tips) => `<div class="advice">${tips.map(([t, s, b]) =>
      `<details><summary><span>${t}<small>${s}</small></span><svg><use href="#i-chev"/></svg></summary><div class="body">${b}</div></details>`).join("")}</div>`;
    const base = Math.max(0, Math.round(c.bnpSaved > 0 ? c.bnpSaved : 500));
    const body = adviceTab === "economiser"
      ? list(SAVE_TIPS)
      : `<div class="panel sim">
          <label for="simRange">Si je place cette somme pendant 1 an</label>
          <div class="sim-val" id="simVal">${money(base)}</div>
          <input type="range" id="simRange" min="50" max="5000" step="50" value="${Math.min(5000, Math.max(50, Math.round(base / 50) * 50))}">
          <table class="sim-table" id="simTable"></table>
          <p class="hint">Calcul simplifié sur 12 mois à taux constant. Les livrets calculent les intérêts par quinzaine.</p>
        </div>
        <h2 class="sec">Par où commencer</h2>
        ${list(INVEST_TIPS)}
        <p class="notice">Ces infos sont éducatives et générales, pas un conseil personnalisé. Pour une décision importante, compare plusieurs sources ou demande à un conseiller indépendant.</p>`;
    return `
      <header class="page-head"><h1>Conseils</h1><p>Pour tenir les deux mois, et pour faire fructifier ce que tu mets de côté.</p></header>
      <div class="seg" role="radiogroup" aria-label="Type de conseils" style="margin-bottom:16px">${opt("economiser", "Économiser")}${opt("investir", "Investir")}</div>
      ${body}`;
  }

  function updateSim(v) {
    const table = document.getElementById("simTable");
    if (!table) return;
    document.getElementById("simVal").textContent = money(v);
    const r = (rate) => v * rate / 100;
    table.innerHTML = `
      <tr><th>Livret A ou LDDS</th><td>+${money(r(RATES.livretA))}<small>sans risque</small></td></tr>
      <tr><th>LEP (si éligible)</th><td>+${money(r(RATES.lep))}<small>sans risque</small></td></tr>
      <tr><th>Compte courant BNP</th><td>+${money(0)}<small>ne rapporte rien</small></td></tr>`;
  }

  // ---------- Réglages ----------
  function settingsView() {
    const v = (n) => (n === null || n === undefined ? "" : String(n).replace(".", ","));
    return `
      <header class="page-head"><h1>Réglages</h1><p>Tes données restent sur ce téléphone.</p></header>
      <form class="panel settings" id="settingsForm" novalidate>
        <label class="field"><span class="label">Solde BNP au 7 décembre</span>
          <span class="input-eur"><input inputmode="decimal" name="startBnp" value="${v(state.startBnp)}" placeholder="Ex. 850,00"></span></label>
        <label class="field"><span class="label">Solde Wise au 7 décembre</span>
          <span class="input-eur"><input inputmode="decimal" name="startWise" value="${v(state.startWise)}" placeholder="Ex. 230,00"></span></label>
        <div class="field-row" style="grid-template-columns:1fr 1fr">
          <label class="field"><span class="label">Basic-Fit / mois</span>
            <span class="input-eur"><input inputmode="decimal" name="bfAmount" value="${v(state.bfAmount)}"></span></label>
          <label class="field"><span class="label">Jour du prélèvement</span>
            <input inputmode="numeric" name="bfDay" value="${state.bfDay}" placeholder="1 à 28"></label>
        </div>
        <p class="hint">Le prélèvement Basic-Fit est retiré automatiquement du solde BNP à cette date. Il ne casse pas ta série.</p>
        <button class="btn primary block" style="margin-top:18px" type="submit">Enregistrer</button>
      </form>

      <h2 class="sec">Sauvegarde</h2>
      <div class="panel settings stack" style="padding-top:16px">
        <p class="hint" style="margin:0 0 4px">Si tu changes de téléphone ou effaces les données du navigateur, ton journal disparaît. Exporte-le de temps en temps.</p>
        <button class="btn secondary block" id="exportBtn" type="button">Exporter mes données</button>
        <label class="btn secondary block" style="cursor:pointer">Importer une sauvegarde<input type="file" id="importInput" accept="application/json,.json" hidden></label>
        <button class="btn ghost danger block" id="resetBtn" type="button">Tout effacer</button>
      </div>
      <p class="hint" style="text-align:center;margin-top:20px">Mon Défi Épargne · fonctionne hors ligne</p>`;
  }

  // ---------- Feuille d'ajout ----------
  const sheet = document.getElementById("sheet");
  const form = document.getElementById("entryForm");
  const amountEl = document.getElementById("amount");
  const dateEl = document.getElementById("date");
  const noteEl = document.getElementById("note");
  let editingId = null;

  function chipsFor(type) {
    return type === "in" ? SOURCES_IN : type === "out" ? REASONS_OUT : RESIST;
  }
  function renderChips(type, selected) {
    const list = chipsFor(type);
    const sel = list.includes(selected) ? selected : list[0];
    document.getElementById("sourceChips").innerHTML = list.map((s) =>
      `<label class="chip"><input type="radio" name="source" value="${esc(s)}" ${s === sel ? "checked" : ""}><span>${esc(s)}</span></label>`).join("");
    document.getElementById("sourceLegend").textContent =
      type === "in" ? "D'où vient l'argent ?" : type === "out" ? "Pour quoi ?" : "Qu'est-ce que tu n'as pas acheté ?";
  }
  function syncForm() {
    const type = form.type.value;
    const acc = form.account.value;
    document.getElementById("accountField").hidden = type === "resist";
    document.getElementById("bnpWarn").hidden = !(type === "out" && acc === "bnp");
    noteEl.placeholder = type === "in" ? "Ex. veste vendue sur Vinted" : type === "out" ? "Ex. pharmacie" : "Ex. baskets vues en vitrine";
  }

  function openSheet(entry) {
    editingId = entry ? entry.id : null;
    document.getElementById("sheetTitle").textContent = entry ? "Modifier l'entrée" : "Nouvelle entrée";
    document.getElementById("deleteEntry").hidden = !entry;
    document.getElementById("amountError").hidden = true;
    const type = entry ? entry.type : "in";
    form.type.value = type;
    form.account.value = entry ? entry.account || "bnp" : "bnp";
    renderChips(type, entry ? entry.source : null);
    amountEl.value = entry ? String(entry.amount).replace(".", ",") : "";
    dateEl.value = entry ? entry.date : todayIso();
    noteEl.value = entry ? entry.note || "" : "";
    syncForm();
    sheet.showModal();
    setTimeout(() => amountEl.focus(), 60);
  }
  function closeSheet() { sheet.close(); }

  form.addEventListener("change", (e) => {
    if (e.target.name === "type") {
      if (e.target.value === "out") form.account.value = "wise";
      if (e.target.value === "in") form.account.value = "bnp";
      renderChips(e.target.value);
    }
    syncForm();
  });
  document.getElementById("sheetClose").addEventListener("click", closeSheet);
  sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const amount = toNum(amountEl.value);
    if (!(amount > 0)) {
      document.getElementById("amountError").hidden = false;
      amountEl.focus();
      return;
    }
    const type = form.type.value;
    const entry = {
      id: editingId || (Date.now().toString(36) + Math.random().toString(36).slice(2, 7)),
      created: editingId ? (state.entries.find((x) => x.id === editingId) || {}).created || Date.now().toString(36) : Date.now().toString(36),
      type,
      account: type === "resist" ? null : form.account.value,
      amount,
      source: (form.querySelector('input[name="source"]:checked') || {}).value || "Autre",
      date: dateEl.value || todayIso(),
      note: noteEl.value.trim(),
    };
    if (editingId) state.entries = state.entries.map((x) => (x.id === editingId ? entry : x));
    else state.entries.push(entry);
    if (!save()) return;
    closeSheet();
    const msg = type === "in" ? `${money(amount)} ajoutés sur ${entry.account === "bnp" ? "BNP" : "Wise"}`
      : type === "out" ? (entry.account === "bnp" ? "Dépense BNP notée. Demain, on repart." : `Dépense Wise de ${money(amount)} notée`)
      : `Bien joué : ${money(amount)} pas dépensés`;
    toast(editingId ? "Entrée modifiée" : msg);
    if (!editingId && entry.date === todayIso()) thunkDay = todayIso();
    tab = editingId ? tab : (tab === "journal" ? "journal" : "accueil");
    render();
    thunkDay = null;
  });

  let deleteArmed = false;
  document.getElementById("deleteEntry").addEventListener("click", (e) => {
    const btn = e.currentTarget;
    if (!deleteArmed) {
      deleteArmed = true; btn.textContent = "Confirmer la suppression";
      setTimeout(() => { deleteArmed = false; btn.textContent = "Supprimer"; }, 3000);
      return;
    }
    deleteArmed = false; btn.textContent = "Supprimer";
    state.entries = state.entries.filter((x) => x.id !== editingId);
    save(); closeSheet(); toast("Entrée supprimée"); render();
  });

  // ---------- Liaisons ----------
  function bindView() {
    view.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
    view.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => {
      const x = state.entries.find((y) => y.id === b.dataset.edit);
      if (x) openSheet(x);
    }));
    view.querySelectorAll('input[name="jf"]').forEach((r) => r.addEventListener("change", () => { journalFilter = r.value; render(); }));
    view.querySelectorAll('input[name="at"]').forEach((r) => r.addEventListener("change", () => { adviceTab = r.value; render(); }));
    const range = document.getElementById("simRange");
    if (range) { updateSim(+range.value); range.addEventListener("input", () => updateSim(+range.value)); }

    const sf = document.getElementById("settingsForm");
    if (sf) sf.addEventListener("submit", (e) => {
      e.preventDefault();
      const bnp = sf.startBnp.value.trim() === "" ? null : toNum(sf.startBnp.value);
      const wise = sf.startWise.value.trim() === "" ? null : toNum(sf.startWise.value);
      const bfA = toNum(sf.bfAmount.value);
      const bfD = parseInt(sf.bfDay.value, 10);
      if ((bnp !== null && Number.isNaN(bnp)) || (wise !== null && Number.isNaN(wise))) return toast("Vérifie les soldes : un nombre comme 850,50.");
      if (!(bfA >= 0)) return toast("Montant Basic-Fit invalide.");
      if (!(bfD >= 1 && bfD <= 28)) return toast("Jour du prélèvement : entre 1 et 28.");
      Object.assign(state, { startBnp: bnp, startWise: wise, bfAmount: bfA, bfDay: bfD });
      if (save()) { toast("Réglages enregistrés"); go("accueil"); }
    });
    const ex = document.getElementById("exportBtn");
    if (ex) ex.addEventListener("click", exportData);
    const im = document.getElementById("importInput");
    if (im) im.addEventListener("change", importData);
    const rs = document.getElementById("resetBtn");
    if (rs) {
      let armed = false;
      rs.addEventListener("click", () => {
        if (!armed) { armed = true; rs.textContent = "Touche encore pour tout effacer"; setTimeout(() => { armed = false; rs.textContent = "Tout effacer"; }, 3500); return; }
        state = defaults(); save(); toast("Données effacées"); go("accueil");
      });
    }
  }

  function go(t) { tab = t; render(); window.scrollTo({ top: 0 }); view.focus({ preventScroll: true }); }
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => go(b.dataset.tab)));
  document.getElementById("addBtn").addEventListener("click", () => openSheet(null));

  async function exportData() {
    const name = `defi-epargne-${todayIso()}.json`;
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    try {
      const file = new File([blob], name, { type: "application/json" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Sauvegarde Défi Épargne" }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function importData(e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || !Array.isArray(d.entries)) throw new Error();
        state = Object.assign(defaults(), d);
        save(); toast(`Sauvegarde importée : ${state.entries.length} entrées`); go("accueil");
      } catch (err) { toast("Ce fichier n'est pas une sauvegarde valide."); }
    };
    r.readAsText(f);
  }

  let toastTimer;
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  render();

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
