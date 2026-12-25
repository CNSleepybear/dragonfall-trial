#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Mount the 3D Cover Flow carousel into Dragonfall's main hero-select Ct() screen.
Backs up current l-DPLZU into tools/.bundle_backup_coverflow/ on first run and applies
edits idempotently from that backup; updates index.html CSS link and SRI hash.
"""
import os
import re
import json
import shutil
import hashlib
import base64

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
REL = 'l-DPLZU-zM_u1o-v39.js'
BAK_DIR = os.path.join(ROOT, 'tools', '.bundle_backup_coverflow')
os.makedirs(BAK_DIR, exist_ok=True)
bak = os.path.join(BAK_DIR, REL)

cur_path = os.path.join(ROOT, REL)
if not os.path.exists(bak):
    cur_txt = open(cur_path, encoding='utf-8').read()
    assert 'coverflow.js' not in cur_txt, 'coverflow already present and no clean backup'
    shutil.copyfile(cur_path, bak)

s = open(bak, encoding='utf-8').read()

# 1. Prepend static import of coverflow module
imp = "import { mountSilverCoverflow, getLastHero } from './silver/coverflow.js'\n"
s = imp + s

# 2. At default hero from last selection (and distinct co-op default pair)
old_at = 'function At(e=!1,t=0){We=e?[t,1===t?0:1]:[t],Oe=0,Ct()}'
new_at = 'function At(e=!1,t){t=Number.isInteger(t)?t:getLastHero(),t=Math.max(0,Math.min(4,t)),We=e?[t,(t+1)%5]:[t],Oe=0,Ct()}'
assert s.count(old_at) == 1, f'At count {s.count(old_at)}'
s = s.replace(old_at, new_at, 1)

# 3. Replace Ct() body up to function Pt(e){
i0 = s.find('function Ct(){')
i1 = s.find('function Pt(e){', i0)
assert i0 > 0 and i1 > i0, (i0, i1)

new_ct = r'''function Ct(){
 const e=2===We.length,ci=We[Oe]??We[0]??0,ROLE_CHIP=["时计双刃","紫晶魔导","蔷薇重剑","月华圣杖","机巧齿轮"],ROLE_TAG=["时计速攻","紫晶控制","蔷薇破韧","月华治愈","齿轮连击"];
 const ticks=(n,step)=>Array.from({length:n},(_,k)=>`<line x1="0" y1="-186" x2="0" y2="${k%6===0?-170:-179}" transform="rotate(${(k*360/n).toFixed(2)})" stroke-width="${k%6===0?2.3:1.2}"/>`).join("");
 const astOuter=`<svg class="cf-astrolabe cf-astrolabe-outer" viewBox="-200 -200 400 400" aria-hidden="true"><g fill="none" stroke="currentColor"><circle r="194" stroke-width="1.9"/><circle r="186" stroke-width="1.2"/><circle r="152" stroke-width="1.5"/><circle r="116" stroke-width="1.05" stroke-dasharray="2 5"/>${ticks(72)}<path d="M0 -152L107 107 -152 0 -107 -107Z" stroke-width="1.25" opacity=".6"/><path d="M0 -152L-107 107 152 0 107 -107Z" stroke-width="1.25" opacity=".6"/><polygon points="0,-186 20,-20 186,0 20,20 0,186 -20,20 -186,0 -20,-20" stroke-width="1.15" opacity=".52"/></g></svg>`;
 const astInner=`<svg class="cf-astrolabe cf-astrolabe-inner" viewBox="-200 -200 400 400" aria-hidden="true"><g fill="none" stroke="currentColor"><circle r="196" stroke-width="1.8"/><circle r="168" stroke-width="1.15"/><circle r="128" stroke-width="1.1" stroke-dasharray="1 4"/>${Array.from({length:48},(_,k)=>`<line x1="0" y1="-196" x2="0" y2="${k%4===0?-182:-189}" transform="rotate(${k*7.5})" stroke-width=".55"/>`).join("")}</g></svg>`;
 const cardsHtml=M.map((t,a)=>{const gid=[1,2,3,5,4][a]||1,sel=We.indexOf(a);return`<button type="button" class="cf-card ${sel>=0?"picked":""}" data-cf-idx="${a}" style="--hero:${t.color}" aria-pressed="false" aria-label="${t.name} · ${ROLE_CHIP[a]||t.title}"><div class="cf-bg-aura" style="background:radial-gradient(circle at 50% 36%, ${t.color}34, transparent 68%)"></div><div class="cf-arch-line"></div><div class="cf-halo-mini"></div><div class="cf-ring-floor"></div><div class="cf-figure"><canvas class="cf-figure-canvas" aria-hidden="true"></canvas></div><span class="cf-index-mark" aria-hidden="true">${String(a+1).padStart(2,"0")}</span><span class="cf-top-chip">${ROLE_CHIP[a]||t.title}</span><span class="cf-pick-badge ${e?"slot-p":""}" ${sel<0?"hidden":""}>${sel>=0?(e?sel+1+"P":"✦"):""}</span><div class="cf-caption"><strong class="cf-name">${t.name}</strong><span class="cf-title">${t.title} · ${t.skill}</span><span class="cf-role">${ROLE_CHIP[a]||t.title} · ${ROLE_TAG[a]||""}</span><span class="cf-action-hint"></span></div><div class="cf-spot" aria-hidden="true"></div><div class="cf-sheen" aria-hidden="true"></div><div class="cf-dim"></div></button>`}).join("");
 const hintHtml=e?'点卡分配至当前槽位 · <kbd>Q</kbd><kbd>E</kbd> 换槽 · 右键拖动转角色':'拖动跟手 · 滚轮切换 · <kbd>←</kbd><kbd>→</kbd> 选卡 · <kbd>Enter</kbd> 出战';
 St("choose",`<section class="choose cf-mode">
 <div class="pickHeading"><div class="over">${frontier?"WINDSWEPT VALE":rt?"THE INNER CITY":e?"LOCAL CO-OP":"SOLO JOURNEY"}</div><h2>${frontier?"风鸣原":rt?"王城远征":e?"双人同行":"选择同行者"}</h2><div class="pickTip">${rt?(frontier?"从听风驿出发　·　独立存档":"从祁阙身后的长桥出发　·　独立存档")+(e?"　·　当前分配 "+(Oe+1)+"P":""):e?"本地同屏　·　金色 1P / 冰蓝 2P 双徽印，支持手柄 A 分配、Y 换槽":"月光星轨已为你留住上次出战的身影"}</div></div>
 <div class="cf-wrap">
  <div class="cf-topbar"><div class="cf-hint">${hintHtml}</div><div class="cf-tools">${e?`<div class="cf-slots"><button type="button" class="cf-slot-btn ${Oe===0?"active":""}" data-cf-slot="0"></button><button type="button" class="cf-slot-btn ${Oe===1?"active":""}" data-cf-slot="1"></button></div>`:""}<button type="button" class="cf-mini-btn active" data-cf-auto aria-pressed="true">⟳ 自动旋转：开</button><span class="cf-counter">01 / ${String(M.length).padStart(2,"0")}</span></div></div>
  <div class="cf-stage"><div class="cf-corridor" aria-hidden="true"><div class="cf-corridor-track"></div></div><div class="cf-floor-glow" aria-hidden="true"></div>${astOuter}${astInner}${cardsHtml}<div class="cf-focus-bar"><button type="button" class="cf-spin-btn" data-cf-spin title="按住左右拖动旋转当前角色，轻点转 45°">⟳ 按住旋转</button><span class="cf-focus-status"></span></div><button type="button" class="cf-arrow prev" aria-label="上一个角色">‹</button><button type="button" class="cf-arrow next" aria-label="下一个角色">›</button></div>
  <div class="cf-dots" role="group" aria-label="角色索引">${M.map((t,a)=>`<button type="button" class="cf-dot" aria-label="${t.name}"></button>`).join("")}</div>
  <div class="bio" aria-live="polite"></div>
  <div class="row chooseActions">${V("back","返回","sub")}${V("enter",frontier?"踏入风鸣原":rt?"前往望月津":e?"结伴入城":"踏入龙城","btn primary")}${rt?V("party",e?"切换单人":"双人同行","sub"):""}</div>
  ${e?'<div class="dualHelp">1P　WASD + J K　 · 　2P　方向键 + 数字小键盘，或连接手柄</div>':""}
 </div></section>`);
 $e.querySelectorAll("button.highlight").forEach(el=>el.classList.remove("highlight"));
 mountSilverCoverflow({
  root:$e,M,We,isCoop:e,initialIndex:ci,initialSlot:Oe,
  onSoloSelect:i=>{We[0]=i},
  onCoopAssignSlot:(s,i)=>{Oe=s;if(We[1-s]===i)We[1-s]=We[s];We[s]=i},
  onSlotChange:s=>{Oe=s},
  onBio:i=>Pt(i),
  playSound:k=>{try{qe.ui(k)}catch{}},
  unlockAudio:()=>{try{qe.unlock()}catch{}}
 });
 Pt(We[Oe]??We[0])
}
'''
s = s[:i0] + new_ct + s[i1:]
open(cur_path, 'w', encoding='utf-8').write(s)

# 3b. Route gamepad polling & menu-step helper to Cover Flow in choose mode
old_hov = 'document.addEventListener("pointerover",e=>{const t=e.target.closest(kt);'
new_hov = 'document.addEventListener("pointerover",e=>{if("choose"===Ne&&window.__silverCoverflow?.ignoreHover?.())return;const t=e.target.closest(kt);'
assert s.count(old_hov) == 1, f'hover anchor count {s.count(old_hov)}'
s = s.replace(old_hov, new_hov, 1)

old_gp = 'const l=ea(),c=k(Ne,l);'
new_gp = 'const l=ea(),c="choose"===Ne&&window.__silverCoverflow?(window.__silverCoverflow.pollGamepad(l),null):k(Ne,l);'
assert s.count(old_gp) == 1, f'gamepad anchor count {s.count(old_gp)}'
s = s.replace(old_gp, new_gp, 1)

old_yt = 'function Yt(e){const t=$t();'
new_yt = 'function Yt(e){if("choose"===Ne&&window.__silverCoverflow)return window.__silverCoverflow.stepFromMenu(e);const t=$t();'
assert s.count(old_yt) == 1, f'Yt anchor count {s.count(old_yt)}'
s = s.replace(old_yt, new_yt, 1)
open(cur_path, 'w', encoding='utf-8').write(s)

# 4. index.html stylesheet link + recompute SRI
idx_path = os.path.join(ROOT, 'index.html')
idx = open(idx_path, encoding='utf-8').read()
if 'silver/coverflow.css' not in idx:
    idx = idx.replace('</head>', '<link rel="stylesheet" href="silver/coverflow.css"></head>', 1)
sri = 'sha384-' + base64.b64encode(hashlib.sha384(open(cur_path, 'rb').read()).digest()).decode()
idx = re.sub(r'integrity="sha384-[^"]+" src="l-DPLZU-zM_u1o-v39\.js"', 'integrity="' + sri + '" src="l-DPLZU-zM_u1o-v39.js"', idx)
open(idx_path, 'w', encoding='utf-8').write(idx)
print('Cover Flow integrated into main Ct(); new SRI:', sri)
