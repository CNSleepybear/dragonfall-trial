import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
mkdirSync('tests/.contact',{recursive:true})
const hero=Math.max(0,Math.min(3,Number(process.argv.find(arg=>arg.startsWith('--hero='))?.slice(7)??2))),suffix=hero===2?'':'-hero'+hero
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--disable-dev-shm-usage','--no-first-run']})
const context=await browser.newContext({viewport:{width:768,height:1024},deviceScaleFactor:1,hasTouch:true,isMobile:true})
const page=await context.newPage(),errors=[]
page.on('pageerror',error=>errors.push(error.message))
page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
const canvas=page.locator('#studio'),read=async()=>JSON.parse(await canvas.getAttribute('data-contact'))
try{
  await page.goto('http://127.0.0.1:8077/cast.html?hero='+hero+'#motion',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('#studio:not([hidden])',{timeout:120000})
  await page.locator('#zoom').tap()
  await page.waitForFunction(()=>!!document.querySelector('#studio')?.dataset.contact)
  const rect=await canvas.evaluate(c=>{const r=c.getBoundingClientRect();return{left:r.left,top:r.top,width:r.width,height:r.height}})
  let target=null
  for(let iy=0;iy<8&&!target;iy++)for(let ix=0;ix<9&&!target;ix++){
    const x=rect.left+rect.width*(.22+.56*ix/8),y=rect.top+rect.height*(.10+.75*iy/7)
    await page.touchscreen.tap(x,y)
    const state=await read();if(state.taps>0)target={x,y}
  }
  if(!target)throw Error('No touch hit area on the actual model')
  await page.waitForTimeout(90)
  await canvas.screenshot({path:'tests/.contact/mobile'+suffix+'-tap.png'})
  const tapped=await read(),cdp=await context.newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...target,id:1}]})
  await page.waitForTimeout(850)
  const holding=await read();await canvas.screenshot({path:'tests/.contact/mobile'+suffix+'-hold.png'})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const held=await read()
  const start={x:target.x,y:target.y}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...start,id:2}]})
  for(let i=1;i<=9;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+i*6,y:start.y+Math.sin(i)*3,id:2}]});await page.waitForTimeout(40)}
  const patting=await read();await canvas.screenshot({path:'tests/.contact/mobile'+suffix+'-pat.png'})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const patted=await read(),result={target,tapped,holding,held,patting,patted,errors}
  writeFileSync('tests/.contact/mobile'+suffix+'-result.json',JSON.stringify(result,null,2))
  console.log(JSON.stringify(result))
  if(!(patted.taps>=1&&held.holds>=1&&patted.pats>=1)||errors.length)process.exitCode=1
}finally{await browser.close()}
