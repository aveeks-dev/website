import test from 'node:test';
import assert from 'node:assert/strict';
import {teams,distance,solve,greedy,slotRoutes,minimaxTrip} from './solver.mjs';

function bruteForce(matrix, remaining, roundTrip, from=0) {
  if (!remaining.length) return roundTrip ? matrix[from][0] : 0;
  return Math.min(...remaining.map(next =>
    matrix[from][next]+bruteForce(matrix,remaining.filter(stop=>stop!==next),roundTrip,next)));
}
for (const roundTrip of [false,true]) {
  test(`matches exhaustive search for ${roundTrip ? 'return' : 'open'} route`, () => {
    for (let start=0; start<7; start++) {
      const subset = teams.slice(start,start+6);
      const matrix = subset.map(a=>subset.map(b=>distance(a,b)));
      const result = solve(matrix,roundTrip);
      assert(Math.abs(result.cost-bruteForce(matrix,[1,2,3,4,5],roundTrip)) < 1e-8);
      assert(result.cost <= greedy(matrix,roundTrip).cost+1e-8);
      assert.equal(result.path[0],0);
      assert.deepEqual(result.path.slice(1, roundTrip ? -1 : undefined).sort(),[1,2,3,4,5]);
      if (roundTrip) assert.equal(result.path.at(-1),0);
      const distanceFromPath = result.path.slice(1).reduce((sum,next,index)=>sum+matrix[result.path[index]][next],0);
      assert(Math.abs(result.cost-distanceFromPath)<1e-8);
    }
  });
}
test('one stop and full 13-stop fixture', () => {
  const single = [[0,1],[1,0]];
  assert.deepEqual(solve(single,true),{path:[0,1,0],cost:2});
  const full = teams.map(a=>teams.map(b=>distance(a,b)));
  const result = solve(full,true);
  assert.equal(new Set(result.path).size,14);
  assert(result.cost <= greedy(full,true).cost);
});

function exhaustiveSlots(matrix, roundTrip, arena) {
  const costs = Array(matrix.length-1).fill(Infinity);
  function visit(path, left, cost) {
    const last = path.at(-1);
    if (!left.length) {
      const i = path.indexOf(arena)-1;
      costs[i] = Math.min(costs[i],cost+(roundTrip ? matrix[last][0] : 0));
    }
    for (const next of left)
      visit([...path,next],left.filter(i=>i!==next),cost+matrix[last][next]);
  }
  visit([0],costs.map((_,i)=>i+1),0);
  return costs;
}

for (const roundTrip of [true,false]) {
  test('every fixed visit matches exhaustive search, return='+roundTrip, () => {
    for (let n=1; n<=7; n++) {
      // Directed distances also catch reversed edges in the prefix search.
      const matrix = Array.from({length:n+1},(_,a)=>
        Array.from({length:n+1},(_,b)=>a===b?0:1+(23*a+13*b+a*b)%31));
      for (let arena=1; arena<=n; arena++) {
        const slots = slotRoutes(matrix,roundTrip,arena);
        assert.deepEqual(slots.map(s=>s.cost),exhaustiveSlots(matrix,roundTrip,arena));
        for (const [i,result] of slots.entries()) {
          const baseline = greedy(matrix,roundTrip,arena,i+1);
          assert(result.cost<=baseline.cost);
          for (const {path,cost} of [result,baseline]) {
            assert.equal(path[i+1],arena);
            assert.equal(path[0],0);
            assert.equal(path.length,n+1+Number(roundTrip));
            if (roundTrip) assert.equal(path.at(-1),0);
            assert.equal(new Set(path.slice(0,n+1)).size,n+1);
            assert.equal(path.slice(1).reduce((total,next,j)=>total+matrix[path[j]][next],0),cost);
          }
        }
      }
    }
  });
}

test('all thirteen stops, a symmetric round trip and invalid pins', () => {
  const matrix = teams.map(a=>teams.map(b=>distance(a,b)));
  const routes = slotRoutes(matrix,true,3);
  assert.equal(routes.length,13);
  assert(Math.abs(Math.min(...routes.map(x=>x.cost))-solve(matrix,true).cost)<1e-7);
  routes.forEach((route,i)=>assert(Math.abs(route.cost-routes[12-i].cost)<1e-7));
  assert.throws(()=>slotRoutes(matrix,true,0),RangeError);
  assert.throws(()=>greedy(matrix,true,1,14),RangeError);
});

for (const roundTrip of [false,true]) {
  test('minimizes peak then total for directed trips, return='+roundTrip, () => {
    for (let n=1; n<=7; n++) {
      const m = Array.from({length:n+1},(_,a)=>
        Array.from({length:n+1},(_,b)=>a===b?0:1+(23*a+13*b+a*b)%11));
      const expected = Array.from({length:n+1},()=>Array(n+1));
      function visit(path,left) {
        if (left.length) {
          for (const v of left) visit([...path,v],left.filter(i=>i!==v));
          return;
        }
        const trip = roundTrip ? [...path,0] : path;
        const legs = trip.slice(1).map((v,i)=>m[trip[i]][v]);
        const peak = Math.max(...legs), cost = legs.reduce((a,b)=>a+b,0);
        for (const [i,v] of path.entries()) {
          const prev = expected[v][i];
          if (!prev || peak<prev.peak || (peak===prev.peak && cost<prev.cost)) expected[v][i]={peak,cost};
        }
      }
      visit([0],m.slice(1).map((_,i)=>i+1));
      for (let arena=1;arena<=n;arena++) for(let slot=0;slot<=n;slot++) {
        const {peak,cost,path}=minimaxTrip(m,roundTrip,arena,slot);
        assert.deepEqual({peak,cost},expected[slot?arena:0][slot]);
        if (slot) assert.equal(path[slot],arena);
        const legs=path.slice(1).map((v,i)=>m[path[i]][v]);
        assert.equal(Math.max(...legs),peak);
        assert.equal(legs.reduce((x,y)=>x+y,0),cost);
        assert.equal(new Set(path).size,n+1);
      }
    }
  });
}
test('minimax supports the full field and validates locked positions',()=>{
  const m=teams.map(a=>teams.map(b=>distance(a,b)));
  const result=minimaxTrip(m,true,5,10);
  assert.equal(result.path[10],5);
  assert.equal(result.path.length,15);
  assert.throws(()=>minimaxTrip(m,false,5,14),RangeError);
});
