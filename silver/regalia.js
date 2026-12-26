// Silk-and-bronze HUD. The existing buttons remain the only interactive elements.
const byId=id=>document.getElementById(id)
const paths={
  atlas:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16 M5 12l2-2m4 1 2 1m4-1 2-3',
  smith:'M3 5l5-3 7 5 2-1 4 4-4 4-3-3-2 1-7 9-3-3 8-8z M9 9l4 3',
  lock:'M15 4a8.6 8.6 0 0 1 5 5m0 6a8.6 8.6 0 0 1-5 5m-6 0a8.6 8.6 0 0 1-5-5M4 9a8.6 8.6 0 0 1 5-5 M12 1v5m0 12v5M1 12h5m12 0h5M12 8l3 4-3 4-3-4z',
  sound:'M3 9h4l5-5v16l-5-5H3z M15 8q4 4 0 8 M18 5q7 7 0 14',
  silent:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  pause:'M3 6h18M6 12h12M3 18h18',
  codex:'M12 6q-4-4-10-2v15q6-2 10 2 4-4 10-2V4q-5-2-10 2v15'
}
function icon(path){
  return 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path stroke="white" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round" d="'+path+'"/></svg>')+'")'
}
export function mountRegalia(game,settings){
  const root=byId('hud'),portrait=byId('crest46'),compass=byId('bearing46')
  if(!root||!portrait||!compass)return
  root.classList.toggle('quiet46',settings.hints===false)
  const refresh=button=>{
    const name=button.id||button.dataset.hud
    const key=['audio','sound'].includes(name)?(game.sfx.muted?'silent':'sound'):name
    const label=button.textContent.trim()
    if(button.dataset.tip===label&&button.dataset.icon===key)return
    button.dataset.tip=label
    button.dataset.icon=key
    button.setAttribute('aria-label',label)
    button.style.setProperty('--glyph',icon(paths[key]))
    if(name==='lock')button.setAttribute('aria-pressed',String(!!game.autoLock))
  }
  const menu=byId('hud-btns')
  for(const button of menu.children)refresh(button)
  new MutationObserver(records=>{
    for(const {target,addedNodes} of records){
      if(target===menu){for(const b of addedNodes)if(b.tagName==='BUTTON')refresh(b)}
      else if(target.parentElement===menu)refresh(target)
    }
  }).observe(menu,{childList:true,subtree:true})
  function trail(id){
    const layer=byId(id)
    let subject,last=0,wait=0,hold=0,painted=-1
    return (who,dt)=>{
      if(!who){subject=null;return}
      const fraction=Math.min(1,Math.max(0,who.hp/who.maxHp))
      if(subject!==who||fraction>last){hold=fraction;wait=0}
      else if(last>fraction)wait=.15
      wait=Math.max(0,wait-dt)
      if(!wait)hold=Math.max(fraction,hold-dt*.83)
      if(hold!==painted){layer.style.transform='scaleX('+hold+')';painted=hold}
      last=fraction;subject=who
    }
  }
  const life=trail('life46'),enemy=trail('foe46')
  let id
  return (hero,boss,dt,threat,hot)=>{
    if(id!==hero.profile.id){
      id=hero.profile.id
      portrait.src='./art/silver-portraits/g'+id+'.webp'
    }
    root.classList.toggle('engaged46',!!game.waveActive)
    root.classList.toggle('danger46',hero.hp/hero.maxHp<.27)
    root.classList.toggle('tired46',hero.sta<14)
    life(hero,dt);enemy(boss,dt)
    compass.hidden=!threat
    if(threat){
      const dx=threat.e.x-hero.x,dz=threat.e.z-hero.z
      const c=Math.cos(game.camYaw),s=Math.sin(game.camYaw)
      compass.style.transform='rotate('+Math.atan2(c*dx-s*dz,-s*dx-c*dz)+'rad)'
      compass.classList.toggle('gold',!!hot)
    }
  }
}
