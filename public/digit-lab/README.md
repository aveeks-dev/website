# Digit Lab

An interactive forward pass through a model trained by [Neural Net from Scratch](https://github.com/aveeks-dev/neural-net-from-scratch). The browser loads the exported weights and training-set normalization statistics from `model.json`. The example digit is drawn in code and no dataset images are bundled.

To regenerate, check out the training repository, install its pinned requirements, and run the exporter from the training repository root:

```sh
python /absolute/path/to/digit-lab/export_model.py /absolute/path/to/digit-lab/model.json
```

Preview over HTTP. To verify the browser-side forward pass against NumPy, run `node --test model.test.mjs` in this directory.
