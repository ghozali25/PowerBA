/* Run: node tests/pbix-model.test.js [file.pbix ...]
 * With no arguments only the synthetic sample is checked (it has no real
 * DataModel and must fail cleanly). Pass real .pbix files to decode them;
 * known files are checked against PBIXRay reference row counts/values. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const PbixModel = require('../js/pbix-model.js');

const EXPECTED = {
  'FMCG_Export_2_ac6j.pbix': {
    tables: { Sales: 7701, Demographic: 246 },
    measures: 0,
    check(model) {
      const s = model.tables.Sales;
      assert.deepStrictEqual(s.columns,
        ['ID', 'Date', 'Category', 'Invoice Number', 'Product Code', 'Customer Code', 'Destenation', 'QTY', 'Total Price']);
      assert.deepStrictEqual(s.rows[0], [2530590, '2020-02-09', 'Category4', 4375, 30001206, 7, 'IRQ', 100, 5103]);
      const qty = s.columns.indexOf('QTY'), price = s.columns.indexOf('Total Price');
      assert.strictEqual(s.rows.reduce((a, r) => a + r[qty], 0), 2842573);
      assert.strictEqual(s.rows.reduce((a, r) => a + r[price], 0), 1564812898287);
    },
  },
  'City Sustainability Scorecard.pbix': { tables: { 'City Metrics': 120, 'City Lookup': 12 }, measures: 223 },
  'Construction Project Performance.pbix': { tables: { 'Project Management': 300, Calendar: 731 }, measures: 16 },
  'Healthcare Executive Analytics.pbix': { tables: { HealthcareData: 9216, DateTable: 1095 }, measures: 77 },
};

(async () => {
  const files = process.argv.slice(2);
  if (!files.length) {
    const sample = fs.readFileSync(path.join(__dirname, '..', 'samples/sample.pbix'));
    await assert.rejects(() => PbixModel.decode(sample), /DataModel/);
    console.log('ok - synthetic sample.pbix rejected cleanly');
    console.log('pass .pbix paths to decode real files');
    return;
  }
  for (const file of files) {
    const t0 = Date.now();
    const model = await PbixModel.decode(fs.readFileSync(file));
    const counts = Object.fromEntries(Object.entries(model.tables).map(([n, t]) => [n, t.rows.length]));
    console.log(path.basename(file), (Date.now() - t0) + 'ms', JSON.stringify(counts),
      'measures', model.measures.length, 'relationships', model.relationships.length);
    for (const t of Object.values(model.tables)) {
      assert.strictEqual(t.rowCount, t.rows.length);
      for (const row of t.rows) assert.strictEqual(row.length, t.columns.length);
    }
    const expected = EXPECTED[path.basename(file)];
    if (expected) {
      for (const [name, rows] of Object.entries(expected.tables)) {
        assert.strictEqual(model.tables[name].rows.length, rows, name + ' row count');
      }
      assert.strictEqual(model.measures.length, expected.measures, 'measure count');
      if (expected.check) expected.check(model);
      console.log('ok - matches PBIXRay reference for', path.basename(file));
    }
  }
})().catch(e => { console.error(e); process.exit(1); });
