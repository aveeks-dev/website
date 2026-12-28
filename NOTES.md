# Notes for Aveek

Branch `redesign`. The live site and `main` are unchanged.

## See it

    cd ~/projects/portfolio-next && npm install && npm run build && npm run preview

Then open http://localhost:4390/website/

## Going live (in this order)

`main` is currently served as raw files. This version has to be built first, so merging before step 1 would break the live site.

1. GitHub > website repo > Settings > Pages > Source: choose **GitHub Actions**. The current site stays up.
2. Merge `redesign` into `main`. `.github/workflows/pages.yml` tests, builds and deploys it. That workflow has never run yet.
3. Tell Codex the old pages moved into `public/`. Edits to the old top-level paths will no longer show up.

## Decisions

- The site opens unplugged, with no introduction. Plugging it in turns the room on; the robot does it after about 15 seconds. It happens once per browser session, and is skipped for reduced motion and for links straight to a project.
- Each panel is an object from the desk: guestbook, patch bay, ticket, clipboard.
- The bench features Burrow, Tandem, Termtrail and Noted, plus a toy rink for the sports analytics work. The rest is in `/archive/`.
- All old addresses still work, including links like `#projects`.
- Burrow, Tandem and Termtrail run code copied from their repos. The versions are frozen, so later fixes there need copying again.
- The guestbook is saved only in the visitor's own browser. The disk and the power cut are simulated.
- Termtrail and Tandem code was last synced early on December 27.
- The Noted lecture is written for the demo, and labeled as a sample.
- No resume link: the PDF shows a phone number.

- The bookshelf opens `/attention/`, a corkboard where visitors take apart the small transformer from neural-net-from-scratch. Its weights are exported by `scripts/export-transformer.py`, and a test compares the browser version with NumPy.
- `main` was merged in on the evening of December 27. Codex's newer project pages are kept, now under `public/`. Its changes to the old homepage are not.

## Checked

- 22 browser tests in Chromium, 6 unit tests. GitHub also runs them all, 3D bench included, in Firefox and WebKit (Safari's engine) on every pull request.
- 60 frames per second at full quality on this Mac.

## Not checked

- A real phone, or the actual Safari app.
- The deploy workflow.
- The Devpost link refused an automated check (403), so click it once.

## Questions

- Is a resume without the phone number OK to publish?
- Anything on the quick page you would say differently? The voice is a guess from your resume and the old site.
