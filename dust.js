import * as T from './vendor/three.module.min.js';

// One point cloud keeps its identity from the first airborne snow to the
// last spark. Normalize to the tree height; the camera never scales faces.
export function makeDust(uniforms,random){
  const count=26300,xyz=new Float32Array(count*3),seeds=new Float32Array(count*4);
  const {sin,cos,pow,PI}=Math;
  const fuzz=()=>random()+random()+random()-1.5;
  for(let i=0;i<count;i++){
    const u=random(),id=random(),a=random()*2*PI;
    const lift=.02+.98*u;
    const cluster=.45+.35*sin(u*14+1)+.24*cos(31*u);
    const drift=(id<.49?.025:id<.83?.095:.19)*(.55+random())*fuzz();
    let theta=a,y=lift,radius=.049+.345*(1-lift)+drift;
    if(id<.57){
      // Asymmetric wind-blown swathes, widening into loose plumes.
      theta=u*17.6+.76*sin(u*8.9)+.44+.37*fuzz()+.25*cluster;
      y=lift+.012*sin(4*theta)+fuzz()*(.012+.048*cluster);
      radius+=.015+.018*sin(u*21)+.008*fuzz();
    }
    if(id>.935){
      // Outer snow and suspended crystals.
      radius=.08+.42*random();y=1.17*random()-.095;
    }
    xyz.set([sin(theta)*radius,y,cos(theta)*radius],i*3);
    seeds.set([random(),random(),id,pow(random(),5)],i*4);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.BufferAttribute(xyz,3));
  geom.setAttribute('grain',new T.BufferAttribute(seeds,4));
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,premultipliedAlpha:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock,scale,scatter,aspect,center,field,opening,afterglow,music;
      attribute vec4 grain;
      varying vec3 colorDust;
      varying float softness;
      const float TAU=6.283185;
      mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
      void main(){
        float u=grain.x,b=grain.y,id=grain.z,k=grain.w;
        float a=b*TAU,t=clock,p=TAU*u;
        vec4 home=modelViewMatrix*vec4(position,1.);
        float w=.003+.014*smoothstep(.47,.94,id);
        home.xyz+=vec3(sin(a+1.12*t),cos(p+.86*t),cos(a+p+.75*t))*w;
        home.xz=rot(.078*sin(t*.63+position.y*6.)+.095*t)*vec2(home.x,home.z+3.);
        home.z-=3.;
        float born=.29+.18*u+.08*position.y;
        float mixIn=smoothstep(born,.629+.127*u+.195*position.y,opening);
        float pouring=sin(mixIn*3.14159);
        float s=smoothstep(0.,1.,scatter);
        float explode=sin(3.14159*s);
        vec3 pos=home.xyz;
        if(opening<1.){
          float v=fract(u+t*.052);
          float side=step(.5,b)*2.-1.;
          float drift=cos(a*21.+t*.63)*(.011+id*.095)+sin(p*20.+a)*.077*id;
          vec3 stream=vec3((.60-v*.57)*side*aspect+drift,
               center+field*(.53-.93*v+.11*sin(6.9*v+side)+drift),-3.+.6*cos(a));
          pos=mix(stream,pos,mixIn);
          float rise=sin(3.14159*mixIn);
          pos.y-=rise*(.14+.16*b);
          pos.xz+=vec2(.20*rise*sin(a),.08*rise*cos(a));
          pos.xz=rot(-rise*3.4+mixIn*6.283185)*vec2(pos.x,pos.z+3.);
          pos.z-=3.;
        }
        // During scatter the snow becomes a tilted, loose galaxy with a
        // darker central well and a pair of luminous, turbulent eddies.
        float mass=fract(u+.12*b);
        float rad=.258+.393*mass+.078*cos(19.*p+a)*id;
        float az=mass*7.05+(b<.5?0.:3.14159)+sin(a*21.)*(.24+id*1.35)+.19*t;
        float z=sin(3.*az+.52*t+6.*id)*.06+.23*(id-.5);
        vec3 galaxy=vec3(rad*cos(az)*aspect,center+(rad*.87*sin(az)+.098*cos(az)+z*.6)*field,-3.+z*.96+.34*sin(az));
        galaxy.y+=.044*sin(3.*az+t);
        pos=mix(pos,galaxy,s);
        pos.xy+=explode*vec2(sin(az+4.7*s),cos(az+4.7*s))*(.06+.165*id);
        float finale=0.;
        if(afterglow>0. && afterglow<3.9 && id>.76){
          float age=afterglow-.25*u;
          finale=smoothstep(0.,1.23,age)*(1.-smoothstep(1.58,3.35,age));
          float q=a+age*.075;
          vec2 heart=vec2(16.*pow(abs(sin(q)),3.)*sign(sin(q)),
            13.*cos(q)-5.*cos(2.*q)-2.*cos(3.*q)-cos(4.*q))*.0114;
          vec3 sparks=vec3(heart.x,.976+heart.y,-2.64);
          sparks.xy+=vec2(cos(41.*p),sin(56.*a+p))*(.004+.046*(1.-id)*4.)*u;
          sparks.y+=.05*age*(1.-finale);
          pos=mix(pos,sparks,finale);
        }
        float phase=.71+.32*sin(t*(1.3+u*1.9)+a*17.);
        float depth=smoothstep(-.36,.46,pos.z+3.);
        float size=(.00144+.0053*k+.00094*b)*(1.+.79*depth*k);
        float bright=.25+.53*phase+.23*k;
        float glow=smoothstep(.98,1.,k);
        float start=smoothstep(.0,.104,opening);
        float mist=mix(.61,.88,smoothstep(.26,.52,opening));
        bright*=start*mix(mist,1.,mixIn);
        bright*=mix(.755+.20*pouring+.37*explode,.64*smoothstep(.22,.34,rad),s);
        bright*=mix(.73,1.,depth);
        vec3 frost=mix(vec3(.275,.51,1.),vec3(.86,.94,1.),smoothstep(.21,.93,id+b*.44));
        vec3 amber=mix(vec3(1.,.48,.164),vec3(1.,.922,.765),smoothstep(.24,.78,u));
        vec3 shell=mix(amber,frost,smoothstep(.52,.92,id));
        vec3 energy=mix(frost,shell,mixIn);
        energy=mix(energy,mix(frost,amber,smoothstep(.59,.71,u)),s);
        energy=mix(energy,vec3(1.,.54+.35*b,.39+.29*b),finale);
        bright+=.095*finale;
        float rim=abs((pos.y-center)/field);
        bright*=1.-smoothstep(.417,.565,rim)*max(s,1.-mixIn);
        bright*=1.+music*(.20+.61*k);
        colorDust=energy*bright;
        softness=.64*glow+.22*k;
        gl_PointSize=max(1.,scale*size*(.93+.19*pouring+.25*explode+.57*glow+.23*music*k));
        gl_Position=projectionMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 colorDust;
      varying float softness;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float q=dot(uv,uv);
        if(q>1.)discard;
        float power=mix(1.-smoothstep(.0,.94,q),.48*exp(-q*2.8)+.87*exp(-q*32.),softness);
        vec3 light=power*colorDust;
        gl_FragColor=vec4(light,min(1.,.36*max(light.r,max(light.g,light.b))));
      }`
  });
  const dust=new T.Points(geom,mat);
  dust.frustumCulled=false;
  dust.renderOrder=4;
  return dust;
}
