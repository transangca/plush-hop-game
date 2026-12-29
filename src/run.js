window.PlushHop.run = (() => {
'use strict'
const {group,dot,part,stitches} = window.PlushHop.fabric
const {toy} = window.PlushHop.toys
const {lane} = window.PlushHop.scenery

const rand=n=>Math.floor(Math.random()*n)
const clamp=(v,a,b)=>Math.min(b,Math.max(v,a))
const ease=(v,to,k,dt)=>v+(to-v)*(1-Math.exp(-k*dt))
const wet=l=>l.kind==='river'
const safe=l=>l.kind==='grass'
const tau=2*Math.PI
const difficulties=[
  {name:'Dễ',traffic:.72,gap:1.22,current:.78,platform:.35,train:.8},
  {name:'Trung bình',traffic:1,gap:1,current:1,platform:.29,train:1},
  {name:'Khó',traffic:1.25,gap:.9,current:1.22,platform:.25,train:1.16}
]
const rescueCosts=[5,10]
class Run{
  constructor(id,events,difficulty=difficulties[1]){
    this.events=events
    this.difficulty=difficulty
    this.world=group()
    this.plush=toy(this.world,id,false)
    this.plush.base.scale.setScalar(.435)
    this.rows=new Map()
    this.plan=['grass','grass','road','road','grass','river','river','grass','grass','road','road','grass','rail','grass']
    this.next=-7
    this.time=0
    this.x=this.row=this.distance=this.streak=this.camX=this.camRow=0
    this.face=0
    this.turn=0
    this.jump=null
    this.queue=[]
    this.dust=[]
    this.checkpoint=[0,0]
    this.lastHop=-5
    this.earned=0
    this.rescues=0
    this.addRows()
    this.marker=group(this.world)
    stitches(this.marker,0xfff6d8,14,t=>[.592*Math.cos(t*tau),.02,.524*Math.sin(t*tau)],.024)
    for(let j=0;j<2;j++)for(const s of [-1,1]){
      const bar=part(this.marker,'box',0xfff9db,s*.112,.017,-.761-j*.22,.161,.019,.044)
      bar.rotation.y=-s*.62
    }
  }
  addRows(){
    const settings=this.difficulty
    while(this.next<=this.distance+18){
      const i=this.next++,level=Math.min(1,i/95)
      if(i>=this.plan.length){
        const r=Math.random(), kind=r<.18?'rail':r<.53?'river':'road'
        const count=kind==='rail'?1:1+rand(i>24?3:2)
        for(let j=0;j<count;j++)this.plan.push(kind)
        this.plan.push('grass')
        if(Math.random()<.55)this.plan.push('grass')
      }
      const kind=this.plan[i]||'grass'
      const blocks=new Set()
      const dir=i%2?1:-1
      let speed=1.42+level*1.51+Math.random()*.71, spacing=5.33+Math.random()*1.2-level
      if(kind==='grass'){
        if(i===0||i===1||i===-1){
          blocks.add(-5);blocks.add(5)
          if(i<=0){blocks.add(-4);blocks.add(4)}
          if(i===-1){blocks.add(-3);blocks.add(3)}
        }
        if(i>=4){
          const num=1+rand(3)
          for(let j=0;j<num;j++){
            const x=rand(11)-5
            if((i>=9||Math.abs(x)>1)&&!blocks.has(x-1)&&!blocks.has(x+1))blocks.add(x)
          }
        }
      }
      if(kind==='road'){
        speed*=settings.traffic
        spacing*=settings.gap
      }else if(kind==='river'){
        spacing=3.96+Math.random()*.86
        speed=(.79+Math.random()*.36+.53*level)*settings.current
      }else if(kind==='rail'){
        spacing=48
        speed=(7.8+level*2)*settings.train
      }
      const prize=kind==='grass'&&i>0?(i===1?0:rand(7)-3):null
      const row=lane(this.world,i,kind,dir,i===2?1.54:i===3?3.61:Math.random()*spacing,speed,spacing,blocks,blocks.has(prize)?null:prize,settings.platform)
      this.rows.set(i,row)
    }
    for(const [i,row] of this.rows){
      if(i<this.distance-11){
        this.world.remove(row.root)
        this.rows.delete(i)
      }
    }
  }
  move(dx,dy){
    if(this.dead||this.queue.length>=2)return
    this.queue.push([dx,dy])
  }
  startHop(){
    const [dx,dy]=this.queue.shift(),dest=this.rows.get(this.row+dy)
    if(!dest||dest.idx<Math.max(-1,this.distance-4))return
    const from=this.rows.get(this.row)
    let x=this.x+dx
    if(!wet(dest))x=Math.round(x)
    if(x< -5.48||x>5.48||dest.blocked.has(x)){
      this.events.sound('bump')
      this.landed=this.time
      this.queue.length=0
      return
    }
    this.jump={from:this.x,to:x,fromY:this.row,toY:dest.idx,t:0,dy,base:this.floor(from),end:this.floor(dest)}
    this.marker.visible=false
    this.turn=Math.atan2(dx,-dy)
    this.events.sound('hop',this.streak)
  }
  floor(row){return wet(row)?.223:row.y}
  burst(c,n=10){
    for(let i=0;i<n;i++){
      const p=dot(this.world,c,this.x,.188,-this.row,.049+Math.random()*.035)
      const a=Math.random()*tau,v=1+Math.random()*1.77
      this.dust.push({p,dx:v*Math.cos(a),dy:1+Math.random()*2.8,dz:v*Math.sin(a),life:.32+Math.random()*.2})
    }
  }
  die(reason){
    if(this.dead)return
    this.dead=reason
    this.end=this.time
    this.events.sound(reason==='water'?'splash':'hit')
    this.burst(reason==='water'?0xc6f8ff:0xfff3cc,26)
    this.queue.length=0
  }
  get rescueCost(){
    return rescueCosts[this.rescues]
  }
  revive(balance){
    const cost=this.rescueCost
    if(!this.dead||cost===undefined||!(balance>=cost))return 0
    this.rescues++
    this.dead=null
    this.jump=null
    this.streak=0
    this.face=this.turn=Math.PI
    ;[this.x,this.row]=this.checkpoint
    this.camRow=this.row
    this.camX=this.x
    this.burst(0xffd157,20)
    return cost
  }
  land(){
    const j=this.jump
    this.x=j.to
    this.row=j.toY
    this.jump=null
    this.landed=this.time
    const row=this.rows.get(this.row)
    if(wet(row)){
      if(!row.objects.some(o=>Math.abs(o.g.position.x-this.x)<o.w+.09)){
        this.die('water')
        return
      }
      this.events.sound('float')
    }else if(safe(row)){
      this.checkpoint=[this.x,this.row]
      this.burst(0xf4eda9,4)
    }
    if(row.coin?.visible&&row.prize===this.x){
      row.coin.visible=row.coin.userData.shade.visible=false
      this.earned++
      this.burst(0xffcb28,13)
      this.events.button()
    }
    if(this.row>this.distance){
      this.distance=this.row
      this.streak=(this.time-this.lastHop<.79?this.streak:0)+1
      this.lastHop=this.time
      if(this.streak%5===0){
        this.earned++
        this.events.button()
        this.events.toast('Nhảy liên tiếp!  +1 nút')
      }
      if(this.distance%25===0){
        this.events.sound('win')
        this.events.toast(['Đồng Cỏ Cúc','Lối Maple','Thung Lũng Bạc Hà'][this.distance/25%3])
      }
      this.events.score(this.distance)
      this.addRows()
    }
  }
  tick(dt,aspect){
    this.time+=dt
    // Keep only visible scenery in the render batch. Entire lanes are released as they fall behind.
    const h=clamp(12/aspect,8.55,12.5)
    const width=Math.min(29,h*aspect)
    this.viewHeight=width/aspect
    const ahead=Math.min(12,h*.77+width*.115)
    for(const row of this.rows.values()){
      row.root.visible=row.idx>this.camRow-h*.46-width*.11-1&&row.idx<this.camRow+ahead+2
      if(row.root.visible)row.update(this.time,this.camX-.418-(row.idx-this.camRow-2)*.26,width*.52+.43)
      if(row.alert&&row.idx-this.row<5&&row.idx>=this.row){
        if(!row.warned){this.events.sound('train');row.warned=true}
      }else row.warned=false
    }
    if(!this.dead){
      if(this.queue.length&&!this.jump)this.startHop()
      if(this.jump){
        const j=this.jump
        j.t=Math.min(1,j.t+dt/.174)
        if(j.t>=1)this.land()
      }else{
        const row=this.rows.get(this.row)
        if(wet(row)){
          this.x+=row.velocity*dt
          if(Math.abs(this.x)>5.62)this.die('drift')
        }
      }
      // A hop clears the middle of a lane, but not a vehicle at takeoff or touchdown.
      const j=this.jump
      if(!this.dead&&(!j||j.t<.20||j.t>.8)){
        const target=j&&j.t>.8
        const lane=this.rows.get(target?j.toY:this.row)
        const x=target?j.to:this.x
        if(!wet(lane)&&!safe(lane)&&lane.objects.some(o=>Math.abs(o.g.position.x-x)<o.w+.206)){
          this.x=x
          this.row=lane.idx
          this.jump=null
          this.die(lane.kind==='rail'?'train':'car')
        }
      }
      if(this.time-this.lastHop>.79)this.streak=0
    }
    for(let i=this.dust.length-1;i>=0;i--){
      const f=this.dust[i]
      f.p.position.x+=dt*f.dx
      f.p.position.y+=dt*f.dy
      f.p.position.z+=dt*f.dz
      f.dy-=12*dt
      f.life-=dt
      f.p.scale.multiplyScalar(Math.exp(-dt*2.7))
      if(f.life<0){this.world.remove(f.p);this.dust.splice(i,1)}
    }
    const j=this.jump
    const t=j?j.t:0,s=t*t*(3-2*t)
    const x=j?j.from+(j.to-j.from)*s:this.x,r=j?j.fromY+(j.toY-j.fromY)*s:this.row
    const y=j?j.base+(j.end-j.base)*s:this.floor(this.rows.get(this.row))
    const hop=Math.sin(t*Math.PI), age=this.dead?Math.min(1,(this.time-this.end)*2.15):0
    const drowned=this.dead==='water'||this.dead==='drift'
    const {base,body,head}=this.plush
    base.position.set(x,y+.014,-r)
    body.position.y=hop*1.24+(drowned?-age*4:Math.sin(Math.PI*age)*1.4)
    this.face+=Math.atan2(Math.sin(this.turn-this.face),Math.cos(this.turn-this.face))*(1-Math.exp(-24*dt))
    body.rotation.y=this.face
    body.rotation.z=age*4.8
    this.plush.animate(this.time,hop,Math.max(0,1-(this.time-(this.landed??-1))*7),this.marker.visible?.75:0)
    head.rotation.x-=this.marker.visible?.54:0
    if(age&&!drowned)body.scale.y*=1-.82*age
    if(wet(this.rows.get(this.row))&&!j&&!this.dead&&Math.abs(x)>4.22){
      const danger=x*this.rows.get(this.row).velocity>0
      if(danger)this.events.toast(x>0?'←  Sang trái!':'Sang phải!  →',.19)
    }
    this.camRow=ease(this.camRow,r,8.7,dt)
    this.camX=ease(this.camX,x,aspect<1?9:6,dt)
  }
  view(camera){
    const x=this.camX-.418,z=-this.camRow-Math.min(this.viewHeight*.24,2.58)
    camera.position.set(x+3.38,16,z+12.9)
    camera.lookAt(x,0,z)
  }
} 

return { difficulties, rescueCosts, Run }
})()
