// Three strands of light wind around the same axis as the photographs.
// Canvas keeps the opening visible on phones without WebGL 2.
const tau=2*Math.PI,{sin,cos,exp,min,max}=Math;
function smooth(x){x=max(0,min(1,x));return x*x*(3-2*x)}
const sparks=Array.from({length:260},(_,i)=>({a:tau*((i*.618034)%1),h:i/260,r:(i*.3281)%1}));
function glow(g,x,y,w,h,color){
  g.save();g.translate(x,y);g.scale(w,h);
  const gradient=g.createRadialGradient(0,0,0,0,0,1);
  gradient.addColorStop(0,color);gradient.addColorStop(.28,color+'85');gradient.addColorStop(1,color+'00');
  g.fillStyle=gradient;g.fillRect(-1,-1,2,2);g.restore();
}
export function lightSpiral(g,w,base,unit,e){
  if(e<.35)return;
  const turn=(e-.35)/.65,up=smooth((e-.425)/.49),head=base-unit*up*1.045;
  const strength=smooth((e-.35)/.12)*(1-smooth((e-.84)/.155));
  const x=w*.5;
  g.save();g.globalCompositeOperation='lighter';
  g.globalAlpha=.6*strength;
  glow(g,x,base,unit*.43,unit*.047,'#ffb643');
  glow(g,x,(base+head)/2,unit*.028,unit*(up*.6+.045),'#ffbb53');
  g.lineCap='round';
  for(let arm=0;arm<3;arm++){
    const k=arm/3;
    g.beginPath();
    for(let j=0;j<=150;j++){
      const h=up*j/150;
      const phase=tau*(k+turn*2.12-h*2.52);
      const radius=.009+(.35-.24*h)*(1-.86*smooth(j/150))*smooth(turn*5);
      const sx=x+unit*radius*cos(phase),sy=base-unit*(h*1.045+.14*radius*sin(phase));
      if(j===0)g.moveTo(sx,sy);else g.lineTo(sx,sy);
    }
    g.strokeStyle=arm===2?'#ffebbc':'#ffab34';
    for(const [a,thickness] of [[.07,10],[.14,4],[.92,1.12]]){
      g.lineWidth=thickness;g.globalAlpha=a*strength;g.stroke();
    }
  }
  for(const p of sparks){
    const h=(turn*1.64+p.h)%1;
    const phi=p.a+tau*(h*2.4+turn);
    const rad=(.043+.36*p.r)*(1-.7*h);
    g.globalAlpha=strength*min(1,5*(1-h));
    g.fillStyle=p.r<.3?'#ffbd63':'#ffedb7';
    const sx=x+unit*rad*cos(phi),sy=base-unit*(up*h*1.06+.12*rad*sin(phi));
    const s=.7+1.6*p.r;
    g.fillRect(sx,sy,s,s);
  }
  const flare=exp(-(((e-.91)/.044)**2));
  g.globalAlpha=strength*.8+.18*flare;
  glow(g,x,head,unit*.077,unit*.077,'#ffa332');
  glow(g,x,head,unit*(.25+.36*flare),unit*.005,'#ffde8c');
  glow(g,x,head,unit*.006,unit*(.067+.11*flare),'#fff5cc');
  if(e>.886){
    const t=smooth((e-.886)/.114);
    for(const p of sparks.slice(0,90)){
      const r=unit*t*(.055+.14*p.r);
      g.globalAlpha=(1-t)*(.52+p.r*.47);
      g.fillStyle='#ffe089';
      g.fillRect(x+r*cos(p.a),base-1.045*unit+r*sin(p.a)+15*t*t,1.4,1.4);
    }
  }
  g.restore();
}
