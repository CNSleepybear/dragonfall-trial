// One custom painted vector embroidery. The two panels reverse the motif.
import {a7 as CanvasTexture,S as SRGB} from '../l-BkoRo2O1y41P.js'
export function brocade(){
 const sheet=document.createElement('canvas')
 sheet.width=512;sheet.height=2048
 const c=sheet.getContext('2d')
 c.scale(2,2);c.lineCap='round';c.lineJoin='round'
 const wash=(points,stops)=>{
   const g=c.createLinearGradient(...points);stops.forEach(([at,col])=>g.addColorStop(at,col));return g
 }
 const silk=wash([0,0,0,1024],[[0,'#270d20'],[.17,'#58132b'],[.49,'#821628'],[.72,'#9d1727'],[.97,'#d03920'],[1,'#551323']])
 const gold=wash([23,114,236,785],[[0,'#bf844c'],[.24,'#f8d591'],[.47,'#a65725'],[.67,'#f4b54d'],[.85,'#ffdb8d'],[1,'#d27825']])
 const scarlet=wash([24,310,228,890],[[0,'#6c1622'],[.43,'#bc3330'],[.8,'#d94b24'],[1,'#ffac37']])
 const path=(d,col,w=0)=>{
   const p=new Path2D(d)
   if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}
   else {c.fillStyle=col;c.fill(p)}
 }
 c.fillStyle=silk;c.fillRect(0,0,256,1024)
 // Alternating jacquard clouds and inset, turned edges.
 for(let i=0;i<10;i++)for(let j=0;j<4;j++){
   c.save();c.translate(84*j-53+(i%2)*42,125*i-92)
   path('M0 116Q7 68 40 56C73 44 65 18 48 17C35 16 31 34 40 35Q47 39 50 29M54 91Q82 60 41 5Q17 56 1 62','#ffc18023',1.8)
   c.restore()
 }
 for(let i=0;i<2;i++){
   c.save();if(i){c.translate(256,0);c.scale(-1,1)}
   c.fillStyle='#381123';c.fillRect(0,0,20,1024)
   c.fillStyle=gold;c.fillRect(2,0,3,1024);c.fillRect(11,0,6,1024);c.fillRect(23,0,1.6,1024)
   c.setLineDash([6,7]);path('M31 0V1001','#f6ad68aa',1.9);c.setLineDash([])
   path('M24 82L53 169L29 149L21 350L18 38Z',gold)
   path('M17 615Q38 737 67 786Q45 757 42 727L26 751L16 881Z',gold)
   path('M15 876C35 856 44 867 68 836Q46 909 110 942L126 965L13 920Z','#701322')
   path('M0 841Q33 914 128 959M0 871Q27 936 128 973',gold,4)
   path('M24 115Q43 210 127 264M43 192Q30 273 65 314M57 301L46 335L62 369',gold,2.6)
   c.restore()
 }
 path('M128 81L144 161L128 221L112 161Z',gold)
 path('M128 115L136 161L128 192L120 161Z','#781626')
 // Phoenix eye, crown and swept wing on a narrow banner.
 path('M118 205C102 279 61 305 78 380C82 398 95 419 103 431Q100 389 113 374Q144 340 138 305Q117 337 109 340C107 306 137 298 118 205Z',scarlet)
 path('M145 226Q174 281 146 350Q171 338 190 276C201 372 145 377 124 437L138 385Q102 426 117 467C80 429 109 371 135 351Q155 302 145 226Z',gold)
 path('M63 326C37 423 81 428 116 493C131 522 129 575 104 617Q114 530 73 479C95 514 65 600 47 618Q79 538 53 460C37 415 46 371 63 326Z',scarlet)
 path('M64 357C46 433 116 454 118 506C82 457 40 451 64 357Z',gold)
 path('M127 491C146 450 180 414 196 350C222 487 119 514 109 650Q164 580 198 534Q191 630 131 674C94 705 77 796 111 876Q75 852 65 789Q48 675 95 594Q136 529 127 491Z',scarlet)
 path('M134 490Q189 424 195 390Q197 450 137 528C177 508 205 455 205 455C205 548 126 577 99 706Q130 644 165 623Q112 714 117 837C75 719 99 621 131 556Z',gold)
 path('M183 502C171 552 103 602 94 721Q85 617 183 502Z','#761627')
 path('M128 633C197 563 211 552 216 492Q228 579 156 651Z',gold)
 path('M78 650Q55 747 92 822Q51 778 60 679Z',gold)
 path('M132 878Q74 747 195 635C151 725 221 772 132 878Z',gold)
 path('M132 852Q97 744 173 684C144 743 190 767 132 852Z','#5b1828')
 path('M132 823Q116 771 147 737Q147 778 132 823Z','#f9cca1')
 path('M127 866L139 900L128 921L117 900Z',gold)
 path('M128 932L136 952L127 963L119 950Z','#ffd38b')
 path('M0 984H256M0 992H256',gold,3)
 const tex=new CanvasTexture(sheet);tex.colorSpace=SRGB;tex.flipY=false;tex.anisotropy=4
 return tex
}
