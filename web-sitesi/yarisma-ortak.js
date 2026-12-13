/* Logo karakteri: göz kırpar, 8 hareketli tepki verir (yarışma odası ve portaldaki Yarışma sekmesi) */
(() => {
'use strict';
const TEPKI=[['gozluk','Havalıyım'],['okcu','Okçu sevinci'],['dans','Dans'],['roket','Roket'],['ates','Alev aldım'],['alkis','Alkış'],['agla','Ağla'],['beyin','Beynim yandı']];
const LOGO='M122 193.45A96 96 0 1 0 82 194.30V92L56 108V72L92 44H122Z';
const gozler=(b='')=>`<g stroke="#1D1D20" stroke-width="6"><circle cx="58" cy="92" r="21" fill="#fff"/><circle cx="144" cy="92" r="21" fill="#fff"/></g>${b||'<circle cx="62" cy="94" r="9" fill="#1D1D20"/><circle cx="148" cy="94" r="9" fill="#1D1D20"/>'}`;
const gulus='<path d="M52 136Q101 186 150 136Z" fill="#fff" stroke="#1D1D20" stroke-width="6" stroke-linejoin="round"/>';
const yazi=(x,y,s,c,h)=>`<text class="${c}" x="${x}" y="${y}" font-size="${s}" text-anchor="middle">${h}</text>`;
const EK={
 gozluk:'<path d="M64 140Q104 164 148 134" fill="none" stroke="#1D1D20" stroke-width="9" stroke-linecap="round"/><g class="cam"><path d="M2 68H198V82H188Q186 124 148 124Q116 124 112 86H90Q86 124 54 124Q16 124 14 82H2Z" fill="#111" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path class="parla" d="M30 84L50 84L36 108ZM130 84L150 84L136 108Z" fill="#fff"/></g>',
 okcu:'<g transform="rotate(-40)"><path d="M168 22Q232 100 168 178" fill="none" stroke="#9a5a22" stroke-width="13" stroke-linecap="round"/><path class="kiris" d="M168 22L148 100L168 178" fill="none" stroke="#fff" stroke-width="5"/><path class="kiris" d="M168 22L148 100L168 178" fill="none" stroke="#1D1D20" stroke-width="2"/></g><g class="ok"><g transform="rotate(-40)"><path d="M148 100H232" stroke="#1D1D20" stroke-width="8"/><path d="M226 82L258 100L226 118Z" fill="#d2493c"/><path d="M152 100L138 88M152 100L138 112" stroke="#d2493c" stroke-width="7"/></g></g>'+gulus+'<g class="gol"><rect x="14" y="-48" width="172" height="58" rx="29" fill="#1f9d6a" stroke="#fff" stroke-width="6"/><text x="100" y="-5" font-size="42" font-weight="900" fill="#fff" text-anchor="middle">GOOOL</text></g>',
 dans:gulus+yazi(6,46,60,'nota','🎵')+yazi(196,36,60,'nota b','🎶'),
 roket:gulus+'<g class="alev"><path d="M64 186Q100 300 136 186Z" fill="#ff8a1f"/><path d="M80 186Q100 252 120 186Z" fill="#ffe14a"/></g>',
 ates:gulus+yazi(10,170,96,'yan','🔥')+yazi(190,170,96,'yan','🔥')+yazi(100,38,84,'yan','🔥'),
 alkis:gulus+yazi(30,200,86,'el-sol','👏')+yazi(172,200,86,'el-sag','👏'),
 agla:gozler('<circle cx="58" cy="101" r="9" fill="#1D1D20"/><circle cx="144" cy="101" r="9" fill="#1D1D20"/>')+'<path d="M30 66L72 54M172 66L130 54" stroke="#1D1D20" stroke-width="8" stroke-linecap="round"/><path d="M68 160Q101 124 134 160" fill="none" stroke="#1D1D20" stroke-width="10" stroke-linecap="round"/><g fill="#37a5ff" stroke="#fff" stroke-width="3"><path class="damla" d="M50 108Q30 142 50 146Q70 142 50 108Z"/><path class="damla b" d="M38 112Q22 140 38 144Q54 140 38 112Z"/><path class="damla" d="M152 108Q132 142 152 146Q172 142 152 108Z"/><path class="damla b" d="M166 112Q150 140 166 144Q182 140 166 112Z"/></g>',
 beyin:gozler('<g fill="none" stroke="#1D1D20" stroke-width="5"><path class="sarmal" d="M58 92q6 -6 6 2t-14 4t2 -18t22 12"/><path class="sarmal" d="M144 92q6 -6 6 2t-14 4t2 -18t22 12"/></g>')+'<path d="M60 150Q74 136 88 150T116 150T144 150" fill="none" stroke="#1D1D20" stroke-width="9" stroke-linecap="round"/>'+yazi(60,16,64,'duman','💥')+yazi(140,6,56,'duman b','💨')};
// Misafir öğretmen logosu kep takar
const KEP='<g class="kep" stroke="#fff" stroke-width="5" stroke-linejoin="round"><path d="M46 12V42Q100 66 154 42V12Z" fill="#1D1D20"/><path d="M100 -44L204 -6L100 32L-4 -6Z" fill="#1D1D20"/></g><path d="M100 -6L176 6V44" fill="none" stroke="#F6D70C" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="176" cy="50" r="10" fill="#F6D70C"/>';
const yuz=(kep='')=>`<span class="yuz"><svg viewBox="0 0 200 200" aria-hidden="true"><g class="govde"><path fill="currentColor" d="${LOGO}"/><g class="goz">${gozler()}</g><g class="ek"></g>${kep}</g></svg></span>`;
function tepkiVer(el,t,sure=2800){if(!el)return;clearTimeout(el._z);el.className='yuz';void el.offsetWidth;el.classList.add('tepkide','t-'+t);const e=el.querySelector('.ek');e.innerHTML=EK[t];if(sure)el._z=setTimeout(()=>{el.className='yuz';e.innerHTML=''},sure)}
function konfeti(n=70,yildiz=false){const y=document.createElement('div');y.className='yagmur';const R=['#F6D70C','#1f9d6a','#ff6b57','#3d8bff','#9b5cff'];
 y.innerHTML=Array.from({length:n},(_,i)=>{const s=yildiz?20+Math.random()*22:8+Math.random()*8;return `<i style="left:${Math.random()*100}%;animation-duration:${2+Math.random()*2.5}s;animation-delay:${Math.random()*1.2}s;${yildiz?`font-size:${s}px;font-style:normal`:`width:${s}px;height:${s*1.5}px;background:${R[i%5]}`}">${yildiz?'⭐':''}</i>`}).join('');document.body.append(y);setTimeout(()=>y.remove(),6000)}

function tepkiBitir(el){if(!el)return;clearTimeout(el._z);el.className='yuz';el.querySelector('.ek').innerHTML=''}
function simge(el,t){el.className='yuz simge t-'+t;el.querySelector('.ek').innerHTML=EK[t]}
const oduller=()=>[['ikinci','dans','+2','2. olana'],['bir','gozluk','+3','1. olana'],['uc','alkis','+1','3. olana']].map(x=>`<div class="odul ${x[0]}" data-t="${x[1]}">${yuz()}<div>${x[3]}<b>${x[2]} ⭐</b></div></div>`).join('');
window.ObirLogo={TEPKI,KEP,yuz,tepkiVer,tepkiBitir,konfeti,simge,oduller};
})();
