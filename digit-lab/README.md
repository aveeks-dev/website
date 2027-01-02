# Digit Lab

[Open image 899](https://aveeks-dev.github.io/website/digit-lab/#case=899&group=1) and compare the votes with the nearest-centroid prediction. The browser runs the seed 0 network locally. The other votes describe the original image only. The pixel experiment tries each of the 64 toggles independently and applies the one that most increases the labeled digit’s softmax score. This is a local sensitivity check, not a guarantee the digit will be recognized.

## Reproduce

From the root of [Neural Net from Scratch](https://github.com/aveeks-dev/neural-net-from-scratch), install its requirements and set LAB to the absolute path of this directory.

```sh
python compare_runs.py "$LAB/cases.json"
python "$LAB/export_model.py" "$LAB/model.json"
cd "$LAB"
node --test model.test.mjs
python -m http.server 8080
```

The tests compare browser predictions with the Python export for all 360 held-out images. Both implementations ignore pixels with zero training variance.

Images selected and converted to JSON from [Optical Recognition of Handwritten Digits](https://doi.org/10.24432/C50P49) by E. Alpaydin and C. Kaynak via scikit-learn, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Compare the same images

[Inspect the baseline’s wins](https://aveeks-dev.github.io/website/digit-lab/#case=899&group=5). Seed 0 correctly identifies 30 images the baseline misses and misses 3 the baseline gets right. Both get 321 right and both miss 6. These four groups partition the same 360 originals. Each button opens its images. Changing seeds keeps the current image and any pixel edits in place, while the paired outcome follows the original image. Live edits always run through seed 0.
