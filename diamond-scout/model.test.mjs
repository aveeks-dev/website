import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,normalize,rank,slate,sweep} from './model.mjs';

test('the default ranking hides a first-place tie at 40% skill',()=>{
  const result=sweep(slate,defaults,0);
  assert.equal(result.nearest.share,.4);
  assert.deepEqual(result.nearest.leaders,['Eli Mercer','Cal Monroe']);
  assert.deepEqual(result.at(.39999).leaders,['Cal Monroe']);
  assert.deepEqual(result.at(.40001).leaders,['Eli Mercer']);
});

test('a leader lasting less than a whole percentage point is retained',()=>{
  const players=[['A',100,0],['B',50.4,50.4],['C',0,100]].map(([name,left,right])=>({name,values:[right,left,0,0]}));
  const {ranges}=sweep(players,[0,1,0,0],0);
  assert.equal(ranges.length,3);
  assert.equal(ranges[1].leaders[0],'B');
  assert(Math.abs(ranges[1].to-ranges[1].from-.008)<1e-10);
});

test('coincident leaders, endpoint ties and a three-way crossover',()=>{
  const players=[['A',90,10],['B',50,50],['C',10,90],['D',90,10],['E',90,0]].map(([name,left,right])=>({name,values:[right,left,0,0]}));
  const {ranges,ties}=sweep(players,[10,90,0,0],0);
  assert.deepEqual(ranges.map(r=>r.leaders),[['A','D'],['C']]);
  assert.deepEqual(ties.map(t=>t.leaders),[['A','D','E'],['A','B','C','D']]);
  assert.equal(sweep(players.slice(0,1),defaults,0).ties.length,0);
});

test('continuous ranges and all scores agree with independent weighted rankings',()=>{
  for (const weights of [defaults,[0,0,0,0],[100,0,0,0],[13,58,2,98],[0,0,0,100],[0,60,40,0]]) {
    for (let factor=0;factor<4;factor++){
      const model=sweep(slate,weights,factor);
      const ratios=weights.map((w,i)=>i===factor?0:w);
      const rest=normalize(ratios.some(Boolean)?ratios:defaults.map((w,i)=>i===factor?0:w));
      assert.equal(model.current,normalize(weights)[factor]);
      for(let k=0;k<=500;k++){
        const x=k/500;
        const direct=rank(slate,rest.map((w,i)=>i===factor?x:w*(1-x)));
        const {leaders,scores}=model.at(x);
        assert.deepEqual(leaders.slice().sort(),direct.filter(p=>Math.abs(p.score-direct[0].score)<1e-9).map(p=>p.name).sort());
        for(const p of direct) assert(Math.abs(scores.find(s=>s.name===p.name).score-p.score)<1e-9);
        const range=model.ranges.find(r=>x>r.from+1e-9 && x<r.to-1e-9);
        if(range) assert.deepEqual(range.leaders,leaders);
      }
    }
  }
});
