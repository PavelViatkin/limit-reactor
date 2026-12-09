const TAU = Math.PI * 2;
const frac = x => x - Math.floor(x);
const randomAt = n => frac(Math.sin(n * 78.233 + .14) * 43758.5453);
function emissionSprite(cold){
  const c=document.createElement('canvas');c.width=c.height=48;
  const g=c.getContext('2d'), fade=g.createRadialGradient(24,24,0,24,24,24);
  fade.addColorStop(0,cold?'rgba(147,231,255,.55)':'rgba(255,137,32,.64)');
  fade.addColorStop(.32,cold?'rgba(52,167,232,.31)':'rgba(248,68,6,.36)');
  fade.addColorStop(1,cold?'rgba(18,112,212,0)':'rgba(152,19,0,0)');
  g.fillStyle=fade;g.fillRect(0,0,48,48);return c;
}
const hotGas=emissionSprite(false), coldGas=emissionSprite(true);
// Surveyed in the source photo. At the sides the orbit sits below the side
// nozzles, and at the front its lowest strands disappear behind the near lip.
const plasmaOrbits = [
  {x:367,y:454,rx:224,ry:169},
  {x:1308,y:454,rx:226,ry:169}
];
function plasmaProjection(index,cropX,cropWidth){
  const {x,y,rx,ry}=plasmaOrbits[index];
  const scaleX=500/cropWidth,scaleY=500/941;
  return (angle,radial=0,height=0)=>[
    (x-cropX+(rx+radial)*Math.cos(angle))*scaleX,
    (y+(ry+radial*ry/rx)*Math.sin(angle)-height)*scaleY
  ];
}

function stroke(g, points, color, width) {
  g.beginPath();
  for (let i=0;i<points.length;i++) {
    const [x,y]=points[i];
    if(i===0) g.moveTo(x,y); else g.lineTo(x,y);
  }
  g.strokeStyle=color;
  g.lineWidth=width;
  g.stroke();
}

// Field-line bundles have fixed endpoints for their lifetime. The middle lifts,
// shears and contracts while packets travel independently along the strands.
function drawLoop(g, index, time, heat, seed, visibility, project) {
  const period=8+randomAt(index+seed)*10;
  const age=time/period + randomAt(index+4);
  const phase=frac(age), id=seed+index*43+Math.floor(age)*123;
  const envelope=Math.pow(Math.sin(Math.PI*phase),.8);
  const angle=index===0 ? -1.85 : index*2.39996+.55*(randomAt(id)-.5);
  const span=.19+randomAt(id+1)*.46;
  const left=project(angle-span), right=project(angle+span);
  const headroom=Math.min(left[1],right[1])-17;
  const lift=index===0
    ? headroom*heat*(.986+.012*Math.sin(time*.59))
    : Math.min(headroom,77+122*randomAt(id+2))*heat*envelope;
  // Keep the footpoints fixed and turn the outermost arches back into the well.
  const lean=lift*(Math.cos(angle)*.79+.19*Math.sin(time*.6+index));
  const room=lean<0?Math.min(left[0],right[0])-48:452-Math.max(left[0],right[0]);
  const shear=room*Math.tanh(lean/room);
  function point(u, strand) {
    const arch=Math.sin(Math.PI*u);
    const twist=arch*(strand-5)*(2.25+1.15*Math.sin(time*.7+index));
    return [left[0]+(right[0]-left[0])*u + arch*shear + twist*Math.sin(4*u+phase*5),
      left[1]+(right[1]-left[1])*u - lift*arch*(1-.93*Math.max(0,Math.sin(angle)))
      + twist*Math.cos(5*u-phase*4) + arch*2.8*Math.sin(u*8-time*1.2+index)];
  }
  g.globalAlpha=(index===0?.75+.25*envelope:envelope)*visibility;
  for(const [x,y] of [left,right]){
    g.drawImage(hotGas,x-23,y-17,46,34);
    g.drawImage(hotGas,x-10,y-8,20,16);
  }
  for(let strand=0;strand<11;strand++){
    const path=[];
    for(let i=0;i<=28;i++)path.push(point(i/28,strand));
    if(strand%3===1){
      stroke(g,path,'rgba(255,45,0,.12)',10+heat*5);
      stroke(g,path,'rgba(255,92,8,.23)',3+heat*2);
    }
    stroke(g,path,strand%3?'rgba(255,114,15,.61)':'rgba(255,219,131,.88)',.67+heat*.76);
    if(strand===5){
      const burst=Math.max(0,Math.sin(time*.94+index*2.4))**5;
      stroke(g,path,'rgba(255,249,222,'+(.84*heat*burst)+')',2.8);
    }
    // In a decaying loop, cool condensations fall down either leg, accelerating.
    for(let packet=0;packet<2;packet++){
      const progress=frac(time*(.18+randomAt(id+strand)*.17)+packet*.5+randomAt(id+strand+21));
      const pos=phase<.62 ? progress : .5+(strand%2?.49:-.49)*progress*progress;
      const [x,y]=point(pos,strand);
      g.drawImage(hotGas,x-5,y-5,10,10);
      stroke(g,[point(Math.max(0,pos-.024),strand),point(pos,strand)],
        phase<.62?'#ffda7d':'#ff773d',1.55);
    }
  }
  g.globalAlpha=1;
}

