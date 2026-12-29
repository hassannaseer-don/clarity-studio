let curFile=null;
const $=x=>document.getElementById(x),v=$('src'),c=$('cv'),ctx=c.getContext('2d'),ex=document.createElement('canvas'),ectx=ex.getContext('2d');
let url=null,res=720,rec=null,chunks=[],busy=false,stopped=false,raf=0,out=null,name='video',ac=null,mon=null,adst=null,t0=0;
const DEF={bright:100,contrast:105,sat:110,sharp:.5,denoise:0};
function filter(){const a=+$('sharp').value;$('kern').setAttribute('kernelMatrix',`0 ${-a} 0 ${-a} ${1+4*a} ${-a} 0 ${-a} 0`);
 return(a>0?'url(#sharpen) ':'')+`brightness(${$('bright').value}%) contrast(${$('contrast').value}%) saturate(${$('sat').value}%)`}
function paint(cv,cx,w,h){cx.filter=filter();cx.drawImage(v,0,0,w,h);cx.filter='none'}
let cmp=false;
function paintCompare(){const W=c.width,H=c.height,x=Math.round(W*$('split').value/100);
 ctx.filter='none';ctx.drawImage(v,0,0,W,H);
 ctx.save();ctx.beginPath();ctx.rect(x,0,W-x,H);ctx.clip();paint(c,ctx,W,H);ctx.restore();
 const u=Math.max(1,W/640);ctx.fillStyle='rgba(255,255,255,.95)';ctx.fillRect(x-u,0,2*u,H);
 ctx.beginPath();ctx.arc(x,H/2,9*u,0,7);ctx.fill();ctx.fillStyle='rgba(0,0,0,.6)';
 ctx.font=`600 ${13*u}px system-ui,sans-serif`;ctx.textBaseline='top';
 const tag=(t,tx,al)=>{ctx.textAlign=al;const w=ctx.measureText(t).width;ctx.fillRect(al==='left'?tx-6*u:tx-w-6*u,8*u,w+12*u,22*u);ctx.fillStyle='#fff';ctx.fillText(t,tx,13*u);ctx.fillStyle='rgba(0,0,0,.6)'};
 if(x>70*u)tag('Original',12*u,'left');if(W-x>70*u)tag('Enhanced',W-12*u,'right')}
function draw(){if(!v.videoWidth)return;if(c.width!==v.videoWidth||c.height!==v.videoHeight){c.width=v.videoWidth;c.height=v.videoHeight}if(cmp&&!busy)paintCompare();else paint(c,ctx,c.width,c.height);$('placeholder').style.display='none';c.style.display='block'}
function loop(){draw();if(!v.paused&&!v.ended)raf=requestAnimationFrame(loop)}
function setPreviewBtn(p){$('preview').textContent=p?'Pause preview':'Play preview'}
function audio(){if(ac)return;ac=new AudioContext();const s=ac.createMediaElementSource(v);mon=ac.createGain();adst=ac.createMediaStreamDestination();s.connect(mon);mon.connect(ac.destination);s.connect(adst)}
$('choose').onclick=()=>$('file').click();$('placeholderChoose').onclick=e=>{e.stopPropagation();$('file').click()};$('file').onchange=e=>load(e.target.files[0]);
$('screen').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click()}};
function load(f){if(!f)return;if(!f.type.startsWith('video/'))return progress(0,'That file is not a video. Choose an MP4, WebM or MOV file.');if(busy)return;
 if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);curFile=f;$('fast').disabled=false;name=f.name.replace(/\.[^.]+$/,'');v.src=url;v.load();setPreviewBtn(false);
 $('info').textContent=f.name+' · '+(f.size/1048576).toFixed(1)+' MB';$('export').disabled=false;$('preview').disabled=false;$('download').style.display='none';progress(0,'Ready to export');if($('projectStatus'))$('projectStatus').textContent='Video loaded'}
