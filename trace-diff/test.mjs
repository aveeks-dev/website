import test from 'node:test'
import assert from 'node:assert/strict'
import {parse,compare,inspect} from './core.mjs'
const a=parse('ms,value\n0,1\n10,2\n20,3')
test('boundaries included',()=>assert.equal(compare(a,[{t:2,v:2}],1,2)[0].status,'match'))
test('one sample cannot match twice',()=>assert.deepEqual(compare(a,a.slice(1),0,1).map(r=>r.status),['missing','match','match']))
test('recover after insertion',()=>assert.equal(compare(a.slice(1),a,0,1)[0].status,'extra'))
test('signed drift',()=>assert.equal(compare(a,[{t:0,v:-2}],1,0)[0].delta,-3))
test('malformed and unsorted data',()=>{for(let s of ['0,','0,1\n0,2','-1,2','1,NaN','1,2,3'])assert.throws(()=>parse('ms,value\n'+s))})
test('negative threshold',()=>assert.throws(()=>compare(a,a,-1,0)))

test('local ambiguity can still have a unique maximum alignment',()=>{
 const {report,latest}=inspect(a,a,0,10)
 assert.equal(report.pass,false)
 assert.equal(report.ambiguousSamples,6)
 assert.deepEqual(report.firstOverlap,{side:'baseline',time:0,partners:[0,10]})
 assert.equal(report.alternative,null)
 assert.equal(latest,undefined)
})

test('two equally long alignments disagree on drift',()=>{
 const {report,latest}=inspect(a,[{t:0,v:1},{t:15,v:2}],0,5)
 assert.equal(report.alternative.pair,2)
 assert.equal(report.alternative.earliest.left.t,10)
 assert.equal(report.alternative.latest.left.t,20)
 assert.equal(report.counts.drift,0)
 assert.deepEqual(report.alternative.counts,{match:1,missing:1,extra:0,drift:1})
 assert.equal(latest.at(-1).delta,-1)
})

test('both passes bound every maximum pairing on short traces',()=>{
 const samples=Array.from({length:5},(_,t)=>({t,v:t}))
 const subsets=Array.from({length:31},(_,i)=>samples.filter(({t})=>(i+1)&(1<<t)))
 for(const left of subsets)for(const right of subsets)for(const window of [0,1,2,4]){
  let longest=0,solutions=[]
  function visit(i,j,pairs){
   if(pairs.length>longest){longest=pairs.length;solutions=[]}
   if(pairs.length===longest)solutions.push(pairs)
   for(let l=i;l<left.length;l++)for(let r=j;r<right.length;r++){
    if(Math.abs(left[l].t-right[r].t)<=window)visit(l+1,r+1,[...pairs,[left[l].t,right[r].t]])
   }
  }
  visit(0,0,[])
  const {rows,report,latest}=inspect(left,right,0,window)
  const pairs=rs=>rs.filter(r=>r.left&&r.right).map(r=>[r.left.t,r.right.t])
  const first=pairs(rows),last=pairs(latest??rows)
  assert.equal(first.length,longest)
  assert.equal(last.length,longest)
  assert.equal(!!report.alternative,solutions.length>1)
  for(const solution of solutions)solution.forEach((pair,k)=>pair.forEach((t,d)=>{
   assert(first[k][d]<=t && last[k][d]>=t)
  }))
  const flagged=(x,y)=>x.filter(p=>y.filter(q=>Math.abs(p.t-q.t)<=window).length>1).length
  assert.equal(report.ambiguousSamples,flagged(left,right)+flagged(right,left))
 }
})

test('wide windows at the 10,000-row limit do not enumerate candidate pairs',()=>{
 const full=Array.from({length:10000},(_,t)=>({t,v:t}))
 const {report}=inspect(full,full.slice(1),0,10000)
 assert.equal(report.ambiguousSamples,19999)
 assert.equal(report.counts.drift,9999)
 assert.equal(report.alternative.counts.drift,0)
})

test('rounding at a decimal clock boundary keeps the CLI warning',()=>{
 const a=[{t:0.1,v:0},{t:0.30000000000000004,v:0}]
 const {report}=inspect(a,a,0,0.2)
 assert.equal(report.pass,false)
 assert(report.ambiguousSamples>0)
})

