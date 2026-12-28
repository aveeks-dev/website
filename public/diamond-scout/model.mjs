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
  })).sort((a,b) => b.score - a.score || a.name.localeCompare(b.name));
}

export function stress(pitchers, weights, factor) {
  const otherWeights = weights.map((weight,index) => index === factor ? 0 : weight);
  const shares = normalize(otherWeights.some(Boolean) ? otherWeights : otherWeights.map((_,index) => index === factor ? 0 : defaults[index]));
  const ranges = [];
  for (let share=0; share<=100; share++) {
    const scenario = shares.map((weight,index) => index === factor ? share : weight * (100-share));
    const leader = rank(pitchers,scenario)[0].name;
    const last = ranges.at(-1);
    if (last?.leader === leader) last.to = share;
    else ranges.push({ from:share, to:share, leader });
  }
  return ranges;
}
