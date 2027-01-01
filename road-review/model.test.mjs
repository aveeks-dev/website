import test from 'node:test';
import assert from 'node:assert/strict';
import {frames,record,decisions,nextPending,audit,previewImport,validateAudit} from './model.mjs';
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

const step=(history,i,label=frames[i].prediction,n=history.length)=>
  record(history,frames[i],label,label===frames[i].prediction?'':'visible edge',new Date(n*1000).toISOString());
const log=step(step(step([],0),1),0,'Surface patch');

test('round trip restores interleaved revisions and re-import is a no-op',()=>{
  const file=JSON.parse(JSON.stringify(audit(log)));
  const {rows,additions}=previewImport([],file);
  assert.deepEqual(additions,log);
  assert.deepEqual(rows.map(r=>r.status),['new','new']);
  assert.deepEqual(previewImport(additions,file).additions,[]);
  assert.deepEqual(previewImport([],audit([])),{rows:[],additions:[]});
  file.history[0].label='No defect';
  assert.deepEqual(additions,log);
});

test('exact prefixes extend, older histories cannot roll back a correction',()=>{
  const early=log.slice(0,1);
  const next=previewImport(early,audit(log));
  assert.deepEqual(next.rows.map(r=>r.status),['extend','new']);
  assert.deepEqual(early.concat(next.additions),log);
  const older=previewImport(log,audit(early));
  assert.equal(older.rows[0].status,'older');
  assert.equal(older.additions.length,0);
});

test('a divergent branch cannot overwrite local evidence, even with a later clock',()=>{
  const local=step(log.slice(0,1),0,'No defect');
  const incoming=step(step(log.slice(0,1),0,'Surface patch',999),2);
  const before=structuredClone(local);
  const {rows,additions}=previewImport(local,audit(incoming));
  assert.deepEqual(rows.map(r=>r.status),['conflict','new']);
  assert.deepEqual(additions,[incoming.at(-1)]);
  assert.deepEqual(local,before);
  assert.equal(decisions(local.concat(additions)).get('014').label,'No defect');
});

test('same final label alone cannot hide divergent histories',()=>{
  const local=step([],0,'Surface patch',2);
  const {rows,additions}=previewImport(local,audit(log));
  assert.equal(rows[0].status,'conflict');
  assert.deepEqual(additions,[log[1]]);
});

test('reject incomplete, stale or inconsistent audits before merging',()=>{
  for (const corrupt of [
    a=>a.schema='other',a=>a.synthetic=false,a=>a.route='Other',a=>a.frames.pop(),
    a=>a.frames[1].box[0]++,a=>a.frames[0].decision=null,a=>a.reviewed++,
    a=>a.history[0].id='unknown',a=>a.history[0].action='correct',
    a=>a.history[1].time='today',a=>a.history[2].reason=' ',
    a=>a.history[0].reason='a'.repeat(401),a=>a.history[0]=null,
    a=>a.history[0].unexpected=true
  ]) {
    const input=JSON.parse(JSON.stringify(audit(log)));
    corrupt(input);
    assert.throws(()=>validateAudit(input));
  }
  assert.throws(()=>validateAudit(null));
});
