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
