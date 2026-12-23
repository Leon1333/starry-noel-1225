// One still backdrop, regenerated on resize. Scene coordinates are in 1/1000 screen height.
export function paintSky(canvas) {
  const p = canvas.getContext('2d', {alpha:false});
  const W = canvas.width * 1000 / canvas.height;
  if (!W || !Number.isFinite(W)) return;
  let seed = 5092;
  function rand() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const {sin,cos,pow,abs,exp,floor,min,max} = Math;
  const sq = n => n*n;
  const field = Float32Array.from({length:512}, rand);
  function noise(n) {
    const i = floor(n), u = n-i, a = field[i&511];
    return a + (field[(i+1)&511] - a)*u*u*(3-2*u);
  }
  function drift(x) {
    return .59*noise(x)+.23*noise(x*2.94+110)+.12*noise(x*6.26+238)+.06*noise(x*14.63+453);
  }
  function haze(x,y,w,h,color) {
    p.save(); p.translate(x,y); p.scale(w,h);
    const fill = p.createRadialGradient(0,0,0,0,0,1);
    fill.addColorStop(0,color); fill.addColorStop(1,color.slice(0,7)+'00');
    p.fillStyle=fill;p.fillRect(-1,-1,2,2);p.restore();
  }
  function vertical(y,v,...colors) {
    const fill=p.createLinearGradient(0,y,0,v);
    colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c));
    return fill;
  }
  function star(x,y,s) {
    haze(x,y,s*6,s*6,'#85ceff47');
    p.fillStyle='#ecf6ffbc';p.beginPath();
    p.moveTo(x,y-s*5);p.lineTo(x+s*.49,y-s*.55);p.lineTo(x+s*3.7,y);
    p.lineTo(x+s*.49,y+s*.55);p.lineTo(x,y+s*5);p.lineTo(x-s*.49,y+s*.55);
    p.lineTo(x-s*3.7,y);p.lineTo(x-s*.49,y-s*.55);p.fill();
  }
  p.save();
  p.setTransform(canvas.height/1000,0,0,canvas.height/1000,0,0);
  p.globalAlpha=1;p.globalCompositeOperation='source-over';
  p.fillStyle=vertical(0,748,'#030816','#081427','#0a1a32','#0c213e','#182e4f','#354967');
  p.fillRect(0,0,W,1000);
  haze(W*.12,565,W*.52,340,'#4366988d');haze(W*.89,542,W*.4,346,'#445397a1');

  // Draw the curtains into a small texture. Columns sample a shared wavy arc
  // with height, hue and falloff evolving along it.
  const air=document.createElement('canvas');
  const width=air.width=min(1120,Math.ceil(W*.71)),height=air.height=408;
  const q=air.getContext('2d'), image=q.createImageData(width,height), bytes=image.data;
  for(let y=0;y<height;y++){
    const v=y/height, fade=min(1,(1-v)*6,v*11);
    for(let x=0,i=y*width*4;x<width;x++,i+=4){
      const u=x/width;
      const bend=u+(v-.38)*(.38-u*.48)+.035*sin(8*v+u*5)+.013*sin(9*v-6*u);
      const base=.47+.126*sin(7.2*bend-.4)+.055*sin(11*bend+3)+.128*(drift(5*bend)-.5);
      const h=v-base, h2=h+.15+.074*sin(9*bend+2);
      const ribs=.52+.35*drift(bend*72)+.13*noise(bend*290);
      const veil= exp(-sq(h/(h<0?.146:.047)))+.37*exp(-sq((h-.014)/.018));
      const violet=exp(-sq(h2/(h2<0?.158:.04)))+.28*exp(-sq(h/.2));
      const strength=fade*ribs*(.38+.66*sq(cos((u+.15)*3.94)))*(.55+.52*noise(bend*17));
      bytes[i]=strength*(violet*49+veil*6);
      bytes[i+1]=strength*(violet*31+veil*91);
      bytes[i+2]=strength*(violet*91+veil*70);
      bytes[i+3]=255;
    }
  }
  q.putImageData(image,0,0);
  p.globalCompositeOperation='lighter';p.drawImage(air,0,0,W,570);
  p.globalCompositeOperation='source-over';
  haze(W*.5,358,Math.min(475,W*.62),370,'#00091984');
  // Hazy stellar dust, clustered around a tilted arc.
  for(let i=0;i<W*.86;i++){
    const u=rand(),x=u*W,y=483-424*u+104*(drift(x*.012)-.5)+95*(rand()+rand()+rand()-1.5);
    const s=rand()*21+3;
    haze(x,y,s,s,rand()>.44?'#7bacdb09':'#a9a5ff09');
  }
  for(let i=0;i<W*3.15;i++){
    const x=rand()*W, y=i<W*1.5?rand()*688:483-424*x/W+122*(drift(x*.012)-.5)+103*(rand()+rand()+rand()-1.5);
    const size=.39+pow(rand(),5)*1.13;
    p.globalAlpha=(.15+.71*rand())*min(1,abs(y-80)*.01+abs(x-W*.5)*.004+.16);
    if (size>1.4 && rand()>.59)star(x,y,size);
    else{
      p.fillStyle=rand()>.8?'#ffe3a9':'#dfedff';
      p.fillRect(x,y,size,size);
    }
  }
  p.globalAlpha=1;
  haze(W*.5,92,min(W,660)*.5,133,'#0408198c');
  // Sharp mountain ridges with small snow-covered facets facing the sky.
  function mountains(k,base,amp,shade,light){
    const edge=[];
    const count=Math.ceil(W/1.1);
    p.fillStyle=shade;p.beginPath();p.moveTo(0,820);
    for(let j=0;j<=count;j++){
      const x=j*W/count;
      const t=x*.0061+83*k;
      const z=drift(t)*.66+noise(t*2)*.16+noise(t*6.8)*.13+noise(49*t)*.05;
      const y=base-amp*z-76*sq(x/W*2-1)+2*(rand()-.5);
      p.lineTo(x,y);edge.push(y);
    }
    p.lineTo(W,820);p.closePath();p.fill();
    if(light){
      p.save();p.clip();p.fillStyle=light;
      for(let j=1;j<count;j++){
        const x=j*W/count,y=edge[j], sl=edge[min(j+7,count)]-edge[max(j-7,0)];
        if(sl<-.2&&rand()<.74)continue;
        const d=max(3,3+sl*.66+noise(x*.21)*25+rand()*12);
        const tilt=.2+1.16*noise(x*.041)-.86*noise(x*.067);
        p.globalAlpha=.08+rand()*.25;
        p.beginPath();p.moveTo(x-1,y-1);p.lineTo(x+4,y+1);
        p.lineTo(x+tilt*d*.55+rand()*6,y+d*.4);
        p.lineTo(x+tilt*d,y+d);
        p.lineTo(x+tilt*d*.6-rand()*4,y+d*.66);
        p.lineTo(x+tilt*d*.3,y+d*.4);p.fill();
      }
      p.restore();
    }
  }
  mountains(1,710,158,'#324666','#a3bed9');mountains(2,731,128,'#243a57','#7d9abd');
  haze(W*.5,650,W*.79,116,'#5d759a70');
  mountains(3,746,95,'#152c48');
  function spruce(x,y,h,col){
    const w=h*(.105+.082*rand());
    p.fillStyle=col;p.beginPath();p.moveTo(x,y-h);
    for(let s=1;s>=-1;s-=2){
      if(s<0)p.lineTo(x,y);
      for(let i=1;i<=9;i++){
        const t=(s===1?i:10-i)/10;
        const a=x+s*w*t*(.76+.5*rand()), b=y+h*(t-1);
        if(s<0)p.lineTo(x+.35*(a-x),b-h*.032);
        p.lineTo(a,b+h*.05*rand());
        if(s>0)p.lineTo(x+.35*(a-x),b-h*.032);
      }
    }
    p.fill();
  }
  for(let k=0;k<3;k++){
    const color=['#142944','#0f223a','#0b192e'][k];
    const snow=['#456385','#344d70','#142844'][k];
    const slope=x=>720+k*27+sin(5*x/W+k*5)*8-45*sq(2*x/W-1)-drift(.009*x+39*k)*25;
    for(let x=-10;x<W+16;x+=1.4+k*.75){
      const cut=k===2?min(1,.16+min(abs(x-W*.105),abs(x-W*.88))*0.025):1;
      const height=cut*(12+34*rand())*(.63+.78*noise(x*.023))*(1+sq(x/W*2-1)*k*.67);
      spruce(x,slope(x)+4,height,color);
    }
    p.fillStyle=vertical(650,784,snow,color);p.beginPath();p.moveTo(0,875);
    for(let x=0;x<=W+1;x+=1)p.lineTo(x,slope(x));
    p.lineTo(W,875);p.closePath();p.fill();
    if(k===1)for(const f of [.105,.873,.906]){
      const x=W*f,y=slope(x)+4,scale=f===.906?.62:1;
      p.save();p.translate(x,y);p.scale(scale,scale);
      haze(0,-2,22,11,'#feac616a');
      p.fillStyle='#141e2d';p.fillRect(-8,-8,15,8);
      p.beginPath();p.moveTo(-10,-7);p.lineTo(-4,-13);p.lineTo(5,-13);p.lineTo(10,-7);p.fill();
      p.fillStyle='#798b9f';p.beginPath();p.moveTo(-3,-13);p.lineTo(6,-13);p.lineTo(10,-8);p.lineTo(1,-8);p.fill();
      p.globalCompositeOperation='lighter';
      for(const a of [-6,-2,3]){
        p.fillStyle='#ffcb78';p.fillRect(a,-5,1.7,2.6);
        haze(a,-4,5,5,'#ffa236a1');
      }
      p.restore();
    }
  }
  p.fillStyle=vertical(720,902,'#4d6581','#223d5a','#11243d','#081526');
  p.beginPath();p.moveTo(0,1000);
  for(let x=0;x<=W+1;x++)p.lineTo(x,761+10*sin(x/W*5)-24*sq(x/W*2-1)-9*noise(x/W*4));
  p.lineTo(W,1000);p.fill();
  haze(W*.5,790,min(423,W*.56),36,'#a0bede7a');
  haze(W*.5,791,min(242,W*.36),26,'#ffbc6f5e');
  for(let i=0;i<W*.78;i++){
    const x=rand()*W,y=771+59*rand(),s=rand()**3;
    p.fillStyle=rand()>.84?'#f6d8a583':'#bfd8f342';p.fillRect(x,y,1+s*3,.35+s*.66);
  }
  haze(W*.5,831,W*.68,42,'#07192c77');
  p.fillStyle=vertical(794,985,'#040e1d00','#061223a8','#040e1df0','#030b17');
  p.fillRect(0,794,W,206);
  p.restore();
}
