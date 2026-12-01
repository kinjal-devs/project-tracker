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
    const tracked=filtered().length,level=Math.min(6,1+Math.floor(tracked/4)),progress=tracked%4*25;
    const forestStage=Math.min(5,Math.floor(tracked/3));
    const forestNames=['A quiet clearing','The first little grove','A growing woodland','A thriving forest','A deep green sanctuary','Your own wild forest'];
    return `
      <div class="forest-home forest-v2">
        <header class="forest-top forest-v2-top">
          <div class="forest-brand"><span class="forest-logo">✦</span><div><strong>Streak</strong><small>GROW A LITTLE EVERY DAY</small></div></div>
          <div class="forest-pills"><span>🌲 <b>${level}</b></span><span>✦ <b>${tracked}</b></span></div>
        </header>
        <section class="forest-scene forest-world" aria-label="Your growing forest landscape">
          <div class="forest-atmosphere"></div><div class="forest-sunbeam"></div><div class="forest-mountains"></div>
          <div class="forest-hill hill-back"></div><div class="forest-hill hill-mid"></div><div class="forest-hill hill-front"></div>
          <div class="forest-tree tree-a"><i></i><b></b><em></em></div><div class="forest-tree tree-b"><i></i><b></b><em></em></div>
          <div class="forest-tree tree-c"><i></i><b></b><em></em></div><div class="forest-tree tree-d"><i></i><b></b><em></em></div>
          <div class="forest-tree tree-e"><i></i><b></b><em></em></div><div class="forest-tree tree-f"><i></i><b></b><em></em></div>
          <div class="forest-tree tree-g"><i></i><b></b><em></em></div><div class="forest-tree tree-h"><i></i><b></b><em></em></div>
          <div class="forest-path"></div><div class="forest-clearing"><div class="forest-clearing-glow"></div><div class="forest-growth-tree"><span class="tree-crown crown-1"></span><span class="tree-crown crown-2"></span><span class="tree-crown crown-3"></span><span class="tree-crown crown-4"></span><span class="tree-trunk"></span></div></div>
          <div class="forest-mist mist-one"></div><div class="forest-mist mist-two"></div>
          <span class="forest-firefly firefly-1"></span><span class="forest-firefly firefly-2"></span><span class="forest-firefly firefly-3"></span><span class="forest-firefly firefly-4"></span>
          <div class="forest-world-label"><small>YOUR FOREST</small><strong>${forestNames[forestStage]}</strong><span>${tracked} little steps planted</span></div>
          <div class="forest-world-bottom"><span>🌿 ${progress}% to your next growth</span><span>Level ${level}</span></div>
        </section>
        <section class="forest-progress forest-v2-progress"><div class="forest-progress-head"><div><small>TODAY'S GROWTH</small><strong>${done} of ${total} habits completed</strong></div><span>🌱</span></div><div class="forest-progress-track"><i style="width:${total?Math.round(done/total*100):0}%"></i></div><div class="forest-progress-stats"><span>✨ ${tracked} tracked actions</span><span>📁 ${db.projects.length} projects</span></div></section>
        <section class="forest-shortcuts forest-v2-shortcuts" aria-label="Quick actions"><button data-view="habits"><span>🌱</span>Habits</button><button data-view="tasks"><span>☑</span>Tasks</button><button data-view="projects"><span>▦</span>Projects</button><button data-view="calendar"><span>◷</span>Calendar</button></section>
        ${todayHabits(3)}${graph()}<div class="forest-footer-note">Every small step makes your forest a little fuller.</div>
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