v.onloadedmetadata=()=>{$('info').textContent+=' · '+v.videoWidth+'×'+v.videoHeight+' · '+fmtT(v.duration);if($('specRes'))$('specRes').textContent=v.videoWidth+' × '+v.videoHeight;if($('specFps'))$('specFps').textContent='Browser metadata unavailable';if($('projectStatus'))$('projectStatus').textContent='Video loaded';draw()};
v.onerror=()=>progress(0,'This browser can’t play that file. Try an MP4 or WebM.');
function fmtT(s){s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
$('preview').onclick=()=>{if(busy)return;audio();ac.resume();mon.gain.value=1;if(v.paused){v.play();setPreviewBtn(true);loop()}else{v.pause();setPreviewBtn(false);draw()}};
v.addEventListener('ended',()=>{if(!busy)setPreviewBtn(false)});
[['bright','bv','%'],['contrast','cvv','%'],['sat','sv','%'],['sharp','shv',''],['denoise','dnsv',' / 10']].forEach(([a,b,s])=>$(a).oninput=()=>{$(b).textContent=$(a).value+s;if(!busy)draw()});
$('reset').onclick=()=>{for(const k in DEF)$(k).value=DEF[k];['bright','contrast','sat','sharp','denoise'].forEach(k=>$(k).dispatchEvent(new Event('input')))};
document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{if(busy)return;document.querySelectorAll('[data-r]').forEach(x=>x.setAttribute('aria-pressed',x===b));res=+b.dataset.r});
function progress(p,t){$('fill').style.width=p+'%';$('bar').setAttribute('aria-valuenow',Math.round(p));$('pct').textContent=Math.round(p)+'%';if(t)$('status').textContent=t}
function idle(){busy=false;cancelAnimationFrame(raf);$('export').disabled=false;$('stop').disabled=true;$('choose').disabled=false;$('preview').disabled=false}
function finish(){if(rec&&rec.state!=='inactive')rec.stop()}
$('export').onclick=async()=>{
 if(!v.src||busy)return;
 if(!window.MediaRecorder||!ex.captureStream)return progress(0,'Full-length browser export is not supported here. Use the latest Chrome or the desktop FFmpeg export.');
 if(!Number.isFinite(v.duration)||v.duration<=0||v.readyState<1)return progress(0,'Please wait until the video has fully loaded, then export again.');
 busy=true;stopped=false;$('export').disabled=true;$('stop').disabled=false;$('choose').disabled=true;$('preview').disabled=true;$('download').style.display='none';
 v.pause();setPreviewBtn(false);progress(0,'Preparing full-length export…');
 let stream=null, frameHandle=0, frameMode='raf', watchdog=null, ended=false, failed=false, lastTime=-1, lastAdvance=Date.now(), w=0, h=0;
 const cancelFrames=()=>{
  if(frameHandle){
   if(frameMode==='video'&&v.cancelVideoFrameCallback)v.cancelVideoFrameCallback(frameHandle);
   else cancelAnimationFrame(frameHandle);
   frameHandle=0;
  }
 };
 const cleanup=()=>{cancelFrames();if(watchdog)clearInterval(watchdog);v.removeEventListener('ended',onEnded);v.removeEventListener('error',onVideoError)};
 const onVideoError=()=>{failed=true;stopped=true;progress(0,'The source video stopped decoding during export. Try converting it to MP4 (H.264) first.');if(rec&&rec.state!=='inactive')rec.stop();else idle()};
 const drawExportFrame=()=>{
  if(!busy||!v.videoWidth||v.readyState<2)return;
  try{paint(ex,ectx,w,h)}catch(e){failed=true;stopped=true;progress(0,'Could not render a video frame. Try 720p or a supported MP4 file.');if(rec&&rec.state!=='inactive')rec.stop()}
 };
 const scheduleFrame=()=>{
  if(!busy||ended)return;
  if(typeof v.requestVideoFrameCallback==='function'){
   frameMode='video';
   frameHandle=v.requestVideoFrameCallback(()=>{drawExportFrame();scheduleFrame()});
  }else{
   frameMode='raf';
   frameHandle=requestAnimationFrame(()=>{drawExportFrame();scheduleFrame()});
  }
 };
 const onEnded=()=>{
  if(ended||!busy)return;
  ended=true;
  drawExportFrame();
  // Let the final canvas frame enter the recorder before flushing the container.
  setTimeout(()=>{if(rec&&rec.state!=='inactive')rec.stop()},700);
 };
 try{
  // Wait for a real seek completion, including the case where the user previewed
  // the clip and the browser has not yet decoded frame zero.
  if(v.currentTime>0.001){
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Could not rewind the video. Reload it and try again.')),10000);
    const done=()=>{clearTimeout(timer);v.removeEventListener('seeked',done);resolve()};
    v.addEventListener('seeked',done,{once:true});v.currentTime=0;
   });
  }
  if(v.readyState<2){
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('The first video frame did not load in time. Try another video format.')),15000);
    const ready=()=>{clearTimeout(timer);v.removeEventListener('loadeddata',ready);resolve()};
    v.addEventListener('loadeddata',ready,{once:true});
    if(v.readyState>=2)ready();
  });
  }
  h=res;w=Math.max(2,Math.round(res*v.videoWidth/v.videoHeight/2)*2);
  ex.width=w;ex.height=h;drawExportFrame();
  stream=ex.captureStream(30);
  try{
   audio();await ac.resume();mon.gain.value=0;
   adst.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
  }catch(e){/* Silent video is still exportable if WebAudio is unavailable. */}
  const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:res>=2160?35e6:res>=1080?12e6:6e6}:{});
  chunks=[];
  rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
  rec.onerror=()=>{failed=true;stopped=true;progress(0,'The browser recorder failed. Keep this tab open and try 720p.');cleanup();if(rec&&rec.state!=='inactive')rec.stop();else idle()};
  rec.onstop=()=>{
   cleanup();
   const blob=new Blob(chunks,{type:rec.mimeType||'video/webm'});
   if(out){URL.revokeObjectURL(out);out=null}
   if(blob.size===0||!ended||stopped||failed){
    progress(0,blob.size===0?'No video data was recorded. Try the desktop FFmpeg export.': 'Export did not reach the end of the source video. No incomplete file was offered as a finished export.');
    $('download').style.display='none';
   }else{
    out=URL.createObjectURL(blob);
    const d=$('download');d.href=out;d.download=name+'-enhanced-'+res+'p.webm';d.style.display='inline-flex';
    progress(100,'Full video export complete · '+fmtT(v.duration));if($('projectStatus'))$('projectStatus').textContent='Export complete';
   }
   idle();
   try{v.currentTime=0;if(mon)mon.gain.value=1;v.onseeked=()=>{v.onseeked=null;draw()}}catch(e){}
   if(stream)stream.getTracks().forEach(t=>t.stop());
  };
  v.addEventListener('ended',onEnded,{once:true});
  v.addEventListener('error',onVideoError,{once:true});
  rec.start(1000);
  scheduleFrame();
  await v.play();
  lastTime=v.currentTime;lastAdvance=Date.now();
  watchdog=setInterval(()=>{
   if(!busy||!rec||rec.state==='inactive')return;
   if(v.currentTime>lastTime+0.02){lastTime=v.currentTime;lastAdvance=Date.now()}
   const p=Math.min(99,v.duration?v.currentTime/v.duration*100:0);
   progress(p,'Enhancing full video… '+fmtT(v.currentTime)+' / '+fmtT(v.duration));
   if(v.ended||v.currentTime>=v.duration-0.03)onEnded();
   // Never silently produce a short clip if the browser pauses playback mid-export.
   else if(v.paused&&Date.now()-lastAdvance>5000){
    failed=true;stopped=true;progress(0,'Playback paused before the video ended. Keep the app in the foreground, then retry export.');
    if(rec&&rec.state!=='inactive')rec.stop();
   }
  },500);
 }catch(e){
  failed=true;stopped=true;
  if(rec&&rec.state!=='inactive')rec.stop();
  else{if(stream)stream.getTracks().forEach(t=>t.stop());cleanup();idle()}
  progress(0,e.message||'Export could not start. Try again.');
 }
};
$('stop').onclick=()=>{stopped=true;v.pause();finish()};
const sc=$('screen');['dragenter','dragover'].forEach(n=>sc.addEventListener(n,e=>{e.preventDefault();sc.classList.add('over')}));
['dragleave','drop'].forEach(n=>sc.addEventListener(n,e=>{e.preventDefault();sc.classList.remove('over')}));
sc.addEventListener('drop',e=>load(e.dataTransfer.files[0]));
window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue=''}if(url)URL.revokeObjectURL(url);if(out)URL.revokeObjectURL(out)});

