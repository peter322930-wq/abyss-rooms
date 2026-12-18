// Animation sequences. Call after the painting routines in moon_monsters.cjs.
module.exports=function({art,manifest,box,paint,bosses,creatures}){
  const {save,paste}=require('./moon_monsters_export.cjs'),path=require('node:path')
  const proof=process.argv.includes('--proof')?box(1200,800):null
  const gallery=proof?box(1440,960):null
  if(proof)for(const sheet of [proof,gallery])sheet.d.fill(0x142830)
  const draw=(file,w,n,render,show)=>{
    const strip=box(w*n,w), seen=new Set()
    for(let f=0;f<n;f++){
      const sprite=paint(w,()=>render(f))
      if(!sprite.d.some(Boolean))throw Error('Empty '+file)
      seen.add(Buffer.from(sprite.d.buffer).toString('base64'))
      if(sprite.d.some((c,i)=>c&&c!==0x070e1a&&(i<w||i>=w*w-w||i%w===0||i%w===w-1)))console.warn('Check edge:',file,f)
      paste(strip,sprite,w*f,0)
      if(proof)show(sprite,f)
    }
    if(seen.size!==n)console.warn('Identical poses:',file,seen.size,'of',n)
    save(path.join(art,file),strip)
  }
  bosses.forEach((fn,i)=>{
    for(const attack of [false,true]){
      const file='bosses/boss'+(i+1)+(attack?'_attack':'_idle')+'.png'
      draw(file,96,attack?2:4,f=>fn(f,attack),(sprite,f)=>paste(proof,sprite,4+200*(f+(attack?4:0)),i*200+4,2))
    }
  })
  Object.entries(creatures).forEach(([name,fn],i)=>{
    const file='enemies/'+name+'.png', {w,frames}=manifest[file]||{w:32,frames:4}
    draw(file,w,frames,fn,(sprite,f)=>{
      const k=Math.floor(114/w)
      paste(gallery,sprite,(i%3)*480+120*f+Math.floor((120-w*k)/2),Math.floor(i/3)*120+Math.floor((120-w*k)/2),k)
    })
  })
  if(proof){save('.moon-bosses.png',proof);save('.moon-mobs.png',gallery)}
}
