// Minimal lossless RGBA PNG encoder. Sprites share exactly the same pixels as the proof.
const fs = require('node:fs'), {deflateSync} = require('node:zlib')
const u32 = n => {const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b}
function chunk(name,bytes){
  const data=Buffer.concat([Buffer.from(name),bytes])
  let crc=-1
  for(const x of data){crc^=x;for(let i=0;i<8;i++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1}
  return Buffer.concat([u32(bytes.length),data,u32(~crc)])
}
function save(file,{w,h,d}){
  const raw=Buffer.alloc((4*w+1)*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=y*w+x,c=d[k]
    if(c)raw.writeUInt32BE((c*256+255)>>>0,k*4+y+1)
  }
  const hdr=Buffer.concat([u32(w),u32(h),Buffer.from([8,6,0,0,0])])
  fs.writeFileSync(file,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',hdr),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]))
}
function paste(dst,src,x,y,k=1){
  for(let j=0;j<src.h*k;j++)for(let i=0;i<src.w*k;i++){
    const c=src.d[Math.floor(j/k)*src.w+Math.floor(i/k)]
    if(c)dst.d[(j+y)*dst.w+i+x]=c
  }
}
module.exports={save,paste}