const alog=$('alog');
function say(t,w){const d=document.createElement('div');d.className='msg '+w;d.textContent=t;alog.appendChild(d);alog.scrollTop=alog.scrollHeight}
function setVal(k,x){const el=$(k);x=Math.min(+el.max,Math.max(+el.min,x));el.value=Math.round(x*10)/10;el.dispatchEvent(new Event('input'))}
function setRes(r){const b=document.querySelector('[data-r="'+r+'"]');if(b)b.click()}
function seek(t){return new Promise(ok=>{const to=setTimeout(ok,2000);v.onseeked=()=>{clearTimeout(to);v.onseeked=null;ok()};v.currentTime=t})}
const sm=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
async function analyze(){const W=160,H=Math.max(2,Math.round(160*v.videoHeight/v.videoWidth)),n=6;sm.canvas.width=W;sm.canvas.height=H;let m=0,sd=0,sa=0,lp=0;
 for(let i=0;i<n;i++){await seek(v.duration*(i+.5)/n);sm.drawImage(v,0,0,W,H);const d=sm.getImageData(0,0,W,H).data,N=W*H,y=new Float32Array(N);let sum=0,ss=0;
  for(let p=0;p<N;p++){const r=d[p*4],g=d[p*4+1],b=d[p*4+2],l=.2126*r+.7152*g+.0722*b;y[p]=l;sum+=l;const mx=Math.max(r,g,b);ss+=mx?(mx-Math.min(r,g,b))/mx:0}
  const mean=sum/N;let vr=0,lv=0,c=0;for(let p=0;p<N;p++)vr+=(y[p]-mean)**2;
  for(let j=1;j<H-1;j++)for(let k=1;k<W-1;k++){const q=j*W+k,l=4*y[q]-y[q-1]-y[q+1]-y[q-W]-y[q+W];lv+=l*l;c++}
  m+=mean/n;sd+=Math.sqrt(vr/N)/n;sa+=ss/N/n;lp+=lv/c/n}
 await seek(0);draw();return{brightness:Math.round(m),contrastSpread:Math.round(sd),saturation:+sa.toFixed(2),sharpnessScore:Math.round(lp)}}
