const tokenPattern = /[$€£]?[-+−]?\d+(?:,\d{3})*(?:\.\d+)?(?:[kKmMbB](?![A-Za-z])|\s?[%×]|[xX](?![A-Za-z]))?\+?/g;

export function metrics(text) {
  return [...text.matchAll(tokenPattern)].map(match => ({
    text: match[0], start: match.index,
    key: match[0].replaceAll(',', '').replace(/\s/g, '').replace('×', 'x').toLowerCase(),
  }));
}

export function compare(original, draft) {
  const source = metrics(original).map(token => ({...token, matched:false}));
  const revision = metrics(draft).map(token => {
    const counterpart = source.find(candidate => !candidate.matched && candidate.key === token.key);
    if (counterpart) counterpart.matched = true;
    return {...token, matched:!!counterpart};
  });
  return { source, revision };
}
