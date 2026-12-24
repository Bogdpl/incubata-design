(()=>{
'use strict';
const by=id=>document.getElementById(id);
const red=matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
function el(tag,cl){const e=document.createElement(tag);e.className=cl;return e}
const strength=4;
const look=new URLSearchParams(location.search).get('look');
if(/^[1-5]$/.test(look))document.documentElement.dataset.look=look;

// Only segmented, single-choice controls. A prefix, a checkbox, or a button
// which performs an action on its own must keep its native interaction.
const tracks='#bMode,.seg,.sh-yn,.wseg,.st-mode,.st-tabs,.stp,.t-repeats-actions,#seedCats,#kLam,#kTarget,#hLam';
const selector=':scope > button,:scope > label';
const mounted=new WeakMap();
if(!window.ResizeObserver)return;
const resize=new ResizeObserver(entries=>{
 for(const {target} of entries)mounted.get(target)?.refresh();
});
function lens(group){
 if(mounted.has(group))return;
 const active=()=>group.querySelector(':scope > button[aria-selected=true],:scope > button[aria-pressed=true],:scope > button.on,:scope > input:checked+label');
 const disabled=node=>node.matches(':disabled,[aria-disabled=true]')||node.control?.disabled;
 let gesture=null;
 const life=new AbortController();
 const cap=el('span','ic-lens');
 cap.style.transformOrigin='0 0';
 cap.setAttribute('aria-hidden','true');
 cap.inert=true;
 // A small local texture per track. Only the visible button captions, separators
 // and their own SVG symbols enter the texture. No document or form capture.
 const film=el('canvas','ic-optics'), surface=film.getContext('2d',{alpha:true,willReadFrequently:true});
 const atlas=el('canvas',''),brush=atlas.getContext('2d',{willReadFrequently:true});
 if(!surface||!brush)return;
 const pad=20;
 let rows=[],lastW=0,lastH=0;
 let ratio=1,dpr=1,stride=0,ink=null,frame=null,vx=0,vy=0,drawable=false;
 // The glass sits below the labels. Only the curved rim overlays the text.
 film.hidden=true;
 film.setAttribute('aria-hidden','true');
 film.inert=true;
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
   const widest=Math.ceil(Math.max(...items.map(b=>b.w))+10);
   const tallest=Math.ceil(Math.max(...items.map(b=>b.h))+7);
   // Use whole samples per screen pixel at 100%, 125% and 150% scaling.
   ratio=window.devicePixelRatio||1;
   const samples=Math.ceil(2/ratio);
   dpr=Math.min(3,ratio*samples);
   const width=Math.ceil(widest*dpr/samples)*samples,height=Math.ceil(tallest*dpr/samples)*samples;
   if(!frame||film.width!==width||film.height!==height){
     film.width=width;film.height=height;
     frame=surface.createImageData(width,height);
   }
   film.style.width=width/dpr+'px';film.style.height=height/dpr+'px';
   lastW=lastH=0;
   film.style.transformOrigin='0 0';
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
 // Distance from the edge in units of the capsule radius. The previous
 // falloff began at q=.28 (q = squared distance from the central axis).
 const rimWidth=2*(1-Math.sqrt(.28));
 function refract(o,w,h){
   if(!ink)return;
   // Snap only the raster origin. Preserve the subpixel pose of the glass
   // and sample the stationary label texture in the same track coordinates.
   const left=Math.floor((bounds.left+o.x-w/2)*ratio)/ratio-bounds.left;
   const top=Math.floor((bounds.top+o.y-h/2)*ratio)/ratio-bounds.top;
   film.style.transform='translate3d('+left+'px,'+top+'px,0)';
   const x0=(left+pad)*dpr,y0=(top+pad)*dpr;
   const cx=(o.x-left)*dpr-.5,cy=(o.y-top)*dpr-.5;
   const W=Math.min(frame.width,Math.ceil(cx+.5+w*dpr/2));
   const H=Math.min(frame.height,Math.ceil(cy+.5+h*dpr/2));
   const data=frame.data,r=Math.min(w,h)*.5*dpr,half=w*.5*dpr-r;
   data.fill(0);
   const speed=Math.min(1,Math.hypot(vx,vy));
   const power=strength*(.22+.57*o.lift+.21*speed);
   const tiltX=(o.x/bounds.width-.5)*.58+vx*.44;
   const tiltY=(o.y/bounds.height-.5)*.43+vy*.38;
   const spread=(.075*strength+power*.72)*dpr;
   const depth=Math.min(1.43*dpr,r*.068)*power;
   const inner=1-rimWidth;
   // Reflections move with the normal, the pointer and the tilt of the glass.
   const shineX=tiltX*.72-.44,shineY=-Math.sqrt(1-shineX*shineX);
   const glint=(.62+.38*speed)*o.lift+.36*speed;
   for(let row=0;row<H;row++){
     const y=row-cy;
     if(Math.abs(y)>=r)continue;
     const arc=Math.sqrt(r*r-y*y);
     const start=Math.max(0,Math.ceil(cx-half-arc)),end=Math.min(W-1,Math.floor(cx+half+arc));
     const flatEnd=Math.ceil(cx-half),flatStart=Math.floor(cx+half);
     const v=(y/r+1)*.5,glass=255-21*v-100*Math.max(0,v-.7);
     let amount=0,dx=0,dy=0,sx=0,sy=0,light=0,redTint=0,blueTint=0;
     for(let col=start;col<=end;col++){
       // The surface normal is constant along the flat part of each row.
       if(col<=flatEnd||col>=flatStart||col===start){
         const x=col-cx,u=x>half?x-half:x< -half?x+half:0;
         const dist=Math.sqrt(u*u+y*y)/r;
         if(dist>1||dist<=inner){amount=0;continue}
         const t=(dist-inner)/rimWidth;
         // Skip the clear centre; leave the browser's original text untouched.
         if(t<.26){amount=0;continue}
         const k=Math.min(1,(t-.26)*2.22);
         const nx=u/(r*dist),ny=y/(r*dist);
         const tilt=nx*tiltX+ny*tiltY;
         const inset=(1-dist)*r/dpr,edge=Math.min(1,inset*.83);
         amount=k*k*(3-2*k)*edge;
         // A shared bend, with separate red and blue rays at the rounded lip.
         const bend=depth*t*t*(1+.14*tilt)*edge;
         const split=spread*t*(.22+.78*t);
         dx=bend*nx;dy=bend*ny;
         sx=split*(nx+.18*tiltX);
         sy=split*(ny+.15*tiltY);
         const facing=nx*shineX+ny*shineY;
         const shine=Math.max(0,Math.abs(facing)*6-5);
         const ridge=Math.max(0,1-Math.abs(inset-2.8)*.46);
         const bevel=Math.max(0,1-Math.abs(inset-5)*.24);
         light=(.18+tilt)*t*power*6+ridge*(10+shine*36)-bevel*(10+8*glint);
         const flash=glint*ridge*(.24+.76*shine);
         redTint=flash*(nx*44-20);blueTint=flash*(15-nx*37);
       }
       if(!amount)continue;
       const ax=x0+col-dx,ay=y0+row-dy,i=(row*frame.width+col)*4;
       // Preserve common luminance and continuous coverage, including small
       // differences in antialiased strokes on low-density screens.
       const mid=sampleAt(ax,ay),bg=glass+light;
       const redRay=sampleAt(ax+sx,ay+sy),blueRay=sampleAt(ax-sx,ay-sy);
       // Retain thin, unsaturated strokes where all three rays coincide.
       const common=Math.min(mid,redRay,blueRay);
       data[i]=bg+redTint-.99*redRay+.20*common;
       data[i+1]=bg+1-.93*mid+.15*common;
       data[i+2]=bg+6+blueTint-.94*blueRay+.23*common;
       data[i+3]=255*amount;
     }
   }
   surface.putImageData(frame,0,0)
 }
 group.append(cap,film);
 group.classList.add('ic-track');
 let items=[],bounds,hand=null,skipClick=0,task=0,pending=0,ready=false,pose=null,dest,previous=0,dirty=true;
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
 const measure=(b)=>{
  const r=b.getBoundingClientRect();
  return {node:b,x:r.left-bounds.left+r.width/2,y:r.top-bounds.top+r.height/2,w:r.width,h:r.height};
 };
 function clear(){
  gesture?.abort();gesture=null;
  pose=dest=hand=null;
  cap.hidden=film.hidden=true;
  drawable=false;vx=vy=previous=0;
  cap.classList.remove('ic-refracting');
  group.classList.remove('ic-held','ic-drag','ic-ready');
 }
 function align(){
  if(!dest)return;
  if(!task)task=requestAnimationFrame(tick);
 }
 function sync(rebuild=false,origin=null){
  if(!group.isConnected||!group.getClientRects().length){
   ready=false;clear();return;
  }
  const rect=group.getBoundingClientRect();
  bounds={left:rect.left+group.clientLeft,top:rect.top+group.clientTop,width:group.clientWidth,height:group.clientHeight};
  if(rebuild||!ready){
   items=[...group.querySelectorAll(selector)].map(measure).filter(b=>b.w>0&&b.h>0);
   if(!items.length){ready=false;clear();return}
   rows=[];
   for(const item of items){
     let row=rows.find(r=>Math.abs(r[0].y-item.y)<2);
     if(!row){row=[];rows.push(row)}
     row.push(item);item.row=row;
   }
   for(const row of rows)row.sort((a,b)=>a.x-b.x);
   dirty=true;ready=true;
   group.classList.toggle('ic-multi',items.at(-1).y-items[0].y>5);
  }
  const target=active()||origin;
  const a=items.find(b=>b.node===target);
  if(!a){if(!hand)clear();return}
  if(!pose||rebuild&&!hand){pose={x:a.x,y:a.y,w:a.w,h:a.h,lift:0}}
  if(!hand)dest={...a,lift:0};
  cap.hidden=false;group.classList.add('ic-ready');align();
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
  // Stretch along the direction of motion, then settle without a loop.
  const stretch=red.matches?0:Math.min(1,Math.abs(vx))*o.lift;
  const w=o.w+motion*3+stretch*4,h=o.h+motion*3-stretch*1.35;
  // Keep the layer dimensions stable. A position or size change during a
  // drag now updates compositor transforms instead of relaying out the track.
  // Idle controls keep only the CSS glass. Allocate pixel buffers on motion.
  const moving=!red.matches&&!!(hand?.moved||vx||vy||Math.abs(o.x-dest.x)+Math.abs(o.y-dest.y)>.002);
  if(moving&&(dirty||ratio!==(window.devicePixelRatio||1))){contents();dirty=false}
  if(!lastW || w/lastW>1.16 || w/lastW<.86 || !motion&&!diff&&lastW!==w){
    lastW=w;cap.style.width=w+'px';
  }
  if(!lastH||!motion&&!diff&&lastH!==h){
    lastH=h;cap.style.height=h+'px';
  }
  const scaleX=w/lastW,scaleY=h/lastH;
  cap.style.transform='translate3d('+(o.x-w/2)+'px,'+(o.y-h/2)+'px,0) scale('+scaleX+','+scaleY+')';
  // A press on its own raises the glass without re-rasterising any glyph.
  if(drawable!==moving){film.hidden=!moving;cap.classList.toggle('ic-refracting',moving);drawable=moving}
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
  gesture?.abort();gesture=null;
  const prev=hand;hand=null;group.classList.remove('ic-drag','ic-held');
  if(group.hasPointerCapture(prev.id))group.releasePointerCapture(prev.id);
  if(prev.moved){
   skipClick=performance.now()+460;
   const x=e.clientX-bounds.left,y=e.clientY-bounds.top;
   if(commit&&x>=-18&&x<=bounds.width+18&&y>=-22&&y<=bounds.height+22){
    const item=nearest(x,y);
    if(item&&!disabled(item.node)&&item.node!==active()&&item.node.isConnected)item.node.click();
   }
  }
  sync()
 }
 group.addEventListener('pointerdown',e=>{
  if(red.matches||hand||e.button!==0||!e.isPrimary)return;
  const origin=e.target.closest('button,label');
  if((origin&&disabled(origin))||e.target.closest('.st-tabs-note'))return;
  skipClick=0;sync(false,origin);
  if(!ready||!dest)return;
  hand={id:e.pointerId,x:e.clientX-bounds.left,y:e.clientY-bounds.top,moved:false};
  group.classList.add('ic-held');
  dest.lift=1;align();
  // Only the control being dragged needs global listeners.
  gesture=new AbortController();
  const {signal}=gesture;
  window.addEventListener('pointermove',move,{passive:true,signal});
  window.addEventListener('pointerup',e=>end(e,true),{capture:true,signal});
  window.addEventListener('pointercancel',e=>end(e,false),{capture:true,signal});
  group.addEventListener('lostpointercapture',e=>{if(e.target===group)end(e,false)},{signal});
  window.addEventListener('blur',e=>end(e,false),{signal});
  window.addEventListener('keydown',e=>{if(e.key==='Escape')end(e,false)},{signal});
 },{signal:life.signal});
 group.addEventListener('click',e=>{
  if(e.detail&&performance.now()<skipClick){e.preventDefault();e.stopImmediatePropagation();skipClick=0}
 },{capture:true,signal:life.signal});
 group.addEventListener('change',()=>sync(),{signal:life.signal});
 // Changing selection does not invalidate the label atlas.
 const watch=new MutationObserver(records=>{
  if(cap.parentNode!==group||film.previousElementSibling!==cap)group.append(cap,film);
  const rebuild=records.some(r=>r.target!==film&&!cap.contains(r.target)&&(r.type==='characterData'||r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n!==cap&&n!==film)||['href','hidden'].includes(r.attributeName)));
  if(rebuild)queue(true);
  else if(records.some(r=>r.type==='attributes'&&r.target!==group&&r.target!==film&&!cap.contains(r.target)))queue(false);
 });
 watch.observe(group,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','class','href','aria-selected','aria-pressed','checked']});
 mounted.set(group,{
  refresh:()=>queue(true),
  dispose(){
   life.abort();watch.disconnect();resize.unobserve(group);clear();
   cancelAnimationFrame(task);cancelAnimationFrame(pending);
   mounted.delete(group);
   cap.remove();film.remove();
   group.classList.remove('ic-track','ic-multi');
  }
 });
 resize.observe(group);
 sync(true);
}
// Rows and dialogs are created on demand. A moved or reused element keeps
// its controller. Disconnected controls release observers and graphics buffers.
function visit(node,fn){
 if(node.nodeType!==1||node.matches('.ic-lens,.ic-optics'))return;
 if(node.matches(tracks))fn(node);
 if(node.childElementCount)node.querySelectorAll(tracks).forEach(fn);
}
const lifecycle=new MutationObserver(records=>{
 for(const record of records){
  for(const node of record.removedNodes)if(!node.isConnected)visit(node,g=>mounted.get(g)?.dispose());
  for(const node of record.addedNodes)if(node.isConnected)visit(node,lens);
 }
});
lifecycle.observe(document.body,{childList:true,subtree:true});
document.querySelectorAll(tracks).forEach(lens);
const refreshAll=()=>document.querySelectorAll(tracks).forEach(g=>mounted.get(g)?.refresh());
window.addEventListener('resize',refreshAll,{passive:true});
document.fonts.ready.then(refreshAll);
})();

// Keep each reference section independent of form input and of the other guide.
for(const guide of document.querySelectorAll('#dilGuideMain,#dilGuideHow')){
 const key='ui:guide:'+guide.id;
 const items=[...guide.querySelectorAll(':scope > details')];
 try{
  const open=localStorage.getItem(key);
  if(open!==null&&items[open])items[open].open=true;
 }catch{}
 guide.addEventListener('toggle',()=>{
  try{localStorage.setItem(key,String(items.findIndex(item=>item.open)))}catch{}
 },true);
}
