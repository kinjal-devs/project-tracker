/* Streak feature layer. Keeps the existing project workspace intact. */
(function(){
  if(!Array.isArray(db.habits))db.habits=[];
  if(!Array.isArray(db.completions))db.completions=[];
  if(!db.streakPrefs)db.streakPrefs={sources:['habits','tasks','projects','other']};
  if(!Array.isArray(db.streakPrefs.sources))db.streakPrefs.sources=['habits','tasks','projects','other'];
  save();

  const baseRender=render;
  const sources=[['habits','Habits'],['tasks','Tasks'],['projects','Project phases'],['other','Other']];
  const localDay=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const dayOf=ts=>{const d=new Date(ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const selected=()=>db.streakPrefs.sources||sources.map(x=>x[0]);
  const filtered=()=>db.completions.filter(x=>selected().includes(x.source));
  function record(id,source,label,done){
    db.completions=db.completions.filter(x=>x.id!==id);
    if(done)db.completions.push({id,source,label,date:localDay(),time:Date.now()});
    save();
  }
  function countForDay(date){return filtered().filter(x=>x.date===date).length}
  function habitDone(h){return (h.checkins||[]).includes(localDay())}
  function currentStreak(h){
    const days=new Set(h.checkins||[]);let d=new Date();let n=0;
    if(!days.has(localDay()))d.setDate(d.getDate()-1);
    while(days.has(dayOf(d.getTime()))&&n<365){n++;d.setDate(d.getDate()-1)}
    return n;
  }
  function garden(){
    const total=filtered().length,stage=Math.min(3,Math.floor(total/5));
    const plants=['🌱','🌿','🌳','🌲'],names=['A tiny sprout','Growing steadily','A leafy little tree','Your garden is thriving'];
    const progress=total%5*20;
    return '<section class="garden-card"><div class="garden-plant">'+plants[stage]+'</div><div><h3>'+names[stage]+'</h3><p>'+total+' completed activities have helped your garden grow.</p><div class="garden-progress"><span style="width:'+progress+'%"></span></div><p style="margin-top:6px">'+(5-total%5)+' more to the next growth stage</p></div></section>';
  }
  function graph(){
    const end=new Date();end.setHours(0,0,0,0);const start=new Date(end);start.setDate(start.getDate()-364);start.setDate(start.getDate()-start.getDay());
    const weeks=[],map={};filtered().forEach(x=>map[x.date]=(map[x.date]||0)+1);
    let cursor=new Date(start);while(cursor<=end){const week=[];for(let i=0;i<7;i++){const key=dayOf(cursor.getTime()),n=map[key]||0;week.push({key,n});cursor.setDate(cursor.getDate()+1)}weeks.push(week)}
    const cells=weeks.map(w=>'<div class="streak-week">'+w.map(d=>'<span class="streak-cell '+(d.n===0?'':d.n===1?'l1':d.n<=3?'l2':d.n<=5?'l3':'l4')+'" title="'+d.key+': '+d.n+' completed"></span>').join('')+'</div>').join('');
    const total=filtered().length,days=new Set(filtered().map(x=>x.date)).size;
    return '<section class="streak-panel"><div class="streak-panel-head"><div><h2>Your activity</h2><p>'+total+' completions · '+days+' active days</p></div><span class="tag green">Last 12 months</span></div><div class="streak-heatmap">'+cells+'</div><div class="streak-legend"><span>Less</span>'+[0,1,2,3,4].map(n=>'<i class="streak-cell '+(['','l1','l2','l3','l4'][n])+'"></i>').join('')+'<span>More</span></div><div class="streak-source-options">'+sources.map(s=>'<label><input type="checkbox" data-streak-source="'+s[0]+'" '+(selected().includes(s[0])?'checked':'')+'> '+s[1]+'</label>').join('')+'</div><p class="streak-completion-note">Choose which completed activities count. Select all to include everything.</p></section>';
  }
  function todayHabits(limit){
    const today=db.habits.filter(h=>!h.archived),done=today.filter(h=>habitDone(h)).length;
    const cards=today.slice(0,limit||99).map(h=>'<article class="habit-card"><input class="habit-check" type="checkbox" data-streak-habit="'+h.id+'" '+(habitDone(h)?'checked':'')+' aria-label="Mark '+esc(h.name)+' complete"><div class="habit-info"><strong>'+esc(h.name)+'</strong><small>'+esc(h.note||'Daily habit')+'</small></div><span class="habit-streak">🔥 '+currentStreak(h)+' day streak</span></article>').join('');
    return '<div class="streak-panel"><div class="streak-panel-head"><div><h2>Today’s habits</h2><p>'+done+' of '+today.length+' completed today</p></div><button class="streak-add" data-streak-action="add-habit">＋ Add habit</button></div>'+(cards?'<div class="streak-habits">'+cards+'</div>':'<div class="streak-empty"><strong>Your first little habit starts here 🌱</strong>Add something you want to do regularly. Tick it off when you actually do it.</div>')+'</div>';
  }
  function home(){
    const done=db.habits.filter(h=>!h.archived&&habitDone(h)).length,total=db.habits.filter(h=>!h.archived).length;
    const tracked=filtered().length;
    const gardenPlants=['🌱','🌿','🌼','🌷','🌳'];
    const grownCount=Math.min(gardenPlants.length,1+Math.floor(tracked/3));
    const grownPlants=gardenPlants.slice(0,grownCount).join('');
    return `
      <div class="forest-home">
        <header class="forest-top">
          <div class="forest-brand"><span class="forest-logo">✿</span><div><strong>Streak</strong><small>Grow a little every day ♡</small></div></div>
          <div class="forest-pills"><span>🌱 <b>${tracked}</b></span><span>🔥 <b>${done}/${total}</b></span></div>
        </header>
        <section class="forest-scene" aria-label="Illustrated forest garden">
<svg class="garden-art" viewBox="0 0 420 560" role="img" aria-label="Three-dimensional isometric forest garden with cottage, trees, pond and flowers" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="sky3" x2="0" y2="1"><stop stop-color="#9bded8"/><stop offset="1" stop-color="#f0edc9"/></linearGradient>
<linearGradient id="top3" x2=".8" y2="1"><stop stop-color="#b7e29a"/><stop offset="1" stop-color="#75bd79"/></linearGradient>
<linearGradient id="side3" x2="0" y2="1"><stop stop-color="#6ba96c"/><stop offset="1" stop-color="#397d56"/></linearGradient>
<linearGradient id="roof3" x2="0" y2="1"><stop stop-color="#e68b69"/><stop offset="1" stop-color="#a84f49"/></linearGradient>
<linearGradient id="wall3" x2="0" y2="1"><stop stop-color="#ffedc7"/><stop offset="1" stop-color="#d9a978"/></linearGradient>
<linearGradient id="water3" x2="0" y2="1"><stop stop-color="#b5f0df"/><stop offset="1" stop-color="#48aeb5"/></linearGradient>
<filter id="shadow3" x="-40%" y="-40%" width="180%" height="190%"><feGaussianBlur stdDeviation="7"/></filter>
<radialGradient id="leaf3"><stop stop-color="#9bce7d"/><stop offset="1" stop-color="#347c55"/></radialGradient>
</defs>
<rect width="420" height="560" fill="url(#sky3)"/>
<circle cx="326" cy="88" r="39" fill="#fff1b7"/><circle cx="326" cy="88" r="58" fill="#fff1b7" opacity=".22"/>
<g fill="#fff" opacity=".55"><ellipse cx="82" cy="89" rx="47" ry="11"/><ellipse cx="108" cy="82" rx="26" ry="16"/><ellipse cx="235" cy="132" rx="34" ry="9"/></g>
<!-- floating garden island -->
<ellipse cx="211" cy="474" rx="191" ry="55" fill="#315d42" opacity=".22" filter="url(#shadow3)"/>
<path d="M19 347L210 270L401 347L210 527Z" fill="#397b54"/>
<path d="M19 347L210 270L210 307L19 383Z" fill="#4b9860"/>
<path d="M210 270L401 347L401 383L210 307Z" fill="#2f714d"/>
<path d="M19 347L210 424L401 347L210 270Z" fill="url(#top3)" stroke="#5b9e67" stroke-width="3"/>
<!-- hills -->
<path d="M43 345Q61 285 132 292Q182 253 241 286Q314 254 375 331L210 409Z" fill="#8dca7d"/>
<path d="M53 350Q98 309 153 328Q206 284 265 324Q320 292 371 344L210 414Z" fill="#6eb675"/>
<!-- winding raised path -->
<path d="M203 314Q177 349 219 367Q265 389 220 414L173 449L240 478L293 443Q329 416 286 390Q250 370 270 340Z" fill="#b48c62" opacity=".55"/>
<path d="M204 306Q178 341 220 359Q265 380 220 406L177 438L241 466L294 433Q326 408 285 382Q251 363 270 332Z" fill="#f0d9a9" stroke="#c59b6b" stroke-width="3"/>
<path d="M212 318Q193 344 229 357" fill="none" stroke="#fff4d7" stroke-width="5" stroke-linecap="round" opacity=".8"/>
<!-- cottage shadow -->
<ellipse cx="215" cy="317" rx="94" ry="22" fill="#315d42" opacity=".2"/>
<!-- cottage side wall -->
<path d="M221 220L303 258L303 329L221 292Z" fill="#c88f63" stroke="#956545" stroke-width="3"/>
<!-- cottage front wall -->
<path d="M130 258L221 220L221 292L130 330Z" fill="url(#wall3)" stroke="#b27d55" stroke-width="3"/>
<!-- roof volume -->
<path d="M111 251L217 186L323 237L303 255L221 217L132 271Z" fill="#914b43"/>
<path d="M111 251L217 186L217 205L132 271Z" fill="#e68b69"/>
<path d="M217 186L323 237L303 255L217 205Z" fill="url(#roof3)"/>
<path d="M119 248L217 190L315 237" fill="none" stroke="#f6ad83" stroke-width="7" stroke-linecap="round"/>
<!-- front door and window -->
<path d="M158 275L184 264L184 311L158 322Z" fill="#8d5d45" stroke="#fff0cf" stroke-width="4"/>
<circle cx="178" cy="297" r="2.5" fill="#f5d88f"/>
<path d="M195 257L216 248L216 270L195 279Z" fill="#83c6c1" stroke="#fff1d2" stroke-width="4"/>
<path d="M205 253L205 275M196 268L215 259" stroke="#fff1d2" stroke-width="2"/>
<path d="M244 248L271 260L271 284L244 272Z" fill="#82c4c0" stroke="#fff0cf" stroke-width="4"/>
<path d="M257 254L257 278M245 260L270 272" stroke="#fff0cf" stroke-width="2"/>
<!-- dimensional trees left -->
<g><path d="M64 323L75 224L92 224L102 337Z" fill="#80533b"/><path d="M60 252L69 222L89 222L96 257Z" fill="#a66e49"/>
<g fill="url(#leaf3)" stroke="#347c55" stroke-width="2"><ellipse cx="74" cy="204" rx="40" ry="37"/><ellipse cx="48" cy="225" rx="29" ry="27"/><ellipse cx="96" cy="228" rx="31" ry="28"/><ellipse cx="72" cy="174" rx="29" ry="30"/></g><g fill="#b6dc8d" opacity=".65"><ellipse cx="59" cy="193" rx="12" ry="8"/><ellipse cx="89" cy="218" rx="11" ry="7"/></g></g>
<!-- dimensional tree right -->
<g><path d="M337 322L344 224L361 224L373 337Z" fill="#80533b"/><g fill="url(#leaf3)" stroke="#347c55" stroke-width="2"><ellipse cx="352" cy="206" rx="42" ry="38"/><ellipse cx="326" cy="226" rx="29" ry="27"/><ellipse cx="375" cy="229" rx="30" ry="27"/><ellipse cx="352" cy="176" rx="29" ry="30"/></g><g fill="#b6dc8d" opacity=".65"><ellipse cx="337" cy="193" rx="12" ry="8"/><ellipse cx="366" cy="218" rx="11" ry="7"/></g></g>
<!-- pond inset -->
<path d="M36 394Q62 360 111 375Q151 389 142 420Q126 447 73 440Q26 431 36 394Z" fill="#4b8a60" stroke="#447d55" stroke-width="6"/>
<path d="M43 393Q68 369 109 382Q139 391 132 416Q115 437 75 430Q39 424 43 393Z" fill="url(#water3)" stroke="#c3e9c8" stroke-width="3"/>
<path d="M62 398Q88 386 111 397" fill="none" stroke="#e0fff0" stroke-width="4" stroke-linecap="round"/>
<path d="M94 394Q106 374 122 388Q111 405 94 394ZM94 394Q76 375 68 391Q79 407 94 394Z" fill="#579c65"/><circle cx="94" cy="394" r="5" fill="#f5c5d0"/>
<!-- tiny flower clusters -->
<g fill="#f7d67e" stroke="#e4a85d" stroke-width="2"><circle cx="151" cy="374" r="7"/><circle cx="137" cy="388" r="5"/><circle cx="319" cy="364" r="7"/><circle cx="336" cy="378" r="5"/><circle cx="102" cy="463" r="7"/><circle cx="340" cy="456" r="7"/></g>
<g fill="#fff0d5"><circle cx="151" cy="374" r="2.5"/><circle cx="319" cy="364" r="2.5"/><circle cx="102" cy="463" r="2.5"/><circle cx="340" cy="456" r="2.5"/></g>
<!-- little 3D rabbit -->
<g transform="translate(300 410)"><ellipse cx="29" cy="39" rx="28" ry="9" fill="#315d42" opacity=".22"/><ellipse cx="26" cy="27" rx="21" ry="15" fill="#eee4d4"/><ellipse cx="11" cy="16" rx="13" ry="13" fill="#fff7e9"/><path d="M4 9Q-3 -23 8 -20Q18 -15 14 9Z" fill="#fff7e9" stroke="#d7c8b5" stroke-width="2"/><path d="M18 8Q19 -23 28 -17Q33 -10 25 11Z" fill="#fff7e9" stroke="#d7c8b5" stroke-width="2"/><ellipse cx="8" cy="11" rx="3" ry="8" fill="#e9a8a5"/><ellipse cx="22" cy="10" rx="3" ry="8" fill="#e9a8a5"/><circle cx="9" cy="17" r="2" fill="#51463e"/><circle cx="20" cy="22" r="2" fill="#d78f91"/><circle cx="45" cy="27" r="9" fill="#fff7e9"/></g>
<g fill="#4a8d5d"><ellipse cx="18" cy="365" rx="25" ry="14"/><ellipse cx="400" cy="378" rx="26" ry="15"/></g>
</svg><div class="forest-scene-caption"><span class="scene-sparkle">✦</span><div><strong>Your little corner of the world</strong><small>Every completed step helps it bloom.</small></div></div><div class="forest-growth"><span>YOUR GARDEN</span><strong>${tracked} little steps</strong><i>${grownCount} / 5 growth stages</i></div></section>
        <section class="forest-progress">
          <div class="forest-progress-head"><div><small>TODAY IN YOUR GARDEN</small><strong>${done} of ${total} habits done</strong></div><span>✨</span></div>
          <div class="forest-progress-track"><i style="width:${total?Math.round(done/total*100):0}%"></i></div>
          <div class="forest-progress-stats"><span>🌱 ${tracked} tracked actions</span><span>🌳 ${db.projects.length} projects</span></div>
        </section>
        <section class="forest-shortcuts" aria-label="Quick actions">
          <button data-view="habits"><span>🌱</span>Habits</button>
          <button data-view="tasks"><span>☑️</span>Tasks</button>
          <button data-view="projects"><span>🧺</span>Projects</button>
          <button data-view="calendar"><span>🗓️</span>Calendar</button>
        </section>
        ${todayHabits(3)}
        ${graph()}
        <div class="forest-footer-note">A garden grows one little step at a time ♡</div>
      </div>`;
  }
  function habitsPage(){
    const active=db.habits.filter(h=>!h.archived);
    return '<h1>Your habits 🌱</h1><p class="subhead">Check off what you actually did. No timers or forced sessions.</p>'+todayHabits(999)+(db.habits.some(h=>h.archived)?'<div class="streak-panel"><h2>Archived habits</h2>'+db.habits.filter(h=>h.archived).map(h=>'<p>'+esc(h.name)+'</p>').join('')+'</div>':'');
  }
  function addHabit(){
    showModal('Add a habit','<div class="form-grid"><div class="field full"><label>Habit name</label><input name="name" placeholder="e.g. Read 10 pages" required></div><div class="field full"><label>Optional note</label><input name="note" placeholder="A little reminder"></div></div>','Create habit',()=>{
      const name=$('#modal [name="name"]').value.trim(),note=$('#modal [name="note"]').value.trim();
      if(!name)return toast('Please enter a habit name');
      db.habits.unshift({id:uid(),name,note,checkins:[],created:Date.now(),archived:false});
      save();log('Added habit: '+name);closeModal();render();
    });
  }
  render=function(){
    document.body.classList.toggle('streak-home-active',view==='streak');
    if(view==='streak'||view==='habits'){
      nav();$('#content').innerHTML=view==='streak'?home():habitsPage();
      $('#bottomNav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
      return;
    }
    baseRender();
    $('#bottomNav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  };
  document.addEventListener('click',e=>{
    const action=e.target.closest('[data-streak-action]');
    if(action&&action.dataset.streakAction==='add-habit'){addHabit();return}
  });
  document.addEventListener('change',e=>{
    const hbox=e.target.closest('[data-streak-habit]');
    if(hbox){
      const h=db.habits.find(x=>x.id===hbox.dataset.streakHabit);if(!h)return;
      h.checkins=h.checkins||[];
      const today=localDay();
      h.checkins=h.checkins.filter(x=>x!==today);
      if(hbox.checked){h.checkins.push(today);record('habit:'+h.id+':'+today,'habits',h.name,true)}
      else record('habit:'+h.id+':'+today,'habits',h.name,false);
      save();render();return;
    }
    const source=e.target.closest('[data-streak-source]');
    if(source){
      const key=source.dataset.streakSource,arr=selected().filter(x=>x!==key);
      if(source.checked)arr.push(key);
      db.streakPrefs.sources=arr.length?arr:[];save();render();return;
    }
    if(e.target.matches('[data-task-done]')){
      const id=e.target.dataset.taskDone,t=db.tasks.find(x=>x.id===id);
      if(t){record('task:'+id+':'+localDay(),'tasks',t.title,e.target.checked);render();}
    }
    if(e.target.matches('[data-phase-task]')){
      const id=e.target.dataset.phaseTask;
      const p=db.projects.find(x=>(x.phases||[]).some(ph=>(ph.tasks||[]).some(t=>t.id===id)));
      const ph=p&&(p.phases||[]).find(ph=>(ph.tasks||[]).some(t=>t.id===id));
      const t=ph&&(ph.tasks||[]).find(x=>x.id===id);
      if(t){record('phase:'+id+':'+localDay(),'projects',t.name,e.target.checked);render();}
    }
  });
  view='streak';
  render();
})();