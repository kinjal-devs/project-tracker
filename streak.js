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
<svg class="garden-art" viewBox="0 0 420 560" role="img" aria-label="A cozy cottage in a lush forest with a winding path, pond, flowers and a rabbit" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="gs" x2="0" y2="1"><stop stop-color="#94d5d0"/><stop offset="1" stop-color="#e6efc9"/></linearGradient><linearGradient id="gh" x2="0" y2="1"><stop stop-color="#a8d58b"/><stop offset="1" stop-color="#579765"/></linearGradient><linearGradient id="gp" x2="0" y2="1"><stop stop-color="#f4e3bd"/><stop offset="1" stop-color="#c7a579"/></linearGradient></defs>
<rect width="420" height="560" fill="url(#gs)"/><circle cx="326" cy="91" r="40" fill="#fff0b7"/><circle cx="326" cy="91" r="57" fill="#fff0b7" opacity=".2"/><g fill="#fff" opacity=".5"><ellipse cx="85" cy="92" rx="48" ry="12"/><ellipse cx="111" cy="84" rx="27" ry="17"/></g>
<path d="M0 260Q70 192 155 244T315 234T420 218V560H0Z" fill="#9dce91"/><path d="M0 318Q92 244 190 294T420 267V560H0Z" fill="#78b979"/><path d="M0 402Q104 337 207 381T420 350V560H0Z" fill="url(#gh)"/><path d="M187 298C160 355 248 373 214 432C193 471 164 506 150 560H328C307 505 281 470 292 431C309 369 249 351 260 298Z" fill="url(#gp)" stroke="#b9976b" stroke-width="3"/>
<g><path d="M45 310L54 180H76L87 310Z" fill="#80583f"/><path d="M18 214Q-4 180 23 146Q-2 105 42 83Q61 37 102 75Q145 91 125 139Q157 180 119 213Q82 244 18 214Z" fill="#397e58"/><path d="M29 178Q23 143 55 126Q78 91 103 120Q137 135 117 177Q83 209 29 178Z" fill="#5a9c69"/><path d="M345 310L352 170H373L386 310Z" fill="#80583f"/><path d="M309 204Q288 166 320 133Q302 91 346 70Q365 27 402 67Q442 88 419 133Q449 173 410 208Q365 239 309 204Z" fill="#397e58"/><path d="M324 169Q318 135 350 117Q375 84 397 113Q430 129 410 170Q377 202 324 169Z" fill="#5a9c69"/></g>
<g transform="translate(112 190)"><ellipse cx="92" cy="130" rx="92" ry="15" fill="#416d4a" opacity=".2"/><path d="M13 76L93 12L174 76Z" fill="#b95f4f" stroke="#8d5146" stroke-width="5"/><path d="M24 70L93 19L161 70" fill="none" stroke="#e18b6d" stroke-width="8"/><rect x="27" y="71" width="132" height="77" rx="5" fill="#f5d9a9" stroke="#a87550" stroke-width="4"/><rect x="42" y="91" width="29" height="34" rx="3" fill="#8dc8c4" stroke="#fff0cf" stroke-width="5"/><path d="M56 92V124M43 108H70" stroke="#fff0cf" stroke-width="3"/><rect x="111" y="96" width="30" height="52" rx="4" fill="#986448" stroke="#fff0cf" stroke-width="4"/><circle cx="133" cy="122" r="2.5" fill="#f6d88f"/><rect x="81" y="81" width="24" height="23" rx="3" fill="#8dc8c4" stroke="#fff0cf" stroke-width="4"/></g>
<g transform="translate(16 382)"><ellipse cx="65" cy="50" rx="68" ry="37" fill="#4b9da2" stroke="#679b70" stroke-width="12"/><ellipse cx="65" cy="48" rx="54" ry="25" fill="#73c8ce"/><path d="M74 34Q85 17 102 30Q91 48 74 34ZM74 34Q59 13 47 29Q57 47 74 34Z" fill="#65a66b"/><circle cx="75" cy="34" r="5" fill="#f2c6cf"/></g>
<g fill="#f7d67e" stroke="#e6a95f" stroke-width="2"><circle cx="47" cy="330" r="7"/><circle cx="32" cy="344" r="5"/><circle cx="376" cy="366" r="7"/><circle cx="393" cy="383" r="5"/><circle cx="116" cy="487" r="7"/><circle cx="352" cy="475" r="7"/></g>
<g transform="translate(313 415)"><ellipse cx="27" cy="39" rx="27" ry="9" fill="#3f7549" opacity=".22"/><ellipse cx="26" cy="27" rx="20" ry="15" fill="#f4eee1"/><circle cx="13" cy="15" r="12" fill="#fff8ed"/><path d="M5 8Q-1 -23 9 -19Q18 -15 14 8ZM17 7Q18 -23 27 -17Q32 -10 24 10Z" fill="#f7eee2" stroke="#d9cbb8" stroke-width="2"/><circle cx="9" cy="15" r="2" fill="#594d46"/><circle cx="19" cy="20" r="2" fill="#d98e91"/><ellipse cx="39" cy="26" rx="8" ry="8" fill="#fff8ed"/></g>
<g fill="#4b8e5c"><ellipse cx="18" cy="531" rx="45" ry="25"/><ellipse cx="402" cy="530" rx="48" ry="27"/></g><g fill="#f7c4c5"><circle cx="22" cy="504" r="7"/><circle cx="39" cy="516" r="6"/><circle cx="390" cy="499" r="7"/><circle cx="373" cy="514" r="6"/></g>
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