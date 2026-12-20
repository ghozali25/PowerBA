/* Run: node tests/dax.test.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const DAX = require('../js/dax.js');

const root = path.join(__dirname, '..');
const csv = fs.readFileSync(path.join(root, 'samples/sales.csv'), 'utf8').trim().split(/\r?\n/);
const head = csv[0].split(',');
const rows = csv.slice(1).map(l => Object.fromEntries(l.split(',').map((v, i) => [head[i], v])));
const spec = JSON.parse(fs.readFileSync(path.join(root, 'samples/dashboard-spec.json'), 'utf8'));

let passed = 0;
function eq(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: got ${actual}, want ${expected}`);
  passed++; console.log('ok -', label, '=', actual);
}
function is(actual, expected, label) {
  assert.strictEqual(actual, expected, `${label}: got ${actual}, want ${expected}`);
  passed++; console.log('ok -', label, '=', actual);
}

const sum = (rs, c) => rs.reduce((a, r) => a + parseFloat(r[c]), 0);
const totalSales = sum(rows, 'Sales');
const west = rows.filter(r => r.Region === 'West');
const y2026 = rows.filter(r => r.Date.startsWith('2026'));
const y2025 = rows.filter(r => r.Date.startsWith('2025'));

// --- no slicer ---
const eng = DAX.createEngine(rows, spec.measures, {});
eq(eng.evaluate('Total Sales'), totalSales, 'SUM');
eq(eng.evaluate('Total Profit'), sum(rows, 'Profit'), 'SUM profit');
eq(eng.evaluate('Profit Margin %'), sum(rows, 'Profit') / totalSales, 'DIVIDE + measure refs');
eq(eng.evaluate('Avg Sale'), totalSales / rows.length, 'AVERAGE');
eq(eng.evaluate('Orders'), rows.length, 'COUNTROWS');
eq(eng.evaluate('Distinct Products'), new Set(rows.map(r => r.Product)).size, 'DISTINCTCOUNT');
eq(eng.evaluate('West Sales'), sum(west, 'Sales'), 'CALCULATE equality filter');
eq(eng.evaluate('Sales All Regions'), totalSales, 'CALCULATE ALL (no slicer)');
eq(eng.evaluate('Sales Share %'), 1, 'share of all regions');
eq(eng.evaluate('Sales YTD'), sum(y2026, 'Sales'), 'TOTALYTD = latest year');
eq(eng.evaluate('Sales LY'), sum(y2025, 'Sales'), 'SAMEPERIODLASTYEAR approx = prior-year rows in shifted range');
is(eng.evaluate('Margin Label'), 'Healthy', 'IF + string');

// --- slicer Region=West must affect measures; ALL must ignore it ---
const engW = DAX.createEngine(rows, spec.measures, { Region: 'West' });
eq(engW.evaluate('Total Sales'), sum(west, 'Sales'), 'slicer affects SUM');
eq(engW.evaluate('Sales All Regions'), totalSales, 'ALL removes slicer filter');
eq(engW.evaluate('Sales Share %'), sum(west, 'Sales') / totalSales, 'share under slicer');
eq(engW.evaluate('West Sales'), sum(west, 'Sales'), 'CALCULATE filter under slicer');

// CALCULATE replaces slicer on same column (DAX semantics)
eq(engW.evaluateExpression('CALCULATE([Total Sales], Sales[Region] = "East")'),
   sum(rows.filter(r => r.Region === 'East'), 'Sales'), 'CALCULATE overrides slicer');
is(engW.evaluateExpression('CALCULATE([Total Sales], KEEPFILTERS(Sales[Region] = "East"))'),
   null, 'KEEPFILTERS West AND East = BLANK');

// --- expression-level coverage ---
eq(eng.evaluateExpression('MIN(Sales[Sales])'), Math.min(...rows.map(r => +r.Sales)), 'MIN');
eq(eng.evaluateExpression('MAX(Sales[Sales])'), Math.max(...rows.map(r => +r.Sales)), 'MAX');
eq(eng.evaluateExpression('COUNT(Sales[Sales])'), rows.length, 'COUNT');
eq(eng.evaluateExpression('CALCULATE([Total Sales], Sales[Category] IN {"Office", "Furniture"})'),
   sum(rows.filter(r => ['Office', 'Furniture'].includes(r.Category)), 'Sales'), 'IN set filter');
eq(eng.evaluateExpression('CALCULATE([Total Sales], Sales[Sales] > 3000)'),
   sum(rows.filter(r => +r.Sales > 3000), 'Sales'), '> filter');
eq(eng.evaluateExpression('CALCULATE([Total Sales], ALL(Sales))'), totalSales, 'ALL(table)');
eq(engW.evaluateExpression('CALCULATE([Total Sales], ALLEXCEPT(Sales, Sales[Region]))'),
   sum(west, 'Sales'), 'ALLEXCEPT keeps Region slicer');
eq(eng.evaluateExpression("SUM('Sales'[Sales])"), totalSales, 'quoted table name');
eq(eng.evaluateExpression('SUMX(Sales, Sales[Units] * 2)'),
   rows.reduce((a, r) => a + +r.Units * 2, 0), 'SUMX row context');
eq(eng.evaluateExpression('VAR x = [Total Sales] RETURN x / 2'), totalSales / 2, 'VAR/RETURN');
eq(eng.evaluateExpression('DIVIDE(1, 0, -1)'), -1, 'DIVIDE alternate');
is(eng.evaluateExpression('DIVIDE(1, 0)'), null, 'DIVIDE by zero = BLANK');
is(eng.evaluateExpression('IF(FALSE, 1)'), null, 'IF without else = BLANK');
eq(eng.evaluateExpression('CALCULATE([Total Sales], DATESYTD(Sales[Date]))'),
   sum(y2026, 'Sales'), 'DATESYTD filter');
assert.throws(() => eng.evaluateExpression('FOO(1)'), /Unsupported DAX function/);
passed++; console.log('ok - unsupported function throws');
assert.throws(() => eng.evaluate('Nope'), /Unknown measure/);
passed++; console.log('ok - unknown measure throws');

console.log(`\n${passed} tests passed`);
