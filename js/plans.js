/* HyPr – Standard-Trainingspläne.
   Ein Plan = { id, name, doubles, description, steps: [ { kind, name, amount, distM, weight, note } ] }
   kind: "run" | "station" | "erg" | "rest" | "other"
   distM: Meter Laufdistanz (nur bei "run", für die Pace-Auswertung)                       */

const R = (name, distM, note) => ({ kind: "run", name, amount: distM >= 1000 ? (distM / 1000).toLocaleString("de-CH") + " km" : distM + " m", distM, note: note || "" });
const S = (name, amount, weight, note) => ({ kind: "station", name, amount, weight: weight || "", note: note || "" });
const E = (name, amount, note) => ({ kind: "erg", name, amount, note: note || "" });
const P = (amount, note) => ({ kind: "rest", name: "Pause", amount, note: note || "" });
const O = (name, amount, note) => ({ kind: "other", name, amount, note: note || "" });

function halfHyrox() {
  const st = [
    E("SkiErg", "500 m", "Wechsel alle 100 m"),
    S("Sled Push", "25 m (2 × 12,5)", "152 kg", "jeder 1 Bahn"),
    S("Sled Pull", "25 m (2 × 12,5)", "103 kg", "jeder 1 Bahn"),
    S("Burpee Broad Jump", "40 m", "", "Wechsel alle 10 m"),
    E("Rower", "500 m", "Wechsel alle 100 m"),
    S("Farmer Carry", "100 m", "2 × 24 kg", "je 50 m"),
    S("Sandbag Lunges", "50 m", "20 kg", "Wechsel alle 10 m"),
    S("Wall Balls", "50 Wdh.", "6 kg · 3 m", "Sets à 10, abwechselnd")
  ];
  const steps = [];
  st.forEach((s, i) => { steps.push(R("Lauf " + (i + 1), 500, "zusammen")); steps.push(s); });
  return steps;
}

function fullHyrox() {
  const st = [
    E("SkiErg", "1000 m"),
    S("Sled Push", "50 m (4 × 12,5)", "152 kg"),
    S("Sled Pull", "50 m (4 × 12,5)", "103 kg"),
    S("Burpee Broad Jump", "80 m"),
    E("Rower", "1000 m"),
    S("Farmer Carry", "200 m", "2 × 24 kg"),
    S("Sandbag Lunges", "100 m", "20 kg"),
    S("Wall Balls", "100 Wdh.", "6 kg · 3 m")
  ];
  const steps = [];
  st.forEach((s, i) => { steps.push(R("Lauf " + (i + 1), 1000)); steps.push(s); });
  return steps;
}

function runErg() {
  const steps = [O("Warm-up", "15 min", "Row/Ski locker, Mobility, 2 × 200 m + Steigerungen")];
  for (let r = 1; r <= 4; r++) {
    steps.push(R("R" + r + " Lauf", 800, "zusammen, RPE 7"));
    steps.push(E("R" + r + " Erg", "500 m", r % 2 ? "Jan Ski / Partner Row" : "Jan Row / Partner Ski"));
    steps.push(P(r < 4 ? "90 s" : "3 min", r < 4 ? "gehen" : "trinken"));
  }
  for (let r = 1; r <= 4; r++) {
    steps.push(S("Block B Runde " + r, "Push 12,5 m + Pull 12,5 m + 15 WB", "152 / 103 kg · 6 kg", "I go – you go, beide 1 Runde"));
  }
  steps.push(E("Zone-2-Erg", "15 min", "3 × 5 min Row/Ski, Puls < 140"));
  steps.push(O("Arme", "2 Supersets × 3", "Curl + Trizeps über Kopf · Hammercurl + Pushdown"));
  steps.push(O("Cool-down", "5 min"));
  return steps;
}

const DEFAULT_PLANS = [
  { id: "hyrox-freitag-run-erg", name: "Hyrox Freitag – Run & Erg", doubles: true,
    description: "4 × (800 m Lauf + 500 m Erg), Stationen I go – you go, Zone-2-Erg.", steps: runErg() },
  { id: "lauf-5km", name: "5 km Lauf", doubles: false,
    description: "5 × 1 km – nach jedem Kilometer „Fertig“ tippen.", steps: [1, 2, 3, 4, 5].map(k => R("Kilometer " + k, 1000)) },
  { id: "half-hyrox-doubles", name: "Halber Hyrox (Doubles)", doubles: true,
    description: "8 × 500 m Lauf + halbe Stationsmengen, Wettkampfgewichte Men.", steps: halfHyrox() },
  { id: "hyrox-open-men", name: "Hyrox (Open Men)", doubles: false,
    description: "Rennformat: 8 × 1 km + volle Stationen, Open-Men-Gewichte.", steps: fullHyrox() }
];

/* Startpunkt für die Analyse: Simulation vom 4. Dezember 2026 (Huawei Watch) */
const SEED_SESSIONS = [
  { id: "seed-2026-12-04", planId: "half-hyrox-doubles", planName: "Halber Hyrox (Doubles)",
    date: "2026-12-04T19:36:00", totalSec: 50 * 60 + 3, hrAvg: 145, hrMax: 178, rpe: null,
    splits: [], note: "Von der Uhr übernommen, ohne Stationszeiten." }
];
