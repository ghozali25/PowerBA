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
// Convert: count of a text column is a value well (Survey donut/treemap/column)
{
  const rows=[['Python','Easy','USA',10],['Python','Hard','USA',20],['SQL','Easy','India',30],['R','Hard','India',40]];
  const spec={model:{tables:{Survey:{columns:['Lang','Difficulty','Country','Unique ID'],rows,rowCount:4}},
    measures:[],relationships:[]},pages:[]};
  const e=P.create(spec);
  const donut=e.visualData({type:'donutChart',fields:[
    {name:'Survey.Difficulty',role:'Category'},
    {name:'CountNonNull(Survey.Difficulty)',role:'Y',aggregation:'countnonnull'}]});
  ok(donut.kind==='chart'&&donut.labels.join()=== 'Easy,Hard'&&donut.series[0].data.join()==='2,2','count of text column renders donut data');
  const tree=e.visualData({type:'treemap',fields:[
    {name:'Survey.Country',role:'Group'},
    {name:'CountNonNull(Survey.Country)',role:'Values',aggregation:'countnonnull'}]});
  ok(tree.kind==='chart'&&tree.series[0].data.reduce((a,b)=>a+b,0)===4,'treemap count renders chart data');
  const col=e.visualData({type:'columnChart',fields:[
    {name:'Survey.Lang',role:'Series'},
    {name:'CountNonNull(Survey.Unique ID)',role:'Y',aggregation:'countnonnull'}]});
  ok(col.kind==='chart'&&col.series[0].data.reduce((a,b)=>a+b,0)===4,'column count renders chart data');
  const gauge=e.visualData({type:'gauge',fields:[
    {name:'Avg(Survey.Unique ID)',role:'Y',aggregation:'average'},
    {name:'Min(Survey.Unique ID)',role:'MinValue',aggregation:'min'},
    {name:'Max(Survey.Unique ID)',role:'MaxValue',aggregation:'max'}]});
  ok(gauge.kind==='gauge'&&gauge.value===25&&gauge.min===10&&gauge.max===40&&!gauge.percent,'gauge keeps raw value and scale');
}
// Convert: saved slicer context + disconnected selection table (Finance area)
{
  const spec={model:{tables:{
      Dataset:{columns:['Type','Date','Year','Value'],rowCount:4,rows:[
        ['Expense','2021-01-01','2021',40],['Income','2021-01-01','2021',100],
        ['Expense','2022-01-01','2022',90],['Income','2022-01-01','2022',100]]},
      Line_Selection_Table:{columns:['Type','NO'],rowCount:2,rows:[['Income',1],['Expenses',3]]}},
    measures:[
      {table:'Dataset',name:'Total',expression:"SUM('Dataset'[Value])"},
      {table:'Dataset',name:'Expense%',expression:'DIVIDE(CALCULATE([Total],\'Dataset\'[Type]="Expense"),CALCULATE([Total],\'Dataset\'[Type]="Income"))'},
      {table:'Dataset',name:'Savings%',expression:'0.5'},
      {table:'Dataset',name:'Line_Chart_Measures',expression:'SWITCH(SELECTEDVALUE(Line_Selection_Table[NO]),1,[Expense%],3,[Savings%])'},
      {table:'Dataset',name:'Dynamic_Title',expression:'SELECTEDVALUE(Line_Selection_Table[Type])&" by Date"'}],
    relationships:[]},pages:[]};
  const e=P.create(spec);
  const visual={type:'areaChart',titleField:'Dataset.Dynamic_Title',
    filters:[{table:'Dataset',column:'Year',op:'in',values:['2021']},
             {table:'Line_Selection_Table',column:'Type',op:'in',values:['Expenses']}],
    fields:[{name:'Dataset.Line_Chart_Measures',role:'Y'},{name:'Dataset.Date',role:'Category'}]};
  const d=e.visualData(visual);
  ok(d.kind==='chart'&&d.labels.join()==='Jan-21'&&d.series[0].data[0]===0.5,'saved slicer context renders area chart');
  ok(e.visualTitle(visual)==='Expenses by Date','dynamic title from selection table');
  const slicer=e.visualData({type:'advancedSlicerVisual',fields:[{name:'Line_Selection_Table.Type',role:'Values'}]});
  ok(slicer.values.join()==='Expenses,Income','disconnected slicer reads its own table');
}
console.log(n+' tests passed');
