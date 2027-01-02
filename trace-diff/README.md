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

The first comparison passes. The second catches a changed reading at 20 ms. The third compares a file with itself and fails because the clock window allows more than one candidate per reading. This prevents a green test from hiding an ambiguous pairing. The browser now shows the same warning, even if all values agree.

The final two arguments are the absolute value tolerance and the clock window in milliseconds. Both include their endpoints. Exit 0 means all pairs match unambiguously. Exit 1 means review the JSON report. Exit 2 means the input or configuration was invalid.

Use a shared time origin, one numeric signal per CSV, and increasing timestamps under the header `ms,value`. The sample is fictional. This checks recorded values only. It cannot determine why readings changed or validate a physical robot's behavior.


### When two alignments disagree

[Try the timing example](https://aveeks-dev.github.io/website/trace-diff/?case=timing). The replay sample at 15 ms can match baseline readings at 10 or 20 ms. Both alignments pair three readings, but only the later pairing reports drift. Neither one tells us which sample was actually dropped.

The first pass pairs the earliest available readings within the window. Choosing a later partner cannot leave more room for subsequent pairs. A second pass from the end gives the latest possible pairs. For each pair number in a maximum-length alignment, both timestamps lie between the two passes. If the passes agree at every position, the maximum alignment is unique even if individual readings have multiple candidates. These passes bound timestamps, not the number of value changes.

Both scans and the local overlap check use linear time and space. Tests enumerate all ordered alignments for 3,844 small cases and exercise 10,000 readings with a wide window. The CLI keeps the earliest counts, flags overlapping candidates and reports the first differing pair under `alternative`. Browser exports include `rows` for the earliest pass, `latest` when it differs, the active view in `displayed`, and the CLI verdict in `report`. No input data goes into the URL.

### Check for gaps in both recordings

[Try a shared gap](https://aveeks-dev.github.io/website/trace-diff/?case=gap). All six readings agree, but neither file contains a reading between 20 and 100 ms. A 10 ms sampling limit flags the 80 ms interval on each side. Clear the limit to check only alignment and values.

The optional fifth CLI argument sets the maximum allowed time between consecutive readings in each trace, in milliseconds. For example, run `node check.mjs reference.csv run.csv 1 1 10`. The limit must be positive. Equal intervals pass. A single reading gives insufficient evidence and triggers review. The JSON field `coverage` lists the longest interval and every gap above the limit per trace. This cannot detect a missing beginning or end without known recording boundaries.

### Decimal boundaries

With a 0.1 ms window, 0.3 and 0.4 ms can pair in either direction. The same inclusive rule applies to value differences and sampling gaps. Comparisons use the decimal representation of each parsed JavaScript number, with integer scaling before subtraction. CSV digits beyond the precision of the initial number conversion cannot be recovered. JSON deltas are rounded to JavaScript numbers after the decision.

If binary rounding alone would introduce a second candidate, the automated check still requests review. The browser explains the warning and the first such overlap carries `roundingOnly: true` when it is the first reported overlap. The extra candidate is excluded from both alignments.
