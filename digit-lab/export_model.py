"""Run from the trained network repo: python /path/to/export_model.py model.json."""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
args = parser.parse_args()
sys.path.insert(0, str(Path.cwd()))
from train_digits import train

seed = 0
model, _, _, x_test, y_test = train(seed=seed)
digits = load_digits()
training, _ = train_test_split(
    digits.data, test_size=0.2, random_state=seed, stratify=digits.target
)
mean = training.mean(axis=0)
std = training.std(axis=0)
scale = np.divide(1, std + 1e-8, out=np.zeros_like(std), where=std > 0)
layers = model.layers[::2]
fixture = np.tile([0, 0, 4, 12, 0, 0, 0, 0], 8)
fixture_logits = model.forward(((fixture - mean) * scale).reshape(1, -1))[0]

def rounded(values):
    return np.round(values, 8).tolist()

data = {
    "seed": seed,
    "heldOutAccuracy": float(np.mean(model.predict(x_test) == y_test)),
    "heldOutSize": len(y_test),
    "mean": rounded(mean),
    "scale": rounded(scale),
    "layers": [{"weights": rounded(layer.W.value), "biases": rounded(layer.b.value)} for layer in layers],
    "fixture": {"pixels": fixture.tolist(), "logits": rounded(fixture_logits)},
}
args.output.write_text(json.dumps(data, separators=(",", ":")) + "\n")
