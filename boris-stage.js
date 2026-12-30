"use strict";

// SVG uses a separate document cache for external <use> fragments. Warm
// the same kind of reference as the stage, and decode the two large plates
// while the user is still on the home screen.
function prepareStudio(winter) {
  const marker=document.createElementNS(SVGNS,"svg");
  marker.setAttribute("aria-hidden","true");
  marker.style.cssText="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  const stage=document.getElementById("catStage");
  // If a server does not return an image, do not let the browser paint a
  // broken-file glyph over the character. A later successful load wins.
  stage.addEventListener("error",e=>{
    if(e.target.localName==="image")e.target.style.visibility="hidden";
  },true);
  stage.addEventListener("load",e=>{
    if(e.target.localName!=="image")return;
    const asset=e.target.getAttribute("href")?.match(/\/(lab-room|lab-desk)\.webp$/);
    if(asset)stage.classList.remove("missing-"+asset[1]);
  },true);
  const readyAsset=(name)=>{
    const image=new Image();
    const status="missing-"+name;
    if(name==="lab-room"||name==="lab-desk")stage.classList.add(status);
    const loaded=new Promise(done=>{
      const finish=()=>{
        if(image.naturalWidth)stage.classList.remove(status);
        done();
      };
      image.onload=()=>image.decode?image.decode().then(finish,finish):finish();
      image.onerror=finish;
    });
    image.src="./art/"+name+".webp";
    return loaded;
  };
  const assets=["lab-room","lab-desk"];
  if(winter)assets.push("lab-tree","hat");
  const tasks=assets.map(readyAsset);
  const fragments=["boris.svg#smile","boris-props.svg#shell"].map(name=>
    new Promise(done=>{
      const part=document.createElementNS(SVGNS,"use");
      part.onload=part.onerror=done;
      part.setAttribute("href","./art/"+name);
      marker.append(part);
    })
  );
  document.body.append(marker);
  // Some engines omit load on <use>. Never hold up an already decoded
  // room indefinitely, or repeat the wait between questions.
  const studio={ready:false};
  const delay=ms=>new Promise(done=>setTimeout(done,ms));
  const images=Promise.all(tasks);
  const props=Promise.race([Promise.all(fragments),images.then(()=>delay(450))]);
  studio.loaded=Promise.race([Promise.all([images,props]),delay(5000)]).then(()=>{
    studio.ready=true;
    marker.remove();
  });
  return studio;
}

