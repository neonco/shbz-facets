'use strict'
const $=id=>document.getElementById(id)
const math=s=>s.replace(/\$([^$]+)\$/g,(_,formula)=>katex.renderToString(formula))
const tag=(ok,s)=>'<div class="readout '+(ok?'ok':'bad')+'">'+s+'</div>'
const letters='ABCDEFGH',cities=[...letters],startPos=[[54,196],[184,52],[179,310],[326,192],[463,54],[454,345],[596,192],[706,192]]
let edges,xy,selected,step,graphSpec,progSpec
for(const id of ['from','to','must','avoid']){
 $(id).innerHTML=(['must','avoid'].includes(id)?['',...cities.slice(1,-1)]:cities).map(x=>'<option value="'+x+'">'+(x||'Нет')+'</option>').join('')
}
$('from').value='B';$('to').value='D'
function resetGraph(i){
 edges=new Set(('AB AC BC '+(i?'CG':'BD')+' CD DE DF DG EF EG FG GH').split(' '))
 $('must').value=$('avoid').value=''
 layoutGraph();refresh()
}
function layoutGraph(){xy=startPos.map(v=>v.slice());selected='';draw()}
function draw(){
 let svg='<defs><marker id="head" refX="6" refY="3" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill="#584495"/></marker></defs>'
 for(const [a,b] of edges){
  const [x,y]=xy[letters.indexOf(a)],[u,v]=xy[letters.indexOf(b)],l=Math.hypot(u-x,v-y),dx=(u-x)/l,dy=(v-y)/l
  svg+='<line stroke="#584495" stroke-width="3" marker-end="url(#head)" x1="'+(x+28*dx)+'" y1="'+(y+28*dy)+'" x2="'+(u-31*dx)+'" y2="'+(v-31*dy)+'"/>'
 }
 cities.forEach((v,i)=>{
  let color=v===selected?'#2a1749':v===$('avoid').value?'#ad341a':v===$('must').value?'#007965':i===step?'#245ac9':'#6223ce'
  svg+='<g data-city="'+v+'" transform="translate('+xy[i]+')"><circle r="28" fill="'+color+'"/><text fill="white" text-anchor="middle" y="10" font-size="29">'+v+'</text></g>'
 })
 $('board').innerHTML=svg
 $('editStatus').textContent=selected?'Выбрана '+selected+'. Нажмите вторую вершину.':''
}
let drag
function point(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform($('board').getScreenCTM().inverse())}
$('board').onpointerdown=e=>{
 const node=e.target.closest('g');if(!node||drag)return
 drag={v:node.dataset.city,id:e.pointerId,p:point(e)};$('board').setPointerCapture(e.pointerId)
}
$('board').onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const p=point(e);if(!drag.moved&&Math.hypot(p.x-drag.p.x,p.y-drag.p.y)<8)return
 drag.moved=true
 const i=letters.indexOf(drag.v),x=Math.max(32,Math.min(728,p.x)),y=Math.max(32,Math.min(363,p.y))
 if(xy.every(([u,v],j)=>j===i||Math.hypot(x-u,y-v)>84)){xy[i]=[x,y];draw()}
}
$('board').onpointercancel=()=>drag=null
$('board').onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const {v,moved}=drag;drag=null
 if(moved)return
 if(selected&&selected!==v)toggle(selected,v)
 else{selected=selected?'':v;draw()}
}
function toggle(a,b){
 if(a===b){$('editStatus').textContent='Выберите разные вершины.';return}
 const k=[a,b].sort().join('')
 if(edges.has(k))edges.delete(k);else edges.add(k)
 selected='';refresh();$('editStatus').textContent=k+(edges.has(k)?' добавлена':' удалена')
}
$('toggleEdge').onclick=()=>toggle($('from').value,$('to').value)
for(const id of ['must','avoid','roadCheck','condCheck'])$(id).onchange=refresh
function analyze(m,f){
 const full=Object.fromEntries(cities.map(v=>[v,0])),hits={...full},lines=[]
 for(const v of cities){
  const prev=cities.filter(u=>edges.has(u+v)),sum=t=>prev.reduce((s,u)=>s+t[u],0)
  full[v]=v===f?0:v==='A'?1:sum(full)
  hits[v]=v===f?0:!m||v===m?full[v]:sum(hits)
  const terms=v===f?'запрет':v==='A'?'старт':prev.map(u=>u+' ('+full[u]+')').join(' + ')||'нет входов'
  lines.push(v+' · '+terms+' = '+full[v]+(m?' · через '+m+' — '+hits[v]:''))
 }
 const routes=[]
 function visit(path){
  const u=path.at(-1)
  if(u==='H'){routes.push(path);return}
  for(const v of cities)if(edges.has(u+v))visit(path+v)
 }
 visit('A')
 const count=(via,skip)=>routes.filter(p=>(!via||p.includes(via))&&(!skip||!p.includes(skip))).length
 return {lines,key:hits.H,ref:count(m,f),withoutM:count('',f),withoutF:count(m,''),lost:cities.filter(v=>!routes.some(p=>p.includes(v)))}
}
function refresh(){step=-1;showStep();validateGraph()}
function showStep(){
 draw()
 const lines=analyze($('must').value,$('avoid').value).lines
 $('stepText').textContent=step<0?'Начните с одного пути нулевой длины в A.':lines[step]
 $('history').innerHTML=lines.slice(0,Math.max(0,step)).join('<br>')
 $('advance').disabled=step===7
}
$('advance').onclick=()=>{step++;showStep()}
$('finish').onclick=()=>{step=7;showStep()}
$('restart').onclick=()=>{step=-1;showStep()}
function validateGraph(){
 const m=$('must').value,f=$('avoid').value,{key,ref,withoutM,withoutF,lost}=analyze(m,f),roads=[...edges].sort().join(', ')
 $('roads').textContent='Дороги ('+edges.size+') — '+(roads||'нет')
 let errors=[]
 if(m&&m===f)errors.push('Один город обязателен и запрещён.')
 if(lost.length)errors.push('Вне маршрутов A–H до ограничений — '+lost.join(', ')+'.')
 if(!key)errors.push('Нет подходящих маршрутов.')
 if(key!==ref)errors.push('Два решения расходятся.')
 if($('roadCheck').checked&&edges.size===key)errors.push('Подсчёт дорог даёт верный ответ.')
 if($('condCheck').checked){
  if(m&&key===withoutM)errors.push('Требование пройти через '+m+' ничего не меняет.')
  if(f&&key===withoutF)errors.push('Запрет '+f+' ничего не меняет.')
 }
 const stmt='Сколько путей из A в H по направленным дорогам '+(roads||'∅')+'?'+(m?' Пройдите через '+m+'.':'')+(f?' Исключите '+f+'.':'')
 const checks='Есть путь, каждый город лежит на маршруте до ограничений. Оба алгоритма дают один ответ.'+($('roadCheck').checked?' Ключ отличается от числа дорог.':'')+($('condCheck').checked?' Каждая выбранная точка влияет на ответ.':'')
 graphSpec=[stmt,'Подсчёт путей в ориентированном ациклическом графе','Сложить числа путей по входящим дорогам и учесть ограничения','Восемь вершин A–H. Только рёбра по алфавиту.','Набор дорог, обязательный и запрещённый города',checks,'По вершинам, отдельно учитывая посещение обязательного города. Ключ — '+key,'Посчитать дороги ('+edges.size+') или пропустить условие.','Перебрать все маршруты и отфильтровать по посещённым городам. '+(errors.join(' ')||'Проверки пройдены.')]
 $('verdict').innerHTML=tag(!errors.length,errors.length?'Отклонить. '+errors.join(' '):'Проходит выбранные проверки.')+'<p>По вершинам — '+key+'. Перебором — '+ref+'. Дорог — '+edges.size+'.</p>'+(m?'<p>Без требования пройти через '+m+' — '+withoutM+'.</p>':'')+(f?'<p>Без запрета '+f+' — '+withoutF+'.</p>':'')+'<p class="compact">Эти проверки не измеряют трудность для класса.</p>'
}
function batch(){
 const commands=Array.from($('rules').querySelectorAll('input[type=checkbox]')).map((el,i)=>el.checked?i:-1).filter(i=>i>=0)
 if(!commands.length){$('funnel').textContent='Выберите команды.';return}
 // F(a,b) for each pair, including the empty program on the diagonal.
 const F=Array.from({length:77},()=>Array(77).fill(0))
 for(let a=12;a<=76;a++){
  F[a][a]=1
  for(const cmd of commands){
   const b=[a-3,a-8,Math.floor(a/2)][cmd]
   for(let i=12;i<=b;i++)F[a][i]+=F[b][i]
  }
 }
 const counts=[0,0,0,0,0]
 for(let v=13;v<=75;v++)for(let k=13;k<=75;k++){
  counts[0]++
  if(v===k)continue
  counts[1]++
  const withV=F[76][v]*F[v][12],withK=F[76][k]*F[k][12]
  const h=Math.max(v,k),l=Math.min(v,k)
  const key=withV-F[76][h]*F[h][l]*F[l][12]
  if(!key)continue
  counts[2]++
  if(key===withV)continue
  counts[3]++
  if(key===F[76][12]-withK)continue
  counts[4]++
 }
 $('funnel').innerHTML=['Все упорядоченные пары','Точки различны','Есть хотя бы одна программа','Запрет меняет ответ','Оба условия меняют ответ'].map((t,i)=>'<p>'+t+' · <b>'+counts[i]+'</b><progress value="'+counts[i]+'" max="3969"></progress></p>').join('')
}
function program(){
 batch()
 const v=+$('via').value,k=+$('skip').value,ops=Array.from($('rules').querySelectorAll('[type=checkbox]')).map((el,i)=>el.checked?i:-1).filter(i=>i>=0)
 $('sendProg').disabled=true
 if(!ops.length||![v,k].every(n=>Number.isInteger(n)&&n>=13&&n<=75)||v===k){$('progResult').textContent='Выберите хотя бы одну команду и две разные целые точки от 13 до 75.';return}
 const next=x=>ops.map(i=>[x-3,x-8,Math.floor(x/2)][i])
 function paths(a,b,skip){
  let ways=Array(a+1).fill(0);ways[b]=1
  for(let i=b+1;i<=a;i++)if(i!==skip)ways[i]=next(i).reduce((s,j)=>s+ways[j],0)
  return ways[a]
 }
 const l=paths(76,v,k),r=paths(v,12,k),ans=l*r,woK=paths(76,v)*paths(v,12),woV=paths(76,12,k)
 function count(x,seen){
  if(x===k||x<12)return 0
  if(x===12)return +seen
  return next(x).reduce((s,y)=>s+count(y,seen||x===v),0)
 }
 const ref=count(76,false),errors=[]
 if(ans!==ref)errors.push('Проверки расходятся.')
 if(!ans)errors.push('Нет программы.')
 if(ans===woK)errors.push('Запрет не влияет на ответ.')
 if(ans===woV)errors.push('Обязательная точка не влияет на ответ.')
 const names=ops.map(i=>['−3','−8','деление на 2 нацело'][i]).join(', ')
 $('progResult').innerHTML=tag(!errors.length,errors.length?'Отклонить. '+errors.join(' '):'Обе точки меняют ответ. Проверки пройдены.')+'<p>До '+v+' есть '+l+' способов, после — '+r+'. Всего '+l+' × '+r+' = <b>'+ans+'</b>. Независимый перебор программ дал '+ref+'.</p><p>Если забыть запрет — '+woK+'. Если забыть обязательную точку — '+woV+'.</p>'
 progSpec=['Сколько программ переводят 76 в 12 через '+v+', минуя '+k+'? Команды — '+names+'.','Подсчёт программ с ограничениями','Разбить путь в обязательной точке, учесть запрет','Только убывающие команды, 76 → 12','Команды и две разные точки от 13 до 75','Ответ положителен и меняется при снятии каждого ограничения','Произведение чисел путей по двум отрезкам. Ключ — '+ans,'Пропуск запрета даёт '+woK+', обязательной точки — '+woV,'Перебор программ с флагом посещения. '+(errors.join(' ')||'Проверки пройдены.')]
 $('sendProg').disabled=false
}
$('rules').oninput=program
for(const n of [73,74,38,40]){
 const b=document.createElement('button');b.textContent='Запрет '+n;b.onclick=()=>{$('skip').value=n;program()};$('preset').append(b,' ')
}
const examples=[
['Логарифмы · кто проверил область определения?',String.raw`Решите над $\mathbb R$. Сравните $\log_2(x-1)+\log_2(x-2)=1$ и $\log_2(x-1)+\log_2(4-x)=1$.`,String.raw`После объединения в первом случае кандидаты $0,3$, а допустимо $x>2$. Остаётся 3. Во втором кандидаты $2,3$ и оба лежат в $(1,4)$. Во второй работе пропуск проверки аргументов незаметен по ответу.`,'Если нужен отбор, требуйте хотя бы один допустимый и один недопустимый корень уравнения для произведения.'],
['Тригонометрия · пересечение серий',String.raw`Сколько различных решений у $\sin(2x)=a\sin x$ на $[0,2\pi)$ при $a=1$ и $a=2$?`,String.raw`Из $\sin x(2\cos x-a)=0$ получаем $0,\pi$ и при $a=1$ ещё $\pi/3,5\pi/3$. При $a=2$ вторая серия даёт только уже найденный ноль. Ответы 4 и 2. Сумма размеров двух множеств во втором случае даёт 3.`,'Проверяйте размер пересечения серий и включение концов отрезка.'],
['Производная · одинаковый ключ',String.raw`Сколько точек локального экстремума у функции с производной $f'(x)=(x-1)(x-a)^2$ на всей прямой при $a=1$ и $a=2$?`,String.raw`В обоих вариантах один минимум при $x=1$. При $a=1$ простой подсчёт различных нулей производной даёт правильную единицу. При $a=2$ он даёт двойку, хотя знак у 2 сохраняется.`,'Для диагностики этой ошибки нужна хотя бы одна стационарная точка без смены знака.'],
['Параметр · куда исчезает отрезок?',String.raw`Сколько решений у $|x-1|+|x-5|=a$ для $a=5,4,3$?`,String.raw`На $[1,5]$ сумма равна 4, по обе стороны линейно растёт при удалении от отрезка. Для 5 получаем $1/2,11/2$, для 4 целый отрезок, для 3 пустое множество.`,'Положение параметра относительно расстояния между фокусами меняет тип множества решений.'],
['Вероятность · независимость или совпадение?',String.raw`Дважды бросают правильный кубик. A — первый результат чётный. B — сумма чётная. C — сумма равна 8. Сравните $P(A\cap B)$ и $P(A\cap C)$.`,String.raw`Для пересечения A и B оба результата должны быть чётными, значит $9/36=1/4=P(A)P(B)$. Для суммы 8 подходят три пары с чётным первым результатом из 36. Получаем $3/36$, а произведение вероятностей даёт $5/72$.`,'Если ученик всегда перемножает вероятности, его ошибка будет видна только во втором случае. Переберите упорядоченные пары.'],
['Планиметрия · случайная симметрия',String.raw`В треугольнике со сторонами $AB=5$, $AC=a$, $BC=6$ найдите длину биссектрисы из A. Сравните $a=5$ и $a=7$.`,String.raw`При 5 биссектриса совпадает с высотой и медианой. Ответ 4. При 7 биссектриса делит основание в отношении 5 к 7. По формуле $l^2=5a(1-36/(5+a)^2)$ получаем $l=\sqrt{105}/2$. Подмена медианой дала бы $\sqrt{28}$.`,'Проверьте строгое неравенство треугольника, затем совпадение медианы и биссектрисы.'],
['Стереометрия · сечение куба',String.raw`Сколько сторон у сечения куба $[0,1]^3$ плоскостью $x+y+z=t$ при $t=1$ и $t=3/2$?`,String.raw`При 1 получаем три перестановки $(1,0,0)$. Каждая вершина лежит на трёх рёбрах куба. При $3/2$ получаем шесть перестановок $(1,1/2,0)$. Считать пересечённые рёбра без удаления совпадающих точек опасно.`,'Отслеживайте прохождение через вершины и число различных точек пересечения.']
]
$('examples').innerHTML=examples.map(([title,q,a,rule])=>'<section><h2>'+title+'</h2><p>'+math(q)+'</p><details><summary>Проверить рассуждение</summary><p>'+math(a)+'</p><b>Критерий отбора.</b> '+rule+'</details></section>').join('')
const models=[
 ['На лестнице 8 ступеней. За шаг поднимаемся на одну или две. Сколько способов подъёма?','Сколько слов длины 8 над алфавитом 0, 1 содержат ровно две единицы?','В','Первый шаг или первая плитка задаёт остаток длины n−1 либо n−2. При F(0)=F(1)=1 получаем F(8)=34.'],
 ['Из восьми учеников выбирают двух дежурных без распределения ролей. Сколько пар?','Сколько наборов из монет 2 и 3 дают сумму 8? Порядок не важен.','А','Выбираем два места из восьми. Порядок выбора не важен, получается 28.'],
 ['Сколько программ из команд +1 и +3 переводят 0 в 8?','Сколько способов замостить полосу из восьми клеток плитками длины 1 и 2?','Г','Команды и элементы последовательности соответствуют друг другу. Для нуля, одной или двух троек имеем 1 + 6 + 6 = 13 способов.'],
 ['Сколько неотрицательных целочисленных решений имеет уравнение 2x + 3y = 8?','Сколько упорядоченных последовательностей из единиц и троек имеют сумму 8?','Б','Для монет важны количества. Решения (4,0) и (1,2), всего два.']
]
const choices='АБВГ'
$('matching').innerHTML='<div class="dual"><div>'+models.map(([q],i)=>'<div class="panel">'+(i+1)+'. '+q+'<br><label>Пара <select id="p'+i+'"><option>—</option>'+[...choices].map(c=>'<option>'+c+'</option>').join('')+'</select></label></div>').join('')+'</div><div>'+models.map((m,i)=>'<div class="panel"><b>'+choices[i]+'.</b> '+m[1]+'</div>').join('')+'</div></div>'
$('matching').onchange=()=>{$('matchResult').textContent=''}
$('score').onclick=()=>{
 const picks=models.map((m,i)=>$('p'+i).value)
 if(picks.includes('—')||new Set(picks).size!==4){$('matchResult').textContent='Выберите четыре разные буквы.';return}
 $('matchResult').innerHTML=models.map((m,i)=>tag(m[2]===picks[i],(i+1)+' и '+m[2]+'. '+m[3])).join('')
}
const labels=['Условие задания','Предметное содержание','Проверяемое действие','Границы предметной области','Фасеты и диапазоны','Инварианты и критерии отбраковки','Эталонное решение и ключ','Ошибочные и альтернативные стратегии','Независимая проверка и вердикт']
const model=['Решите над действительными числами √(x+6) = x.','Иррациональные уравнения','Отобрать корни после возведения в квадрат','Один квадратный корень, справа x. Без параметров для ученика.','c = n(n+1), n — целое от 1 до 9.','Два различных кандидата. Один положительный, другой посторонний.','x² − x − 6 = 0. Кандидаты −2 и 3. Ответ 3.','Сдать оба корня. Альтернатива — сразу ограничить x ≥ 0.','Проверить оба корня подстановкой. Отбросить экземпляр, если подходят оба. Проверочный контрпример при n = 0.']
function read(k){try{return localStorage.getItem('facets:'+k)||''}catch{return ''}}
function store(k,v){try{localStorage.setItem('facets:'+k,v);return true}catch{return false}}
$('sheet').innerHTML=labels.map((l,i)=>'<label>'+l+'<textarea id="field'+i+'" placeholder="'+model[i]+'"></textarea></label>').join('')
const fields=labels.map((l,i)=>$('field'+i))
function values(){return fields.map(t=>t.value.trim())}
function track(){
 const n=values().filter(Boolean).length
 const stored=store('draft',JSON.stringify(fields.map(t=>t.value)))
 $('progress').textContent='Заполнено полей — '+n+' из 9. '+(stored?'Черновик сохранён на устройстве.':'Нет доступа к хранилищу. Скачайте текст до закрытия страницы.')
}
const draft=JSON.parse(read('draft')||'[]')
fields.forEach((f,i)=>{f.value=draft[i]||'';f.oninput=track})
function loadSpec(spec){
 if(values().some(Boolean)&&!confirm('Заменить текущий черновик паспорта?'))return
 fields.forEach((f,i)=>f.value=spec[i]);track();requests();location.hash='passport'
}
function transfer(kind){loadSpec(kind==='graph'?graphSpec:progSpec)}
function example(){loadSpec(model)}
function passportText(v=values()){return labels.map((s,i)=>s+'\n'+(v[i]||'[не заполнено]')).join('\n\n')}
function saveText(name,txt){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/plain;charset=utf-8'}));a.download=name+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const criteria=['Все ключи подтверждены','Все условия нужны для заявленной цели','Ошибочная стратегия выявляется','Контрпример отбраковывается']
$('rubric').innerHTML='<table><tr><th>Критерий</th><th>1</th><th>2</th><th>3</th></tr>'+criteria.map((c,i)=>'<tr><td>'+c+'</td>'+[1,2,3].map(n=>'<td><input aria-label="'+c+', запрос '+n+'" type="checkbox" id="test'+i+n+'"></td>').join('')+'</tr>').join('')+'</table>'
// Keep notes and edited prompts attached to the exact version that was tested.
const experiments=new Map()
function requests(){
 const blank=!values().some(Boolean),v=blank?model:values()
 const key='experiment:'+JSON.stringify(v)
 const session=experiments.get(key)||JSON.parse(read(key)||'{}')
 const persist=()=>{experiments.set(key,session);store(key,JSON.stringify(session))}
 const disabled=!v[0]
 for(const el of document.querySelectorAll('#rubric input,#observations')){
  el.disabled=disabled
  if(el.type==='checkbox')el.checked=!!session[el.id];else el.value=session[el.id]||''
  el.oninput=()=>{session[el.id]=el.type==='checkbox'?el.checked:el.value;persist()}
 }
 $('observations').nextElementSibling.disabled=disabled
 if(disabled){$('requests').innerHTML='<p>В паспорте отсутствует условие. Заполните первое поле, чтобы сравнить запросы.</p>';return}
 const prompts=['Составь четыре равноценных варианта задачи. Приведи решения и ключи.\n'+v[0],
 'На основе паспорта составь четыре варианта с решениями. Проверь каждое ограничение, сообщи, если их недостаточно.\n'+passportText(v),
 'Напиши генератор на Python и отдельный валидатор по этому паспорту. Валидатор решает задачу независимо от генератора и проверяет ошибочную стратегию. Покажи четыре примера с ключами, контрпример и объяснение отбраковки. Отдели фактические результаты запуска от прогнозов.\n'+passportText(v)]
 $('requests').innerHTML='<p>'+(blank?'Используется пример с корнями.':values().every(Boolean)?'Используется ваш паспорт.':'Паспорт заполнен частично. Дополните его перед экспериментом.')+'</p>'
 prompts.forEach((s,i)=>{
  const panel=document.createElement('details');panel.open=i===0
  panel.innerHTML='<summary>'+['1 · Только условие','2 · Спецификация','3 · Генератор и валидатор'][i]+'</summary><textarea rows="7" aria-label="Запрос '+(i+1)+'"></textarea><button>Копировать</button> <button class="secondary">Скачать</button>'
  const t=panel.querySelector('textarea');t.value=session['prompt'+i]??s
  t.oninput=()=>{session['prompt'+i]=t.value;persist()}
  panel.querySelector('button').onclick=async e=>{const b=e.target;try{await navigator.clipboard.writeText(t.value);b.textContent='Скопировано'}catch{t.focus();t.select();b.textContent='Текст выделен, скопируйте вручную'}}
  panel.lastChild.onclick=()=>saveText('prompt-'+(i+1),t.value)
  $('requests').append(panel)
 })
}
function exportAI(){saveText('experiment',Array.from(document.querySelectorAll('#requests textarea'),t=>t.value).join('\n\n')+'\n\n'+criteria.map((s,i)=>s+' — '+[1,2,3].map(n=>n+($('test'+i+n).checked?' ✓':' ?')).join(' ')).join('\n')+'\n'+$('observations').value)}
function route(){
 const links=Array.from(document.querySelectorAll('#tabs a')),active=links.find(a=>a.hash===location.hash)
 if(!active){location.replace('#home');return}
 for(const a of links)a.classList.toggle('chosen',a===active)
 $('tabs').scrollLeft=active.offsetLeft-$('tabs').offsetLeft-10
 $('qrName').textContent=active.textContent
 $('qrLab').src='lab-'+active.hash.slice(1)+'.png'
 $('direct').textContent=$('direct').href='https://neonco.github.io/shbz-facets/lab.html'+active.hash
 if(active.hash==='#ai')requests()
 requestAnimationFrame(()=>window.scrollTo(0,0))
}
resetGraph(0);program();track();window.onhashchange=route;route()
