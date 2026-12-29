window.PlushHop.scenery = (() => {
'use strict'
const {group,part,ball,dot,box,shadow,stitches} = window.PlushHop.fabric

const white=0xfff3cf,coal=0x422b30, honey=0xffbf25, red=0xf73734
const tau=2*Math.PI
const cars=[red,0xffb51d,0x29baba,0xee578d,0x4f8bff,0xff7138]
const greens=[[0x90c83d,0xa9d14b,0x589538,0x226f55,0x43a44c],[0xebae44,0xfaca5a,0xaf6929,0xde5038,0xf3812f],[0x8fdaba,0xb5e2cc,0x61aa9d,0x387896,0x48a694]]
const pick=a=>a[Math.floor(Math.random()*a.length)]
function flower(p,x,y,z,c,scale=1){
  const g=group(p,x,y,z)
  g.scale.setScalar(scale)
  g.rotation.y=Math.random()*1.3-.65
  g.rotation.x=-.54
  for(let i=0;i<5;i++){
    const a=tau*i/5
    dot(g,c,.073*Math.sin(a),.073*Math.cos(a),0,.057,.086,.056).rotation.z=-a
  }
  dot(g,honey,0,0,.056,.063)
  dot(g,0x55902f,-.064,-.11,0,.047,.121,.042).rotation.z=.87
  dot(g,0x4b9936,.07,-.11,0,.045,.112,.043).rotation.z=-.87
}
function mushroom(p,x,z,scale){
  const g=group(p,x,0,z)
  g.scale.setScalar(scale)
  shadow(g,.04,.009,0,.34,.22)
  ball(g,white,0,.148,0,.108,.166,.115)
  part(g,'puff',red,0,.312,0,.239,.167,.239)
  for(let i=0;i<5;i++)dot(g,white,Math.cos(i*2.5)*.156,.416,Math.sin(i*2.5)*.156,.044)
  dot(g,white,0,.476,0,.054,.017,.054)
}
function tuft(p,x,z,c,s){
  for(let j=-1;j<=1;j++)dot(p,c,x+j*.052,.052*s,z,.032*s,(j===0?.135:.102)*s,.034*s).rotation.z=-j*.63
}
function tree(p,x,z,scale,palette,pine){
  const g=group(p,x,0,z)
  g.scale.setScalar(scale)
  shadow(g,.26,.012,.06,1.14,.57,.62)
  shadow(g,0,.013,0,.53,.46,.79)
  part(g,'disc',0x91502b,0,.34,0,.14,.342,.14,1)
  if(pine){
    for(let j=0;j<3;j++){
      const r=.46-j*.082, y=.829+j*.371
      part(g,'pine',j===1?palette[4]:palette[3],0,y,0,r,.493,r)
      stitches(g,0xffdc86,10,t=>[Math.sin(t*Math.PI*1.26-2)*r*1.15,y-.247,Math.cos(t*Math.PI*1.26-2)*r*1.15],.013)
    }
  }else{
    const color=pick([palette[3],palette[4],palette[4]])
    part(g,'puff',color,0,.957,0,.571,.656,.549)
    for(let j=0;j<5;j++){
      const t=j*tau/5
      ball(g,color,Math.cos(t)*.34,.913+Math.sin(j*9)*.08,Math.sin(t)*.32,.279,.396,.291,1)
    }
    if(Math.random()<.62)for(let j=0;j<3;j++)ball(g,j===0?honey:red,.396*Math.sin(2.1*j),.96+Math.cos(j*4)*.242,.52-.065*j,.093)
  }
  for(let s of [-1,1])dot(g,palette[4],s*.22,.093,.06,.153,.142,.199)
}
function fence(g,x,z){
  const rail=group(g,x,0,z)
  shadow(rail,.12,.01,0,.75,.19)
  box(rail,0xf6c894,0,.17,0,.52,.064,.045)
  for(let i=-1;i<=1;i++)box(rail,white,i*.33,.202,.066,.113,.229,.055).rotation.z=i*.06
}
function cottage(p,x,z){
  const g=group(p,x,0,z)
  g.rotation.y=(x<0?1:-1)*.25
  shadow(g,.18,.015,0,1.72,1)
  box(g,white,0,.488,0,.728,.506,.518)
  const c=pick(cars)
  box(g,c,0,.342,.52,.185,.336,.047,1)
  dot(g,honey,.123,.36,.583,.033)
  for(let s of [-1,1]){
    box(g,c,s*.406,1.176,0,.564,.112,.667,1).rotation.z=-s*.524
    box(g,0x7dcddb,s*.466,.55,.521,.133,.154,.04)
    box(g,white,s*.466,.55,.572,.144,.018,.01)
    box(g,white,s*.466,.55,.572,.018,.166,.01)
  }
  box(g,0x9c563d,.5,1.32,-.23,.127,.36,.14)
}
function button(p,x,y,z,r,c,holes=coal){
  const g=group(p,x,y,z)
  if(r>.2){
    part(g,'ring',0xffde5c,0,0,-r*.18,r,r,r)
    for(let a of [-1,1])for(let b of [-1,1])dot(g,holes,a*r*.29,b*r*.29,-r*.182,r*.136,r*.136,.008)
  }
  part(g,'disc',c,0,0,0,r,r*.18,r).rotation.x=Math.PI/2
  part(g,'ring',c,0,0,r*.18,r,r,r)
  for(let a of [-1,1])for(let b of [-1,1])dot(g,holes,a*r*.29,b*r*.29,r*.182,r*.136,r*.136,.008)
  return g
}
function car(p,color,truck=false){
  p.userData.wheels=[]
  shadow(p,.124,.012,0,1.334,.81,.93)
  shadow(p,0,.016,0,.874,.48,.77)
  box(p,color,0,.265,0,.691,.185,.373)
  const cab=group(p,truck?.30:-.061,.485,0),w=truck?.306:.461
  part(cab,'round',color,0,0,0,w,.269,.348)
  for(const s of [-1,1]){
    box(cab,0xb5e6ea,s*w*.894,.037,0,.056,.134,.278).rotation.z=s*.24
    for(let a of [-1,1]){
      const side=group(p,a*.431,.181,s*.348)
      side.rotation.y=s===1?0:Math.PI
      p.userData.wheels.push({side,s})
      part(side,'disc',coal,0,0,0,.187,.082,.187).rotation.x=Math.PI/2
      button(side,0,0,.086,.129,0xffcf76)
      dot(p,a===1?white:0xc72018,a*.674,.313,s*.246,.044,.068,.071)
      if(!truck||a===1)box(cab,0xc6eff1,truck?0:a*.167,.045,s*.321,truck?.191:.139,.119,.031)
    }
    box(p,white,s*.683,.175,0,.041,.046,.303)
    stitches(p,white,9,t=>[t*1.06-.53,.378,s*.355],.012)
    box(p,honey,.037,.327,s*.376,.065,.019,.013)
  }
  if(truck){
    box(p,0xbc7139,-.28,.453,0,.397,.094,.36,1)
    for(let j=0;j<3;j++)ball(p,[red,0xffed92,0x22bbc4][j],-.48+j*.173,j===2?.793:.61,j===1?.117:-.054,.218,.216,.22,1)
  }else if(color===cars[1]){
    box(p,white,-.05,.78,0,.13,.064,.105)
  }
}
function spool(p,w){
  shadow(p,.08,-.089,.052,w*1.44,.654,.77)
  part(p,'disc',0xd88a45,0,-.086,0,.303,w,.303,1,[1.34,2*w]).rotation.z=Math.PI/2
  for(let s of [-1,1]){
    part(p,'disc',0x8e4c2e,s*(w-.034),-.078,0,.352,.056,.352).rotation.z=Math.PI/2
    part(p,'disc',0xffcc77,s*(w+.019),-.078,0,.287,.018,.287).rotation.z=Math.PI/2
    part(p,'disc',coal,s*(w+.04),-.078,0,.088,.012,.088).rotation.z=Math.PI/2
    for(let j=0;j<2;j++)part(p,'disc',white,s*(w-.174-j*.083),-.077,0,.315,.029,.315).rotation.z=Math.PI/2
    for(let j=0;j<3;j++)dot(p,0xc4f6ec,s*(w+.08+j*.107),-.074,j*.086,.058,.03,.046)
  }
}
function turtle(p,w){
  p.userData.flippers=[]
  shadow(p,.1,-.09,.034,w*1.7,.732,.74)
  for(let s of [-1,1])for(let a of [-1,1]){
    const foot=ball(p,0x82cc53,s*w*.615,-.046,a*.36,.201,.116,.133)
    p.userData.flippers.push({foot,s:a*s})
  }
  ball(p,0x93ce4f,w+.058,.059,0,.253,.237,.231)
  for(let s of [-1,1])dot(p,coal,w+.172,.18,s*.165,.044)
  part(p,'puff',0xffea87,0,-.049,0,w,.15,.44)
  part(p,'puff',0x228655,0,.022,0,w*.979,.205,.405,1)
  for(let j=-1;j<=1;j++)part(p,'puff',j===0?0x91ca44:0x5db448,j*.538*w,.201-Math.abs(j)*.037,0,.246*w,.081,.246,1)
}
function express(g){
  for(let i=0;i<7;i++){
    const x=2.58-i*.86
    shadow(g,x,.089,0,.71,.529)
    const c=i%2?0x91cf39:0x5eb941
    ball(g,c,x,.493,0,.505,i?.431:.563,.436,1)
    for(let a of [-1,1]){
      button(g,x,.22,a*.39,.162,honey).rotation.y=a<0?Math.PI:0
      if(i===0){
        ball(g,white,x+.361,.633,a*.199,.164)
        ball(g,coal,x+.47,.64,a*.219,.092)
        ball(g,red,x,1.081,a*.211,.092)
        box(g,coal,x,.962,a*.165,.027,.158,.027)
      }
    }
  }
}
const water=kind=>kind==='river'
function lane(world,idx,kind,dir,offset,speed,spacing,blocked,prize,platform){
  const root=group(world,0,0,-idx), ground=group(root), objects=[], details=[]
  const palette=greens[Math.floor(Math.max(0,idx)/25)%3]
  const grass=kind==='grass',river=water(kind),rail=kind==='rail'
  const y=grass?0:river?-.101:-.054
  const col=grass?palette[Math.abs(idx)%2]:river?(idx%2?0x25bbd3:0x20accb):rail?0x81524b:idx%2?0x625966:0x554e5f
  part(ground,'slab',col,0,y-.24,0,23,.24,.503,0,[29,1.34])
  if(grass){
    if(idx%2===0)for(let s of [-1,1])stitches(ground,0xf1eda3,94,t=>[32*t-16,.008,s*.455],.012)
    for(let side of [-1,1])if(Math.random()<.65){
      const px=side*(2+Math.random()*5)
      stitches(ground,0xffeb98,16,t=>[px+t*2.8,.013,Math.sin(5*t)*.187],.013)
    }
    for(let x=-18;x<=18;x++){
      const cell=group(ground,x,0,0)
      if(idx< -1){cell.position.z=Math.random()*.36-.18;cell.position.x+=Math.random()*.36-.18}
      details.push(cell)
      if(idx===-1&&Math.abs(x)>=3&&Math.abs(x)<=5)fence(cell,0,.19)
      else if(Math.abs(x)>5||idx< -1||blocked.has(x)){
        if(Math.abs(x)===6&&idx%4===0&&idx>=0)fence(cell,0,0)
        else if(Math.abs(x)===8&&idx%7===0)cottage(cell,0,0)
        else if(Math.abs(x)<6&&idx>=0&&Math.random()<.32){
          mushroom(cell,0,0,1.26)
          mushroom(cell,.224,.188,.72)
        }else if(idx< -1&&Math.random()<.43){
          ball(cell,palette[2],0,.144,0,.5,.336,.43,1)
          mushroom(cell,-.256,.257,.91)
        }else tree(cell,0,0,(.78+Math.random()*.46)*(Math.abs(x)<6&&idx>=0?.65:1),palette,Math.random()<.56)
      }
      const flowers=idx<1||Math.abs(x)>4||Math.random()<.3
      if(flowers&&!(idx===0&&Math.abs(x)<2)){
        const c=pick([white,white,0xff6695,honey])
        flower(cell,.314,.139,.295,c,.61+Math.random()*.39)
        if(Math.random()<.42)flower(cell,.08,.1,.299,pick([white,0xff6580]),.62)
      }
      if(Math.random()<.74)tuft(cell,-.33,-.30,palette[2],.66+Math.random()*.49)
      for(let i=0;i<2;i++)dot(cell,i?palette[2]:0xe6ef84,Math.random()-.5,.004,Math.random()-.5,.058,.012,.022).rotation.y=Math.random()*3
    }
  }else if(river){
    // Striped foam at the outer edges marks the limit of the current.
    for(const s of [-1,1])for(let i=-2;i<=2;i++)dot(ground,i%2?white:0xff7553,s*5.63,-.076,.184*i,.058,.066,.107)
    for(let j=-27;j<=27;j++){
      const xx=j*.66
      const a=dot(ground,0x6edee7,xx,y+.007,-.42,.212,.02,.028)
      const b=dot(ground,0x7ae1ed,xx+.27,y+.007,-.42,.15,.02,.029)
      a.rotation.y=.21;b.rotation.y=-.26
    }
    for(let j=-32;j<=32;j++){
      const x=j*.51,z=Math.random()*.83-.42
      dot(ground,j%3?0x72dfed:0xdff9f2,x,y+.009,z,.042+Math.random()*.143,.015,.026)
      if(j%4===0)dot(ground,0x83dfed,x+.088,y+.006,z+.066,.104,.014,.019)
    }
  }else if(rail){
    for(let j=-42;j<=42;j++)box(ground,0xc48254,j*.42,-.027,0,.119,.041,.461,1)
    for(let s of [-1,1])box(ground,white,0,.036,s*.278,19,.025,.047)
  }else{
    for(let j=-18;j<=18;j++)box(ground,0xffeaca,j+.13,y+.007,.459,.266,.013,.032)
    for(let j=-57;j<=57;j++)dot(ground,0xc2b2a7,j*.32,y+.003,-.422,.096,.011,.013)
  }
  let coin,signal
  if(prize!=null){
    coin=button(root,prize,.39,0,.215,honey,0x9f4b16)
    coin.userData.shade=shadow(ground,prize,y+.016,0,.36,.192)
  }
  if(!grass){
    for(let j=0;j<(rail?1:Math.ceil(42/spacing));j++){
      const g=group(root)
      const w=river?spacing*platform:.68
      g.rotation.y=dir<0?Math.PI:0
      if(river)(idx%4===2?turtle:spool)(g,w)
      else if(rail)express(g)
      else car(g,cars[(idx*3+j*5)%cars.length],j%3===0)
      objects.push({g,w:rail?3.1:w})
    }
    if(rail){
      signal=group(root)
      for(let j=-14;j<=14;j++)ball(signal,red,j*.77,.118,.365,.107,.077,.067)
    }
  }
  // Static local transforms can be shared for the lifetime of the lane.
  root.traverse(node=>{node.updateMatrix();node.matrixAutoUpdate=false})
  root.updateMatrixWorld(true)
  ground.traverse(node=>node.matrixWorldAutoUpdate=false)
  for(const {g} of objects){
    g.matrixAutoUpdate=true
    for(const {side} of g.userData.wheels||[])side.matrixAutoUpdate=true
    for(const {foot} of g.userData.flippers||[])foot.matrixAutoUpdate=true
  }
  if(coin)coin.matrixAutoUpdate=true
  const span=rail?spacing:objects.length*spacing
  const lane={root,idx,kind,objects,blocked,y,prize,coin,velocity:dir*speed,alert:false,
    update(time,camX,halfWidth){
      for(let j=0;j<objects.length;j++){
        const {g}=objects[j]
        const x=dir*((offset+speed*time+spacing*j+span*.5)%span-span*.5)
        g.position.x=x
        g.visible=Math.abs(x-camX)<halfWidth+(rail?4:1.65)
        if(g.visible&&g.userData.wheels)for(const {side,s} of g.userData.wheels)side.rotation.z=-s*speed*time/.187
        if(g.visible&&g.userData.flippers)for(const {foot,s} of g.userData.flippers)foot.rotation.y=s*Math.sin(time*5+j)*.68
        if(river)g.position.y=.013*Math.sin(time*3+j)
        else g.position.y=y+.009*Math.cos(time*9+j)
        if(rail){
          this.alert=dir*x<5 && dir*x> -18
          signal.visible=this.alert&&Math.floor(time*9)%2===0
        }
      }
      if(coin?.visible){
        coin.rotation.y=.37+Math.sin(time*2.84)*.76
        coin.rotation.x=-.43
        coin.position.y=.59+Math.sin(time*4.78)*.051
      }
      for(const d of details)d.visible=Math.abs(d.position.x-camX)<halfWidth+1
    }}
  return lane
}

return { lane }
})()
