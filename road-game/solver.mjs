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

export function greedy(matrix, roundTrip, arena, slot) {
  if (slot !== undefined && (!Number.isInteger(slot) || slot < 1 || slot >= matrix.length ||
      !Number.isInteger(arena) || arena < 1 || arena >= matrix.length))
    throw new RangeError('Invalid fixed visit');
  const remaining = new Set(matrix.slice(1).map((_,index) => index+1));
  const path = [0];
  let cost = 0;
  while (remaining.size) {
    const last = path.at(-1);
    let nearest = -1;
    for (const next of remaining) {
      if (slot !== undefined && (path.length === slot) !== (next === arena)) continue;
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

// Split a trip at the featured arena. Walking the prefix backwards ends at
// home. The suffix ends at home only for a round trip. Reuse subproblems
// across all partitions instead of solving a new tour for every visit slot.
export function slotRoutes(matrix, roundTrip, arena) {
  return searchSlots(matrix,roundTrip,arena,false);
}

function searchSlots(matrix, roundTrip, arena, minimizePeak) {
  const combine = minimizePeak ? Math.max : (a,b) => a+b;
  const n = matrix.length - 1;
  if (n < 1 || n > 13 || !Number.isInteger(arena) || arena < 1 || arena > n)
    throw new RangeError('Choose one of 1–13 visiting arenas');
  const others = Array.from({length:n}, (_,i) => i+1).filter(i => i !== arena);
  const full = (1 << others.length) - 1;

  function paths(backward, finishHome) {
    const edge = (a,b) => backward ? matrix[b][a] : matrix[a][b];
    const memo = new Float64Array((full+1)*(n+1)).fill(NaN);
    const pick = new Int8Array(memo.length);
    function cost(mask, here=arena) {
      if (!mask) return finishHome ? edge(here,0) : 0;
      const key = mask*(n+1)+here;
      if (!Number.isNaN(memo[key])) return memo[key];
      let best = Infinity;
      for (let bits=mask; bits; bits &= bits-1) {
        const bit = bits & -bits;
        const next = others[31-Math.clz32(bit)];
        const candidate = combine(edge(here,next),cost(mask^bit,next));
        if (candidate < best) {
          best = candidate;
          pick[key] = next;
        }
      }
      return memo[key] = best;
    }
    function route(mask) {
      const path = [arena];
      while (mask) {
        const next = pick[mask*(n+1)+path.at(-1)];
        path.push(next);
        mask ^= 1 << others.indexOf(next);
      }
      if (finishHome) path.push(0);
      return path;
    }
    return {cost,route};
  }
  const prefix = paths(true,true);
  const suffix = paths(false,roundTrip);
  const slots = Array.from({length:n}, () => ({cost:Infinity}));
  const sizes = new Uint8Array(full+1);
  for (let mask=0; mask<=full; mask++) {
    sizes[mask] = sizes[mask>>1] + (mask&1);
    const slot = slots[sizes[mask]];
    const cost = combine(prefix.cost(mask),suffix.cost(full^mask));
    if (cost < slot.cost) Object.assign(slot,{cost,mask});
  }
  return slots.map(({cost,mask}) => mask === undefined ? null : ({
    cost, path:prefix.route(mask).reverse().concat(suffix.route(full^mask).slice(1))
  }));
}

// First minimize the longest leg. Then minimize the total on the graph
// of allowed edges. A prefix with a higher peak may still be shorter if
// a mandatory leg later in the trip already sets the overall peak.
export function minimaxTrip(matrix, roundTrip, arena, slot=0) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= matrix.length)
    throw new RangeError('Invalid fixed visit');
  const choose = routes => slot ? routes[slot-1] :
    routes.reduce((best,r) => r && (!best || r.cost < best.cost) ? r : best,null);
  const peak = choose(searchSlots(matrix,roundTrip,arena,true)).cost;
  const capped = matrix.map(row => row.map(d => d <= peak ? d : Infinity));
  return {...choose(slotRoutes(capped,roundTrip,arena)),peak};
}
