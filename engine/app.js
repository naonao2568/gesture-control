'use strict'
const $=s=>document.querySelector(s), canvas=$('#sky'), camera=$('#camera'), video=$('video')
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const defaults={zoom:1,tilt:.48,angle:.32}
const target={...defaults}
const state={...defaults,t:0,bh:0,boom:0,warp:0,travel:0,pulse:0}
let scene=0,burstAt=-10,lastFrame=performance.now(),noticeTimer
const modes=[...document.querySelectorAll('nav button')]
function notice(msg,ms=2600){
  clearTimeout(noticeTimer)
  $('#toast').textContent=msg
  $('#toast').classList.add('show')
  noticeTimer=setTimeout(()=>$('#toast').classList.remove('show'),ms)
}
let render
try {render=createUniverse(canvas)}
catch(err){notice(err.message,60000);throw err}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();notice('显卡连接中断，正在恢复…')})
canvas.addEventListener('webglcontextrestored',()=>location.reload())
function select(id){
  scene=id
  if(id===2){burstAt=state.t;state.pulse=1;state.boom=0}
  modes.forEach((el,i)=>el.setAttribute('aria-pressed',i===scene))
  chime(id)
}
modes.forEach((el,i)=>el.onclick=()=>select(i))
function tick(now){
  const dt=clamp((now-lastFrame)/1000,0,.067)
  lastFrame=now
  state.t+=dt
  if(scene===2&&state.t-burstAt>3.25)select(0)
  const ease=(k,x,speed)=>state[k]+=(x-state[k])*(1-Math.exp(-dt*speed))
  for(const k of ['angle','tilt','zoom'])ease(k,target[k],8)
  ease('bh',+(scene===1),scene===2?8:3.4)
  ease('boom',+(scene===2),scene===2?2.8:2.1)
  ease('warp',+(scene===3),3.7)
  state.travel+=state.warp*dt*.47
  state.pulse=Math.max(0,state.pulse-dt*1.28)
  render(state)
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

// Mouse and touch
const pointers=new Map()
let dragged=false,lastTap=0
function span(){
  const [a,b]=[...pointers.values()]
  return Math.hypot(a.x-b.x,a.y-b.y)||1
}
function zoom(factor){target.zoom=clamp(target.zoom*factor,.36,3.6)}
canvas.onpointerdown=e=>{
  if(e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  dragged=pointers.size>1
}
canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId)
  if(!p)return
  const two=pointers.size>1,dist=two?span():0
  const dx=e.clientX-p.x,dy=e.clientY-p.y
  if(!dragged&&Math.hypot(dx,dy)<3)return
  dragged=true
  p.x=e.clientX;p.y=e.clientY
  if(two)zoom(span()/dist)
  else {
    target.angle+=dx*.006
    target.tilt=clamp(target.tilt-dy*.0045,-.97,.97)
  }
}
canvas.onpointercancel=e=>pointers.delete(e.pointerId)
canvas.onpointerup=e=>{
  pointers.delete(e.pointerId)
  if(dragged)return
  if(document.body.classList.contains('hidden')){hideUI();return}
  if(e.timeStamp-lastTap<330&&lastTap){select(2);lastTap=0}
  else lastTap=e.timeStamp
}
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001))},{passive:false})
const touch=matchMedia('(pointer:coarse)').matches
function hints(){
  $('#hints').innerHTML=(stream?['握拳坍缩','张手星爆','双手穿梭']:['拖动旋转',touch?'双指缩放':'滚轮缩放','双击星爆']).join('<i></i>')
}
function hideUI(){
  if(document.body.classList.toggle('hidden'))notice('按 H 或轻点画面恢复界面',1550)
  else $('#toast').classList.remove('show')
}
$('#clean').onclick=hideUI
$('#guide').onclick=()=>$('dialog').showModal()
$('#dismiss').onclick=()=>$('dialog').close()
$('dialog').onclick=e=>{
  const r=e.currentTarget.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.currentTarget.close()
}
$('#full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{notice('当前浏览器不支持全屏，可尝试按 F11')}
}
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||$('dialog').open)return
  const key=e.key.toLowerCase()
  if('1234'.includes(key)&&key.length===1)select(+key-1)
  if(key===' '){e.preventDefault();select(2)}
  if(key==='h')hideUI()
  if(key==='f')$('#full').click()
  if(key==='m')$('#music').click()
  if(key==='?')$('#guide').click()
  if(key==='r'){Object.assign(target,defaults);select(0)}
  if(key==='escape')document.body.classList.remove('hidden')
})

