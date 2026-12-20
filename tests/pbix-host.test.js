const assert=require('assert');
const Host=require('../js/pbix-host.js');
const DAX=require('../js/dax.js');
const PbixData=require('../js/pbix-data.js');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok -',name)};

ok('support matrix classifies built-in and custom',()=>{
 assert.strictEqual(Host.classify({type:'donutChart'},{kind:'chart'}).status,'interactive');
 assert.strictEqual(Host.classify({type:'map'},{kind:'map'}).adapter,'bubble map');
 assert.strictEqual(Host.classify({type:'myCustomVisual'},null).status,'placeholder');
 assert.strictEqual(Host.classify({type:'donutChart'},null).status,'partial');
});
ok('fidelity counts',()=>{
 const f=Host.fidelity({pages:[{name:'P',visuals:[{type:'cardVisual',data:{kind:'card'}},{type:'weird'}]}]});
 assert.deepStrictEqual([f.total,f.interactive,f.placeholder],[2,1,1]);
});
ok('cross-filter excludes source, highlight filters none',()=>{
 const st=Host.createState();
 st.toggleSelection('v1',{table:'Sales',column:'Category'},'A');
 assert.strictEqual(st.filtersFor('v2').length,1);
 assert.strictEqual(st.filtersFor('v1').length,0);
 st.setMode('highlight');assert.strictEqual(st.filtersFor('v2').length,0);
 st.setMode('filter');st.setInteraction('v1','v2','none');
 assert.strictEqual(st.filtersFor('v2').length,0);
});
ok('synced slicer + drill + snapshot',()=>{
 const st=Host.createState();
 st.setSlicer({table:'Sales',column:'Year'},[2022]);
 assert.deepStrictEqual(st.slicerValues({table:'Sales',column:'Year'}),[2022]);
 assert.strictEqual(st.drill('v1',1,2),1);assert.strictEqual(st.drill('v1',5,2),2);
 const snap=st.snapshot();const st2=Host.createState();st2.restore(snap);
 assert.strictEqual(st2.drillLevel('v1'),2);assert.strictEqual(st2.filtersFor('x').length,1);
});
ok('analytics average trend forecast',()=>{
 const d={kind:'chart',labels:['a','b','c'],series:[{name:'S',data:[10,20,30]}]};
 const a=Host.analytics(d);assert.strictEqual(a.average,20);assert.strictEqual(a.median,20);
 const w=Host.withAnalytics(d,{average:true,forecast:true});
 assert.strictEqual(w.labels.length,6);assert.ok(w.series.some(s=>s.name==='Forecast'));
});
ok('query cache stats',()=>{
 const c=Host.createCache(2);c.set('a',1);assert.strictEqual(c.get('a'),1);
 assert.strictEqual(c.get('b'),undefined);assert.deepStrictEqual(c.stats(),{hits:1,misses:1,size:1});
});
ok('DAX table functions and time intelligence',()=>{
 const rows=[{Cat:'A',Sales:10,Date:'2026-01-05'},{Cat:'A',Sales:20,Date:'2026-02-05'},{Cat:'B',Sales:5,Date:'2025-01-05'}];
 const e=DAX.createEngine(rows,[{name:'Total',expression:'SUM(T[Sales])'}],{});
 assert.strictEqual(e.evaluateExpression('COUNTROWS(FILTER(T,T[Sales]>6))'),2);
 assert.strictEqual(e.evaluateExpression('SUMX(TOPN(2,T,T[Sales]),T[Sales])'),30);
 assert.strictEqual(e.evaluateExpression('COUNTROWS(SUMMARIZECOLUMNS(T[Cat]))'),2);
 assert.strictEqual(e.evaluateExpression('MEDIAN(T[Sales])'),10);
 assert.strictEqual(e.evaluateExpression('CALCULATE([Total],ALLSELECTED(T[Cat]))'),35);
 assert.strictEqual(e.evaluateExpression('TOTALMTD([Total],T[Date])'),20);
});
ok('visualData state filter cross-filters KPI',()=>{
 const spec={model:{tables:{Sales:{columns:['Category','Qty'],rows:[['A',10],['B',30]],rowCount:2}},
  measures:[],relationships:[]}};
 const eng=PbixData.create(spec);
 const card={type:'cardVisual',name:'kpi',fields:[{name:'Sum(Sales.Qty)',role:'Values'}]};
 assert.strictEqual(eng.visualData(card).cards[0].value,40);
 assert.strictEqual(eng.visualData(card,[{table:'Sales',column:'Category',values:['A'],op:'in'}]).cards[0].value,10);
 const again=eng.visualData(card);assert.strictEqual(again.cards[0].value,40);
 assert.ok(eng.cacheStats().hits>=1);
});
ok('slicer does not filter its own options, multi-select stays possible',()=>{
 const st=Host.createState();
 st.setSlicer({table:'Sales',column:'Year'},['2019']);
 // own slicer visual: no self filter, other years remain selectable
 assert.strictEqual(st.filtersFor('slicerYear',{table:'Sales',column:'Year'}).length,0);
 // other visuals still filtered; country slicer still filtered by Year
 assert.strictEqual(st.filtersFor('kpi').length,1);
 assert.strictEqual(st.filtersFor('slicerCountry',{table:'Demographic',column:'Country'}).length,1);
 st.setSlicer({table:'Sales',column:'Year'},['2019','2020']);
 assert.deepStrictEqual(st.slicerValues({table:'Sales',column:'Year'}),['2019','2020']);
 // cross-filter on the slicer's own column does not shrink its options
 st.toggleSelection('chart1',{table:'Sales',column:'Year'},'2021');
 assert.strictEqual(st.filtersFor('slicerYear',{table:'Sales',column:'Year'}).length,0);
});
ok('live filter overrides saved filter on same column',()=>{
 const spec={model:{tables:{Sales:{columns:['Year','Qty'],rows:[[2021,10],[2020,30]],rowCount:2}},
  measures:[],relationships:[]}};
 const eng=PbixData.create(spec);
 const card={type:'cardVisual',name:'kpi2',fields:[{name:'Sum(Sales.Qty)',role:'Values'}],
  filters:[{table:'Sales',column:'Year',values:[2021],op:'in'}]};
 assert.strictEqual(eng.visualData(card).cards[0].value,10);
 assert.strictEqual(eng.visualData(card,[{table:'Sales',column:'Year',values:['2020'],op:'in'}]).cards[0].value,30);
});
ok('slicer counts follow other filters',()=>{
 const spec={model:{tables:{Sales:{columns:['Year','Country'],rows:[[2019,'A'],[2019,'A'],[2020,'A'],[2020,'B']],rowCount:4}},
  measures:[],relationships:[]}};
 const eng=PbixData.create(spec);
 const slicer={type:'slicer',name:'sc',fields:[{name:'Sales.Country',role:'Values'}]};
 const all=eng.visualData(slicer);
 assert.deepStrictEqual(all.values,['A','B']);assert.deepStrictEqual(all.counts,[3,1]);
 const y2019=eng.visualData(slicer,[{table:'Sales',column:'Year',values:['2019'],op:'in'}]);
 assert.deepStrictEqual(y2019.values,['A']);assert.deepStrictEqual(y2019.counts,[2]);
});
console.log(n+' tests passed');
