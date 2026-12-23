// This transparent canvas shares the scene's CSS coordinate system. The
// caller sets the backing-store scale once per resize.
const {sin,cos,min,max,abs,PI}=Math;
const clamp=n=>max(0,min(1,n));
function smooth(n){const u=clamp(n);return u*u*(3-2*u)}
let seed=122503;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const dust=Array.from({length:350},()=>({
  x:random(),y:random(),z:random(),a:random()*2*PI,r:random(),v:random(),
  spread:random()+random()+random()-1.5
}));

// Paint the falloffs just once, not once per flake and frame.
function stamp(stops,ray=false){
  const c=document.createElement('canvas');
  c.width=c.height=64;
  const g=c.getContext('2d'),fill=g.createRadialGradient(32,32,0,32,32,32);
  for(const [stop,color] of stops)fill.addColorStop(stop,color);
  g.fillStyle=fill;g.fillRect(0,0,64,64);
  if(ray){
    g.fillStyle='#fffbeaeb';
    g.beginPath();
    g.moveTo(32,0);g.lineTo(34,30);g.lineTo(57,32);g.lineTo(34,34);
    g.lineTo(32,64);g.lineTo(30,34);g.lineTo(7,32);g.lineTo(30,30);g.fill();
  }
  return c;
}
let brush;
function brushes(){
  return {
    snow:stamp([[0,'#ffffff'],[.26,'#eef9ffea'],[.57,'#dcf2ff5a'],[1,'#d1eaff00']]),
    mist:stamp([[0,'#eafaffcc'],[.35,'#cbeaff80'],[.6,'#c8eaff37'],[1,'#b8ddff00']]),
    silver:stamp([[0,'#ffffff'],[.11,'#efffff'],[.3,'#72cfff97'],[.57,'#5598ff42'],[1,'#4c80ff00']]),
    glint:stamp([[0,'#fffced'],[.18,'#ffeabd96'],[.46,'#ffb87a4a'],[1,'#ff8f3700']],true),
    amber:stamp([[0,'#fffadc'],[.12,'#ffde95'],[.39,'#ffaf477e'],[1,'#ff872300']]),
    glow:stamp([[0,'#ffcf79c9'],[.39,'#ffa6417e'],[1,'#ff833000']])
  };
}

function reflection(g,b,W,H,base,unit,t,strength){
  if(strength<.01)return;
  const size=min(W*.88,unit*.88),cx=W*.5;
  // Anchor the reflection at the feet of the tree, even on very tall phones.
  const start=max(base-unit*.009,H*.741),height=min(.218*unit,H*.915-start);
  if(height<1)return;
  g.globalAlpha=.42*strength;
  g.drawImage(b.glow,cx-size*.5,start-height*.23,size,height*.68);
  g.globalAlpha=.31*strength;
  g.drawImage(b.glow,cx-size*.22,start-height*.43,size*.44,height*1.48);
  // Reflections from the central light and several nearby boughs are
  // fragmented by small waves. A different phase for each avoids strobing.
  const n=min(143,78+unit*.068);
  for(let i=0;i<n;i++){
    const p=dust[i],q=p.y*p.y;
    const phase=t*(.68+p.r*.77)+p.a;
    const offset=p.spread*(.13+.06*q)+.105*sin(5*i)+.007*sin(phase*2.1);
    const x=cx+size*offset, y=start+height*q+.85*sin(phase);
    const w=(2.5+p.v*16)*(.75+.58*q)*min(1.7,unit/445);
    const h=.7+1.82*p.z;
    g.globalAlpha=strength*(1-q)**1.43*(.22+.77*p.z)*(.7+.3*cos(phase*2.3));
    g.drawImage(b.amber,x-w/2,y-h/2,w,h);
    if(i%7===1){
      g.globalAlpha*=.43;
      g.drawImage(b.glow,x-w,y-h*2,w*2,h*4);
    }
  }
}

