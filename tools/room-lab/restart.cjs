'use strict'
// 離線本機試玩。只在對應埠未被占用時開啟，無須系統管理員或常駐排程。
const {spawn}=require('node:child_process'),net=require('node:net')
const host='127.0.0.1'
function serve(port){
  const slot=net.createServer()
  slot.once('error',e=>console.log(port,e.code==='EADDRINUSE'?'此連接埠已在使用，未開啟第二個服務。':e.message))
  slot.listen(port,host,()=>slot.close(()=>{
    const args=['serve.cjs']
    if(port===41849)args.push('--lab')
    const child=spawn(process.execPath,args,{cwd:__dirname,detached:true,stdio:'ignore',windowsHide:true})
    console.log('http://'+host+':'+port+'/',child.pid)
    child.unref()
  }))
}
serve(41848);serve(41849)