import {chromium} from 'playwright-core'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--disable-dev-shm-usage','--no-first-run']})
const results=[]
try{for(let hero=0;hero<4;hero++){
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto('http://127.0.0.1:8077/cast.html?hero='+hero+'#motion',{waitUntil:'domcontentloaded'})
 await page.waitForSelector('#studio:not([hidden])',{timeout:120000})
 const result=await page.evaluate(async hero=>{
  const[{m:make},{V:Vec}]=await Promise.all([import('/l-D4lryPonO6_2-v39.js'),import('/l-BkoRo2O1y41P.js')]),g=make(hero),root=g.root
  const names=['Head','Chest','UpperArm.R','Forearm.R','Hand.R','UpperArm.L','Forearm.L','Hand.L'],bones=Object.fromEntries(names.map(n=>[n,root.getObjectByName(n)]))
  const pairs=[['Head','Chest'],['UpperArm.R','Forearm.R'],['Forearm.R','Hand.R'],['UpperArm.L','Forearm.L'],['Forearm.L','Hand.L']]
  function read(){root.updateWorldMatrix(true,true);return{lengths:pairs.map(([a,b])=>bones[a].getWorldPosition(new Vec()).distanceTo(bones[b].getWorldPosition(new Vec()))),quats:names.map(n=>bones[n].quaternion.clone())}}
  g.animate(1/60,0,{state:'idle',preview:true,phase:0,age:0,duration:1,speed:0});const initial=read()
  let maxError=0,maxStep=0,worst=''
  for(const[state,frames,duration]of[['light',36,.67],['heavy',48,.95],['hurt',36,.9],['dead',60,1.2]]){
   let last=null
   for(let f=0;f<=frames;f++){const age=f/60;g.animate(1/60,age,{state,preview:true,phase:Math.min(1,age/duration),realPhase:Math.min(1,age/duration),age,duration,speed:0,combo:0,contact:0,moveForward:1,moveSide:0});const current=read()
    current.lengths.forEach((v,i)=>{const error=Math.abs(v-initial.lengths[i])/initial.lengths[i];if(!Number.isFinite(error)||error>1e-5)throw Error(`${state} bone length ${i}: ${error}`);maxError=Math.max(maxError,error)})
    current.quats.forEach((q,i)=>{if(!Number.isFinite(q.x+q.y+q.z+q.w)||Math.abs(q.length()-1)>1e-4)throw Error(`${state} quaternion ${i}`);if(last){const step=q.angleTo(last[i]);if(step>maxStep){maxStep=step;worst=state+'/'+f+'/'+names[i]}}})
    last=current.quats
   }
  }
  g.dispose();return{hero,maxLengthError:maxError,maxJointStep:maxStep,worst}
 },hero)
 if(errors.length)throw Error(errors.join('\n'));results.push(result);await page.close()
}}finally{await browser.close()}
console.log(JSON.stringify(results));if(results.some(r=>r.maxJointStep>.45))process.exitCode=1
