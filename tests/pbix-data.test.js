/* Run: node tests/pbix-data.test.js */
const assert=require('assert'),fs=require('fs'),path=require('path');
global.DAX=require('../js/dax.js');
const P=require('../js/pbix-data.js');
const load=s=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','assets',s+'.json'),'utf8'));
let n=0;const ok=(c,l)=>{assert.ok(c,l);n++;console.log('ok -',l)};
// FMCG KPI exact
let spec=load('fmcg-export'),e=P.create(spec);
let card=spec.pages[0].visuals.find(v=>v.type==='cardVisual');
let d=e.visualData(card);
assert.deepStrictEqual(d.cards.map(c=>c.value),[2842573,1564812898287,7241108,7701]);n++;console.log('ok - FMCG KPI values');
let donut=e.visualData(spec.pages[0].visuals.find(v=>v.type==='donutChart'));
ok(donut.series[0].data.reduce((a,b)=>a+b,0)===2842573,'FMCG donut sums to QTY');
// Construction measures
spec=load('construction-project-performance');e=P.create(spec);
d=e.visualData(spec.pages[0].visuals.find(v=>v.type==='cardVisual'));
assert.deepStrictEqual(d.cards.slice(0,4).map(c=>c.value),[100,300,518421,1687280]);n++;console.log('ok - Construction KPI values');
// Healthcare
spec=load('healthcare-executive-analytics');e=P.create(spec);
ok(e.measureValue('Total Patients')===9216,'Healthcare Total Patients 9216');
ok(e.measureValue('Total Revenue')>1e9,'Healthcare Total Revenue > 1B');
// City
spec=load('city-sustainability-scorecard');e=P.create(spec);
ok(e.summary.tables['City Metrics']===120&&e.summary.measures===223,'City model summary');
ok(typeof e.measureValue('Avg Livability Score')==='number','City measure evaluates');
// Academic Positions (PBIR format)
spec=load('academic-positions-dashboard');e=P.create(spec);
ok(e.summary.tables['Positions']===3090,'Academic Positions 3090 rows');
ok(typeof e.measureValue('Open Count')==='number'&&e.measureValue('Open Count')>0,'Academic Open Count evaluates');
let tree=e.visualData(spec.pages[0].visuals.find(v=>v.type==='treemap'));
ok(tree.kind==='chart'&&tree.series[0].data.reduce((a,b)=>a+b,0)>0,'Academic treemap is chart, not map');
let mp=e.visualData(spec.pages[0].visuals.find(v=>v.type==='map'));
ok(mp.kind==='map'&&mp.series[0].data.some(v=>v>0),'Academic map has country values');
console.log(n+' tests passed');
