export const teams = [
  ['Detroit', 'DET', 42.341,-83.055], ['Toronto', 'TOR',43.643,-79.379],
  ['Boston','BOS',42.366,-71.062],['New York','NYK',40.751,-73.994],
  ['Philadelphia','PHI',39.901,-75.172],['Washington','WAS',38.898,-77.021],
  ['Cleveland','CLE',41.497,-81.688],['Chicago','CHI',41.881,-87.674],
  ['Milwaukee','MIL',43.045,-87.918],['Indianapolis','IND',39.764,-86.156],
  ['Atlanta','ATL',33.757,-84.396],['Orlando','ORL',28.539,-81.384],
  ['Miami','MIA',25.781,-80.188],['Charlotte','CHA',35.225,-80.839]
].map(([name,code,lat,lon]) => ({name,code,lat,lon}));

export function distance(a,b) {
  const radians = degrees => degrees * Math.PI / 180;
  const h = Math.sin(radians(b.lat-a.lat)/2)**2 +
    Math.cos(radians(a.lat))*Math.cos(radians(b.lat))*Math.sin(radians(b.lon-a.lon)/2)**2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1,h)));
}

export function solve(matrix, roundTrip) {
  const stops = matrix.length - 1;
  if (stops < 1 || stops > 13) throw new RangeError('Choose 1–13 destinations');
  const full = (1 << stops) - 1;
  const costs = new Float64Array((full + 1) * stops).fill(Infinity);
  const predecessor = new Int8Array(costs.length).fill(-1);
  for (let end = 0; end < stops; end++) costs[(1 << end) * stops + end] = matrix[0][end+1];
  for (let mask = 1; mask <= full; mask++) {
    for (let end = 0; end < stops; end++) {
      if (!(mask & (1 << end))) continue;
      const previousMask = mask ^ (1 << end);
      for (let previous = 0; previous < stops; previous++) {
        if (!(previousMask & (1 << previous))) continue;
        const candidate = costs[previousMask * stops + previous] + matrix[previous+1][end+1];
        const index = mask * stops + end;
        if (candidate < costs[index]) {
          costs[index] = candidate;
          predecessor[index] = previous;
        }
      }
    }
  }
  let bestCost = Infinity;
  let end = -1;
  for (let index = 0; index < stops; index++) {
    const cost = costs[full * stops + index] + (roundTrip ? matrix[index+1][0] : 0);
    if (cost < bestCost) {
      bestCost = cost;
      end = index;
    }
  }
  const path = [];
  for (let mask = full; end >= 0;) {
    path.push(end+1);
    const previous = predecessor[mask * stops + end];
    mask ^= 1 << end;
    end = previous;
  }
  path.push(0);
  path.reverse();
  if (roundTrip) path.push(0);
  return {path,cost:bestCost};
}

export function greedy(matrix, roundTrip) {
  const remaining = new Set(matrix.slice(1).map((_,index) => index+1));
  const path = [0];
  let cost = 0;
  while (remaining.size) {
    const last = path.at(-1);
    let nearest = -1;
    for (const next of remaining) {
      if (nearest < 0 || matrix[last][next] < matrix[last][nearest]) nearest = next;
    }
    cost += matrix[last][nearest];
    path.push(nearest);
    remaining.delete(nearest);
  }
  if (roundTrip) {
    cost += matrix[path.at(-1)][0];
    path.push(0);
  }
  return {path,cost};
}
