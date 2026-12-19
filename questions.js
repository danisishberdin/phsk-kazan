(() => {
  'use strict';
  const topics = [
    ["hello", "Кто такой Палыч?", "Здравствуйте. Я слесарь ПХСК. Спросите, что нужно, — подскажу.", "top", "На первый экран"],
    ["price", "Сколько стоит камера?", "Цена зависит от размеров, режима и дверей. Соберите камеру в калькуляторе — покажу диапазон.", "calc3d", "Рассчитать стоимость"],
    ["sizes", "Какие размеры камер доступны?", "Длина — до шестидесяти метров, ширина — до двадцати четырёх, высота — до девяти.", "calc3d", "Задать размеры"],
    ["doors", "Сколько стоят двери?", "Двери считаем отдельно: распашная — плюс тридцать пять тысяч, откатная — плюс пятьдесят пять.", "calc3d", "Выбрать двери"],
    ["time", "Сколько ждать поставку?", "Обычное оборудование — от пяти до пятнадцати рабочих дней. Камеры под проект — от трёх до пяти недель.", "process", "Этапы работы"],
    ["temp", "Какую температуру выбрать?", "Режим подбираем под продукт: мясо, овощи, фармацевтика — у каждого своя температура.", "temperature", "Подобрать режим"],
    ["custom", "Делаете камеры по моим размерам?", "Нестандартные размеры делаем. Сначала замер и схема, потом панели.", "askQuestion", "Обсудить размеры"],
    ["mount", "Кто выполняет монтаж?", "Все строительно-монтажные и отделочные работы выполняем сами.", "process", "Посмотреть монтаж"],
    ["warranty", "Какая гарантия на монтаж?", "Гарантия на монтаж — два года.", "faq", "Узнать подробнее"],
    ["where", "Где вы находитесь?", "Мы в Казани, на улице Вишневского, двадцать два. Работаем по Татарстану и соседним регионам.", "contacts", "Контакты"],
    ["measure", "Можно вызвать инженера на замер?", "Оставьте заявку — приедем на замер. Это бесплатно.", "measure", "Заказать замер"],
    ["order", "Как оставить заявку?", "Оставьте телефон в форме — перезвоним и всё посчитаем.", "requestBox", "Перейти к заявке"]
  ];
  const box=document.querySelector('#master-questions'), find=s=>box.querySelector(s);
  const list=find('.qa-list'),answer=find('.qa-answer'),heading=find('h3'),link=find('a'),
    play=find('.qa-play'),speech=find('input'),status=find('.qa-status'),audio=new Audio();
  audio.preload='none';
  let selected,source,opener,previousScroll,attempt=0;
  function silence(){
    attempt++;audio.pause();audio.currentTime=0;
    play.textContent='Прослушать';status.textContent='';
  }
  async function listen(){
    silence();
    const id=attempt;
    audio.src='voice/'+selected[0]+'.mp3';
    play.textContent='Остановить';
    try{await audio.play()}
    catch(e){
      if(id!==attempt)return;
      play.textContent='Повторить';
      status.textContent='Запись не воспроизвелась. Ответ можно прочитать выше.';
    }
  }
  audio.onended=()=>{play.textContent='Повторить'};
  play.onclick=()=>audio.paused?listen():silence();
  speech.onchange=()=>{
    if(!speech.checked)silence();
    else if(!answer.hidden)listen();
  };
  for(const item of topics){
    const button=document.createElement('button');
    button.type='button';button.textContent=item[1];list.append(button);
    button.onclick=()=>{
      selected=item;source=button;previousScroll=list.scrollTop;
      heading.textContent=item[1];find('.qa-answer p').textContent=item[2];
      link.textContent=item[4]+' →';
      link.href='#'+(['measure','askQuestion'].includes(item[3])?'requestBox':item[3]);
      list.hidden=true;answer.hidden=false;heading.focus({preventScroll:true});
      if(speech.checked)listen();
    };
  }
  find('.qa-back').onclick=()=>{
    silence();answer.hidden=true;list.hidden=false;
    list.scrollTop=previousScroll;source.focus({preventScroll:true});
  };
  const dismiss=()=>{silence();box.close()};
  find('.qa-close').onclick=dismiss;
  box.onclick=e=>{
    if(e.target!==box)return;
    const r=box.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
  };
  link.onclick=e=>{
    e.preventDefault();const id=selected[3];
    dismiss();
    const el=id==='measure'?document.querySelector('[data-request="Выезд инженера на замер"]'):document.getElementById(id);
    if(id==='measure'||id==='askQuestion')el.click();
    else {el.scrollIntoView({block:'start'});if(id==='requestBox')el.focus({preventScroll:true})}
  };
  box.onclose=()=>{
    if(box.open)return;
    silence();window.ShiftSound.questionPlayer(null);
    document.documentElement.classList.remove('qa-open');
    if(document.activeElement===document.body)opener?.focus({preventScroll:true});
  };
  document.querySelectorAll('.ask-master').forEach(button=>{
    button.hidden=false;
    button.onclick=()=>{
      opener=button;list.hidden=false;answer.hidden=true;
      box.showModal();list.scrollTop=0;document.documentElement.classList.add('qa-open');
      window.ShiftSound.questionPlayer(audio);
    };
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()});
  window.addEventListener('pagehide',()=>{if(box.open)dismiss()});
})();
