export function classify(model, pixels) {
  if (pixels.length !== 64 || pixels.some(pixel => !Number.isFinite(pixel) || pixel < 0 || pixel > 16)) {
    throw new RangeError('Provide 64 pixel intensities from 0 to 16.');
  }
  let values = pixels.map((pixel, index) => (pixel - model.mean[index]) * model.scale[index]);
  const activations = [];
  for (const [index, layer] of model.layers.entries()) {
    const hidden = index < model.layers.length - 1;
    values = layer.biases.map((bias, unit) => {
      const value = values.reduce((sum, input, feature) => sum + input * layer.weights[feature][unit], bias);
      return hidden ? Math.max(0, value) : value;
    });
    if (hidden) activations.push(values.filter(value => value > 0).length);
  }
  const peak = Math.max(...values);
  const exponents = values.map(value => Math.exp(value - peak));
  const total = exponents.reduce((sum, value) => sum + value, 0);
  return { logits: values, activations, scores: exponents.map(value => value / total) };
}

// Exhaustively try the same toggle available in the editor. Keep ties stable.
export function bestToggle(model, pixels, label) {
  const before = classify(model, pixels).scores[label];
  let best = null;
  const candidate = [...pixels];
  for (let i = 0; i < pixels.length; i++) {
    candidate[i] = pixels[i] ? 0 : 16;
    const scores = classify(model, candidate).scores;
    if (scores[label] > (best?.after ?? before)) {
      best = { index:i, before, after:scores[label], winner:scores.indexOf(Math.max(...scores)) };
    }
    candidate[i] = pixels[i];
  }
  return best;
}

// Pair predictions on the same original images. Keep the rows for inspection.
export function pairedOutcomes(cases, seedIndex) {
  const groups = [[], [], [], []];
  for (const row of cases) {
    const network = row.votes[seedIndex] === row.label;
    const baseline = row.baseline === row.label;
    groups[network ? (baseline ? 2 : 0) : (baseline ? 1 : 3)].push(row);
  }
  return groups;
}
