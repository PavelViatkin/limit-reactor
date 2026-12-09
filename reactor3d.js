'use strict';
// All dimensions are in chamber radii. Both the visible outlet and the first
// jet vertex use the same nozzlePoint, including during camera rotation.
const Reactor3D = (() => {
  const tau=Math.PI*2;
  const add=(a,b)=>a.map((x,i)=>x+b[i]);
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,n)=>a.map(x=>x*n);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1));
  const radial=(r,y,a)=>[r*Math.cos(a),y,r*Math.sin(a)];
  const steel=[.29,.34,.36], iron=[.105,.135,.15], black=[.035,.049,.055], brass=[.56,.32,.105], silver=[.58,.61,.59];
  const nozzlePoint=(a)=>radial(1.20,.23,a);
  function mesh(){return {v:[],i:[]};}
  function grid(m,nu,nv,vertex,color,kind=0){
    const base=m.v.length/11;
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const u=i/nu,v=j/nv,[p,n]=vertex(u,v);
      m.v.push(...p,...n,...color,kind,u);
    }
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      const a=base+j*(nu+1)+i,b=a+nu+1;
      m.i.push(a,b,a+1,b,b+1,a+1);
    }
  }
  function tube(m,path,radius,segments,sides,color,kind=0){
    const frames=[];
    for(let i=0;i<=segments;i++){
      const u=i/segments,p=path(u),t=unit(sub(path(Math.min(1,u+.002)),path(Math.max(0,u-.002))));
      const n=unit(cross(t,Math.abs(t[1])>.96?[1,0,0]:[0,1,0]));
      frames.push([p,n,cross(t,n)]);
    }
    grid(m,segments,sides,(u,v)=>{
      const [p,a,b]=frames[Math.round(u*segments)];
      const n=add(mul(a,Math.cos(tau*v)),mul(b,Math.sin(tau*v)));
      return [add(p,mul(n,radius)),n];
    },color,kind);
  }
  function profile(m,pts,start,end,count,color){
    for(let j=1;j<pts.length;j++){
      const [r,y]=pts[j-1],[r1,y1]=pts[j];
      grid(m,count,1,(u,v)=>{
        const a=start+(end-start)*u;
        return [radial(r+(r1-r)*v,y+(y1-y)*v,a),unit(radial(y1-y,r-r1,a))];
      },color);
    }
  }
  function hoop(m,r,y,thick,col){tube(m,u=>radial(r,y,tau*u),thick,100,8,col);}
  function rod(m,a,b,r,col,sides=10){tube(m,u=>add(a,mul(sub(b,a),u)),r,1,sides,col);}
  function makeMachine(){
    const m=mesh();
    grid(m,1,1,(u,v)=>[[(u-.5)*18,-.84,(v-.5)*18],[0,1,0]],black);
    // Stepped pressure vessel, sunken well and a thick, bevelled front lip.
    profile(m,[[.015,-.69],[.77,-.69],[.80,-.60],[.86,-.32],[.93,-.27],[1.22,-.27],[1.35,.19],[1.42,.26],[1.60,.26],[1.66,.20],[1.66,-.47],[1.58,-.53],[1.54,-.72],[1.46,-.77]],0,tau,120,steel);
    for(let i=0;i<6;i++)hoop(m,1.655,-.45+i*.092,.013,i%2?iron:silver);
    for(let i=0;i<4;i++)hoop(m,.825+i*.014,-.49+i*.048,.011,iron);
    hoop(m,1.32,.09,.023,brass);hoop(m,1.57,-.60,.031,brass);
    for(let i=0;i<40;i++){
      const a=i*tau/40,span=tau/40*.92;
      profile(m,[[1.37,.224],[1.39,.285],[1.425,.309],[1.59,.309],[1.625,.279],[1.64,.224]],a,a+span,4,i%5===0?brass:iron);
      for(const r of [1.425,1.58]){
        const p=radial(r,.313,a+span*.5);
        grid(m,6,1,(u,v)=>[add(p,radial(.017*(1-v),.006,tau*u)),[0,1,0]],silver);
      }
    }
    for(let i=0;i<12;i++){
      const a=tau*i/12, shell=radial(1.51,.35,a), outlet=nozzlePoint(a);
      const line=u=>add(shell,mul(sub(outlet,shell),u));
      tube(m,line,.065,1,18,steel);
      for(const u of [.06,.19,.76,.95]){
        tube(m,v=>line(u+v*.035),.079,1,18,u<.5?brass:silver);
      }
      const normal=unit(sub(outlet,shell)),side=unit(cross(normal,[0,1,0])),up=cross(normal,side);
      grid(m,20,1,(u,v)=>[add(outlet,add(mul(side,.064*v*Math.cos(tau*u)),mul(up,.064*v*Math.sin(tau*u)))),normal],black);
      // Insulated supply pipe turning down around the flank.
      tube(m,u=>radial(1.51+.32*Math.sin(u*Math.PI/2),.35-.96*u*u,a),.054,16,10,i%3===0?brass:iron);
      for(let j=0;j<5;j++){
        const r=1.74;
        rod(m,radial(r,-.60+j*.15,a-.017),radial(r,-.60+j*.15,a+.017),.045,steel,8);
      }
    }
    // Segmented reactor gallery and fine brass handrails.
    profile(m,[[1.69,-.46],[1.95,-.46],[1.96,-.50],[1.68,-.50]],0,tau,96,iron);
    for(let i=0;i<48;i++){
      const a=tau*i/48;
      rod(m,radial(1.92,-.46,a),radial(1.92,-.20,a),.009,steel,5);
    }
    hoop(m,1.92,-.20,.010,brass);hoop(m,1.92,-.32,.007,iron);
    // Toroidal emission surface shares the same depth buffer as all hardware.
    grid(m,128,24,(u,v)=>{
      const a=tau*u,b=tau*v,n=radial(Math.cos(b),Math.sin(b),a);
      return [add(radial(1.065,-.07,a),mul(n,.145)),n];
    },[1,.22,.015],1);
    return m;
  }
  function movingMatter(t,h,cold,seed){
    const m=mesh();
    if(cold<.99 && h>.002){
      for(let i=0;i<Math.ceil(11*h);i++){
        const a=i*2.399+seed+Math.PI,span=.23+.22*(.5+.5*Math.sin(i*43)), phase=t/(8+i*.39)+i*.617;
        const life=i===0?.94:.25+.75*Math.abs(Math.sin(phase*Math.PI));
        for(let s=-2;s<=2;s++){
          const lane=s*.012,energy=Math.min(1,11*h-i)*(1-cold);
          tube(m,u=>{
            const arch=Math.sin(Math.PI*u), angle=a+span*(2*u-1)+arch*.035*Math.sin(5*u+t*.28+s);
            const r=1.065+arch*(.08*Math.sin(a+t*.33)+lane*2*Math.sin(4*u+t*.38));
            return radial(r,-.035+h*life*arch*(1.19+.16*Math.cos(a)+lane*2)+lane*arch*Math.sin(8*u+t),angle);
          },s===0?.009:.005,26,5,[energy,.3,.03],2);
        }
      }
    }
    if(cold>.01)for(let i=0;i<12;i++){
      const a=tau*i/12,p=nozzlePoint(a);
      for(let s=-1;s<=1;s++)tube(m,u=>{
        const point=radial(1.20-.21*u,.23-.24*u-.078*u*u,a+.024*u*Math.sin(u*14-t*3+i)+s*.017*u);
        return u===0?p:point;
      },s===0?.023:.012,12,7,[cold,.65,1],3);
    }
    return m;
  }
  const vert=`
  attribute vec3 pos,norm,col; attribute float kind,along;
  uniform vec3 eye,right,up,front;uniform float aspect;
  varying vec3 P,N,C;varying float K,U;
  void main(){vec3 d=pos-eye;float z=dot(d,front);
    gl_Position=vec4(dot(d,right)*2.5/aspect,dot(d,up)*2.5,z*1.002-.15,z);
    P=pos;N=norm;C=col;K=kind;U=along;}
  `;
  const frag=`
  precision highp float;
  uniform vec3 eye;uniform float t,heat,cold;
  varying vec3 P,N,C;varying float K,U;
  float hash(vec3 p){p=fract(p*.3183099+vec3(.11,.37,.73));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);}
  void main(){
    vec3 n=normalize(N),v=normalize(eye-P);if(dot(n,v)<0.)n=-n;
    float a=atan(P.z,P.x),r=length(P.xz);
    vec3 flame=vec3(1.,.215,.018),ice=vec3(.045,.58,1.),energy=mix(flame,ice,cold);
    vec3 outCol;
    if(K<.5){
      vec3 l=normalize(vec3(-.5,1.,-.4)), rim=normalize(vec3(.65,.42,.38));
      float key=max(dot(n,l),0.),fill=max(dot(n,rim),0.);
      float spec=pow(max(dot(n,normalize(l+v)),0.),42.);
      vec3 nearest=vec3(1.065*P.x/max(r,.001),-.065,1.065*P.z/max(r,.001));
      vec3 delta=nearest-P;float dist=length(delta);
      float power=heat*(.82+.18*sin(5.*a-t));vec3 lightDir=delta/max(dist,.001);
      float lighting=power/(.17+5.*dist*dist);
      float grain=.91+.09*noise(P*185.);
      outCol=C*grain*(.20+key*.72+fill*.31)+vec3(.72,.85,1.)*(spec*.26+pow(fill,10.)*.09);
      outCol+=energy*lighting*(C*(.18+.60*max(dot(n,lightDir),0.))+.12*pow(max(dot(n,normalize(v+lightDir)),0.),18.));
      if(r<.80 && P.y<-.56)outCol*=.06; if(P.y<-.80){float seam=min(abs(fract(P.x*1.4)-.5),abs(fract(P.z*1.4)-.5));
        outCol*=.55+.45*smoothstep(.001,.015,seam);}
    }else if(K<1.5){
      vec3 p=vec3(P.xz*6.,P.y*12.);p.z+=t*.32;
      float f=noise(p*2.+2.4*noise(p+t*.16))*.70+.30*noise(p*6.);
      float vein=exp(-14.*abs(f-.55));float glow=(.24+.52*f+1.32*vein)*heat;
      outCol=mix(vec3(.032,.043,.05),energy,heat*.10)+energy*glow*.78+vec3(1.,.65,.23)*vein*glow*.55*(1.-cold);
    }else if(K<2.5){float pulse=pow(.5+.5*cos(18.*U-t*2.+P.y*3.),3.);
      outCol=C.r*heat*(flame*(1.15+pulse)+vec3(1.,.85,.45)*pulse);}
    else{float stripe=.5+.5*sin(U*38.-t*8.);outCol=C.r*ice*(1.+stripe)+vec3(.55,.88,1.)*stripe*C.r;}
    gl_FragColor=vec4(outCol,1.);
  }`;
  function program(gl,vs,fs){
    const prog=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog,sh);
    }
    gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));return prog;
  }
  function renderer(unitEntry,index,gl,machine){
    const canvas=gl.canvas,main=program(gl,vert,frag);
    const post=program(gl,'attribute vec2 xy;varying vec2 uv;void main(){uv=xy*.5+.5;gl_Position=vec4(xy,0.,1.);}',`
      precision mediump float;uniform sampler2D scene;uniform vec2 px;varying vec2 uv;
      void main(){vec3 base=texture2D(scene,uv).rgb,glow=vec3(0.);
        for(int i=0;i<12;i++){float a=6.28318*float(i)/12.;vec2 d=vec2(cos(a),sin(a))*px;
          for(int j=1;j<=3;j++){vec3 c=texture2D(scene,uv+d*float(j*j)*1.5).rgb;
            glow+=c*smoothstep(.58,.95,max(c.r,max(c.g,c.b)))*(.045/float(j));}}
        gl_FragColor=vec4(base+glow*(1.-base)*.84,1.);}
    `);
    const loc=Object.fromEntries(['eye','front','right','up','aspect','heat','cold','t'].map(k=>[k,gl.getUniformLocation(main,k)]));
    function buffers(data,mode){
      const v=gl.createBuffer(),i=gl.createBuffer();let count=0;
      function upload(m){gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.v),mode);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(m.i),mode);count=m.i.length;}
      const attrs=['pos','norm','col','kind','along'].map(k=>gl.getAttribLocation(main,k));
      function draw(){
        gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);
        attrs.forEach((a,j)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,j<3?3:1,gl.FLOAT,false,44,[0,12,24,36,40][j]);});
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
        attrs.forEach(a=>gl.disableVertexAttribArray(a));
      }
      upload(data);return {upload,draw};
    }
    const fixed=buffers(machine,gl.STATIC_DRAW),moving=buffers(mesh(),gl.DYNAMIC_DRAW);
    const target=gl.createFramebuffer(),depth=gl.createRenderbuffer(),texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const xy=gl.getAttribLocation(post,'xy'),px=gl.getUniformLocation(post,'px');
    let yaw=.42,tilt=.82,drag=null,moved=false,time=6+index*3,heat=null,cold=null;
    const vessel=unitEntry.q('.vessel');
    vessel.style.touchAction='pan-y';vessel.style.cursor='grab';
    vessel.title='Потяни, чтобы повернуть реактор. Нажми, чтобы увидеть лимиты.';
    vessel.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag=[e.clientX,e.clientY,yaw,tilt];moved=false;});
    vessel.addEventListener('pointermove',e=>{
      if(!drag)return;
      const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
      if(Math.abs(dx)+Math.abs(dy)>5){moved=true;vessel.setPointerCapture(e.pointerId);}
      if(moved){yaw=drag[2]-dx*.009;tilt=Math.max(.35,Math.min(1.16,drag[3]+dy*.005));}
    });
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])vessel.addEventListener(ev,()=>{drag=null;});
    vessel.addEventListener('pointerleave',()=>{if(!moved)drag=null;});
    vessel.addEventListener('click',e=>{if(moved){moved=false;e.stopImmediatePropagation();}},true);
    vessel.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){yaw+=e.key==='ArrowLeft'?-.15:.15;e.preventDefault();}});
    return (dt,still)=>{
      const w=Math.min(810,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,1.5))),h=Math.round(w*canvas.clientHeight/Math.max(1,canvas.clientWidth));if(!w||!h)return;
      if(canvas.width!==w||canvas.height!==h||!canvas.dataset.ready){
        canvas.width=w;canvas.height=h;gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
        gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete reactor framebuffer');
        canvas.dataset.ready='3d';
      }
      const load=Math.max(0,Math.min(1,(unitEntry.used||0)/100)),fade=still?1:1-Math.exp(-dt*3);
      heat=heat===null?load:heat+(load-heat)*fade;cold=cold===null?Number(unitEntry.cool):cold+(Number(unitEntry.cool)-cold)*fade;
      if(!still)time+=dt*3.47*heat;
      const eye=radial(4.85*Math.cos(tilt),4.85*Math.sin(tilt)+.04,yaw);
      const front=unit(sub([0,.04,0],eye)),right=unit(cross(front,[0,1,0])),up=cross(right,front);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);
      gl.clearColor(.025,.035,.042,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(main);
      for(const [k,value] of Object.entries({eye,front,right,up}))gl.uniform3fv(loc[k],value);
      for(const [k,value] of Object.entries({aspect:w/h,heat,cold,t:time}))gl.uniform1f(loc[k],value);
      fixed.draw();moving.upload(movingMatter(time,heat,cold,index*.85));moving.draw();
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(post);
      gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform2f(px,1/w,1/h);
      gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(xy);gl.vertexAttribPointer(xy,2,gl.FLOAT,false,0,0);
      gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(xy);canvas.style.opacity='1';
    };
  }
  return {renderer,makeMachine};
})();
