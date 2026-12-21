# Trace Diff

[Compare two synthetic runs in the browser](https://aveeks-dev.github.io/website/trace-diff/). The CLI adds an automated regression check for simulated telemetry. Both tools run locally and use the same in-order matching algorithm.

### Reproduce the checks

Run from this directory with Node.js 20 or newer. No packages are needed.

```sh
node --test test.mjs check.test.mjs
node check.mjs reference.csv run.csv 1 1
node check.mjs reference.csv run.csv 0 1
node check.mjs reference.csv reference.csv 0 10
```

The first comparison passes. The second catches a changed reading at 20 ms. The third compares a file with itself and fails because the clock window allows more than one candidate per reading. This prevents a green test from hiding an ambiguous pairing. The browser displays the greedy result for inspection.

The final two arguments are the absolute value tolerance and the clock window in milliseconds. Both include their endpoints. Exit 0 means all pairs match unambiguously. Exit 1 means review the JSON report. Exit 2 means the input or configuration was invalid.

Use a shared time origin, one numeric signal per CSV, and increasing timestamps under the header `ms,value`. The sample is fictional. This checks recorded values only. It cannot determine why readings changed or validate a physical robot's behavior.
