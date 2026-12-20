/* DAX subset evaluator (browser + node, no dependencies).
 *
 * Supported: SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, COUNTROWS,
 * DISTINCTCOUNT, SUMX, AVERAGEX, DIVIDE, IF, IFERROR, AND, OR, NOT,
 * ABS, ROUND, BLANK, TRUE/FALSE, SELECTEDVALUE, HASONEVALUE,
 * CALCULATE with column filters (=, <>, <, >, <=, >=, IN {...}),
 * ALL / REMOVEFILTERS, ALLEXCEPT, KEEPFILTERS,
 * SAMEPERIODLASTYEAR, DATESYTD, TOTALYTD, DATEADD (as CALCULATE filters),
 * VAR ... RETURN, measure refs [Name], column refs Table[Col] / 'Table'[Col],
 * arithmetic + - * / ^, concat &, comparisons, && ||.
 *
 * Model: one flat table (rows = array of objects). Slicer filters and
 * CALCULATE filters form a filter context: { colName: predicate(row) }
 * plus extra predicates (date ranges). A CALCULATE column filter replaces
 * any existing filter on that column (DAX semantics); ALL removes filters.
 * BLANK is null. Time intelligence is approximated from the date range of
 * the currently filtered rows (there is no calendar table / date slicer
 * context like real Power BI).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DAX = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class DaxError extends Error {}

  // ---------- tokenizer ----------
  function tokenize(src) {
    const toks = [];
    let i = 0;
    const n = src.length;
    while (i < n) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
      if (c === '-' && src[i + 1] === '-') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '"') {
        let s = ''; i++;
        while (i < n) {
          if (src[i] === '"') { if (src[i + 1] === '"') { s += '"'; i += 2; } else { i++; break; } }
          else s += src[i++];
        }
        toks.push({ t: 'str', v: s }); continue;
      }
      if (c === "'") {
        let s = ''; i++;
        while (i < n) {
          if (src[i] === "'") { if (src[i + 1] === "'") { s += "'"; i += 2; } else { i++; break; } }
          else s += src[i++];
        }
        toks.push({ t: 'qident', v: s }); continue;
      }
      if (c === '[') {
        let s = ''; i++;
        while (i < n) {
          if (src[i] === ']') { if (src[i + 1] === ']') { s += ']'; i += 2; } else { i++; break; } }
          else s += src[i++];
        }
        toks.push({ t: 'bracket', v: s }); continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        let s = '';
        while (i < n && /[0-9.]/.test(src[i])) s += src[i++];
        if (/[eE]/.test(src[i] || '')) { s += src[i++]; if (/[+-]/.test(src[i] || '')) s += src[i++]; while (i < n && /[0-9]/.test(src[i])) s += src[i++]; }
        toks.push({ t: 'num', v: parseFloat(s) }); continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        let s = '';
        while (i < n && /[A-Za-z0-9_.]/.test(src[i])) s += src[i++];
        toks.push({ t: 'ident', v: s }); continue;
      }
      const two = src.substr(i, 2);
      if (['<>', '<=', '>=', '&&', '||'].includes(two)) { toks.push({ t: 'op', v: two }); i += 2; continue; }
      if ('+-*/^&=<>(),{}'.includes(c)) { toks.push({ t: 'op', v: c }); i++; continue; }
      throw new DaxError('Unexpected character: ' + c);
    }
    toks.push({ t: 'eof', v: '' });
    return toks;
  }

  // ---------- parser (recursive descent) ----------
  function parse(src) {
    const toks = tokenize(src);
    let p = 0;
    const peek = () => toks[p];
    const next = () => toks[p++];
    const isOp = v => peek().t === 'op' && peek().v === v;
    const isKw = kw => peek().t === 'ident' && peek().v.toUpperCase() === kw;
    function expectOp(v) { if (!isOp(v)) throw new DaxError('Expected "' + v + '", got "' + peek().v + '"'); next(); }

    function expr() {
      if (isKw('VAR')) {
        const vars = [];
        while (isKw('VAR')) {
          next();
          const nameTok = next();
          if (nameTok.t !== 'ident') throw new DaxError('VAR needs a name');
          expectOp('=');
          vars.push({ name: nameTok.v, value: expr() });
        }
        if (!isKw('RETURN')) throw new DaxError('VAR without RETURN');
        next();
        return { type: 'var', vars, body: expr() };
      }
      return orExpr();
    }
    function orExpr() {
      let l = andExpr();
      while (isOp('||')) { next(); l = { type: 'bin', op: '||', l, r: andExpr() }; }
      return l;
    }
    function andExpr() {
      let l = cmpExpr();
      while (isOp('&&')) { next(); l = { type: 'bin', op: '&&', l, r: cmpExpr() }; }
      return l;
    }
    function cmpExpr() {
      let l = concatExpr();
      for (;;) {
        if (peek().t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(peek().v)) {
          const op = next().v;
          l = { type: 'bin', op, l, r: concatExpr() };
        } else if (isKw('IN')) {
          next();
          expectOp('{');
          const items = [];
          if (!isOp('}')) { items.push(expr()); while (isOp(',')) { next(); items.push(expr()); } }
          expectOp('}');
          l = { type: 'in', l, items };
        } else break;
      }
      return l;
    }
    function concatExpr() {
      let l = addExpr();
      while (isOp('&')) { next(); l = { type: 'bin', op: '&', l, r: addExpr() }; }
      return l;
    }
    function addExpr() {
      let l = mulExpr();
      while (isOp('+') || isOp('-')) { const op = next().v; l = { type: 'bin', op, l, r: mulExpr() }; }
      return l;
    }
    function mulExpr() {
      let l = powExpr();
      while (isOp('*') || isOp('/')) { const op = next().v; l = { type: 'bin', op, l, r: powExpr() }; }
      return l;
    }
    function powExpr() {
      let l = unary();
      while (isOp('^')) { next(); l = { type: 'bin', op: '^', l, r: unary() }; }
      return l;
    }
    function unary() {
      if (isOp('-')) { next(); return { type: 'un', op: '-', arg: unary() }; }
      if (isOp('+')) { next(); return unary(); }
      return primary();
    }
    function primary() {
      const tok = next();
      if (tok.t === 'num') return { type: 'num', v: tok.v };
      if (tok.t === 'str') return { type: 'str', v: tok.v };
      if (tok.t === 'bracket') return { type: 'measure', name: tok.v };
      if (tok.t === 'qident') {
        if (peek().t === 'bracket') return { type: 'column', table: tok.v, name: next().v };
        return { type: 'table', name: tok.v };
      }
      if (tok.t === 'op' && tok.v === '(') { const e = expr(); expectOp(')'); return e; }
      if (tok.t === 'op' && tok.v === '{') {
        const items = [];
        if (!isOp('}')) { items.push(expr()); while (isOp(',')) { next(); items.push(expr()); } }
        expectOp('}');
        return { type: 'set', items };
      }
      if (tok.t === 'ident') {
        const up = tok.v.toUpperCase();
        if (peek().t === 'bracket') return { type: 'column', table: tok.v, name: next().v };
        if (isOp('(')) {
          next();
          const args = [];
          if (!isOp(')')) { args.push(expr()); while (isOp(',')) { next(); args.push(expr()); } }
          expectOp(')');
          return { type: 'call', name: up, args };
        }
        if (up === 'TRUE') return { type: 'bool', v: true };
        if (up === 'FALSE') return { type: 'bool', v: false };
        return { type: 'table', name: tok.v }; // bare table name / interval (YEAR...)
      }
      throw new DaxError('Unexpected token: ' + tok.v);
    }

    const ast = expr();
    if (peek().t !== 'eof') throw new DaxError('Trailing input: ' + peek().v);
    return ast;
  }

  // ---------- evaluation ----------
  const isBlank = v => v === null || v === undefined || v === '';
  function toNum(v) {
    if (isBlank(v)) return null;
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    const n = parseFloat(String(v).replace(/,/g, '').replace(/%$/, ''));
    return isNaN(n) ? null : n;
  }
  function toDate(v) {
    if (v instanceof Date) return isNaN(v) ? null : v;
    if (isBlank(v)) return null;
    const d = new Date(String(v));
    return isNaN(d) ? null : d;
  }
  function truthy(v) { return v === true || (typeof v === 'number' && v !== 0); }

  function resolveCol(ctx, name, table) {
    if (!ctx.columns) return name;
    /* Table-qualified refs must not collide with a same-named column from
       another table: Line_Selection_Table[Type] is not Dataset[Type]. */
    if (table) {
      const q = ctx.columns.find(c => c.toLowerCase() === (table + '.' + name).toLowerCase());
      if (q) return q;
    }
    const hit = ctx.columns.find(c => c.toLowerCase() === String(name).toLowerCase());
    return hit || name;
  }
  const colTable = node => (node && node.type === 'column' ? node.table : null);
  function filteredRows(ctx) {
    const preds = Object.values(ctx.filters).concat(ctx.extra);
    if (!preds.length) return ctx.allRows;
    return ctx.allRows.filter(r => preds.every(fn => fn(r)));
  }
  function cloneCtx(ctx) {
    return { ...ctx, filters: { ...ctx.filters }, extra: ctx.extra.slice(), vars: ctx.vars };
  }

  function compare(op, l, r) {
    // numeric compare when both sides numeric-ish, else string (case-insensitive, like DAX)
    const ln = toNum(l), rn = toNum(r);
    let a, b;
    if (ln !== null && rn !== null) { a = ln; b = rn; }
    else if (isBlank(l) || isBlank(r)) {
      const eq = isBlank(l) && isBlank(r);
      return op === '=' ? eq : op === '<>' ? !eq : false;
    } else { a = String(l).toLowerCase(); b = String(r).toLowerCase(); }
    switch (op) {
      case '=': return a === b;
      case '<>': return a !== b;
      case '<': return a < b;
      case '>': return a > b;
      case '<=': return a <= b;
      case '>=': return a >= b;
    }
    throw new DaxError('Bad operator ' + op);
  }

  function colArg(node) {
    if (node && node.type === 'column') return node.name;
    throw new DaxError('Expected a column reference like Table[Column]');
  }

  // Apply one CALCULATE filter argument to a cloned context.
  function applyFilter(ctx, node, keep) {
    if (node.type === 'call') {
      const name = node.name;
      if (name === 'ALL' || name === 'REMOVEFILTERS' || name === 'ALLSELECTED') {
        if (!node.args.length) { ctx.filters = {}; ctx.extra = []; return; }
        node.args.forEach(a => {
          if (a.type === 'column') delete ctx.filters[resolveCol(ctx, a.name, a.table)];
          else { ctx.filters = {}; ctx.extra = []; } // ALL(table)
        });
        return;
      }
      if (name === 'ALLEXCEPT') {
        const keepCols = node.args.slice(1).map(a => resolveCol(ctx, colArg(a), colTable(a)));
        Object.keys(ctx.filters).forEach(c => { if (!keepCols.includes(c)) delete ctx.filters[c]; });
        ctx.extra = [];
        return;
      }
      if (name === 'KEEPFILTERS') { node.args.forEach(a => applyFilter(ctx, a, true)); return; }
      if (['SAMEPERIODLASTYEAR','DATESYTD','DATEADD','DATESMTD','DATESQTD','PREVIOUSMONTH','PREVIOUSQUARTER','PREVIOUSYEAR','PARALLELPERIOD','DATESBETWEEN','ENDOFMONTH','ENDOFQUARTER','ENDOFYEAR'].includes(name)) {
        const col = resolveCol(ctx, colArg(node.args[0]), colTable(node.args[0]));
        const dates = filteredRows(ctx).map(r => toDate(r[col])).filter(Boolean);
        if (!dates.length) { ctx.extra.push(() => false); return; }
        const min = new Date(Math.min(...dates)), max = new Date(Math.max(...dates));
        delete ctx.filters[col];
        let lo, hi;
        if (name === 'DATESYTD') { lo = new Date(max.getFullYear(), 0, 1); hi = max; }
        else if (name === 'DATESMTD') { lo = new Date(max.getFullYear(), max.getMonth(), 1); hi = max; }
        else if (name === 'DATESQTD') { lo = new Date(max.getFullYear(), Math.floor(max.getMonth()/3)*3, 1); hi = max; }
        else if (name.startsWith('PREVIOUS')) { const m = name==='PREVIOUSMONTH'?1:name==='PREVIOUSQUARTER'?3:12;
          lo = new Date(max.getFullYear(), max.getMonth()-m, 1); hi = new Date(max.getFullYear(), max.getMonth()-m+ (m===12?12:m), 0); }
        else if (name === 'PARALLELPERIOD') { const n = toNum(evalNode(node.args[1], ctx, null)) || 0;
          const unit = (node.args[2] && node.args[2].name || 'MONTH').toUpperCase();
          const m = unit.startsWith('YEAR') ? n*12 : unit.startsWith('QUARTER') ? n*3 : n;
          lo = new Date(min.getFullYear(), min.getMonth()+m, 1); hi = new Date(max.getFullYear(), max.getMonth()+m+1, 0); }
        else if (name.startsWith('ENDOF')) { lo = min; hi = name==='ENDOFMONTH' ? new Date(max.getFullYear(), max.getMonth()+1, 0)
          : name==='ENDOFQUARTER' ? new Date(max.getFullYear(), Math.floor(max.getMonth()/3)*3+3, 0)
          : new Date(max.getFullYear(), 11, 31); }
        else {
          let years = -1, months = 0, days = 0;
          if (name === 'DATEADD') {
            const n = toNum(evalNode(node.args[1], ctx, null)) || 0;
            const unit = (node.args[2] && node.args[2].name || 'YEAR').toUpperCase();
            if (unit.startsWith('YEAR')) years = n;
            else if (unit.startsWith('MONTH') || unit.startsWith('QUARTER')) months = n * (unit.startsWith('QUARTER') ? 3 : 1);
            else days = n;
          }
          const shift = d => new Date(d.getFullYear() + years, d.getMonth() + months, d.getDate() + days);
          lo = shift(min); hi = shift(max);
        }
        ctx.extra.push(r => { const d = toDate(r[col]); return d && d >= lo && d <= hi; });
        return;
      }
      if (name === 'USERELATIONSHIP' || name === 'CROSSFILTER') return; // joined model already carries both paths
      if (name === 'TREATAS') {
        const vals = evalNode(node.args[0], ctx, null);
        const col = resolveCol(ctx, colArg(node.args[1]), colTable(node.args[1]));
        const list = Array.isArray(vals) ? vals : [vals];
        ctx.filters[col] = r => list.some(v => compare('=', r[col], v));
        return;
      }
      if (name === 'FILTER' || name === 'CALCULATETABLE' || name === 'TOPN' || name === 'SUMMARIZECOLUMNS') {
        const rows = tableRowsOf(node, ctx);
        const cols = new Set(); rows.forEach(r => Object.keys(r).forEach(c => cols.add(c)));
        cols.forEach(c => { const vals = [...new Set(rows.map(r => r[c]))];
          ctx.filters[c] = r => vals.some(v => compare('=', r[c], v)); });
        return;
      }
      throw new DaxError('Unsupported CALCULATE filter: ' + name);
    }
    if (node.type === 'bin' && node.op === '&&') {
      applyFilter(ctx, node.l, keep); applyFilter(ctx, node.r, keep); return;
    }
    if ((node.type === 'bin' && ['=', '<>', '<', '>', '<=', '>='].includes(node.op)) || node.type === 'in') {
      let colNode = node.l, flip = false;
      if (colNode.type !== 'column' && node.r && node.r.type === 'column') { colNode = node.r; flip = true; }
      if (colNode.type !== 'column') throw new DaxError('CALCULATE filter must compare a column');
      const col = resolveCol(ctx, colNode.name, colNode.table);
      const pred = node.type === 'in'
        ? (r => node.items.some(it => compare('=', r[col], evalNode(it, ctx, null))))
        : (r => flip
            ? compare(node.op, evalNode(node.l, ctx, null), r[col])
            : compare(node.op, r[col], evalNode(node.r, ctx, null)));
      if (keep) ctx.extra.push(pred); else ctx.filters[col] = pred;
      return;
    }
    throw new DaxError('Unsupported CALCULATE filter expression');
  }

  /* Table-valued DAX: FILTER / TOPN / SUMMARIZECOLUMNS / ADDCOLUMNS /
     SELECTCOLUMNS / CALCULATETABLE return row arrays for iterators and
     COUNTROWS. Flat joined model: table arg resolves to filtered rows. */
  function tableRowsOf(node, ctx) {
    if (!node) return filteredRows(ctx);
    if (node.type === 'table' || node.type === 'column') return filteredRows(ctx);
    if (node.type !== 'call') { const v = evalNode(node, ctx, null); return Array.isArray(v) ? v : filteredRows(ctx); }
    const name = node.name, args = node.args;
    if (name === 'FILTER') return tableRowsOf(args[0], ctx)
      .filter(r => truthy(evalNode(args[1], ctx, r)));
    if (name === 'CALCULATETABLE') {
      const inner = cloneCtx(ctx); args.slice(1).forEach(f => applyFilter(inner, f, false));
      return tableRowsOf(args[0], inner);
    }
    if (name === 'ALL' || name === 'REMOVEFILTERS' || name === 'ALLSELECTED') {
      const inner = cloneCtx(ctx); applyFilter(inner, node, false); return filteredRows(inner);
    }
    if (name === 'TOPN') {
      const n = toNum(evalNode(args[0], ctx, null)) || 0;
      const rows = tableRowsOf(args[1], ctx).map(r => ({ r, v: toNum(evalNode(args[2], ctx, r)) }));
      const asc = args[3] && String(args[3].name || '').toUpperCase() === 'ASC';
      rows.sort((a, b) => asc ? (a.v ?? 0) - (b.v ?? 0) : (b.v ?? 0) - (a.v ?? 0));
      return rows.slice(0, n).map(x => x.r);
    }
    if (name === 'SUMMARIZECOLUMNS' || name === 'SUMMARIZE') {
      const cols = [], measures = [];
      args.forEach(a => { if (a.type === 'column') cols.push(resolveCol(ctx, a.name, a.table));
        else if (a.type === 'str') measures.push(a.v); });
      const groups = new Map();
      filteredRows(ctx).forEach(r => {
        const k = cols.map(c => String(r[c])).join('|');
        if (!groups.has(k)) { const o = {}; cols.forEach(c => o[c] = r[c]); groups.set(k, o); }
      });
      const out = [...groups.values()];
      // named measure pairs: "Name", expr evaluated per group filter
      for (let i = 0; i + 1 < args.length; i++) {
        if (args[i].type !== 'str') continue;
        const label = args[i].v, exprNode = args[i + 1];
        out.forEach(o => {
          const inner = cloneCtx(ctx);
          cols.forEach(c => { inner.filters[c] = x => compare('=', x[c], o[c]); });
          try { o[label] = evalNode(exprNode, inner, null); } catch (e) { o[label] = null; }
        });
      }
      return out;
    }
    if (name === 'ADDCOLUMNS' || name === 'SELECTCOLUMNS') {
      const base = name === 'ADDCOLUMNS' ? tableRowsOf(args[0], ctx) : tableRowsOf(args[0], ctx).map(() => ({}));
      const src = tableRowsOf(args[0], ctx);
      return base.map((o, i) => {
        const out = { ...o };
        for (let j = 1; j + 1 < args.length; j += 2) {
          if (args[j].type !== 'str') continue;
          try { out[args[j].v] = evalNode(args[j + 1], ctx, src[i]); } catch (e) { out[args[j].v] = null; }
        }
        return out;
      });
    }
    if (name === 'DISTINCT' || name === 'VALUES') {
      const col = resolveCol(ctx, colArg(args[0]), colTable(args[0]));
      return [...new Set(filteredRows(ctx).map(r => r[col]))].map(v => ({ [col]: v }));
    }
    const v = evalNode(node, ctx, null);
    return Array.isArray(v) ? v : filteredRows(ctx);
  }
  function iterRows(node, ctx) {
    if (node && node.type === 'call' && ['FILTER','TOPN','SUMMARIZECOLUMNS','SUMMARIZE','ADDCOLUMNS','SELECTCOLUMNS','CALCULATETABLE','DISTINCT','VALUES','ALL','ALLSELECTED'].includes(node.name))
      return tableRowsOf(node, ctx);
    return filteredRows(ctx);
  }

  function evalCall(node, ctx, row) {
    const name = node.name, args = node.args;
    const ev = a => evalNode(a, ctx, row);
    const aggCol = () => {
      const col = resolveCol(ctx, colArg(args[0]), colTable(args[0]));
      return filteredRows(ctx).map(r => r[col]);
    };
    switch (name) {
      case 'SUM': case 'AVERAGE': case 'MIN': case 'MAX': case 'COUNT': case 'COUNTA': {
        const vals = aggCol();
        if (name === 'COUNTA') return vals.filter(v => !isBlank(v)).length || null;
        const nums = vals.map(toNum).filter(v => v !== null);
        if (!nums.length) return null;
        if (name === 'SUM') return nums.reduce((a, b) => a + b, 0);
        if (name === 'AVERAGE') return nums.reduce((a, b) => a + b, 0) / nums.length;
        if (name === 'MIN') return Math.min(...nums);
        if (name === 'MAX') return Math.max(...nums);
        return nums.length; // COUNT
      }
      case 'COUNTROWS': {
        const n = (args[0] && args[0].type === 'call') ? tableRowsOf(args[0], ctx).length : filteredRows(ctx).length;
        return n || null;
      }
      case 'DISTINCTCOUNT': {
        const vals = aggCol().filter(v => !isBlank(v));
        return vals.length ? new Set(vals.map(v => String(v).toLowerCase())).size : null;
      }
      case 'SUMX': case 'AVERAGEX': {
        const vals = iterRows(args[0], ctx)
          .map(r => toNum(evalNode(args[1], ctx, r)))
          .filter(v => v !== null);
        if (!vals.length) return null;
        const s = vals.reduce((a, b) => a + b, 0);
        return name === 'SUMX' ? s : s / vals.length;
      }
      case 'DIVIDE': {
        const a = toNum(ev(args[0])), b = toNum(ev(args[1]));
        if (a === null || b === null || b === 0) return args[2] ? ev(args[2]) : null;
        return a / b;
      }
      case 'IF': return truthy(ev(args[0])) ? ev(args[1]) : (args[2] ? ev(args[2]) : null);
      case 'IFERROR': try { return ev(args[0]); } catch (e) { return ev(args[1]); }
      case 'AND': return args.every(a => truthy(ev(a)));
      case 'OR': return args.some(a => truthy(ev(a)));
      case 'NOT': return !truthy(ev(args[0]));
      case 'ABS': { const v = toNum(ev(args[0])); return v === null ? null : Math.abs(v); }
      case 'ROUND': {
        const v = toNum(ev(args[0])); if (v === null) return null;
        const d = args[1] ? (toNum(ev(args[1])) || 0) : 0;
        const f = Math.pow(10, d); return Math.round(v * f) / f;
      }
      case 'BLANK': return null;
      case 'TRUE': return true;
      case 'FALSE': return false;
      case 'SELECTEDVALUE': {
        const vals = [...new Set(aggCol().filter(v => !isBlank(v)).map(String))];
        return vals.length === 1 ? vals[0] : (args[1] ? ev(args[1]) : null);
      }
      case 'HASONEVALUE': {
        return new Set(aggCol().filter(v => !isBlank(v)).map(String)).size === 1;
      }
      case 'CALCULATE': {
        const inner = cloneCtx(ctx);
        args.slice(1).forEach(f => applyFilter(inner, f, false));
        return evalNode(args[0], inner, null);
      }
      case 'TOTALYTD': {
        const inner = cloneCtx(ctx);
        applyFilter(inner, { type: 'call', name: 'DATESYTD', args: [args[1]] }, false);
        return evalNode(args[0], inner, null);
      }
      case 'YEAR': case 'MONTH': case 'DAY': {
        const d = toDate(ev(args[0])); if (!d) return null;
        return name === 'YEAR' ? d.getFullYear() : name === 'MONTH' ? d.getMonth() + 1 : d.getDate();
      }
      case 'ISBLANK': return isBlank(ev(args[0]));
      case 'FORMAT': {
        const v = ev(args[0]); if (isBlank(v)) return '';
        const f = String(ev(args[1]) || '');
        const n = toNum(v);
        if (n !== null && /%/.test(f)) return (n*100).toFixed((f.split('.')[1]||'').replace(/[^0]/g,'').length) + '%';
        if (n !== null && /[#0]/.test(f)) {
          const dec = (f.split('.')[1]||'').replace(/[^0#]/g,'').length;
          return n.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec});
        }
        const d = toDate(v);
        if (d && /yyyy|mmm|dd/i.test(f)) return d.toISOString().slice(0,10);
        return String(v);
      }
      case 'VALUE': return toNum(ev(args[0]));
      case 'INT': { const v=toNum(ev(args[0])); return v===null?null:Math.floor(v); }
      case 'MOD': { const a=toNum(ev(args[0])),b=toNum(ev(args[1])); return (a===null||!b)?null:a%b; }
      case 'POWER': { const a=toNum(ev(args[0])),b=toNum(ev(args[1])); return (a===null||b===null)?null:Math.pow(a,b); }
      case 'SQRT': { const v=toNum(ev(args[0])); return v===null||v<0?null:Math.sqrt(v); }
      case 'LEN': return String(ev(args[0])||'').length;
      case 'UPPER': return String(ev(args[0])||'').toUpperCase();
      case 'LOWER': return String(ev(args[0])||'').toLowerCase();
      case 'TRIM': return String(ev(args[0])||'').trim();
      case 'CONCATENATE': return args.map(a=>{const v=ev(a);return isBlank(v)?'':String(v)}).join('');
      case 'SWITCH': {
        const v=ev(args[0]);
        for(let i=1;i+1<args.length;i+=2) if(compare('=',v,ev(args[i]))) return ev(args[i+1]);
        return args.length%2===0?ev(args[args.length-1]):null;
      }
      case 'COALESCE': { for(const a of args){const v=ev(a); if(!isBlank(v)) return v;} return null; }
      case 'MAXX': case 'MINX': case 'COUNTX': case 'PRODUCTX': {
        const vals=iterRows(args[0],ctx).map(r=>toNum(evalNode(args[1],ctx,r))).filter(v=>v!==null);
        if(!vals.length) return null;
        if(name==='MAXX') return Math.max(...vals);
        if(name==='MINX') return Math.min(...vals);
        if(name==='COUNTX') return vals.length;
        return vals.reduce((a,b)=>a*b,1);
      }
      case 'RANKX': {
        // RANKX(table, expr, value, order, ties): rank of value among expr per distinct category is
        // approximated by evaluating expr under each distinct value of first filtered column set.
        const value=toNum(ev(args[2])); if(value===null) return null;
        const desc=!args[3]||String(args[3].name||'DESC').toUpperCase()!=='ASC';
        // distinct combinations of columns present in filters, else single value
        const cols=Object.keys(ctx.filters);
        let vals;
        if(cols.length){
          const seen=new Map();
          ctx.allRows.forEach(r=>{const k=cols.map(c=>String(r[c])).join('|'); if(!seen.has(k)) seen.set(k,r);});
          vals=[...seen.values()].map(r=>{
            const inner=cloneCtx(ctx); inner.filters={}; inner.extra=[];
            cols.forEach(c=>{inner.filters[c]=x=>compare('=',x[c],r[c]);});
            try{return toNum(evalNode(args[1],inner,null));}catch(e){return null;}
          }).filter(v=>v!==null);
        } else { const v=toNum(ev(args[1])); vals=v===null?[]:[v]; }
        const better=vals.filter(v=>desc?v>value:v<value).length;
        return better+1;
      }
      case 'VALUES': case 'DISTINCT': {
        const vals=[...new Set(aggCol().filter(v=>!isBlank(v)).map(String))];
        return vals.length===1?vals[0]:vals.join(', ');
      }
      case 'FIRSTNONBLANK': case 'LASTNONBLANK': {
        const vals=aggCol().filter(v=>!isBlank(v));
        return vals.length?(name==='FIRSTNONBLANK'?vals[0]:vals[vals.length-1]):null;
      }
      case 'TODAY': case 'NOW': return new Date().toISOString().slice(0,10);
      case 'DATE': return new Date(toNum(ev(args[0]))||2000,(toNum(ev(args[1]))||1)-1,toNum(ev(args[2]))||1).toISOString().slice(0,10);
      case 'EOMONTH': { const d=toDate(ev(args[0])); if(!d)return null; const n=toNum(ev(args[1]))||0; return new Date(d.getFullYear(),d.getMonth()+n+1,0).toISOString().slice(0,10); }
      case 'DATEDIFF': { const a=toDate(ev(args[0])),b=toDate(ev(args[1])); if(!a||!b)return null; return Math.round((b-a)/86400000); }
      case 'UNICHAR': return String.fromCodePoint(toNum(ev(args[0]))||0);
      case 'REPT': return String(ev(args[0])||'').repeat(Math.max(0,toNum(ev(args[1]))||0));
      case 'FILTER': case 'TOPN': case 'SUMMARIZECOLUMNS': case 'SUMMARIZE':
      case 'ADDCOLUMNS': case 'SELECTCOLUMNS': case 'CALCULATETABLE':
        return tableRowsOf(node, ctx).length;
      case 'TOTALMTD': case 'TOTALQTD': {
        const inner = cloneCtx(ctx);
        applyFilter(inner, { type: 'call', name: name === 'TOTALMTD' ? 'DATESMTD' : 'DATESQTD', args: [args[1]] }, false);
        return evalNode(args[0], inner, null);
      }
      case 'MEDIAN': case 'PERCENTILE.INC': case 'PERCENTILEX.INC': {
        const vals = (name === 'PERCENTILEX.INC'
          ? iterRows(args[0], ctx).map(r => toNum(evalNode(args[1], ctx, r)))
          : aggCol().map(toNum)).filter(v => v !== null).sort((a, b) => a - b);
        if (!vals.length) return null;
        const p = name === 'MEDIAN' ? 0.5 : (toNum(ev(args[name === 'PERCENTILEX.INC' ? 2 : 1])) ?? 0.5);
        const idx = p * (vals.length - 1), lo = Math.floor(idx);
        return vals[lo] + (vals[Math.min(vals.length - 1, lo + 1)] - vals[lo]) * (idx - lo);
      }
      case 'STDEVX.P': case 'STDEVX.S': case 'VARX.P': case 'VARX.S': {
        const vals = iterRows(args[0], ctx).map(r => toNum(evalNode(args[1], ctx, r))).filter(v => v !== null);
        if (vals.length < 2) return null;
        const m = vals.reduce((a, b) => a + b, 0) / vals.length;
        const v = vals.reduce((a, b) => a + (b - m) * (b - m), 0) / (name.endsWith('.S') ? vals.length - 1 : vals.length);
        return name.startsWith('STDEV') ? Math.sqrt(v) : v;
      }
      case 'LEFT': return String(ev(args[0]) || '').slice(0, toNum(ev(args[1])) || 0);
      case 'RIGHT': { const s2 = String(ev(args[0]) || ''); const n = toNum(ev(args[1])) || 0; return n ? s2.slice(-n) : ''; }
      case 'MID': return String(ev(args[0]) || '').substr(Math.max(0, (toNum(ev(args[1])) || 1) - 1), toNum(ev(args[2])) || 0);
      case 'SEARCH': case 'FIND': {
        const hay = String(ev(args[1]) || ''), needle = String(ev(args[0]) || '');
        const i = name === 'SEARCH' ? hay.toLowerCase().indexOf(needle.toLowerCase()) : hay.indexOf(needle);
        return i < 0 ? (args[3] ? ev(args[3]) : null) : i + 1;
      }
      case 'SUBSTITUTE': return String(ev(args[0]) || '').split(String(ev(args[1]) || '')).join(String(ev(args[2]) || ''));
      case 'CONCAT': return args.map(a => { const v = ev(a); return isBlank(v) ? '' : String(v); }).join('');
      case 'QUARTER': { const d = toDate(ev(args[0])); return d ? Math.floor(d.getMonth() / 3) + 1 : null; }
      case 'WEEKNUM': { const d = toDate(ev(args[0])); if (!d) return null;
        const jan1 = new Date(d.getFullYear(), 0, 1);
        return Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7); }
      case 'EDATE': { const d = toDate(ev(args[0])); if (!d) return null;
        return new Date(d.getFullYear(), d.getMonth() + (toNum(ev(args[1])) || 0), d.getDate()).toISOString().slice(0, 10); }
      case 'LOOKUPVALUE': {
        const col = resolveCol(ctx, colArg(args[0]), colTable(args[0]));
        const searchCol = resolveCol(ctx, colArg(args[1]), colTable(args[1]));
        const hit = ctx.allRows.find(r => compare('=', r[searchCol], ev(args[2])));
        return hit ? hit[col] : (args[3] ? ev(args[3]) : null);
      }
      case 'RELATED': {
        if (!row) return null;
        const col = resolveCol(ctx, colArg(args[0]), colTable(args[0]));
        return row[col] !== undefined ? row[col] : null;
      }
      case 'EARLIER': return row ? ev(args[0]) : null;
      case 'ISCROSSFILTERED': case 'ISFILTERED': {
        const col = resolveCol(ctx, colArg(args[0]), colTable(args[0]));
        return col in ctx.filters;
      }
      case 'ALLSELECTED': case 'ALL': case 'REMOVEFILTERS': return filteredRows(ctx).length;
      default:
        throw new DaxError('Unsupported DAX function: ' + name);
    }
  }

  function evalNode(node, ctx, row) {
    switch (node.type) {
      case 'num': case 'str': case 'bool': return node.v;
      case 'table':
        if (ctx.vars && node.name in ctx.vars) return ctx.vars[node.name];
        return node.name;
      case 'set': return node.items.map(it => evalNode(it, ctx, row));
      case 'column': {
        if (row) return row[resolveCol(ctx, node.name, node.table)];
        throw new DaxError('Column ' + node.name + ' used outside aggregation/row context');
      }
      case 'measure': {
        if (ctx.vars && node.name in ctx.vars) return ctx.vars[node.name];
        const key = Object.keys(ctx.measures).find(k => k.toLowerCase() === node.name.toLowerCase());
        if (!key) throw new DaxError('Unknown measure [' + node.name + ']');
        if (ctx.stack.includes(key)) throw new DaxError('Circular measure reference: ' + key);
        const inner = { ...ctx, stack: ctx.stack.concat(key) };
        if(!ctx.measures[key].ast) throw new DaxError(ctx.measures[key].parseError||'Parse error');
        return evalNode(ctx.measures[key].ast, inner, null);
      }
      case 'var': {
        const vars = { ...(ctx.vars || {}) };
        const inner = { ...ctx, vars };
        node.vars.forEach(v => { vars[v.name] = evalNode(v.value, inner, row); });
        return evalNode(node.body, inner, row);
      }
      case 'un': { const v = toNum(evalNode(node.arg, ctx, row)); return v === null ? null : -v; }
      case 'in': {
        const l = evalNode(node.l, ctx, row);
        return node.items.some(it => compare('=', l, evalNode(it, ctx, row)));
      }
      case 'bin': {
        if (node.op === '&&') return truthy(evalNode(node.l, ctx, row)) && truthy(evalNode(node.r, ctx, row));
        if (node.op === '||') return truthy(evalNode(node.l, ctx, row)) || truthy(evalNode(node.r, ctx, row));
        const l = evalNode(node.l, ctx, row), r = evalNode(node.r, ctx, row);
        if (['=', '<>', '<', '>', '<=', '>='].includes(node.op)) return compare(node.op, l, r);
        if (node.op === '&') return (isBlank(l) ? '' : String(l)) + (isBlank(r) ? '' : String(r));
        const ln = toNum(l) || 0, rn = toNum(r) || 0; // BLANK acts as 0 in arithmetic
        switch (node.op) {
          case '+': return ln + rn;
          case '-': return ln - rn;
          case '*': return ln * rn;
          case '/': return rn === 0 ? null : ln / rn;
          case '^': return Math.pow(ln, rn);
        }
        throw new DaxError('Bad operator ' + node.op);
      }
      case 'call': return evalCall(node, ctx, row);
    }
    throw new DaxError('Unknown node ' + node.type);
  }

  /* measures: { name: "DAX expression" } or [{name, expression}]
   * filters:  { columnName: value } slicer equality filters ('' / null = all)
   */
  function createEngine(rows, measures, filters) {
    const columns = rows.length ? Object.keys(rows[0]) : [];
    const map = {};
    const list = Array.isArray(measures)
      ? measures
      : Object.entries(measures || {}).map(([name, expression]) => ({ name, expression }));
    list.forEach(m => {
      if (m && m.name && m.expression) {
        try { map[m.name] = { expression: m.expression, ast: parse(m.expression) }; }
        catch (e) { map[m.name] = { expression: m.expression, ast: null, parseError: e.message }; }
      }
    });
    const ctx = { allRows: rows, columns, measures: map, filters: {}, extra: [], stack: [], vars: null };
    Object.entries(filters || {}).forEach(([col, val]) => {
      if (val === '' || val === null || val === undefined) return;
      const c = resolveCol(ctx, col);
      ctx.filters[c] = r => (Array.isArray(val) ? val : [val]).some(v => compare('=', r[c], v));
    });
    return {
      measureNames: Object.keys(map),
      evaluate(name) {
        const key = Object.keys(map).find(k => k.toLowerCase() === String(name).toLowerCase());
        if (!key) throw new DaxError('Unknown measure [' + name + ']');
        if(!map[key].ast) throw new DaxError(map[key].parseError||'Parse error');
        return evalNode(map[key].ast, { ...ctx, stack: [key] }, null);
      },
      evaluateAll() {
        const out = {};
        Object.keys(map).forEach(k => {
          try { out[k] = this.evaluate(k); }
          catch (e) { out[k] = null; out[k + ' (error)'] = e.message; }
        });
        return out;
      },
      evaluateExpression(src) {
        return evalNode(parse(src), { ...ctx, stack: [] }, null);
      },
    };
  }

  return { parse, createEngine, DaxError };
});
