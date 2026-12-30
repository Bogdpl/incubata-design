// One animation frame for the viewport and the visible footer.
(() => {
  'use strict';
  const root = document.documentElement;
  const host = document.querySelector('.ny-gifts');
  if (!root.classList.contains('ny') || !host) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Bake each silhouette once. The full-screen pass only moves small sprites.
  function snowSprite(kind) {
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=64;
    const c=sprite.getContext('2d');
    c.translate(32,32);
    if(kind<2) {
      // Soft distant powder and white tufts with a cool, off-centre shadow.
      const puff=c.createRadialGradient(0,0,1,0,0,31);
      puff.addColorStop(0,kind?'#b0c7ea':'#aec7f7');
      puff.addColorStop(.38,kind?'#b2caed':'#b2c7eecc');
      puff.addColorStop(.61,kind?'#a1bbe7bb':'#abc1eb70');
      puff.addColorStop(1,'#879dd200');
      c.fillStyle=puff;c.fillRect(-32,-32,64,64);
      if(kind===1){
        c.beginPath();
        c.arc(-6,-9,12,0,2*Math.PI);
        c.arc(6,-6,9,0,2*Math.PI);
        c.fillStyle='#f9fdff';c.fill();
      }
    } else {
      c.lineCap=c.lineJoin='round';
      c.beginPath();
      for(let i=0;i<6;i++) {
        c.moveTo(0,0);c.lineTo(0,-27);
        if(kind===2) {
          c.moveTo(-7,-19);c.lineTo(0,-12);c.lineTo(7,-19);
          c.moveTo(0,-8);c.lineTo(7,-4);
        } else {
          c.moveTo(-6,-20);c.lineTo(0,-15);c.lineTo(6,-20);
          c.moveTo(-5,-12);c.lineTo(0,-8);c.lineTo(5,-12);
        }
        c.rotate(Math.PI/3);
      }
      c.lineWidth=5.1;c.strokeStyle=kind===2?'#93a9d8':'#8faedd';c.stroke();
      c.lineWidth=1.5;c.strokeStyle='#ffffffad';c.stroke();
    }
    return sprite;
  }
  function snowfall(canvas) {
    const ctx=canvas.getContext('2d');
    if(!ctx)return ()=>{};
    const sprites=[0,1,2,3].map(snowSprite);
    const flakes=[];
    let w=0,h=0,ratio=1,time=0;
    const pixels=()=>root.classList.contains('lowfx')||navigator.hardwareConcurrency<=4?1250000:3000000;
    let budget=pixels(),slow=0,light=false;
    const random=(a,b)=>a+(b-a)*Math.random();
    function create(i) {
      // Stagger the layers so a small screen also gets all four shapes.
      const k=i%12,kind=k===0?2:k===6?3:k<6?0:1;
      const depth=kind>=2?random(.58,1):kind===0?random(.13,.5):random(.26,.82);
      return {
        sprite:sprites[kind],crystal:kind>=2,
        x:random(0,w),y:random(0,h),depth,
        size:kind>=2?random(16,24):kind===0?random(4,9):random(7,14),
        intermittent:i%3===1||i%12===6,
        alpha:kind>=2?random(.48,.79):random(.56,.88),
        speed:random(19,31)+depth*59,
        phase:random(0,Math.PI*2),frequency:random(.6,1.42),
        angle:random(0,Math.PI),spin:random(-.65,.65)
      };
    }
    function resize(){
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(!width||!height)return;
      // Preserve trajectories on rotation and when the mobile toolbar moves.
      for(const f of flakes){f.x*=width/w;f.y*=height/h}
      w=width;h=height;
      ratio=Math.min(devicePixelRatio||1,2,Math.sqrt((light?630000:budget)/(w*h)));
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      ctx.imageSmoothingQuality=budget<3000000||light?'low':'medium';
      const n=Math.min(light?112:210,Math.max(38,Math.round(20+w*h/11200)));
      while(flakes.length<n)flakes.push(create(flakes.length));
      flakes.length=n;
    }
    resize();
    new ResizeObserver(resize).observe(canvas);
    new MutationObserver(()=>{
      if(budget!==pixels()){budget=pixels();resize()}
    }).observe(root,{attributes:true,attributeFilter:['class']});
    return dt=>{
      if(!w||!h||nyHold())return;
      // Only drop detail if frames are consistently late. Leave short
      // stalls (resizing, opening a panel) and the DOM text untouched.
      if(!light&&dt>0&&dt<.2){
        slow=Math.max(0,slow+(dt>.024?1:-1));
        if(slow>=10){light=true;resize()}
      }
      dt=Math.min(.06,dt);
      time+=dt;
      const wind=12*Math.sin(time*.51)+19*Math.sin(time*.23+1.4);
      const gust=Math.pow(Math.max(0,Math.sin(time*.74-.65)),3);
      const strength=.9+.08*Math.cos(time*.47);
      const flurry=.5+.5*Math.cos(time*.55);
      ctx.clearRect(0,0,w,h);
      for(const f of flakes){
        f.phase+=dt*f.frequency;
        f.y+=dt*f.speed*(1+.085*Math.cos(f.phase)+.13*gust);
        f.x+=dt*((wind+32*gust)*f.depth+Math.sin(f.phase)*(6+18*f.depth));
        if(f.y>h+14){f.y=-14;f.x=random(0,w)}
        if(f.x>w+14)f.x=-14;
        if(f.x< -14)f.x=w+14;
        const size=f.size;
        ctx.globalAlpha=f.alpha*strength*(.9+.1*Math.sin(f.phase*1.6))*(f.intermittent?flurry:1);
        if(f.crystal){
          f.angle+=f.spin*dt;
          ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.angle);
          ctx.drawImage(f.sprite,-size/2,-size/2,size,size);ctx.restore();
        }else ctx.drawImage(f.sprite,f.x-size/2,f.y-size/2,size,size);
      }
    };
  }
  const drawSnow=snowfall(document.getElementById("nySnow"));
  const part = (name, transform='') => '<use href="./art/boris.svg#'+name+'" transform="'+transform+'"/>';
  const items = (n, fn) => Array.from({length:n}, (_,i)=>fn(i)).join('');
  const eye = x => '<g transform="translate('+x+' 16.94)"><g class="wy-eye">'+
    part('eye')+part('gaze','translate(.38 .12)')+'</g></g>';
  host.innerHTML = `
    <div class="wy-window">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 260" class="wy-stage" overflow="visible" focusable="false">
      <defs>
        <linearGradient id="wy-ice" x2="0" y2="1">
          <stop stop-color="#fff"/><stop offset=".46" stop-color="#f8fbff"/>
          <stop offset=".89" stop-color="#d8e1fa"/><stop offset="1" stop-color="#acbbe2"/>
        </linearGradient>
        <linearGradient id="wy-knit" x2=".28" y2="1">
          <stop stop-color="#ffac83"/><stop offset=".36" stop-color="#ff5358"/>
          <stop offset=".96" stop-color="#a6113c"/>
        </linearGradient>
        <linearGradient id="wy-spade" x2=".75" y2=".84">
          <stop stop-color="#ffbb65"/><stop offset=".55" stop-color="#ff7237"/><stop offset="1" stop-color="#b83a30"/>
        </linearGradient>
        <linearGradient id="wy-metal"><stop stop-color="#64637e"/><stop offset=".42" stop-color="#fffaf4"/><stop offset="1" stop-color="#6b7595"/></linearGradient>
        <clipPath id="wy-cut"><path id="wy-unplowed" d="M0 235Q26 168 126 163H631V240H0Z"/></clipPath>
        <linearGradient id="wy-wool" x2="1" y2=".24">
          <stop stop-color="#312449"/><stop offset=".43" stop-color="#60517d"/><stop offset=".9" stop-color="#271d41"/>
        </linearGradient>
        <g id="wy-boot">
          <rect x="-7" y="-25" width="14" height="20" rx="6" fill="#362549"/>
          <path d="M-9-16H8L10-10Q21-9 18-2Q9 2-9-1Z" fill="#492d54"/>
          <path d="M-9-4Q1-2 18-4" stroke="#996b5e" stroke-width="2.3" fill="none"/>
          <rect x="-10" y="-19" width="20" height="6" rx="3" fill="url(#wy-ice)"/>
        </g>
        <g id="wy-mitt">
          <ellipse rx="9" ry="10" fill="url(#wy-knit)"/>
          <ellipse cx="6" cy="-4" rx="4" ry="5" fill="#ea3147"/>
          <path d="M-6-4Q-4-7-1-7" fill="none" stroke="#fff4dd" stroke-width="1.7" stroke-linecap="round"/>
        </g>
      </defs>
      <g class="wy-falling">${items(64,i=>`<circle cx="${i*113%590+5}" cy="-5" r="${(i%4)*.52+1.35}"
        fill="${i%3?'#fff':'#c6cdec'}" style="animation-duration:${3.1+(i*13%27)/8}s;animation-delay:-${i*17%59/10}s"/>`)}</g>
      <g clip-path="url(#wy-cut)">
        <g id="wy-bank">
          <path d="M29 224Q56 181 116 192Q167 157 226 185Q298 162 356 192Q407 160 473 191Q545 170 573 222Q502 235 299 232Q106 236 29 224" fill="url(#wy-ice)"/>
          <path d="M58 212Q104 192 155 206T269 205M313 215Q389 185 467 207" fill="none" stroke="#fff" opacity=".8" stroke-width="3"/>
        </g>
      </g>
      <g id="wy-pile" fill="url(#wy-ice)"><ellipse rx="33" ry="17"/><circle cx="-8" cy="-11" r="13"/><circle cx="18" cy="-7" r="10"/></g>
      <g id="wy-actor">
        <ellipse id="wy-shadow" rx="55" ry="7" fill="#655a94" opacity=".17"/>
        <g id="wy-cat">
          <path id="wy-tail" fill="none" stroke="#e57731" stroke-width="10" stroke-linecap="round"/>
          <path id="wy-tip" fill="none" stroke="#ffca7d" stroke-width="10" stroke-linecap="round"/>
          <use id="wy-l" href="#wy-boot"/><use id="wy-r" href="#wy-boot"/>
          <g id="wy-body">
            ${part('robe')}
            <path d="M-32 58Q0 62 32 58" stroke="#fff2df" stroke-width="7" fill="none" stroke-linecap="round"/>
            <path d="M13-2Q-22 29-46 12" stroke="url(#wy-knit)" stroke-width="13" fill="none" stroke-linecap="round"/>
            <path d="M-35 16L-34 7M-41 16L-40 7" stroke="#ffce73" stroke-width="2"/>
            <path d="M-25-7Q0 10 26-7" stroke="url(#wy-knit)" stroke-width="15" fill="none" stroke-linecap="round"/>
            ${part('chin')}
            <g id="wy-head">
              <g transform="translate(-60 -50) scale(3)">
                ${part('furLayer')}${part('brows')}${eye(14.29)}${eye(25.71)}
                ${part('muzzle')}${part('frames')}${part('smile')}
                <image href="./art/hat.webp" x="6" y="-8.6" width="28" height="28"/>
                <path id="wy-drop" d="M31 11Q28 15 31 15.4Q34 15 31 11" fill="#8bd9ff" stroke="#e4faff" stroke-width=".34"/>
              </g>
            </g>
          </g>
          <g id="wy-arm-l">${part('robeArm')}${part('robeCuff')}</g>
          <path id="wy-elbow" stroke="url(#wy-wool)" stroke-linejoin="round" stroke-linecap="round" stroke-width="19" fill="none"/>
          <path id="wy-band" stroke="#9581d8" stroke-linecap="round" stroke-width="6" fill="none"/>
          <g id="wy-arm-r">${part('robeArm')}${part('robeCuff')}</g>
          <g id="wy-shovel">
            <rect x="-43" y="-2.7" width="110" height="5.4" rx="2.7" fill="#8f4a31"/>
            <path d="M-39-1H61" stroke="#ffca73" stroke-width="2"/>
            <path d="M-39 0L-49-9H-55V9H-49Z" fill="none" stroke="#e56e37" stroke-width="4" stroke-linejoin="round"/>
            <path d="M52-12Q66-19 79-19L79 17Q66 17 52 11Z" fill="url(#wy-spade)" stroke="#b53f38" stroke-width="1"/>
            <path d="M58-7L74-10M58 0H74M58 7L74 10" stroke="#ffbb64" stroke-width="2.3" stroke-linecap="round"/>
            <path d="M78-20Q81-2 78 18" stroke="url(#wy-metal)" stroke-width="5" fill="none"/>
            <rect x="44" y="-4" width="14" height="8" rx="3" fill="url(#wy-metal)"/>
          </g>
          <use id="wy-hand-r" href="#wy-mitt"/><use id="wy-hand-l" href="#wy-mitt"/>
        </g>
      </g>
      <g id="wy-spray" fill="url(#wy-ice)">${items(21,i=>'<circle r="'+(2+i%5*1.5)+'"/>')}</g>
    </svg>
    </div>`;
  const el = key => host.querySelector('#wy-'+key);
  const win = host.firstElementChild, stage=win.firstElementChild;
  const eyes = host.querySelectorAll('.wy-eye'), spray = el('spray').children;
  const nodes = Object.fromEntries([...host.querySelectorAll('[id]')].map(e=>[e.id.slice(3),e]));
  const clamp = x=>Math.max(0,Math.min(1,x));
  const ramp=(t,a,b)=>clamp((t-a)/(b-a));
  function ease(t,a,b){const x=ramp(t,a,b);return x*x*(3-2*x)}
  const move=(name,x,y,angle=0,sx=1,sy=sx)=>nodes[name].setAttribute('transform',
    'translate('+x+' '+y+') rotate('+angle+') scale('+sx+' '+sy+')');
  const opacity=(key,v)=>nodes[key].setAttribute('opacity',v);
  const deg=Math.PI/180;
  const seconds=10;
  let pad=0, previous=0, elapsed=0, filling=6, frame=0, visible=false;
  function fit(){
    const rect=host.getBoundingClientRect();
    if(!rect.width)return;
    const w=root.clientWidth;
    // The local path stays centred, but the actor can walk right off the screen.
    win.style.width=w+'px';win.style.left=-rect.left+'px';
    stage.style.left=rect.left+'px';stage.style.width=rect.width+'px';
    pad=Math.max(0,(w-rect.width)*300/rect.width);
  }
  function arm(side,x,y,hx,hy){
    const dx=hx-x,dy=hy-y;
    move('arm-'+side,x,y,Math.atan2(-dx,dy)/deg,1,Math.hypot(dx,dy)/43);
    move('hand-'+side,hx,hy);
  }
  function snow(t,x){
    const cut=38+183*ease(t,1.52,3.14)+198*ease(t,3.72,5.63)+75*ease(t,5.63,6.12);
    move('unplowed',cut,0);
    const scoop=t<3.72?3.12:5.61;
    const level=ease(t,scoop-1.42,scoop)* (1-ease(t,scoop,scoop+.19));
    move('pile',x+81,215,0,level);
    const flight=t-scoop;
    const flying=flight>=0&&flight<.93;
    nodes.spray.style.display=flying?'':'none';
    if(flying)for(let i=0;i<spray.length;i++){
      const p=clamp((flight-i%5*.024)/(.57+i%7*.038));
      const px=(scoop===3.12?253:453)+p*(40+i*23%98);
      const py=206-(62+i*7%58)*4*p*(1-p)+12*p;
      spray[i].setAttribute('transform','translate('+px+' '+py+') scale('+(1-p*p)+')');
    }
  }
  function clean(t){
    const enter=ease(t,0,1.55),exit=ease(t,8.35,seconds);
    const first=ease(t,1.52,3.14),second=ease(t,3.72,5.63);
    const x=-55-(1-enter)*(pad+55)+50*enter+183*first+198*second+(pad+326)*exit;
    const lifting = (a)=>ease(t,a,a+.26)-ease(t,a+.26,a+.66);
    const toss=lifting(3.03)+lifting(5.52);
    const wipe=ease(t,6.05,6.54)-ease(t,7.36,7.86);
    const rest=ease(t,5.84,6.26);
    const carry=ease(t,7.62,8.42);
    const walking=(1-ease(t,5.55,5.91))+ease(t,8.21,8.54);
    const step=(t*2.35+Math.min(pad,720)*.0013*(enter+exit))*Math.PI*2;
    const bob=-Math.abs(Math.sin(step))*4.3*walking;
    const stride=Math.cos(step)*10*walking;
    const y=-78+bob+3*Math.sin(t*5)*wipe;
    move('actor',x,226);move('cat',0,0,0,.91);
    move('l',-14+stride,-Math.max(0,Math.sin(step))*9*walking,-stride*.56);
    move('r',14-stride,-Math.max(0,-Math.sin(step))*9*walking,stride*.56);
    const tail=-52+Math.sin(t*5)*10;
    nodes.tail.setAttribute('d','M-25 -26Q-67 -24 -54 '+tail);
    nodes.tip.setAttribute('d','M-54 '+tail+'q3 -9 -2 -13');
    const lean=5*walking-10*toss-5*wipe;
    move('body',0,y,lean);
    move('head',3,-39+bob*.28,-lean*.45+wipe*9+2*Math.sin(t*4));
    const blink=[1.6,3.29,5.8,7.86,9.3].some(a=>t>a&&t<a+.105);
    for(const eye of eyes)eye.setAttribute('transform','scale(1 '+(blink ? .07 : 1-.88*wipe)+')');
    opacity('drop',ease(t,5.68,6.19)-ease(t,6.54,7.2));
    move('drop',0,2*ease(t,6.2,7));
    // Both grips and the blade share one shaft, including through the lift.
    const angle=26-54*toss+60*rest-119*carry;
    const px=9+48*rest-25*carry,py=-49-11*toss-31*rest+9*carry+bob*.45;
    move('shovel',px,py,angle);
    const dx=Math.cos(angle*deg),dy=Math.sin(angle*deg);
    const release=ease(t,5.86,6.2);
    const rub=ease(t,6.52,6.97)-ease(t,6.97,7.39);
    const handX=-32+stride+(4+39*rub)*wipe;
    const handY=y+45-104*wipe;
    const hx=(px-41*dx)*(1-release)+handX*release;
    const hy=(py-41*dy)*(1-release)+handY*release;
    arm('l',-27,y+2,hx,hy);
    // Bend the elbow outwards as the mitten passes across the brow.
    const blend=ease(t,6,6.19)-ease(t,7.75,7.94);
    opacity('arm-l',1-blend);opacity('elbow',blend);opacity('band',blend);
    if(blend){
      const ex=-32-wipe*(12-17*rub),ey=y+25-wipe*52;
      nodes.elbow.setAttribute('d','M-27 '+(y+2)+'L'+ex+' '+ey+'L'+hx+' '+hy);
      const a=Math.atan2(hy-ey,hx-ex),u=Math.cos(a),v=Math.sin(a);
      const cx=hx-12*u,cy=hy-12*v;
      nodes.band.setAttribute('d','M'+(cx-9*v)+' '+(cy+9*u)+'l'+18*v+' '+(-18*u));
    }
    const grip=22-6*rest-47*carry;
    arm('r',27,y+2,px+grip*dx,py+grip*dy);
    snow(t,x);
  }
  function render(){
    const t=elapsed-filling;
    nodes.actor.style.display=t<0?'none':'';
    nodes.bank.setAttribute('transform','translate(18 226) scale(.8 '+(.08+.92*clamp(elapsed/filling))+') translate(0 -226)');
    if(t>=0)clean(t);
    else{
      move('unplowed',0,0);
      nodes.spray.style.display='none';
      move('pile',0,0,0,0);
    }
  }
  function tick(now){
    const dt=previous?(now-previous)/1000:0;
    previous=now;
    drawSnow(dt);
    if(visible){
      elapsed+=dt;
      if(elapsed>=filling+seconds){elapsed=0;filling=24}
      render();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    const off=root.classList.contains('ny-nosnow')||reduced.matches;
    // Pause decorative work behind dialogs without resetting either timeline.
    const active=!document.hidden&&!off&&!root.classList.contains('ic-gated')&&
      !document.body.classList.contains('ic-dialog')&&!root.classList.contains('gv-lock');
    win.classList.toggle('wy-paused',!visible||!active);
    if(off){elapsed=0;filling=6;render()}
    if(active&&!frame){previous=0;frame=requestAnimationFrame(tick)}
    if(!active&&frame){cancelAnimationFrame(frame);frame=0}
  }
  fit();render();sync();
  new ResizeObserver(fit).observe(host);
  window.addEventListener('resize',fit,{passive:true});
  new IntersectionObserver(([entry])=>{visible=entry.intersectionRatio>=.6;sync()},{threshold:.6}).observe(host);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
})();