// The lightweight path has no WebGL particle field. Soft local clusters
// fill in the photo cloud and trail the upward movement during the opening.
function softClusters(g,b,W,H,base,unit,t,d,entrance,beat){
  const opening=smooth((entrance-.13)/.31)*(1-smooth((entrance-.81)/.19));
  const scatter=smooth(d),strength=max(opening,scatter);
  if(strength<.006)return;
  const span=min(W*.96,H*1.28);
  const count=min(292,135+W*.14);
  const lift=smooth((entrance-.36)/.59);
  for(let i=0;i<count;i++){
    const p=dust[i],cloud=dust[317+i%19];
    const q=(p.y+t*(.069+p.z*.04))%1;
    const a=cloud.a+t*(.24+cloud.r*.19)+.81*p.spread;
    const v=.27*cloud.y+.73*q;
    const radius=(.37-.19*v)*(.47+.68*cloud.x);
    const seedX=unit*(radius*sin(a+v*2.1)+p.spread*.064);
    const seedY=base-unit*(v*(.35+lift*.83)+.06*cloud.v);
    const endX=span*((cloud.x-.5)*.95+.145*p.spread+.064*sin(a+t*.21));
    const endY=H*(.143+cloud.y*.654+.047*sin(a+p.r*4)+.081*(q-.5));
    const x=W*.5+seedX*(1-scatter)+endX*scatter;
    const y=seedY*(1-scatter)+endY*scatter;
    const flake=i%23===0;
    const s=(flake?9:1.35+6*p.r**3)*(1+beat*.22);
    g.globalAlpha=clamp(strength*smooth(6*q)*smooth(6*(1-q))*
      (.64+.33*sin(t*(.59+p.v)+p.a))*(.7+.3*p.x+beat*.15));
    g.drawImage(flake?b.glint:b.silver,x-s,y-s,2*s,2*s);
  }
}

// Keep the return gesture's signature even on phones rendering the still pine.
function wishDust(g,b,W,base,unit,age,beat){
  if(age<=0||age>3.7)return;
  for(let i=0;i<dust.length;i++){
    const p=dust[i],q=p.a+.09*age;
    const focus=smooth((age-.23*p.x)/1.23)*(1-smooth((age-1.58-.23*p.x)/1.77));
    const wind=p.spread*(.012+.22*(1-focus));
    const x=W*.5+unit*(.1824*sin(q)**3+wind);
    const y=base-unit*(.976+.0114*(13*cos(q)-5*cos(q*2)-2*cos(q*3)-cos(q*4))+
      (p.y-.5)*(.025+.55*(1-focus)));
    const r=(1.65+3.1*p.z**3+(i%13===0?4:0))*min(1.6,unit/410);
    g.globalAlpha=clamp(focus*(.47+.47*p.r+.12*sin(p.a+age*4)+.18*beat));
    g.drawImage(i%13===0?b.glint:i%3?b.amber:b.snow,x-r,y-r,r*2,r*2);
  }
}
export function paintAir(canvas,W,H,base,unit,t,d,arrival,entrance,pulse,lite,reduce,age){
  const g=canvas.getContext('2d');
  g.clearRect(0,0,W,H);
  if(unit<1||W<1||H<1)return;
  const b=brush||(brush=brushes());
  const beat=reduce?0:clamp(pulse||0);
  if(reduce)t=0;
  g.save();
  g.globalCompositeOperation='lighter';
  reflection(g,b,W,H,base,unit,t,clamp((1-d)*smooth(arrival*2.6)*(.87+.13*beat)));
  if(lite){
    softClusters(g,b,W,H,base,unit,t,d,entrance,beat);
    if(!reduce)wishDust(g,b,W,base,unit,age,beat);
  }
  const amount=min(reduce?76:245,64+W*H/4150);
  // Sharp, slow points in the distance and larger, softer flakes near the lens.
  for(let i=0;i<amount;i++){
    const p=dust[i],z=p.z*p.z;
    const y=(p.y*(H+36)+t*(5+26*z))%(H+36)-18;
    const x=p.x*(W+46)-23+(5+17*z)*sin(p.a+t*(.32+.47*p.v))+6*sin(t*.55+p.r*9);
    if(x< -15||x>W+15)continue;
    const edge=clamp(abs(x-.5*W)/unit*2.44);
    const veil=(.24+.76*smooth(y/(H*.2)))*(1-.84*smooth((y/H-.76)/.18));
    const twinkle=.79+.21*sin(t*(.69+p.v*1.1)+p.a);
    const near=z>.84,glitter=i%21===0;
    let s=near?3+6*p.r:1.09+z*2.31+p.v*.68;
    if(glitter)s=4.4+p.v*4.7+beat*1.55;
    g.globalAlpha=clamp(veil*twinkle*(.44+.56*edge)*(near?.24:.46+.48*p.v)*(1+.24*beat));
    g.drawImage(glitter?b.glint:near?b.mist:b.snow,x-s,y-s,2*s,2*s);
  }
  // A handful of airborne golden motes pick up the light of the branches.
  const intensity=(1-.6*d)*arrival*(.77+.23*beat);
  if(intensity>.01)for(let i=0;i<38;i++){
    const p=dust[250+i],v=(p.y+t*(.052+.042*p.r))%1;
    const x=W*.5+unit*((p.x-.5)*(1.01-.49*v)+.044*sin(t*.61+p.a));
    const y=base-unit*(.88*v+.03);
    const size=(2.6+4.7*p.r)*(1+beat*.22);
    g.globalAlpha=intensity*(.52+.35*sin(t*1.65+p.a))*sin(PI*v);
    g.drawImage(b.amber,x-size,y-size,size*2,size*2);
  }
  g.restore();
}
