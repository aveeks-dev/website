import test from 'node:test';
import assert from 'node:assert/strict';
import {frames,record,decisions,nextPending,audit} from './model.mjs';
test('queue has unique IDs, bounded boxes and increasing confidence',()=>{
  assert.equal(new Set(frames.map(f=>f.id)).size,frames.length);
  frames.forEach(({box:[x,y,w,h],confidence},i)=>{
    assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=1000&&y+h<=800);
    assert.ok(confidence>=(frames[i-1]?.confidence??0)&&confidence<=100);
  });
});
test('bad labels and unsupported corrections fail',()=>{
  assert.throws(()=>record([],frames[0],'Unknown','invalid'));
  assert.throws(()=>record([],frames[0],'Surface patch',' '));
});
test('revision retains old label and exports latest decision',()=>{
  const events=record([],frames[0],'Pothole','');
  const revised=record(events,frames[0],'Surface patch','straight edge');
  const out=audit(revised);
  assert.equal(out.reviewed,1);
  assert.equal(out.frames[0].prediction,'Pothole');
  assert.equal(out.frames[0].decision.label,'Surface patch');
  assert.equal(out.history.length,2);
  assert.equal(out.frames[1].decision,null);
  assert.equal(decisions(events).get('014').action,'approve');
});
test('navigation wraps and stops after full review',()=>{
  const history=frames.slice(1).reduce((h,f)=>record(h,f,f.prediction,''),[]);
  assert.equal(nextPending(history,4),0);
  assert.equal(nextPending(record(history,frames[0],'Pothole',''),4),4);
});