function autoSettings(s){const cl=(x,a,b)=>Math.min(b,Math.max(a,x));
 return{bright:Math.round(cl(100+(118-s.brightness)/118*80,70,140)),contrast:Math.round(cl(100+(55-s.contrastSpread)*.9,90,150)),sat:Math.round(cl(100+(.35-s.saturation)*200,85,150)),sharp:s.sharpnessScore<30?1.2:s.sharpnessScore<80?.8:s.sharpnessScore<200?.4:.2}}
function summary(){return `Brightness ${$('bright').value}%, contrast ${$('contrast').value}%, saturation ${$('sat').value}%, sharpness ${$('sharp').value}, noise reduction ${$('denoise').value}/10 (Fast MP4 only).`}
function applyS(o){['bright','contrast','sat','sharp'].forEach(k=>{if(typeof o[k]==='number')setVal(k,o[k])});if([720,1080,2160].includes(o.res))setRes(o.res)}
function local(t){t=t.toLowerCase();if(/reset|default/.test(t)){$('reset').click();return'Adjustments reset to the defaults.'}
 let hit=false;const r=t.match(/4k|2160|1080|full ?hd|720/);if(r){setRes(/4k|2160/.test(r[0])?2160:/1080|full/.test(r[0])?1080:720);hit=true}
 const rules=[['bright',/bright|roshan|ujal|light|dark|andhera/,10],['contrast',/contrast/,10],['sat',/colou?r|saturat|rang|vivid|dull/,15],['sharp',/sharp|clear|clarity|saaf|blur/,.3],['denoise',/noise|denoise|grain|noisy/,2]];
 t.split(/,| and | aur | but | lekin /).forEach(c=>{const sign=/less|lower|reduce|decrease|down|kam|dark|andhera|soft|halka/.test(c)?-1:1,mul=/very|much|bohat|bahut/.test(c)?2:1;
  rules.forEach(([k,re,st])=>{if(re.test(c)){setVal(k,+$(k).value+sign*st*mul);hit=true}})});
 return hit?'Done. '+summary()+' Use Play preview to check the look.':'I didn’t catch that. Try “auto enhance”, “brighter”, “less contrast”, “more color”, “sharper” or “4K”.'}
