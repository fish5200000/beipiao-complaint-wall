{
const API_URL = (window.API_URL || '').trim();
const JOIN_URL = location.origin + location.pathname + '#join';
const SCENES=['週五晚上九點，實習下班。同學都回家了，你一個人走回租屋處。','早上七點半，捷運擠到門關不起來，九點前要到機構。','督導剛退了你的紀錄。打開手機，家人群組在聊今天晚餐吃什麼。','連假前一天，回家的車票全部賣完了。','月底了，打開網銀，看一下這個月的房租。','又是一個沒人可以約的週末。'];
const CATS={commute:['通勤','捷運','公車','塞車','遲到','轉乘','好擠','騎車','YouBike','youbike','趕去','路程','一小時'],emo:['孤單','寂寞','一個人','沒人','想哭','難過','壓力','焦慮','崩潰','約不到','朋友','心累','好煩','好孤單','沒有人','沒人陪'],rest:['好累','很累','累死','好睏','疲勞','疲憊','好疲勞','好疲憊','休息','睡覺','失眠','加班','沒空','放假','睡不好','週末'],home:['想回家','回家','想家','家人','媽媽','爸爸','車票','高鐵','台鐵','客運','返鄉','家鄉','連假','阿嬤'],money:['房租','租屋處','租屋','好貴','太貴','物價','外食','便當','打工','薪水','沒錢','花錢','存錢']};
const CN={commute:'通勤',emo:'想找人講話',rest:'休息不夠',home:'回不了家',money:'錢'};
const KW=Object.values(CATS).flat();
const STOP=new Set('我們 你們 他們 自己 一個 這個 那個 什麼 怎麼 因為 所以 但是 然後 就是 還是 可以 沒有 不是 覺得 真的 有點 一直 已經 時候 現在 今天 這樣 那樣 一下 一樣 而且 如果 雖然 其實 只是 或是 還有 大家 東西 事情 根本 每次 一次 很多 好像 應該 需要 知道 可能 不會 不能 不要 為什麼 這麼 那麼 要是 結果 開始 之後 之前 的話 一些 有人 沒辦法 還要 而已 就算 到底 每天 不用 一定 比較 時間 怎樣 回到 只想 全部 吃到 好多 超級 一點 有時候 這種 那種 好想 很想 超想 好像 好好 一下子 這裡 那裡 哪裡 感覺 起來 出來 下去 都在 不多 大部分 地方 選擇 附近 在家 提早 有點 部分'.split(' '));
/* 小組訪談中聽到的話（已匿名、精簡），現場抱怨少於 5 句時以淡色陪著出現 */
const HEARD=['同鄉朋友暑假都回家了，下班約不到人，有時候覺得孤單','週末沒辦法回家，大部分時間都在實習','上完課要抓時間提早趕去機構','暑假想休息，住宿舍跟在家就是不一樣','住的地方附近吃的選擇不多'];
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seg=(typeof Intl!=='undefined'&&Intl.Segmenter)?new Intl.Segmenter('zh-Hant',{granularity:'word'}):null;
let all=[],ready=false,saving=false,firstLoad=true,known=new Set(),fresh=new Set(),si=0,pending=[];

const catOf=w=>{for(const[c,ks]of Object.entries(CATS))if(ks.some(k=>k===w||w.includes(k)||(k.includes(w)&&w.length>=2)))return c;return 'none'};
/* 斷詞：先用自訂詞庫（長詞優先、不重疊），剩下的再交給瀏覽器斷詞 */
const EXTRA=['督導','退件','實習','機構','紀錄','同學','室友','下班','上班','宿舍','台北','一個人'];
const DICT=[...new Set([...KW,...EXTRA])].sort((a,b)=>b.length-a.length);
/* 同義的說法合成同一個詞，文字雲才會長大 */
const ALIAS={'想回家':'回家','好疲勞':'疲勞','好疲憊':'疲憊','好孤單':'孤單','很累':'好累','累死':'好累','沒人':'沒有人','租屋':'租屋處','太貴':'好貴'};
const DEG=/^(好|很|超|太|真|蠻|有夠|超級)(?=..)/;
function wordsOf(t){
  t=String(t);const used=new Array(t.length).fill(false),out=[];
  for(const k of DICT){
    let i=t.indexOf(k);
    while(i>=0){
      let free=true;for(let j=i;j<i+k.length;j++)if(used[j]){free=false;break}
      if(free){for(let j=i;j<i+k.length;j++)used[j]=true;const w=ALIAS[k]||k;if(!out.includes(w))out.push(w)}
      i=t.indexOf(k,i+1);
    }
  }
  let rest='';for(let i=0;i<t.length;i++)rest+=used[i]?'，':t[i];
  if(seg)for(const s of seg.segment(rest)){
    if(!s.isWordLike)continue;
    const w=s.segment.trim().replace(DEG,'');
    if(w.length>=2&&w.length<=6&&!STOP.has(w)&&!out.includes(w))out.push(w);
  }
  return out;
}
const mode=()=>location.hash==='#join'?'join':'screen';
function status(t){$('#status').textContent=t;$('#status').classList.toggle('hide',!t)}
/* 自己剛送出、試算表還沒回來的抱怨先顯示 */
const vis=()=>{const ids=new Set(all.map(c=>c.t+'|'));return [...pending.filter(p=>!ids.has(p.t+'|')),...all]};

const meas=document.createElement('canvas').getContext('2d');
function drawCloud(){
  const box=$('#cloud'),W=box.clientWidth,H=box.clientHeight;if(!W||!H)return;
  const v=vis(),src=v.map(c=>({t:c.t,gh:false}));
  if(v.length<5)HEARD.forEach(t=>src.push({t,gh:true}));
  const freq=new Map();
  src.forEach(({t,gh})=>wordsOf(t).forEach(w=>{const o=freq.get(w)||{w,n:0,gh:true};o.n++;if(!gh)o.gh=false;freq.set(w,o)}));
  const words=[...freq.values()].sort((a,b)=>b.n-a.n||a.w.length-b.w.length).slice(0,70);
  const bub=box.querySelector('#bubble');
  if(!words.length){box.innerHTML='<div class="empty hand">還沒有人抱怨。第一句，交給你。</div>';if(bub)box.appendChild(bub);return}
  const max=words[0].n,min=words[words.length-1].n,S=Math.min(W,H);
  const big=Math.min(S*.2,W/(words[0].w.length+1)),small=Math.max(15,S*.04);
  const placed=[];let html='';
  words.forEach(o=>{
    const tt=max===min?.55:(o.n-min)/(max-min);
    const fs=Math.round(small+(big-small)*Math.sqrt(tt));
    meas.font=`900 ${fs}px "Noto Sans TC",system-ui,sans-serif`;
    const w=Math.ceil(meas.measureText(o.w).width+fs*.35),h=Math.ceil(fs*1.18);
    let a=0,x=0,y=0,ok=false;
    for(let k=0;k<2200;k++){
      const r=3*a;x=W/2+r*Math.cos(a)*1.7-w/2;y=H/2+r*Math.sin(a)-h/2;
      if(x>=0&&y>=0&&x+w<=W&&y+h<=H&&!placed.some(p=>x<p.x+p.w&&x+w>p.x&&y<p.y+p.h&&y+h>p.y)){ok=true;break}
      a+=.3;
    }
    if(!ok)return;
    placed.push({x,y,w,h});
    html+=`<span class="wd ${catOf(o.w)}${o.gh?' gh':''}${fresh.has(o.w)?' fresh':''}" style="left:${x}px;top:${y}px;font-size:${fs}px;width:${w}px;line-height:${h}px">${esc(o.w)}</span>`;
  });
  box.innerHTML=html;if(bub)box.appendChild(bub);
}
function drawRank(){
  const v=vis(),cnt={};
  v.forEach(c=>Object.entries(CATS).forEach(([k,ks])=>{if(ks.some(w=>String(c.t).includes(w)))cnt[k]=(cnt[k]||0)+1}));
  const r=Object.keys(CN).sort((a,b)=>(cnt[b]||0)-(cnt[a]||0));
  $('#rank').innerHTML='<span class="t">這些抱怨，大多卡在</span>'+r.map(k=>`<span><i style="background:var(--c-${k})"></i>${CN[k]}<b>${cnt[k]||0}</b></span>`).join('');
}
function renderScreen(){$('#nC').textContent=vis().length;drawCloud();drawRank()}
function renderJoin(){
  $('#jscene').textContent=SCENES[si%SCENES.length];
  $('#jlist').innerHTML=vis().slice(0,30).map(c=>`<li class="hand">${esc(String(c.t).slice(0,80))}</li>`).join('')||'<li style="color:var(--mute)">還沒有人抱怨，你先來。</li>';
}
function render(){mode()==='join'?renderJoin():renderScreen()}
function show(){const m=mode();$('#screen').classList.toggle('hide',m!=='screen');$('#join').classList.toggle('hide',m!=='join');render()}
function bubble(t){
  if(mode()!=='screen')return;
  const old=$('#bubble');if(old)old.remove();
  const b=document.createElement('div');b.id='bubble';b.className='hand';b.textContent='「'+String(t).slice(0,80)+'」';
  $('#cloud').appendChild(b);setTimeout(()=>b.remove(),5600);
}
function setScene(){const p=$('#scene');p.textContent=SCENES[si%SCENES.length];p.style.animation='none';void p.offsetWidth;p.style.animation=''}

/* ---- 讀寫 Google 試算表 ---- */
async function load(){
  if(!API_URL)return;
  try{
    const r=await fetch(API_URL+(API_URL.includes('?')?'&':'?')+'_='+Date.now());
    const d=await r.json();
    if(!d.ok)throw new Error(d.error||'bad');
    const list=(Array.isArray(d.items)?d.items:[]).filter(c=>c&&c.id&&c.t).map(c=>({id:String(c.id),t:String(c.t).slice(0,80),ts:+c.ts||0}));
    const news=list.filter(c=>!known.has(c.id));
    list.forEach(c=>known.add(c.id));
    if(!firstLoad&&news.length){const c=news[0];fresh=new Set(wordsOf(c.t));bubble(c.t);setTimeout(()=>{fresh=new Set()},6000)}
    all=list;firstLoad=false;
    const texts=new Set(all.map(c=>c.t));pending=pending.filter(p=>!texts.has(p.t));
    if(!ready){ready=true;status('')}
    render();
  }catch(e){if(!ready)status('連不上試算表，請確認 config.js 的網址和 Apps Script 的部署設定。')}
}
async function send(t){
  t=String(t||'').trim().slice(0,80);
  if(!t)return '先說點什麼吧。';
  if(!API_URL)return '還沒設定試算表網址（config.js）。';
  if(saving)return '上一句還在送，等一下。';
  saving=true;
  try{
    const r=await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({t})});
    const d=await r.json();
    if(!d.ok)return '沒送出成功，再試一次。';
    pending.unshift({id:'p'+Date.now(),t,ts:Date.now()});
    fresh=new Set(wordsOf(t));bubble(t);setTimeout(()=>{fresh=new Set()},6000);
    render();setTimeout(load,1500);
    return '';
  }catch(err){return '沒送出成功，檢查一下網路再試一次。'}
  finally{saving=false}
}

