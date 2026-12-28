import cases from "./cases.js";

const byId = id => document.getElementById(id);
const edits = byId("edits");
const order = byId("order");
const table = byId("deliveries");
const replay = byId("replay");
const groups = [
  ["Different from Tandem", false],
  ["Matched Tandem", true],
];

for (const [label, matches] of groups) {
  const group = document.createElement("optgroup");
  const items = cases.filter(item => (item.naive === item.stable) === matches);
  group.label = label + " (" + items.length + ")";
  for (const item of items) group.append(new Option(item.edits.join(" / "), item.key));
  edits.append(group);
}

for (const [i, rows] of cases[0].orders.entries()) {
  order.add(new Option(rows.map(row => row[0]).join(" → "), i));
}

table.tHead.rows[0].cells[0].textContent = "Author & edit";
table.tHead.rows[0].cells[2].textContent = "Tandem";
table.caption.textContent = "After each delivery, starting from abcde";

function update() {
  const item = cases.find(item => item.key === edits.value);
  const rows = item.orders[order.selectedIndex];
  const body = table.tBodies[0];
  body.replaceChildren();
  const shifted = [];
  for (const [author, intention, effect, naive, stable] of rows) {
    const row = body.insertRow();
    const head = document.createElement("th");
    head.scope = "row";
    head.textContent = author;
    const sub = document.createElement("small");
    sub.textContent = intention;
    head.append(sub);
    row.append(head);
    const cell = row.insertCell();
    cell.textContent = naive;
    const actual = document.createElement("small");
    const deleting = intention.startsWith("Delete ");
    actual.textContent = effect === "No change" ? effect
      : deleting ? "Deleted " + effect.slice(1) : "Added " + effect.slice(1);
    if (deleting && effect.startsWith("−") && effect.slice(1) !== intention.slice(7)) {
      actual.className = "shifted";
      shifted.push(author + "’s edit removed " + effect.slice(1) + " instead of " + intention.slice(7));
    }
    cell.append(actual);
    row.insertCell().textContent = stable;
  }

  const missing = [...item.stable].filter(ch => !item.naive.includes(ch));
  const outcome = missing.length
    ? "All six orders lose " + missing.join(" and ") + " by position. Tandem keeps " + (missing.length > 1 ? "both letters." : "that letter.")
    : "All six orders match Tandem’s final text.";
  byId("explanation").textContent = (shifted.length ? shifted.join(". ") + ". " : "") + outcome;
  replay.hash = "orders/custom/3/" + item.key;
  replay.textContent = "Replay all six orders in Tandem ↗";
}

function restore() {
  const query = new URLSearchParams(location.search);
  const key = query.get("edits");
  const sequence = query.get("order");
  edits.value = cases.some(item => item.key === key) ? key : "1-1-1";
  order.value = /^[0-5]$/.test(sequence) ? sequence : "0";
  update();
}

edits.onchange = order.onchange = () => {
  update();
  const url = new URL(location.href);
  url.searchParams.set("edits", edits.value);
  url.searchParams.set("order", order.value);
  url.hash = "orders";
  history.replaceState(null, "", url);
};
window.addEventListener("pageshow", restore);
restore();
byId("controls").hidden = byId("provenance").hidden = false;
