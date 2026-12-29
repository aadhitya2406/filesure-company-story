import {analyse,fy,money,dateLabel,number} from './model.mjs';
import {draw,financialTable,statusOf} from './chart.mjs';
const $ = id => document.getElementById(id);
const icons = {
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  files:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 12h8m-8 4h6"/>',
  building:'<path d="M2 21h20M5 21V4q0-2 2-2h7q2 0 2 2v17m0-12h4v12M9 21v-4h3v4M9 6h.1M12 6h.1M9 10h.1M12 10h.1M9 14h.1M12 14h.1"/>',
  growth:'<path d="m2 17 7-7 4 4 9-9m-7 0h7v7"/>',
  coins:'<ellipse cx="9" cy="6" rx="6.5" ry="3"/><path d="M2.5 6v9q0 3 6.5 3M2.5 11q0 3 6.5 3m6.5-8v2"/><circle cx="16.5" cy="15.5" r="5.5"/>',
  award:'<path d="M7 3h10v5q0 6-5 7-5-1-5-7ZM7 5H3q0 6 5 6m9-6h4q0 6-5 6m-4 4v5m-5 1h10"/>',
  alert:'<path d="M10.4 4Q12 1 13.6 4L22 19q1 2-2 2H4q-3 0-2-2Z"/><path d="M12 9v5m0 3h.01"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[name]+'</svg>';
const escapeHTML = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let report;
const selected = () => Number($('unit').value);
const result = n => money(Math.abs(n)) + (n<0?' loss':' profit');
const tag = text => '<strong>'+text+'</strong>';

function overview({company,years,rows,notes}) {
  document.title = company+' | FileSure';
  $('company').textContent = company;
  const start = rows.find(r=>r.form==='Incorporation');
  const active=years.filter(y=>y.account), first=active[0], last=active.at(-1);
  $('meta').innerHTML = [
    start && icon('calendar')+'Incorporated '+dateLabel(start.date),
    icon('files')+number(rows.length)+' unique filing'+(rows.length>1?'s':''),
    icon('clock')+'FY '+fy(years[0].year)+(years.length>1?' to '+fy(years.at(-1).year):'')
  ].filter(Boolean).map(s=>'<span>'+s+'</span>').join('');
  if (last && first!==last) {
    const a = first.account, b = last.account;
    const verb = b.revenue>a.revenue?'grew':b.revenue<a.revenue?'fell':'moved';
    $('intro').innerHTML='Revenue '+verb+' from '+tag(money(a.revenue))+' in FY '+fy(first.year)+' to '+tag(money(b.revenue))+' in FY '+fy(last.year)+'. '+(a.profit<0 && b.profit>0 ? 'The company turned a '+tag(result(a.profit))+' into a '+tag(result(b.profit))+'.' : 'It reported a '+tag(result(b.profit))+' in the latest accounts.');
  } else $('intro').textContent = last ? 'FY '+fy(last.year)+' recorded '+money(last.account.revenue)+' in revenue and a '+result(last.account.profit)+'.' : 'This file has no annual accounts. Explore the filings by year below.';
  const events=[];
  function add(type,year,date,title) {events.push({year,html:'<li><i class="'+type+'">'+icon(type)+'</i><div><span>'+date+'</span><strong>'+escapeHTML(title)+'</strong></div></li>'});}
  if (start) add('building',start.year,dateLabel(start.date),'Company incorporated');
  const profit = active.find(y=>y.account.profit>0);
  if (profit) add('growth',profit.year,'FY '+fy(profit.year),'First reported profit of '+money(profit.account.profit));
  const raise = rows.find(r=>r.form==='Share allotment');
  if (raise) add('coins',raise.year,dateLabel(raise.date), money(raise.raised_inr)+' raised in equity');
  const peak=active.find(y=>y.account.profit>1e7);
  if (peak) add('award',peak.year,'FY '+fy(peak.year),'Profit exceeded ₹1 crore');
  else if (last && last!==profit) add('award',last.year,'FY '+fy(last.year),money(last.account.revenue)+' in revenue');
  $('events').innerHTML=events.sort((a,b)=>a.year-b.year).map(e=>e.html).join('') || '<li>See the timeline for all reported events.</li>';
  $('count').hidden=!notes.length;
  $('count').textContent=notes.length;
  const unusual = years.find(y=>y.outlier);
  if (unusual) $('caution').innerHTML=icon('alert')+'<span>FY '+fy(unusual.year)+' figures may have a unit error. <a href="#notes">See data notes</a></span>';
  else if (years.some(y=>!y.account)) $('caution').innerHTML=icon('info')+'<span>Missing accounts appear as gaps. <a href="#notes">See data notes</a></span>';
}

function description(r,y) {
  switch (r.form) {
    case 'Incorporation': return 'Initial capital of '+money(r.capital_inr)+'. Directors included '+r.directors.join(' and ')+'.';
    case 'Accounts': return (y.account!==r?'Superseded. ':r.note==='Revised'?'Revised. ':'')+'Revenue of ₹'+number(r.revenue)+' and '+(r.profit<0?'a loss':'profit')+' of ₹'+number(Math.abs(r.profit))+'. Filed in '+r.unit+'.';
    case 'Annual return': return number(r.shareholders)+' shareholders reported.';
    case 'Director joined': return r.name+' joined the board.';
    case 'Director left': return r.name+' left the board.';
    case 'Loan registered': return 'Loan of '+money(r.amount_inr)+' registered with '+r.lender+'.';
    case 'Loan repaid': return 'Repayment of '+money(r.amount_inr)+' to '+r.lender+' reported.'+(r.early?' This predates the registration.':'');
    case 'Share allotment': return number(r.shares)+' shares allotted, raising '+money(r.raised_inr)+'.';
    default: return 'Recorded in the supplied filings.';
  }
}

function headline(y,i) {
  const get = type=>y.rows.find(r=>r.form===type);
  const a=y.account, prev=report.years[i-1]?.account;
  if (get('Incorporation')) return 'Company incorporated with '+money(get('Incorporation').capital_inr)+' in capital';
  if (y.outlier) return 'Reported revenue fell sharply. The unit needs verification.';
  if (get('Share allotment')) return money(get('Share allotment').raised_inr)+' raised by issuing '+number(get('Share allotment').shares)+' shares';
  if (get('Director left') && get('Director joined')) return get('Director left').name+' left the board and '+get('Director joined').name+' joined';
  if (!a) return y.rows.length ? [...new Set(y.rows.map(r=>r.form))].join(' · ') : 'No filings supplied';
  if (prev?.profit < 0 && a.profit>0) return 'The company turned profitable';
  if (prev?.profit >= 0 && a.profit<0) return 'The company posted a loss'+(get('Loan registered')?' and registered a '+money(get('Loan registered').amount_inr)+' loan':'');
  if (a.note==='Revised') return 'Revised accounts showed a '+result(a.profit);
  if (get('Annual return')) return 'The annual return listed '+number(get('Annual return').shareholders)+' shareholders';
  return 'Revenue reached '+money(a.revenue)+' with a '+result(a.profit);
}

function timeline(){
  const items=report.years.map((y,i)=>{
    const node=document.createElement('details'), a=y.account;
    node.innerHTML='<summary><b>FY '+fy(y.year)+'</b><div><strong>'+escapeHTML(headline(y,i))+'</strong><span>'+(a?'Revenue '+money(a.revenue)+' · '+(a.profit<0?'Loss ':'Profit ')+money(Math.abs(a.profit)):'Accounts unavailable')+'</span></div><small>'+y.rows.length+' filing'+(y.rows.length===1?'':'s')+'</small></summary>';
    node.addEventListener('toggle',()=>{ if (node.open) details(node,y); });
    return node;
  });
  function details(node,y) {
    if(node.children.length>1) return;
    const list = document.createElement('div');
    list.className='records';
    list.innerHTML = y.rows.map(r=>'<article><span>'+dateLabel(r.date)+' · '+escapeHTML(r.id)+'</span><div><b>'+escapeHTML(r.form)+'</b><p>'+escapeHTML(description(r,y))+'</p></div></article>').join('') || 'Nothing was filed in the supplied data for this year.';
    node.append(list);
  }
  const update=()=>$('years').replaceChildren(...($('sort').value==='new'?[...items].reverse():items));
  $('sort').onchange=update;
  update();
  let initial=[];
  window.onbeforeprint=()=>{initial=items.map(n=>n.open); items.forEach((n,i)=>{details(n,report.years[i]);n.open=true;});};
  window.onafterprint=()=>items.forEach((n,i)=>n.open=initial[i]);
}

function notes({notes,rows,sourceCount}){
  $('explain').textContent=number(sourceCount)+' source records · '+number(rows.length)+' unique filings. Accounts and returns use their stated financial year. Other events use the filing date when the year is missing.';
  $('issues').innerHTML=notes.map(n=>'<article class="'+(n.warning?'warning':'')+'">'+icon(n.warning?'alert':'check')+'<div><h3>'+escapeHTML(n.title)+'</h3><p>'+escapeHTML(n.detail)+'</p></div></article>').join('') || 'No discrepancies detected by these checks.';
}

function exportCSV(){
  const quote=v=>'"'+String(v).replaceAll('"','""')+'"';
  const lines=report.years.map(y=>{
    const a=y.account;
    return [fy(y.year),a?.revenue??'',a?.profit??'',a?.id.replace(/^(?=\s*[=+@-])/,"'")??'',statusOf(y)].map(quote).join(',');
  });
  const file=new Blob(['\uFEFFFinancial year,Revenue INR,Profit INR,Filing ID,Status\r\n'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'});
  const anchor=document.createElement('a');
  anchor.href=URL.createObjectURL(file); anchor.download='annual-financials.csv'; anchor.click();
  setTimeout(()=>URL.revokeObjectURL(anchor.href),2000); $('exports').close();
}
function navigation(){
  const links=[...document.querySelectorAll('nav a')];
  const track=()=>{
    let current=0;
    if ($('timeline').getBoundingClientRect().top<155) current=1;
    if ($('notes').getBoundingClientRect().top<155 || window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-2) current=2;
    links.forEach((a,i)=>i===current?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
  };
  addEventListener('scroll',track,{passive:true}); track();
  if (['#timeline','#notes'].includes(location.hash)) $(location.hash.slice(1)).scrollIntoView();
}
function render() {
  overview(report); timeline(); notes(report);
  $('status').hidden=true; $('report').hidden=false;
  const refresh=()=>{
    financialTable(report.years,selected());
    if (!$('visual').hidden) draw(report.years,selected());
  };
  for (const view of ['graph','table']) $(view).onclick=()=>{
    $('graph').setAttribute('aria-pressed',view==='graph');
    $('table').setAttribute('aria-pressed',view==='table');
    $('visual').hidden=view==='table'; $('numbers').hidden=view==='graph'; refresh();
  };
  $('unit').onchange=refresh;
  refresh();
  new ResizeObserver(()=>{if (!$('visual').hidden) draw(report.years,selected());}).observe($('visual'));
  $('export').disabled=false;
  $('export').onclick=()=>$('exports').showModal();
  $('close').onclick=()=>$('exports').close();
  $('print').onclick=()=>{$('exports').close();window.print();};
  $('csv').onclick=exportCSV;
  navigation();
}
try {
  const response=await fetch('./filings.json');
  if (!response.ok) throw Error('Could not load filings.json. Please try again.');
  report=analyse(await response.json());
  render();
} catch(error) {
  $('report').hidden=true; $('status').hidden=false;
  $('status').innerHTML='<h2>Report unavailable</h2><p></p><button class="action">Try again</button>';
  $('status').querySelector('p').textContent=error instanceof SyntaxError?'The file is not valid JSON. Check its formatting.':error.message;
  $('status').querySelector('button').onclick=()=>location.reload();
}
