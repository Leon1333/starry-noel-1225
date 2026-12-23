import {makeDust} from './dust.js';
import * as T from './vendor/three.module.min.js';

// One world unit equals the height of the branches. The camera looks down the -Z axis.
const {sin,cos,PI,pow}=Math, tau=2*PI;
const clamp=x=>Math.max(0,Math.min(1,x));
function generator(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function geometry(position,attributes){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  for(const [key,[array,size]] of Object.entries(attributes))geo.setAttribute(key,new T.Float32BufferAttribute(array,size));
  return geo;
}
function pine(){
  const rng=generator(7426),pos=[],color=[];
  const blade=(x,y,z,ex,ey,ez,w,c,snow)=>{
    const dx=ex-x,dz=ez-z,r=w/(Math.hypot(dx,dz)||1);
    pos.push(x+dz*r,y,z-dx*r,x-dz*r,y+w*.8,z+dx*r,ex,ey,ez);
    const a=c*.38;
    color.push(.05*a,.36*a,.3*a,.04*c,.24*c,.19*c,.115*c+snow,.5*c+snow,.38*c+snow);
  };
  for(let j=0;j<13;j++){
    const b=j/12,lowest=.875-.84*b,radius=.066+.302*b,branches=12+Math.floor(b*23);
    for(let k=0;k<branches;k++){
      const a=tau*k/branches+j*2.4+rng()*.12;
      const len=radius*(.83+rng()*.19),base=lowest+rng()*.027,tall=.132+.076*b;
      const x=sin(a),z=cos(a),tint=.66+rng()*.65;
      const yy=t=>base+tall*(1-t)**1.7-.015*t;
      blade(0,base+tall,0,x*len,base,z*len,len*.26,.42,0);
      for(let l=0;l<11;l++){
        const t=.13+l*.078,tx=t*len*x,tz=t*len*z,ty=yy(t);
        for(let s=-1;s<=1;s+=2){
          const angle=a+s*(.34+rng()*.92),side=(.024+rng()*.032+.04*b)*(1.08-t*.55);
          const ox=sin(angle)*side,oz=cos(angle)*side,oy=side*(rng()*.72-.58);
          blade(tx,ty,tz,tx+ox,ty+oy,tz+oz,.011,tint*.8,0);
          for(let n=0;n<6;n++){
            const f=n/6,nx=tx+ox*f,ny=ty+oy*f,nz=tz+oz*f,an=angle+(n%2?1:-1)*(.28+rng()*.88);
            const h=(.009+.023*rng())*(.72+.28*b);
            blade(nx,ny,nz,nx+sin(an)*h,ny+h*(rng()-.35),nz+cos(an)*h,.0012+.0013*rng(),tint*(.55+rng()*.72),rng()<.075?.44:0);
          }
        }
      }
    }
  }
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,uniforms:{growth:{value:1}},
    vertexShader:`
      varying vec3 vColor;
      varying float opening;
      uniform float growth;
      void main(){
        // The trunk leads. Each spray of needles follows it outwards and up,
        // with small differences in timing along the sides of the bough.
        vec3 branch=position;
        opening=1.;
        if(growth<.999){
          float radius=length(position.xz);
          float curl=sin(26.*position.x+19.*position.y+14.*position.z);
          float detail=cos(49.*position.z-12.*position.y-13.*position.x);
          float bud=.91*position.y+radius*(.51+.18*curl+.1*detail);
          opening=smoothstep(-.026,.172,growth*1.22-bud);
          branch.xz*=.065+.935*opening;
          branch.y-=min(.086,.73*branch.y)*(1.-opening);
        }
        vec4 v=modelViewMatrix*vec4(branch,1.);
        float rim=0.74+0.26*sin(position.y*63.+position.x*16.);
        vColor=color*vec3(1.66,.85,.62)*rim+vec3(.012,.047,.032);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying vec3 vColor;varying float opening;
      void main(){
        if(opening<.08)discard;
        float glint=(1.-opening)*(1.-opening);
        gl_FragColor=vec4(vColor+vec3(.49,.265,.065)*glint,1.);
      }`
  });
  return new T.Mesh(geometry(pos,{color:[color,3]}),material);
}
function crown(){
  // Each ray has two polished facets and a gold bevel around the edge.
  const xyz=[],colors=[],v=[];
  for(let j=0;j<10;j++){
    const a=j*PI/5,r=j%2?.035:.079;
    v.push([sin(a)*r,cos(a)*r,0]);
  }
  const honey=[1,.67,.23],pale=[1,.985,.8],amber=[.83,.38,.08];
  for(let j=0;j<10;j++){
    const a=v[j],b=v[(j+1)%10],l=a.map(n=>n*.91),r=b.map(n=>n*.91);
    xyz.push(0,0,.034,...l,...r,...l,...r,...a,...a,...r,...b);
    colors.push(1,1,.965,...(j%2?honey:pale),...(j%2?amber:honey),...honey,...honey,...pale,...pale,...honey,...pale);
  }
  const m=new T.Mesh(geometry(xyz,{color:[colors,3]}),new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,
    vertexShader:'varying vec3 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}'
  }));
  m.position.y=1.046;
  return m;
}

