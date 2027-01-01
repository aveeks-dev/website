# Matchup Lab

[Inspect the crossover](https://aveeks-dev.github.io/website/diamond-scout/#breakpoints). The five starters and all component values are fictional. This standalone browser experiment illustrates a weighted ranking. It does not predict MLB outcomes.

With the default weights, Cal Monroe leads. Select **Tie at 40.00%** and move the preview slider one step in either direction. Cal leads below the skill threshold and Eli Mercer above it. Previewing a scenario leaves the original rankings intact.

## How the chart works

For a chosen factor share x, each score is (1 − x) times the weighted mean of the other factors plus x times the selected factor’s score. The other factors keep their relative proportions. When those weights are all zero, their default proportions apply.

For each starter, intersect the ranges where that starter scores at least as high as each rival. This yields the interval where the starter leads, including ties. A starter can tie at just one point. Identical lines can share an interval. Only intersections at the top of the ranking appear as tie buttons. The calculation uses floating-point values, with a tolerance of 1e-10 for ties. Displayed percentages are rounded.

Run `node --test model.test.mjs` to check narrow intervals, multi-way ties, zero weights and direct rankings at 12,024 combinations of weights, factors and shares.
