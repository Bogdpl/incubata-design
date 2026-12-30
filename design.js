(()=>{
'use strict';
// Motion from Liquid Glass UI 4.0.7 (MIT, see liquid-glass.LICENSE).
// A held, still pointer may sleep until its next movement.
function stepSpring(s, target, { omega, zeta }, dt) {
    const d = s.x - target;
    if (zeta > 0.9995) {
        const b = s.v + omega * d;
        const e = Math.exp(-omega * dt);
        s.x = target + (d + b * dt) * e;
        s.v = (s.v - omega * b * dt) * e;
    } else {
        const wd = omega * Math.sqrt(1 - zeta * zeta);
        const b = (s.v + zeta * omega * d) / wd;
        const e = Math.exp(-zeta * omega * dt);
        const cos = Math.cos(wd * dt);
        const sin = Math.sin(wd * dt);
        const x = (d * cos + b * sin) * e;
        s.x = target + x;
        s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
    }
    const scale = Math.max(1, Math.abs(target));
    const settled = Math.abs(s.x - target) < 5e-4 * scale && Math.abs(s.v) < 0.005 * scale;
    if (settled) {
        s.x = target;
        s.v = 0;
    }
    return !settled;
}
const clamp = (v, a = 0, b = 1)=>Math.max(a, Math.min(b, v));
const SPRINGS = {
    press: {
        omega: 16,
        zeta: 0.6
    },
    hoverX: {
        omega: 17,
        zeta: 0.42
    },
    hoverY: {
        omega: 12,
        zeta: 0.34
    },
    dropletOut: {
        omega: 5,
        zeta: 0.72
    },
    dropletIn: {
        omega: 13,
        zeta: 0.7
    },
    budBody: {
        omega: 9,
        zeta: 0.6
    },
    budOut: {
        omega: 10.8,
        zeta: 0.75
    },
    budIn: {
        omega: 31.46,
        zeta: 1
    },
    slide: {
        omega: 14,
        zeta: 0.75
    },
    drag: {
        omega: 40,
        zeta: 0.999
    }
};
const TAB_BAR = {
    settle: {
        response: 0.4,
        damping: 0.85
    },
    follow: {
        response: 0.2,
        damping: 0.85
    },
    size: {
        response: 0.25,
        damping: 1
    },
    lift: 16,
    magnify: 0.16,
    rise: {
        response: 0.25,
        damping: 1
    },
    fade: {
        response: 0.4,
        damping: 1
    },
    hang: 0.22,
    near: 8,
    pull: 32
};
function weigh(w, h) {
    const long = Math.max(w, h);
    const small = long < 120;
    const t = small ? 0 : clamp((Math.min(w, h) - 44) / 116);
    const s = small ? 0 : clamp((long - 44) / 116);
    return {
        scale: long > 0 ? 1 + (16 - 12 * t) / long : 1,
        threshold: small ? 2000 : 6000 + 18000 * t,
        hold: {
            response: 0.262 + 0.052 * s,
            damping: 0.625
        },
        release: {
            response: 0.4 - 0.04 * s,
            damping: 0.375 + 0.225 * s
        }
    };
}
const spring = (x = 0)=>({
        x,
        v: 0
    });
const step = (s, target, { response, damping }, dt, unit = 1)=>{
    const moving = stepSpring(s, target, {
        omega: 2 * Math.PI / response,
        zeta: damping
    }, dt);
    if (!moving || Math.abs(s.x - target) * unit >= 0.01 || Math.abs(s.v) * unit >= 0.2) return moving;
    s.x = target;
    s.v = 0;
    return false;
};
function soft(x, low, high) {
    const edge = clamp(x, low, high);
    const tail = (high - low) / 3;
    return tail > 0 ? edge + tail * Math.tanh(0.55 * (x - edge) / tail) : edge;
}
function createFlex() {
    const width = spring(1);
    const height = spring(1);
    const drift = spring();
    let at = null;
    let speed = 0;
    let change = 0;
    let sampled = false;
    let since = 0;
    let to = {
        w: 1,
        h: 1,
        x: 0,
        by: {
            response: 0.444,
            damping: 0.56
        }
    };
    const reset = ()=>{
        at = null;
        sampled = false;
        speed = change = since = 0;
        width.x = height.x = 1;
        drift.x = width.v = height.v = drift.v = 0;
        to = {
            ...to,
            w: 1,
            h: 1,
            x: 0
        };
    };
    return {
        width,
        height,
        drift,
        reset,
        step (dt, x, w, h) {
            since += dt;
            const drawn = x + drift.x * width.x;
            if (at === null || since > 0.05 + 1e-9) {
                sampled = false;
                at = drawn;
                speed = change = since = 0;
            } else if (since >= 0.4 / 120) {
                const next = at + 0.3 * (drawn - at);
                const weight = sampled ? 0.3 : 1;
                const now = speed + weight * ((next - at) / since - speed);
                change += weight * ((Math.abs(now) - Math.abs(speed)) / since - change);
                speed = now;
                at = next;
                sampled = true;
                since = 0;
            }
            const a = step(width, to.w, to.by, dt, w);
            const b = step(height, to.h, to.by, dt, h);
            const c = step(drift, to.x, to.by, dt);
            const t = clamp((Math.min(w, h) - 37) / 33);
            const room = 10 + 90 * t;
            const low = 0.9 - 0.15 * t;
            const high = 1.1 + 0.05 * t;
            const push = Math.abs(change) < 0.001 ? 0 : change / (2000 + 500 * t);
            const widest = Math.min(high, 1 + room / w);
            const thinnest = Math.max(low, 1 - room / h);
            const sx = soft(1 + push * (widest - 1), Math.max(low, 1 - room / w), widest);
            const sy = soft(1 + push * (thinnest - 1), thinnest, Math.min(high, 1 + room / h));
            to = {
                w: sx,
                h: sy,
                x: (1 - sx) * w / 2 * (speed < -0.001 ? -1 : 1),
                by: {
                    response: 0.444 + 0.056 * t,
                    damping: 0.56 + 0.34 * t
                }
            };
            return a || b || c || Math.abs(sx - width.x) > 1e-4 || Math.abs(sy - height.x) > 1e-4;
        }
    };
}
function createTabBarMotion(size, selected) {
    let at = size;
    let index = selected;
    const centre = (i)=>at.slots[i]?.x ?? at.w / 2;
    const x = spring(centre(index));
    const w = spring(at.slots[index]?.w ?? at.h);
    let goal = x.x;
    let wide = w.x;
    let how = TAB_BAR.settle;
    const lift = spring();
    const clear = spring();
    let raised = false;
    let raisedFor = 0;
    let lowering = false;
    let arriving = false;
    const flex = createFlex();
    let bending = false;
    let weight = weigh(at.w, at.h);
    const grow = spring(1);
    const pullX = spring();
    const pullY = spring();
    const strain = spring();
    let to = {
        grow: 1,
        x: 0,
        y: 0,
        strain: 0
    };
    let hold = null;
    const tabAt = (px)=>{
        const inside = (s)=>!!s && px >= s.x - s.w / 2 && px < s.x + s.w / 2;
        return inside(at.slots[index]) ? index : at.slots.findIndex(inside);
    };
    const nearest = (px)=>at.slots.reduce((best, s, i)=>Math.abs(s.x - px) < Math.abs(centre(best) - px) ? i : best, 0);
    const travel = (i, target, by)=>{
        goal = target;
        wide = at.slots[i]?.w ?? wide;
        how = by;
    };
    const pullTo = (p)=>{
        if (!hold) return;
        const { from } = hold;
        const along = (now, start, length)=>{
            const way = now - start;
            const inside = clamp(now, 0, length) - clamp(start, 0, length);
            return Math.sign(way) * Math.min(TAB_BAR.pull / Math.max(1, length), (Math.abs(way) - 0.75 * Math.abs(inside)) / weight.threshold);
        };
        const dx = along(p.x, from.x, at.w);
        const dy = along(p.y, from.y, at.h);
        to = {
            grow: weight.scale,
            x: dx * at.w,
            y: dy * at.h,
            strain: Math.abs(dx) - Math.abs(dy)
        };
    };
    return {
        get selected () {
            return index;
        },
        get held () {
            return !!hold;
        },
        get over () {
            return hold ? hold.over : index;
        },
        layout (next) {
            at = next;
            weight = weigh(at.w, at.h);
            if (!hold) travel(index, centre(index), TAB_BAR.settle);
        },
        rest (i) {
            index = i;
            travel(i, centre(i), TAB_BAR.settle);
            x.x = goal;
            w.x = wide;
            x.v = w.v = 0;
        },
        press (p) {
            const i = tabAt(p.x);
            if (i < 0 || at.slots[i].off) return false;
            arriving = lowering = false;
            hold = {
                index: i,
                from: p,
                over: i,
                dragged: false
            };
            pullTo(p);
            travel(i, centre(i), TAB_BAR.settle);
            raised = true;
            raisedFor = 0;
            return true;
        },
        move (p) {
            if (!hold) return;
            const way = p.x - hold.from.x;
            const next = tabAt(p.x);
            hold.over = next >= 0 ? next : nearest(p.x);
            pullTo(p);
            if (way === 0 && !hold.dragged) return;
            hold.dragged = true;
            const half = (at.slots[hold.over]?.w ?? wide) / 2;
            travel(hold.over, clamp(centre(hold.index) + way, half, Math.max(half, at.w - half)), TAB_BAR.follow);
        },
        release (choose) {
            if (!hold) return index;
            const { over } = hold;
            hold = null;
            to = {
                grow: 1,
                x: 0,
                y: 0,
                strain: 0
            };
            if (choose && at.slots[over] && !at.slots[over].off) index = over;
            travel(index, centre(index), TAB_BAR.settle);
            arriving = Math.abs(x.x - goal) >= TAB_BAR.near;
            lowering = !arriving;
            return index;
        },
        select (i) {
            if (hold || i === index) return;
            index = i;
            travel(i, centre(i), TAB_BAR.settle);
        },
        step (dt) {
            const a = step(x, goal, how, dt);
            const b = step(w, wide, TAB_BAR.size, dt);
            if (arriving && Math.abs(x.x - goal) < TAB_BAR.near) {
                arriving = false;
                lowering = true;
            }
            raisedFor += dt;
            if (lowering && raisedFor >= TAB_BAR.hang) raised = lowering = false;
            const c = step(lift, raised ? 1 : 0, TAB_BAR.rise, dt, TAB_BAR.lift);
            const d = step(clear, raised ? 1 : 0, raised ? TAB_BAR.rise : TAB_BAR.fade, dt, 2);
            const by = hold ? weight.hold : weight.release;
            const e = step(grow, to.grow, by, dt, at.w);
            const f = step(pullX, to.x, by, dt);
            const g = step(pullY, to.y, by, dt);
            const h = step(strain, to.strain, by, dt, at.w);
            const sx = Math.max(0.01, grow.x + strain.x);
            const sy = Math.max(0.01, grow.x - strain.x);
            if (raised || c || d || bending) bending = flex.step(dt, at.w / 2 + pullX.x * sx + (x.x - at.w / 2) * sx, wide + (raised ? TAB_BAR.lift : 0), at.h - 8 + (raised ? TAB_BAR.lift : 0));
            else flex.reset();
            return {
                bar: {
                    x: pullX.x * sx,
                    y: pullY.x * sy,
                    sx,
                    sy
                },
                lens: {
                    x: x.x + flex.drift.x * flex.width.x,
                    w: (w.x + TAB_BAR.lift * lift.x) * flex.width.x,
                    grow: TAB_BAR.lift * lift.x,
                    sy: flex.height.x
                },
                up: clamp(clear.x),
                size: lift.x,
                moving: a || b || c || d || e || f || g || h || bending || arriving || lowering
            };
        }
    };
}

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
 const pad=56;
 let rows=[],lastW=0,lastH=0,paintW=0,paintH=0,sourceScale=1,inkOffset=0,warm=0;
 const cheap=()=>document.documentElement.classList.contains('lowfx')||navigator.hardwareConcurrency<=4;
 function warmUp(){
   if(warm||!window.requestIdleCallback||red.matches||!group.matches('.top .seg,#seedCats,#bMode'))return;
   warm=requestIdleCallback(()=>{
    warm=0;
    if(!ready||!dirty||!dest||!group.isConnected||!group.getClientRects().length)return;
    contents();dirty=false;
   });
 }
 let ratio=1,dpr=1,stride=0,ink=null,inkHeight=0,frame=null,vx=0,vy=0,drawable=false;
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
   // An idle rebuild may happen after a scroll, well after measurement.
   const rect=group.getBoundingClientRect();
   bounds.left=rect.left+group.clientLeft;bounds.top=rect.top+group.clientTop;
   // One backing store per track. During a gesture only the dirty rectangle changes.
   const widest=Math.ceil(Math.max(...items.map(b=>b.w))+52);
   const tallest=Math.ceil(Math.max(...items.map(b=>b.h))+38);
   // Use whole samples per screen pixel at 100%, 125% and 150% scaling.
   ratio=window.devicePixelRatio||1;
   // Keep glyph edges supersampled. On software renderers only the moving
   // optical overlay uses one output sample per physical pixel.
   const samples=cheap()?1:Math.ceil(2/ratio);
   dpr=Math.min(3,ratio*samples);
   const width=Math.ceil(widest*dpr/samples)*samples,height=Math.ceil(tallest*dpr/samples)*samples;
   if(!frame||film.width!==width||film.height!==height){
     film.width=width;film.height=height;
     frame=surface.createImageData(width,height);
   }
   film.style.width=width/dpr+'px';film.style.height=height/dpr+'px';
   paintW=paintH=0;
   film.style.transformOrigin='0 0';
   const inkDpr=Math.min(3,ratio*Math.ceil(2/ratio));
   sourceScale=inkDpr/dpr;inkOffset=(sourceScale-1)*.5;
   stride=atlas.width=Math.ceil((bounds.width+2*pad)*inkDpr);
   atlas.height=Math.ceil((bounds.height+2*pad)*inkDpr);
   brush.setTransform(inkDpr,0,0,inkDpr,pad*inkDpr,pad*inkDpr);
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
   inkHeight=atlas.height;ink=new Uint8Array(stride*inkHeight);
   for(let j=0;j<ink.length;j++)ink[j]=pixels[4*j+3];
   atlas.width=atlas.height=1;
 }
 function sampleAt(x,y){
   x=x*sourceScale+inkOffset;y=y*sourceScale+inkOffset;
   if(x<0||y<0||x>=stride-1||y>=inkHeight-1)return 0;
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
   const repaintW=Math.max(paintW,W),repaintH=Math.max(paintH,H);
   data.fill(0,0,4*frame.width*repaintH);
   paintW=W;paintH=H;
   const speed=Math.min(1,Math.hypot(vx,vy));
   const power=strength*(.23+.57*o.lift+.2*speed);
   const tiltX=(o.x/bounds.width-.5)*.58+vx*.44;
   const tiltY=(o.y/bounds.height-.5)*.43+vy*.38;
   const spread=(.05*strength+power*.43)*dpr;
   const depth=Math.min(1.6*dpr,r*.077)*power;
   const inner=1-rimWidth;
   // The capsule is already shaded by CSS. Keep the optical pass transparent
   // everywhere except the source ink and its displaced colour channels.
   for(let row=0;row<H;row++){
     const y=row-cy;
     if(Math.abs(y)>=r)continue;
     const arc=Math.sqrt(r*r-y*y);
     const start=Math.max(0,Math.ceil(cx-half-arc)),end=Math.min(W-1,Math.floor(cx+half+arc));
     const flatEnd=Math.ceil(cx-half),flatStart=Math.floor(cx+half);
     const v=(y/r+1)*.5,glass=255-21*v-100*Math.max(0,v-.7);
     let amount=0,dx=0,dy=0,sx=0,sy=0;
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
       }
       if(!amount)continue;
       const px=x0+col,py=y0+row,ax=px-dx,ay=py-dy;
       const mid=sampleAt(ax,ay);
       const redRay=sampleAt(ax+sx,ay+sy),blueRay=sampleAt(ax-sx,ay-sy);
       // Also cover the unbent DOM stroke where the rays moved away from it.
       if(!(mid||redRay||blueRay||sampleAt(px,py)))continue;
       const i=(row*frame.width+col)*4,bg=glass;
       // Retain thin, unsaturated strokes where all three rays coincide.
       const common=Math.min(mid,redRay,blueRay);
       data[i]=bg-.99*redRay+.20*common;
       data[i+1]=bg+1-.93*mid+.15*common;
       data[i+2]=bg+6-.94*blueRay+.23*common;
       // Mix some luminance back into the outermost rays on white backgrounds.
       const grey=.25*data[i]+.55*data[i+1]+.20*data[i+2];
       for(let ch=i;ch<i+3;ch++)data[ch]=data[ch]*.78+grey*.22;
       data[i+3]=255*amount;
     }
   }
   surface.putImageData(frame,0,0,0,0,repaintW,repaintH)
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
  pose=dest=hand=travel=null;
  for(const name of ['--lg-pull','--lg-sx','--lg-sy'])group.style.removeProperty(name);
  cap.hidden=film.hidden=true;
  drawable=false;vx=vy=previous=0;
  cap.classList.remove('ic-refracting');
  group.classList.remove('ic-held','ic-drag','ic-ready');
 }
 function align(){
  if(!dest)return;
  if(!task)task=requestAnimationFrame(tick);
 }
 function sync(rebuild=false,origin=null,remeasure=false){
  // Selection never changes the geometry. A fresh pointer press still
  // measures the track's viewport origin after scrolling.
  if(!remeasure&&!rebuild&&ready&&pose){
    const target=active(),a=items.find(b=>b.node===target);
    if(a){
      if(!hand){travel?.select(items.indexOf(a));dest={...a,lift:0};align()}
      return;
    }
  }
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
  if(!pose||rebuild&&!hand){
    pose={x:a.x,y:a.y,w:a.w,h:a.h,lift:0};setUp(a);
  } else if(!hand)travel?.select(items.indexOf(a));
  if(!hand)dest={...a,lift:0};
  cap.hidden=false;group.classList.add('ic-ready');align();if(dirty)warmUp();
 }
