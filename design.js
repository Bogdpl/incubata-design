(()=>{
'use strict';
const by=id=>document.getElementById(id),one=s=>document.querySelector(s);
const seg=by('bMode'),red=matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
function el(tag,cl){const e=document.createElement(tag);e.className=cl;return e}
const strength=2;
const look=new URLSearchParams(location.search).get('look');
if(/^[1-5]$/.test(look))document.documentElement.dataset.look=look;

// The same optical surface for the header, navigation dock and both selectors.
function lens(group,selector,active){
 if(!group||!window.ResizeObserver)return;
 const cap=el('div','ic-lens');
 cap.setAttribute('aria-hidden','true');
 cap.inert=true;
 // A small local texture per track. Only the visible button captions, separators
 // and their own SVG symbols enter the texture. No document or form capture.
 const film=el('canvas','ic-optics'), surface=film.getContext('2d',{alpha:false,willReadFrequently:true});
 const atlas=el('canvas',''),brush=atlas.getContext('2d',{willReadFrequently:true});
 if(!surface||!brush)return;
 const pad=20;
 let rows=[],lastW=0,lastH=0,warmed=false;
 let dpr=1,stride=0,ink=null,frame=null,vx=0,vy=0,drawable=false;
 cap.append(film);
 function paintSymbol(svg,r){
   const ref=svg.querySelector('use')?.getAttribute('href');
   const icon=ref?.startsWith('#')?by(ref.slice(1)):svg;
   if(!icon)return;
   const box=icon.viewBox?.baseVal;
   brush.save();brush.translate(r.left-bounds.left,r.top-bounds.top);
   brush.scale(r.width/(box?.width||24),r.height/(box?.height||24));
   brush.translate(-(box?.x||0),-(box?.y||0));brush.lineCap='round';brush.lineJoin='round';
   for(const node of icon.querySelectorAll('path,circle,ellipse,rect,line')){
     const val=k=>Number(node.getAttribute(k)||0);
     const path=new Path2D(node.getAttribute('d')||'');
     if(node.localName==='circle')path.arc(val('cx'),val('cy'),val('r'),0,2*Math.PI);
     if(node.localName==='ellipse')path.ellipse(val('cx'),val('cy'),val('rx'),val('ry'),0,0,2*Math.PI);
     if(node.localName==='rect')path.roundRect(val('x'),val('y'),val('width'),val('height'),val('rx'));
     if(node.localName==='line'){path.moveTo(val('x1'),val('y1'));path.lineTo(val('x2'),val('y2'))}
     if(node.getAttribute('fill')==='currentColor')brush.fill(path);
     if(node.getAttribute('stroke')!=='none'){
       brush.lineWidth=val('stroke-width')||parseFloat(getComputedStyle(svg).strokeWidth)||1.7;brush.stroke(path)
     }
   }
   brush.restore()
 }
 function contents(){
   // One backing store per track. During a gesture only the dirty rectangle changes.
   const widest=Math.ceil(Math.max(...items.map(b=>b.w))+5);
   const tallest=Math.ceil(Math.max(...items.map(b=>b.h))+4);
   dpr=Math.min(2,Math.max(1.25,devicePixelRatio||1),Math.max(1,Math.sqrt(23500/(widest*tallest))));
   const width=Math.ceil(widest*dpr),height=Math.ceil(tallest*dpr);
   if(!frame||film.width!==width||film.height!==height){
     film.width=width;film.height=height;
     frame=surface.createImageData(width,height);
     frame.data.fill(255);
   }
   lastW=lastH=0;
   film.style.transformOrigin=cap.style.transformOrigin='0 0';
   rows=[];
   for(const item of items){
     let row=rows.find(r=>Math.abs(r[0].y-item.y)<2);
     if(!row){row=[];rows.push(row)}
     row.push(item);item.row=row;
   }
   for(const row of rows)row.sort((a,b)=>a.x-b.x);
   stride=atlas.width=Math.ceil((bounds.width+2*pad)*dpr);
   atlas.height=Math.ceil((bounds.height+2*pad)*dpr);
   brush.setTransform(dpr,0,0,dpr,pad*dpr,pad*dpr);
   brush.textBaseline='middle';brush.textAlign='center';brush.fillStyle=brush.strokeStyle='#000';
   for(const item of items){
     const b=item.node,svg=b.querySelector('svg');
     if(svg&&svg.getClientRects().length)paintSymbol(svg,svg.getBoundingClientRect());
     const walker=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);
     for(let txt;txt=walker.nextNode();){
       if(!txt.textContent.trim()||txt.parentElement.closest('svg'))continue;
       const font=getComputedStyle(txt.parentElement),range=document.createRange();
       brush.font=font.fontWeight+' '+font.fontSize+' '+font.fontFamily;
       if('letterSpacing' in brush)brush.letterSpacing=font.letterSpacing==='normal'?'0px':font.letterSpacing;
       range.selectNodeContents(txt);
       const rects=Array.from(range.getClientRects()).filter(r=>r.width>0);
       if(rects.length===1){
         const r=rects[0];brush.fillText(txt.textContent.trim(),r.left-bounds.left+r.width/2,r.top-bounds.top+r.height/2+.5)
       }else{
         for(let j=0;j<txt.length;j++){
           range.setStart(txt,j);range.setEnd(txt,j+1);const r=range.getBoundingClientRect();
           if(r.width)brush.fillText(txt.data[j],r.left-bounds.left+r.width*.5,r.top-bounds.top+r.height*.5+.5)
         }
       }
     }
   }
   for(const line of group.querySelectorAll('.seed-sep')){
     const r=line.getBoundingClientRect();brush.globalAlpha=.19;
     brush.fillRect(r.left-bounds.left,r.top-bounds.top,r.width,r.height);brush.globalAlpha=1
   }
   const pixels=brush.getImageData(0,0,stride,atlas.height).data;
   ink=new Uint8Array(stride*atlas.height);
   for(let j=0;j<ink.length;j++)ink[j]=pixels[4*j+3];
 }
 function sampleAt(x,y){
   const l=x|0,t=y|0,f=x-l,g=y-t,p=l+t*stride;
   return (ink[p]*(1-f)+ink[p+1]*f)*(1-g)+(ink[p+stride]*(1-f)+ink[p+stride+1]*f)*g
 }
 function refract(o,w,h){
   if(!ink)return;
   const W=Math.min(frame.width,Math.ceil(w*dpr)),H=Math.min(frame.height,Math.ceil(h*dpr));
   const cx=(o.x+pad)*dpr-.5,cy=(o.y+pad)*dpr-.5;
   const data=frame.data,rx=W*.5,ry=H*.5,r=Math.min(rx,ry),half=rx-r;
   const px=o.x/bounds.width-.5,py=o.y/bounds.height-.5;
   const speed=Math.min(1,Math.sqrt(vx*vx+vy*vy));
   const power=strength*(.18+.45*o.lift+.37*speed);
   const tiltX=px*.58+vx*.44,tiltY=py*.43+vy*.38;
   for(let row=0;row<H;row++){
     const y=row+.5-ry,f=(row+.5)/H;
     const shade=f<.15?f*26.67:f<.70?4+(f-.15)*20:15+(f-.70)*116.67;
     // Across the flat part of the capsule the surface normal only varies by row.
     const left=Math.round(r),right=W-left,step=1-.021*power;
     const ny0=y/r,q0=ny0*ny0,qq=q0*q0,edge=qq*qq;
     const depth=Math.min(r,23*dpr),curve=depth*(.12*q0+.83*edge)*power;
     const x0=cx+(.5-rx)*step-.073*tiltX*curve;
     const y0=cy+y-(.275*ny0+.073*tiltY)*curve;
     const chromatic=(.055*strength+power*.77)*(.07+.93*qq)*dpr;
     const dx=chromatic*.18*tiltX,dy=chromatic*(ny0+.15*tiltY);
     const light0=ny0*tiltY*qq,white0=255-shade+edge*5+light0*19*strength;
     const t0=power*edge*light0*29;
     for(let col=left,i=(row*frame.width+left)*4;col<right;col++,i+=4){
       const ax=x0+col*step;
       let white=white0,tint=t0;
       if(q0>.48){
          const k=(q0-.48)*1.92*power,my=ny0*depth*.25;
          const outside=sampleAt(cx+col+.5-rx,cy+y+my),inside=sampleAt(cx+col+.5-rx,cy+y-my);
          white-=k*(outside*.17+inside*.09);
          tint+=k*(outside-inside)*.115;
       }
       const R=white+tint,G=white+f*5,B=white+f*13-tint;
       const alpha=sampleAt(ax,y0);
       if(qq<.025 && alpha===0){data[i]=R;data[i+1]=G;data[i+2]=B;continue}
       data[i]=R+(52-R)*sampleAt(ax+dx,y0+dy)/255;
       data[i+1]=G+(54-G)*alpha/255;
       data[i+2]=B+(71-B)*sampleAt(ax-dx,y0-dy)/255;
     }
     // Only visit the two rounded ends. Pixels outside the rim are clipped.
     const margin=Math.max(0,Math.floor(r-Math.sqrt(Math.max(0,r*r-y*y)))-2);
     for(let col=margin;col<W-margin;col++){
       if(col===left)col=right;
       const x=col+.5-rx,i=(row*frame.width+col)*4;
       // Distance to the central axis of a capsule. The gradient gives the
       // normal of the curved meniscus independently of the caption length.
       const u=x>half?x-half:x< -half?x+half:0;
       const q=Math.min(1,(u*u+y*y)/(r*r)),q2=q*q,q4=q2*q2;
       const nx=u/r,ny=y/r;
       const bend=(.12*q+.83*q4)*power;
       const thickness=Math.min(r,23*dpr);
       const slipX=thickness*(.275*nx+.073*tiltX)*bend;
       const slipY=thickness*(.275*ny+.073*tiltY)*bend;
       const ax=cx+x*(1-.021*power)-slipX,ay=cy+y*(1-.021*power)-slipY;
       // Three slightly different paths through the glass. The channels
       // coincide in the centre and separate where the glass curves.
       const dispersion=(.055*strength+power*.77)*(.07+.93*q2)*dpr;
       const sx=dispersion*(nx+.18*tiltX),sy=dispersion*(ny+.15*tiltY);
       const green=sampleAt(ax,ay);
       const rr=sampleAt(ax+sx,ay+sy),bb=sampleAt(ax-sx,ay-sy);
       // Edge reflections come from neighbouring ink, not an animated ramp.
       let reflect=0,tint=0;
       if(q>.48){
         const k=(q-.48)*1.92;
         const mx=nx*thickness*.25,my=ny*thickness*.25;
         const outside=sampleAt(cx+x+mx,cy+y+my);
         const inside=sampleAt(cx+x-mx,cy+y-my);
         reflect=k*(outside*.17+inside*.09)*power;
         tint=k*(outside-inside)*.115*power;
       }
       const light=(nx*tiltX+ny*tiltY)*q2;
       const white=255-shade+q4*5+light*19*strength-reflect;
       const chroma=tint+power*q4*light*29;
       const R=white+chroma,G=white+f*5,B=white+f*13-chroma;
       data[i]=R+(52-R)*rr/255;
       data[i+1]=G+(54-G)*green/255;
       data[i+2]=B+(71-B)*bb/255;
       data[i+3]=255
     }
   }
   surface.putImageData(frame,0,0,0,0,W,H)
 }
 group.append(cap);
 group.classList.add('ic-track');
 let items=[],bounds,hand=null,skipClick=0,task=0,pending=0,ready=false,pose=null,dest,previous=0;
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
 const measure=(b)=>{
  const r=b.getBoundingClientRect();
  return {node:b,x:r.left-bounds.left+r.width/2,y:r.top-bounds.top+r.height/2,w:r.width,h:r.height};
 };
 function align(){
  if(!dest)return;
  if(!task)task=requestAnimationFrame(tick);
 }
 function sync(rebuild=false){
  if(!group.getClientRects().length){
   ready=false;pose=null;dest=null;hand=null;cap.hidden=true;
   group.classList.remove('ic-held','ic-drag');vx=vy=previous=0;return;
  }
  bounds=group.getBoundingClientRect();
  if(rebuild||!ready){
   items=[...group.querySelectorAll(selector)].map(measure).filter(b=>b.w>0&&b.h>0);
   if(!items.length){ready=false;cap.hidden=true;return}
   contents();group.classList.toggle('ic-multi',items.at(-1).y-items[0].y>5);
  }
  const target=active(),a=items.find(b=>b.node===target);
  if(!a){cap.hidden=true;ready=false;dest=pose=null;return}
  if(!pose||rebuild&&!hand){pose={x:a.x,y:a.y,w:a.w,h:a.h,lift:0}}
  if(!hand)dest={...a,lift:0};
  // Prepare the first raster during idle time, never in the pointer-down handler.
  if(!warmed&&!red.matches){
    warmed=true;
    const warm=()=>{
      if(!pose||drawable||hand||!ready||document.hidden)return;
      refract({...pose,lift:1},pose.w+3,pose.h+2.5);
    };
    if(window.requestIdleCallback)requestIdleCallback(warm);
    else setTimeout(warm,160);
  }
  ready=true;cap.hidden=false;group.classList.add('ic-ready');align();
 }
 function tick(t){
  task=0;if(!pose||!dest)return;
  const dt=previous?clamp(t-previous,1,45):16.67;previous=t;
  const o=pose,ox=o.x,oy=o.y;let diff=0;
  const blend=red.matches?1:1-Math.exp(-dt/(hand?29:46));
  for(const k of ['x','y','w','h','lift']){
   const jump=hand?.moved&&(k==='x'||k==='y');
   const alpha=jump?1:blend;
   const delta=dest[k]-o[k];
   o[k]+=Math.abs(delta)<.035?delta:alpha*delta;
   diff+=Math.abs(dest[k]-o[k])
  }
  const speedX=clamp((o.x-ox)/dt,-1,1),speedY=clamp((o.y-oy)/dt,-1,1);
  const dec=red.matches?0:Math.exp(-dt/38);
  vx=red.matches?0:speedX*(1-dec)+vx*dec;
  vy=red.matches?0:speedY*(1-dec)+vy*dec;
  if(Math.abs(vx)+Math.abs(vy)<.003)vx=vy=0;
  const motion=red.matches?0:Math.min(1,Math.abs(vx)+Math.abs(vy)+o.lift);
  const w=o.w+motion*3,h=o.h+motion*2.5;
  // Keep the layer dimensions stable. A position or size change during a
  // drag now updates compositor transforms instead of relaying out the track.
  if(!lastW || w/lastW>1.16 || w/lastW<.86 || !motion&&!diff&&lastW!==w){
    lastW=w;cap.style.width=w+'px';
  }
  if(!lastH||!motion&&!diff&&lastH!==h){
    lastH=h;cap.style.height=h+'px';
  }
  const scaleX=w/lastW,scaleY=h/lastH;
  cap.style.transform='translate3d('+(o.x-w/2)+'px,'+(o.y-h/2)+'px,0) scale('+scaleX+','+scaleY+')';
  if(motion||diff>.002)film.style.transform='scale('+frame.width/(dpr*w)+','+frame.height/(dpr*h)+')';
  const moving=!!(motion>0||diff>.002);
  if(drawable!==moving){cap.classList.toggle('ic-refracting',moving);drawable=moving}
  if(moving)refract(o,w,h);
  if(diff>.002||vx||vy)align();else previous=0;
 }
 function queue(rebuild){
  if(rebuild)ready=false;
  if(!pending)pending=requestAnimationFrame(()=>{pending=0;sync(!ready)})
 }
 function nearest(x,y){
  let best=Infinity,hit;
  for(const b of items){
   const u=Math.abs(x-b.x),v=Math.abs(y-b.y);
   const d=Math.hypot(Math.max(0,u-b.w/2),Math.max(0,v-b.h/2))+.001*(u+v);
   if(d<best){best=d;hit=b}
  }
  return hit
 }
 function move(e){
  if(!hand||hand.id!==e.pointerId)return;
  const x=e.clientX-bounds.left,y=e.clientY-bounds.top;
  if(!hand.moved&&Math.hypot(x-hand.x,y-hand.y)<4)return;
  if(!hand.moved){
   hand.moved=true;
   try{group.setPointerCapture(hand.id)}catch{}
   group.classList.add('ic-drag');
  }
  const item=nearest(x,y);
  if(!item||!dest)return;
  const sorted=item.row;
  let w=item.w;
  for(let i=1;i<sorted.length;i++){
   const a=sorted[i-1],b=sorted[i];
   if(x>=a.x&&x<=b.x){w=a.w+(b.w-a.w)*(x-a.x)/(b.x-a.x);break}
  }
  const rim=2+w/2;
  dest.x=clamp(x,rim,bounds.width-rim);
  dest.y=rows.length>1?clamp(y,2+item.h/2,bounds.height-item.h/2-2):item.y;
  dest.w=w;dest.h=item.h;dest.lift=1;
  align()
 }
 function end(e,commit){
  if(!hand||(e.pointerId!==undefined&&e.pointerId!==hand.id))return;
  const prev=hand;hand=null;group.classList.remove('ic-drag','ic-held');
  if(group.hasPointerCapture(prev.id))group.releasePointerCapture(prev.id);
  if(prev.moved){
   skipClick=performance.now()+460;
   const x=e.clientX-bounds.left,y=e.clientY-bounds.top;
   if(commit&&x>=-18&&x<=bounds.width+18&&y>=-22&&y<=bounds.height+22){
    const item=nearest(x,y);
    if(item&&item.node!==active()&&item.node.isConnected)item.node.click();
   }
  }
  sync()
 }
 group.addEventListener('pointerdown',e=>{
  if(red.matches||hand||e.button!==0||!e.isPrimary)return;
  skipClick=0;sync();
  if(!ready)return;
  hand={id:e.pointerId,x:e.clientX-bounds.left,y:e.clientY-bounds.top,moved:false};
  group.classList.add('ic-held');
  dest.lift=1;align();
 });
 group.addEventListener('click',e=>{
  if(e.detail&&performance.now()<skipClick){e.preventDefault();e.stopImmediatePropagation();skipClick=0}
 },true);
 window.addEventListener('pointermove',move,{passive:true});
 window.addEventListener('pointerup',e=>end(e,true),true);
 window.addEventListener('pointercancel',e=>end(e,false),true);
 group.addEventListener('lostpointercapture',e=>{if(e.target===group)end(e,false)});
 window.addEventListener('blur',e=>end(e,false));
 window.addEventListener('keydown',e=>{if(e.key==='Escape')end(e,false)});
 group.addEventListener('change',()=>sync());
 // Changing selection does not invalidate the label atlas.
 const watch=new MutationObserver(records=>{
  if(!group.contains(cap))group.append(cap);
  const rebuild=records.some(r=>!cap.contains(r.target)&&(r.type==='characterData'||r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n!==cap)||r.attributeName==='href'));
  if(rebuild)queue(true);else if(records.some(r=>r.type==='attributes'&&r.target!==group&&!cap.contains(r.target)))sync();
 });
 watch.observe(group,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','href','aria-selected','aria-pressed','checked']});
 new ResizeObserver(()=>queue(true)).observe(group);
 window.addEventListener('resize',()=>queue(true));
 document.fonts.ready.then(()=>queue(true));sync(true);
}
lens(one('.top .seg'),'button',()=>one('.top .seg [aria-selected=true]'));
lens(seg,'label',()=>seg.querySelector('input:checked+label'));
lens(by('seedCats'),'.chip',()=>one('#seedCats .chip.on'));
})();
