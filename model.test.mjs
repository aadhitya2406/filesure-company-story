import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyse} from './dist/model.mjs';
const source = JSON.parse(readFileSync(new URL('./dist/filings.json',import.meta.url)));
const model = analyse(source);
const year = n=>model.years.find(y=>y.year===n);
test('counts, duplicate ID, slash date and unordered input',()=>{
  assert.equal(model.sourceCount,19);assert.equal(model.rows.length,18);
  assert.equal(model.years.length,9);
  assert.equal(year(2018).account.date,'2019-10-29');
  assert.deepEqual(analyse({...source,filings:source.filings.toReversed()}).years.map(y=>y.account?.profit),model.years.map(y=>y.account?.profit));
});
test('units, negative earnings, gaps and revision',()=>{
  assert.equal(year(2016).account.profit,-310000);
  assert.equal(year(2017).account.profit,410000);
  assert.equal(year(2020).account,null);
  assert.equal(year(2020).rows.length,2);
  assert.equal(year(2021).account.id,'S1171');
  assert.equal(year(2021).account.revenue,41290000);
  assert.equal(year(2022).account.revenue,63800000);
  assert.equal(year(2024).account.profit,10230000);
});
test('warn without rewriting a questionable figure or repayment date',()=>{
  assert.equal(year(2023).outlier,true);
  assert.equal(year(2023).account.revenue,891000);
  assert.equal(year(2019).rows.find(r=>r.id==='S1190').early,true);
  assert.equal(model.notes.filter(n=>n.warning).length,2);
});
test('reject bad input with helpful errors, keep good rows in mixed data',()=>{
  for (const d of [null,{},[],{...source,filings:[]},{...source,filings:[null]}]) assert.throws(()=>analyse(d));
  const a=source.filings[1];
  const r=analyse({...source,filings:[null,{},a,{...a,id:'x',unit:'dollars'},{...a,profit:'0'},{...a,filed:'2017-02-30'}]});
  assert.equal(r.rows.length,1);assert(r.notes.some(n=>n.title.includes('Invalid')));
});
test('conflicting IDs are excluded',()=>{
  assert.equal(analyse({...source,filings:[...source.filings,{...source.filings[1],profit:0}]}).rows.length,17);
});
test('large repeated input remains bounded by distinct filings',()=>{
  const r=analyse({...source,filings:Array(3000).fill(source.filings).flat()});
  assert.equal(r.rows.length,18);assert.equal(r.sourceCount,57000);
});

test('S1081 remains a single filing if two valid year separators are used', () => {
  const copy = structuredClone(source);
  const entries = copy.filings.filter(r => r.id === 'S1081');
  entries[1].financial_year = '2018–19';
  const report = analyse(copy);
  assert.equal(report.rows.length, 18);
  assert.equal(report.rows.filter(r => r.id === 'S1081').length, 1);
  const accounts = report.years.find(y => y.year === 2018).account;
  assert.equal(accounts.revenue, 21470000);
  assert.equal(accounts.profit, 1820000);
});

test('S1081 is still flagged if the profit actually changes', () => {
  const copy = structuredClone(source);
  const entries = copy.filings.filter(r => r.id === 'S1081');
  entries[1].financial_year = '2018–19';
  entries[1].profit = 19;
  const report = analyse(copy);
  assert.equal(report.rows.length, 17);
  assert.ok(report.notes.some(n => n.title === 'Conflicting IDs excluded' && n.detail.includes('S1081')));
  assert.equal(report.years.find(y => y.year === 2018).account, null);
});
