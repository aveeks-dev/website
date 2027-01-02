# Aveek Sarkar

[Portfolio](https://aveeks-dev.github.io/website/) · [Engineering notes](https://aveeks-dev.github.io/website/#engineering)

Three interactive project previews built with HTML, CSS and JavaScript. Run `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000).

## Share a selection

Open [All projects](https://aveeks-dev.github.io/website/#projects), filter by topic or technology, then choose **Copy results link**. The fragment contains only matching project IDs. It excludes search text and unrelated URL parameters. [Try the four sports demos](https://aveeks-dev.github.io/website/#projects=shot-signal,road-game,replay-review,diamondscout).

Each catalog article needs a stable ID. Mark interactive links with `data-demo`. Optional `data-topic` and `data-alias` values support cross-category discovery and search.

## Reproduce the Burrow page map

[Compare 49 and 50 members](https://aveeks-dev.github.io/website/?members=50#database). The preview uses measurements from [Burrow d945d64](https://github.com/aveeks-dev/burrow/tree/d945d640df838a0a113e5ec3d62a18c0b6e73a65/web). From this portfolio directory, run the following with Node 24 and a checkout of that revision.

```sh
node scripts/burrow-preview.mjs /path/to/burrow/web
```

The script runs both plans for every prefix through 50 and four larger ranges. It checks the first crossover and prints the sample array used by `site.js`. Each cell is one table leaf in loan ID order. The two highlighted leaves cover loan IDs 5923–5980 and 21162–21218. The index plan also reads four table branch pages and 17 index pages at both 49 and 50 members. Counts measure distinct pages touched on this fixture. They do not measure elapsed time.
