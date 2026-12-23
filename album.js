// Project photo positions against the same orthographic coordinates as the 3D scene.
const {sin,cos,PI,min,max,abs,round}=Math;
const tau=PI*2,lerp=(a,b,t)=>a+(b-a)*t,limit=t=>min(1,max(t,0));
export const ease=t=>limit(t)**2*(3-2*limit(t));
export const cycle=(n,length)=>(n%length+length)%length;
// One request for dimensions and all opening thumbnails. A partial rollout
// can still use the regular manifest and individual JPEGs.
export async function loadPhotos(){
  try{
    const pack=await fetch('./photos/thumbs-finale.json',{priority:'high'});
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
// Each level alternates horizontal group shots and individual portraits. The
// numeric ID remains the browsing order, independent of tree or opening layout.
const levels=[
  [18,4],
  [22,15,21],
  [2,24,5,19],
  [30,1,35,9,31],
  [11,28,12,33,7,38,29],
  [20,6,25,32,10,26,17,34],
  [14,16,23,37,3,27,36,13,8,39]
];
const film=[
  [22,5,29,16,18,20,4,28,25,3,19,15,39],
  [34,2,31,8,24,11,35,9,26,14,23,21,12],
  [30,7,13,17,1,38,6,33,27,36,37,10,32]
];
export function makeAlbum(real,container){
  const anchors=new Map();
  for(const [tier,ids] of levels.entries()){
    const offset=[.04,-.78,.13,-.52,.05,-.32,.22][tier]-.55;
    ids.forEach((id,k)=>{
      const angle=offset+tau*k/ids.length;
      anchors.set(id,{angle,y:.826-.123*tier+.002*sin(k*3+tier),r:.084+.043*tier});
    });
  }
  const cards=real.map((item,i)=>{
    const elem=document.createElement('button');
    // Wait for the first projected position before showing a photo on slow connections.
    elem.hidden=true;
    elem.className='photo';
    elem.type='button';elem.setAttribute('aria-label','查看照片 '+item.id);
    elem.dataset.index=i;

    const img=new Image(),small='./photos/'+item.id+'-s.jpg';
    img.draggable=false;img.alt='';
    if(item.thumb)img.addEventListener('error',()=>{img.src=small},{once:true});
    img.src=item.thumb||small;elem.append(img);
    container.append(elem);
    return {...item,elem,preview:elem.firstElementChild,anchor:anchors.get(Number(item.id))||{angle:i*2.4,y:.06+.79*(i*.618%1),r:.31-.21*(i*.618%1)},aspect:item.w/item.h};
  });
  // Decode off-screen before replacing a thumbnail. Retain only a few full
  // images so that visiting the whole album doesn't pin every decoded JPEG.
  const detailed=new Map();
  let neighborsTimer;
  function requestPhoto(i,priority){
    const c=cards[i];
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
  const orbitCount=min(12,real.length-1);
  const accents=[['ribbon',1.76,.78],['crystal',-.28,.642],['ribbon',-1.45,.523],['crystal',.52,.405],
    ['ribbon',.02,.279],['crystal',-1.30,.16],['ribbon',2.7,.27],['crystal',3.7,.52],['ribbon',4.25,.385],['crystal',2.4,.17]]
    .map(([type,a,y])=>{
      const el=document.createElement('i');el.className='ornament';
      el.setAttribute('aria-hidden','true');
      el.innerHTML='<svg><use href="#'+type+'"/></svg>';
      container.prepend(el);return {el,y,a};
    });
  // Opening reels use intrinsic aspect ratios. Their path is measured once per
  // layout, so switching orientation doesn't restart or desynchronise a row.
  const rows=film.map(ids=>ids.map(id=>cards[id-1]).filter(Boolean));
  cards.slice(39).forEach((c,i)=>rows[i%3].push(c));
  let layout,showReels;
  function setLayout(w,h,unit,base,top,bottom){
    const fieldH=bottom-top,panel=min(w*.95,fieldH*1.42);
    const center=(top+bottom)/2;
    layout={w,h,unit,base,center,panel,fieldH};
    for(const c of cards){
      const size=unit*(c.aspect>1.05?.127-.015*c.anchor.y:.11-.012*c.anchor.y);
      const width=size*min(1,c.aspect),height=size*min(1,1/c.aspect);
      c.width=width;c.height=height;c.renderScale=1;
      c.elem.style.width=width+'px';c.elem.style.height=height+'px';
    }
    for(const [row,strip] of rows.entries()){
      const height=min(fieldH*(row===1?.235:.214),w*(row===1?.284:.254));
      let length=0;
      for(const card of strip){
        const width=height*card.aspect;
        card.offset=length+width/2;card.row=row;
        card.reelScale=height/card.height;
        length+=width+height*.113;
      }
      if(!strip.length)continue;
      for(const card of strip){
        card.period=length;
        card.from=strip[1]?.offset??0;
        card.to=card.from+min(length*.54,height*(row===1?4.1:4.6));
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
    for(const {el,y,a} of accents){
      const z=cos(angle+a),a0=ease((z-.36)/.34)*ease((entrance-.76)/.2)*(1-ease(d*2.8));
      el.hidden=a0<.03;if(el.hidden)continue;
      el.style.opacity=a0;
      el.style.transform='translate3d('+(w/2+unit*(.383-.35*y)*sin(angle+a))+'px,'+(base-unit*y)+'px,0) translate(-50%,-50%) rotate('+(.19*sin(a+t*.7))+'rad) scale('+unit*.049/24+')';
    }
    let i=0;
    for(const c of cards){
      const a=c.anchor.angle+angle,depth=cos(a),ratio=.794+.222*depth;
      const tx=w/2+unit*c.anchor.r*sin(a);
      const ty=base-unit*c.anchor.y+min(1.4,.0026*unit)*sin(t*1.13+i);
      const treeAlpha=ease((depth-.38)/.196);
      const rel=cycle(i-index+Math.floor(real.length/2),real.length)-Math.floor(real.length/2);
      const j=rel<0?orbitCount+rel:rel-1,near=rel>=-Math.floor(orbitCount/2)&&rel<=Math.ceil(orbitCount/2);
      let x,y,s,alpha,tilt;
      if(rel===0){
        x=w/2;y=center;
        s=min(panel*(w<h?.578:.535)/c.width,fieldH*(w<h?.44:.43)/c.height);
        alpha=1;tilt=0;
      }else if(near){
        const u=tau*(j+.5)/orbitCount-PI/2;
        // Flatten the ellipse slightly near the corners to leave clear space
        // around the whole frame of a tall portrait on a narrow phone.
        x=w/2+panel*.42*Math.sign(cos(u))*abs(cos(u))**.815;
        y=center+fieldH*.408*Math.sign(sin(u))*abs(sin(u))**.78;
        s=min(panel*.151/c.width,fieldH*.119/c.height);
        alpha=.98;tilt=sin(i*7.24)*.085;
      }else{
        x=w/2;y=center+fieldH*.405;
        s=.35;alpha=0;tilt=0;
      }
      const follow=c.px===undefined||d<.01||reduce?1:1-Math.exp(-dt*13);
      c.px=lerp(c.px??x,x,follow);c.py=lerp(c.py??y,y,follow);c.ps=lerp(c.ps??s,s,follow);
      c.pa=lerp(c.pa??alpha,alpha,follow);c.pr=lerp(c.pr??tilt,tilt,follow);
      const bloom=sin(d*PI);
      let left=lerp(tx,c.px,d)+bloom*unit*.13*sin(i*13.3);
      let top=lerp(ty,c.py,d)+bloom*unit*.12*cos(i*8.1)+(rel===0?0:d*sin(t*.86+i)*min(1.75,fieldH*.003));
      let rotation=lerp(.083*sin(i*2.78+1)+.014*sin(t+i),c.pr,d)+bloom*sin(i)*.42;
      let zoom=lerp(ratio*.96,c.ps,d);
      let opacity=lerp(treeAlpha,c.pa,d);
      let yaw=0,z=depth;
      if(intro){
        const row=c.row,seed=(i*.618034+.213)%1,level=c.anchor.y;
        const start=[.525,.449,.389][row]+.006*seed;
        const end=.79+.166*level+.036*seed;
        const flight=limit((entrance-start)/(end-start)),settle=ease((flight-.51)/.49);
        const turn=a-(end-entrance)*17.6*(1-settle);
        const front=cos(turn),lift=ease((flight-.15)/.85);
        const radius=lerp(.061+seed*.13,c.anchor.r,settle)+sin(PI*flight)*.101;
        const orbitX=w*.5+unit*radius*sin(turn);
        const orbitY=base-unit*lerp(.032+.27*seed,level,lift)+unit*.055*front*(1-lift);
        const arcSize=.51+.24*front;
        const arcAlpha=ease((front+.4)/1.31)*.86;
        const dive=ease((entrance-start)/.156);
        let reelX=0,reelY=0,reelSize=0,reelAlpha=0,reelTilt=0;
        let emerging=1;
        if(dive<1){
          const stride=c.reelScale*c.height;
          const firstBeat=.047+.046*row;
          const centerX=lerp(c.from,c.to,(scroll-firstBeat)/(.4-firstBeat));
          const offset=(cycle(c.offset-centerX+c.period*.5,c.period)-.5*c.period)*(row===1?-1:1);
          const edge=limit(abs(offset)/min(w*.58,c.period*.5));
          const off=ease((abs(offset)-w*.49)/stride);
          emerging=1-off;
          reelX=w*.5+offset*(1-off*dive);
          const direction=row===0?-1:1;
          const rise=ease((entrance-.051*row)/.053);
          reelY=center+(row-1)*min(fieldH*.291,w*.395)+
            stride*(.22*(1-rise)-direction*.158*edge*edge+.024*sin(entrance*10+i));
          reelSize=c.reelScale*(1-.117*edge*edge)*(.91+.09*rise);
          reelTilt=-direction*.102*edge*Math.sign(offset)+.018*sin(i+entrance*8);
          reelAlpha=rise*(1-off)*ease((c.period*.5-abs(offset))/(stride*.55))*(1-.25*edge**2);
          yaw=.42*edge*Math.sign(offset)*(1-dive);
        }
        if(dive<1)c.arriving=emerging;
        // Off-stage frames emerge gradually from the dust, never streaking
        // across the screen from a distant wrapped position.
        const reveal=lerp(c.arriving??1,1,ease((flight-.44)/.38));
        const capture=sin(PI*dive);
        left=lerp(lerp(reelX,orbitX,dive)+capture*unit*.071*sin(i*7),tx,settle);
        top=lerp(lerp(reelY,orbitY,dive)-capture*unit*(.054+.11*seed),ty,settle);
        rotation=lerp(lerp(reelTilt,-.35*sin(turn),dive),rotation,settle);
        yaw+=sin(turn)*sin(PI*flight)*.81;
        zoom=lerp(lerp(reelSize,arcSize*(.19+.81*reveal),dive),zoom,settle);
        opacity=lerp(lerp(reelAlpha,arcAlpha*reveal,dive),opacity,settle);
        z=lerp(lerp(.76+.2*seed,front,dive),depth,settle);
      }
      const active=rel===0&&d>.65;
      const pending=(rel===0||c.pending&&zoom>1.8)&&d>.08&&!c.hd;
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
        if(reels){
          if(!c.glint){c.elem.style.backgroundSize='225% 100%';c.glint=true}
          c.elem.style.backgroundPositionX=round(50+49*sin(entrance*18+i*2.39))+'%';
        }else if(c.glint){
          c.elem.style.backgroundSize=c.elem.style.backgroundPositionX='';c.glint=false;
        }
        const pickable=(d>.55?near:opacity>.58)&&entrance>.89;
        if(c.pickable!==pickable){
          c.elem.style.pointerEvents=pickable?'auto':'none';
          c.elem.tabIndex=pickable?0:-1;c.pickable=pickable;
        }
        const drawScale=reels?c.reelScale:zoom>1.1?zoom:1;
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