/* ---- 重來 ---- */
const rd=$('#rdlg');
$('#rstBtn').addEventListener('click',()=>{$('#rmsg').textContent='';$('#rcode').value='';rd.classList.remove('hide');setTimeout(()=>$('#rcode').focus(),50)});
$('#rcancel').addEventListener('click',()=>rd.classList.add('hide'));
$('#rform').addEventListener('submit',async e=>{
  e.preventDefault();
  if(!API_URL){$('#rmsg').textContent='還沒設定試算表網址。';return}
  const code=$('#rcode').value;if(!code){$('#rmsg').textContent='要輸入密碼。';return}
  $('#rmsg').textContent='清空中…';
  try{
    const r=await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'reset',code})});
    const d=await r.json();
    if(!d.ok){$('#rmsg').textContent=d.error==='wrong_code'?'密碼不對（或 Apps Script 裡還沒設定密碼）。':'沒清空成功，再試一次。';return}
    all=[];pending=[];firstLoad=true;rd.classList.add('hide');render();load();status(d.hidden?`已經清空 ${d.hidden} 句抱怨（資料還留在試算表）。`:'已經清空了，目前沒有抱怨。');setTimeout(()=>status(''),4000);
  }catch(err){$('#rmsg').textContent='沒清空成功，檢查一下網路再試一次。'}
});

