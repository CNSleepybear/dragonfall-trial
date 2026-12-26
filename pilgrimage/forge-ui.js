import { SILVER_ROSTER as heroes } from '../silver/roster.js'
import {
  normalizeForge, statsFor, forgeAction, getSet, itemName, linesFor, wearers, refund,
  nodeState, salvageValue, FAMILIES, TREES, PATHS, BAG_LIMIT, NODE_LIMIT, SLOTS, TIERS, qualityColor
} from './forge.js'

// All displayed strings come from the local catalog or from normalized numbers.
const paths={
  close:'M5 5l14 14M19 5L5 19',
  sand:'M12 1l5 6-5 9-5-9zM7 7h10M12 1v15M5 10l-3 5 10 7 10-7-3-5M2 15l10 3 10-3',
  anvil:'M2 9h20l-4 4H7zM10 13v4l-4 3h14l-4-3v-4M11 16h4M12 1v6M4 2l4 4M20 2l-4 4',
  jewel:'M12 1l9 11-9 11-9-11zM12 7l3 5-3 5-3-5z',
  sword:'M4 20l5-5m-4-4 8 8m-5-5L18 3l3-1-1 5L10 16M3 18l3 3',
  guard:'M12 2l9 4v5q0 6-9 11-9-5-9-11V6zM12 2v20M3 8l9 5 9-5',
  burst:'M12 1l2 7 6-4-4 6 7 2-7 2 4 6-6-4-2 7-2-7-6 4 4-6-7-2 7-2-4-6 6 4z',
  crown:'M2 6l5 5 5-8 5 8 5-5-3 11H5zM5 20h14M12 10v4',
  clock:'M12 5a8 8 0 1 1-.1 0M9 2h6M12 5V2M18 7l2-2M12 8v5l4 2',
  moon:'M18 3A10 10 0 1 0 21 17 10 10 0 0 1 18 3zM4 4l5 5M9 4L4 9',
  rose:'M12 6Q16 0 20 4T18 12Q24 16 20 20T12 18Q8 24 4 20T6 12Q0 8 4 4T12 6zM12 7l4 5-4 5-4-5z',
  key:'M12 12a5 5 0 1 1 .1 0L12 22M12 17h4M12 21h4M10 7h4M12 5v4',
  gear:'M12 4a8 8 0 1 0 .1 0M12 9a3 3 0 1 0 .1 0M12 4V1M12 23v-3M4 12H1M23 12h-3M6 6L4 4M18 18l2 2M6 18l-2 2M18 6l2-2',
  ring:'M8 7a8 8 0 1 0 8 0M6 4l3-2h6l3 2-6 6zM10 10a5 5 0 1 0 4 0',
  check:'M3 12l6 6L21 5'
}
const icon=id=>`<svg class="fg-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`
const tab=(action,i,label,on,extra='')=>`<button data-fg="${action}" data-v="${i}" aria-pressed="${on}" ${extra}>${label}</button>`
const btn=(action,label,disabled=false,cls='')=>`<button data-fg="${action}" ${disabled?'disabled':''} class="${cls}">${label}</button>`
const mini=s=>linesFor(s).map(r=>r.label+' '+r.text).join(' · ')
const lines=s=>`<div class="fg-lines">${linesFor(s).map(x=>`<div><span>${x.label}</span><b class="${x.value<0?'fg-loss':''}">${x.text}</b></div>`).join('')}</div>`
const gIcon=i=>icon(['sword','jewel','ring'][i])
const listed=(f,item)=>wearers(f,item.id).map(h=>heroes[h].name).join('、')
const glyph=(h,n)=>[['clock','key','rose','gear','moon'][h],'guard','sword','jewel','burst','crown','crown'][n]
const actionPair=(text,confirm)=>`<div class="fg-confirm"><span>${text}</span>${btn('cancel','取消')}${btn('confirm',confirm,false,'fg-loss')}</div>`
const slotCount=(f,h,family)=>f.bag.filter(i=>i.family===family&&f.builds[h].slots.includes(i.id)).length
function companion(f,h){
  const hero=heroes[h],stats=statsFor({forge:f},h)
  return `<div class="fg-hero">
    <div class="fg-faces">${heroes.map((x,i)=>tab('hero',i,`<img src="./art/silver-portraits/g${i+1}.webp" alt="${x.name}">`,h===i,`title="${x.name}"`)).join('')}</div>
    <div class="fg-figure" aria-hidden="true"><div style="background-image:url('./art/silver-turntables/g${h+1}.webp')"></div></div>
    <div class="fg-id"><strong>${hero.name}</strong><span>${hero.weaponName}</span></div>
    <div class="fg-tally"><div class="fg-rule">兵装总加成</div>
      ${linesFor(stats).length?lines(stats):'<small>习得新招式或穿戴装备后生效</small>'}
      ${stats.awaken?`<b>奥义 · ${TREES[h][5].name}</b>`:''}
    </div></div>`
}
// Coordinates use one percent-space for both the paths and their focusable nodes.
const points=[[50,82],[32,61],[68,61],[24,38],[76,38],[32,14],[68,14]]
const orbit=`<svg class="fg-orbit" aria-hidden="true" viewBox="-100 -100 200 200">
  <circle r="97"/><circle r="95" stroke-width="2" stroke-dasharray=".3 2.2"/><circle r="87" />
  <circle r="81" stroke-dasharray=".6 3.2"/><circle r="50"/><circle r="48"/>
  <path d="M0 -86L75 43H-75ZM0 86L-75 -43H75Z M-86 0H86M0 -86V86" />
  ${Array.from({length:12},(_,i)=>`<path d="M0 -91l3 7-3 7-3-7Z" transform="rotate(${i*30})"/>`).join('')}
  </svg>`
