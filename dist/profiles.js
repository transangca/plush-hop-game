window.PlushHop.profiles = (() => {
'use strict'
// Deleted slots stay empty so the remaining players keep their original save keys.
function openProfiles(toys,difficulties){
  let persistent=true
  function read(key,fallback){
    try{return JSON.parse(localStorage.getItem('plushhop.'+key))??fallback}
    catch{persistent=false;return fallback}
  }
  function write(key,value){
    try{localStorage.setItem('plushhop.'+key,JSON.stringify(value))}
    catch{persistent=false}
  }
  function erase(key){
    try{localStorage.removeItem('plushhop.'+key)}
    catch{persistent=false}
  }
  const number=value=>Number.isSafeInteger(value)&&value>=0?value:0
  function load(slot){
    // Import the pre-profile save once, keeping the original keys intact.
    let data=read('progress.'+slot,null)
    if(!data&&slot===0){
      data={
        buttons:read('buttons',0),muted:read('muted',0),
        plush:read('plush',0),difficulty:read('difficulty',1),
        best:difficulties.map(d=>read(d.name==='Trung bình'?'best':'best.'+d.name,0))
      }
    }
    return makeProgress(data)
  }
  function makeProgress(data){
    return {
      buttons:number(data?.buttons),muted:!!data?.muted,
      plush:toys[data?.plush]?number(data.plush):0,
      difficulty:difficulties[data?.difficulty]?number(data.difficulty):1,
      best:difficulties.map((_,i)=>number(data?.best?.[i]))
    }
  }
  const saved=read('players',null)
  const validRoster=Array.isArray(saved)&&saved.some(Boolean)&&saved.every(n=>n===null||(typeof n==='string'&&n.trim()))
  const names=validRoster?saved:['Người chơi 1']
  const progress=names.map((name,i)=>name?load(i):null)
  let active=number(read('active',0))
  if(!progress[active])active=names.findIndex(Boolean)
  function save(){write('progress.'+active,progress[active])}
  if(!validRoster){
    save()
    write('players',names)
  }
  return {
    names,progress,save,
    get active(){return active},
    get persistent(){return persistent},
    get onlyPlayer(){return names.filter(Boolean).length===1},
    select(index){
      active=index
      write('active',index)
    },
    setName(index,name){
      if(!name)return 'Vui lòng nhập tên người chơi.'
      if(names.some((n,i)=>n&&i!==index&&n.normalize().toLowerCase()===name.normalize().toLowerCase())){
        return 'Tên này đã được sử dụng.'
      }
      if(index===names.length)progress.push(makeProgress())
      names[index]=name
      write('players',names)
    },
    remove(index){
      if(!names[index])return
      names[index]=progress[index]=null
      if(!names.some(Boolean)){
        names.push('Người chơi 1')
        progress.push(makeProgress())
      }
      write('players',names)
      if(active===index)this.select(names.findIndex(Boolean))
      erase('progress.'+index)
      // Only the original player also has a pre-profile save.
      if(index===0){
        for(const key of ['buttons','muted','plush','difficulty','best','best.Dễ','best.Khó'])erase(key)
      }
    }
  }
}

return { openProfiles }
})()
