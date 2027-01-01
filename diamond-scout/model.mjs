export const defaults = [35,30,20,15];
export const slate = [
  { name:'Eli Mercer', values:[94,54,66,72] },
  { name:'Mateo Cruz', values:[72,91,59,59] },
  { name:'Noah Ellis', values:[69,67,96,63] },
  { name:'Theo Park', values:[75,61,62,94] },
  { name:'Cal Monroe', values:[76,73,75,74] }
];

export function normalize(weights) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return total ? weights.map(weight => weight / total) : defaults.map(weight => weight / 100);
}

export function rank(pitchers, weights) {
  const shares = normalize(weights);
  return pitchers.map(pitcher => ({
    ...pitcher, score: pitcher.values.reduce((sum, value, factor) => sum + value * shares[factor], 0)
  })).sort((a,b) => Math.abs(b.score-a.score) < 1e-10 ? a.name.localeCompare(b.name) : b.score-a.score);
}

// Scores are affine in the selected factor's share. Intersect the half
// intervals where each line beats every rival to find its winning range.
// A zero-width range is a tie at a single point, not a winning interval.
const epsilon = 1e-10;
export function sweep(pitchers, weights, factor) {
  const rest = weights.map((weight,i)=>i===factor?0:weight);
  const fallback = !rest.some(Boolean);
  const ratios = normalize(fallback ? defaults.map((w,i)=>i===factor?0:w) : rest);
  const lines = pitchers.map(({name,values})=>({
    name,
    left:values.reduce((sum,value,i)=>sum+value*ratios[i],0),
    right:values[factor]
  }));
  const endpoints = [0,1];
  for (const line of lines) {
    let low=0, high=1;
    for (const rival of lines) {
      const start=line.left-rival.left;
      const end=line.right-rival.right;
      if (start < -epsilon && end < -epsilon) { low=1; high=0; break; }
      if (start < -epsilon) low=Math.max(low,start/(start-end));
      if (end < -epsilon) high=Math.min(high,start/(start-end));
    }
    if (low<=high+epsilon) endpoints.push(Math.max(0,low),Math.min(1,high));
  }
  const points=endpoints.sort((a,b)=>a-b).filter((x,i,all)=>!i||x-all[i-1]>epsilon);
  const at=share=>{
    const scores=lines.map(({name,left,right})=>({name,score:left*(1-share)+right*share}));
    const score=Math.max(...scores.map(p=>p.score));
    const leaders=scores.filter(p=>score-p.score<epsilon).map(p=>p.name);
    return {share,score,leaders,scores};
  };
  const ranges=points.slice(1).map((to,i)=>({
    from:points[i],to,leaders:at((points[i]+to)/2).leaders
  }));
  const ties=points.map(at).filter(({leaders,share})=>{
    if (leaders.length<2) return false;
    // Identical lines can share an entire range. Only mark actual transitions.
    return ranges.some(r=>(r.from===share||r.to===share)&&r.leaders.length!==leaders.length);
  });
  const current=normalize(weights)[factor];
  const nearest=ties.slice().sort((a,b)=>Math.abs(a.share-current)-Math.abs(b.share-current))[0];
  return {at,lines,ranges,ties,current,nearest,fallback};
}
