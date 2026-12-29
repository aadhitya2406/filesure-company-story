const scales = {rupees: 1, lakhs: 100000, crores: 10000000};
const present = v => typeof v === 'string' && v.trim() !== '';
const amount = v => Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER;
const integer = v => Number.isSafeInteger(v) && v >= 0;
const record = v => v && typeof v === 'object' && !Array.isArray(v);
export const fy = year => year + '–' + String(year + 1).slice(-2);
export const number = (n, digits = 2) => n.toLocaleString('en-IN', {maximumFractionDigits: digits});
export function money(n) {
  if (n == null) return 'Unavailable';
  const a = Math.abs(n), sign = n < 0 ? '−₹' : '₹';
  if (a >= 1e7) return sign + number(a / 1e7) + ' crore';
  if (a >= 1e5) return sign + number(a / 1e5) + ' lakh';
  return sign + number(a);
}
export const dateLabel = date => new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});

function readDate(raw) {
  if (!present(raw)) return null;
  const iso = raw.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1');
  if (!/^(19|20)\d\d-\d\d-\d\d$/.test(iso) || !Number.isFinite(Date.parse(iso))) return null;
  return new Date(iso).toISOString().slice(0,10) === iso ? iso : null;
}

function parseRow(r) {
  if (!record(r) || !present(r.form) || !present(r.id)) return null;
  const date = readDate(r.filed);
  if (!date) return null;
  let year = +date.slice(0,4) - (Number(date.slice(5,7)) < 4 ? 1 : 0);
  if (r.financial_year != null) {
    const k = r.financial_year;
    if (typeof k !== 'string' || !/^(19|20)\d\d[-–]\d\d$/.test(k)) return null;
    year = +k.slice(0,4);
    if (k.slice(-2) !== fy(year).slice(-2)) return null;
  } else if (['Accounts','Annual return'].includes(r.form)) return null;
  const row = {...r, id:r.id.trim(), date, year};
  // A hyphen and an en dash represent the same validated financial year.
  if (r.financial_year != null) row.financial_year = fy(year);
  switch(r.form) {
    case 'Accounts': {
      if (!Object.hasOwn(scales, r.unit) || typeof r.unit !== 'string') return null;
      for (const key of ['revenue','profit']) {
        if (!amount(r[key])) return null;
        const value = r[key] * scales[r.unit];
        if (!amount(value)) return null;
        row[key] = Math.round(value * 100) / 100;
      }
      break;
    }
    case 'Annual return': if (!integer(r.shareholders)) return null; break;
    case 'Share allotment': if (!integer(r.shares) || !integer(r.raised_inr)) return null; break;
    case 'Loan registered': case 'Loan repaid':
      if (!present(r.lender) || !integer(r.amount_inr)) return null; break;
    case 'Director left': case 'Director joined': if (!present(r.name)) return null; break;
    case 'Incorporation':
      if (!integer(r.capital_inr) || !Array.isArray(r.directors) || !r.directors.every(present)) return null;
  }
  return row;
}

