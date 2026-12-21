// Deterministic asphalt texture. Overlay toggles always preserve the scene.
export function draw(canvas,frame,overlay){
  const c=canvas.getContext('2d');
  let seed=Number(frame.id);
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const poly=(points,color,width)=>{
    c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));
    if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  };
  fill('#747472',0,0,1000,800);
  for(let i=0;i<6000;i++){
    const x=random()*1000,y=random()*800;
    fill(random()>.5?'#fff1':'#0001',x,y,random()*18,random()*38);
  }
  for(const x of [256,694]){
    const g=c.createLinearGradient(x-120,0,x+120,0);
    g.addColorStop(0,'transparent');g.addColorStop(.5,'#13151555');g.addColorStop(1,'transparent');
    fill(g,x-120,0,240,800);
  }
  for(const x of [56,913]){
    fill(x===56?'#e8bc55':'#efeede',x,0,32,800);
    for(let i=0;i<800;i++)fill('#64616077',x+random()*32,random()*800,random()*3,random()*9);
  }
  function crack(x,y,dx,dy,n,width){
    const points=[[x,y]];
    for(let i=0;i<n;i++){
      x+=dx+random()*12-6;y+=dy+random()*12-6;
      points.push([x,y]);
      if(i===Math.floor(n*.5)&&width>4)crack(x,y,dx-dy*.65,dy+dx*.65,10,3);
    }
    poly(points,'#494644',width+5);poly(points,'#1b1c1a',width);
  }
  switch(frame.scene){
    case 'patch':
      poly([[477,247],[714,267],[727,512],[488,504],[477,247]],'#292926',16);
      poly([[477,247],[714,267],[727,512],[488,504]],'#414343');
      poly([[489,504],[477,247],[714,267]],'#85877e',3);
      break;
    case 'long':crack(390,108,0,11,45,7);break;
    case 'cross':crack(185,291,11,1,55,7);break;
    case 'shadow':
      c.save();c.filter='blur(9px)';
      poly([[1030,245],[1020,360],[468,522],[435,418]],'#13202bb8');
      poly([[548,467],[477,699]],'#13202b99',16);
      c.restore();break;
    case 'hole':{
      const edge=Array.from({length:90},(_,i)=>{
        const a=i*Math.PI/45,r=.8+random()*.21;
        return [405+Math.cos(a)*137*r,367+Math.sin(a)*115*r];
      });
      poly(edge,'#282927',17);poly(edge,'#918679');
      const g=c.createLinearGradient(0,274,0,462);
      g.addColorStop(0,'#101010');g.addColorStop(1,'#6f6558');
      poly(edge.map(([x,y])=>[405+(x-405)*.92,356+(y-367)*.86]),g);
      for(let i=0;i<460;i++)fill('#aba39266',336+random()*139,361+random()*69,random()*7,random()*5);
    }
  }
  const pixels=c.getImageData(0,0,1000,800);
  for(let i=0;i<pixels.data.length;i+=4){
    const noise=(random()+random()-1)*51;
    for(let k=0;k<3;k++)pixels.data[i+k]+=noise;
  }
  c.putImageData(pixels,0,0);
  if(overlay){
    const [x,y,w,h]=frame.box;
    c.strokeStyle='#ffbd3e';c.lineWidth=4;c.strokeRect(x,y,w,h);
    c.font='bold 23px monospace';
    const label=frame.prediction+' '+frame.confidence+'%';
    fill('#ffbd3e',x-2,y-39,c.measureText(label).width+22,39);
    c.fillStyle='#191d1f';c.fillText(label,x+9,y-12);
  }
}