$('#typeForm').addEventListener('submit',async e=>{e.preventDefault();const m=await send($('#typeIn').value);if(m)status(m);else{$('#typeIn').value='';status('')}});
$('#jform').addEventListener('submit',async e=>{e.preventDefault();$('#jmsg').textContent='送出中…';const m=await send($('#jt').value);$('#jmsg').textContent=m||'收到了，抱怨完有沒有舒服一點？';if(!m)$('#jt').value=''});

/* ---- 語音（Chrome 的語音辨識） ---- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,buf='',listening=false,target='screen';
function paint(p){$('#heard').innerHTML=(esc(buf)+(p?`<span class="p">${esc(p)}</span>`:''))||'…'}
function closeListen(){$('#listen').classList.add('hide');$('#mic').classList.remove('on');$('#jmic').textContent='用講的'}
function startTalk(where){
  if(!SR){status('這個瀏覽器不能用語音，請用 Chrome，或直接用打的。');return}
  target=where;buf='';paint('');
  rec=new SR();rec.lang='zh-TW';rec.interimResults=true;rec.continuous=true;
  rec.onresult=e=>{let p='';for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(r.isFinal)buf+=r[0].transcript;else p+=r[0].transcript}paint(p);if(target==='join')$('#jt').value=buf+p};
  rec.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed')status('沒有麥克風權限，請用打的。')};
  rec.onend=()=>{if(listening)finishTalk()};
  try{rec.start()}catch(err){status('麥克風開不起來，請用打的。');return}
  listening=true;
  if(where==='screen'){$('#listen').classList.remove('hide');$('#mic').classList.add('on')}else{$('#jmic').textContent='講完了'}
}
async function finishTalk(){
  if(!listening)return;listening=false;closeListen();
  const t=buf.trim();
  if(target==='join'){if(t)$('#jt').value=t;return}
  if(t){const m=await send(t);if(m)status(m)}
}
function stopTalk(){if(!listening)return;try{rec.stop()}catch(e){finishTalk()}setTimeout(()=>{if(listening)finishTalk()},1500)}
$('#mic').addEventListener('click',()=>listening?stopTalk():startTalk('screen'));
$('#doneBtn').addEventListener('click',stopTalk);
if(SR)$('#jmic').classList.remove('hide');
$('#jmic').addEventListener('click',()=>listening?stopTalk():startTalk('join'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){rd.classList.add('hide');if(listening)stopTalk()}});

try{new QRCode($('#qr'),{text:JOIN_URL,width:300,height:300,correctLevel:QRCode.CorrectLevel.M})}catch(e){$('#qr').textContent='QR code 載入失敗'}
setScene();
/* 一點點星空：靜態小星星，加幾顆會微微閃 */
function stars(){
  const c=$('#stars'),d=Math.min(2,window.devicePixelRatio||1),W=innerWidth,H=innerHeight;
  c.width=W*d;c.height=H*d;const g=c.getContext('2d');g.scale(d,d);
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const n=Math.round(W*H/9000);
  for(let i=0;i<n;i++){const x=rnd()*W,y=rnd()*H*.85,r=rnd()<.9?.6+rnd()*.5:1.1+rnd()*.6;g.globalAlpha=.15+rnd()*.45;g.fillStyle='#fff';g.beginPath();g.arc(x,y,r,0,7);g.fill()}
}
stars();
let st;addEventListener('resize',()=>{clearTimeout(st);st=setTimeout(stars,200)});
[[8,14],[22,6],[37,18],[63,9],[78,22],[91,12],[14,58],[86,52]].forEach(([x,y],i)=>{const e=document.createElement('i');e.className='tw';e.style.left=x+'%';e.style.top=y+'%';e.style.animationDelay=(i*0.7)+'s';document.body.appendChild(e)});
setInterval(()=>{si++;if(mode()==='screen')setScene();else renderJoin()},12000);
let rt;new ResizeObserver(()=>{clearTimeout(rt);rt=setTimeout(()=>{if(mode()==='screen')drawCloud()},150)}).observe($('#cloud'));
window.addEventListener('hashchange',show);
show();
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(mode()==='screen')drawCloud()});
if(!API_URL)status('還沒接上試算表：把 Apps Script 網址貼到 config.js。現在只會顯示訪談的範例字。');
load();setInterval(()=>{if(!document.hidden)load()},4000);
}