function ornaments(uniforms,solid){
  const rng=generator(solid?884:94),pos=[],rgb=[],info=[],flight=[];
  const add=(x,y,z,size,col,type,phase=rng()*tau)=>{
    pos.push(x,y,z);rgb.push(...col);info.push(size,type,phase);
    // Two diffuse arms, heavier at the far edge. Leave the print in focus.
    const radius=Math.pow(rng(),.66),angle=(rng()<.5?0:PI)+radius*6.3+1.36*(rng()+rng()-1);
    flight.push(angle,.225+radius*.45,rng()-.5);
  };
  const gold=[1,.59,.19],light=[1,.795,.432],ivory=[1,.92,.76],ice=[.69,.87,1];
  const red=[.877,.055,.135],crimson=[.61,.021,.065];
  if(solid){
    // Size and angle jitter break up the regimented rows of baubles.
    for(let row=0;row<11;row++){
      const b=(row+.5)/11,n=4+Math.floor(b*21);
      for(let j=0;j<n;j++){
        const a=(j+row*.435+rng()*.43)/n*tau;
        const r=(.044+.317*b)*(.987+.08*rng()),s=rng();
        const ball=s<.21?red:s<.33?crimson:s<.45?ivory:s<.78?gold:light;
        add(sin(a)*r,.978-b*.936+.046*(rng()-.5),cos(a)*r,(.016+.0255*rng()**1.3)*(.72+.38*b),ball,3);
      }
    }
  }else{
    for(let j=0;j<3850;j++){
      const b=Math.sqrt(rng()),rad=(.039+.336*b)*(.72+.32*rng()),a=tau*rng(),s=rng();
      const col=s<.49?gold:s<.84?light:s<.955?ivory:s<.982?ice:[1,.183,.063];
      const bright=rng();
      add(sin(a)*rad,.986-b*.952,cos(a)*rad,.006+.032*bright**3+(bright>.981?.046:0),col,bright>.981?1:0);
    }
    for(let j=0;j<970;j++){
      const y=rng(),a=tau*rng(),r=.05+.349*(1-y)+.13*rng()**2;
      add(sin(a)*r,y,cos(a)*r,.003+.016*rng()**2,rng()<.69?light:ice,4);
    }
    // The crown's aura sits just in front of the facets.
    add(0,1.046,.083,.36,[1,.47,.13],5);
    add(0,1.046,.086,.314,[1,.88,.52],6);
  }
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:solid,depthTest:true,
    premultipliedAlpha:!solid,blending:solid?T.NormalBlending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 tint,info,flight;
      uniform float clock,scale,scatter,aspect,arrival,flash,center,field;
      varying vec3 vTint;
      varying float vType,vAlpha;
      void main(){
        vType=info.y;
        vec4 p=modelViewMatrix*vec4(position,1.);
        float phase=info.z;
        float s=smoothstep(0.,1.,scatter);
        float burst=sin(scatter*3.14159);
        float az=flight.x+.115*clock+flight.z*.22*sin(.48*clock+phase);
        float r=flight.y+.035*sin(clock*.55+phase*3.);
        float distanceFromEye=sin(az)*.23+flight.z;
        vec2 target=vec2(r*cos(az)*aspect,center+r*sin(az)*field);
        target.x+=.069*aspect*sin(az)*sin(phase);
        target.y+=.09*field*cos(az)*cos(phase);
        if(vType==4.)p.xy+=.016*vec2(sin(phase+clock*.64),cos(clock*.48+phase));
        p.xy=mix(p.xy,target,s)+vec2(sin(phase+5.*scatter),cos(phase+scatter*5.))*burst*(.08+.25*abs(flight.z));
        p.z=mix(p.z,distanceFromEye-3.,s);
        float pulse=.88+.26*sin(clock*(1.6+abs(flight.z)*3.)+phase*7.);
        if(vType==1.)pulse+=1.23*pow(max(0.,cos(phase*6.283+clock*2.1)),24.);
        if(vType==3.)pulse=1.;
        float a=smoothstep(0.,.16,arrival-position.y*.81);
        if(vType>4.5){
          p.x=0.;p.z=-2.915;
          a=smoothstep(.865,.956,arrival)*(1.-smoothstep(0.,.36,scatter));
          pulse=.74+.09*cos(clock*1.9);
        }
        float dust=smoothstep(.23,.395,r)*(1.-smoothstep(.44,.725,r));
        vAlpha=mix(1.,dust*(vType==3.?0.:.38),s)*a;
        vTint=tint*pulse*(1.+flash*.68);
        float shrink=mix(1.,vType==3.?0.:.48+.29*distanceFromEye,s);
        gl_PointSize=max(1.,info.x*scale*shrink*(1.+burst*.64+flash*.13)*(.5+.5*a));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 vTint;
      varying float vType,vAlpha;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float q=dot(d,d);
        if(q>1. || vAlpha<.008)discard;
        float r=sqrt(q);
        if(vType==3.){
          vec3 n=vec3(d.x,-d.y,sqrt(1.-q));
          float top=dot(n,normalize(vec3(-.55,.72,.36)));
          float band=exp(-abs(n.y+.3+.16*n.x+.28*n.z)*21.);
          float rim=pow(q,4.);
          float glint=pow(max(0.,dot(n,normalize(vec3(-.36,.52,.81)))),43.);
          vec3 c=vTint*(.27+.68*max(0.,top)+.54*rim+.35*band+.18*n.z);
          c+=vec3(1.,.91,.72)*(glint*1.51+band*.24+.34*pow(max(0.,-n.x),6.)+.17*rim);
          c+=vec3(.56,.71,1.)*pow(max(0.,dot(n,normalize(vec3(.68,.25,.23)))),14.)*.61;
          c+=vec3(.33,.18,.04)*smoothstep(.64,.94,-n.y);
          gl_FragColor=vec4(c,vAlpha);
        }else{
          float intensity=.61*exp(-r*4.6)*(1.-q)+1.25*exp(-q*41.);
          if(vType==2.)intensity*=.56;
          if(vType==4.)intensity*=.76;
          if(vType==1.||vType==6.){
            intensity+=.81*exp(-min(abs(d.x),abs(d.y))*65.)*(1.-r);
            intensity+=.26*exp(-abs(abs(d.x)-abs(d.y))*38.)*(1.-r)*(1.-r);
          }
          if(vType==5.)intensity=.32*exp(-q*3.8)*(1.-q);
          if(vType==6.)intensity*=.52;
          vec3 glow=(vTint*intensity+vec3(.47,.43,.28)*exp(-q*122.))*vAlpha;
          gl_FragColor=vec4(glow,min(1.,max(glow.r,max(glow.g,glow.b))*.73));
        }
      }`
  });
  const obj=new T.Points(geometry(pos,{tint:[rgb,3],info:[info,3],flight:[flight,3]}),material);
  obj.frustumCulled=false;obj.renderOrder=solid?2:3;
  return obj;
}
export function createTree(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=3;
  const uni={};for(const k of ['clock','scale','scatter','aspect','arrival','flash','center','field','opening','afterglow','music'])uni[k]={value:0};
  const needles=pine(),star=crown(),baubles=ornaments(uni,true),sparks=ornaments(uni,false);
  const cloud=makeDust(uni,generator(24433));
  scene.add(needles,cloud,baubles,sparks,star);
  function resize(w,h,base,unit,dpr,middle=h*.5,field=h*.71){
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
    camera.right=w*.5/unit;camera.left=-camera.right;
    camera.top=base/unit;camera.bottom=(base-h)/unit;
    camera.updateProjectionMatrix();uni.scale.value=dpr*unit;uni.aspect.value=Math.min(w/unit,1.89);
    uni.center.value=(base-middle)/unit;uni.field.value=field/unit;
  }
  function draw(time,yaw,spread,arrival,flash,opening=1,afterglow=10,pulse=0){
    uni.music.value=pulse;
    uni.opening.value=opening;uni.afterglow.value=afterglow;
    uni.clock.value=time;uni.scatter.value=spread;uni.arrival.value=arrival;uni.flash.value=flash;
    cloud.rotation.y=needles.rotation.y=baubles.rotation.y=sparks.rotation.y=yaw;
    const amount=clamp(1-spread*1.2)*clamp(arrival*5.);
    needles.material.uniforms.growth.value=arrival;
    needles.visible=amount>.005;needles.scale.set(amount,amount,amount);
    star.visible=spread<.5&&arrival>.85;star.scale.setScalar((1-spread)*clamp((arrival-.85)/.13)*(1+flash*.19));
    star.rotation.y=sin(time*.75)*.35;
    renderer.render(scene,camera);
  }
  return {resize,draw};
}