function school(f,h,pick,confirm){
  const tree=TREES[h],b=f.builds[h],node=tree[pick],reason=nodeState(f,h,pick)
  const learned=i=>b.nodes.includes(i)
  const links=tree.map(({parent},i)=>{
    if(parent===-1)return ''
    const [x,y]=points[i],[a,z]=points[parent]
    return `<path d="M${x} ${y}L${a} ${z}" class="${learned(i)?'lit':learned(parent)?'open':''}"/>`
  }).join('')
  const menu=tree.map((n,i)=>{
    const [x,y]=points[i]
    const active=learned(i),available=!nodeState(f,h,i)
    const state=active?'lit':available?'open':''
    const name=`<span class="fg-rune">${icon(glyph(h,i))}${active?`<i>${icon('check')}</i>`:''}</span><span>${n.name}</span>`
    return tab('node',i,name,i===pick,`class="${state}" style="left:${x}%;top:${y}%" aria-label="${n.name} · ${active?'已习得':n.cost+' 锻砂'}"`)
  }).join('')
  const desc=pick===0?'武器初式':PATHS[h][(pick+1)%2]+'流 · '+(node.cap?'奥义':pick>=3?'进阶':'入门')
  const cap=b.nodes.find(id=>id>=5)
  const back=refund(f,h)
  return `<div class="fg-school">
    <div class="fg-tree">${orbit}<svg class="fg-links" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${links}</svg>${menu}</div>
    <div class="fg-gauge">习得 ${b.nodes.length} / ${NODE_LIMIT} 式　·　${cap!=null?'奥义「'+tree[cap].name+'」':'两门奥义择一'}</div>
  </div>
  <div class="fg-detail">
    <div class="fg-reading"><div class="fg-over">${desc}</div>
    <strong>${node.name}</strong>
    ${node.desc?`<p>${node.desc}</p>`:''}
    ${lines(node.stats)}
    <small>${pick===0?'解锁后可沿两路修习招式。':node.cap?'重修可更换奥义，返还全部锻砂。':'进阶通往「'+tree[5+(pick+1)%2].name+'」。'}</small>
    </div>
    <div class="fg-buttons">
    ${confirm?actionPair('清除'+heroes[h].name+'的招式，返还 '+back+' 锻砂？','确认重修'):`
      <div class="fg-price"><span>${reason||'习得消耗'}</span><b>${icon('sand')} ${node.cost}</b></div>
      ${btn('learn',learned(pick)?'已习得':'习得招式',!!reason,'fg-main')}
      ${btn('reset','重修'+(back?' · 返还 '+back+' 锻砂':''),!back)}`}
    </div>
  </div>`
}
function comparison(f,h,item,active){
  const oldStats=statsFor({forge:f},h),next={forge:f}
  forgeAction(next,h,'equip',item.id)
  const after=statsFor(next,h)
  const diff=Object.fromEntries(Object.keys(oldStats).map(k=>[k,after[k]-oldStats[k]]))
  const beforeSet=getSet(f,h),afterSet=getSet(next.forge,h)
  return `<div class="fg-rule">${active?'卸下':'穿戴'}后的总变化</div>
    ${linesFor(diff).length?lines(diff):'<small>加成相同</small>'}
    ${beforeSet===afterSet?'':`<small>${beforeSet>=0?'失去「'+FAMILIES[beforeSet].name+'」':''}${afterSet>=0?'激活「'+FAMILIES[afterSet].name+'」':''}</small>`}`
}
function itemDetail(f,h,item,confirm){
  if(!item)return '<div class="fg-detail"><p>探索宝箱或挑战精英可获得装备。</p></div>'
  const family=FAMILIES[item.family],held=listed(f,item),worn=f.bag.find(i=>i.id===f.builds[h].slots[item.slot])
  const active=worn===item,particles=salvageValue(item)
  return `<div class="fg-detail"><div class="fg-reading">
    <div class="fg-over">${TIERS[item.tier]} · ${SLOTS[item.slot]}　${active?'已穿戴':''}</div>
    <strong style="color:${qualityColor[item.tier]}">${itemName(item)}</strong>${lines(item.bonus)}
    <p class="fg-set"><b style="color:${family.ink}">${family.name} · ${slotCount(f,h,item.family)} / 2</b>　精英「${family.hint}」掉落<br>${mini(family.bonus)}</p>
    ${worn&&!active?`<small>将替换「${itemName(worn)}」</small>`:''}
    ${comparison(f,h,item,active)}
    ${held?`<small>${held} 正在使用，全部卸下后可熔解。</small>`:''}
  </div>
  <div class="fg-buttons">
    ${confirm?actionPair('熔解后无法找回，获得 '+particles+' 锻砂？','确认熔解'):`
      ${btn('equip',active?'卸下':worn?'替换装备':'穿戴',false,'fg-main')}
      ${btn('salvage','熔解 · '+particles+' 锻砂',!!held)}
    `}
  </div></div>`
}
function pack(f,h,items,item,filter,confirm){
  const slots=f.builds[h].slots
  const count=f.bag.length
  return `<div class="fg-pack">
    <div class="fg-worn">${slots.map((id,i)=>{
      const obj=f.bag.find(o=>o.id===id)
      return tab('worn',i,`${gIcon(i)}<span>${SLOTS[i]}<b style="color:${obj?qualityColor[obj.tier]:'inherit'}">${obj?itemName(obj):'未穿戴'}</b></span>`,!!obj&&obj===item)
    }).join('')}</div>
    <div class="fg-filters">${['全部',...SLOTS].map((v,i)=>tab('filter',i-1,v,i-1===filter)).join('')}<small>${count} / ${BAG_LIMIT}</small></div>
    <div class="fg-items">${items.map(obj=>{
      const who=slots.includes(obj.id)?'已穿戴':wearers(f,obj.id).length?'共用中':''
      return tab('item',obj.id,`${gIcon(obj.slot)}<span><b>${TIERS[obj.tier]}　${itemName(obj)}</b>　${who}<small>${mini(obj.bonus)}</small></span>`,obj===item,`style="--grade:${qualityColor[obj.tier]}"`)
    }).join('')||'<p>暂无此类装备</p>'}</div>
    <small class="${count===BAG_LIMIT?'fg-loss':''}">同行者可共用装备，行囊满后新掉落自动熔解。</small>
  </div>${itemDetail(f,h,item,confirm)}`
}

