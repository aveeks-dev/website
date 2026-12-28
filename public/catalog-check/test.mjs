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
