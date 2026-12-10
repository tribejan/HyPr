/* HyPr – kleine SVG-Diagramme ohne Bibliothek (offline-fähig).
   lineChart: ein Messwert über die Zeit, mit Tipp-Tooltip.
   barChart:  Balken pro Kategorie (z.B. Wochen), mit Tipp-Tooltip.                         */
const Charts = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  function ticks(min, max, n) {
    const span = max - min || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => span / s <= n) || 10 * mag;
    const out = []; for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(6));
    return { out, step };
  }
  function setup(host, emptyText, hasData) {
    host.innerHTML = "";
    if (!hasData) { const d = document.createElement("div"); d.className = "empty"; d.textContent = emptyText; host.appendChild(d); return null; }
    const W = Math.max(240, host.clientWidth), H = host.clientHeight || 190;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}` }, host);
    const tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; host.appendChild(tip);
    return { W, H, svg, tip };
  }
  function bindHover(host, svg, tip, targets) {
    // targets: [{x, y, text}] in SVG coords (= CSS px since viewBox matches width)
    const show = (clientX) => {
      const r = svg.getBoundingClientRect(); const x = clientX - r.left;
      let best = null, bd = Infinity; targets.forEach(t => { const d = Math.abs(t.x - x); if (d < bd) { bd = d; best = t; } });
      if (!best || bd > 40) { tip.hidden = true; return; }
      tip.textContent = best.text; tip.hidden = false; tip.style.left = best.x + "px"; tip.style.top = best.y + "px";
    };
    svg.addEventListener("pointerdown", e => show(e.clientX));
    svg.addEventListener("pointermove", e => show(e.clientX));
    svg.addEventListener("pointerleave", () => { tip.hidden = true; });
  }

  /* opts: { points:[{t,y,tip,label}], yFmt, color, emptyText, minY, maxY, lowerIsBetter } */
  function lineChart(host, opts) {
    const pts = opts.points || [];
    const s = setup(host, opts.emptyText || "Noch keine Daten", pts.length > 0); if (!s) return;
    const { W, H, svg, tip } = s;
    const m = { l: opts.yw || 44, r: 14, t: 20, b: 24 };
    let y0 = Math.min(...pts.map(p => p.y)), y1 = Math.max(...pts.map(p => p.y));
    const pad = (y1 - y0) * 0.15 || Math.max(1, Math.abs(y1) * 0.1);
    y0 = opts.minY != null ? Math.min(opts.minY, y0) : y0 - pad; y1 = opts.maxY != null ? Math.max(opts.maxY, y1) : y1 + pad;
    const tk = ticks(y0, y1, 4); y0 = Math.min(y0, tk.out[0]); y1 = Math.max(y1, tk.out[tk.out.length - 1]);
    let x0 = Math.min(...pts.map(p => p.t)), x1 = Math.max(...pts.map(p => p.t));
    if (x1 - x0 < 7 * 864e5) { const c = (x0 + x1) / 2; x0 = c - 3.5 * 864e5; x1 = c + 3.5 * 864e5; }
    const X = t => m.l + (t - x0) / (x1 - x0) * (W - m.l - m.r);
    const Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
    const grid = css("--line"), color = css(opts.color || "--accent"), surf = css("--surface");
    tk.out.forEach(v => { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: grid, "stroke-width": 1 }, svg); el("text", { x: m.l - 6, y: Y(v) + 3.5, "text-anchor": "end" }, svg, opts.yFmt(v)); });
    // x labels: first and last date (+ middle if room)
    const fmt = t => new Date(t).toLocaleDateString("de-CH", { day: "numeric", month: "short" });
    const xl = pts.length > 2 && W > 320 ? [pts[0].t, pts[Math.floor(pts.length / 2)].t, pts[pts.length - 1].t] : [pts[0].t, pts[pts.length - 1].t];
    [...new Set(xl)].forEach((t, i, a) => el("text", { x: X(t), y: H - 6, "text-anchor": a.length === 1 ? "middle" : i === 0 ? "start" : i === a.length - 1 ? "end" : "middle" }, svg, fmt(t)));
    if (pts.length > 1) {
      let d = "", a = ""; pts.forEach((p, i) => { d += (i ? "L" : "M") + X(p.t).toFixed(1) + "," + Y(p.y).toFixed(1); });
      a = d + `L${X(pts[pts.length - 1].t).toFixed(1)},${Y(y0)}L${X(pts[0].t).toFixed(1)},${Y(y0)}Z`;
      el("path", { d: a, fill: color, opacity: .12 }, svg);
      el("path", { d, fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    }
    const targets = [];
    pts.forEach((p, i) => {
      const last = i === pts.length - 1;
      el("circle", { cx: X(p.t), cy: Y(p.y), r: last ? 5 : 4, fill: last ? color : surf, stroke: last ? surf : color, "stroke-width": 2 }, svg);
      if (p.label != null) el("text", { x: X(p.t), y: Y(p.y) - 9, "text-anchor": "middle", style: "fill:" + css("--ink") }, svg, p.label);
      targets.push({ x: X(p.t), y: Y(p.y), text: p.tip });
    });
    // best marker
    if (opts.best && pts.length > 1) {
      const bv = opts.lowerIsBetter ? Math.min(...pts.map(p => p.y)) : Math.max(...pts.map(p => p.y));
      el("line", { x1: m.l, x2: W - m.r, y1: Y(bv), y2: Y(bv), stroke: css("--good"), "stroke-width": 1, "stroke-dasharray": "3 4", opacity: .8 }, svg);
      el("text", { x: W - m.r, y: Y(bv) - 4, "text-anchor": "end", style: "fill:" + css("--good") }, svg, "Bestwert");
    }
    bindHover(host, svg, tip, targets);
  }

  /* opts: { bars:[{label, value, tip, highlight}], yFmt, color, emptyText } */
  function barChart(host, opts) {
    const bars = opts.bars || [];
    const s = setup(host, opts.emptyText || "Noch keine Daten", bars.some(b => b.value > 0)); if (!s) return;
    const { W, H, svg, tip } = s;
    const m = { l: opts.yw || 36, r: 6, t: 14, b: 24 };
    const vmax = Math.max(...bars.map(b => b.value)); const tk = ticks(0, vmax * 1.1, 4);
    while (tk.out[tk.out.length - 1] < vmax) tk.out.push(+(tk.out[tk.out.length - 1] + tk.step).toFixed(6));
    const y1 = tk.out[tk.out.length - 1];
    const Y = v => H - m.b - v / y1 * (H - m.t - m.b);
    const grid = css("--line"), color = css(opts.color || "--accent"), faint = css("--surface-2");
    tk.out.forEach(v => { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: grid, "stroke-width": 1 }, svg); el("text", { x: m.l - 6, y: Y(v) + 3.5, "text-anchor": "end" }, svg, opts.yFmt(v)); });
    const slot = (W - m.l - m.r) / bars.length, bw = Math.min(26, slot - 4);
    const targets = [];
    bars.forEach((b, i) => {
      const cx = m.l + slot * i + slot / 2, h = Math.max(0, Y(0) - Y(b.value));
      if (b.value > 0) {
        const x = cx - bw / 2, y = Y(b.value), r = Math.min(4, h);
        el("path", { d: `M${x},${Y(0)}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${Y(0)}Z`, fill: b.highlight ? color : color, opacity: b.highlight ? 1 : .55 }, svg);
      } else el("rect", { x: cx - bw / 2, y: Y(0) - 2, width: bw, height: 2, fill: faint }, svg);
      const every = bars.length > 8 ? (W < 380 ? 3 : 2) : 1;
      if ((bars.length - 1 - i) % every === 0) el("text", { x: cx, y: H - 6, "text-anchor": "middle" }, svg, b.label);
      targets.push({ x: cx, y: Y(b.value), text: b.tip });
    });
    bindHover(host, svg, tip, targets);
  }
  return { lineChart, barChart };
})();