// Local ambient synthesizer
let audio,master,sound=false
function chime(id){
  if(!sound)return
  const now=audio.currentTime
  const o=audio.createOscillator(),g=audio.createGain()
  o.type='sine'
  o.frequency.value=[329.63,146.83,523.25,110][id]
  o.frequency.exponentialRampToValueAtTime([329.63,36.71,65.41,659.26][id],now+1.65)
  g.gain.value=0;g.gain.linearRampToValueAtTime(.11,now+.04)
  g.gain.exponentialRampToValueAtTime(.0001,now+2.8)
  o.connect(g).connect(master);o.start();o.stop(now+3)
}
$('#music').onclick=async()=>{
  if(!audio){
    audio=new AudioContext()
    master=audio.createGain();master.gain.value=0;master.connect(audio.destination)
    ;[73.416,110,146.83,147.13,220,329.63,440.1].forEach((f,i)=>{
      const osc=audio.createOscillator(),g=audio.createGain(),lfo=audio.createOscillator(),depth=audio.createGain()
      osc.frequency.value=f
      g.gain.value=.08/(1+i*.45);lfo.frequency.value=.057+i*.013;depth.gain.value=g.gain.value*.87
      lfo.connect(depth).connect(g.gain);osc.connect(g).connect(master)
      lfo.start();osc.start()
    })
  }
  await audio.resume()
  sound=!sound
  master.gain.setTargetAtTime(sound?.8:0,audio.currentTime,sound?.5:.07)
  $('#music').setAttribute('aria-pressed',sound)
  if(sound)chime(scene)
}