// Seamless emission texture from the original hot ring. The sampling position
// advances around the chamber, while inner and outer filaments shear past it.
function makeEmissionField(){
  const side=256, grid=new Float32Array(side*side);
  for(let i=0;i<grid.length;i++)grid[i]=randomAt(i);
  function noise(x,y,period){
    let u=x*period,v=y*period;
    const ix=Math.floor(u),iy=Math.floor(v);
    u-=ix;v-=iy;u*=u*(3-2*u);v*=v*(3-2*v);
    const at=(a,b)=>grid[((a%period+period)%period)+side*((b%period+period)%period)];
    const top=at(ix,iy)*(1-u)+at(ix+1,iy)*u;
    const bottom=at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u;
    return top*(1-v)+bottom*v;
  }
  const field=new Uint8Array(side*side);
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const u=x/side,v=y/side;
    const a=u+.13*noise(u,v,6)+.045*noise(u,v,16);
    const b=v+.16*noise(u+.43,v,6)+.04*noise(u,v+.2,16);
    const n=.65*noise(a,b,14)+.24*noise(a,b,31)+.11*noise(a,b,68);
    field[y*side+x]=255*(.69*Math.exp(-18*Math.abs(n-.51))+.31*n);
  }
  return (x,y)=>field[(Math.floor(y)&255)*side+(Math.floor(x)&255)]/255;
}
const readEmission=makeEmissionField();
const plasmaPalette=Array.from({length:256},(_,i)=>{
  const energy=i/255;
  return [Math.min(255,525*energy),238*energy**2.1,235*energy**4.4];
});

function makePlasmaSkin(project){
  const [right,centerY]=project(0);
  const [left]=project(Math.PI);
  const [centerX,bottom]=project(Math.PI/2);
  const rx=(right-left)/2,ry=bottom-centerY;
  const top=Math.floor(centerY-ry*1.25);
  const skin=document.createElement('canvas');
  skin.width=500;skin.height=Math.ceil(ry*2.5)+1;
  const ctx=skin.getContext('2d'),pixels=ctx.createImageData(skin.width,skin.height);
  const offsets=[],angles=[],latitudes=[],shade=[];
  for(let y=0;y<skin.height;y++)for(let x=0;x<skin.width;x++){
    const dx=(x-centerX)/rx,dy=(y+top-centerY)/ry;
    const angle=Math.atan2(dy,dx);
    const scallop=.023*Math.sin(9*angle+.6*Math.sin(15*angle))+.012*Math.cos(21*angle);
    const cross=(Math.hypot(dx,dy)-1-scallop)/.205;
    if(Math.abs(cross)>=1)continue;
    offsets.push((y*skin.width+x)*4);
    angles.push(angle/TAU*256);
    latitudes.push(Math.asin(cross)*35);
    shade.push((1-cross*cross)**.52);
  }
  return (g,t,heat)=>{
    for(let i=0;i<offsets.length;i++){
      const a=angles[i],v=latitudes[i],s=shade[i];
      const swirl=readEmission(2*a-t*8,v+t*4);
      const fine=readEmission(3*a-t*(12-v*.045)+swirl*11,v*.93+t*3);
      const broad=readEmission(a-t*3,v*.52-t*2);
      const energy=Math.min(1,(.10+.92*fine+.23*broad)*(.42+.63*heat)*(.38+.73*s));
      const [r,green,b]=plasmaPalette[Math.round(energy*255)],j=offsets[i];
      pixels.data[j]=r;pixels.data[j+1]=green;pixels.data[j+2]=b;
      pixels.data[j+3]=Math.min(255,s*550);
    }
    ctx.putImageData(pixels,0,0);
    g.drawImage(skin,0,top);
  };
}

