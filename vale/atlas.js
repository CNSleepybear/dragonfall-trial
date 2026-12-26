import {fields,bridge,sites,area,destination,inVale,routes,objective,trees,gates,aqueduct,towers,votive} from './land.js'

export function compass(game,p,yaw){
  const target=destination(p,game.realm)
  if(!target)return null
  const dx=target.x-p.x,dz=target.z-p.z,d=Math.ceil(Math.hypot(dx,dz))
  return {near:d<4,angle:Math.atan2(dx,-dz)-yaw,text:target.name+(d<4?' · 已至':'　'+d+' m')}
}

export function mini(ctx,realm){
  ctx.save()
  ctx.scale(1.8,1.8)
  ctx.fillRect(bridge[0],bridge[2],95,6)
  ctx.beginPath()
  for(const [x,z,r] of fields){ctx.moveTo(x+r,z);ctx.arc(x,z,r,0,Math.PI*2)}
  ctx.fillStyle='#515449';ctx.fill()
  ctx.fillStyle='#46697a'
  ctx.beginPath();ctx.ellipse(-150,-112,24,16,0,0,Math.PI*2);ctx.fill()
  ctx.lineWidth=1;ctx.strokeStyle='#cfbd8888'
  for(const path of routes){
    ctx.beginPath()
    for(const [x,z] of path)ctx.lineTo(x,z)
    ctx.stroke()
  }
  for(const s of sites)if(!realm[s.id]){
    ctx.strokeStyle=s.color
    ctx.beginPath();ctx.arc(s.x,s.z,3,0,Math.PI*2);ctx.stroke()
  }
  ctx.restore()
}

const contours=fields.map(([x,z,r])=>'<circle cx="'+x+'" cy="'+z+'" r="'+r+'"/>').join('')
const roads=routes.map(path=>'<polyline points="'+path.join(' ')+'"/>').join('')
const text=(x,z,name,color='#f2e5c5')=>
  `<text x="${x}" y="${z}" font-size="5.3" text-anchor="middle" fill="${color}" stroke="#263638" stroke-width="1.2" paint-order="stroke">${name}</text>`
const cartography=`
  <g fill="none" stroke="#ead59c" stroke-width=".45" opacity=".42">
    ${[63,69,72].map(r=>`<circle cx="-157" cy="-111" r="${r}" stroke-dasharray="1 2"/>`).join('')}
    ${trees.map(({x,z,red})=>`<path transform="translate(${x.toFixed(1)} ${z.toFixed(1)})" fill="${red?'#995542':'#253d39'}" d="M0-2.7L-1.6.6H1.6Z M0 .6V2"/>`).join('')}
    <path d="M-206-149H-164M-150-149H-94" stroke-width="1.3"/>
    ${aqueduct.map(([x,z])=>`<rect x="${x-1.3}" y="${z-1.3}" width="2.6" height="2.6" fill="#0f292f"/>`).join('')}
    ${towers.map(([x,z])=>`<path transform="translate(${x} ${z})" d="M-2 3H2V-2L0-7-2-2ZM-2-2H2M-3 3H3"/>`).join('')}
    ${gates.map(([x,z,r])=>`<path transform="translate(${x} ${z})" d="M-${r} 1v-3H${r}v3" stroke-width="1.2"/>`).join('')}
  </g>`
