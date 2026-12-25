const api='https://mckotest.ru/shbz-stats'
const onlineEdition=location.protocol==='https:'
const dayKey=()=>new Date(Date.now()+10800000).toISOString().slice(0,10)
const statsLink='<a href="#stats">Статистика группы →</a>'
const names=['Дроби','Корни','Произведения','Трёхзначные числа','Восьмеричная запись','Суммы цифр']
let running=null
function pauseClock(){
 if(!running||running.start===null)return
 running.ms+=performance.now()-running.start
 running.start=null
 save(running.key+'ms',String(running.ms))
}
function resumeClock(){
 if(running&&running.start===null&&!document.hidden)running.start=performance.now()
}
function leaveTask(){pauseClock();running=null}
document.addEventListener('visibilitychange',()=>document.hidden?pauseClock():resumeClock())
window.addEventListener('pagehide',pauseClock)
window.addEventListener('pageshow',resumeClock)
function answerSummary(b,k){
 const key='f'+b+k
 const seconds=read(key+'1')
 return '<label>Ваш ответ<input readonly id="'+key+'0" placeholder="Нет ответа"></label><b>'+(seconds?'Время решения · '+seconds+' с':'Без замера')+'</b><label style="display:block;margin-top:12px">Участник другого варианта решит быстрее или медленнее? Почему?<input id="'+key+'2" oninput="save(this.id,this.value)"></label>'
}
function beginTask(b,k){
 leaveTask()
 const key='f'+b+k
 const field=k===5?'<select required id="response"><option value="">Выберите ответ</option><option>Да</option><option>Нет</option></select>':'<input required id="response" autocomplete="off" placeholder="'+(k===0?'Несократимая дробь a/b':k===4?'Число или слово «нельзя»':'Введите число')+'">'
 prev.hidden=next.hidden=true
 view.innerHTML='<main><small>ВАРИАНТ '+('АБ'[b])+'　 /　 ЗАДАЧА '+(k+1)+' ИЗ 6</small><progress style="width:100%;accent-color:#6344cf" max="6" value="'+k+'"></progress><article><p>'+prompts[k]+'</p><h2>'+pairs[k][b]+'</h2><form id="solve"><label>Ответ'+field+'</label><p><button class="go">Ответить</button> <button type="button" id="skip">Пропустить</button></p></form><small>Идёт замер времени. В скрытой вкладке он приостановится.</small></article></main>'
 scrollTo(0,0)
 const input=document.getElementById('response')
 input.value=read(key+'draft')||read(key+'0')
 input.oninput=()=>{save(key+'draft',input.value);input.setCustomValidity('')}
 running={key,ms:Number(read(key+'ms')),start:null}
 resumeClock()
 function finish(skip){
  if(!running||running.key!==key)return
  if(!skip&&!input.value.trim()){input.setCustomValidity('Введите ответ');input.reportValidity();return}
  pauseClock()
  const seconds=Math.max(1,Math.round(running.ms/1000))
  save(key+'0',skip?'':input.value.trim())
  save(key+'1',skip||seconds>7200?'':String(seconds))
  save(key+'draft','')
  save(key+'done',skip?'skip':'ok')
  queueResult()
  render()
 }
 document.getElementById('solve').onsubmit=e=>{e.preventDefault();finish(false)}
 document.getElementById('skip').onclick=()=>finish(true)
}
function activeVariant(){
 const registered=read('assigned')
 if(registered==='0'||registered==='1')return Number(registered)
 return null
}
async function startExperiment(btn){
 btn.disabled=true
 const msg=document.getElementById('allocation')
 msg.textContent='Подбираем вариант…'
 try{
  let b=activeVariant()
  if(b===null&&onlineEdition){
   const id=read('browser')||crypto.randomUUID()
   save('browser',id)
   const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'assign',id}),signal:AbortSignal.timeout(10000)})
   if(!response.ok)throw Error()
   const data=await response.json()
   if(![0,1].includes(data.v)||data.day!==dayKey())throw Error()
   b=data.v
  }
  if(b===null)b=Math.floor(Math.random()*2)
  save('assigned',String(b))
  if(btn.isConnected&&location.hash==='#step-2')beginTask(b,0)
 }catch{
  msg.textContent='Не удалось получить вариант. Проверьте соединение и попробуйте ещё раз. Таймер не запущен.'
  btn.disabled=false
 }
}
function welcome(){
 next.textContent='К обсуждению →'
 return '<h1>Шесть задач</h1><article><h2>Как проходит эксперимент</h2><p>'+(onlineEdition?'Сервер распределит участников поровну между А и Б. На mckotest.ru отправится случайный код браузера. После каждой задачи автоматически передаются вариант, правильность ответа и время. Текст ответа и прогноз остаются в браузере. Сводка доступна по ссылке.':'В автономном режиме вариант выбирается случайно.')+' Вариант сохранится в этом браузере до конца дня.</p><p>Время считается с появления условия до нажатия «Ответить». Между задачами можно сделать паузу. Пропущенные задачи можно открыть снова.</p><button class="go" onclick="startExperiment(this)">Начать эксперимент</button><p id="allocation" role="status"></p></article>'
}
function testScreen(){
 const b=activeVariant()
 if(b===null)return welcome()
 const status=pairs.map((_,k)=>read('f'+b+k+'done'))
 const first=status.findIndex(s=>!s)
 const count=status.filter(x=>x==='ok').length
 const launch=(k,text)=>'<button class="go" onclick="beginTask('+b+','+k+')">'+text+'</button>'
 let html='<h1>Вариант '+('АБ'[b])+'</h1>'
 if(onlineEdition&&status.some(Boolean))html+='<p id="notice" role="status">'+syncLabel()+'</p>'
 if(first>=0){
  next.textContent='К обсуждению →'
  html+='<article><h2>'+(first?'Пройдено '+first+' из 6':'Как проходит эксперимент')+'</h2><p>Время считается автоматически от открытия задачи до нажатия «Ответить». Между задачами можно сделать паузу. Пропущенные задачи можно открыть снова, потраченное время сохранится. К следующей задаче переходите по кнопке «Открыть задачу».</p><p>После шестой задачи запишите прогнозы.</p>'+launch(first,(read('f'+b+first+'ms')?'Продолжить задачу ':'Открыть задачу ')+(first+1))+'</article>'
 }
 if(status.some(Boolean)){
  if(first<0)html+='<h2>Ответов · '+count+' из 6</h2><p>Сравните условия с участником другого варианта и запишите прогнозы. При исправлении ответа время двух попыток суммируется.</p>'

  html+=status.map((s,k)=>s?'<article><small>0'+(k+1)+'　'+names[k]+'</small><h2>'+pairs[k][b]+'</h2>'+answerSummary(b,k)+launch(k,s==='ok'?'Исправить ответ':'Вернуться к задаче')+'</article>':'').join('')

 }
 return html
}
function score(b,k,value){
 const x=value.trim().toLowerCase().replace(/\s+/g,'').replace('⁄','/')
 if(!x)return null
 if(k===4&&b)return +/^(нельзя|невозможно|некорректно|ошибка|нет|недопустимаязапись|невернаязапись|некорректнаязапись|недопустимо)$/.test(x)
 if(k===5)return +(x===(b?'нет':'да'))
 if(k===0)return +(x===pairs[k][b+2])
 return +(/^[+]?\d+([.,]0+)?$/.test(x)&&Number(x.replace(',','.'))===Number(pairs[k][b+2]))
}
let syncing=false,retryTimer,failed=false
function outstanding(){return Number(read('revision'))>Number(read('confirmed'))}
function syncLabel(){
 if(!outstanding())return 'Статистика обновлена. Пропуски не учитываются.'
 if(failed)return 'Нет подтверждения. Результат сохранён на устройстве. Повторим отправку автоматически, пока страница открыта.'
 return 'Обновляем статистику…'
}
function showSync(){
 const out=document.getElementById('notice')
 if(out)out.textContent=syncLabel()
}
function queueResult(){
 if(!onlineEdition)return
 save('revision',String(Math.max(Date.now(),Number(read('revision'))+1)))
 failed=false
 flushResults()
}
async function flushResults(){
 if(!onlineEdition||syncing||!outstanding())return
 const id=read('browser'),v=activeVariant(),day=dayKey(),rev=Number(read('revision'))
 if(!id||v===null)return
 clearTimeout(retryTimer)
 syncing=true
 const items=Array.from({length:6},(_,k)=>{
  const key='f'+v+k
  const mark=read(key+'done')==='ok'?score(v,k,read(key+'0')):null
  return mark===null?null:[mark,Number(read(key+'1'))||null]
 })
 try{
  const res=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,v,items,day,rev}),keepalive:true,signal:AbortSignal.timeout(10000)})
  if(!res.ok)throw Error()
  const receipt=await res.json()
  if(receipt.day!==day||receipt.rev!==rev)throw Error()
  if(day===dayKey())save('confirmed',String(Math.max(rev,Number(read('confirmed')))))
  failed=false
 }catch{failed=true}
 finally{
  syncing=false
  showSync()
  if(outstanding()){
   if(Number(read('revision'))!==rev)flushResults()
   else retryTimer=setTimeout(flushResults,8000)
  }
 }
}
window.addEventListener('pageshow',flushResults)
window.addEventListener('online',flushResults)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)flushResults()})
function panel(s,b){
 const pct=s.n?Math.round(s.right*100/s.n):0
 return '<div class="result"><strong>Вариант '+(b?'Б':'А')+'</strong><h2>'+(s.n?pct+'% верно':'Нет ответов')+'</h2><div class="track"><div style="width:'+pct+'%;background:'+(b?'#087968':'#6344cf')+'"></div></div><p>Верно '+s.right+' из '+s.n+'</p><b>'+(s.timed?'Медиана · '+String(s.median).replace('.',',')+' с':'Нет замеров')+'</b>　n = '+s.timed+'</div>'
}
let poll
function groupPage(){
 const k=Number(location.hash.split('-')[1]||0)
 const focus=Number.isInteger(k)&&k>=1&&k<=6?k:0
 label.textContent='Статистика группы';prev.hidden=next.hidden=true
 view.innerHTML='<main><small>ШЕСТЬ ПАР　 /　 СЕГОДНЯ ПО МОСКВЕ</small><h1>Результаты группы</h1><nav class="pick">'+['Все',1,2,3,4,5,6].map((n,j)=>'<a class="'+(focus===j?'go':'')+'" href="#stats-'+j+'">'+n+'</a>').join('')+'</nav><p id="totals">Загрузка…</p><div id="graphs"></div><p>Проценты считаем по ответившим. Для медианы берём все указанные времена к ответам, включая ошибочные. Время измеряется автоматически до ответа. Скрытая вкладка и паузы между заданиями не учитываются. Данные обновляются каждые 12 секунд.</p><a href="#step-16">К разбору ответов</a></main>'
 loadGroup(focus);poll=setInterval(()=>loadGroup(focus),12000)
}
async function loadGroup(focus){
 const target=document.getElementById('totals'),graphs=document.getElementById('graphs')
 try{
  const res=await fetch(api,{cache:'no-store',signal:AbortSignal.timeout(9000)})
  if(!res.ok)throw Error()
  const data=await res.json()
  const [a,b]=data.counts
  const total=(data.issued?'Начали · А — '+data.issued[0]+' · Б — '+data.issued[1]+'　 /　 ':'')+'Ответили хотя бы раз · А — '+a+' · Б — '+b+(data.complete?'　 /　 Все 6 · А — '+data.complete[0]+' · Б — '+data.complete[1]:'')
  if(target){
   target.textContent=total+' · '+data.day+' · обновлено в '+new Date().toLocaleTimeString('ru')
   graphs.innerHTML=data.pairs.map((s,j)=>focus&&j+1!==focus?'':'<article><a href="#stats-'+(j+1)+'">0'+(j+1)+'　'+names[j]+'</a><h2>'+prompts[j]+'</h2><section>'+s.map((v,t)=>'<div><p class="condition">'+pairs[j][t]+'</p>'+panel(v,t)+'</div>').join('')+'</section></article>').join('')
  }else if(location.hash==='#step-16'){
   data.pairs.forEach((s,k)=>{let el=document.getElementById('pair'+k);if(el)el.innerHTML='<section>'+s.map(panel).join('')+'</section><a href="#stats-'+(k+1)+'">Показать пару →</a>'})
  }
 }catch{if(target)target.textContent='Связь прервалась. Повторим запрос автоматически.'}
}
