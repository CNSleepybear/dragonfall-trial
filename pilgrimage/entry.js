// The title and journey list share input/focus management with the pause menu.
const escape = value => String(value).replace(/[&<>"']/g, c=>'&#'+c.charCodeAt(0)+';')
const icons={
  options:'M9 4 10 1h4l1 3 3 1 3 0 2 4-2 2v3l2 2-2 4-4-1-2 1-1 3h-4l-1-3-3-1-3 1-2-4 2-2v-3L1 9l2-4 3 0Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  guide:'M2 4Q8 3 12 6Q16 3 22 4V20Q16 19 12 22Q8 19 2 20Z M12 6V22 M5 8l4 1 M5 12l4 1 M15 9l4-1 M15 13l4-1'
}
const gem='<svg viewBox="0 0 48 32" aria-hidden="true"><path d="M1 16H47M15 16l13-12 13 12-13 12zM22 16l6-6 6 6-6 6z" fill="none" stroke="currentColor"/><path d="m23 16 5-14 5 14-5 14z" fill="currentColor"/></svg>'
const button=([key,name,text,tag])=>`<button data-action="${key}" class="df-path">${gem}<span>${name}</span>${tag?`<b>${tag}</b>`:''}<small>${text||''}</small></button>`
const tool=(key,label)=>`<button data-action="${key}"><svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" stroke-linejoin="round" fill="none" stroke-width="1.45" d="${icons[key]}"/></svg>${label}</button>`
export function titleMenu(save,slot){
  const paths=[
    ...(save?[['continue',save.won?'前往王城':save.excursion?'继续远征':'继续旅程',escape(slot)]]:[]),
    ['solo',save?'单人旅程':'开始旅程',save?'选择同行者':'第一章　黎明之钟'],
    ['wild','烬潮原','自由探索，寻访驿灯与失落的残碑','探索'],
    ['pilgrimage','长夜巡礼','今日狩猎、巡礼与连狩','每日'],
    ['coop','双人同行','两名玩家同屏作战'],
    ['journeys','诸境游历','远征、试炼与王城留影']]
  return `<div class="df-title">
    <div class="df-insignia"><h1><img src="art/moon-title.svg" alt="龙城 · 逆月"></h1>
      <div class="df-roman"><i></i>DRAGONFALL<i></i></div></div>
    <nav aria-label="主菜单">${paths.map(button).join('')}</nav>
    <div class="df-utilities">${tool('guide','操作指南')}${tool('options','系统设置')}</div>
    <div class="df-edition"><img src="art/crest.svg" alt=""><span>踏影<br><small>V46　·　试玩版</small></span></div>
  </div>`
}
const routes=[
  ['realm','王城远征','穿过月轮，前往望月津','watch'],
  ['vale','风鸣原','循风寻铃，越过悬月关','firstbell'],
  ['silk','悬火绸廊','穿行绸影，迎战照夜侯','cinder'],
  ['dock','沉钟船坞','潮起之前，守住渡船','ferry'],
  ['tide','归潮台','在浪潮间点亮三盏灯','pool'],
  ['silver','星门试炼','组建小队，挑战银骸执事','vesper'],
  ['movie','王城留影','重温旅途中的风景','dawn-cover']
]
export function journeys(){
  return `<section class="df-journeys"><div class="df-destinations">
    <header><small>DRAGONFALL</small><h2>诸境游历</h2></header>
    <nav aria-label="选择旅途">${routes.map(([id,label,text],i)=>`<button data-action="${id}"><em>0${i+1}</em>${label}<small>${text}</small></button>`).join('')}</nav>
    <div class="folio"><a href="./silver-codex.html">白银图鉴</a><a href="./cast.html">故人图鉴</a><a href="./credits.html">制作名单</a></div>
    <button class="df-return" data-action="home">‹　返回标题</button>
  </div></section>`
}
