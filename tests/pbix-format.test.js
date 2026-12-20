/* Run: node tests/pbix-format.test.js */
const assert = require('assert');
const F = require('../js/pbix-format.js');
let n = 0; const ok = (c, l) => { assert.ok(c, l); n++; console.log('ok -', l); };
const lit = v => ({ expr: { Literal: { Value: v } } });

ok(F.literal(lit("'Dropdown'")) === 'Dropdown', 'literal string');
ok(F.literal(lit('18D')) === 18 && F.literal(lit('5L')) === 5, 'literal number');
ok(F.literal(lit('true')) === true, 'literal boolean');
ok(F.color({ solid: { color: lit("'#B33835'") } }) === '#B33835', 'literal color');
ok(/^#[0-9a-f]{6}$/.test(F.color({ solid: { color: { expr: { ThemeDataColor: { ColorId: 1, Percent: 0.4 } } } } })), 'theme color shaded');
ok(F.color({ solid: { color: { expr: { Conditional: { Cases: [{ Value: lit("'#B33835'") }] } } } } }) === '#B33835', 'conditional color first case');

const slicer = F.resolve({ type: 'slicer',
  objects: { data: [{ properties: { mode: lit("'Dropdown'") } }],
    header: [{ properties: { show: lit('false'), text: lit("'Filter By Year'") } }],
    selection: [{ properties: { singleSelect: lit('true'), selectAllCheckboxEnabled: lit('true') } }] },
  vcObjects: { title: [{ properties: { show: lit('false') } }],
    background: [{ properties: { show: lit('false') } }],
    border: [{ properties: { show: lit('true'), width: lit('1D') } }] } });
ok(slicer.slicer.mode === 'dropdown' && slicer.slicer.singleSelect && slicer.slicer.selectAll, 'slicer mode/selection');
ok(slicer.title.show === false && slicer.background.show === false && slicer.border.show, 'vcObjects title/background/border');

const card = F.resolve({ type: 'card',
  objects: { labels: [{ properties: { fontSize: lit('18D'), fontFamily: lit("'''Segoe UI Bold'', sans-serif'") } }],
    categoryLabels: [{ properties: { bold: lit('true') } }] } });
ok(card.card.calloutFont.size === 18 && card.card.calloutFont.family === 'Segoe UI Bold', 'card callout font');
ok(card.card.categoryFont.bold === true, 'card category font');

const btn = F.resolve({ type: 'actionButton',
  objects: { text: [{ properties: { text: lit("'Hide'") }, selector: { id: 'default' } }] },
  vcObjects: { visualLink: [{ properties: { type: lit("'Bookmark'"), bookmark: lit("'abc123'") } }] } });
ok(btn.shape.text === 'Hide' && btn.shape.linkBookmark === 'abc123', 'button text + bookmark link');

const runs = F.textRuns({ type: 'textbox', objects: { general: [{ properties: { paragraphs: [
  { horizontalTextAlignment: 'center', textRuns: [{ value: 'Monthly Growth',
    textStyle: { fontWeight: 'bold', fontFamily: 'Segoe UI Light', fontSize: '9pt' } }] }] } }] } });
ok(runs[0].align === 'center' && runs[0].runs[0].text === 'Monthly Growth' && runs[0].runs[0].font.bold, 'textbox rich runs');

const spec = { model: {}, pages: [{ name: 'P', visuals: [
  { type: 'card' }, { type: 'Gantt1448688115699' }, { type: 'textbox' }] }] };
const fid = F.fidelityReport(spec);
ok(fid.total === 3 && fid.interactive === 2 && fid.placeholder === 1, 'fidelity report counts');

const order = F.mobileOrder([
  { type: 'donutChart', x: 0, y: 300, width: 300 },
  { type: 'card', x: 0, y: 100, width: 150 },
  { type: 'slicer', x: 0, y: 50, width: 200 },
  { type: 'textbox', text: 'Title', x: 0, y: 0, width: 400 },
  { type: 'actionButton', x: 0, y: 0, width: 80 },
  { type: 'card', hidden: true, x: 0, y: 100, width: 150 }]);
ok(order.join() === '3,2,1,0', 'mobile order title/slicer/kpi/chart, decorative+hidden dropped');

console.log(n + ' tests passed');