export function atlas(game,btn){
  const {players,realm,lamps,currentLamp:here,grave}=game
  const p=players.find(a=>a.hp>0)||players[0],local=inVale(p)
  const focus=realm.followKite?(realm.kite?votive:sites[3]):null
  const ports=lamps.filter(l=>l.lit&&l!==here)
  const plan=`<svg class="worldPlan" viewBox="-253 -209 204 201" role="img" aria-label="风鸣原舆图，北方朝上">
    <defs><g id="vale-land">${contours}</g>
    <pattern id="vale-stripes" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V3" stroke="#dbc282" opacity=".35"/></pattern></defs>
    <path d="M-99 -53.5H-51" stroke="#c3a372" stroke-width="5"/>
    <path d="M-99 -53.5H-51l-5 -4m5 4-5 4" fill="none" stroke="#67523d" stroke-width=".9"/>
    <use href="#vale-land" fill="none" stroke="url(#vale-stripes)" stroke-width="12"/>
    <use href="#vale-land" stroke="#b49864" stroke-width="2"/>
    <use href="#vale-land" fill="#3d4e43"/>
    ${cartography}
    <path d="M-178 -109Q-175 -131 -151 -129T-124 -114Q-123 -100 -141 -99T-178 -109" fill="#294659" stroke="#86b4b2" stroke-width=".65"/>
    <path stroke="#86b4b2" stroke-width=".55" fill="none" d="M-161-120q2 2 4 0t4 0t4 0m-8 2q2 2 4 0t4 0m0 15q2 2 4 0t4 0t4 0"/>
    <g stroke-linecap="round" fill="none" stroke="#d9be8b" stroke-width="1" stroke-dasharray="2 1.5">${roads}</g>
    ${text(-151,-104,'镜草泽','#a2dcdf')}${text(votive.x,-121,votive.name,'#ffdc94')}${text(-70,-60,'望月津')}${text(-157,-184,'悬月关')}${text(-178,-150,'雁回坡')}${text(-121,-44,'听风驿')}
    ${text(-230,-175,'北') }<path d="M-230 -199l-4 16 4-4 4 4z" fill="#e4c88c"/>
    ${sites.map((s,i)=>`<g transform="translate(${s.x} ${s.z})"><circle r="3.2" fill="${realm[s.id]?s.color:'#14232a'}" stroke="${s.color}" stroke-width=".8"/>${text(0,i===2?10:-7,s.name,s.color)}</g>`).join('')}
    ${lamps.slice(7).map(l=>`<path transform="translate(${l.x} ${l.z})" d="M0 -3L2 0 0 3 -2 0Z" fill="${l.lit?'#fbb955':'#14232a'}" stroke="#ffebaf" stroke-width=".65"/>`).join('')}
    ${focus?`<circle cx="${focus.x}" cy="${focus.z}" r="5" stroke="#ffdb78" fill="none" stroke-width="1.05" stroke-dasharray="5.1 2.75"/>`:''}
    ${grave&&inVale(grave)?`<circle cx="${grave.x}" cy="${grave.z}" r="2" fill="#7af9c1"/>`:''}
    ${players.map(a=>`<path transform="translate(${Math.min(-53,a.x)} ${a.x>-50?-53.5:a.z}) rotate(${180-a.yaw*180/Math.PI})" d="M0 -5L3 3 0 1.6 -3 3Z" fill="${a.id?'#8cf3f6':'white'}" stroke="#182529" stroke-width=".8"/>`).join('')}
    </svg>`
  return `<section class="atlas"><div class="parchment">${plan}
    <div class="legend"><span>▲　${local?'所在位置':'王城方向'}</span><span>◆　遗灯</span><span>○　未完成</span></div></div>
    <div class="logbook"><header><small>DRAGONFALL</small><h2>风鸣原</h2></header>
    <p class="loc">${local?area(p)[0]:'王城'}　·　Lv. ${game.level}</p>
    <h3>${local?objective(p,realm):'从望月津向西，跨过长桥'}</h3>
    <p>东西双铃可任选先后。3D 模式下，路旁的微光指向罗盘目标，遇敌时隐去。双铃响后北上登关。</p>
    ${realm.maple&&realm.reed&&!realm.spire?'<p class="small">四方断风锁定后，走进对角空隙，或等赤纹转金时弹反。3D 模式下，青色箭羽指向空隙。</p>':''}
    ${lamps[votive.id].lit?'<p class="small">归灯祠 · 纸鸢已经捎信回家。</p>':btn('vale-kite',realm.followKite?'收起归灯指引':realm.kite?'追踪归灯祠 · 寄放纸鸢':'追踪归灯祠 · 寻南坡纸鸢','opt')}
    <div class="bellList">${sites.map(s=>`<span class="${realm[s.id]?'found':''}">${realm[s.id]?'◆':'◇'}　${s.name}</span>`).join('')}</div>
    ${here&&ports.length?`<h4>循灯传送</h4><div class="ports">${ports.map(l=>btn('warp-'+l.id,l.name,'opt')).join('')}</div><p class="small">传送会补满药瓶，并使普通敌人重生。</p>`:'<p class="small">靠近已点亮的遗灯可传送至王城。</p>'}
    ${btn('map-city','查看王城','opt')}${btn('back','收起舆图','btn primary')}</div></section>`
}
