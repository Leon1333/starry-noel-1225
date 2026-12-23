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
  const {sin,cos,pow,abs,exp,floor,round,min,max} = Math;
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
  const mix=(a,b,k)=>a+(b-a)*k;
  const limit=x=>min(1,max(0,x));
  const wide=limit((W-480)/900), px=canvas.height/1000;
  const shore=740;
  const dust=Float32Array.from({length:128*128},rand);
  function grain(x,y){
    const i=floor(x),j=floor(y),u=x-i,v=y-j;
    const a=i&127,b=(i+1)&127,c=(j&127)<<7,d=((j+1)&127)<<7;
    return mix(mix(dust[c+a],dust[c+b],u),mix(dust[d+a],dust[d+b],u),v);
  }
  function line(x,y,u,v,color,size){
    p.beginPath();p.moveTo(x,y);p.lineTo(u,v);p.lineWidth=size;p.strokeStyle=color;p.stroke();
  }
  function shape(color,...points){
    p.beginPath();
    for(let k=0;k<points.length;k+=2)p.lineTo(points[k],points[k+1]);
    p.closePath();p.fillStyle=color;p.fill();
  }
  function texture(w,h,paint){
    const layer=document.createElement('canvas');
    layer.width=w;layer.height=h;
    const q=layer.getContext('2d'),image=q.createImageData(w,h);
    paint(image.data,w,h);q.putImageData(image,0,0);
    return layer;
  }
  // Sky. The lower edge of a curtain twists more sharply than its soft
  // upper rays. The dust lane crosses the two folds diagonally.
  p.fillStyle=vertical(0,715,'#02081a','#071531','#0c1f42','#143159','#385583','#635979');
  p.fillRect(0,0,W,1000);
  const sky=texture(min(802,Math.ceil(W*.68)),296,(pixels,w,h)=>{
    for(let y=0;y<h;y++){
      const v=y/h,fade=limit(min((1-v)*8,v*9));
      const skew=sin(v*9.5)*.019;
      for(let x=0,i=y*w*4;x<w;x++,i+=4){
        const u=x/w;
        const b=u+(v-.4)*(.41-.75*u)+skew+.014*sin(7.5*u+v*5.9);
        const edge=.395+.132*sin(7.4*b-.58)+.094*cos(10.9*b-1.38)+.10*(drift(b*5)-.5);
        const d=v-edge,fold=d-.085*sin(b*11.2+1)-.055;
        const ribs=.5+.39*drift(b*57)+.14*noise(b*306);
        const thick=exp(-sq(d/(d<0?.215:.045)));
        const silk=exp(-sq((d+.022)/.038))+.63*exp(-sq(fold/(fold<0?.12:.019)));
        const violet=exp(-sq((d+.166)/.15))+.48*exp(-sq(fold/.22));
        const energy=fade*ribs*(.22+.84*sq(cos(u*3.45-.04)))*(.64+.60*noise(b*9));
        const lane=abs(v-.69+u*.64-.094*noise(5*u));
        const mist=fade*exp(-sq(lane/.19))*(.58*grain(12*u,9*v)+.32*grain(29*u,23*v)+.18*grain(127*u,91*v));
        const lum=max(0,mist-.18);
        pixels[i]=energy*violet*29+lum*33;
        pixels[i+1]=energy*(violet*22+thick*88+silk*36)+lum*54;
        pixels[i+2]=energy*(violet*58+thick*39+silk*15)+lum*81;
        pixels[i+3]=255;
      }
    }
  });
  p.globalCompositeOperation='lighter';p.drawImage(sky,0,0,W,620);p.globalCompositeOperation='source-over';
  haze(W*.5,322,min(494,W*.6),393,'#00081ca0');
  haze(W*.15,563,W*.37,159,'#4f85bf78');haze(W*.83,510,W*.27,170,'#b2869961');
  for(let i=0;i<W*4.2;i++){
    const u=rand(),x=u*W;
    const y=i<W*1.67?rand()*630:620*(.69-.64*u+.094*noise(5*u))+120*(rand()+rand()+rand()-1.5);
    const s=.34+pow(rand(),8)*1.18;
    p.globalAlpha=(.23+.73*rand())*min(1,abs(y-80)*.009+abs(x-W*.5)*.004+.15);
    if(s>1.354&&rand()>.67)star(x,y,s);
    else{
      p.fillStyle=rand()>.86?'#ffdfa8':'#e4f4ff';
      p.fillRect(x,y,s,s);
    }
  }
  p.globalAlpha=1;
  haze(W*.5,80,min(W,675)*.5,145,'#03091c97');
  // Snow-covered ridges. A small height field is sampled at three scales
  // for the large shadow planes, ridgelines and fine rock striations.
  function mountain(profile,k,shadow,snow,foot){
    const start=408;
    const map=texture(min(1580,Math.ceil(W*1.21)),327,(pixels,w,h)=>{
      const ridge=new Float32Array(w);
      let j=0;
      for(let x=0;x<w;x++){
        const u=.16*(1-wide)+x/w*(.68+.32*wide),t=x*W/w;
        while(profile[j+2]<u)j+=2;
        const level=mix(profile[j+1],profile[j+3],(u-profile[j])/(profile[j+2]-profile[j]));
        const crags=38*(noise(k+t*.034)-.5)+19*(noise(k+t*.096)-.5)+8*(noise(t*.176)-.5)+5*rand();
        ridge[x]=mix(579,level,.56+.44*wide)+crags*(.73+.27*wide);
      }
      // A narrow screen compresses the horizontal profile. Round steep
      // notches without blurring the highlights on the snow itself.
      if(wide<.9){
        const slopes=ridge.slice(),s=round(3+4*(1-wide));
        for(let x=s;x<w-s;x++){
          let smooth=0;
          for(let j=-s;j<=s;j++)smooth+=slopes[x+j];
          ridge[x]=mix(slopes[x],smooth/(2*s+1),.78*(1-wide));
        }
      }
      const relief=(x,l)=>ridge[min(w-1,max(0,floor(x+l)))]-ridge[min(w-1,max(0,floor(x-l)))];
      for(let x=0;x<w;x++){
        const u=x/w,sign=u<.5?1:-1;
        const tilt=(.29*sin(31*u+k)+.37*sin(u*13+k)-sign*.29)*w/W;
        const y0=ridge[x]-start;
        for(let y=max(0,Math.ceil(y0));y<h;y++){
          const i=(y*w+x)*4,dist=y-y0;
          const creep=grain(x*.017,y*.045);
          const x1=x+tilt*dist+(creep-.5)*min(15,dist);
          const n=grain(x1*.187,y*.1);
          const slope=sign*(.035*relief(x1,17)+.042*relief(x1,6)+.055*relief(x1,2));
          const reflect=limit(.42+.32*slope+(.5-creep)*.9+(n-.5)*.85+.26*rand());
          const frost=limit(1.15-dist/132-.004*(y0-100)+(n-.5)*.72);
          const sun=frost*(.12+.88*reflect*reflect);
          const fog=limit((y+start-539)/161);
          for(let ch=0;ch<3;ch++)pixels[i+ch]=mix(mix(shadow[ch],snow[ch],sun),foot[ch],fog);
          pixels[i+3]=255;
        }
      }
    });
    p.drawImage(map,0,start,W,map.height);
  }
  mountain([0,526,.08,481,.18,560,.22,472,.27,557,.35,489,.44,580,.51,529,.64,587,
    .75,496,.79,543,.9,450,1,551],64,[39,61,101],[159,189,222],[102,140,169]);
  haze(W*.7,578,W*.9,79,'#a4bbec56');
  mountain([0,599,.043,554,.068,581,.128,496,.156,555,.198,529,.256,588,.312,559,.405,645,
    .537,601,.636,648,.72,555,.76,600,.824,494,.892,573,.938,521,1,588],131,[13,38,76],[133,174,214],[61,92,133]);
  haze(W*.5,651,W*.85,77,'#859cd59c');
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
  function ridge(slope,color,treeColor,height){
    for(let x=-5;x<=W+5;x+=1.42+height*.043){
      const h=height*(.45+.8*rand())*(.42+.82*noise(x*.042));
      spruce(x,slope(x)+3,h,treeColor);
    }
    p.fillStyle=color;p.beginPath();p.moveTo(0,shore);
    for(let x=0;x<=W+1;x+=1)p.lineTo(x,slope(x));
    p.lineTo(W,shore);p.closePath();p.fill();
  }
  ridge(x=>663-66*sq(x/W*2-1)-44*drift(x*.007),
    vertical(563,687,'#12294b','#29476b','#456587'),'#162e51',14);
  ridge(x=>696-43*sq(x/W*2-1)-44*drift(x*.01+12),
    vertical(601,720,'#0a213e','#142f52','#37587c'),'#0f2442',28);
  haze(W*.43,666,W*.76,46,'#9cbbe347');
  ridge(x=>713-9*sq(x/W*2-1)-24*drift(x*.014+46),
    vertical(661,734,'#223b5a','#122744','#1f3350'),'#081a31',38);
  // Each side of the valley has its own shoreline, snow paths and clusters
  // of chalets. The nearer village has a small candlelit bell tower.
  const lights=[];
  function chalet(x,y,size,church=false){
    p.save();p.translate(x,y);
    p.scale(church?size:size*(.81+rand()*.44)*(rand()>.58?1:-1),size);
    const body=church?'#704c42':rand()>.42?'#493139':'#253048';
    haze(0,0,33,5,'#020b1ad9');
    haze(0,-6,38,22,'#ffa96244');
    shape('#151c35',-15,1,-15,-12,-7,-23,14,-15,14,1);
    shape(body,-14,0,-14,-13,-6,-22,2,-13,2,0);
    const peak=church?-23:-20-rand()*7;
    const shade=rand()>.45?'#a2b8d1':'#6b8bb2';
    p.fillStyle='#746b78';p.fillRect(7,peak-5,3,11);
    shape('#4e6689',-7,peak,8,peak,18,-12,1,-12);
    shape(shade,-18,-11,-7,peak-2,10,peak-2,18,-13,2,-13,-7,peak+2);
    line(2,-13,18,-13,'#c6e2ff',1.2);
    line(-18,-12,-7,peak-2,'#eee3c6',1.3);
    if(church){
      shape('#192138',-10,-4,-10,-43,3,-43,3,-4);
      p.fillStyle='#83746f';p.fillRect(-9,-44,8,33);
      shape('#0a1933',-13,-41,-4,-76,6,-41);
      shape('#b7cedf',-13,-41,-4,-76,-9,-41);
      shape('#526885',-4,-76,2,-41,6,-41);
      line(-4,-83,-4,-72,'#ffe7ad',1.2);line(-7,-80,-1,-80,'#ffe7ad',.9);
      haze(-4,-80,9,9,'#f7d6884a');
      p.fillStyle='#ffdd8d';p.fillRect(-7,-38,3.5,7);
      haze(-5,-34,10,12,'#ff995a94');
      p.fillStyle='#edb565';p.fillRect(-5.7,-24,1.8,6);
    }else if(size>.59){
      line(-7,-15,-7,-13,'#ffe098',1.9);
      haze(-7,-14,5,5,'#ffa43b96');
      line(6,-16,9,-16,'#516789',1.8);
    }
    for(const a of [-11,-5,4,10]){
      if(!church&&rand()>.84)continue;
      const tall=church?7:3.5;
      p.fillStyle=rand()>.6?'#fff3aa':'#ffca77';
      p.fillRect(a,-4-tall,2.8,tall);
      haze(a+1.3,-5-tall/2,7,8,'#ffa53d90');
    }
    line(-16,.5,16,.5,'#496383',1.3);
    haze(-2,.6,28,5,'#ffac5d80');
    haze(0,3,16,2,'#ffd18e78');
    p.restore();
    lights.push([x,y,size]);
  }
  const left=W*(.079+.086*wide),right=W*(.922-.117*wide);
  p.fillStyle=vertical(690,741,'#375173','#1e3859','#476286');
  p.beginPath();p.moveTo(0,742);
  for(let x=0;x<=W+1;x++)p.lineTo(x,701+7*sin(11*x/W)+14*drift(.015*x));
  p.lineTo(W,742);p.fill();
  for(let i=0;i<W*.17;i++){
    const x=W*noise(i*1.93),y=710+22*noise(i*5.11);
    line(x,y,x+3+8*noise(i*.98),y-.52,'#93c7ee36',.8);
  }
  for(const [cx,sign] of [[left,1],[right,-1]]){
    const span=min(260,W*(.126+.058*wide));
    haze(cx,714,span*1.3,59,'#ff9c4733');
    for(let i=0;i<19+45*wide;i++){
      const x=cx+sign*(rand()*2.66-.66)*span,y=679+rand()*32;
      const r=.4+rand()*1.18;
      p.fillStyle=rand()>.4?'#ffc683':'#ffefbc';p.fillRect(x,y,r,r);
      haze(x,y,r*5,r*4,'#ff982778');
    }
    const houses=round(6+wide*11);
    for(let j=0;j<houses;j++){
      const x=cx+sign*(j/(houses-1)-.39)*span*1.38+rand()*8;
      chalet(x,698+14*rand(),.26+.34*rand());
    }
    const scale=.7+wide*.36;
    if(sign===1)chalet(cx,721,scale,true);
    const front=round(4+wide*6);
    for(let i=0;i<front;i++){
      const x=cx+sign*(i/(front-1)-.41)*span*1.39+rand()*7;
      if(abs(x-cx)<13&&sign===1)continue;
      if(i%3===1)spruce(x,722,32+rand()*27,'#0c2038');
      chalet(x,713+16*rand(),(.53+rand()*.72)*scale);
    }
    for(let j=0;j<12+14*wide;j++){
      const x=cx+(rand()*1.68-.72)*span*sign;
      spruce(x,733,6+rand()*16,'#0b1b31');
    }
    for(let j=0;j<9+21*wide;j++){
      const x=cx+(.065*j-.48)*span*sign,y=728+sin(j*.43)*3+rand()*2;
      haze(x,y,4,4,'#ffaf4290');p.fillStyle='#ffe299';p.fillRect(x,y,1.4,1.4);
    }
  }
  for(let j=0;j<W*.33;j++){
    const x=rand()*W,y=733+rand()*5;
    line(x,y,x+rand()*19,y-.7,'#0d244069',.8+rand());
  }
  line(0,737,W,737,'#9db9d460',1.12);
  p.fillStyle='#081e36';p.fillRect(0,738,W,2);
  // Mirror the ridges and roofs in the lake. Sample one strip at a time
  // to break up reflections while keeping the shoreline continuous.
  const mirror=document.createElement('canvas');
  mirror.width=canvas.width;mirror.height=Math.ceil(px*285);
  mirror.getContext('2d').drawImage(canvas,0,(shore-285)*px,canvas.width,285*px,0,0,mirror.width,mirror.height);
  p.fillStyle=vertical(shore,991,'#183457','#133055','#0b1f3b','#071326','#050e20');
  p.fillRect(0,shore,W,1000-shore);
  for(let y=0;y<234;y++){
    const warp=(rand()-.5)*(1.8+y*.15);
    const scan=mirror.height-px*(1+y*1.08+rand()*(1+y*.042));
    p.globalAlpha=(.32+.23*rand())*(1-.0038*y);
    p.drawImage(mirror,0,scan,mirror.width,px+1,warp,shore+y,W,1.26);
  }
  p.globalAlpha=1;
  for(const [x,y,s] of lights){
    const depth=(shore-y)*.8;
    haze(x,shore+depth+18,s*22,s*66,'#f5984844');
    for(let i=0;i<31;i++){
      const d=rand()**1.7;
      const u=x+(rand()-.5)*(9+20*d)*s,v=shore+depth*(.1+rand()*.8)+d*112*s;
      p.globalAlpha=(1-d)*(.13+.72*rand());
      p.fillStyle=rand()>.6?'#ffa33c':'#ffe6ab';
      p.fillRect(u,v,1+rand()*(2+7*d)*s,.46+rand()*.74);
    }
  }
  p.globalAlpha=1;
  haze(W*.5,790,min(412,W*.49),52,'#8faad949');
  haze(W*.5,791,min(242,W*.36),27,'#ffbe7c46');
  for(let i=0;i<W*.89;i++){
    const x=rand()*W,y=743+153*rand()**1.5;
    p.fillStyle=rand()>.5?'#c2e3ff36':'#06183a4d';
    p.fillRect(x,y,(3+rand()*9)*(.6+(y-744)*.013),.35+rand()*.75);
  }
  // A low shadowed foreground on either side frames the frozen lake.
  // Branches and the snow resting on their upper surfaces share a silhouette.
  function pine(x,y,h,side){
    const crown=h*(.15+rand()*.046),lean=h*(rand()-.5)*.061;
    const shade=side===1?'#06142a':'#07142b';
    shape(shade,x-h*.011,y,x+lean,y-h,x+h*.011,y);
    for(let i=0;i<23;i++){
      for(let s=-1;s<=1;s+=2){
        const t=(i+rand()*.65+1)/26;
        const branch=crown*pow(t,.84)*(.66+rand()*.53);
        const rootX=x+lean*(1-t),rootY=y-h*(1-t);
        const tips=[],coeff=(rand()*.16+.85)*h;
        for(let j=0;j<=10;j++){
          const f=j/10;
          const a=rootX+s*branch*f;
          const b=rootY+coeff*(.09+.036*t)*f*(1.58-.60*f)+h*(rand()-.5)*.023;
          tips.push(a,b,a+.038*s*branch,b+.011*h);
        }
        shape(shade,...tips,rootX+.51*s*branch,rootY+.095*h,rootX,rootY+.096*h);
        const snow=side===s?'#799ec3':'#384e76';
        p.globalAlpha=(.34+rand()*.55)*(1-.53*t);
        for(let j=4;j<tips.length;j+=4){
          if(rand()<.23)continue;
          const a=tips[j],b=tips[j+1];
          line(tips[j-4],tips[j-3],a,b,snow,.005*h+.42);
          line(a,b,a+s*.02*branch,b+rand()*.014*h,snow,.006*h);
        }
        p.globalAlpha=1;
      }
    }
  }
  for(const side of [1,-1]){
    const edge=side===1?0:W;
    const length=min(372,W*(.16+.04*wide));
    const stepX=f=>edge+side*f*length;
    const stepY=f=>778+47*f+19*f*f+5*sin(f*7+side)+6*drift(f*19);
    p.fillStyle=vertical(770,895,'#6c95bf','#1e3a5e','#10203b','#09172a','#071227');
    p.beginPath();p.moveTo(edge,960);
    for(let j=0;j<=279;j++){
      const f=j/120;p.lineTo(stepX(f),stepY(f));
    }
    p.lineTo(stepX(2.33),1000);p.lineTo(edge,1000);p.fill();
    for(let j=0;j<170;j++){
      const f=rand()*.92;
      p.fillStyle='#bddeff62';p.fillRect(stepX(f),stepY(f)+rand()*4,.5+1.4*rand(),.63);
    }
    const factor=.49+.51*wide;
    if(wide>.3){
      pine(stepX(.33),stepY(.33)+6,factor*(side===1?133:111),side);
      pine(stepX(.24),stepY(.24)+6,204*factor,side);
    }
    pine(stepX(.06+.046*wide),stepY(.106)+9,(side===1?278:232)*factor,side);
    pine(stepX(.024),stepY(.024)+7,(side===1?159:191)*factor,side);
    pine(stepX(.29),stepY(.29)+19,91*factor,side);
    for(let j=0;j<7;j++)spruce(stepX(j*.075),stepY(j*.075)+39,29+rand()*27,'#061328');
  }
  p.fillStyle=vertical(793,982,'#030a1a00','#040f235c','#041126e5','#020a1b');
  p.fillRect(0,793,W,207);
  p.restore();
}
