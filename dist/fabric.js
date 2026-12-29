window.PlushHop.fabric = (() => {
'use strict'
const T = window.PlushHop.THREE
const feltURL = window.PlushHop.feltURL
const knitURL = window.PlushHop.knitURL

const loader = new T.TextureLoader()
const texture = url => {
  const t = loader.load(url)
  t.wrapS = t.wrapT = T.MirroredRepeatWrapping
  t.anisotropy = 4
  return t
}
// Orthographic light projection. The red channel stores the topmost fabric height.
const lightTarget=new T.WebGLRenderTarget(1024,1024,{minFilter:T.LinearFilter,magFilter:T.LinearFilter})
const lightFrame={value:new T.Vector3()}
const depth=new T.ShaderMaterial({
  uniforms:{frame:lightFrame},
  vertexShader:`
    uniform vec3 frame;
    varying float height;
    void main(){
      vec4 p=instanceMatrix*vec4(position,1.);
      height=(p.y+.5)*.23;
      gl_Position=vec4((p.xz+p.y*vec2(.56,.32)-frame.xy)*frame.z*2.,1.-height*2.,1.);
    }`,
  side:T.BackSide,
  fragmentShader:`varying float height;
  void main(){gl_FragColor=vec4(height,0.,0.,1.);}`
})
const cloth = new T.ShaderMaterial({
  uniforms:{frame:lightFrame,depthMap:{value:lightTarget.texture},felt:{value:texture(feltURL)},knit:{value:texture(knitURL)}},
  vertexShader:`
    attribute vec3 weave;
    varying vec3 N, P, tint, spec;
    varying vec2 tex;
    void main(){
      mat3 m = mat3(instanceMatrix);
      N = normalize(m * (normal / vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
      vec4 world = instanceMatrix * vec4(position,1.);
      P = world.xyz;
      tint = instanceColor;
      tex = uv * weave.xy;
      spec = vec3(weave.z,position.y,position.z);
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader:`
    uniform sampler2D felt,knit,depthMap;
    uniform vec3 frame;
    float lightOcclusion(vec3 point){
      vec2 coord=(point.xz+point.y*vec2(.56,.32)-frame.xy)*frame.z+.5;
      float occlusion=0.;
      float h=(point.y+.5)*.23+.006;
      for(int u=-1;u<=1;u++)for(int w=-1;w<=1;w++){
        float d=texture2D(depthMap,coord+vec2(float(u),float(w))*.00185).r;
        occlusion+=smoothstep(.0,.036,d-h);
      }
      return occlusion*.11111;
    }
    varying vec3 N,P,tint,spec;
    varying vec2 tex;
    void main(){
      vec3 n = normalize(N);
      vec3 v = normalize(cameraPosition-P);
      float l = dot(n,normalize(vec3(-.58,.8,.38)));
      float edge = 1.-max(0.,dot(n,v));
      float m = spec.x;
      vec3 rgb = tint;
      if(m < 2.5){
        float thread = texture2D(felt,tex).g;
        float f = (thread-.851)*1.65;
        if(m > .5 && m < 1.5) f = (texture2D(knit,tex).g-.76)*1.14 + f*.48;
        float ao = smoothstep(-1.,-.24,spec.y);
        vec3 light = vec3(.72,.63,.62) + vec3(.31,.355,.375)*smoothstep(-.48,.83,l);
        light += .075*n.y;
        light *= .83 + .17*ao;
        float rim = pow(edge,3.)*(.095+.23*max(0.,-n.x+.45*n.y));
        rgb = tint * light * (1.+f) + vec3(1.,.85,.66)*(rim*(.85+f)+.075*pow(max(0.,l),3.));
        if(m>1.5) rgb *= .78+.22*smoothstep(-.85,.56,spec.y);
      } else if(m < 3.5) {
        rgb = tint*(.7+max(0.,l)*.55)+.07*edge+.045*n.y;
      }
      if(frame.z>0.){
        float occ=lightOcclusion(P);
        rgb*=vec3(1.)-vec3(.314,.326,.242)*occ;
        rgb*=1.-.1*smoothstep(.42,.81,length((P.xz-frame.xy)*frame.z));
      }
      gl_FragColor = vec4(rgb,1.);
    }`
})
const shade = new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`varying vec2 p; varying float strength;
  void main(){p = position.xy; strength = instanceColor.x;
    gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position,1.);}`,
  fragmentShader:`varying vec2 p; varying float strength;
  void main(){float r=dot(p,p); gl_FragColor=vec4(.15,.057,.049,strength*max(0.,exp(-4.*r)-.019));}`
})
const shapes = new Map()
const power=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e)
let high=false
function detail(on){high=on}
function geometry(kind){
  const key=kind+(high?'H':'L')
  if(shapes.has(key))return shapes.get(key)
  let g
  if (kind==='shadow') g=new T.PlaneGeometry(2,2)
  else if(kind==='slab') g=new T.BoxGeometry(2,2,2)
  else if(kind==='disc') g=new T.CylinderGeometry(1,1,2,high?48:20)
  else if(kind==='ring') g=new T.TorusGeometry(.91,.09,8,high?56:20)
  else {
    const e = kind==='puff'?.78:kind==='box'?.38:kind==='round'?.58:1
    const small=kind==='dot'
    const u=small?(high?12:8):(high?56:12), w=small?(high?8:6):(high?36:9)
    g=new T.SphereGeometry(1,u,w)
    const pos=g.attributes.position,n=g.attributes.normal
    const vec=new T.Vector3()
    for(let i=0;i<pos.count;i++){
      vec.fromBufferAttribute(pos,i)
      const {x,y,z}=vec
      const swell=kind==='pine'?1-y*.73:1
      const bump=high&&!small?1+.005*Math.sin(x*14+z*11)*Math.cos(y*19+x*6):1
      pos.setXYZ(i,power(x,e)*swell*bump,power(y,e)*bump,power(z,e)*swell*bump)
      vec.set(power(x,2-e),power(y,2-e),power(z,2-e)).normalize()
      n.setXYZ(i,vec.x,vec.y,vec.z)
    }
    if(kind==='pine')g.computeVertexNormals()
  }
  shapes.set(key,g)
  return g
}
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  parent?.add(g)
  g.position.set(x,y,z)
  return g
}
// All dimensions are half extents. Geometry is shared across every lane and toy.
function part(parent,kind,color,x,y,z,w,h,d,mode=0,repeat){
  const p=new T.Object3D()
  p.position.set(x,y,z)
  p.scale.set(w,h,d)
  parent.add(p)
  const tile=repeat||[Math.max(.09,Math.PI*(w+d)*(mode===1?.62:.78)), Math.max(.09,h*(mode===1?1.65:2.7))]
  p.userData={g:geometry(kind),tint:[(color>>16)/255,((color>>8)&255)/255,(color&255)/255],weave:[tile[0],tile[1],mode],shadow:kind==='shadow'}
  if(high && mode<2 && w*h*d>.009 && !p.userData.shadow) fuzz(p,color)
  return p
}
function ball(p,color,x,y,z,w,h=w,d=w,m=0){return part(p,'ball',color,x,y,z,w,h,d,m)}
function dot(p,color,x,y,z,w,h=w,d=w,m=0){return part(p,'dot',color,x,y,z,w,h,d,m)}
function box(p,color,x,y,z,w,h,d,m=0){return part(p,'box',color,x,y,z,w,h,d,m)}
function shadow(p,x,y,z,w,d,strength=.58){
  const s=part(p,'shadow',0,x,y,z,w,d,1,4)
  s.rotation.x=-Math.PI/2
  s.userData.tint[0]=strength
  return s
}
function stitches(p,color,count,path,radius=.012){
  for(let j=0;j<count;j++){
    const a=new T.Vector3(...path((j+.12)/count)),b=new T.Vector3(...path((j+.72)/count))
    const mid=a.clone().lerp(b,.5)
    const thread=dot(p,color,...mid.toArray(),radius,a.distanceTo(b)/2+radius*.42,radius)
    thread.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize())
  }
}
function cord(p,c,path,r=.015){
  for(let i=1;i<path.length;i++){
    const a=new T.Vector3(...path[i-1]), b=new T.Vector3(...path[i]),mid=a.clone().lerp(b,.5)
    const segment=part(p,'disc',c,...mid.toArray(),r,a.distanceTo(b)/2,r,3)
    segment.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize())
    dot(p,c,...path[i],r,r,r,3)
  }
}
// Loose wool hairs follow the surface of the full-size figure.
function fuzz(p,color){
  const pos=p.userData.g.attributes.position
  const points=[], colors=[]
  const count=Math.min(12500,Math.floor(12000*p.scale.x*p.scale.y))
  const rand=()=>Math.random()-.5
  for(let j=0;j<count;j++){
    const k=Math.floor(Math.random()*pos.count)
    const x=pos.getX(k), y=pos.getY(k),z=pos.getZ(k)
    if(Math.abs(y)>.98)continue
    const x0=x+rand()*.06,y0=y+rand()*.05,z0=z+rand()*.06
    const b=.73+.16*y-.08*x+rand()*.38
    points.push(.98*x0,.98*y0,.98*z0,x0+rand()*.056,y0+rand()*.06,z0+rand()*.052)
    for(let i=0;i<2;i++) colors.push(...p.userData.tint.map(t=>Math.pow(t*b+.07,2.2)))
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const hair=new T.LineSegments(g,hairMaterial)
  hair.matrixAutoUpdate=false
  p.userData.hair=hair
}
const hairMaterial=new T.LineBasicMaterial({transparent:true,opacity:.34,depthWrite:false,vertexColors:true})
// Batch equal shapes, including those belonging to different moving objects.
class Stage {
  scene=new T.Scene()
  pools=new Map()
  draw(renderer,camera,root){
    for(const pool of this.pools.values())pool.items.length=0
    this.scene.clear()
    // Skip matrix traversal of hidden rows and culled vehicles. Terrain is baked at creation.
    root.traverseVisible(p=>{
      if(p.matrixWorldAutoUpdate){
        if(p.matrixAutoUpdate)p.updateMatrix()
        if(p.parent)p.matrixWorld.multiplyMatrices(p.parent.matrixWorld,p.matrix)
        else p.matrixWorld.copy(p.matrix)
      }
      const {g,hair}=p.userData
      if(!g)return
      if(!this.pools.has(g))this.pools.set(g,{items:[]})
      this.pools.get(g).items.push(p)
      if(hair){
        hair.matrix.copy(p.matrixWorld)
        this.scene.add(hair)
      }
    })
    for(const [g,pool] of this.pools){
      const n=pool.items.length
      if(!n)continue
      if(!pool.mesh||pool.max<n){
        pool.mesh?.geometry.dispose()
        pool.mesh?.dispose()
        pool.max=Math.max(32,2**Math.ceil(Math.log2(n*1.25)))
        const geom=g.clone()
        geom.setAttribute('weave',new T.InstancedBufferAttribute(new Float32Array(pool.max*3),3))
        pool.mesh=new T.InstancedMesh(geom,pool.items[0].userData.shadow?shade:cloth,pool.max)
        pool.mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(pool.max*3),3)
        pool.mesh.frustumCulled=false
      }
      const m=pool.mesh
      m.count=n
      for(let i=0;i<n;i++){
        const p=pool.items[i]
        m.setMatrixAt(i,p.matrixWorld)
        m.instanceColor.array.set(p.userData.tint,i*3)
        m.geometry.attributes.weave.array.set(p.userData.weave,i*3)
      }
      m.instanceColor.needsUpdate=m.instanceMatrix.needsUpdate=m.geometry.attributes.weave.needsUpdate=true
      this.scene.add(m)
    }
    if(camera.position.y>10){
      const span=Math.max(camera.right*2.15,camera.top*2.6,12)
      lightFrame.value.set(camera.position.x-3.38,camera.position.z-12.9,1/span)
      this.scene.overrideMaterial=depth
      for(const o of this.scene.children)if(o.material===shade)o.visible=false
      renderer.setRenderTarget(lightTarget)
      renderer.render(this.scene,camera)
      renderer.setRenderTarget(null)
      this.scene.overrideMaterial=null
      for(const o of this.scene.children)o.visible=true
    }else lightFrame.value.z=0
    renderer.render(this.scene,camera)
  }
}

return { detail, group, part, ball, dot, box, shadow, stitches, cord, Stage }
})()