// The tab bar controller emits geometry only. Keep native controls and all
// their actions in the application. No DOM labels are scaled or captured.
const bar = group.matches('.top .seg');
let travel = null, ySpring, hSpring, wrapSpring;
const spring = x => ({x, v:0});
function setUp(a) {
  const size = {w:bounds.width,h:bounds.height,slots:items.map(i=>({x:i.x,w:i.w,off:disabled(i.node)}))};
  const index = items.indexOf(a);
  travel = rows.length===1 ? createTabBarMotion(size,index) : null;
  wrapSpring={x:spring(a.x),w:spring(a.w),lift:spring(0)};
  ySpring=spring(a.y);hSpring=spring(a.h);
}
function advance(o,dt) {
  const by=hand?.moved?SPRINGS.drag:SPRINGS.slide;
  let busy=stepSpring(ySpring,dest.y,by,dt);
  busy=stepSpring(hSpring,dest.h,SPRINGS.drag,dt)||busy;
  o.y=ySpring.x;o.h=hSpring.x;
  if (travel) {
    const f=travel.step(dt), {lens:L,bar:B}=f;
    // Transfer the pull to the *surface*, not the DOM containing the text.
    const give=bar?.56:.19;
    o.x=L.x+give*B.x;
    const gain=bar?1:.56;
    o.w=L.w-L.grow*(1-gain);
    o.h=(o.h+L.grow*gain)*L.sy;
    o.lift=f.up;
    if(bar){
      group.style.setProperty('--lg-sx',(1+(B.sx-1)*give).toFixed(4));
      group.style.setProperty('--lg-sy',(1+(B.sy-1)*give).toFixed(4));
      group.style.setProperty('--lg-pull',(B.x*give).toFixed(2)+'px');
    }
    busy=f.moving||busy;
  } else {
    // When categories wrap the selection has two independent axes.
    for(const key of ['x','w','lift']){
      const k=wrapSpring[key];
      busy=stepSpring(k,dest[key],key==='lift'?SPRINGS.press:by,dt)||busy;
      o[key]=k.x;
    }
    o.w+=8*o.lift; o.h+=8*o.lift;
  }
  return busy;
}
function tick(t){
  task=0;if(!pose||!dest)return;
  const dt=previous?clamp(t-previous,1,48):16.67;previous=t;
  const o=pose,ox=o.x,oy=o.y;
  let busy=false;
  if(red.matches){
    Object.assign(o,{x:dest.x,y:dest.y,w:dest.w,h:dest.h,lift:0});
  }else busy=advance(o,dt/1000);
  const dec=red.matches?0:Math.exp(-dt/36);
  vx=red.matches?0:clamp((o.x-ox)/dt,-1,1)*(1-dec)+vx*dec;
  vy=red.matches?0:clamp((o.y-oy)/dt,-1,1)*(1-dec)+vy*dec;
  if(Math.abs(vx)+Math.abs(vy)<.006)vx=vy=0;
  const w=Math.max(2,o.w),h=Math.max(2,o.h);
  const moving=!red.matches&&!!(hand?.moved||vx||vy||Math.abs(o.x-dest.x)+Math.abs(o.y-dest.y)>.2&&!hand);
  if(moving&&(dirty||ratio!==(window.devicePixelRatio||1))){contents();dirty=false}
  if(!lastW||w/lastW>1.3||w/lastW<.77||!busy&&lastW!==w){
    lastW=w;cap.style.width=w+'px';
  }
  if(!lastH||!busy&&lastH!==h){
    lastH=h;cap.style.height=h+'px';
  }
  cap.style.transform='translate3d('+(o.x-w/2)+'px,'+(o.y-h/2)+'px,0) scale('+(w/lastW)+','+(h/lastH)+')';
  cap.style.setProperty('--lg-light',(18+o.x/bounds.width*64-11*vx).toFixed(1)+'%');
  cap.style.setProperty('--lg-hue',(124+o.x/bounds.width*91-22*vx+10*vy).toFixed(1)+'deg');
  cap.style.setProperty('--lg-lift',Math.max(0,o.lift).toFixed(3));
  if(drawable!==moving){film.hidden=!moving;cap.classList.toggle('ic-refracting',moving);drawable=moving}
  if(moving)refract(o,w,h);
  if(busy||vx||vy)align();else previous=0;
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
  travel?.move({x,y});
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
  const prev=hand;hand=null;travel?.release(false);group.classList.remove('ic-drag','ic-held');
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
  skipClick=0;sync(false,origin,true);
  if(!ready||!dest)return;
  hand={id:e.pointerId,x:e.clientX-bounds.left,y:e.clientY-bounds.top,moved:false};
  if(travel){
    const picked=items.find(i=>i.node===origin)||nearest(hand.x,hand.y);
    if(!picked||!travel.press({x:clamp(hand.x,picked.x-picked.w/2+.1,picked.x+picked.w/2-.1),y:hand.y})){hand=null;return}
  }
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
  else if(records.some(r=>r.type==='attributes'&&r.target!==group&&r.target!==film&&!cap.contains(r.target))){
    if(ready&&pose&&!pending)sync();else queue(false);
  }
 });
 watch.observe(group,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','class','href','aria-selected','aria-pressed','checked']});
 mounted.set(group,{
  refresh:()=>queue(true),
  dispose(){
   if(warm)window.cancelIdleCallback?.(warm);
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
 if(node.nodeType!==1||node.namespaceURI!=="http://www.w3.org/1999/xhtml"||node.matches('.ic-lens,.ic-optics'))return;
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
// Use a single delegated animation for the clear and tinted action buttons.
// Their faces swell independently of the glyphs. No code runs for idle controls.
const keyFaces='.top #helpBtn,.top #soundToggle,.top #tab-stamp,.entry .counter .icon-btn,.app .btn:not(.quiet):not(.sh-ghost),.entry .chips .chip';
const faces=new Map();
let paint=0,clock=0,down=null;
function animateFaces(t) {
  paint=0;
  const dt=clock?Math.min(.045,(t-clock)/1000):1/60;
  clock=t;
  for(const [b,r] of faces){
    const show=b.isConnected&&!b.disabled&&!red.matches;
    const pressed=show&&down?.b===b, lit=show&&r.over;
    let active=stepSpring(r.p,pressed?1:0,SPRINGS.press,dt);
    active=stepSpring(r.a,pressed?1:lit?.52:0,SPRINGS.press,dt)||active;
    active=stepSpring(r.x,r.u,SPRINGS.hoverX,dt)||active;
    active=stepSpring(r.y,r.v,SPRINGS.hoverY,dt)||active;
    if(!show||!active&&!lit&&!pressed){
      for(const k of ['x','y','press','shine'])b.style.removeProperty('--lg-'+k);
      faces.delete(b);continue;
    }
    b.style.setProperty('--lg-x',r.x.x.toFixed(2)+'%');
    b.style.setProperty('--lg-y',r.y.x.toFixed(2)+'%');
    b.style.setProperty('--lg-press',r.p.x.toFixed(3));
    b.style.setProperty('--lg-shine',clamp(r.a.x).toFixed(3));
    if(active)wake();
  }
  if(!paint)clock=0;
}
function wake(){if(!paint)paint=requestAnimationFrame(animateFaces)}
function face(e,kind){
  if(red.matches||!e.isPrimary||!(e.target instanceof Element))return;
  const b=e.target.closest(keyFaces);
  if(!b||b.disabled||b.closest('.ic-track')||b.getAttribute('aria-disabled')==='true')return;
  const r=faces.get(b)||{p:{x:0,v:0},a:{x:0,v:0},x:{x:50,v:0},y:{x:0,v:0}};
  if(kind==='out'){
    if(b.contains(e.relatedTarget))return;
    r.over=false;
    wake();return;
  }
  const rect=b.getBoundingClientRect();
  r.over=e.pointerType!=='touch';
  r.u=clamp(100*(e.clientX-rect.left)/rect.width,0,100);
  r.v=clamp(100*(e.clientY-rect.top)/rect.height,0,100);
  if(kind==='down'&&e.button===0)down={b,id:e.pointerId};
  faces.set(b,r);wake();
}
for(const kind of ['move','down','out','over']){
 document.addEventListener('pointer'+kind,e=>face(e,kind),{passive:true,capture:true});
}
function up(e){
  if(!down||e.pointerId!=null&&down.id!==e.pointerId)return;
  down=null;wake();
}
for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,up,{passive:true,capture:type!=='blur'});
red.addEventListener('change',()=>{down=null;wake();refreshAll()});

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
