# Aveek's workbench

My portfolio, as a 3D workbench at midnight. Each project is a machine you can use, and most of them can be broken.

- **Burrow:** sign a guestbook, then pull the plug mid-save. My Rust database (compiled to WebAssembly) recovers what it can.
- **Tandem:** type on three terminals, cut the cables, reconnect. The real merge code sorts it out.
- **Termtrail:** a split-flap board running the real schedule search on eight Winter 2027 courses.
- **Noted:** put on the glasses and search a sample lecture.
- **Rink:** a toy hockey table.

In a hurry? `/quick/` is a plain page with everything important. It is also what visitors without WebGL get.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:4391/website/. `npm test` checks the engines. `npm run build && npm run e2e` checks the site in a browser.

## Where things are

- `src/engines/` is copied from the project repos: [burrow](https://github.com/aveeks-dev/burrow), [tandem](https://github.com/aveeks-dev/tandem), [backpacker](https://github.com/aveeks-dev/backpacker)
- `src/lab/` is the room, modeled in code with Three.js
- `src/stations/` is what happens at each machine
- `public/` holds the older demo pages at their original addresses
