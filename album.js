// Project photo positions against the same orthographic coordinates as the 3D scene.
const {sin,cos,PI,min,max,abs,round}=Math;
const tau=PI*2,lerp=(a,b,t)=>a+(b-a)*t,limit=t=>min(1,max(t,0));
export const ease=t=>limit(t)**2*(3-2*limit(t));
export const cycle=(n,length)=>(n%length+length)%length;
// One request for dimensions and all opening thumbnails. A partial rollout
// can still use the regular manifest and individual JPEGs.
export async function loadPhotos(){
  try{
    const pack=await fetch('./photos/thumbs-v1.json',{priority:'high'});
    if(!pack.ok)throw Error('HTTP '+pack.status);
    const entries=await pack.json();
    if(!Array.isArray(entries)||!entries.length||!entries.every(c=>
      c&&/^\d+$/.test(c.id)&&c.w>0&&c.h>0&&typeof c.thumb==='string'&&
      c.thumb.startsWith('data:image/jpeg;base64,/9j/')))throw Error('invalid thumbnails');
    return entries;
  }catch(error){
    console.warn('缩略图包不可用，改为逐张加载',error.message);
    const fallback=await fetch('./photos/manifest.json');
    if(!fallback.ok)throw Error('manifest');
    return fallback.json();
  }
}
export function makeAlbum(real,total,container){
  const count=max(total,real.length);
  const data=Array.from({length:count},(_,i)=>real[i]||{id:String(i+1).padStart(2,'0'),blank:true,w:3,h:4});
  // Place at least one group photograph near the front of each tier.
  const rings=[3,4,5,6,8,9,10],anchors=[];
  for(const [j,n] of rings.entries()){
    for(let k=0;k<n;k++){
      const a=tau*k/n+[-.8,.18,-1.33,-.18,.34,-1.08,-.35][j];
      anchors.push({angle:a,y:.825-j*.12+.013*sin(a*1.9+j),r:.098+j*.043,high:k===0||k===Math.floor(n/2)||j===5&&k===7});
    }
  }
  for(let i=45;i<count;i++)anchors.push({angle:i*2.4,y:.06+.79*(i*.618%1),r:.31-.21*(i*.618%1)});
  const first=anchors.filter(p=>p.high),rest=anchors.filter(p=>!p.high);
  const cards=data.map((item,i)=>{
    const elem=document.createElement('button');
    // Wait for the first projected position before showing a photo on slow connections.
    elem.hidden=true;
    elem.className='photo'+(item.blank?' blank':'');
    elem.type='button';elem.setAttribute('aria-label',item.blank?'空白相纸 '+item.id:'查看照片 '+item.id);
    elem.dataset.index=i;
    if(!item.blank){
      const img=new Image(),small='./photos/'+item.id+'-s.jpg';
      img.draggable=false;img.alt='';
      if(item.thumb)img.addEventListener('error',()=>{img.src=small},{once:true});
      img.src=item.thumb||small;elem.append(img);
    }else{
      // Future portrait slots hang as ornaments until the photographs arrive.
      elem.setAttribute('aria-hidden','true');elem.tabIndex=-1;elem.disabled=true;
      elem.innerHTML='<svg aria-hidden="true"><use href="'+(i%3===0?'#ribbon':'#crystal')+'"/></svg>';
    }
    container.append(elem);
    return {...item,elem,preview:elem.firstElementChild,anchor:first[i]||rest[i-first.length],aspect:item.w/item.h};
  });
  // Decode off-screen before replacing a thumbnail. Retain only a few full
  // images so that visiting the whole album doesn't pin every decoded JPEG.
  const detailed=new Map();
  let neighborsTimer;
  function requestPhoto(i,priority){
    const c=cards[i];
    if(c.blank)return Promise.resolve(null);
    let entry=detailed.get(i);
    if(entry){
      detailed.delete(i);detailed.set(i,entry);
      if(priority==='high')entry.image.fetchPriority=priority;
      return entry.ready;
    }
    const image=new Image();
    image.alt='';image.decoding='async';image.draggable=false;image.fetchPriority=priority;
    entry={image};
    detailed.set(i,entry);
    entry.ready=new Promise(resolve=>{
      image.onerror=()=>resolve(null);
      image.onload=async()=>{
        try{await image.decode()}catch{/* Loaded JPEGs are usable on older WebViews. */}
        resolve(image.naturalWidth===c.w&&image.naturalHeight===c.h?image:null);
      };
      image.src='./photos/'+c.id+'.jpg';
    }).then(pic=>{
      if(detailed.get(i)!==entry)return null;
      if(pic){
        c.hd=pic;
        c.preview.replaceWith(pic);
        c.elem.classList.remove('pending','unavailable');
      }else{
        detailed.delete(i);
        if(c.elem.classList.contains('pending'))c.elem.classList.add('unavailable');
      }
      return pic;
    });
    while(detailed.size>5){
      // The scene pauses behind the viewer. Keep the center image pinned
      // through any number of swipes so it's still sharp on the closing frame.
      const first=Array.from(detailed.keys()).find(k=>!cards[k].active),old=cards[first];
      const prior=detailed.get(first);
      detailed.delete(first);
      if(old.hd){old.hd.replaceWith(old.preview);old.hd=null}
      else prior.image.removeAttribute('src');
    }
    return entry.ready;
  }
  function focus(i,adjacent=true){
    clearTimeout(neighborsTimer);
    const current=requestPhoto(i,adjacent?'high':'auto');
    if(adjacent&&!navigator.connection?.saveData){
      neighborsTimer=setTimeout(()=>{
        requestPhoto(cycle(i+1,real.length),'low');
        requestPhoto(cycle(i-1,real.length),'low');
      },190);
    }
    return current;
  }
  const orbitCount=min(14,real.length-1);
  // Opening reels use intrinsic aspect ratios. Their path is measured once per
  // layout, so switching orientation doesn't restart or desynchronise a row.
  const rows=Array.from({length:3},(_,row)=>cards.filter((c,i)=>!c.blank&&i%3===row));
  let layout,showReels;
  function setLayout(w,h,unit,base,top,bottom){
    const fieldH=bottom-top,panel=min(w*.95,fieldH*1.42);
    const center=(top+bottom)/2;
    layout={w,h,unit,base,center,panel,fieldH};
    for(const c of cards){
      const size=max(23,unit*(c.blank?.079:.13-.027*c.anchor.y)),width=size*min(1,c.aspect),height=size*min(1,1/c.aspect);
      c.width=width;c.height=height;c.renderScale=1;
      c.elem.style.width=width+'px';c.elem.style.height=height+'px';
    }
    for(const [row,strip] of rows.entries()){
      const height=min(fieldH*(row===1?.237:.21),w*(row===1?.284:.268));
      let length=0;
      for(const card of strip){
        const width=height*card.aspect;
        card.offset=length+width/2;
        card.reelScale=height/card.height;
        length+=width+height*.113;
      }
      if(!strip.length)continue;
      const inset=min((strip[strip.length-1].offset-strip[0].offset)*.18,height*.46);
      for(const card of strip){
        card.period=length;
        card.from=strip[0].offset+inset;
        card.to=strip[strip.length-1].offset-inset;
      }
    }
  }
  function render(t,angle,d,entrance,index,dt,reduce){
    const {w,h,unit,base,center,panel,fieldH}=layout;
    const intro=!reduce&&entrance<1,reels=intro&&entrance<.7;
    if(reels!==showReels){container.classList.toggle('reel',reels);showReels=reels}
    // Ease travelling rows to a stop before turning them into individual
    // trajectories. A wrapped card must remain invisible at both seam edges.
    const brake=limit((entrance-.354)/.092);
    const scroll=min(entrance,.354)+.092*brake*(1-brake/2);
    let i=0;
    for(const c of cards){
      const a=c.anchor.angle+angle,depth=cos(a),ratio=.88+.14*depth;
      const tx=w/2+unit*c.anchor.r*sin(a);
      const ty=base-unit*c.anchor.y+2*sin(t*1.13+i);
      const treeAlpha=ease((depth-.19)/.38);
      const rel=c.blank?Infinity:cycle(i-index,real.length);
      const j=rel-1,near=rel<=orbitCount;
      let x,y,s,alpha,tilt;
      if(rel===0){
        x=w/2;y=center;
        s=min(panel*(w<h?.574:.535)/c.width,fieldH*.398/c.height);
        alpha=1;tilt=0;
      }else if(near){
        const u=tau*(j+.5)/orbitCount-PI/2;
        x=w/2+panel*.412*cos(u);
        y=center+fieldH*.397*sin(u);
        s=min(panel*.148/c.width,fieldH*.118/c.height);
        alpha=1;tilt=sin(i*7.24)*.107;
      }else{
        x=tx;y=ty;
        s=.14;alpha=0;tilt=sin(i)*.43;
      }
      const follow=c.px===undefined||d<.01||reduce?1:1-Math.exp(-dt*11);
      c.px=lerp(c.px??x,x,follow);c.py=lerp(c.py??y,y,follow);c.ps=lerp(c.ps??s,s,follow);
      c.pa=lerp(c.pa??alpha,alpha,follow);c.pr=lerp(c.pr??tilt,tilt,follow);
      const bloom=sin(d*PI);
      let left=lerp(tx,c.px,d)+bloom*unit*.13*sin(i*13.3);
      let top=lerp(ty,c.py,d)+bloom*unit*.12*cos(i*8.1)+(rel===0?0:d*sin(t*.86+i)*2);
      let rotation=lerp(.13*sin(i*2.78+1)+.022*sin(t+i),c.pr,d)+bloom*sin(i)*.42;
      let zoom=lerp(ratio*(c.blank?.72:.94),c.ps,d);
      let opacity=lerp(treeAlpha,c.pa,d)*(c.blank?1-ease(d*1.8):1);
      let yaw=0,z=depth;
      if(intro){
        const row=i%3,seed=(i*.618034+.213)%1,level=c.anchor.y;
        const start=c.blank?.562+.162*level+.064*seed:.389+.015*seed+.05*(2-row);
        const end=.79+.166*level+.036*seed;
        const flight=limit((entrance-start)/(end-start)),settle=ease((flight-.51)/.49);
        const turn=a-(end-entrance)*17.6*(1-settle);
        const front=cos(turn),lift=ease((flight-.15)/.85);
        const radius=lerp(.061+seed*.13,c.anchor.r,settle)+sin(PI*flight)*.101;
        const orbitX=w*.5+unit*radius*sin(turn);
        const orbitY=base-unit*lerp(.032+.27*seed,level,lift)+unit*.055*front*(1-lift);
        const arcSize=(.74+.21*front)*(c.blank?.54:.93);
        const arcAlpha=(.60+.40*front)*(c.blank?.53:1);
        const dive=c.blank?1:ease((entrance-start)/.173);
        let reelX=0,reelY=0,reelSize=0,reelAlpha=0,reelTilt=0;
        if(!c.blank&&dive<1){
          const stride=c.reelScale*c.height;
          const firstBeat=.076+.015*row;
          const centerX=lerp(c.from,c.to,(scroll-firstBeat)/(.4-firstBeat));
          const offset=(cycle(c.offset-centerX+c.period*.5,c.period)-.5*c.period)*(row===1?-1:1);
          const edge=limit(abs(offset)/min(w*.58,c.period*.5));
          const direction=row===0?-1:1;
          const rise=ease((entrance-.051*row)/.053);
          reelX=w*.5+offset;
          reelY=center+(row-1)*min(fieldH*.291,w*.395)+
            stride*(.22*(1-rise)-direction*.158*edge*edge+.024*sin(entrance*10+i));
          reelSize=c.reelScale*(1-.117*edge*edge)*(.91+.09*rise);
          reelTilt=-direction*.102*edge*Math.sign(offset)+.018*sin(i+entrance*8);
          reelAlpha=rise*ease((c.period*.5-abs(offset))/(stride*.55))*(1-.25*edge**2);
          yaw=.42*edge*Math.sign(offset)*(1-dive);
        }
        const capture=sin(PI*dive);
        left=lerp(lerp(reelX,orbitX,dive)+capture*unit*.071*sin(i*7),tx,settle);
        top=lerp(lerp(reelY,orbitY,dive)-capture*unit*(.054+.11*seed),ty,settle);
        rotation=lerp(lerp(reelTilt,-.35*sin(turn),dive),rotation,settle);
        yaw+=sin(turn)*sin(PI*flight)*.81;
        zoom=lerp(lerp(reelSize,arcSize,dive),zoom,settle);
        opacity=lerp(lerp(reelAlpha,arcAlpha,dive),opacity,settle);
        if(c.blank)opacity*=ease(flight/.35);
        z=lerp(lerp(.76+.2*seed,front,dive),depth,settle);
      }
      const active=rel===0&&d>.65;
      const pending=(rel===0||c.pending&&zoom>1.8)&&d>.08&&!c.blank&&!c.hd;
      if(c.pending!==pending){
        c.pending=pending;
        c.elem.classList.toggle('pending',pending);
        c.elem.classList.toggle('unavailable',pending&&!detailed.has(i));
      }
      if(c.active!==active){c.elem.classList.toggle('chosen',active);c.active=active}
      const visible=opacity>.025;
      if(c.visible!==visible){c.visible=visible;c.elem.hidden=!visible}
      if(visible){
        const alphaKey=opacity.toFixed(3),layer=active?100:round(20+z*10+(near?d*40:0));
        if(c.alphaKey!==alphaKey){c.elem.style.opacity=alphaKey;c.alphaKey=alphaKey}
        if(c.layer!==layer){c.elem.style.zIndex=String(layer);c.layer=layer}
        if(reels&&!c.blank){
          if(!c.glint){c.elem.style.backgroundSize='225% 100%';c.glint=true}
          c.elem.style.backgroundPositionX=round(50+49*sin(entrance*18+i*2.39))+'%';
        }else if(c.glint){
          c.elem.style.backgroundSize=c.elem.style.backgroundPositionX='';c.glint=false;
        }
        const pickable=!c.blank&&(d>.55?near:opacity>.58)&&entrance>.89;
        if(c.pickable!==pickable){
          c.elem.style.pointerEvents=pickable?'auto':'none';
          c.elem.tabIndex=pickable?0:-1;c.pickable=pickable;
        }
        const drawScale=reels&&!c.blank?c.reelScale:zoom>1.1?zoom:1;
        if(c.renderScale!==drawScale){
          c.elem.style.width=(c.width*drawScale).toFixed(1)+'px';
          c.elem.style.height=(c.height*drawScale).toFixed(1)+'px';
          c.renderScale=drawScale;
        }
        const settled=active&&d===1&&abs(c.py-center)<.1&&abs(c.px-w/2)<.1;
        const x0=left-c.width*drawScale/2,y0=top-c.height*drawScale/2;
        const transform=settled?'translate('+round(x0)+'px,'+round(y0)+'px)':
          'translate3d('+x0.toFixed(2)+'px,'+y0.toFixed(2)+'px,0) rotate('+rotation.toFixed(3)+'rad) '+(yaw?'perspective(720px) rotateY('+yaw.toFixed(3)+'rad) ':'')+'scale('+(zoom/drawScale).toFixed(4)+')';
        if(c.transform!==transform){c.elem.style.transform=transform;c.transform=transform}
      }
      i++;
    }
  }
  return {cards,setLayout,render,focus,realCount:real.length};
}