// On-device inference. The website loads separate assets and the local file uses the offline bundle.
let detectorPromise,detectorStatus='',stream,ticket=0,frameId,prevTime=-1,prevRun=0
let candidate='',since=0,stable='',lastSeen=0,anchor=null,wide=false
const ctx=$('#bones').getContext('2d')
const connections=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]]
function decodeVisionAsset(base64){
  const padding=base64.endsWith('==')?2:Number(base64.endsWith('='))
  const bytes=new Uint8Array(base64.length/4*3-padding)
  // Decode complete Base64 groups in chunks to keep temporary memory bounded.
  const chunkSize=65536
  let offset=0
  for(let start=0;start<base64.length;start+=chunkSize){
    const chunk=atob(base64.slice(start,start+chunkSize))
    for(let i=0;i<chunk.length;i++)bytes[offset++]=chunk.charCodeAt(i)
  }
  return bytes
}
function withDeadline(task,ms,message){
  let timer
  const timeout=new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(new Error(message)),ms)
  })
  return Promise.race([task,timeout]).finally(()=>clearTimeout(timer))
}
function setDetectorStatus(message){
  detectorStatus=message
  if(stream)$('#gesture').textContent=message
}
async function loadVisionScript(src){
  const script=document.createElement('script')
  try{
    const loaded=new Promise((resolve,reject)=>{
      script.src=src
      script.onload=resolve
      script.onerror=()=>reject(new Error('手势组件下载失败，请检查网络后重试'))
      document.head.append(script)
    })
    await withDeadline(loaded,15000,'手势组件下载超时，请检查网络后重试')
  }catch(err){
    script.remove()
    throw err
  }
}
async function loadModel(url){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),40000)
  try{
    const response=await fetch(url,{signal:controller.signal})
    if(!response.ok)throw new Error(`HTTP ${response.status}`)
    return new Uint8Array(await response.arrayBuffer())
  }catch(err){
    const message=err.name==='AbortError'?'手势模型下载超时，请检查网络后重试':'手势模型下载失败，请检查网络后重试'
    throw new Error(message,{cause:err})
  }finally{clearTimeout(timer)}
}
function createLandmarker(files,bytes){
  setDetectorStatus('正在启动手势识别引擎…')
  return window.vision.HandLandmarker.createFromOptions(files,{
    canvas:document.createElement('canvas'),
    baseOptions:{modelAssetBuffer:bytes,delegate:'CPU'},
    runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.54,
    minHandPresenceConfidence:.52,minTrackingConfidence:.52
  }).catch(err=>{
    throw new Error('手势识别引擎启动失败，可尝试用 Chrome 打开',{cause:err})
  })
}
async function createWebDetector(){
  if(typeof WebAssembly==='undefined')throw new Error('当前浏览器不支持手势识别引擎，请用 Chrome 打开')
  const folder='engine/hand'
  setDetectorStatus('正在下载手势模型…')
  const [,bytes]=await Promise.all([
    window.vision?.HandLandmarker||loadVisionScript(`${folder}/vision.js`),
    loadModel(`${folder}/hand_landmarker.task`)
  ])
  const files=await window.vision.FilesetResolver.forVisionTasks(folder)
  return createLandmarker(files,bytes)
}
async function createOfflineDetector(){
  setDetectorStatus('正在读取离线手势模型…')
  await loadVisionScript('engine/vision.js')
  const {model,wasm,loader}=window.assets
  const bytes=decodeVisionAsset(model)
  const binary=URL.createObjectURL(new Blob([decodeVisionAsset(wasm)],{type:'application/wasm'}))
  const script=URL.createObjectURL(new Blob([loader],{type:'text/javascript'}))
  window.assets=null
  try{
    return await createLandmarker({wasmLoaderPath:script,wasmBinaryPath:binary},bytes)
  }finally{
    URL.revokeObjectURL(binary)
    URL.revokeObjectURL(script)
  }
}
function getDetector(){
  if(detectorPromise){
    setDetectorStatus(detectorStatus)
    return detectorPromise
  }
  const load=location.protocol==='file:'?createOfflineDetector:createWebDetector
  detectorPromise=load().catch(err=>{detectorPromise=null;throw err})
  return detectorPromise
}
function paintHand(hand){
  ctx.strokeStyle='#a6ffeb';ctx.lineWidth=2.8
  for(const path of connections){
    ctx.beginPath()
    for(const i of path)ctx.lineTo(hand[i].x*320,hand[i].y*240)
    ctx.stroke()
  }
  ctx.fillStyle='white'
  for(const p of hand){
    ctx.beginPath();ctx.arc(p.x*320,p.y*240,3.9,0,Math.PI*2);ctx.fill()
  }
}
function pose(hand){
  const d=(a,b)=>Math.hypot((hand[a].x-hand[b].x)*4/3,hand[a].y-hand[b].y)
  const width=Math.max(.015,d(5,17)),length=d(0,9)
  const extended=[8,12,16,20].filter(i=>d(0,i)>d(0,i-2)+length*.18&&d(i,i-3)>length*.52).length
  if(!extended&&[8,12,16,20].every(i=>d(0,i)<length*1.48))return 'fist'
  if(extended===4&&d(4,5)>width*.52&&d(8,20)>width*1.23)return 'open'
  return 'move'
}
function track(hands,now){
  ctx.clearRect(0,0,320,240)
  hands.forEach(paintHand)
  const label=$('#gesture')
  if(!hands.length){
    if(now-lastSeen>450){
      label.textContent='请将手放入画面'
      if(stable==='fist'||stable==='warp')select(0)
      stable=candidate='';anchor=null;wide=false
    }
    return
  }
  lastSeen=now
  const palm=hands[0][9]
  let action
  if(hands.length>1){
    const gap=Math.abs(palm.x-hands[1][9].x)
    wide=gap>(wide?.34:.47)
    action=wide?'warp':'pair'
  }else{action=pose(hands[0]);wide=false}
  if(candidate!==action){candidate=action;since=now;anchor=null}
  if(now-since<135)return
  if(action!==stable){
    stable=action
    select(({move:0,pair:0,fist:1,open:2,warp:3})[action])
  }
  label.textContent=({move:'移动 · 旋转星系',pair:'向两侧拉开双手',fist:'握拳 · 黑洞',open:scene===2?'张手 · 星爆':'合拢手指再张开',warp:'双手 · 穿梭'})[stable]
  if(stable==='move'||stable==='open'){
    if(!anchor)anchor={x:palm.x,y:palm.y,...target}
    target.angle=anchor.angle+(anchor.x-palm.x)*4.6
    target.tilt=clamp(anchor.tilt+(anchor.y-palm.y)*2.2,-.96,.96)
  }
}
function infer(detector,now){
  if(!stream)return
  if(video.readyState>=2&&prevTime!==video.currentTime&&now-prevRun>=46){
    prevRun=now;prevTime=video.currentTime
    try {track(detector.detectForVideo(video,now).landmarks,now)}
    catch(err){console.error(err);stopCamera();notice('识别中断，请重新开启手势');return}
  }
  frameId=requestAnimationFrame(time=>infer(detector,time))
}
function stopCamera(){
  ticket++
  cancelAnimationFrame(frameId)
  if(stream)stream.getTracks().forEach(t=>t.stop())
  stream=null;video.srcObject=null;$('#tracking').hidden=true
  camera.setAttribute('aria-pressed','false');$('#camera span').textContent='开启手势'
  if(stable==='fist'||stable==='warp')select(0)
  stable=candidate='';anchor=null;wide=false
  ctx.clearRect(0,0,320,240);hints()
}
camera.onclick=async()=>{
  if(camera.getAttribute('aria-pressed')==='true'){stopCamera();return}
  if(!navigator.mediaDevices?.getUserMedia){notice('请在 Chrome 或 Edge 中打开此文件');return}
  const id=++ticket
  camera.setAttribute('aria-pressed','true');$('#camera span').textContent='取消启动'
  let startingModel=false
  try{
    const src=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false})
    if(id!==ticket){src.getTracks().forEach(t=>t.stop());return}
    stream=src
    src.getVideoTracks()[0].onended=()=>{if(id===ticket){stopCamera();notice('摄像头已断开')}}
    video.srcObject=src;$('#tracking').hidden=false;$('#gesture').textContent='正在播放摄像头画面…'
    await withDeadline(video.play(),10000,'摄像头画面未开始播放，请重新开启手势')
    if(id!==ticket)return
    startingModel=true
    const detector=await withDeadline(getDetector(),75000,'手势识别引擎启动超时，请刷新后用 Chrome 重试')
    if(id!==ticket)return
    $('#camera span').textContent='关闭手势';hints()
    $('#gesture').textContent='请将手放入画面'
    frameId=requestAnimationFrame(time=>infer(detector,time))
  }catch(err){
    if(id!==ticket)return
    console.error(err);stopCamera()
    if(startingModel){
      notice(err.message||'手势识别启动失败，请刷新后重试',12000)
    }else{
      notice(({NotAllowedError:'未获得摄像头权限，请在浏览器中允许访问后重试',NotFoundError:'没有检测到摄像头，可用鼠标或触屏操作',NotReadableError:'摄像头被占用或不可用，请关闭其他视频应用后重试'})[err.name]||err.message||'无法打开摄像头，请重试',12000)
    }
  }
}
addEventListener('pagehide',stopCamera)
hints()
