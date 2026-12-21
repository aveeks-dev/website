import test from 'node:test'
import assert from 'node:assert/strict'
import {parse,compare} from './core.mjs'
const a=parse('ms,value\n0,1\n10,2\n20,3')
test('boundaries included',()=>assert.equal(compare(a,[{t:2,v:2}],1,2)[0].status,'match'))
test('one sample cannot match twice',()=>assert.deepEqual(compare(a,a.slice(1),0,1).map(r=>r.status),['missing','match','match']))
test('recover after insertion',()=>assert.equal(compare(a.slice(1),a,0,1)[0].status,'extra'))
test('signed drift',()=>assert.equal(compare(a,[{t:0,v:-2}],1,0)[0].delta,-3))
test('malformed and unsorted data',()=>{for(let s of ['0,','0,1\n0,2','-1,2','1,NaN','1,2,3'])assert.throws(()=>parse('ms,value\n'+s))})
test('negative threshold',()=>assert.throws(()=>compare(a,a,-1,0)))
