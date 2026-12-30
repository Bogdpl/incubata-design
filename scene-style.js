"use strict";

// Materials shared by the inline SVG players. Build the swatches only when
// the first illustration is mounted. Motion and copy stay in the scene data.
window.styleIncubataScene = (() => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs) => {
    const node = document.createElementNS(ns, tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    return node;
  };
  const paint = id => "url(#ic-art-"+id+")";
  const ref = id => svg("use",{href:"#ic-art-"+id});
  const set = new Set();
  let defs;
  function swatch(id, stops, attr = {}, radial = false) {
    const g = svg(radial?"radialGradient":"linearGradient",{id:"ic-art-"+id,...attr});
    stops.forEach(([offset,color,opacity=1])=>g.append(svg("stop",{
      offset:offset+"%", "stop-color":color, "stop-opacity":opacity
    })));
    defs.append(g);
    set.add(id);
  }
  const vertical={x1:0,x2:0,y1:0,y2:1};
  const tilt={x1:.25,x2:.68,y1:0,y2:1};
  const round={cx:.35,cy:.24,r:.82};
  function init() {
    const bank=svg("svg",{width:0,height:0,"aria-hidden":true,focusable:false});
    bank.style.cssText="position:absolute;overflow:hidden;pointer-events:none";
    defs=svg("defs",{});
    bank.append(defs);
    document.body.append(bank);
    swatch("surface",[[0,"#fff"],[57,"#fff"],[100,"#f8f8fc"]],vertical);
    swatch("field",[[0,"#e8e9f1"],[12,"#f9f9fc"],[70,"#fff"],[100,"#fcfcff"]],vertical);
    swatch("key",[[0,"#fff"],[40,"#fafaff"],[87,"#e9ebf3"],[100,"#d4d7e3"]],vertical);
    swatch("pale",[[0,"#f7f6fc"],[62,"#e9e6f4"],[100,"#d8d4e9"]],tilt);
    swatch("accent",[[0,"#9488b7"],[24,"#8073a6"],[80,"#675a8e"],[100,"#544877"]],tilt);
    swatch("ink",[[0,"#afb4c7"],[52,"#858ba3"],[100,"#697087"]],vertical);
    swatch("glass",[[0,"#bec8db"],[5,"#f8fcff"],[15,"#fff"],[48,"#eef1f9"],[77,"#fff"],[96,"#cad3e7"],[100,"#a3afca"]]);
    swatch("pearl",[[0,"#fff"],[34,"#fff"],[66,"#edf0fa"],[89,"#c4cce1"],[100,"#f6f7fc"]],round,true);
    swatch("disc",[[0,"#fbfcff"],[52,"#edecf7"],[86,"#d9d6ec"],[100,"#cbc8df"]],round,true);
    swatch("press",[[0,"#fff",.03],[60,"#efebff",.17],[84,"#9989c0",.42],[100,"#655689",.6]],{cx:.5,cy:.5,r:.5},true);
    swatch("rim",[[0,"#fff"],[29,"#a4a8d7"],[60,"#746797"],[89,"#8cbfd6"],[100,"#f6c2d5"]],tilt);
    swatch("pageL",[[0,"#ebecf6"],[4,"#fff"],[67,"#fdfdff"],[91,"#edeef6"],[100,"#c0c5d8"]]);
    swatch("pageR",[[0,"#dfe2ef"],[17,"#fafbff"],[90,"#fff"],[100,"#e3e5f1"]]);
    swatch("ribbon",[[0,"#dd6379"],[24,"#f38a8e"],[83,"#d74762"],[100,"#ac304b"]]);
    swatch("gold",[[0,"#bc7327"],[11,"#efae48"],[26,"#ffe5a2"],[37,"#fff0b5"],[49,"#f7cb6d"],[77,"#df8a30"],[93,"#ffd884"],[100,"#b56b1a"]]);
    swatch("light",[[0,"#fff"],[36,"#fff0b5"],[100,"#dc9633"]],vertical);
    swatch("foot",[[0,"#332d4b",.26],[100,"#686194",0]],{cx:.5,cy:.5,r:.5},true);
    defs.insertAdjacentHTML("beforeend",`
      <g id="ic-art-portrait">
        <ellipse rx="23" ry="3.3" cy="38" fill="url(#ic-art-foot)"/>
        <rect x="-18" y="-14" width="36" height="52" rx="16" fill="url(#ic-art-pearl)" stroke="#858da9" stroke-width="1.1"/>
        <path d="M-11-8L-5 5L0 1L5 5L11-8M0 1V36" stroke="#babed4" stroke-width="1" fill="none"/>
        <path d="M-12 8L-12 28M12 8L12 28" stroke="#abaec4" stroke-width=".7" stroke-linecap="round"/>
        <rect x="3" y="9" width="7" height="5" rx="1" fill="url(#ic-art-accent)" />
        <path d="M5 10.7H8" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>
        <circle cy="-26" r="13" fill="url(#ic-art-pearl)" stroke="#838ba3" stroke-width="1.1"/>
        <rect x="-9.5" y="-33.3" width="19" height="9.5" rx="4.6" fill="url(#ic-art-ink)" stroke="#696f8e" stroke-width=".65"/>
        <path d="M-6-31.4H2.1M4.6-31.4H5.6" stroke="#fff" opacity=".8" stroke-linecap="round" stroke-width="1.1"/>
        <rect x="-8.5" y="-25.1" width="17" height="8" rx="3.5" fill="#cfdef5" stroke="#839cc4" stroke-width=".7"/>
        <path d="M-5-22.4H5M-4-20.1H4" stroke="#f8fdff" stroke-width="1" stroke-linecap="round"/>
      </g>
      <g id="ic-art-pointer">
        <circle cy="1.5" r="13.8" fill="#53477d" opacity=".12"/>
        <circle r="13" fill="url(#ic-art-press)" stroke="url(#ic-art-rim)" stroke-width="1.35"/>
        <path d="M-10.4-5.3A11.6 11.6 0 0 1 7-9.2M6.3 9.5Q8 8.5 9.4 6.7" fill="none" stroke="#fff" stroke-width="1.45" stroke-linecap="round"/>
        <circle r="3.1" fill="#7b6e9d" stroke="#fff" stroke-width="1"/>
      </g>
      <g id="ic-art-prize">
        <ellipse cy="32" rx="40" ry="5" fill="url(#ic-art-foot)"/>
        <path d="M-20-24H-33Q-33-5-15-4M20-24H33Q33-5 15-4" stroke="#aa671e" stroke-width="4" fill="none" stroke-linejoin="round"/>
        <path d="M-20-25H-33Q-33-6-15-5M20-25H33Q33-6 15-5" stroke="url(#ic-art-light)" stroke-width="3" fill="none" stroke-linejoin="round"/>
        <path d="M-6 7H6Q2 20 12 21H-12Q-2 20-6 7" fill="url(#ic-art-gold)" stroke="#d69440" stroke-width=".6"/>
        <path d="M-23-30H23C22-15 22 9 0 11C-22 9-22-15-23-30Z" fill="url(#ic-art-gold)" stroke="#cd8d33" stroke-width=".8"/>
        <path d="M-18-28Q-18-5-10 2Q-15-7-14-28" fill="#fff" opacity=".55"/>
        <rect x="-24.5" y="-32" width="49" height="4.3" rx="2" fill="url(#ic-art-light)" stroke="#edb34d" stroke-width=".7"/>
        <path d="M0-22l3.6 7.2 7.9 1.15-5.75 5.6 1.38 7.9L0-3.85-7.13-.15l1.37-7.9-5.74-5.6 7.9-1.15Z" fill="url(#ic-art-light)" stroke="#cc8435" stroke-width="1.3" stroke-linejoin="round"/>
        <rect x="-17.5" y="21" width="35" height="10" rx="3.5" fill="url(#ic-art-accent)" stroke="#54446e" stroke-width=".6"/>
        <rect x="-9" y="23.4" width="18" height="4.8" rx="1.5" fill="url(#ic-art-gold)"/>
      </g>`);
  }

  // Keep the original hue of each swatch. Never apply a gradient to labels,
  // hairlines, transparent fills or colours driven by keyframes.
  function pigment(hex, ball) {
    const id=(ball?"round-":"silk-")+hex.slice(1).toLowerCase();
    if(!set.has(id)){
      const rgb=hex.slice(1).match(/../g).map(c=>parseInt(c,16));
      const mix=(level,value)=>"rgb("+rgb.map(c=>Math.round(c+(value-c)*level)).join(",")+")";
      const top=mix(.48,255),shade=mix(Math.min(...rgb)>217?.085:.2,48);
      swatch(id,ball?[[0,top],[50,hex],[93,shade],[100,hex]]:
        [[0,top],[23,mix(.21,255)],[64,hex],[100,shade]],ball?round:tilt,ball);
    }
    return paint(id);
  }
  function raised(node,amount) {
    // A small second silhouette instead of a per-frame blur/filter.
    const bottom=node.cloneNode(false);
    bottom.setAttribute("transform","translate(0 "+amount+")");
    bottom.style.cssText="fill:#504671;stroke:#615780;stroke-width:.7;opacity:.13";
    node.before(bottom);
  }
  function material(el,p,interfaceScene) {
    if(p.t==="text") {
      el.setAttribute("font-weight",Math.min(800,Math.max(520,p.fw||500)));
      return;
    }
    if(!["circle","rect","path"].includes(p.t)||p.k?.fill)return;
    const rect=p.t==="rect",circle=p.t==="circle",fixed=!p.k&&!p.x&&!p.y&&!p.rot&&!p.s&&p.o==null;
    const c=p.fill;
    const edge=(ink,w)=>{el.style.stroke=ink;el.setAttribute("stroke-width",w)};
    const surface=id=>el.style.fill=paint(id);
    if((c==="#FFFFFF"||c==="#F4F4F4")&&rect&&p.h===100&&p.r===4&&p.stroke==="text2"){
      if(!p.k)raised(el,2);
      surface(c==="#FFFFFF"?"surface":"key");
      el.setAttribute("rx",7);edge("#8990a7",1);
    }else if(c==="surface"&&rect){
      surface("surface");
      if(!p.stroke&&p.w>=90&&p.h>=20&&p.r>0) {
        if(!p.k&&p.o==null)raised(el,1.4);
        edge("#fff",.95);
        el.setAttribute("rx",Math.min(p.h*.45,p.r+2));
      }
    }else if(c==="field"){
      const page=p.d?.startsWith("M0 -40Q");
      if(page) {
        if(fixed)raised(el,3.8);
        surface(p.d.includes("Q-")?"pageL":"pageR");
        edge("#8990a7",.9);
      }else if(interfaceScene&&rect){
        const pill=p.r>=p.h*.4;
        surface(pill?"key":"field");
        if(p.stroke==="line")edge("#cdd0df",.8);
      }else{
        surface(circle?"pearl":rect&&p.r>=p.h*.4?"key":"glass");
        if(p.stroke==="text2"||p.stroke==="text3")edge("#80889f",Math.max(.7,(p.sw||1)*.84));
      }
    }else if(c==="soft"){
      surface("pale");
      if(interfaceScene&&rect&&p.r>=p.h*.4&&!p.stroke)edge("#b8afd3",.65);
    }else if(c==="blue"&&p.o==null){
      surface("accent");
    }else if(c==="text3"&&rect&&p.r>0)surface("ink");
    else if(c==="#E5484D"&&rect&&p.w===7&&p.h===26)surface("ribbon");
    else if(/^#[a-f\d]{6}$/i.test(c)&&!/^#ffffff$/i.test(c)&&(!rect||p.w>2&&p.h>2)) {
      el.style.fill=pigment(c,circle);
    }
    if(c==="line"&&rect&&p.w>35&&p.h>2&&p.r)surface("pale");
  }

  return (root,scene,nodes)=>{
    // Portrait rigs and their own lighting stay intact.
    if(scene.w<200||root.querySelector("defs"))return;
    if(!defs)init();
    root.classList.add("ic-illustration");
    const isUI=scene===SCENES.add||scene===SCENES.prefix||scene===SCENES.paste||
      scene===SCENES.format||scene===SCENES.ticks||scene===SCENES.bb||scene===SCENES.calc;
    for(const {el,spec:p} of nodes){
      if(p.t==="g"&&p.c?.length===4&&p.c[0].w===36&&p.c[0].h===52&&
         p.c[1].r===13&&p.c[2].fill==="#C9D7F2"&&p.c.every(child=>!child.k)){
        el.replaceChildren(ref("portrait"));
      }else if(p.t==="g"&&p.c?.length===2&&p.c[0]?.r===13&&p.c[0]?.fill==="blue"&&p.c[1].stroke==="blue"){
        el.replaceChildren(ref("pointer"));
      }else if(scene===SCENES.qzTrophy&&p.t==="g"&&p.x===150){
        el.replaceChildren(ref("prize"));
      }else if(el.parentNode)material(el,p,isUI);
    }
  };
})();
