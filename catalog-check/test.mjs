import {test} from 'node:test'
import assert from 'node:assert/strict'
import {audit} from './engine.js'
import data from './sample.json' with {type:'json'}
test('sample quarantine',()=>assert.deepEqual(audit(data).report.filter(r=>r.issues.length).map(r=>r.row),[2,3,4,5,6]))
test('cross-feed identity',()=>assert.equal(audit([data[0],data[6]]).products.length,1))
test('cent normalization',()=>assert.equal(audit([data[0]]).products[0].cents,5999))
test('zero stock allowed',()=>assert.equal(audit([data[7]]).products[0].stock,0))
test('ambiguous source holds group',()=>assert.equal(audit([data[0],{...data[0],source:'invalid'}]).products.length,0))
test('fully repaired',()=>{const rows=structuredClone(data);rows[2].price=349;rows[3].qty=2;rows[4].spec=240;rows[5].price=79.99;assert.equal(audit(rows).products.length,6)})
for(const [key,value] of [['price','9.999'],['price','1e3'],['price','0'],['stock',-1],['stock',true],['category','unknown'],['sku',' '],['spec',999999],['title',null]])test('reject '+key+' '+value,()=>assert.equal(audit([{...data[0],[key]:value}]).products.length,0))
test('array required',()=>assert.throws(()=>audit({})))
test('batch limit',()=>assert.throws(()=>audit(Array(1001).fill(null))))
test('malformed rows',()=>assert.equal(audit([null,42,true]).products.length,0))

import {disagreements,draftFrom,preview,dollarsText} from './engine.js'
test('price comparison and conversions work in both directions without touching the input',()=>{
 const original=structuredClone(data)
 const conflicts=disagreements(audit(data).report,2)
 assert.deepEqual(conflicts,[{field:'cents',values:[
  {row:2,source:'erp',key:'cents',value:34900},{row:3,source:'shop',key:'price',value:39900}
 ]}])
 for(const [row,donor,price] of [[2,3,39900],[3,2,34900]]){
  const draft=draftFrom(data,row,donor,'cents')
  if(row===2)assert.equal(draft.cents,39900)
  else assert.equal(draft.price,'349.00')
  const change=preview(data,row,draft)
  assert.deepEqual(change.released,[2,3])
  assert.deepEqual(change.added,['D-27'])
  assert.deepEqual(change.held,[])
  assert.equal(change.after.products.find(p=>p.sku==='D-27').cents,price)
  assert.equal(change.after.products.length,3)
 }
 assert.deepEqual(original,data)
})
test('draft is a single field, retains vendor metadata and can leave other conflicts',()=>{
 const rows=[{...data[0],sourceId:42},{...data[6],qty:0,name:'Other'}]
 assert.deepEqual(disagreements(audit(rows).report,1).map(x=>x.field),['title','stock'])
 const draft=draftFrom(rows,1,2,'stock')
 assert.deepEqual(draft,{...rows[0],stock:0})
 const change=preview(rows,1,draft)
 assert.deepEqual(change.released,[])
 assert.deepEqual(change.after.products,[])
 assert.deepEqual(disagreements(change.after.report,1).map(x=>x.field),['title'])
})
test('moving a row between SKUs can release one group and block another',()=>{
 const change=preview(data,3,{...data[2],sku:'M-01'})
 assert.deepEqual(change.added,['D-27'])
 assert.deepEqual(change.removed,['M-01'])
 assert.deepEqual(change.released,[2])
 assert.deepEqual(change.held,[1,7])
})
test('a ready SKU can change without a change in totals',()=>{
 const change=preview(data,8,{...data[7],qty:1})
 assert.deepEqual(change.changed,['K-96'])
 assert.deepEqual(change.added,[])
 assert.deepEqual(change.removed,[])
})
test('invalid peers, missing values and unknown fields cannot be copied',()=>{
 assert.throws(()=>draftFrom(data,1,2,'title'))
 assert.throws(()=>draftFrom(data,2,3,'sku'))
 assert.throws(()=>draftFrom(data,1,1,'stock'))
 assert.throws(()=>draftFrom([data[0],{...data[6],qty:-1}],1,2,'stock'))
 assert.throws(()=>preview(data,0,{}))
 assert.deepEqual(disagreements(audit([null,null]).report,1),[])
 assert.equal(dollarsText(1),'0.01')
 assert.equal(dollarsText(Number.MAX_SAFE_INTEGER),'90071992547409.91')
})
test('large conflicts keep one report per row without repeating the whole group in every message',()=>{
 const rows=Array.from({length:1000},(_,i)=>({...data[0],price:i+1}))
 const result=audit(rows)
 assert.equal(result.products.length,0)
 assert.equal(result.report.length,1000)
 assert(result.report.every(r=>r.issues.length===1&&r.issues[0].length<100))
 assert.equal(disagreements(result.report,1)[0].values.length,1000)
})