// Dialogue stage, in the same 360 × 250 coordinate space as the character.
// Shared with the quiz's entrances so the room stays put while Boris changes.
function installBorisStage(scenes) {
  const prop=(id,attr={})=>({t:"use",href:"./art/boris-props.svg#"+id,...attr});
  const group=(c,k,attr={})=>({t:"g",c,...attr,...(k?{k}:{})});
  const plate=(id,x,y,w,h)=>({t:"image",href:"./art/lab-"+id+".webp",x,y,w,h});
  const track=(...pairs)=>pairs.map(([ms,v,ease])=>[ms,v,ease||"sine"]);
  const visible=(start,end,fade=180)=>track([0,0],[start,0],[start+fade,1],[end-fade,1],[end,0]);
  const appear=(start,end)=>({o:visible(start,end),s:track([start,.75],[start+360,1.04,"out"],[start+550,1],[end-230,1],[end,.91])});
  const sparkle=(x,y,start,size=1,dur=770)=>prop("spark",{x,y,k:{
    o:visible(start,start+dur,135),rot:[[start,-35],[start+dur,90,"lin"]],
    s:track([start,0],[start+dur*.34,size,"out"],[start+dur,0]),
    y:track([start,y+4],[start+dur,y-7])
  }});
  const labBack=()=>[CAT_DEFS,plate("room",0,0,360,250)];
  const bench=()=>[plate("desk",0,138,360,112),...(NY?[
    prop("shadow",{x:35,y:194,s:.57}),plate("tree",.5,132,69,69),
    sparkle(35,153,580,.46,1160)
  ]:[])];
  const baseY=TABLE_Y-2;
  const grip=44;
  const shadow=(k)=>prop("shadow",{x:FLASK_X,y:baseY+1,k});
  const bubbles=(duration,extra,schedule)=>{
    const drops=[];
    const beats=schedule||[];
    if(!schedule)for(let at=130;at+570<duration;at+=extra?320:815)beats.push([at]);
    for(const [i,[at,r,center]] of beats.entries()) {
      const x=center==null?[-9,1,7,-4,4][i%5]:center-FLASK_X;
      drops.push({t:"circle",x,y:-5,r:r??(schedule?2:1+i%3*.39),fill:"#f9ffff",k:{
        x:[[at,x],[at+500,x+(i%2?2:-2)]],y:[[at,-4],[at+540,-18,"lin"]],
        o:[[at,0],[at+95,.85],[at+345,.65],[at+540,0]]
      }});
    }
    return drops;
  };
  // The bottle pivots on the neck. Its liquid surface settles separately.
  function flask({duration=3600,motion,swirl,purple,hand,extra=false,bubbles:schedule}={}) {
    const body=[prop("shell"),prop("sea")];
    if(purple)body.push(prop("lilac",{k:{o:purple}}));
    body.push(...bubbles(duration,extra,schedule),group([prop("meniscus",{y:18.6})],swirl?{rot:swirl}:null,{y:-18.6}),prop("rim"));
    return group([group(body,null,{y:grip}),...(hand?[prop("hold",{k:{o:hand}})]:[])],motion,
      {x:FLASK_X,y:baseY-grip,cls:"boris-flask"});
  }
  function labFront(opts={}) {
    return [...bench(),shadow(opts.shadow),flask(opts),
      ...(opts.hand?[{...plate("desk",0,138,360,112),cls:"boris-rack"}]:[])];
  }

  function line(words,start,end,x=192,y=12,width=158) {
    const h=17*words.length+17, o=visible(start,end);
    const total=words.join(" ").length;
    return group([
      R(0,3,width,h,16,"#2d2757",{o:.12}),
      {t:"path",d:"M24 "+(h-5)+"q0 11-11 17q15-1 26-15Z",fill:"bg"},
      R(0,0,width,h,16,"bg",{stroke:"#fff",sw:.78}),
      ...words.map((text,i)=>TX(width/2,22+i*17,text,{
        fs:text.length>21?11.8:12.4,fw:i?560:760,fill:i?"text2":"text",anchor:"middle",
        incType:{opacity:o,offset:i?words.slice(0,i).join(" ").length+1:0,total,quiet:false}
      }))
    ],{o,s:track([start,.91],[start+300,1.016,"out"],[start+460,1],[end-200,1],[end,.96]),
        y:track([start,y+6],[start+340,y,"out"],[end-200,y],[end,y-3])},{x,y});
  }
  function pose(duration,keys={},speaking=[]) {
    const tail=keys.tail||track([0,6],[duration*.26,1],[duration*.65,10],[duration,6]);
    const rig={
      rootY:track([0,150],[duration*.53,148],[duration,150]),
      ...keys,tail,tailTip:lag(tail,115,1.17)
    };
    return catRig(speaking.length?talkify(rig,speaking):rig);
  }
  const scene=(dur,still,els,once=true)=>({w:360,h:250,dur,still,once,seamless:!once,noFade:true,els});
  function shot(dur,still,keys,speaking,lines,opts={},front=[],camera) {
    const layers=[...labBack(),pose(dur,keys,speaking),...labFront({duration:dur,...opts})];
    return scene(dur,still,[...(camera?[group(layers,camera)]:layers),...front,...lines]);
  }
  const wave=(start,end)=>{
    const span=end-start;
    return track([0,12],[start,12],[start+span*.23,144,"out"],[start+span*.37,120],
      [start+span*.5,153],[start+span*.63,124],[start+span*.75,146],[end,12]);
  };
  const grin=(a,b)=>({smileO:track([0,1],[a,1],[a+115,0],[b-125,0],[b,1]),
    happyO:track([0,0],[a,0],[a+115,1],[b-125,1],[b,0])});
  scenes.catShow=shot(3060,1620,{
    rootY:track([0,238],[160,230],[760,145,"out"],[1040,151],[1660,148],[2940,150]),
    headRot:track([0,-13],[770,-8],[1200,5],[1930,-5],[2820,0]),
    lookX:track([0,.96],[630,.83],[1000,0]),lookY:track([0,-1],[890,0]),
    armL:wave(790,2700),armR:track([0,-17],[750,-32],[1310,-12]),
    tail:track([0,3],[680,22],[1330,8],[1920,21],[2800,6]),
    ...grin(700,2780),...blinkKeys([530,2130])
  },[[910,1860]],[line(["О! Привет!"],720,2870,205,27,128)],{},[sparkle(87,86,720,1.1),sparkle(74,104,930,.7)]);
  scenes.catIdle=scene(5800,0,[...labBack(),pose(5800,{
    rootY:track([0,150],[1470,148.4],[2850,150],[4340,148.5],[5800,150]),
    lookX:track([0,0],[1810,0],[2090,1.02],[3060,1.02],[3350,0]),
    lookY:track([0,0],[1810,0],[2070,.77],[3020,.77],[3340,0]),
    headRot:track([0,0],[1760,0],[2370,4],[2970,4],[3670,0]),
    tail:track([0,6],[1150,-1],[2450,10],[3470,2],[4510,13],[5410,6],[5800,6]),
    ...blinkKeys([1610,3170,5370])
  }),...labFront({duration:5800})],false);
  scenes.cat_hi=shot(3750,1580,{
    rootX:track([0,150],[540,144],[1100,148],[1600,143],[2420,150]),
    armL:wave(160,2060),headRot:track([0,0],[590,-8],[1110,-4],[1610,-9],[2590,4],[3580,0]),
    headY:track([0,-14],[280,-11],[570,-17],[860,-14],[2490,-14],[2700,-10],[2990,-14]),
    ...grin(200,3400),...blinkKeys([260,2270,[3010,120]])
  },[[350,1180],[1330,2110],[2330,3150]],[line(["Привет-привет!","Я Борис, лаборант.","Мур на связи!"],180,3500)],
    {},[sparkle(82,77,600,.96),sparkle(70,96,855,.72),sparkle(93,92,1220,.8)]);
  scenes.cat_deals=shot(4420,2450,{
    rootX:track([0,150],[1080,150],[1910,161],[2690,161],[3380,147],[4210,150]),
    rootY:track([0,150],[570,145],[1110,150],[1880,155],[2800,155],[3380,147],[4220,150]),
    headRot:track([0,0],[510,-5],[1190,2],[2030,12],[2550,12],[3120,3],[3570,-5],[4290,0]),
    lookX:track([0,0],[1160,0],[1370,1.06],[2680,1.06],[2890,0]),
    lookY:track([0,0],[1180,0],[1360,.9],[2690,.9],[2950,0]),
    browY:track([0,0],[2510,0],[2780,-.7],[3420,-.7],[3680,0]),
    armL:track([0,12],[340,46],[910,12],[2940,12],[3350,84],[3910,73],[4310,12]),
    armR:track([0,-12],[340,-46],[860,-12],[3060,-12],[3340,-44],[3860,-43],[4220,-12]),
    ...blinkKeys([990,2860,3910])
  },[[310,970],[1180,2370],[2610,3080],[3350,3930]],
    [line(["Отлично!","Посевы растут,","колбы целы… пока что."],160,4220,192,11,159)],{},
    [sparkle(245,154,1970,.8),sparkle(255,172,2260,.53)]);
  scenes.cat_news=shot(4310,2050,{
    lookX:track([0,0],[200,0],[400,1],[2490,1],[2770,0]),
    lookY:track([0,0],[200,0],[410,.85],[2510,.85],[2700,0]),
    rootY:track([0,150],[910,148],[1520,152],[2240,146],[3030,150],[4110,150]),
    headRot:track([0,0],[720,6],[1400,6],[1990,10],[2730,-4],[3180,4],[3550,-4],[4190,0]),
    armR:track([0,-12],[310,-12],[990,-73],[1350,-67],[1900,-81],[2440,-70],[2990,-12]),
    tail:track([0,6],[1290,0],[1890,14],[2480,6],[3410,18],[4120,6],[4310,6]),
    ...grin(2350,3940),...blinkKeys([690,2500,[3240,220]])
  },[[370,1410],[1600,2400],[2850,3590]],
    [line(["Вывел новую среду.","Пахнет как TSB,","но мурчит."],160,4040)],
    {extra:true,purple:track([0,0],[990,0],[1790,1],[3150,1],[3990,0]),
     swirl:track([0,0],[910,0],[1180,4],[1520,-3],[1820,2],[2190,0])},
    [sparkle(248,156,1260,.86),sparkle(224,138,1560,.71),sparkle(257,173,1790,.68)]);
  scenes.cat_mood=shot(4080,1980,{
    rootY:track([0,150],[300,154],[610,139],[940,151],[1300,145],[1820,150],[2640,148],[3440,145],[3930,150]),
    armL:track([0,12],[330,13],[660,106],[1000,81],[1470,107],[1900,75],[2380,12]),
    armR:track([0,-12],[330,-14],[660,-59],[1100,-42],[1570,-53],[2240,-12]),
    headRot:track([0,0],[640,-10],[1290,6],[1840,-6],[2360,3],[2840,-7],[3790,0]),
    ...grin(330,3720),...blinkKeys([[551,366],[1610,190],3140])
  },[[360,1240],[1590,2170],[2320,3290]],
    [line(["Мурчательное!","10 из 10","по шкале мурчания."],180,3840)],{},
    Array.from({length:5},(_,i)=>sparkle(55+i*9,88-13*Math.sin(i*.72),850+i*190,.75+(i%2)*.24,1210)));
  function energy(){
    // Hold the pose through the close-up. Tip coordinates trace the bottom
    // of the chin, then the rising edge of the cheek, in character space.
    const hero=track([0,0],[420,0],[1000,1],[3730,1],[4330,0]);
    const push=v=>track([0,0],[330,0],[1160,v],[3690,v],[4430,0]);
    const camera={s:push(.79).map(([t,v,e])=>[t,v+1,e]),x:push(-153),y:push(-92)};
    const keys={
      rootY:track([0,150],[350,153],[1030,150],[3790,150],[4430,150]),
      armR:track([0,-12],[500,-12],[1210,-22],[3150,-27],[3970,-12]),
      headRot:track([0,0],[410,3],[990,-5],[3320,-5],[3730,-7],[4440,0]),
      headY:track([0,-14],[370,-11],[1090,-14],[3760,-14],[4400,-14]),
      chadO:hero,smileO:hero.map(([t,opacity,e])=>[t,1-opacity,e]),
      browY:track([0,0],[670,.26],[910,-.87],[1240,0],[2980,0],[3210,-.69],[3670,0]),
      blinkH:track([0,3.6],[400,3.6],[491,.5],[649,2.1],[3550,2.1],[4110,3.6]),
      tail:track([0,6],[1330,15],[3250,8],[4400,6])
    };
    const stroke=prop("stroke",{k:{
      o:visible(790,3710,170),
      x:track([800,182],[1370,153],[1610,156],[2050,164,"lin"],[2450,175,"lin"],[2860,183,"out"],[3160,183],[3700,187]),
      y:track([800,207],[1430,152,"out"],[1610,152],[2050,150,"lin"],[2450,142,"lin"],[2860,132],[3130,131],[3700,201,"in"]),
      rot:track([800,-12],[1340,-38],[1990,-31],[2540,-14],[3080,-7],[3600,3])
    }});
    // Finish speaking before the swipe, then hold the half-smile.
    const body=pose(4600,keys,[[680,1100],[1150,1720]]);
    const stage=group([...labBack(),body,stroke,...labFront({duration:4600})],camera);
    const film=group([stage,prop("vignette",{k:{o:hero}})]);
    return scene(4600,2280,[film,sparkle(171,93,3050,1.48,830),
      line(["Тоже хочешь","энергию кота Бориса?"],655,3980,190,13,161)]);
  }
  scenes.cat_energy=energy();

  function storyPortrait(){
    const h=[4300,6200,8100];
    const w=(()=>{
      // The head pivots at the collar. The tips behind the shoulders follow with a slight delay.
      const part=(name,x=0,y=0)=>({t:"use",href:"./art/zhenya.svg#"+name,x,y});
      const tilt=[[0,-2],[3960,-2],[4630,-8],[5680,-4],[6240,-7],[6860,2],[7510,-7],[8150,-3]];
      const atCollar=(rot,children)=>({t:"g",x:20,y:26,k:{rot},c:[{t:"g",x:-20,y:-26,c:children}]});
      const blink=[[0,.96],[4270,.96],[4690,.88],[4900,.93],[4960,.06],[5080,1],[5670,.93],[6100,.87],[6400,1],[6600,.98],[6660,.06],[6760,.9],[7010,.95],[7550,1],[7970,.84]];
      const gaze=[[0,0],[4280,0],[4500,.25],[5890,.25],[6080,.01],[6580,.01],[6710,.29],[8090,.29]];
      const closed=[[0,0],[4935,0],[4960,1],[5002,0],[6635,0],[6660,1],[6702,0]];
      const eye=(x,side)=>({t:"g",x,y:16.82,c:[
        {t:"g",k:{sy:blink,o:closed.map(([at,opacity])=>[at,1-opacity])},c:[
          {t:"g",s:side,sy:side,c:[part("eye")]},
          {t:"g",x:side*.12,k:{y:[[0,-.39],[4250,-.39],[4520,-.25],[6000,-.25],[6300,-.39],[6720,-.31]]},
            c:[{...part("gaze"),k:{x:gaze}}]},
          {t:"g",s:side,sy:side,c:[part("lid")]}
        ]},
        {t:"g",s:side,sy:side,k:{o:closed},c:[part("blink")]}
      ]});
      const speech=talkify({},[[h[0],h[1]-210],[h[1],h[2]-220]]);
      const smile=speech.talkSY.map(([time,open,ease])=>[time,.45+.6*open,ease]);
      const head=atCollar(tilt,[
        part("face"),
        {...part("brows"),k:{y:[[0,0],[4300,0],[4550,-.55],[5210,0],[6030,0],[6440,-.63],[6940,-.15],[7560,-.42],[7940,0]]}},
        eye(14.66,1),eye(25.34,-1),part("locks"),part("muzzle"),part("glasses"),
        {...part("smile",20,23.65),k:{sy:smile}}
      ]);
      const arm={t:"g",x:5.2,y:36.68,k:{rot:[[0,-6],[4030,-6],[4370,-13],[4630,-8],[5300,-9],[5980,-5],[6390,-12],[6910,-7],[7560,-10],[8080,-6]]},c:[
        part("arm"),
        {...part("paw",0,-13.93),k:{rot:[[0,0],[4240,0],[4550,6],[4900,-5],[5320,2],[6070,0],[6460,6],[6800,-3],[7530,4],[8010,0]]}}
      ]};
      return {t:"g",x:40,y:40,s:1.4,c:[{t:"g",x:-20,y:-18,c:[
        atCollar(lag(tilt,95,.5),[part("backHair")]),part("coat"),head,arm
      ]}]};
    })();
    return w;
  }
  function memory() {
    const words=[["Ускорим подсчёт","сред для МБЧ?"],["Может, калькулятор","сделаешь?"]];
    const lines=words.map((pair,i)=>group(pair.map((text,j)=>TX(119,34+15*j,text,{
      fs:10.65,fw:720,anchor:"middle",fill:i&&j?"blue":"text"
    })),{o:visible(4260+1900*i,6160+1900*i)}));
    return group([
      {t:"circle",x:162,y:85,r:6,fill:"bg"},{t:"circle",x:169,y:96,r:3.3,fill:"bg"},
      R(5,6,181,74,22,"#302754",{o:.11}),
      R(5,4,181,74,22,"bg",{stroke:"#fff",sw:.8}),
      storyPortrait(),...lines
    ],{...appear(3660,8210),x:track([3660,-16],[4190,2,"out"],[7870,2],[8210,-9])});
  }
  const storyKeys={
    rootX:track([0,150],[3100,150],[4080,191],[7830,191],[8660,151],[11800,151],[12600,147],[14600,150]),
    rootY:track([0,150],[1810,146],[3200,150],[4290,157],[7860,157],[8650,150],[9870,154],[11400,150],[12110,144],[12800,150],[13500,147],[14900,150]),
    headRot:track([0,0],[660,-5],[1890,3],[3070,-3],[4000,-11],[5770,-6],[6390,-10],[7900,-6],[8730,-1],[9530,-10],[10840,-6],[11710,0],[12570,5],[14000,-3],[14850,0]),
    lookX:track([0,0],[590,0],[900,-1],[2450,-1],[3050,0],[3650,-1],[8010,-1],[8580,0],[8910,-1],[10710,-1],[11240,0],[11800,-1],[13200,-1],[13870,0]),
    lookY:track([0,0],[820,-.86],[2590,-.86],[3000,0],[3680,-.77],[7810,-.77],[8620,0],[9150,.82],[10500,.82],[11250,0],[11900,.66],[13200,.66],[13870,0]),
    armL:track([0,12],[700,12],[1330,120],[2250,115],[3020,12],[8560,12],[9550,95],[10400,69],[11300,12],[12150,89],[13010,100],[13800,12]),
    tail:track([0,6],[1600,12],[3010,2],[4210,17],[6330,4],[8400,11],[9300,-3],[10400,11],[11750,6],[12550,20],[13400,8],[14330,13],[14900,6]),
    ...grin(11820,14500),...blinkKeys([2150,3570,5690,8030,9300,[10610,230],11840,13450])
  };
  scenes.cat_about=shot(14900,5350,storyKeys,[[440,2910],[8580,10980],[11720,14000]],[
    line(["Incubata началась","с крошечной идеи","Жени, лучшего","руководителя!"],300,3400,194,9,156),
    line(["Первый прототип","был сломанный,","некрасивый","и сложный…"],8400,11500,194,9,156),
    line(["А из одного вопроса","вырос целый","инструмент. Мур!"],11500,14500)
  ],{},[
    group([prop("glow",{s:.63}),prop("idea")],{...appear(850,3160),y:track([850,94],[1480,67],[2150,71],[3160,61])},{x:69}),
    sparkle(48,57,1320,1.15),sparkle(84,46,1680,.8),memory(),
    group([prop("calc"),TX(0,-8.7,"ERR",{anchor:"middle",fs:8.6,fw:800,fill:"#ff9a94"})],
      {...appear(8550,11530),rot:track([8600,-10],[9300,-6],[9640,8],[9740,-8],[9870,5],[10020,-5],[11000,-9])},{x:72,y:125}),
    group([prop("phone")],{...appear(11720,14580),y:track([11720,148],[12250,122,"out"],[12950,126],[13800,121],[14580,129]),
      rot:track([11720,-13],[12400,4],[13500,-6],[14580,-2])},{x:72}),
    sparkle(46,111,12270,1.2),sparkle(95,99,12660,.93),sparkle(49,153,13200,.74)
  ]);

  // One continuous path from the tabletop into his paw. A sampled wrist
  // position follows the same shoulder and arm rotation as the puppet.
  function carry(keys,take,end) {
    const x=[[0,FLASK_X]],y=[[0,baseY-grip]];
    for(let ms=take;ms<=end;ms+=25){
      const angle=keyAt(keys.armR,ms)*Math.PI/180;
      x.push([ms,keyAt(keys.rootX,ms)+30-47*Math.sin(angle),"lin"]);
      y.push([ms,keyAt(keys.rootY,ms)+4+47*Math.cos(angle),"lin"]);
    }
    return {
      motion:{x,y,rot:track([0,0],[take+140,0],[take+600,-6],[take+990,2],[take+1410,0],[5760,0],[6440,-4],[7350,3],[end,-2])},
      shadow:{x,o:track([0,1],[take+160,1],[take+830,.13],[6040,.13],[end,0]),s:track([0,1],[take+150,1],[take+750,.69])},
      hand:track([0,0],[take-106,0],[take,1]),
      swirl:track([0,0],[take+180,0],[take+570,6],[take+920,-4],[take+1250,2],[take+1690,0],[5880,0],[6450,3],[6810,-2],[end,0])
    };
  }
  function lastWish(){
    // The two bubbles leave the lip on successive beats and meet in midair.
    const merge=3700;
    const drops=[-1,1].map((side,i)=>{
      const start=i?2790:2440;
      const lip=i?[225,122]:[222,117];
      return prop("bubble",{k:{
        x:track([start,lip[0]],[start+390,238+side*17],[3420,238+side*11],[merge,238+side*6]),
        y:track([start,lip[1]],[start+370,lip[1]-19,"out"],[merge,85]),
        s:track([start,.04],[start+390,.85],[3430,1.08],[merge,1.36]),
        o:visible(start,merge+120,125)
      }});
    });
    const sparkles=Array.from({length:11},(_,i)=>{
      const angle=i*Math.PI*2/11,d=29+(i%3)*9,start=7950+(i%4)*40;
      return prop("spark",{k:{x:track([start,180],[start+850,180+Math.cos(angle)*d,"out"]),
        y:track([start,101],[start+850,97+Math.sin(angle)*d,"out"]),
        rot:[[start,0],[start+870,98,"lin"]],o:visible(start,start+920,180),
        s:track([start,0],[start+285,.49+i%3*.2],[start+920,0])}});
    });
    const heart=group([prop("glow",{o:.56}),plate("heart",-30,-30,60,60)],{
      o:visible(3580,8270,240),
      x:track([3580,238],[4450,228],[5540,222],[6140,228],[7360,180]),
      y:track([3580,85],[4290,78],[5430,82],[6250,31],[6890,31],[7590,104],[8270,99]),
      rot:track([3580,-9],[4500,9],[5550,-6],[7030,3],[7650,0]),
      s:track([3580,.1],[3970,1.13,"out"],[4250,.94],[5100,1],[5670,.92],[6430,.72],[6790,.72],[7370,1.22],
        [7520,1.11],[7660,1.35],[7770,1.17],[7910,1.29],[8220,.09,"in"])
    });
    return [...drops,heart,sparkle(213,58,3810,1.25),sparkle(256,83,4030,.78),
      sparkle(201,93,4720,.63),sparkle(210,74,7300,.92),...sparkles];
  }
  function goodbye() {
    const take=1575,end=8100;
    const reach=-Math.acos((baseY-grip-CAT_Y-4)/47)*180/Math.PI;
    const align=FLASK_X-30+47*Math.sin(reach*Math.PI/180);
    const keys={
      rootX:track([0,150],[610,150],[take,align],[1810,align],[2710,150],[5400,150],[6000,146],[6400,156],[7800,422,"lin"],[end,463,"lin"]),
      rootY:track([0,150],[710,153],[take,150],[1810,150],[2430,144],[3100,148],[4700,147],[5600,150],[6070,153],[6410,146],[6630,151],[6870,145],[7120,150],[7370,146],[7620,151],[7860,145],[end,150]),
      armR:track([0,-12],[560,-12],[take,reach],[1810,reach],[2500,-111],[2950,-106],[4620,-107],[5480,-102],[6030,-106],[6410,-112],[6950,-104],[7500,-108],[end,-110]),
      armL:wave(4180,6040),
      headRot:track([0,0],[710,7],[1550,10],[2520,3],[3330,-4],[3890,-8],[4610,5],[5360,-6],[6020,0],[6670,8],[7500,4]),
      lookX:track([0,0],[620,1.02],[3950,1.02],[4440,0],[5920,0],[6300,1.1]),
      lookY:track([0,0],[620,.8],[1790,.8],[2630,.37],[3610,-.96],[3970,-.9],[4460,0]),
      tail:track([0,6],[1450,1],[2250,14],[3460,2],[4770,18],[5520,6],[6180,15],[6750,0],[7400,24],[end,-5]),
      ...grin(3550,6780),...blinkKeys([350,1720,3320,[5210,195],6170])
    };
    return shot(9240,1020,keys,[[330,1410],[4190,5490]],[
      line(["Мне пора,","посевы ждут!"],170,2160),
      line(["Хорошего дня!"],4050,5960,36,9,147)
    ],{...carry(keys,take,end),duration:8000},lastWish());
  }
  scenes.catBye=goodbye();
  return {labBack,labFront,studio:prepareStudio(NY)};
}
