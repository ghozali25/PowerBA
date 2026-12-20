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
    if (!names.length) return { rows: [], fact: null, joined: new Set() };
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
    return { rows, fact, joined };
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
    const { rows, fact, joined } = joinedRows(model);
    const engine = DAX && rows.length ? DAX.createEngine(rows, model.measures || [], {}) : null;
    const cache = new Map();

    function colValues(table, field, filterRows) {
      // A table that never joined (disconnected slicer/parameter table) owns
      // its columns: Line_Selection_Table.Type is not Dataset.Type.
      if (table && model.tables[table] && !joined.has(table) && !filterRows)
        return tableRows(model, table).map(r => r[field]);
      const src = filterRows || rows;
      const key = table + '.' + field;
      return src.map(r => (r[key] !== undefined ? r[key] : r[field]));
    }
    function rowVal(r, table, field) {
      const key = table + '.' + field;
      if (r[key] !== undefined) return r[key];
      // plain column only when it belongs to a joined table
      if (!table || joined.has(table)) return r[field];
      return undefined;
    }
    function matchVal(actual, expected) {
      const vals = Array.isArray(expected) ? expected : [expected];
      return vals.some(v => String(actual ?? '') === String(v ?? '') ||
        (actual !== '' && actual != null && v !== '' && v != null && !isNaN(Number(actual)) && !isNaN(Number(v)) && Number(actual) === Number(v)));
    }
    /* Saved slicer/visual filter context from the .pbix semantic query
       (visual.filters = [{table,column,values,op}]). Filters on joined
       tables restrict rows / DAX context; filters on a disconnected table
       select its row(s), whose other columns become constants so DAX like
       SELECTEDVALUE(Line_Selection_Table[NO]) resolves. */
    function filterContext(visual) {
      const daxFilters = {}, rowPreds = [], constants = {};
      (visual.filters || []).forEach(f => {
        if (!f || !f.column || f.values == null) return;
        const values = Array.isArray(f.values) ? f.values : [f.values];
        if (f.table && model.tables[f.table] && !joined.has(f.table)) {
          const hit = tableRows(model, f.table).filter(r => matchVal(r[f.column], values));
          hit.forEach(r => Object.entries(r).forEach(([c, v]) => {
            const key = f.table + '.' + c;
            if (constants[key] === undefined) constants[key] = v;
            else if (String(constants[key]) !== String(v)) constants[key] = null; // >1 distinct: SELECTEDVALUE blank
            // plain name only when no joined column already owns it
            if (!rows.length || !(c in rows[0])) constants[c] = constants[key];
          }));
          return;
        }
        if (f.op && f.op !== 'in' && f.op !== '=') {
          rowPreds.push(r => {
            const a = rowVal(r, f.table, f.column), b = values[0];
            const na = Number(a), nb = Number(b);
            const x = !isNaN(na) && !isNaN(nb) ? na : String(a ?? ''), y = !isNaN(na) && !isNaN(nb) ? nb : String(b ?? '');
            return f.op === '>' ? x > y : f.op === '>=' ? x >= y : f.op === '<' ? x < y : f.op === '<=' ? x <= y : x !== y;
          });
          return;
        }
        daxFilters[f.column] = values.length === 1 ? values[0] : values;
        rowPreds.push(r => matchVal(rowVal(r, f.table, f.column), values));
      });
      return { daxFilters, rowPreds, constants };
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
    function measureValue(field, filters, ctx) {
      if (!engine) return null;
      const allFilters = { ...((ctx && ctx.daxFilters) || {}), ...(filters || {}) };
      const constants = (ctx && ctx.constants) || {};
      if (!Object.keys(allFilters).length && !Object.keys(constants).length) {
        const k = 'm:' + field;
        if (cache.has(k)) return cache.get(k);
        let v; try { v = engine.evaluate(field); } catch (e) { v = null; }
        cache.set(k, v); return v;
      }
      const fk = 'f:' + JSON.stringify(allFilters) + ':' + JSON.stringify(constants) + ':' + field;
      if (cache.has(fk)) return cache.get(fk);
      const src = Object.keys(constants).length ? rows.map(r => ({ ...r, ...constants })) : rows;
      const eng = DAX.createEngine(src, model.measures || [], allFilters);
      let v; try { v = eng.evaluate(field); } catch (e) { v = null; }
      cache.set(fk, v); return v;
    }
    function fieldValue(pf, filters, ctx) {
      if (pf.isMeasure) return measureValue(pf.field, filters, ctx);
      let src = rows;
      if (ctx && ctx.rowPreds.length) src = src.filter(r => ctx.rowPreds.every(fn => fn(r)));
      if (filters && Object.keys(filters).length) {
        src = src.filter(r => Object.entries(filters).every(([c, v]) =>
          matchVal(r[c] !== undefined ? r[c] : (Object.entries(r).find(([k]) => k.endsWith('.' + c)) || [])[1], v)));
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
    function distinct(pf, limit, ctx) {
      let vals = (ctx && ctx.rowPreds.length && !(pf.table && model.tables[pf.table] && !joined.has(pf.table)))
        ? colValues(pf.table, pf.field, rows.filter(r => ctx.rowPreds.every(fn => fn(r))))
        : colValues(pf.table, pf.field);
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
    const queryCache = new Map(); let cacheHits = 0, cacheMisses = 0;
    function visualData(visual, stateFilters, opts) {
      const cacheKey = JSON.stringify([visual.name||'', visual.type, visual.fields, visual.filters,
        stateFilters||[], (opts&&opts.drillLevel)||0]);
      if (queryCache.has(cacheKey)) { cacheHits++; return queryCache.get(cacheKey); }
      cacheMisses++;
      const result = computeVisualData(visual, stateFilters, opts);
      if (queryCache.size > 300) queryCache.delete(queryCache.keys().next().value);
      queryCache.set(cacheKey, result);
      return result;
    }
    function computeVisualData(visual, stateFilters, opts) {
      if (stateFilters && stateFilters.length) {
        /* A live slicer/cross-filter choice overrides the saved filter
           context on the same column; AND-ing both (saved Year=2021 +
           user Year=2020) emptied every visual. */
        const overridden = new Set(stateFilters.map(f =>
          String(f.table||'') + '.' + String(f.column||f.field||'')));
        const saved = (visual.filters || []).filter(f =>
          !overridden.has(String(f.table||'') + '.' + String(f.column||f.field||'')) &&
          ![...overridden].some(k => k.endsWith('.' + String(f.column||f.field||'')) && (!f.table || k.startsWith('.'))));
        visual = { ...visual, filters: [...saved, ...stateFilters] };
      }
      const fields = (visual.fields || []).filter(f => !/^SparklineData/i.test(String(f && f.name || f))).map(f => parseField(f, model)).filter(f => f.field);
      if (!fields.length || !rows.length) return null;
      const type = String(visual.type || '');
      const ctx = filterContext(visual);
      /* A value well is a measure even when it counts a text column
         (CountNonNull of Q7 difficulty, Unique ID): aggregation/role decide,
         not the column type. Category wells stay categories. */
      const isValue = f => f.isMeasure || f.aggregation ||
        /^(Y|Values?|Value|MinValue|MaxValue|TargetValue|Tooltips?)$/i.test(f.role || '') ||
        (!/^(Category|Group|Rows|Columns|Series|Legend|Details)$/i.test(f.role || '') && isNumericCol(f));
      const measures = fields.filter(isValue);
      const cats = fields.filter(f => !isValue(f));
      const dateCats = fields.filter(f => !f.isMeasure && /date|month|year/i.test(f.field));
      const drillLevel = Math.min((opts&&opts.drillLevel)||0, Math.max(0, cats.length-1));
      const category = cats[drillLevel] || dateCats[0] || null;
      const values = measures.filter(f => f !== category);

      if (/slicer/i.test(type)) {
        const pf = fields[0];
        const values = distinct(pf, 60, ctx);
        /* Counts follow the other active filters (ctx), not grand totals:
           with Year=2019 the Country chips showed all-year counts. */
        const scoped = ctx.rowPreds.length ? rows.filter(r => ctx.rowPreds.every(fn => fn(r))) : rows;
        const counts = values.map(lab => (pf.table && model.tables[pf.table] && !joined.has(pf.table))
          ? null
          : scoped.filter(r => matchVal(rowVal(r, pf.table, pf.field), lab)).length);
        return { kind: 'slicer', label: pf.label, values, counts };
      }
      if (/gauge/i.test(type)) {
        const pf=fields.find(f=>/^(Y|Value|Values)$/i.test(f.role||''))||(values.length?values:fields)[0];
        const v=fieldValue(pf,null,ctx);
        const minF=fields.find(f=>/^Min/i.test(f.role||'')),maxF=fields.find(f=>/^Max/i.test(f.role||''));
        if(typeof v==='number')return{kind:'gauge',label:pf.label,value:v,min:minF?fieldValue(minF,null,ctx):0,max:maxF?fieldValue(maxF,null,ctx):undefined,percent:Math.abs(v)<=1||/%|rate|utilization|completion/i.test(pf.label)};
        return null;
      }
      if (/shapeMap|filledMap|(^|[^a-zA-Z])map/i.test(type) && category && values.length) {
        const labels=distinct(category,80,ctx);
        const series=values.slice(0,2).map(pf=>({name:pf.label,data:labels.map(lab=>{const v=fieldValue(pf,{[category.field]:lab},ctx);return typeof v==='number'?v:null})}));
        if(series.some(x=>x.data.some(v=>v!==null)))return{kind:'map',labels,series,category:category.label,categoryField:{table:category.table,column:category.field},hierarchy:cats.map(c=>c.label),drillLevel};
      }
      if (/card|kpi/i.test(type) || (!category && values.length)) {
        const cards = (values.length ? values : fields).map(pf => ({
          label: pf.label, value: fieldValue(pf, null, ctx) }));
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
        const labels = distinct(group, 50, ctx);
        const body = labels.map(lab => {
          const filters = { [group.field]: lab };
          return [lab, ...cols.map(pf => {
            if (isValue(pf)) return fieldValue(pf, filters, ctx);
            const vals = distinct(pf, 200, ctx);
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
        let labels = distinct(category, 60, ctx);
        // chronological order for dates/months when labels look like dates
        const series = values.slice(0, 4).map(pf => ({
          name: pf.label,
          data: labels.map(lab => {
            const v = fieldValue(pf, { [category.field]: lab }, ctx);
            return typeof v === 'number' ? v : (v === null ? null : Number(v));
          }),
        }));
        if (series.some(s => s.data.some(v => v !== null && !isNaN(v)))) {
          // ISO dates read better (and fit) as Jan-21 on an axis
          const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
          const shown = labels.every(l => /^\d{4}-\d{2}-\d{2}/.test(l))
            ? labels.map(l => MON[Number(l.slice(5, 7)) - 1] + '-' + l.slice(2, 4)) : labels;
          return { kind: 'chart', labels: shown, series, category: category.label, categoryField:{table:category.table,column:category.field}, hierarchy: cats.map(c=>c.label), drillLevel };
        }
        return null;
      }
      // single text/html measure
      const pf = fields[0];
      const v = fieldValue(pf, null, ctx);
      if (v !== null && v !== undefined && v !== '')
        return { kind: 'text', label: pf.label, value: v };
      return null;
    }

    return { model, rows, fact, visualData, fieldValue, filterContext,
             visualTitle: v => { if (!v || !v.titleField) return ''; const pf = parseField(v.titleField, model); const val = fieldValue(pf, null, filterContext(v)); return typeof val === 'string' ? val : ''; },
             parseField: f => parseField(f, model),
             measureValue, distinct, cacheStats: () => ({hits:cacheHits,misses:cacheMisses,size:queryCache.size}), clearCache: () => queryCache.clear(),
             summary: { tables: Object.fromEntries(Object.entries(model.tables || {})
               .map(([t, v]) => [t, v.rowCount != null ? v.rowCount : v.rows.length])),
               measures: (model.measures || []).length, fact } };
  }

  return { create, joinedRows, parseField, tableRows };
});