// The field and the camp both suspend their controllers while the modal owns focus.
// Sample edges, then close on B release so the same press cannot trigger a dodge.
function padNavigation(dialog){
  if(!navigator.getGamepads)return
  let before,bHeld=false
  const timer=setInterval(()=>{
    if(!dialog.open||!dialog.isConnected){clearInterval(timer);return}
    let pad
    try{pad=Array.from(navigator.getGamepads()).find(p=>p?.connected)}catch{clearInterval(timer);return}
    if(!pad||document.hidden){before=null;bHeld=false;return}
    const keys=pad.buttons.map(v=>v.pressed)
    keys[12]||=pad.axes[1]<-.6;keys[13]||=pad.axes[1]>.6
    keys[14]||=pad.axes[0]<-.6;keys[15]||=pad.axes[0]>.6
    const old=before
    before=keys
    if(!old)return
    const key=[1,0,2,4,5,12,13,14,15].find(i=>keys[i]&&!old[i])
    const press=key=>document.activeElement?.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
    if(bHeld&&!keys[1]){bHeld=false;press('Escape');return}
    if(key==null)return
    if(key===1){bHeld=true;return}
    dialog.classList.add('fg-pad')
    if(key===0){document.activeElement?.closest('button')?.click();return}
    if(key===2){dialog.querySelector('button.fg-main:not(:disabled)')?.click();return}
    if(key===4||key===5){dialog.querySelector('[data-fg=page][aria-pressed=false]').click();return}
    if(key===12||key===13){press(key===12?'ArrowUp':'ArrowDown');return}
    const buttons=[...dialog.querySelectorAll('button:not(:disabled)')]
    const n=buttons.indexOf(document.activeElement)
    const target=buttons[(n+(key===14?-1:1)+buttons.length)%buttons.length]
    target.focus({preventScroll:true})
    target.scrollIntoView({block:'nearest'})
  },55)
  dialog.addEventListener('close',()=>clearInterval(timer),{once:true})
  dialog.addEventListener('pointerdown',()=>dialog.classList.remove('fg-pad'))
}

