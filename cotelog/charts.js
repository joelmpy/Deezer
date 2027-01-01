/* Graphiques SVG sans dépendance. Chaque fonction renvoie un élément qui se redessine à sa largeur. */
(function (root) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const s = (tag, attrs = {}, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.append(...kids);
    return el;
  };

  function responsive(height, label, draw) {
    const box = document.createElement("div");
    box.className = "chart";
    box.style.height = height + "px";
    let last = 0;
    new ResizeObserver(([e]) => {
      const w = Math.floor(e.contentRect.width);
      if (!w || w === last) return;
      last = w;
      const svg = s("svg", { width: w, height, role: "img", "aria-label": label });
      draw(svg, w, height);
      box.replaceChildren(svg);
    }).observe(box);
    return box;
  }

  /** Graduations rondes qui incluent toujours zéro. */
  function ticks(min, max, n = 4) {
    min = Math.min(0, min); max = Math.max(0, max);
    if (min === max) max = 10;
    const raw = (max - min) / n, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((k) => k * mag).find((k) => k >= raw);
    const out = [];
    for (let i = Math.floor(min / step); i <= Math.ceil(max / step); i++) out.push(i * step);
    return out;
  }

  const tip = () => document.getElementById("tip");
  function showTip(x, y, value, label) {
    const t = tip();
    const b = document.createElement("strong"), l = document.createElement("span");
    b.textContent = value; l.textContent = label;
    t.replaceChildren(b, l);
    t.hidden = false;
    const r = t.getBoundingClientRect();
    t.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + "px";
    t.style.top = (y - r.height - 14 < 8 ? y + 18 : y - r.height - 14) + "px";
  }
  const hideTip = () => { tip().hidden = true; };

  function frame(svg, w, h, values, fmt) {
    const t = ticks(Math.min(...values), Math.max(...values));
    const lo = t[0], hi = t[t.length - 1], top = 10, bottom = h - 26;
    const y = (v) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
    const left = Math.max(...t.map((v) => fmt(v).length)) * 6.6 + 12;
    for (const v of t) {
      svg.append(
        s("line", { x1: left, x2: w, y1: y(v), y2: y(v), class: v === 0 ? "base" : "grid" }),
        s("text", { x: left - 8, y: y(v) + 4, "text-anchor": "end", class: "tick" }, fmt(v)),
      );
    }
    return { y, left, bottom, top };
  }

  /** Courbe du profit cumulé. points: [{day, total, profit, count}] */
  function line(points, { fmt, axis, date, label }) {
    return responsive(260, label, (svg, w, h) => {
      const { y, left, bottom, top } = frame(svg, w, h, points.map((p) => p.total), axis);
      const t = points.map((p) => Date.parse(p.day));
      const t0 = t[0], span = t[t.length - 1] - t0;
      const x = (i) => (span ? left + 6 + ((t[i] - t0) / span) * (w - left - 14) : (left + w) / 2);
      const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.total).toFixed(1)}`).join("");
      const n = points.length - 1;
      svg.append(
        s("path", { d: `${path}L${x(n)} ${y(0)}L${x(0)} ${y(0)}Z`, class: "area" }),
        s("path", { d: path, class: "line" }),
        s("text", { x: left + 6, y: h - 6, class: "tick" }, date(points[0].day)),
      );
      if (n) svg.append(s("text", { x: w - 2, y: h - 6, "text-anchor": "end", class: "tick" }, date(points[n].day)));
      const cross = s("line", { y1: top, y2: bottom, class: "cross", visibility: "hidden" });
      const dot = s("circle", { r: 5, class: "dot", cx: x(n), cy: y(points[n].total) });
      svg.append(cross, dot);

      let cur = n;
      const show = (i) => {
        cur = i;
        const p = points[i], r = svg.getBoundingClientRect();
        cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
        dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(p.total));
        showTip(r.left + x(i), r.top + y(p.total), fmt(p.total), `${date(p.day)} · ${fmt(p.profit)} ce jour`);
      };
      const reset = () => {
        cur = n;
        cross.setAttribute("visibility", "hidden");
        dot.setAttribute("cx", x(n)); dot.setAttribute("cy", y(points[n].total));
        hideTip();
      };
      const near = (e) => {
        const px = e.clientX - svg.getBoundingClientRect().left;
        let best = 0;
        points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
        show(best);
      };
      svg.addEventListener("pointermove", near);
      svg.addEventListener("pointerdown", near);
      svg.addEventListener("pointerleave", reset);
      svg.setAttribute("tabindex", "0");
      svg.addEventListener("focus", () => svg.matches(":focus-visible") && show(cur));
      svg.addEventListener("blur", reset);
      svg.addEventListener("keydown", (e) => {
        const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (d) { e.preventDefault(); show(Math.max(0, Math.min(n, cur + d))); }
      });
    });
  }

  /** Colonnes autour de zéro. items: [{name, short, value, note}] */
  function columns(items, { fmt, axis, label }) {
    return responsive(220, label, (svg, w, h) => {
      const { y, left, bottom, top } = frame(svg, w, h, items.map((d) => d.value), axis);
      const band = (w - left) / items.length, bw = Math.max(2, Math.min(24, band - 2));
      const every = Math.ceil(44 / band);
      items.forEach((d, i) => {
        const cx = left + band * (i + 0.5), x0 = cx - bw / 2, y0 = y(0), y1 = y(d.value);
        const len = Math.abs(y1 - y0), r = Math.min(4, len, bw / 2), dir = d.value < 0 ? 1 : -1;
        const g = s("g", { class: "col " + (d.value < 0 ? "neg" : "pos"), tabindex: 0, role: "img", "aria-label": `${d.name} : ${fmt(d.value)}, ${d.note}` });
        g.append(s("rect", { x: left + band * i, y: top, width: band, height: bottom - top, fill: "transparent" }));
        if (len > 0) g.append(s("path", { d: `M${x0} ${y0}V${y1 - dir * r}Q${x0} ${y1} ${x0 + r} ${y1}H${x0 + bw - r}Q${x0 + bw} ${y1} ${x0 + bw} ${y1 - dir * r}V${y0}Z` }));
        const on = () => { const b = svg.getBoundingClientRect(); showTip(b.left + cx, b.top + Math.min(y0, y1), fmt(d.value), `${d.name} · ${d.note}`); };
        g.addEventListener("pointerenter", on);
        g.addEventListener("pointerdown", on);
        g.addEventListener("pointerleave", hideTip);
        g.addEventListener("focus", on);
        g.addEventListener("blur", hideTip);
        svg.append(g);
        if ((items.length - 1 - i) % every === 0) svg.append(s("text", { x: cx, y: h - 6, "text-anchor": "middle", class: "tick" }, d.short));
      });
    });
  }

  root.Charts = { line, columns, hideTip };
})(globalThis);
