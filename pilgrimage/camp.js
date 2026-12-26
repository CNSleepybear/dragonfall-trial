// One map, three destinations. Save changes are handled by gate.js, never in the UI.
const $ = id => document.getElementById(id)
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const symbols = {
  ash: 'M13 1C15 9 5 9 6 15C4 14 4 12 4 12C0 27 26 26 20 10L17 13Q18 6 13 1ZM12 13Q18 20 12 22Q7 20 12 13Z',
  relic: 'M12 1L21 10 12 23 3 10ZM3 10H21M12 1L8 10 12 23 16 10Z',
  book: 'M12 7Q7 3 2 5V19Q7 17 12 21Q17 17 22 19V5Q17 3 12 7V21M5 9L9 10M5 12L9 13M19 9L15 10M19 12L15 13',
  daily:'M12 1L14 9 21 12 14 15 12 23 10 15 3 12 10 9ZM7 4Q-1 12 7 20M17 4Q25 12 17 20',
  home:'M10 4L2 12 10 20M2 12H22',
  bell:'M10 6C8 1 16 1 14 6M4 17C9 12 4 6 12 6C20 6 15 12 20 17ZM7 14H17M12 9V12M10 19Q12 23 14 19M5 5L3 8M19 5L21 8',
  gate:'M1 4Q12 7 23 4L21 7Q12 9 3 7ZM3 11H21M7 8L6 21M17 8L18 21M5 21H8M16 21H19M12 8V11M7 12Q12 16 17 12M12 14V17',
  star:'M14 2A10 10 0 1 0 22 16A10 10 0 0 1 14 2ZM17 4L18 8 22 9 18 10 17 14 16 10 12 9 16 8ZM4 13Q0 22 18 12',
  road:'M3 7L9 3 15 7 21 3V17L15 21 9 17 3 21ZM9 3V17M15 7V21',
  sword:'M4 20L8 16M3 12L12 21M7 14L17 3 22 2 21 7 10 17M12 12L21 3',
  flame:'M4 6H20L12 3ZM6 6L8 18H16L18 6M6 18H18M12 18V22M9 18V20M15 18V20M12 2V3M12 9L10 13 12 15 14 13Z',
  end:'M2 12H22M14 6L22 12 14 18M7 9L10 12 7 15',
  lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
  close:'M5 5L19 19M5 19L19 5',
  check:'M4 12L10 18 21 5',
  info:'M2 12A10 10 0 1 0 22 12A10 10 0 1 0 2 12M12 7V8M12 11V17'
}
const icon = k => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${symbols[k]}"/></svg>`
const sigils=['bell','gate','star'], modes=['road','sword','flame'], levels=['壹','贰','叁','肆','伍']
const b=(type,body,i=null,extra='')=>`<button type="button" data-act="${type}"${i===null?'':` data-index="${i}"`} ${extra}>${body}</button>`
const press=v=>`aria-pressed="${v}"`
const pct=(x,y)=>`<span class="meter"><i style="width:${100*Math.min(1,x/y)}%"></i></span>`
const clock=t=> [Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t)%60].map(v=>('0'+v).slice(-2)).join(':')
const stamp = on => on ? icon('check') : ''
let m, dispatch, view='', source, alarm, deadline, wired=false
function fill(node,html) {
  if(node._markup===html)return
  node.innerHTML=html
  node._markup=html
}
function drawMap(){
  const z=m.zones[m.zone], h=m.heroes[m.hero], d=m.daily, today=d.zone===m.zone&&d.mode===m.mode
  const lost=m.lost, week=m.weekly
  const active=m.relics.filter(r=>r.equipped)
  $('camp').dataset.zone=m.zone
  fill($('camp-nav'),`
    <div class="title"><img src="./art/crest.svg" alt=""><div><h1>长夜巡礼</h1><small>龙城 · 逆月</small></div></div>
    <nav>
    ${b('wild',icon('gate')+'烬潮原')}
    ${b('forge',icon('sword')+'锻造')}
    ${b('orders',icon('daily')+'巡令'+(d.done?'':'<em></em>'))}
    ${b('gear',icon('relic')+'遗物')}
    ${b('lore',icon('book')+'残章')}
    </nav>
    <div class="purse" title="已入库的余烬">${icon('ash')}<span>余烬</span><b>${m.ash}</b></div>
    ${b('home',icon('home')+'<span>归城</span>',null,'aria-label="返回龙城"')}
  `)
  fill($('routes'),m.zones.map((zone,i)=>b('zone',`
    <span class="seal"><i></i>${icon(sigils[i])}</span>
    <strong>${esc(zone.name)}</strong>
    <small>${d.zone===i?(d.done?'今日已成':'今日巡令'):week.zones.includes(i)?'本周已破':''}</small>
    ${lost?.zone===i?'<span class="lost-mark">'+icon('ash')+'魂火</span>':''}
  `,i,press(i===m.zone))).join(''))
  fill($('pilgrim'),`
    <div class="party">
      <div class="faces">${m.heroes.map((p,i)=>b('hero',`<img src="./art/silver-portraits/g${i+1}.webp" alt="${esc(p.name)}">`,i,`${press(m.hero===i)} title="${esc(p.name)} · ${esc(p.role)}"`)).join('')}</div>
      ${b('guide',`<span><strong>${esc(h.name)}</strong> <span class="role">${esc(h.role)}</span> ${icon('info')}</span><small>${esc(h.skill)} · ${h.wins>=3?'生命 +8':`历练 ${h.wins}/3`}</small>`)}
    </div>
    <div class="tasks">
      ${b('daily',icon('daily')+`今日 · ${esc(m.zones[d.zone].name)} ${esc(m.modes[d.mode].name)}　${d.done?'已领':`+${d.reward}`+icon('ash')}`)}
      ${b('orders',`每周巡境　${week.wins} / 3 ${pct(week.wins,3)}`)}
      ${b('hunt',icon('sword')+'连狩')}
    </div>
  `)
  fill($('brief'),`
    <div class="letter">
      <div class="eyeline"><span>第${levels[m.zone]}境</span><i></i>${b('region','首领情报 '+icon('info'))}</div>
      <h2>${esc(z.name)}</h2>
      <p class="desc">${esc(z.desc)}</p>
      <div class="omen"><div>${icon(sigils[m.zone])}<span><b>${esc(z.contract)}</b>　${esc(z.condition)}</span></div>
        ${today?`<div>${icon('daily')}<span><b>今日 · ${esc(d.modifier)}</b>　${esc(d.tip)}</span></div>`:''}
      </div>
      <div class="tabs" role="group" aria-label="选择玩法">${m.modes.map((x,i)=>b('mode',icon(modes[i])+esc(x.name),i,press(m.mode===i)+(m.zone===d.zone&&i===d.mode&&!d.done?' data-daily title="今日巡令指定玩法"':''))).join('')}</div>
      <p class="target">${esc(m.modes[m.mode].desc)}</p>
      <div class="depth"><span>夜深</span>${levels.map((level,i)=>b('depth',i<m.maxDepth?level:icon('lock'),i+1,`${press(i+1===m.depth)} ${i>=m.maxDepth?'disabled':''} title="${i>=m.maxDepth?'通关此境提升难度':'第'+level+'重'}" aria-label="第${level}重"`)).join('')}</div>
      ${b('gear',`<span>${icon('relic')} ${active.length?active.map(r=>esc(r.name)).join(' · '):'选择遗物'}</span><span>${active.length} / 2　›</span>`)}
      ${lost?b('recovery',`${icon('ash')} ${esc(m.zones[lost.zone].name)} · 待寻回 ${lost.amount} 余烬 ${icon('info')}`):''}
      ${m.resume?b('resume',`续行 · ${esc(m.resume.label)} ${icon('end')}`,null,'title="'+esc(m.resume.desc)+'"'):''}
      ${b('start',`<span>${m.resume?'重新出发':'踏入'+esc(z.name)}</span>${icon('end')}`)}
      <div class="hint">${m.volatile?'存储不可用，进度可能遗失':m.resume?'重新出发将替换未完成的巡礼':'选择地点、角色与玩法，即可出发'}</div>
    </div>`)
}
function ledgerContent(){
  const d=m.daily, w=m.weekly, z=m.zones[m.zone], h=m.heroes[m.hero]
  const [title,body]=({
    orders:()=>['巡令',`
      <div class="orders-top">${esc(m.day)}　<small>距巡令更替 <time>${clock(m.countdown)}</time></small></div>
      <article>
        <h3>${icon('daily')}今日 · ${esc(m.zones[d.zone].name)} · ${esc(m.modes[d.mode].name)}</h3>
        <p><b>${esc(d.modifier)}</b>　${esc(d.tip)}</p><p>今日在指定地区完成指定玩法，额外获得 ${d.reward} 余烬。每日北京时间 04:00 更替。</p>
        ${b('daily',d.done?'已领取 · 再度前往':'选中今日巡令 '+icon('end'))}
      </article>
      <article><h3>${icon('road')} 本周 · 巡行三境　${w.wins} / 3</h3>
        <p>本周在三个地区各完成一次任意玩法，自动获得 ${w.reward} 余烬。</p>
        <div class="triad">${m.zones.map((r,i)=>b('zone',stamp(w.zones.includes(i))+esc(r.name),i)).join('')}</div>
      </article>
      <article><h3>${icon('sword')}残月连狩　·　${m.chain.done?'本周已破':'周首胜 +90'}</h3>
        <p>${m.chain.zones.map(i=>esc(m.zones[i].name)).join(' → ')}。以${esc(h.name)}独战三位首领，夜深二至四重。生命、药瓶和返魂结继承。途中可消耗随身余烬换补给或强化，仅在终点结算。</p>
        <p>连狩战绩单独记录。通关 ${m.chain.wins} 次　最快 ${m.chain.best}</p>
        ${b('chain',m.volatile?'连狩需要本地存储':'踏入连狩 '+icon('end'),null,m.volatile?'disabled':'')}</article>
      ${m.resume?`<article><h3>${esc(m.resume.label)}</h3><p>${esc(m.resume.desc)}</p>${b('resume','继续巡礼 '+icon('end'))}</article>`:''}
    `],
    gear:()=>['遗物',`
      <div class="orders-top"><span>${icon('ash')} ${m.ash} 余烬</span><small>已佩戴 ${m.relics.filter(r=>r.equipped).length} / 2</small></div>
      <p>消耗余烬解锁遗物。点选已持有的遗物即可佩戴或卸下。</p>
      <div class="relic-list">${m.relics.map((r,i)=>b('relic',`
          ${icon(r.equipped?'check':'relic')}<span><strong>${esc(r.name)}</strong><small>${esc(r.desc)}</small></span>
          <span>${r.equipped?'已佩戴':r.owned?'佩戴':'解锁 · '+r.cost}</span>`,i,`${press(r.equipped)} ${!r.owned&&r.cost>m.ash?'disabled':''}`)).join('')}</div>
    `],
    lore:()=>['巡礼残章',`
      <p>每个地区的三种玩法，各藏有一篇残章。初次通关即收录。</p>
      ${m.zones.map((r,i)=>`<article><h3>${icon(sigils[i])}${esc(r.name)} <small>${r.lore.filter(Boolean).length} / 3</small></h3>${r.lore.map((s,j)=>`<p class="${s?'':'muted'}"><b>${esc(m.modes[j].name)}</b>　${esc(s||'尚未寻获')}</p>`).join('')}</article>`).join('')}
    `],
    region:()=>[z.name,`<article><h3>${icon('sword')}${esc(z.boss)}</h3><p>${esc(z.tip)}</p><p>通关 ${z.clears} 次　最佳 ${esc(z.best)}</p></article>
      <article><h3>${icon('star')}夜深 · 第${levels[m.depth-1]}重</h3><p>在本境最高已开放难度通关任意玩法，即可解锁更深一重，最多五重。夜越深，敌人生命和伤害越高，带回的余烬也越多。</p></article>
      ${b('recovery','魂火寻回 '+icon('end'))}`],
    guide:()=>['出战角色',`<div class="portrait"><img src="./art/silver-portraits/g${m.hero+1}.webp" alt=""><div><h3>${esc(h.name)}</h3><p>${esc(h.role)} · ${esc(h.skill)}</p>
        <p>获胜 ${h.wins} 次　${h.wins>=3?'已获得生命 +8':'三胜后永久增加 8 点生命'}</p></div></div>
      <article><h3>${icon('sword')}战斗</h3><p>WASD 移动，Shift 疾跑，拖动鼠标调整视角。Tab 锁定，J 轻击，K 重击，X 跳跃，空格闪避，F 弹反，Q 战技，R 饮药，E 互动。两次轻击命中同一目标后接重击，触发折月。敌人破韧时，贴近按 E 断契，处决只会命中该名敌人。</p></article>
      <article><h3>${icon('road')}选择行程</h3>${m.modes.map(x=>`<p><b>${esc(x.name)}</b>　${esc(x.desc)}</p>`).join('')}</article>`],
    recovery:()=>['魂火寻回',`<article><h3>${icon('ash')}${m.lost?`遗落在${esc(m.zones[m.lost.zone].name)}的 ${m.lost.amount} 余烬`:'尚无遗落的余烬'}</h3>
        <p>倒下后，下次进入同一地区，靠近青色魂火按 E 拾回余烬。寻回的余烬直接入库。再次倒下将让旧魂火消失。</p>
        ${m.lost?b('zone','选中'+esc(m.zones[m.lost.zone].name)+icon('end'),m.lost.zone):''}</article>`]
  })[view]()
  const ledger=$('ledger')
  const y=ledger.scrollTop
  fill(ledger,`<header><h2 id="ledger-title">${esc(title)}</h2>${b('close',icon('close'),null,'aria-label="关闭"')}</header><div class="pages">${body}</div><div role="status" class="feedback">${esc(m.message)}</div>`)
  if(!ledger.open)ledger.showModal()
  ledger.scrollTop=y
}
function dismiss(){
  view=''
  m={...m,message:''}
  $('ledger').close()
  if(source)document.querySelector(source)?.focus({preventScroll:true})
}
const query=node=>node?.dataset.act?`#${node.closest('[id]').id} [data-act="${node.dataset.act}"]${node.hasAttribute('data-index')?`[data-index="${node.dataset.index}"]`:''}`:null
// Keep the same spatial menu for controller and keyboard. Never carry a held
// button into another screen, and keep the native dialog as the focus boundary.
function padInput(){
  if(!navigator.getGamepads)return
  let prev, padFocus
  const clear=()=>{padFocus?.classList.remove('pad-focus');padFocus=null}
  window.addEventListener('pointerdown',clear)
  window.addEventListener('keydown',clear)
  const focus=button=>{
    clear()
    if(!button)return
    padFocus=button
    button.focus({preventScroll:true})
    button.classList.add('pad-focus')
    button.scrollIntoView({block:'nearest'})
  }
  const timer=setInterval(()=>{
    if(document.hidden||document.querySelector("#df-forge[open]")){prev=null;return}
    let pad
    try{pad=Array.from(navigator.getGamepads()).find(x=>x?.connected)}catch{clearInterval(timer);return}
    if(!pad){prev=null;return}
    const keys=pad.buttons.map(x=>x.pressed)
    keys[12]||=pad.axes[1]<-.6;keys[13]||=pad.axes[1]>.6
    keys[14]||=pad.axes[0]<-.6;keys[15]||=pad.axes[0]>.6
    const old=prev
    prev=keys
    if(!old)return
    const idx=[1,0,12,13,14,15].find(k=>keys[k]&&!old[k])
    if(idx==null)return
    if(idx===1){
      if(view){dismiss();focus(document.activeElement.closest('button'))}
      else focus(document.querySelector('[data-act="home"]'))
      return
    }
    const scope=view?$('ledger'):$('camp')
    const cur=document.activeElement.closest('button')
    if(!cur||!scope.contains(cur))return focus(scope.querySelector('button[aria-pressed=true],button[data-act=close]'))
    if(idx===0){
      cur.click()
      focus(document.activeElement.closest('button'))
      return
    }
    const center=b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}
    const [x,y]=center(cur)
    let nearest, score=Infinity
    const axis=idx<14?1:0, direction=idx%2?1:-1
    for(const b of scope.querySelectorAll('button:not(:disabled)')){
      if(cur===b||!b.offsetWidth)continue
      const [bx,by]=center(b),dist=[bx-x,by-y]
      const forward=direction*dist[axis]
      if(forward<=1)continue
      const cost=forward+2.2*Math.abs(dist[1-axis])
      if(cost<score){nearest=b;score=cost}
    }
    if(nearest)focus(nearest)
  },48)
}

