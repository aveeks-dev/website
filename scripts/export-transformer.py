"""Train the repeat-copying transformer and save it for the browser page.

    python scripts/export-transformer.py path/to/neural-net-from-scratch

Weights are stored as 16-bit integers with one scale per matrix. Also writes a
few lines with the NumPy model's own output, so the tests can compare engines.
"""
import json, sys
from pathlib import Path
import numpy as np

sys.path.insert(0, sys.argv[1])
from induction import LENGTH, VOCAB, accuracy, attention_layers, batch, edit_layer_zero, train  # noqa: E402

out = Path(__file__).resolve().parent.parent / "src" / "transformer"
model, _ = train(2, 4, 64, 600, 0)
fresh = batch(np.random.default_rng(20_000), 1000)
shapes, blob = [], b""
for p in model.parameters():
    scale = float(np.abs(p.value).max() / 32767)
    q = np.round(p.value / scale)
    p.value[...] = q * scale  # so the reference output matches what ships
    shapes.append({"shape": list(p.value.shape), "scale": scale})
    blob += q.astype("<i2").tobytes()
(out / "weights.bin").write_bytes(blob)
(out / "weights.json").write_text(json.dumps({"vocab": VOCAB, "length": LENGTH, "dim": 64, "heads": 4, "tensors": shapes}))
ids, _ = batch(np.random.default_rng(5), 3)
logits = model(ids[:, :-1])
patterns = [a.pattern[:, :, -1].round(6).tolist() for a in attention_layers(model)]
fixture = {"ids": ids[:, :-1].tolist(), "logits": logits[:, -1].round(5).tolist(), "lastRow": patterns}
(out.parent.parent / "tests" / "unit" / "transformer.json").write_text(json.dumps(fixture))
print("accuracy after rounding", accuracy(model, *fresh), "bytes", len(blob), edit_layer_zero(model, *fresh))
