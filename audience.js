const api='https://mckotest.ru/shbz-stats'
const onlineEdition=location.protocol==='https:'
const dayKey=()=>new Date(Date.now()+10800000).toISOString().slice(0,10)
const statsLink='<a href="#stats">Статистика группы →</a>'
const names=['Дроби','Корни','Произведения','Трёхзначные числа','Восьмеричная запись','Суммы цифр']
function question(b,k){
 const id='f'+b+k,bind=j=>' id="'+id+j+'" oninput="save(this.id,this.value);dirty()"'
 const answer=k===5?'<select'+bind(0)+'><option value="">Выберите ответ</option><option>Да</option><option>Нет</option></select>':'<input'+bind(0)+' autocomplete="off" placeholder="'+(k===0?'Несократимая дробь a/b':k===4?'Число или слово «нельзя»':'Введите число')+'">'
 return '<label>Ответ'+answer+'</label><label>Время в секундах, если замеряли<input type="number" min="1" max="7200" inputmode="numeric"'+bind(1)+'></label><label>Сосед решит быстрее или медленнее? Почему?<input'+bind(2)+'></label>'
}
function dirty(){const out=document.getElementById('notice');if(out)out.textContent='Изменения сохранены на устройстве. Чтобы обновить статистику, отправьте результат.'}
function submission(b){
 return '<article id="submission"><h2>Итоги · вариант '+(b?'Б':'А')+'</h2>'+(onlineEdition?'<p>На mckotest.ru уйдут только вариант, отметки верно / неверно, время и случайный код браузера. Пропуски не учитываются. Сводка доступна всем по ссылке. Повторная отправка заменяет весь предыдущий вариант за сегодня.</p><button class="go" onclick="submitGroup(this,'+b+')">Отправить в статистику группы</button><p role="status" id="notice">'+(read('sent')?'Последняя отправка · '+read('sent'):'')+'</p>':'Для отправки откройте <a href="https://neonco.github.io/shbz-facets/#step-2">онлайн-версию</a>.')+'</article>'
}
function score(b,k,value){
 const x=value.trim().toLowerCase().replace(/\s+/g,'').replace('⁄','/')
 if(!x)return null
 if(k===4&&b)return +/^(нельзя|невозможно|некорректно|ошибка|нет|недопустимаязапись|невернаязапись|некорректнаязапись|недопустимо)$/.test(x)
 if(k===5)return +(x===(b?'нет':'да'))
 if(k===0)return +(x===pairs[k][b+2])
 return +(/^[+]?\d+([.,]0+)?$/.test(x)&&Number(x.replace(',','.'))===Number(pairs[k][b+2]))
}
async function submitGroup(btn,v){
 const out=document.getElementById('notice'),items=[]
 for(let k=0;k<6;k++){
  const get=j=>document.getElementById('f'+v+k+j)
  const mark=score(v,k,get(0).value)
  if(!get(1).reportValidity())return
  items.push(mark===null?null:[mark,Number(get(1).value)||null])
 }
 const n=items.filter(Boolean).length
 if(!n){out.textContent='Сначала укажите хотя бы один ответ.';return}
 btn.disabled=true;out.textContent='Отправляем…'
 try{
  const id=read('browser')||crypto.randomUUID();save('browser',id)
  const res=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,v,items}),signal:AbortSignal.timeout(10000)})
  if(!res.ok)throw Error()
  const receipt=(v?'Б':'А')+' · '+n+' из 6 · '+new Date().toLocaleTimeString('ru')
  save('sent',receipt);out.textContent='Принято · '+receipt
 }catch{out.textContent='Нет подтверждения. Ответы остались в браузере. Проверьте связь и отправьте ещё раз.'}
 finally{btn.disabled=false}
}
function panel(s,b){
 const pct=s.n?Math.round(s.right*100/s.n):0
 return '<div class="result"><strong>Вариант '+(b?'Б':'А')+'</strong><h2>'+(s.n?pct+'% верно':'Нет ответов')+'</h2><div class="track"><div style="width:'+pct+'%;background:'+(b?'#087968':'#6344cf')+'"></div></div><p>Верно '+s.right+' из '+s.n+'</p><b>'+(s.timed?'Медиана · '+String(s.median).replace('.',',')+' с':'Нет замеров')+'</b>　n = '+s.timed+'</div>'
}
let poll
function groupPage(){
 const k=Number(location.hash.split('-')[1]||0)
 const focus=Number.isInteger(k)&&k>=1&&k<=6?k:0
 label.textContent='Статистика группы';prev.hidden=next.hidden=true
 view.innerHTML='<main><small>ШЕСТЬ ПАР　 /　 СЕГОДНЯ ПО МОСКВЕ</small><h1>Результаты группы</h1><nav class="pick">'+['Все',1,2,3,4,5,6].map((n,j)=>'<a class="'+(focus===j?'go':'')+'" href="#stats-'+j+'">'+n+'</a>').join('')+'</nav><p id="totals">Загрузка…</p><div id="graphs"></div><p>Проценты считаем по ответившим. Для медианы берём все указанные времена к ответам, включая ошибочные. Время измеряли сами участники. Данные обновляются каждые 12 секунд.</p><a href="#step-16">К разбору ответов</a></main>'
 loadGroup(focus);poll=setInterval(()=>loadGroup(focus),12000)
}
async function loadGroup(focus){
 const target=document.getElementById('totals'),graphs=document.getElementById('graphs')
 try{
  const res=await fetch(api,{cache:'no-store',signal:AbortSignal.timeout(9000)})
  if(!res.ok)throw Error()
  const data=await res.json()
  const [a,b]=data.counts
  const total='Участников · '+(a+b)+'　 А — '+a+' · Б — '+b
  if(target){
   target.textContent=total+' · '+data.day+' · обновлено в '+new Date().toLocaleTimeString('ru')
   graphs.innerHTML=data.pairs.map((s,j)=>focus&&j+1!==focus?'':'<article><a href="#stats-'+(j+1)+'">0'+(j+1)+'　'+names[j]+'</a><h2>'+prompts[j]+'</h2><section>'+s.map((v,t)=>'<div><p class="condition">'+pairs[j][t]+'</p>'+panel(v,t)+'</div>').join('')+'</section></article>').join('')
  }else if(location.hash==='#step-16'){
   data.pairs.forEach((s,k)=>{let el=document.getElementById('pair'+k);if(el)el.innerHTML='<section>'+s.map(panel).join('')+'</section><a href="#stats-'+(k+1)+'">Показать пару →</a>'})
  }
 }catch{if(target)target.textContent='Связь прервалась. Повторим запрос автоматически.'}
}
