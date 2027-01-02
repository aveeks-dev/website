const tokenPattern = /[$€£]?[-+−]?\d+(?:,\d{3})*(?:\.\d+)?(?:[kKmMbB](?![A-Za-z])|\s?[%×]|[xX](?![A-Za-z]))?\+?/g;

// Only bind recognized labels directly following a number. Leave other prose alone.
const aliases = new Map();
for (const group of [
  'ms millisecond milliseconds', 's sec secs second seconds', 'min mins minute minutes',
  'h hr hrs hour hours', 'day days', 'week weeks wk wks', 'month months', 'year years yr yrs',
  'kb kilobyte kilobytes', 'mb megabyte megabytes', 'gb gigabyte gigabytes',
  'tb terabyte terabytes', 'byte bytes', 'person people',
  ...'user customer client team project task test rule record row file request query event service endpoint device server ticket issue error bug transaction session student report page model sample'.split(' ')
    .map(word => word+' '+(word==='query'?'queries':word+'s')),
]) {
  const names = group.split(' ');
  for (const name of names) aliases.set(name, names[0]);
}

function labelAfter(tail) {
  const label = tail.match(/^\s*(?:(?:robust|world-class)\s+)*([a-z]+)\b/i);
  const unit = label && (/^[kKmMgGtT]b$/.test(label[1]) ? label[1].toLowerCase()+'it' : aliases.get(label[1].toLowerCase()));
  if (!unit) return {unit:'', suffix:''};
  const rate = tail.slice(label[0].length).match(/^(?:\s*\/\s*|\s+per\s+)([a-z]+)\b/i);
  const denominator = rate && aliases.get(rate[1].toLowerCase());
  return denominator ? {unit:unit+'/'+denominator,suffix:label[0]+rate[0]} : {unit,suffix:label[0]};
}

export function metrics(text) {
  return [...text.matchAll(tokenPattern)].map(match => {
    const {unit,suffix} = labelAfter(text.slice(match.index + match[0].length));
    return {
      text: match[0]+suffix, start: match.index, unit, matched:false,
      key: match[0].replaceAll(',', '').replace(/\s/g, '').replace('×', 'x').toLowerCase(),
    };
  });
}

export function compare(original, draft) {
  const source = metrics(original);
  const revision = metrics(draft);
  // Reserve exact matches first, so reordering duplicates never steals a valid pair.
  for (const token of revision) {
    const pair = source.find(item => !item.matched && item.key === token.key && item.unit === token.unit);
    if (pair) pair.matched = token.matched = true;
  }
  for (const token of revision) {
    if (token.matched) continue;
    const pair = source.find(item => !item.matched && !item.changedTo && item.key === token.key);
    if (pair) {
      pair.changedTo = token.text;
      token.changedFrom = pair.text;
    }
  }
  return {source, revision};
}