async function askClaude(text,stats){const cur={bright:+$('bright').value,contrast:+$('contrast').value,sat:+$('sat').value,sharp:+$('sharp').value,res};
 const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':$('akey').value.trim(),'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-sonnet-5-5',max_tokens:400,
  system:'You control a video enhancer. Reply with ONLY a JSON object: {"bright":50-150,"contrast":50-160,"sat":0-180,"sharp":0-2,"res":720|1080|2160,"message":"one or two short sentences explaining the changes, in the same language the user wrote in"}. 100 is neutral for bright, contrast and sat. Omit keys you do not want to change.',
  messages:[{role:'user',content:JSON.stringify({instruction:text,currentSettings:cur,videoMeasurements:stats})}]})});
 if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json(),tx=j.content.map(b=>b.text||'').join(''),m=tx.match(/\{[\s\S]*\}/);if(!m)throw new Error('bad reply');return JSON.parse(m[0])}
let thinking=false;
async function send(text){text=text.trim();if(!text||thinking)return;say(text,'me');$('ain').value='';
 if(busy)return say('An export is running. Ask me again when it finishes.','bot');thinking=true;$('asend').disabled=true;
 try{const hasV=v.videoWidth>0,wantsAuto=/auto|enhance|fix|improve|behtar|theek|analy/i.test(text)&&!/bright|contrast|colou?r|sharp|saturat/i.test(text);
  let stats=null;if((wantsAuto||$('akey').value.trim())&&hasV){say('Analyzing your video…','bot');stats=await analyze()}
  if($('akey').value.trim()){try{const o=await askClaude(text,stats);applyS(o);say((o.message||'Done.')+'\n'+summary(),'bot');return}catch(e){say('Claude couldn’t be reached ('+e.message+'). Using the built-in assistant instead.','bot')}}
  if(wantsAuto){if(!hasV)say('Load a video first so I can measure it.','bot');else{const o=autoSettings(stats);applyS(o);say(`Measured average brightness ${stats.brightness}/255, contrast spread ${stats.contrastSpread}, saturation ${stats.saturation}.\nI set: ${summary()}`,'bot')}}
  else say(local(text),'bot')}
 catch(e){say('Something went wrong while analyzing the video. Try again.','bot')}
 finally{thinking=false;$('asend').disabled=false}}
$('asend').onclick=()=>send($('ain').value);$('ain').onkeydown=e=>{if(e.key==='Enter')send($('ain').value)};
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>send(b.dataset.q));
/* Fast export: sends the video to the Python server (ffmpeg) and gets back an MP4. Shown only when the server is running. */
(async()=>{try{const r=await fetch('api/health');const j=await r.json();if(j.ffmpeg){$('fast').hidden=false;$('fmt').textContent+=' · MP4 via server'}}catch(e){}})();
$('fast').onclick=async()=>{if(!curFile||busy)return;busy=true;$('export').disabled=$('fast').disabled=true;$('download').style.display='none';progress(40,'Uploading and enhancing on the server…');
 const fd=new FormData();fd.append('video',curFile);fd.append('res',res);['bright','contrast','sat','sharp','denoise'].forEach(k=>fd.append(k,$(k).value));
 try{const r=await fetch('api/enhance',{method:'POST',body:fd});if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(e.error||'HTTP '+r.status)}
  const b=await r.blob();if(out)URL.revokeObjectURL(out);out=URL.createObjectURL(b);const d=$('download');d.href=out;d.download=name+'-enhanced-'+res+'p.mp4';d.style.display='inline-flex';progress(100,'Export complete (MP4)');if($('projectStatus'))$('projectStatus').textContent='Export complete'}
 catch(e){progress(0,'Server export failed: '+e.message)}
 finally{idle();$('fast').disabled=false}};