const byDate = (a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
const revised = r => typeof r.note === 'string' && /^revised$/i.test(r.note.trim());
const identity = row => JSON.stringify(Object.keys(row).sort().filter(k => !['filed','unit'].includes(k)).map(k => [k,row[k]]));

export function analyse(data) {
  if (!record(data) || !present(data.company) || !Array.isArray(data.filings))
    throw Error('Expected a company name and a filings array. Check the JSON structure.');
  if (!data.filings.length) throw Error('The filings list is empty. Add records to see the company story.');
  const notes = [], ids = new Map(), conflicts = new Set(), duplicates = new Set(), dateFixes = new Set();
  const note = (title, detail, warning = false) => notes.push({title,detail,warning});
  let invalid = 0, duplicateCount = 0;
  for (const raw of data.filings) {
    const r = parseRow(raw);
    if (!r) { invalid++; continue; }
    if (r.date !== r.filed) dateFixes.add(r.id);
    if (ids.has(r.id)) {
      if (identity(ids.get(r.id)) === identity(r)) { duplicateCount++; duplicates.add(r.id); }
      else conflicts.add(r.id);
    } else ids.set(r.id,r);
  }
  const rows = [...ids.values()].filter(r => !conflicts.has(r.id)).sort(byDate);
  if (!rows.length) throw Error('No usable filings. Check filing IDs, dates, form details, units and financial years.');
  const first = rows.reduce((n,r)=>Math.min(n,r.year),Infinity);
  const last = rows.reduce((n,r)=>Math.max(n,r.year),-Infinity);
  const years = Array.from({length:last-first+1},(_,i)=>({year:first+i,rows:[],account:null}));
  for (const r of rows) years[r.year-first].rows.push(r);
  const changes = [], units = new Set(), absent = [], returns = [];
  for (const y of years) {
    const accounts = y.rows.filter(r => r.form === 'Accounts');
    if (!y.rows.some(r => r.form === 'Annual return')) returns.push(fy(y.year));
    for (const a of accounts) units.add(a.unit);
    if (!accounts.length) { absent.push(fy(y.year)); continue; }
    const current = accounts.filter(revised).at(-1) ?? accounts.at(-1);
    y.account = current;
    if (accounts.length > 1) {
      const previous = accounts.filter(a=>a!==current).at(-1);
      changes.push('FY ' + fy(y.year) + ' uses the latest ' + (revised(current) ? 'revised ' : '') + 'accounts (' + current.id + ', ' + dateLabel(current.date) + '). Revenue changed from ' + money(previous.revenue) + ' to ' + money(current.revenue) + ' and profit from ' + money(previous.profit) + ' to ' + money(current.profit) + '. Earlier versions remain in the timeline.');
    }
  }
  // A steep fall followed by a rebound warrants review, never automatic rescaling.
  for (let i=1; i<years.length-1; i++) {
    const prev=years[i-1].account, curr=years[i].account, next=years[i+1].account;
    if (curr && curr.revenue >= 0 && prev?.revenue > 10*curr.revenue && next?.revenue > 10*curr.revenue) {
      years[i].outlier = true;
      note('Possible unit error in FY ' + fy(years[i].year), curr.id + ' reports ' + money(curr.revenue) + ' in revenue and ' + money(curr.profit) + ' in profit. Revenue was ' + money(prev.revenue) + ' the year before and ' + money(next.revenue) + ' the year after. We kept the stated unit (' + curr.unit + ') and withheld growth comparisons across this dip. Verify the original accounts before relying on it.',true);
    }
  }
  const loans = new Map();
  for (const r of rows) if (r.form === 'Loan registered') {
    const key = JSON.stringify([r.lender,r.amount_inr]);
    if (!loans.has(key)) loans.set(key,r);
  }
  const early = [];
  for (const r of rows) if (r.form === 'Loan repaid') {
    const loan = loans.get(JSON.stringify([r.lender,r.amount_inr]));
    if (loan && r.date < loan.date) {
      r.early = true;
      early.push(r.id + ' records a ' + money(r.amount_inr) + ' repayment to ' + r.lender + ' on ' + dateLabel(r.date) + '. The matching registration (' + loan.id + ') is dated ' + dateLabel(loan.date) + '.');
    }
  }
  if (early.length) note('Repayment predates registration',early.join(' ') + ' Both dates are shown as filed. The records cannot establish whether the loan is outstanding.',true);
  if (absent.length) note('Missing accounts', 'No accounts were supplied for FY ' + absent.join(', FY ') + '. These years appear as gaps. No values were estimated or treated as zero.');
  if (changes.length) note('Multiple versions of accounts',changes.join(' '));
  if (duplicates.size || dateFixes.size) note('Dates and duplicate filings', (dateFixes.size ? 'We read slash dates as day/month/year (' + [...dateFixes].join(', ') + ') and sorted filings by date. ' : '') + (duplicates.size ? 'After standardising dates, we removed ' + number(duplicateCount) + ' identical repeat' + (duplicateCount>1?'s':'') + ' of ' + [...duplicates].join(', ') + ' so each filing counts once.' : ''));
  if (units.size > 1) note('Mixed currency units', 'The accounts use ' + [...units].join(', ') + '. We converted every amount to rupees before comparing years. One lakh equals ₹1,00,000 and one crore equals ₹1,00,00,000. Displayed figures are rounded.');
  if (returns.length) note('Gaps in shareholder information','Annual returns are absent for FY ' + returns.join(', FY ') + '. We only show shareholder counts in years with a return. A gap in this file does not establish a missed legal filing.');
  if (invalid) note('Invalid records skipped',number(invalid) + ' records failed checks on dates, financial years, units or required fields. They are excluded from this report.',true);
  if (conflicts.size) note('Conflicting IDs excluded','These IDs contain different details and were excluded pending review. ' + [...conflicts].join(', '),true);
  return {company:data.company.trim(),years,rows,notes,sourceCount:data.filings.length};
}
