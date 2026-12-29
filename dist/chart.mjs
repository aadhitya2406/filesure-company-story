import {fy,number} from './model.mjs';
const el = id => document.getElementById(id);
const unitName = scale => scale === 1e7 ? 'crore' : 'lakh';
const label = (n, scale) => n == null ? 'No accounts' : (n < 0 ? '−' : '') + '₹' + number(Math.abs(n)/scale, 5);
export const statusOf = y => !y.account ? 'No accounts' : y.outlier ? 'Check unit' : y.rows.filter(r=>r.form==='Accounts').length>1 ? 'Updated' : 'As filed';

export function financialTable(years,scale) {
  el('numbers').innerHTML = '<table><caption>Amounts in ₹ ' + unitName(scale) + '</caption><thead><tr><th>Year</th><th>Revenue</th><th>Profit</th><th>Status</th></tr></thead><tbody>' +
    years.map(y=>'<tr><th scope="row">' + fy(y.year) + '</th>' +
      ['revenue','profit'].map(k=>'<td>'+(y.account ? label(y.account[k],scale) : '—')+'</td>').join('')+
      '<td>' + statusOf(y) + '</td></tr>').join('')+'</tbody></table>';
}

// Independent scales align at zero and share the same number of grid intervals.
function step(value) {
  if (value<=0) return 1;
  const p = 10**Math.floor(Math.log10(value));
  return [1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*p>=value)*p;
}
export function draw(years, scale) {
  const plot = el('plot'), tip = el('tooltip'), frame = plot.parentElement;
  tip.hidden = true;
  if (!years.some(y=>y.account)) {plot.textContent = 'No accounts available to chart.'; return;}
  const compact = frame.clientWidth < 535;
  const pad = compact && scale === 1e7 ? 27 : 46;
  const width = Math.max(frame.clientWidth, years.length*(compact?24:49)+2*pad);
  const top = 15, bottom = 28, height = compact ? 227 : 252;
  const revenue = years.map(y=>y.account?.revenue/scale || 0);
  const profit = years.map(y=>y.account?.profit/scale || 0);
  const min = Math.min(...revenue,...profit);
  const negative = min < 0 ? (Math.abs(min) > Math.max(...revenue,...profit) ? 3 : 1) : 0;
  const positive = 5-negative;
  const interval = (height-top-bottom)/5;
  const tick = values => step(Math.max(Math.max(...values)/positive,negative ? -Math.min(...values)/negative : 0));
  const a = tick(revenue), b = tick(profit);
  const gap = (width-pad*2)/years.length, bw=Math.min(50,gap*0.54);
  const zero = top + positive * interval;
  const x = i => pad + (i+0.5)*gap;
  const y = (n,t) => zero - interval*n/t;
  const parts = ['<defs><linearGradient id="bars" x2="0" y2="1"><stop stop-color="#7761ee"/><stop offset="1" stop-color="#a698ff"/></linearGradient><pattern id="stripe" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0v7" stroke="#d4d7e1" stroke-width="2"/></pattern></defs>'];
  for(let i=-negative;i<=positive;i++){
    const h = zero-interval*i;
    parts.push(`<path d="M${pad} ${h}H${width-pad}" stroke="${i?'#e2e4ed':'#c1c6d5'}" stroke-dasharray="${i?'4 4':'none'}"/><text x="${pad-9}" y="${h+4}" text-anchor="end">${number(i*a,5)}</text><text x="${width-pad+9}" y="${h+4}" fill="#128071">${number(i*b,5)}</text>`);
  }
  let line='', dots='', controls='';
  years.forEach((year,i)=>{
    const xx=x(i), left=xx-bw/2;
    if (year.account){
      const h = Math.max(revenue[i]!==0?1.5:0,Math.abs(zero-y(revenue[i],a)));
      const r = Math.min(5,h/2), p=y(profit[i],b);
      parts.push(`<path fill="url(#bars)" transform="translate(${left} ${zero}) scale(1 ${revenue[i]<0?-1:1})" d="M0 0V${-h+r}q0 ${-r} ${r} ${-r}h${bw-2*r}q${r} 0 ${r} ${r}V0Z"/>`);
      line += (years[i-1]?.account ? 'L':'M')+xx+' '+p;
      dots+=`<circle cx="${xx}" cy="${p}" r="4.5" fill="white" stroke="#069886" stroke-width="2.7"/>`;
    } else {
      parts.push(`<rect x="${left}" y="${top}" width="${bw}" height="${5*interval}" rx="4" fill="url(#stripe)"/><rect x="${xx-16}" y="${top+2*interval-11}" width="32" height="22" fill="white"/><text x="${xx}" y="${top+2*interval+4}" text-anchor="middle">N/A</text>`);
    }
    parts.push(`<text x="${xx}" y="${height-5}" text-anchor="middle" ${year.outlier?'fill="#ab580b" font-weight="650"':''}>${compact?'’'+String(year.year+1).slice(-2):fy(year.year)}</text>`);
    const desc = year.account ? 'Revenue ' + label(year.account.revenue,scale) + ', profit ' + label(year.account.profit,scale) + ' in ' + unitName(scale) : 'No accounts';
    controls += `<button class="point" style="left:${xx-gap/2}px;width:${gap}px" aria-label="FY ${fy(year.year)}, ${desc}. ${statusOf(year)}"></button>`;
  });
  parts.push('<path d="'+line+'" stroke="#069886" stroke-width="3" stroke-linejoin="round" fill="none"/>'+dots);
  plot.style.width=width+'px';
  plot.innerHTML=`<svg aria-hidden="true" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join('')}</svg>`+controls;
  const hide = () => { tip.hidden=true; };
  function show(i) {
    const year=years[i];
    tip.innerHTML='<strong>FY '+fy(year.year)+'</strong>'+(year.account ? '<div>Revenue <b>'+label(year.account.revenue,scale)+'</b></div><div>Profit <b>'+label(year.account.profit,scale)+'</b></div><small>₹ '+unitName(scale)+' · '+statusOf(year)+'</small>' : '<div>Accounts unavailable</div>');
    tip.hidden=false;
    const xx=x(i)-frame.scrollLeft;
    tip.style.left=Math.max(0,Math.min(frame.clientWidth-tip.offsetWidth,xx+(xx>frame.clientWidth/2?-tip.offsetWidth-10:10)))+'px';
  }
  plot.querySelectorAll('button').forEach((button,i)=>{
    button.onpointerenter = button.onfocus = button.onclick = ()=>show(i);
    button.onblur = hide;
    button.onkeydown = e=>{if (e.key==='Escape') hide();};
  });
  plot.onpointerleave = frame.onscroll = hide;
}
