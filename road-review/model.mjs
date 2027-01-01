export const labels = ['Pothole','Longitudinal crack','Transverse crack','Surface patch','No defect'];
// Coordinates are pixel rectangles in the 1000 × 800 synthetic frame.
export const frames = [
  ['014',180,'Pothole',54,[461,233,282,298],'patch','A straight boundary and a flush interior suggest a repair. Check the corners.'],
  ['019',255,'Longitudinal crack',62,[296,82,190,579],'long','A narrow branching trace follows the direction of travel.'],
  ['023',315,'Pothole',69,[431,346,270,191],'shadow','The dark band continues across the lane marking. Is its edge a change in material?'],
  ['031',435,'Transverse crack',76,[160,232,670,220],'cross','A fissure crosses most of the lane and forks near the right wheel track.'],
  ['040',570,'Pothole',88,[256,241,298,252],'hole','A jagged rim encloses a darker center with exposed aggregate.']
].map(([id,metres,prediction,confidence,box,scene,evidence])=>({id,metres,prediction,confidence,box,scene,evidence}));

export function record(history,frame,label,reason,time=new Date().toISOString()){
  if(!frames.includes(frame)||!labels.includes(label)) throw Error('Unknown frame or label');
  const action=label===frame.prediction?'approve':'correct';
  if(action==='correct'&&!reason.trim()) throw Error('Describe the evidence for this correction.');
  return [...history,{id:frame.id,action,label,reason:reason.trim(),time}];
}
export function decisions(history){
  const latest=new Map();
  for (const event of history) latest.set(event.id,event);
  return latest;
}
export function nextPending(history,current){
  const latest=decisions(history);
  for(let i=1;i<=frames.length;i++){
    const idx=(current+i)%frames.length;
    if(!latest.has(frames[idx].id))return idx;
  }
  return current;
}
export function audit(history){
  const latest=decisions(history);
  return {schema:'road-review/1',synthetic:true,route:'Cedar Loop',framePixels:[1000,800],
    boxFormat:'left, top, width, height in pixels',confidenceUnit:'percent',
    reviewed:latest.size,frames:frames.map(({scene,...frame})=>({...frame,decision:latest.get(frame.id)??null})),history};
}

// Compare parsed JSON to the shape emitted by audit(). Walk only the expected
// keys, so key order doesn't matter and unknown fields can't enter the log.
function matches(expected, actual) {
  if (expected === null || typeof expected !== 'object') return expected === actual;
  if (!actual || typeof actual !== 'object' || Array.isArray(expected) !== Array.isArray(actual)) return false;
  const keys = Object.keys(expected);
  return keys.length === Object.keys(actual).length &&
    keys.every(key => Object.hasOwn(actual,key) && matches(expected[key],actual[key]));
}

export function validateAudit(input) {
  if (input?.schema !== 'road-review/1' || !Array.isArray(input.history))
    throw Error('Choose a Road Review JSON export for Cedar Loop.');
  const log = input.history.map((event,i) => {
    const frame = frames.find(f=>f.id===event?.id);
    if (!frame || !labels.includes(event.label) || typeof event.reason !== 'string' ||
        event.reason.length>400 || typeof event.time !== 'string' ||
        !Number.isFinite(Date.parse(event.time)) || new Date(event.time).toISOString()!==event.time)
      throw Error('Invalid frame, label, note or time at decision '+(i+1)+'.');
    // Re-derive the action and require evidence for a correction.
    return record([],frame,event.label,event.reason,event.time)[0];
  });
  if (!matches(audit(log),input))
    throw Error('The frame data or saved decisions do not match this route and its review history.');
  return log;
}

// A clock alone cannot establish which offline reviewer had the newer copy.
// Only append a per-frame suffix when its entire prefix agrees with this tab.
export function previewImport(local, input) {
  const incoming = validateAudit(input);
  const append = new Set();
  const rows = [];
  for (const {id} of frames) {
    const here = local.filter(event=>event.id===id);
    const file = incoming.filter(event=>event.id===id);
    if (!file.length) continue;
    const shared = Math.min(here.length,file.length);
    const diverged = file.slice(0,shared).some((event,i)=>!matches(here[i],event));
    const status = diverged ? 'conflict' : here.length>file.length ? 'older' :
      here.length===file.length ? 'same' : here.length ? 'extend' : 'new';
    if (!diverged) for (const event of file.slice(shared)) append.add(event);
    rows.push({id,status,local:here,incoming:file});
  }
  // Retain original interleaving between imported frames, including revisions.
  const additions = incoming.filter(event=>append.has(event));
  return {rows,additions};
}