function wire(){
  padInput()
  wired=true
  $('camp').addEventListener('click',e=>{
    const btn=e.target.closest('[data-act]')
    if(!btn||btn.disabled)return
    const {act,index}=btn.dataset
    if(act==='close')return dismiss()
    if(['hunt','orders','gear','guide','region','lore','recovery'].includes(act)){
      if(!view)source=query(btn)
      view=act==='hunt'?'orders':act
      ledgerContent()
      $('ledger').querySelector('[data-act=close]').focus({preventScroll:true})
      $('ledger').scrollTop=0
      if(act==='hunt')$('ledger').querySelector('[data-act=chain]').scrollIntoView({block:'center'})
      return
    }
    if(view&&act!=='relic')dismiss()
    dispatch(act,index===undefined?undefined:Number(index))
  })
  $('ledger').addEventListener('cancel',e=>{e.preventDefault();dismiss()})
  $('ledger').addEventListener('click',e=>{
    const rect=e.target.getBoundingClientRect()
    if(e.target===$('ledger')&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))dismiss()
  })
  window.addEventListener('keydown',e=>{
    if(document.querySelector("#df-forge[open]")||e.repeat||e.altKey||e.ctrlKey||e.metaKey||view)return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      const group=document.activeElement?.dataset?.act
      const item=['hero','mode'].includes(group)?group:'zone'
      const delta=e.key==='ArrowRight'?1:-1
      const count=item==='hero'?m.heroes.length:m[item+'s'].length
      const from=group===item?Number(document.activeElement.dataset.index):m[item]
      const i=(from+count+delta)%count
      e.preventDefault()
      dispatch(item,i)
      document.querySelector(`[data-act="${item}"][data-index="${i}"]`)?.focus()
    }
    if(e.key==='Enter'&&document.activeElement===document.body)dispatch(m.resume?'resume':'start')
  })
  window.setInterval(()=>{
    const t=$('ledger').querySelector('time')
    if(t)t.textContent=clock(Math.max(0,(deadline-Date.now())/1000))
  },1000)
}
export function renderCamp(model,act){
  m=model
  deadline=Date.now()+m.countdown*1000
  dispatch=act
  if(!wired)wire()
  const prior=query(document.activeElement)
  drawMap()
  if(view)ledgerContent()
  if(prior)document.querySelector(prior)?.focus({preventScroll:true})
  if(!view){
    const tip=$('alert')
    tip.textContent=m.message||''
    clearTimeout(alarm)
    alarm=setTimeout(()=>tip.textContent='',5000)
  }
}
