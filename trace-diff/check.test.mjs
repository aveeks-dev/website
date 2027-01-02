import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const run=(...args)=>spawnSync(process.execPath,['check.mjs',...args],{cwd:fileURLToPath(new URL('.',import.meta.url)),encoding:'utf8'})
const sample=['reference.csv','run.csv']
test('paired with small jitter',()=>assert.equal(run(...sample,'1','1').status,0))
test('changed reading fails with location',()=>{
 const r=run(...sample,'0','1')
 assert.equal(r.status,1)
 assert.equal(JSON.parse(r.stdout).firstDifference.left.t,20)
})
test('ambiguity fails even with same values',()=>{
 const r=run('reference.csv','reference.csv','0','10')
 assert.equal(r.status,1)
 assert.equal(JSON.parse(r.stdout).ambiguousSamples,8)
})
test('invalid limits count as configuration errors',()=>assert.equal(run(...sample,'-1','2').status,2))
test('missing path is a configuration error',()=>assert.equal(run('absent.csv','run.csv','0','0').status,2))

test('the CLI explains local ambiguity even when only one full pairing exists',()=>{
 const {firstOverlap,alternative}=JSON.parse(run('reference.csv','reference.csv','0','10').stdout)
 assert.deepEqual(firstOverlap,{side:'baseline',time:0,partners:[0,10]})
 assert.equal(alternative,null)
})
test('optional spacing limit returns a review verdict even if all values match',()=>{
 const args=[...sample,'1','1']
 assert.equal(run(...args,'10').status,0)
 const failed=run(...args,'9')
 assert.equal(failed.status,1)
 assert.equal(JSON.parse(failed.stdout).coverage.replay.gaps.length,3)
 assert.equal(run(...args,'0').status,2)
})