/* Before / after compare */
function setCompare(on){cmp=on;$('compare').setAttribute('aria-pressed',on);$('cmpbar').hidden=!on;if(v.videoWidth)draw()}
$('compare').onclick=()=>{if(!busy)setCompare(!cmp)};$('split').oninput=()=>{if(!busy)draw()};
const _load=load;load=function(f){_load(f);if(f&&f.type.startsWith('video/'))$('compare').disabled=false};
/* Quick looks */
const LOOKS={natural:{bright:100,contrast:105,sat:110,sharp:.5},vivid:{bright:104,contrast:115,sat:140,sharp:.7},cinematic:{bright:94,contrast:122,sat:88,sharp:.4},
 clean:{bright:114,contrast:102,sat:106,sharp:.9},night:{bright:132,contrast:112,sat:116,sharp:1},soft:{bright:103,contrast:94,sat:95,sharp:0}};
document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{if(busy)return;const o=LOOKS[b.dataset.p];for(const k in o)setVal(k,o[k]);progress(+$('fill').style.width.replace('%','')||0,$('status').textContent)});
/* Tap the preview area to choose a video; friendlier wording on touch screens */
$('screen').addEventListener('click',()=>{if(!v.src)$('file').click()});
if(matchMedia('(hover:none)').matches){const ph=$('placeholder');ph.querySelector('strong').textContent='Tap to choose a video';ph.lastChild.textContent='MP4, WebM or MOV from your phone.'}

/* Phone tabs */
const lay=document.querySelector('.layout');
function showTab(t){lay.dataset.tab=t;document.querySelectorAll('#tabs [data-t]').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===t))}
document.querySelectorAll('#tabs [data-t]').forEach(b=>b.onclick=()=>showTab(b.dataset.t));
['export','fast'].forEach(id=>$(id).addEventListener('click',()=>{if(matchMedia('(max-width:860px)').matches)showTab('export')}));
/* Share or save the finished file (shown only where the browser can share files) */
new MutationObserver(()=>{const d=$('download');if(!d.href.startsWith('blob:'))return;
 const f=new File([],'x.webm',{type:'video/webm'});$('share').hidden=!(navigator.canShare&&navigator.canShare({files:[f]}))}).observe($('download'),{attributes:true,attributeFilter:['href']});
$('share').onclick=async()=>{try{const d=$('download'),b=await (await fetch(d.href)).blob(),f=new File([b],d.download||'clarity-enhanced.webm',{type:b.type});
 await navigator.share({files:[f],title:'Enhanced video'})}catch(e){if(e&&e.name!=='AbortError')progress(100,'Sharing is not available here. Use Download.')}};


/* Export Hub interface: keep the header and output summary in sync with real editor state. */
function syncResolution(){
 const label=res===2160?'3840 × 2160':res===1080?'1920 × 1080':'1280 × 720';
 const short=res===2160?'4K · 2160p':res===1080?'Full HD · 1080p':'HD · 720p';
 if($('specRes'))$('specRes').textContent=label;
 if($('outputRes'))$('outputRes').textContent=short;
}
document.querySelectorAll('[data-r]').forEach(b=>b.addEventListener('click',syncResolution));
document.querySelectorAll('[data-p]').forEach(b=>b.addEventListener('click',()=>{
 document.querySelectorAll('.preset-card').forEach(x=>x.classList.toggle('selected',x===b));
 document.querySelectorAll('.preset-card .check').forEach(x=>x.remove());
 const tick=document.createElement('span');tick.className='check';tick.textContent='✓';b.appendChild(tick)
}));
const originalLoadForHub=load;
load=function(f){
 originalLoadForHub(f);
 if(!f||!f.type.startsWith('video/'))return;
 if($('fileNameLabel'))$('fileNameLabel').textContent=f.name.replace(/\.[^.]+$/,'');
 if($('fileSizeLabel'))$('fileSizeLabel').textContent=(f.size/1048576).toFixed(1)+' MB · Source video';
};
v.addEventListener('timeupdate',()=>{
 if($('timeLabel'))$('timeLabel').textContent=fmtT(v.currentTime)+' / '+fmtT(v.duration||0);
});
syncResolution();