export function openForge({hero=0,read,write,close}){
  const existing=document.getElementById('df-forge')
  if(existing?.open)return existing
  existing?.remove()
  const dialog=document.createElement('dialog')
  dialog.id='df-forge'
  dialog.setAttribute('aria-label','铸器坊')
  let h=Number.isInteger(hero)&&heroes[hero]?hero:0,page=0,pick=0,selected=0,filter=-1,pending='',scroll=0
  document.body.append(dialog)
  function draw(message='',target='',v){
    const f=normalizeForge(read()?.forge),who=heroes[h]
    const items=f.bag.filter(i=>filter<0||filter===i.slot).reverse()
    const item=items.find(i=>i.id===selected)||items[0]
    selected=item?.id||0
    dialog.style.setProperty('--tone',who.accent)
    dialog.style.setProperty('--tint',who.color)
    dialog.innerHTML=`<div class="fg-bar">
      <strong>${icon('anvil')} 铸器坊</strong>
      ${tab('page',0,'武器技能树',!page)}${tab('page',1,'词条装备',!!page)}
      <b>${icon('sand')} 锻砂　${f.dust}</b>
      <button data-fg="close" aria-label="关闭铸器坊" title="关闭（Esc）">${icon('close')}</button>
    </div>
    <div class="fg-body">${companion(f,h)}${page?pack(f,h,items,item,filter,pending):school(f,h,pick,pending)}</div>
    <div class="fg-foot"><span role="status" aria-live="polite" class="${message?'fg-feedback':''}">${message||(page?'精英必掉秘银或辉金装备，隐藏首领必掉辉金装备。':'寻访线索、开启宝箱、挑战精英或熔解装备可获锻砂。')}</span><small>方向键 选择　·　Tab 切换　·　Esc 返回</small><small class="fg-pad-help">十字键 选择　·　A 确认　·　B 返回　·　肩键 切页</small></div>`
    for(const el of dialog.querySelectorAll('[data-fg=node][aria-pressed=false],[data-fg=item][aria-pressed=false]'))el.tabIndex=-1
    const list=dialog.querySelector('.fg-items')
    if(list)list.scrollTop=scroll
    const el=dialog.querySelector(`[data-fg="${target}"]`+(v==null?'':`[data-v="${v}"]`))
    const focus=el&&!el.disabled?el:dialog.querySelector('[data-fg="'+(page?'item':'node')+'"][aria-pressed=true]')||dialog.querySelector('[data-fg=page][aria-pressed=true]')
    focus.focus({preventScroll:true})
    if(focus.dataset.fg==='item')focus.scrollIntoView({block:'nearest'})
  }
  function choose(el){
    let action=el.dataset.fg,v=Number(el.dataset.v)
    if(action==='close'){dialog.close();return}
    scroll=dialog.querySelector('.fg-items')?.scrollTop||0
    if(action==='confirm')action=pending
    else if(action==='reset'||action==='salvage'){
      pending=action;draw('','cancel');return
    }
    pending=''
    if(action==='hero'){h=v;pick=0}
    else if(action==='page'){page=v}
    else if(action==='node')pick=v
    else if(action==='item')selected=v
    else if(action==='filter'||action==='worn'){
      filter=v;selected=action==='worn'?normalizeForge(read().forge).builds[h].slots[v]:0;scroll=0
    }else if(action!=='cancel'){
      // Work on a fresh copy. A blocked localStorage write must not affect the live hero.
      const d={...read()}
      const result=forgeAction(d,h,action,page?selected:pick)
      let msg=result.message
      if(result.ok){
        let saved=false
        try{saved=write(d)}catch{}
        if(!saved)msg='未能保存，改动未生效。请检查本地存储。'
      }
      draw(msg);return
    }
    draw('',action,v)
  }
  dialog.addEventListener('click',e=>{
    e.stopPropagation()
    const el=e.target.closest('button[data-fg]')
    if(el&&!el.disabled)choose(el)
  })
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation()
    const key=e.key
    if(key==='Escape'){e.preventDefault();if(pending){pending='';draw()}else dialog.close();return}
    if(!key.startsWith('Arrow'))return
    e.preventDefault()
    const button=e.target.closest('button[data-fg]')
    const kind=button?.dataset.fg
    if(kind==='node'){
      const i=Number(button.dataset.v)
      const next=key==='ArrowUp'?(i?Math.min(i+2,i%2?5:6):1):key==='ArrowDown'?Math.max(0,i-2):
        key==='ArrowRight'?(i?i+i%2:2):(i?i-1+i%2:1)
      pick=next;pending=''
      draw('','node',pick)
    }else{
      const group=[...dialog.querySelectorAll(`button[data-fg="${kind}"]:not(:disabled)`)]
      const row=group.length>1?group:[...dialog.querySelectorAll('button:not(:disabled)')]
      const delta=key==='ArrowUp'||key==='ArrowLeft'?-1:1
      const next=row[(row.indexOf(button)+row.length+delta)%row.length]
      if(group.length>1&&kind!=='worn')choose(next)
      else next?.focus()
    }
  })
  dialog.addEventListener('keyup',e=>e.stopPropagation())
  dialog.addEventListener('close',()=>{dialog.remove();close?.()},{once:true})
  draw()
  dialog.showModal()
  dialog.querySelector('[data-fg=node][aria-pressed=true]').focus({preventScroll:true})
  padNavigation(dialog)
  return dialog
}
