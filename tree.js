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
      varying float level;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        float rim=0.74+0.26*sin(position.y*63.+position.x*16.);
        level=position.y;
        vColor=color*rim+vec3(0.003,0.043,0.048);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying vec3 vColor;varying float level;uniform float growth;
      void main(){
        float edge=growth*1.15-level;
        if(edge<0.)discard;
        gl_FragColor=vec4(vColor+vec3(.86,.55,.16)*exp(-edge*35.),1.);
      }`
  });
  return new T.Mesh(geometry(pos,{color:[color,3]}),material);
}
function crown(){
  const xyz=[],colors=[],v=[];
  for(let j=0;j<10;j++){
    const a=j*PI/5,r=j%2?.027:.061;
    v.push([sin(a)*r,cos(a)*r,0]);
  }
  const palette=[[1,.98,.77],[.95,.56,.13],[1,.85,.43],[1,.7,.2]];
  for(let j=0;j<10;j++){
    xyz.push(0,0,.024,...v[j],...v[(j+1)%10]);
    colors.push(1,1,.93,...palette[j%4],...palette[j%4]);
  }
  const m=new T.Mesh(geometry(xyz,{color:[colors,3]}),new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,
    vertexShader:'varying vec3 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}'
  }));
  m.position.y=1.045;
  return m;
}
function ornaments(uniforms,solid){
  const rng=generator(solid?881:9),pos=[],rgb=[],info=[],flight=[];
  const add=(x,y,z,size,col,type,phase=rng()*tau)=>{
    pos.push(x,y,z);rgb.push(...col);info.push(size,type,phase);
    const a=rng()*tau,r=pow(rng(),.53)*.56;
    flight.push(sin(a)*r,cos(a)*r,rng()-.5);
  };
  const gold=[1,.54,.13],light=[1,.82,.45],white=[.73,.9,1];
  for(let j=0;j<(solid?124:1400);j++){
    const b=Math.sqrt(rng()),rad=(.04+.341*b)*(.86+.17*rng()),a=tau*rng(),s=rng();
    const col=solid?(s<.48?[.94,.066,.11]:s<.86?[1,.64,.19]:white):(s<.48?gold:s<.85?light:s<.96?white:[1,.125,.048]);
    add(sin(a)*rad,.99-b*.954,cos(a)*rad,solid?.011+.023*rng():.012+.063*pow(rng(),2.8),col,solid?3:s>.94?1:0);
  }
  if(!solid){
    for(let i=0;i<=2150;i++){
      const t=i/2150,a=t*5.1*tau+1.12,r=.079+.344*t;
      const big=i%40===0;
      add(r*sin(a),.969-t*.91-.026*cos(a),r*cos(a),big?.066:i%8?.012:.026,big?light:gold,big?1:2,t);
    }
    for(let j=0;j<390;j++){
      const y=rng(),a=tau*rng(),r=.06+.38*(1-y)+.13*rng();
      add(sin(a)*r,y,cos(a)*r,.003+.018*rng(),rng()<.56?gold:white,4);
    }
    add(0,1.045,0,.32,[1,.54,.15],5);
    add(0,1.045,.03,.195,[1,.86,.43],6);
  }
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:solid,depthTest:true,
    premultipliedAlpha:!solid,blending:solid?T.NormalBlending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 tint,info,flight;
      uniform float clock,scale,scatter,aspect,arrival,flash;
      varying vec3 vTint;
      varying float vType,vAlpha;
      void main(){
        vType=info.y;
        vec4 p=modelViewMatrix*vec4(position,1.);
        float time=clock,ang=info.z;
        float mixRate=smoothstep(0.,.91,scatter);
        float burst=sin(scatter*3.14159);
        p.xy+=vec2(sin(ang+clock),cos(clock+ang))*burst*.17;
        if(vType==4.) p.xy+=.023*vec2(sin(ang+clock*.5),cos(clock*.48+ang));
        vec2 target=vec2(flight.x*aspect,flight.y*1.02+0.51);
        target+=vec2(sin(time*.32+ang),cos(time*.5+ang))*.05;
        p.xy=mix(p.xy,target,mixRate);
        p.z=mix(p.z,flight.z-3.,mixRate);
        float pulse=.84+.23*sin(time*(1.45+abs(flight.z)*2.)+ang*7.);
        if(vType==2.||vType==1.)pulse+=1.45*pow(max(0.,cos(ang*6.283+time*2.3)),24.);
        if(vType==3.)pulse=1.;
        float a=smoothstep(0.,.22,arrival-position.y*.73);
        if(vType>4.5)a*=1.-mixRate;
        if(vType>4.5)pulse=1.+.1*cos(time*2.);
        if(vType==3.)a*=.94;
        vAlpha=(1.-mixRate*.25)*a;
        vTint=tint*pulse*(1.+flash*1.6);
        gl_PointSize=max(1.,info.x*scale*(1.+burst*.6+flash*.22)*(.45+.55*a));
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
          float diff=max(0.,dot(n,normalize(vec3(-.4,.8,.48))));
          float spec=pow(max(0.,dot(n,normalize(vec3(-.34,.51,.8)))),35.);
          vec3 c=vTint*(.39+diff*.66+.36*pow(q,5.))+spec*.95;
          c+=vec3(.3,.17,.09)*smoothstep(.85,1.,-n.y)+vec3(.14,.19,.23)*pow(max(0.,n.y),8.);
          gl_FragColor=vec4(c,vAlpha);
        }else{
          float intensity=.64*exp(-r*4.2)*(1.-q)+1.32*exp(-q*57.);
          if(vType==2.)intensity*=.79;
          if(vType==4.)intensity*=.72;
          if(vType==1.||vType==6.)intensity+=.63*exp(-min(abs(d.x),abs(d.y))*64.)*(1.-r);
          if(vType==5.)intensity=.37*exp(-q*5.2)*(1.-q);
          if(vType==6.)intensity*=.68;
          vec3 glow=(vTint*intensity+vec3(.48,.46,.34)*exp(-q*170.))*vAlpha;
          gl_FragColor=vec4(glow,min(1.,max(glow.r,max(glow.g,glow.b))*.77));
        }
      }`
  });
  const obj=new T.Points(geometry(pos,{tint:[rgb,3],info:[info,3],flight:[flight,3]}),material);
  obj.frustumCulled=false;obj.renderOrder=solid?1:2;
  return obj;
}
export function createTree(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=3;
  const uni={};for(const k of ['clock','scale','scatter','aspect','arrival','flash'])uni[k]={value:0};
  const needles=pine(),star=crown(),baubles=ornaments(uni,true),sparks=ornaments(uni,false);
  scene.add(needles,baubles,sparks,star);
  function resize(w,h,base,unit,dpr){
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
    camera.right=w*.5/unit;camera.left=-camera.right;
    camera.top=base/unit;camera.bottom=(base-h)/unit;
    camera.updateProjectionMatrix();uni.scale.value=dpr*unit;uni.aspect.value=w/unit;
  }
  function draw(time,yaw,spread,arrival,flash){
    uni.clock.value=time;uni.scatter.value=spread;uni.arrival.value=arrival;uni.flash.value=flash;
    needles.rotation.y=baubles.rotation.y=sparks.rotation.y=yaw;
    const amount=clamp(1-spread*1.2)*clamp(arrival*5.);
    needles.material.uniforms.growth.value=arrival;
    needles.visible=amount>.005;needles.scale.set(amount,amount,amount);
    star.visible=spread<.82&&arrival>.85;star.scale.setScalar((1-spread)*clamp((arrival-.85)/.13)*(1+flash*.19));
    star.rotation.y=sin(time*.75)*.35;
    renderer.render(scene,camera);
  }
  return {resize,draw};
}
