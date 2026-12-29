window.PlushHop.toys = (() => {
'use strict'
const {group,part,ball,dot,box,cord,stitches,shadow,detail} = window.PlushHop.fabric

const toys=[
  {name:'Pip',animal:'Thỏ',fur:0xfff5db,scarf:0xf22932},
  {name:'Maple',animal:'Gấu',fur:0xd58a47,scarf:0x169fa2},
  {name:'Clover',animal:'Ếch',fur:0x98d852,scarf:0xff9332},
  {name:'Mochi',animal:'Gấu trúc',fur:0xfff9ec,scarf:0xe84474},
  {name:'Sunny',animal:'Mèo con',fur:0xffa638,scarf:0x438bd7}
]
const ivory=0xfff4d8, ink=0x342028, pink=0xff8b83, cocoa=0x532e24
const tau=2*Math.PI
function toy(parent,id,hq){
  detail(hq)
  const {fur,scarf}=toys[id], bunny=id===0,bear=id===1,frog=id===2,panda=id===3,cat=id===4
  const paws=panda?ink:fur
  const base=group(parent), body=group(base), head=group(body,0,1.45,0)
  const hands=[],legs=[],ears=[],eyes=[]
  const shade=shadow(base,.11,.009,0,1.55,.94,.76)
  shadow(base,0,.012,.02,1.04,.61,.88)
  part(body,'puff',fur,0,.61,0,.554,.574,.455)
  ball(body,ivory,0,.53,.311,.38,.392,.17)
  ball(body,paws,0,.39,-.462,.216)
  if(hq)stitches(body,0xc99260,9,t=>[.333*Math.sin(t*Math.PI*1.5-2.35),.56-.32*Math.cos(t*Math.PI*1.5-2.35),.402],.009)
  for(const s of [-1,1]){
    const leg=group(body,s*.31,.21,.12)
    ball(leg,paws,0,0,.045,.242,.218,.29)
    if(hq&&bunny)ball(leg,0xffac99,0,-.027,.296,.116,.107,.042)
    legs.push(leg)
    const hand=group(body,s*.48,.78,.015)
    ball(hand,paws,0,-.135,0,.181,.307,.201)
    hands.push(hand)
    const ear=group(head,s*(bunny?.378:frog?.49:.596),bunny?.506:frog?.426:.512,-.037)
    ears.push(ear)
    if(bunny){
      part(ear,'puff',fur,0,.406,0,.236,.575,.188)
      part(ear,'puff',0xff9995,0,.406,.103,.148,.454,.106,1,[.8,.87])
      if(hq)for(const side of [-1,1])stitches(ear,0xdd935f,8,t=>[side*(.15-.044*Math.pow(2*t-1,4)),.073+t*.695,.157-.033*Math.pow(t*2-1,4)],.0085)
    }else if(cat){
      part(ear,'pine',fur,0,.075,0,.233,.38,.18)
      part(ear,'pine',pink,0,.082,.106,.15,.261,.1)
    }else if(frog){
      ball(ear,fur,0,.063,.2,.339,.363,.312)
    }else{
      ball(ear,panda?ink:fur,0,0,0,.322,.328,.214)
      ball(ear,panda?0x633e45:0xa65730,0,0,.091,.223,.223,.147,1)
    }
  }
  part(head,'puff',fur,0,0,0,.908,frog?.633:.754,.725,2)
  if(hq){
    // Curved blanket seam over the crown
    stitches(head,bunny?0xe2b48b:0x945333,21,t=>{
      const a=-1.44+2.88*t
      const f=v=>Math.sign(v)*Math.abs(v)**.78
      return [.03,f(Math.cos(a))*(frog?.635:.758),f(Math.sin(a))*.728]
    },.012)
  }
  if(cat)for(let i=-1;i<=1;i++){
    const stripe=ball(head,0xc65926,i*.207,.59,.428,.057,.152,.068)
    stripe.rotation.x=-.62
  }
  for(const s of [-1,1]){
    if(panda){
      const patch=ball(head,ink,s*.421,-.035,.595,.24,.27,.125)
      patch.rotation.y=s*.36
      patch.rotation.z=s*.38
    }
    const eye=group(head,s*(frog?.486:.398),frog?.444:.008,frog?.57:panda?.717:.677)
    eyes.push(eye)
    if(frog)ball(eye,ivory,0,.013,-.04,.24,.23,.151)
    const size=frog?.134:.111
    if(hq)ball(eye,panda?0x856356:0x86563d,0,0,.012,size*1.13,size*1.13,size*.54,3)
    ball(eye,0x211318,0,0,.043,size,size*1.065,size*.82,3)
    ball(eye,0xffffff,-.029,.039,size*.77+.035,.029,.029,.016,4)
    if(hq)dot(eye,0xffdcba,.03,-.038,size*.77+.035,.011,.011,.008,4)
    const cheek=ball(head,pink,s*.565,frog?-.067:panda?-.249:-.166,.597,.125,.075,.045)
    cheek.rotation.y=s*.54
    cheek.rotation.x=.18
    if(cat&&hq)for(let j=0;j<2;j++)cord(head,cocoa,[[s*.624,-.127-j*.064,.59],[s*.959,-.098-j*.128,.47]],.01)
  }
  if(!frog){
    if(bear||panda||cat)ball(head,ivory,0,-.16,.67,.293,.215,.117)
    const z=bear||panda||cat?.796:.742
    ball(head,bunny?0x9d493e:cocoa,0,-.083,z,bear?.108:.068,bear?.067:.044,.045,3)
    for(let s of [-1,1])cord(head,ink,[[0,-.102,z],[0,-.17,z],[.042*s,-.206,z-.009],[.087*s,-.202,z-.013],[.126*s,-.162,z-.015]],.015)
  }else{
    cord(head,ink,Array.from({length:13},(_,i)=>[(i-6)*.049,-.093+.003*i*(12-i)*-1,.723-.001*(i-6)**2]),.022)
    for(const s of [-1,1])dot(head,cocoa,s*.075,.043,.725,.019,.028,.018)
  }
  // Knitted neckerchief with a loose fringed end, and a tiny daisy pin
  part(body,'puff',scarf,0,.838,0,.67,.176,.603,1,[2.5,.45])
  const tail=group(body,.43,.81,.356)
  tail.rotation.z=.4
  box(tail,scarf,0,-.225,.053,.141,.29,.079,1)
  box(tail,ivory,0,-.414,.054,.144,.026,.081)
  for(let i=-2;i<=2;i++)dot(tail,scarf,i*.053,-.524,.055,.024,.064,.032)
  if(hq)stitches(body,ivory,19,t=>[.622*Math.sin(t*tau),.779,.587*Math.cos(t*tau)],.009)
  const pin=group(body,.385,.81,.532)
  for(let i=0;i<6;i++)dot(pin,ivory,.079*Math.sin(i*tau/6),.079*Math.cos(i*tau/6),0,.052)
  ball(pin,0xffba1a,0,0,.04,.063)
  if(frog||panda){
    const sprout=group(head,0,frog?.62:.742,0)
    for(let s of [-1,1])ball(sprout,s===1?0x69bc36:0x39995b,s*.109,.12,0,.099,.208,.072,1).rotation.z=-s*.77
  }
  detail(false)
  const height=bunny?2.94:frog?2.43:2.34
  return {base,body,head,shade,height,animate(time,hop=0,landing=0,wave=0){
    const breathe=Math.sin(time*3.1)*.014
    const blink=Math.pow(Math.max(0,Math.cos(time*1.77)),180)
    for(const e of eyes)e.scale.y=1-.93*blink
    const h=1+breathe+hop*.085-landing*.135
    body.scale.set(1/Math.sqrt(h),h,1/Math.sqrt(h))
    head.rotation.z=.038*Math.sin(time*1.85)+wave*.102
    head.rotation.y=.066*Math.sin(time*1.23)
    head.rotation.x=.026*Math.sin(time*2.1)
    for(let i=0;i<2;i++){
      const s=i*2-1
      ears[i].rotation.z=-s*(bunny?.211+.06*Math.sin(time*2.73+i)+hop*.19:cat?.39:0)
      ears[i].rotation.x=hop*.29
      hands[i].rotation.z=s*(.55+breathe*3+hop*.86+(i?wave*(1.97+.285*Math.sin(time*17)):0))
      legs[i].rotation.x=s*hop*.7
    }
    tail.rotation.z=.52+.11*Math.cos(time*3)+.6*hop
  }}
}


return { toys, toy }
})()
