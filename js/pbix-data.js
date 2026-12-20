/* PowerBA .pbix data engine (browser + node).
 * Input spec.model = {tables:{name:{columns,rows,rowCount}},measures:[{table,name,expression}],
 * relationships:[{fromTable,fromColumn,toTable,toColumn,active}]}
 * Joins fact->dim on active relationships into flat rows, evaluates measures with DAX
 * (js/dax.js when present), and computes per-visual data so uploaded/example
 * dashboards render numbers, not empty layout boxes. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PbixData = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  const DAX = root.DAX || (typeof require !== 'undefined' ? (() => { try { return require('./dax.js'); } catch (e) { return null; } })() : null);

  function tableRows(model, name) {
    const t = model.tables[name];
    if (!t) return [];
    return t.rows.map(r => Object.fromEntries(t.columns.map((c, i) => [c, r[i]])));
  }

  /* Flat joined rows: start from the largest table, left-join related dims.
   * Keys are plain column names (DAX engine resolves by name); on collision
   * the fact table wins and the dim column is also kept as "Table.Column". */
  function joinedRows(model) {
    const names = Object.keys(model.tables || {});
    if (!names.length) return { rows: [], fact: null };
    const relCount = t => (model.relationships || []).filter(r => r.active !== false && r.fromTable === t).length;
    const fact = names.slice().sort((a, b) =>
      relCount(b) - relCount(a) ||
      (model.tables[b].rowCount || model.tables[b].rows.length) -
      (model.tables[a].rowCount || model.tables[a].rows.length))[0];
    let rows = tableRows(model, fact).map(r => {
      const o = { ...r };
      Object.keys(r).forEach(c => { o[fact + '.' + c] = r[c]; });
      return o;
    });
    const joined = new Set([fact]);
    let progress = true;
    while (progress) {
      progress = false;
      (model.relationships || []).filter(r => r.active !== false).forEach(rel => {
        let fromT, fromC, toT, toC;
        if (joined.has(rel.fromTable) && !joined.has(rel.toTable)) {
          fromT = rel.fromTable; fromC = rel.fromColumn; toT = rel.toTable; toC = rel.toColumn;
        } else if (joined.has(rel.toTable) && !joined.has(rel.fromTable)) {
          fromT = rel.toTable; fromC = rel.toColumn; toT = rel.fromTable; toC = rel.fromColumn;
        } else return;
        const dim = tableRows(model, toT);
        const byKey = new Map();
        dim.forEach(d => { const k = String(d[toC]); if (!byKey.has(k)) byKey.set(k, d); });
        rows.forEach(r => {
          const d = byKey.get(String(r[fromT + '.' + fromC] !== undefined ? r[fromT + '.' + fromC] : r[fromC]));
          if (!d) return;
          Object.entries(d).forEach(([c, v]) => {
            r[toT + '.' + c] = v;
            if (r[c] === undefined) r[c] = v;
          });
        });
        joined.add(toT); progress = true;
      });
    }
    // virtual date parts for hierarchy fields
    rows.forEach(r => {
      const d = r.Date || r.date;
      if (d && String(d).length >= 7) {
        if (r.Year === undefined) r.Year = Number(String(d).slice(0, 4));
        if (r.Month === undefined) r.Month = Number(String(d).slice(5, 7));
      }
    });
    return { rows, fact };
  }

  function parseField(f, model) {
    // "Table.Field" | "Sum(Table.Field)" | "CountNonNull(Table.Field)" | object form
    if (f && typeof f === 'object') {
      const name = f.name || '';
      const inner = parseField(name, model);
      return { ...inner, role: f.role || '', aggregation: f.aggregation != null ? f.aggregation : inner.aggregation,
               isMeasure: f.isMeasure || inner.isMeasure };
    }
    let s = String(f || '').trim(), agg = null;
    const m = s.match(/^(Sum|Average|Avg|Min|Max|Count|CountNonNull|DistinctCount)\((.+)\)$/i);
    if (m) { agg = m[1].toLowerCase(); s = m[2]; }
    const dot = s.indexOf('.');
    const table = dot > 0 ? s.slice(0, dot) : '';
    let field = dot > 0 ? s.slice(dot + 1) : s;
    if (/Hierarchy\./.test(field)) field = field.split('.').pop(); // Date Hierarchy.Year -> Year
    const isMeasure = (model.measures || []).some(x =>
      x.name.toLowerCase() === field.toLowerCase() &&
      (!table || x.table.toLowerCase() === table.toLowerCase()));
    return { table, field, aggregation: agg, isMeasure, label: agg && /^count/.test(agg) ? 'Count of ' + field : field };
  }

  function create(spec) {
    const model = spec.model || { tables: {}, measures: [], relationships: [] };
    const { rows, fact } = joinedRows(model);
    const engine = DAX && rows.length ? DAX.createEngine(rows, model.measures || [], {}) : null;
    const cache = new Map();

    function colValues(table, field, filterRows) {
      const src = filterRows || rows;
      const key = table + '.' + field;
      return src.map(r => (r[key] !== undefined ? r[key] : r[field]));
    }
    function aggregate(vals, agg) {
      const nums = vals.map(v => (v === null || v === '' ? null : Number(v))).filter(v => v !== null && !isNaN(v));
      switch ((agg || 'sum').toLowerCase()) {
        case 'average': case 'avg': return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
        case 'min': return nums.length ? Math.min(...nums) : null;
        case 'max': return nums.length ? Math.max(...nums) : null;
        case 'count': case 'countnonnull': return vals.filter(v => v !== null && v !== '').length;
        case 'distinctcount': return new Set(vals.filter(v => v !== null && v !== '').map(String)).size;
        default: return nums.length ? nums.reduce((a, b) => a + b, 0) : null;
      }
    }
    function measureValue(field, filters) {
      if (!engine) return null;
      if (!filters || !Object.keys(filters).length) {
        const k = 'm:' + field;
        if (cache.has(k)) return cache.get(k);
        let v; try { v = engine.evaluate(field); } catch (e) { v = null; }
        cache.set(k, v); return v;
      }
      const fk = 'f:' + JSON.stringify(filters) + ':' + field;
      if (cache.has(fk)) return cache.get(fk);
      const eng = DAX.createEngine(rows, model.measures || [], filters);
      let v; try { v = eng.evaluate(field); } catch (e) { v = null; }
      cache.set(fk, v); return v;
    }
    function fieldValue(pf, filters) {
      if (pf.isMeasure) return measureValue(pf.field, filters);
      let src = rows;
      if (filters && Object.keys(filters).length) {
        src = rows.filter(r => Object.entries(filters).every(([c, v]) =>
          String(r[c] !== undefined ? r[c] : (Object.entries(r).find(([k]) => k.endsWith('.' + c)) || [])[1] ?? '') === String(v)));
      }
      // column may live in a table not joined to fact: fall back to its own rows
      let vals = colValues(pf.table, pf.field, src);
      if (vals.every(v => v === undefined) && model.tables[pf.table]) {
        vals = tableRows(model, pf.table).map(r => r[pf.field]);
        if (filters && Object.keys(filters).length) {
          const fr = tableRows(model, pf.table).filter(r =>
            Object.entries(filters).every(([c, v]) => String(r[c] !== undefined ? r[c] : '') === String(v)));
          if (fr.length) vals = fr.map(r => r[pf.field]);
        }
      }
      return aggregate(vals, pf.aggregation || (isNumericCol(pf) ? 'sum' : 'countnonnull'));
    }
    function isNumericCol(pf) {
      const vals = colValues(pf.table, pf.field).filter(v => v !== null && v !== '').slice(0, 50);
      return vals.length && vals.every(v => !isNaN(Number(v)));
    }
    function distinct(pf, limit) {
      let vals = colValues(pf.table, pf.field);
      if (vals.every(v => v === undefined) && model.tables[pf.table])
        vals = tableRows(model, pf.table).map(r => r[pf.field]);
      const seen = [...new Set(vals.filter(v => v !== null && v !== '').map(String))];
      const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december','jan','feb','mar','apr','jun','jul','aug','sep','oct','nov','dec'];
      seen.sort((a, b) => {
        const ma = MONTHS.indexOf(String(a).toLowerCase()), mb = MONTHS.indexOf(String(b).toLowerCase());
        if (ma >= 0 && mb >= 0) return ma - mb;
        return (isNaN(a) || isNaN(b) ? String(a).localeCompare(String(b)) : Number(a) - Number(b));
      });
      return limit ? seen.slice(0, limit) : seen;
    }

    /* Returns {kind:'card'|'chart'|'table'|'slicer'|'text', ...} or null. */
    function visualData(visual) {
      const fields = (visual.fields || []).filter(f => !/^SparklineData/i.test(String(f && f.name || f))).map(f => parseField(f, model)).filter(f => f.field);
      if (!fields.length || !rows.length) return null;
      const type = String(visual.type || '');
      const measures = fields.filter(f => f.isMeasure || isNumericCol(f));
      const cats = fields.filter(f => !f.isMeasure && !isNumericCol(f));
      const dateCats = fields.filter(f => !f.isMeasure && /date|month|year/i.test(f.field));
      const category = cats[0] || dateCats[0] || null;
      const values = measures.filter(f => f !== category);

      if (/slicer/i.test(type)) {
        const pf = fields[0];
        const values = distinct(pf, 60);
        const counts = values.map(lab => rows.filter(r =>
          String(r[pf.table + '.' + pf.field] ?? r[pf.field] ?? '') === String(lab)).length);
        return { kind: 'slicer', label: pf.label, values, counts };
      }
      if (/gauge/i.test(type)) {
        const pf=fields.find(f=>/^(Y|Value|Values)$/i.test(f.role||''))||(values.length?values:fields)[0];
        const v=fieldValue(pf);
        const minF=fields.find(f=>/^Min/i.test(f.role||'')),maxF=fields.find(f=>/^Max/i.test(f.role||''));
        if(typeof v==='number')return{kind:'gauge',label:pf.label,value:v,min:minF?fieldValue(minF):0,max:maxF?fieldValue(maxF):undefined,percent:Math.abs(v)<=1||/%|rate|utilization|completion/i.test(pf.label)};
        return null;
      }
      if (/shapeMap|filledMap|(^|[^a-zA-Z])map/i.test(type) && category && values.length) {
        const labels=distinct(category,80);
        const series=values.slice(0,2).map(pf=>({name:pf.label,data:labels.map(lab=>{const v=fieldValue(pf,{[category.field]:lab});return typeof v==='number'?v:null})}));
        if(series.some(x=>x.data.some(v=>v!==null)))return{kind:'map',labels,series,category:category.label};
      }
      if (/card|kpi/i.test(type) || (!category && values.length)) {
        const cards = (values.length ? values : fields).map(pf => ({
          label: pf.label, value: fieldValue(pf) }));
        if (cards.length === 1 && typeof cards[0].value === 'string' && cards[0].value.includes('<'))
          return { kind: 'text', label: cards[0].label, value: cards[0].value };
        if (cards.some(c => c.value !== null && c.value !== undefined))
          return { kind: 'card', cards };
        return null;
      }
      if (/table|pivot|matrix/i.test(type)) {
        // Group by first text field that is not an image/URL column.
        const group = cats.find(f => !/picture|image|url|photo/i.test(f.field)) || category || fields[0];
        const cols = fields.filter(f => f !== group);
        const labels = distinct(group, 50);
        const body = labels.map(lab => {
          const filters = { [group.field]: lab };
          return [lab, ...cols.map(pf => {
            if (pf.isMeasure || isNumericCol(pf)) return fieldValue(pf, filters);
            const vals = distinct(pf, 200);
            const src = rows.filter(r => String(r[group.table + '.' + group.field] ?? r[group.field] ?? '') === String(lab));
            const hit = src.map(r => r[pf.table + '.' + pf.field] ?? r[pf.field]).find(v => v !== null && v !== undefined && v !== '');
            return hit !== undefined ? hit : (vals[0] ?? null);
          })];
        });
        // restore original field order in columns
        const order = fields.map(f => f === group ? 0 : cols.indexOf(f) + 1);
        return { kind: 'table', columns: fields.map(f => f.label),
                 rows: body.map(r => order.map(i => r[i])) };
      }
      if (category && values.length) {
        let labels = distinct(category, 60);
        // chronological order for dates/months when labels look like dates
        const series = values.slice(0, 4).map(pf => ({
          name: pf.label,
          data: labels.map(lab => {
            const v = fieldValue(pf, { [category.field]: lab });
            return typeof v === 'number' ? v : (v === null ? null : Number(v));
          }),
        }));
        if (series.some(s => s.data.some(v => v !== null && !isNaN(v))))
          return { kind: 'chart', labels, series, category: category.label };
        return null;
      }
      // single text/html measure
      const pf = fields[0];
      const v = fieldValue(pf);
      if (v !== null && v !== undefined && v !== '')
        return { kind: 'text', label: pf.label, value: v };
      return null;
    }

    return { model, rows, fact, visualData, fieldValue, parseField: f => parseField(f, model),
             measureValue, distinct,
             summary: { tables: Object.fromEntries(Object.entries(model.tables || {})
               .map(([t, v]) => [t, v.rowCount != null ? v.rowCount : v.rows.length])),
               measures: (model.measures || []).length, fact } };
  }

  return { create, joinedRows, parseField, tableRows };
});
