// Run with Node 24 and the path to Burrow's web directory.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(process.argv[2]);
const {createIndexExperiment, compareAccess} = await import(pathToFileURL(resolve(root,'index-experiment.js')));
const db = await createIndexExperiment(await readFile(process.argv[3] || resolve(root,'burrow.wasm')));
const samples = [];
let prior;
for (const last of [...Array.from({length:50},(_,i)=>i+1),100,250,500,900]) {
  const {loans,index,scan} = compareAccess(db,1,last);
  assert.equal(scan.pages,436);
  assert.equal(scan.footprint.data,434);
  if (last<50) assert(index.pages<scan.pages);
  if (last===50) assert(index.pages>scan.pages);
  if (![1,5,10,25,49,50,100,250,500,900].includes(last)) continue;
  const {leaves,data,branches,index:tree} = index.footprint;
  const bits = leaves.map(leaf=>Number(leaf.read)).join('');
  assert.equal(bits.length,434);
  assert.equal(data+branches+tree,index.pages);
  if(last===50) {
    const added=leaves.filter((leaf,i)=>leaf.read&&!prior[i].read);
    assert.equal(added.length,2);
    console.error('Additional loan ranges',added);
  }
  prior=leaves;
  const bitmap = bits.padEnd(436,'0').match(/.{4}/g).map(s=>parseInt(s,2).toString(16)).join('');
  samples.push([last,Number(loans),index.pages,branches,tree,bitmap]);
}
console.log('const samples = [\n'+samples.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n];');