test('identical traces can still share an 80 ms gap',()=>{
 const sparse=parse('ms,value\n0,1\n10,2\n90,3\n100,4')
 assert.equal(inspect(sparse,sparse,0,0).report.pass,true)
 const {report}=inspect(sparse,sparse,0,0,10)
 assert.equal(report.pass,false)
 assert.equal(report.counts.match,4)
 for(const side of ['baseline','replay'])assert.deepEqual(report.coverage[side].gaps,[{from:10,to:90,duration:80}])
})

test('coverage is independent of pairing and needs two readings per trace',()=>{
 const one=a.slice(0,1)
 assert.equal(inspect(one,one,0,0,10).report.pass,false)
 const {report}=inspect(a,[a[0],a[2]],0,0,10)
 assert.equal(report.coverage.baseline.pass,true)
 assert.equal(report.coverage.replay.pass,false)
 assert.equal(report.counts.missing,1)
 assert.equal(inspect(a,a,0,10,10).report.pass,false)
 for(const limit of [NaN,0,-1,Infinity])assert.throws(()=>inspect(a,a,0,0,limit))
})

test('inclusive interval checks work with decimal and scientific timestamps',()=>{
 for(const [start,end,limit] of [[0.3,0.4,0.1],[1e-7,3e-7,2e-7],[9999999999.99,1e10,0.01]]){
  const trace=[{t:start,v:2},{t:end,v:3}]
  assert.equal(inspect(trace,trace,0,0,limit).report.pass,true)
  assert.equal(inspect(trace,trace,0,0,limit/2).report.pass,false)
 }
})

test('large reports retain every over-limit interval',()=>{
 const full=Array.from({length:10000},(_,t)=>({t,v:0}))
 const {coverage}=inspect(full,full,0,0,0.5).report
 assert.equal(coverage.replay.gaps.length,9999)
})

test('inclusive decimal clock and signed value thresholds are symmetric',()=>{
 for(const [x,y,limit] of [[0.3,0.4,0.1],[1e-7,3e-7,2e-7],[99999999.99,100000000,0.01]]){
  for(const sign of [-1,1])for(const [left,right] of [[x,y],[y,x]]){
   const {rows,report}=inspect([{t:left,v:sign*left}],[{t:right,v:sign*right}],limit,limit)
   assert.equal(report.pass,true)
   assert.equal(rows[0].delta,sign*(right>left?limit:-limit))
  }
 }
})

test('no epsilon hides deviations on either side of zero',()=>{
 const a=[{t:0,v:-1e-20}],b=[{t:0,v:0.1}]
 assert.equal(inspect(a,b,0.1,0).report.counts.drift,1)
 assert.equal(inspect(b,a,0.1,0).report.counts.drift,1)
 const outside=inspect([{t:0.3,v:0}],[{t:0.4000000000000001,v:0}],0,0.1)
 assert.equal(outside.report.counts.missing,1)
})

test('two decimal endpoints are valid partners in opposite passes',()=>{
 const {report,rows,latest}=inspect([{t:0.3,v:0.3},{t:0.5,v:0.5}],[{t:0.4,v:0.4}],0.1,0.1)
 assert.equal(report.ambiguousSamples,1)
 assert.equal(rows[0].delta,0.1)
 assert.equal(latest[1].delta,-0.1)
 assert.equal(report.alternative.counts.match,1)
})

test('a binary-only overlap is labeled separately from an actual pairing',()=>{
 const data=[{t:0.1,v:0},{t:0.30000000000000004,v:0}]
 const {report}=inspect(data,data,0,0.2)
 assert.equal(report.firstOverlap.roundingOnly,true)
 assert.equal(report.alternative,null)
})

test('decimal alignments reproduce integer tick decisions on all short traces',()=>{
 const samples=Array.from({length:5},(_,i)=>({t:i+2,v:i-3}))
 const subsets=Array.from({length:31},(_,i)=>samples.filter((_,k)=>(i+1)&(1<<k)))
 const scaled=rows=>rows.map(({t,v})=>({t:t/10,v:v/10}))
 for(const a of subsets)for(const b of subsets)for(const window of [0,1,2,4]){
  const ticks=inspect(a,b,1,window)
  const seconds=inspect(scaled(a),scaled(b),0.1,window/10)
  const signature=(rows,m)=>rows.map(r=>[r.status,r.left?r.left.t*m:null,r.right?r.right.t*m:null])
  for(const key of ['rows','latest']){
   assert.deepEqual(signature(seconds[key]??[],10),signature(ticks[key]??[],1))
  }
 }
})