function spillLight(g,project,orbit,power){
  g.save();g.globalCompositeOperation='screen';
  for(let i=0;i<9;i++){
    const a=TAU*i/9, [x,y]=project(a,48,7);
    const pulse=(.76+.24*Math.cos(a-orbit))*power;
    const radius=74+32*power;
    const halo=g.createRadialGradient(x,y,0,x,y,radius);
    halo.addColorStop(0,'rgba(255,89,10,'+(.56*pulse)+')');
    halo.addColorStop(1,'rgba(135,37,0,0)');
    g.fillStyle=halo;g.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  g.restore();
}
// Mouth centres in the original 1672 x 941 chamber photograph. Use the same
// crop transform as the background so that the emitters track it at every size.
const pipeMouths=[
  [[178,244],[561,242],[88,390],[642,389],[155,536],[579,536]],
  [[1317,188],[1116,240],[1494,243],[1029,390],[1588,389],[1104,536],[1526,536]]
];
function coolantEmitters(index,cropX,cropWidth){
  // Surveyed points of impact on the cooling plates, in photo coordinates.
  const hits=index===0
    ? [[294,418],[445,421],[193,484],[537,484],[231,610],[526,610]]
    : [[1310,423],[1222,418],[1381,421],[1134,484],[1468,484],[1179,610],[1457,610]];
  const project=([x,y])=>[500*(x-cropX)/cropWidth,500*y/941];
  return pipeMouths[index].map((xy,i)=>({start:project(xy),end:project(hits[i])}));
}
function waterPoint(jet,u){
  const [x,y]=jet.start, dx=jet.end[0]-x, dy=jet.end[1]-y;
  return [x+dx*u,y+dy*(.49*u+.51*u*u)];
}
// Soft, internally textured billows expand and curl as they rise from each impact.
function steamSprite(seed,warm){
  const tile=document.createElement('canvas');tile.width=tile.height=64;
  const c=tile.getContext('2d'),rgba=c.createImageData(64,64);
  function noise(x,y){
    const a=Math.floor(x),b=Math.floor(y),u=frac(x),v=frac(y);
    const h=(i,j)=>randomAt((a+i)*19+(b+j)*97+seed);
    return (1-v)*(h(0,0)*(1-u)+h(1,0)*u)+v*(h(0,1)*(1-u)+h(1,1)*u);
  }
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const r=Math.hypot((x-31.5)/31.5,(y-31.5)/31.5);
    const n=.52*noise(x/17,y/17)+.31*noise(x/8,y/8)+.17*noise(x/3,y/3);
    const alpha=Math.max(0,Math.min(1,(1-r+(n-.51)*.7)*2))*Math.max(0,n-.18);
    const j=4*(y*64+x);
    rgba.data[j]=warm?197+n*54:153+n*75;
    rgba.data[j+1]=warm?141+n*68:172+n*71;
    rgba.data[j+2]=warm?107+n*71:184+n*66;
    rgba.data[j+3]=r<.99?alpha*220:0;
  }
  c.putImageData(rgba,0,0);return tile;
}
const steamClouds=Array.from({length:6},(_,i)=>steamSprite(53+i%3*101,i<3));
function drawSteam(g,t,emitters,hot,flow,age){
  // Vapour also rises between impacts, with a low rolling bank and taller
  // individual plumes. Start each plume at zero opacity when the spray arrives.
  const spread=Math.min(1,Math.max(0,(age-.28)/1.1));
  for(let i=0;i<72;i++){
    const a=TAU*i/72+.045*Math.sin(t*.63+i);
    const life=2.2+randomAt(i+92)*1.7;
    const u=frac(t/life+randomAt(i+75));
    const swirl=a+.16*u+.055*Math.sin(t*.9+i*.8+u*4);
    const radiusFromCenter=.96+.055*Math.sin(i+u*4);
    const x=250+150*radiusFromCenter*Math.cos(swirl);
    const y=307+86*radiusFromCenter*Math.sin(swirl);
    const rise=u*(32+36*flow+24*randomAt(i+4));
    const radius=11+u*(16+18*flow);
    const intensity=.06+.26*flow+.14*hot;
    g.globalAlpha=spread*intensity*Math.sin(Math.PI*u);
    g.save();g.translate(x+Math.cos(a)*u*7,y-rise);
    g.rotate(.48*Math.sin(i*.51+t*.52+u*3));
    g.drawImage(steamClouds[(u<hot*.48?0:3)+i%3],-radius,-radius,2.25*radius,1.85*radius);
    g.restore();
  }
  for(const [i,jet] of emitters.entries()){
    const [x,y]=jet.end;
    for(let j=0;j<16;j++){
      const life=2.4+1.4*randomAt(i+j);
      const u=frac(t/life+j*.618+i*.181);
      if(age<.4+u*life)continue;
      const drift=(x-250)*.14*u+Math.sin(t*.8+u*5+j*.4+i)*u*13;
      const rise=u*(55+34*flow+19*randomAt(j));
      const radius=5+u*(24+flow*17);
      const warm=u<hot*.62;
      g.globalAlpha=(.055+.36*flow+.12*hot)*Math.sin(Math.PI*u)**.7;
      g.save();g.translate(x+drift,y-rise);
      g.rotate(.65*Math.sin(i+j+u*3));
      g.drawImage(steamClouds[(warm?0:3)+j%3],-radius,-radius,2*radius,1.8*radius);
      g.restore();
    }
  }
  g.globalAlpha=1;
}
function drawJet(g,jet,t,id,length,pressure){
  const dx=jet.end[0]-jet.start[0],dy=jet.end[1]-jet.start[1];
  const span=Math.hypot(dx,dy),nx=-dy/span,ny=dx/span;
  function at(u,lane){
    const p=waterPoint(jet,u);
    const wave=u*(Math.sin(u*17-t*9+id)*1.5+Math.sin(u*31-t*15)*.8);
    const offset=wave+lane*(2.4+6*u+u*Math.sin(u*23-t*11+id))*(.4+.6*pressure);
    return [p[0]+nx*offset,p[1]+ny*offset];
  }
  // Translucent stream body with travelling ridges and an unstable outer edge.
  g.beginPath();
  for(let k=0;k<=18;k++){const p=at(length*k/18,-1);if(!k)g.moveTo(...p);else g.lineTo(...p);}
  for(let k=18;k>=0;k--)g.lineTo(...at(length*k/18,1));
  const tip=at(length,0);
  const fade=g.createLinearGradient(...jet.start,...tip);
  fade.addColorStop(0,'rgba(99,157,177,.78)');
  fade.addColorStop(.49,'rgba(142,187,199,.68)');
  fade.addColorStop(.76,'rgba(159,201,207,.34)');
  fade.addColorStop(1,'rgba(192,219,220,0)');
  g.closePath();g.fillStyle=fade;g.fill();
  const opacity=g.globalAlpha;
  for(let j=0;j<42;j++){
    const phase=frac(t*(1.1+.47*randomAt(j))+j*.618+id*.37);
    const u=.46*phase+.54*phase*phase;
    if(u>length)continue;
    const lane=randomAt(j+id*13)*2-1;
    const a=at(Math.max(0,u-.055),lane),b=at(u,lane);
    g.globalAlpha=opacity*Math.min(1,Math.max(0,(length-u)/(.24*length)));
    stroke(g,[a,b],j%5?'rgba(190,229,238,.71)':'rgba(252,253,244,.94)',.6+u*1.25);
  }
  // Let separate droplets continue beyond the last coherent part of the jet.
  for(let j=0;j<36;j++){
    const phase=frac(t*(1.6+.45*randomAt(j))+j*.618+id*.173);
    const u=(.64+.43*phase)*length;
    const lane=(randomAt(j+19*id)-.5)*(2+2.8*phase);
    const a=at(u,lane),b=at(u+.008*length,lane);
    g.globalAlpha=opacity*Math.sin(Math.PI*phase)*.68;
    stroke(g,[a,b],'#e1f1f2',.5+randomAt(j+27)*1.15);
  }
  g.globalAlpha=opacity;
}
function drawAura(g,t,power,cool,project){
  g.save();
  g.translate(250,234);g.scale(1,.70);
  const heat=1-cool, pulse=.86+.14*Math.sin(t*1.35);
  const halo=g.createRadialGradient(0,0,153,0,0,264);
  const tint=cool>.5?'62,161,255':'255,94,17';
  halo.addColorStop(0,'transparent');
  halo.addColorStop(.43,'rgba('+tint+','+.34*power*pulse+')');
  halo.addColorStop(1,'transparent');
  g.fillStyle=halo;g.fillRect(-265,-265,530,530);
  g.restore();
  for(let i=0;i<66;i++){
    const phase=frac(t*(.18+.14*randomAt(i+33))+randomAt(i+17));
    const a=TAU*randomAt(i+47),foot=project(a,18);
    const x=foot[0]+Math.cos(a)*phase*(14+31*power)+4*Math.sin(t+i)*phase;
    const y=foot[1]-phase*(26+75*randomAt(i))*(.58+.42*power);
    g.globalAlpha=Math.sin(Math.PI*phase)*.97*power;
    if(heat>.4){
      stroke(g,[[x,y],[x-Math.cos(a)*1.3,y+2.2+phase*3]],'#ffb65a',.65+randomAt(i)*.8);
    }else{
      const size=9+22*phase;
      g.drawImage(coldGas,x-size,y-size,size*2,size*2);
    }
  }
  g.globalAlpha=1;
}
function drawCoolant(g,t,emitters,progress,age){
  const flow=1-progress;
  for(const [i,jet] of emitters.entries()){
    const [ex,ey]=jet.end;
    const reach=Math.min(1,Math.max(0,age*2.8-i*.09));
    if(flow>.015 && reach>0){
      g.save();g.globalAlpha=flow;drawJet(g,jet,t,i,reach,flow);g.restore();
    }
    if(reach<1)continue;
    for(let j=0;j<34 && flow>.01;j++){
      const lane=randomAt(j+12*i)-.5;
      const phase=frac(t*(.85+.55*randomAt(j+5))+j*.618+i*.22);
      const u=.48*phase+.52*phase*phase;
      const [x,y]=waterPoint(jet,u),[px,py]=waterPoint(jet,Math.max(0,u-.032));
      const drift=lane*(4+15*u)+u*1.8*Math.sin(phase*8+i+j);
      g.globalAlpha=flow*Math.sin(Math.PI*phase)*(.22+.38*u);
      stroke(g,[[px+drift,py],[x+drift,y]],'#ebf3f6',.65+u);
    }
    // Ballistic spray fans out from the impact, then falls back into the ring.
    for(let j=0;j<60 && flow>.01;j++){
      const age=frac(t*(1.22+.55*randomAt(i+j))+j*.613);
      const dx=(randomAt(31*i+j+7)-.5)*65;
      const lift=16+randomAt(13*i+j+3)*32;
      const x=ex+age*dx,y=ey-age*lift+age*age*(lift+5);
      g.globalAlpha=flow*(1-age)*.78;
      stroke(g,[[x-dx*.02,y+(lift-2*age*(lift+5))*.02],[x,y]],'#d3e9ea',.7+randomAt(j)*1.1);
    }
  }
  g.globalAlpha=1;
}
function createCoronaRenderer(unit,image,index){
  const canvas=unit.q('canvas'),g=canvas.getContext('2d',{alpha:false});
  const light=document.createElement('canvas'), emit=light.getContext('2d');
  const glow=document.createElement('canvas'), blur=glow.getContext('2d');
  glow.width=150;glow.height=150;
  let cool=null,power=null,plasmaTime=0;
  const seed=13+index*17;
  const cropWidth=1672/2*.89;
  const cropX=Math.min(1672-cropWidth,1672/2*(index+.5-(index?-.068:.055)-.445));
  const project=plasmaProjection(index,cropX,cropWidth);
  const drawSurface=makePlasmaSkin(project);
  const emitters=coolantEmitters(index,cropX,cropWidth);
  // Matte in source-photo coordinates. The broad upper region admits loops
  // against the back wall; the lower curve follows the near lip exactly.
  const chamber=new Path2D();
  if(index===0){
    chamber.moveTo(37,381);
    chamber.bezierCurveTo(33,240,132,132,343,123);
    chamber.bezierCurveTo(517,114,677,222,685,376);
    chamber.bezierCurveTo(683,508,561,626,369,628);
    chamber.bezierCurveTo(201,632,58,534,37,381);
  }else{
    chamber.moveTo(974,384);
    chamber.bezierCurveTo(967,232,1110,126,1296,122);
    chamber.bezierCurveTo(1470,116,1623,224,1630,380);
    chamber.bezierCurveTo(1622,508,1492,630,1305,629);
    chamber.bezierCurveTo(1127,628,994,531,974,384);
  }
  chamber.closePath();
  const matte=document.createElement('canvas');matte.width=matte.height=800;
  const mask=matte.getContext('2d');
  mask.setTransform(800/cropWidth,0,0,800/941,-cropX*800/cropWidth,0);
  mask.fill(chamber);
  const openMatte=matte.cloneNode();
  const openMask=openMatte.getContext('2d');
  openMask.drawImage(matte,0,0);
  openMask.setTransform(800/cropWidth,0,0,800/941,-cropX*800/cropWidth,0);
  // Above the side ports the plasma is in front of the far wall and handrail.
  // Continue the near lip toward the edges instead of clipping to the far ellipse.
  const left=index===0?37:974,right=index===0?685:1630;
  openMask.beginPath();openMask.moveTo(left+96,0);
  openMask.lineTo(right-96,0);
  openMask.bezierCurveTo(right-70,109,right-10,238,right-4,374);
  openMask.lineTo(left+4,374);
  openMask.bezierCurveTo(left+10,238,left+70,109,left+96,0);
  openMask.closePath();openMask.fill();
  // Traced side outlet, including its collar, wall flange and mounting bolts.
  // The two photographs have slightly different pipe angles and silhouettes.
  const sidePipe=new Path2D(index===0
    ? 'M 20 357 Q 21 342 32 343 L 42 352 L 50 354 L 54 366 L 80 374 L 87 373 Q 96 377 92 393 Q 90 407 83 407 L 55 402 L 47 407 L 39 405 L 33 412 L 23 408 Q 15 399 16 381 Z'
    : 'M 971 355 Q 969 345 981 344 L 989 349 L 1000 352 L 1004 368 L 1025 373 Q 1035 374 1035 387 Q 1035 404 1029 406 L 1001 402 L 993 407 L 983 405 L 976 411 Q 965 409 963 392 L 964 373 Z');
  for(const ctx of [mask,openMask]){
  ctx.globalCompositeOperation='destination-out';
  ctx.fill(sidePipe);
  for(const [x,y] of pipeMouths[index]){
    if(y===390 && x===(index===0?88:1029))continue;
    if(ctx===openMask && y<300)continue;
    const angle=Math.atan2(y-410,x-(index?1305:366));
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(53,-19);ctx.lineTo(56,19);
    ctx.lineTo(0,12);ctx.ellipse(0,0,5,12,0,Math.PI/2,Math.PI*1.5);ctx.fill();ctx.restore();
  }
  }
  const liquid=document.createElement('canvas'),water=liquid.getContext('2d');

  let quenchAge=0;
  return (time,dt,still)=>{
    const width=Math.min(820,Math.round(canvas.clientWidth*devicePixelRatio));
    const height=Math.round(width*canvas.clientHeight/Math.max(1,canvas.clientWidth));
    if(!width || !height)return;
    if(canvas.width!==width || canvas.height!==height){
      canvas.width=light.width=width;canvas.height=light.height=height;
    }
    const target=Math.max(0,Math.min(1,(unit.used??0)/100)), fade=still?1:1-Math.exp(-dt*2.7);
    cool=cool===null?Number(unit.cool):cool+(Number(unit.cool)-cool)*fade;
    power=power===null?target:power+(target-power)*fade;
    const t=time+seed;

    if(unit.cool)quenchAge=still?3:quenchAge+dt;
    else if(cool<.001)quenchAge=0;
    const stage=unit.progress || 0;
    // The initial spray knocks down the tall loops in seconds. Low residual
    // heat persists on the ring and fades with the actual reset countdown.
    const residual=(.70*Math.exp(-quenchAge/4.6)+.30)*(1-stage)**1.35;
    const reaction=power*(1-cool+cool*residual);
    if(!still)plasmaTime+=dt*3.47*reaction;
    const hotTime=seed+(still?3:plasmaTime);
    const photoScale=image.naturalWidth/1672;
    // Sample one invariant photograph of the unlit chamber, at identical coordinates every frame.
    g.globalCompositeOperation='source-over';g.globalAlpha=1;
    g.drawImage(image,cropX*photoScale,0,cropWidth*photoScale,image.naturalHeight,0,0,width,height);
    const mix=Math.max(0,Math.min(1,(stage-.18)/.63));
    const settled=mix*mix*(3-2*mix);
    emit.setTransform(width/500,0,0,height/500,0,0);
    emit.clearRect(0,0,500,500);
    emit.globalCompositeOperation='lighter';emit.lineCap='round';
    if(reaction>.002){
      // The wall reflects the plasma, including across the solid lip. The
      // emitting material itself is stencilled inside the chamber.
      g.save();
      g.scale(width/500,height/500);
      spillLight(g,project,hotTime*.42,reaction);
      g.restore();
      drawSurface(emit,hotTime,reaction);
      if(!unit.cool)drawAura(emit,hotTime,power,cool,project);
      emit.globalCompositeOperation='destination-in';
      emit.drawImage(matte,0,0,500,500);
      emit.globalCompositeOperation='lighter';
      const loopCount=3+8*reaction;
      for(let i=0;i<loopCount;i++){
        drawLoop(emit,i,hotTime,reaction,seed,Math.min(1,loopCount-i)*.93,project);
      }
      emit.globalCompositeOperation='destination-in';
      emit.fillStyle='rgba(0,0,0,'+reaction+')';
      emit.fillRect(0,0,500,500);
    }
    const visibility=openMatte;
    emit.globalCompositeOperation='destination-in';
    emit.drawImage(visibility,0,0,500,500);
    blur.clearRect(0,0,150,150);
    blur.filter='blur(2.4px)';blur.drawImage(light,0,0,150,150);
    blur.filter='none';blur.globalCompositeOperation='destination-in';blur.drawImage(visibility,0,0,150,150);
    blur.globalCompositeOperation='source-over';
    // Upscale bloom first, then stencil at display resolution: filtering the
    // small bloom texture after masking can bleed back over bolts and seams.
    emit.globalCompositeOperation='screen';emit.globalAlpha=.82;
    emit.drawImage(glow,0,0,500,500);emit.globalAlpha=1;
    emit.globalCompositeOperation='destination-in';
    emit.drawImage(visibility,0,0,500,500);
    g.globalCompositeOperation='lighter';g.globalAlpha=1;
    g.drawImage(light,0,0);
    if(cool>.001){
      if(liquid.width!==width || liquid.height!==height){liquid.width=width;liquid.height=height;}
      water.setTransform(width/500,0,0,height/500,0,0);
      water.globalCompositeOperation='source-over';
      water.clearRect(0,0,500,500);
      drawCoolant(water,t,emitters,settled,quenchAge);
      drawSteam(water,t,emitters,residual,1-settled,quenchAge);
      // Preserve foreground steel and the nozzle mouths over the spray.
      water.globalCompositeOperation='destination-in';
      water.drawImage(matte,0,0,500,500);
      g.globalCompositeOperation='source-over';g.globalAlpha=cool;
      g.drawImage(liquid,0,0);g.globalAlpha=1;
    }
    canvas.style.opacity='1';
  };
}

function startCorona(units){
  const image=new Image();
  image.src='/corona.png';

  const draws=units.map((u,i)=>createCoronaRenderer(u,image,i));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let last=-1000;
  function frame(ms){
    if(!document.hidden && ms-last>=(reduced.matches?250:32)){
      const dt=Math.min(.25,(ms-last)/1000);last=ms;
      if(image.naturalWidth)draws.forEach(draw=>draw(reduced.matches?3:ms/1000,dt,reduced.matches));
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
