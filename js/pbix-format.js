/* PowerBA formatting resolver (P0 fidelity).
   Reads Power BI formatting objects (visual objects + vcObjects, legacy
   Layout and PBIR visualContainerObjects) and resolves them into plain
   style values the viewer applies. Raw config is kept untouched on the
   spec; this module only interprets it.
   UMD: browser window.PbixFormat, Node require for tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PbixFormat = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Power BI literal: {expr:{Literal:{Value:"'text'"|"18D"|"5L"|"true"}}}
     or a bare string/number/boolean in PBIR textbox runs. */
  function literal(v) {
    if (v == null) return undefined;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
    const e = v.expr || v;
    if (e && e.Literal && e.Literal.Value != null) {
      let s = String(e.Literal.Value);
      if (/^'.*'$/.test(s)) return s.slice(1, -1).replace(/''/g, "'");
      if (/^-?[\d.]+[DL]$/.test(s)) return Number(s.slice(0, -1));
      if (s === 'true') return true;
      if (s === 'false') return false;
      return s;
    }
    return undefined;
  }

  /* Theme palette (CY24SU10-ish defaults). ColorId 0/1 are background /
     foreground; Percent lightens (+) or darkens (-). Conditional colors
     resolve to the first literal case value, else undefined. */
  const THEME = ['#ffffff', '#252423', '#118dff', '#12239e', '#e66c37', '#6b007b',
    '#e044a7', '#744ec2', '#d9b300', '#d64550', '#197278', '#1aab40'];
  function shade(hex, pct) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const t = pct < 0 ? 0 : 255, p = Math.abs(pct);
    r = Math.round(r + (t - r) * p); g = Math.round(g + (t - g) * p); b = Math.round(b + (t - b) * p);
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  function color(v) {
    if (v == null) return undefined;
    if (typeof v === 'string') return /^#[0-9a-f]{3,8}$/i.test(v) ? v : undefined;
    const e = (v.solid && v.solid.color) || v;
    const expr = e.expr || e;
    if (!expr || typeof expr !== 'object') return undefined;
    if (expr.Literal) { const s = literal(e); return typeof s === 'string' && /^#/.test(s) ? s : undefined; }
    if (expr.ThemeDataColor) {
      const base = THEME[expr.ThemeDataColor.ColorId] || '#118dff';
      return shade(base, expr.ThemeDataColor.Percent || 0);
    }
    if (expr.Conditional) {
      for (const c of expr.Conditional.Cases || []) {
        const s = literal(c.Value);
        if (typeof s === 'string' && /^#/.test(s)) return s;
      }
    }
    return undefined;
  }

  /* objects bucket -> merged properties (later entries win, selector
     'selected'/'hover' entries are skipped for the resting state). */
  function props(bucket) {
    const out = {};
    (bucket || []).forEach(item => {
      if (!item || !item.properties) return;
      const sel = item.selector && item.selector.id;
      if (sel && sel !== 'default') return;
      Object.assign(out, item.properties);
    });
    return out;
  }
  function fontOf(p) {
    if (!p || !Object.keys(p).length) return undefined;
    const f = {};
    const fam = literal(p.fontFamily);
    if (fam) f.family = String(fam).split(',')[0].replace(/'/g, '').trim();
    const size = literal(p.fontSize);
    if (size != null) f.size = Number(size);
    if (literal(p.bold) === true) f.bold = true;
    if (literal(p.italic) === true) f.italic = true;
    const c = color(p.color || p.fontColor);
    if (c) f.color = c;
    const align = literal(p.alignment || p.horizontalAlignment);
    if (align) f.align = String(align).toLowerCase();
    return Object.keys(f).length ? f : undefined;
  }

  /* Resolve one visual. visual: {type, objects, vcObjects} (raw kept by
     parser) or legacy spec fields. Returns plain style contract. */
  function resolve(visual) {
    const o = (visual && visual.objects) || {};
    const vc = (visual && visual.vcObjects) || (visual && visual.visualContainerObjects) || {};
    const r = {};

    const titleP = props(vc.title);
    r.title = {
      show: literal(titleP.show) !== false,
      text: literal(titleP.text),
      font: fontOf(titleP),
      align: literal(titleP.alignment) ? String(literal(titleP.alignment)).toLowerCase() : undefined,
    };
    const bgP = props(vc.background);
    r.background = {
      show: literal(bgP.show) !== false,
      color: color(bgP.color),
      transparency: literal(bgP.transparency),
    };
    const borderP = props(vc.border);
    r.border = {
      show: literal(borderP.show) === true,
      color: color(borderP.color),
      width: literal(borderP.width),
      radius: literal(borderP.radius),
    };
    const shadowP = props(vc.dropShadow);
    r.shadow = literal(shadowP.show) === true;
    const padP = props(vc.padding);
    r.padding = { top: literal(padP.top), bottom: literal(padP.bottom),
      left: literal(padP.left), right: literal(padP.right) };

    const legendP = props(o.legend);
    r.legend = { show: literal(legendP.show) !== false && !!o.legend,
      position: literal(legendP.position), font: fontOf(legendP) };
    const labelsP = props(o.labels);
    r.dataLabels = { show: literal(labelsP.show) === true, font: fontOf(labelsP),
      color: color(labelsP.color) };
    const catP = props(o.categoryAxis), valP = props(o.valueAxis);
    r.axis = {
      category: { show: literal(catP.show) !== false, font: fontOf(catP) },
      value: { show: literal(valP.show) !== false, font: fontOf(valP) },
    };
    const dp = props(o.dataPoint);
    r.dataPointColor = color(dp.fill || dp.color);

    /* Card / scorecard */
    const calloutP = props(o.value && o.value.length ? o.value : o.labels);
    const catLabelP = props(o.categoryLabels);
    const layoutP = props(o.layout);
    r.card = {
      calloutFont: fontOf(calloutP),
      categoryFont: fontOf(catLabelP),
      categoryShow: literal(catLabelP.show) !== false,
      direction: literal(layoutP.orientation) != null ? Number(literal(layoutP.orientation)) : undefined,
      accent: color(props(o.accentBar).color || props(o.accentBar).fillColor),
    };

    /* Slicer */
    const dataP = props(o.data), genP = props(o.general), headP = props(o.header);
    const selP = props(o.selection), itemsP = props(o.items);
    r.slicer = {
      mode: literal(dataP.mode) ? String(literal(dataP.mode)).toLowerCase() : undefined,
      orientation: literal(genP.orientation) != null ? Number(literal(genP.orientation)) : undefined,
      headerShow: literal(headP.show) !== false,
      headerText: literal(headP.text),
      singleSelect: literal(selP.singleSelect) === true,
      selectAll: literal(selP.selectAllCheckboxEnabled) === true,
      itemFont: fontOf(itemsP),
    };

    /* Shape / button / image */
    const fillP = props(o.fill);
    const outlineP = props(o.outline);
    const textP = props(o.text);
    const linkP = props(vc.visualLink);
    r.shape = {
      fill: color(fillP.fillColor || fillP.color),
      line: color(outlineP.lineColor || outlineP.color),
      lineShow: literal(outlineP.show) !== false,
      text: literal(textP.text),
      textShow: literal(textP.show) !== false,
      linkType: literal(linkP.type),
      linkBookmark: literal(linkP.bookmark),
      linkPage: literal(linkP.navigationSection),
    };

    /* Table / matrix */
    const gridP = props(o.grid), totalP = props(o.total), valuesP = props(o.values);
    r.table = {
      banded: literal(gridP.rowPadding) != null || !!o.grid,
      totals: literal(totalP.show) !== false && !!o.total,
      font: fontOf(valuesP),
    };
    return r;
  }

  /* Rich textbox runs from objects.general paragraphs. */
  function textRuns(visual) {
    const o = (visual && visual.objects) || {};
    const paras = [];
    (o.general || []).forEach(g => ((g.properties || {}).paragraphs || []).forEach(pg => {
      paras.push({
        align: pg.horizontalTextAlignment || '',
        runs: (pg.textRuns || []).map(run => ({
          text: run.value || '',
          font: run.textStyle ? {
            family: run.textStyle.fontFamily,
            size: parseFloat(run.textStyle.fontSize) || undefined,
            bold: /bold/i.test(run.textStyle.fontWeight || run.textStyle.fontFamily || ''),
            italic: /italic/i.test(run.textStyle.fontStyle || ''),
            color: run.textStyle.color,
            underline: /underline/i.test(run.textStyle.textDecoration || ''),
          } : undefined,
          link: run.textStyle && run.textStyle.hyperlink ? run.textStyle.hyperlink : undefined,
        })),
      });
    }));
    return paras;
  }

  const SUPPORTED = /^(card|cardVisual|kpi|slicer|advancedSlicerVisual|textbox|shape|image|actionButton|pageNavigator|bookmarkNavigator|tableEx|pivotTable|gauge|donutChart|pieChart|clusteredColumnChart|clusteredBarChart|columnChart|barChart|lineChart|areaChart|lineStackedColumnComboChart|lineClusteredColumnComboChart|treemap|funnelChart|map|filledMap|shapeMap|scatterChart|waterfallChart|ribbonChart)$/i;
  /* Fidelity per visual: interactive / partial / placeholder. */
  function fidelity(visual, hasData) {
    const t = (visual && visual.type) || '';
    if (!SUPPORTED.test(t)) return { level: 'placeholder', reason: 'custom visual ' + t };
    if (hasData === false && !/^(textbox|shape|image|actionButton|pageNavigator|bookmarkNavigator)$/i.test(t))
      return { level: 'partial', reason: 'no data model' };
    return { level: 'interactive' };
  }
  function fidelityReport(spec) {
    const counts = { interactive: 0, partial: 0, placeholder: 0, total: 0 };
    const items = [];
    (spec.pages || []).forEach((p, pi) => (p.visuals || []).forEach(v => {
      const f = fidelity(v, !!spec.model);
      counts[f.level]++; counts.total++;
      if (f.level !== 'interactive') items.push({ page: p.name || pi, type: v.type, ...f });
    }));
    return { ...counts, items };
  }

  /* Mobile reading order: title text, slicers, KPI cards, rest.
     Decorative shapes/buttons and hidden visuals drop out. */
  function mobileBucket(v, skip) {
    if (!v || v.hidden || skip) return 99;
    if (v.type === 'actionButton' || v.type === 'pageNavigator' || v.type === 'bookmarkNavigator') return 99;
    if (v.type === 'shape') return v.title && !/^background/i.test(v.title) ? 0 : 99;
    if (v.type === 'textbox') {
      const fs = parseFloat((v.textStyle || {}).fontSize) || 0;
      return v.width >= 180 || fs >= 15 ? 0 : (v.text && v.text.length > 24 ? 4 : 99);
    }
    if (/slicer/i.test(v.type)) return 1;
    if (/^(card|cardVisual|kpi)$/i.test(v.type)) return 2;
    return 3;
  }
  function mobileOrder(visuals, skipSet) {
    return visuals.map((v, i) => i)
      .filter(i => mobileBucket(visuals[i], skipSet && skipSet.has(i)) < 99)
      .sort((a, b) => mobileBucket(visuals[a]) - mobileBucket(visuals[b])
        || Math.round(visuals[a].y / 60) - Math.round(visuals[b].y / 60)
        || visuals[a].x - visuals[b].x);
  }

  return { literal, color, props, fontOf, resolve, textRuns, fidelity, fidelityReport, mobileBucket, mobileOrder };
});
