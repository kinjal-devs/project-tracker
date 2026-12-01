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
    const districts=['Town square','Café corner','Garden lane','Market street','Riverside','Grand plaza'];
    return `
      <div class="forest-home town-home">
        <header class="forest-top town-top"><div class="forest-brand"><span class="forest-logo">⌂</span><div><strong>Streak</strong><small>Your little town, growing ♡</small></div></div><div class="forest-pills"><span>🏡 <b>${level}</b></span><span>✨ <b>${tracked}</b></span></div></header>
        <section class="forest-scene town-scene" aria-label="Soft pastel isometric miniature town">
          <svg class="garden-art town-art" viewBox="0 0 420 560" role="img" aria-label="Isometric pastel town with colourful houses, café, shop, park and winding streets" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="townSky" x2="0" y2="1"><stop stop-color="#bde8ee"/><stop offset="1" stop-color="#f8e8d7"/></linearGradient>
              <linearGradient id="townGrass" x2=".8" y2="1"><stop stop-color="#c5e8ad"/><stop offset="1" stop-color="#86c98e"/></linearGradient>
              <linearGradient id="townRoof" x2="0" y2="1"><stop stop-color="#f5a18c"/><stop offset="1" stop-color="#d87976"/></linearGradient>
              <linearGradient id="townRoad" x2="0" y2="1"><stop stop-color="#f7dfbd"/><stop offset="1" stop-color="#d9b995"/></linearGradient>
              <filter id="townShadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="8"/></filter>
            </defs>
            <rect width="420" height="560" fill="url(#townSky)"/><circle cx="335" cy="83" r="35" fill="#fff1b8"/><circle cx="335" cy="83" r="53" fill="#fff1b8" opacity=".22"/>
            <g fill="#fff" opacity=".68"><ellipse cx="78" cy="88" rx="43" ry="10"/><ellipse cx="104" cy="80" rx="24" ry="15"/><ellipse cx="234" cy="130" rx="35" ry="9"/></g>
            <ellipse cx="211" cy="474" rx="190" ry="48" fill="#557b6a" opacity=".2" filter="url(#townShadow)"/>
            <path d="M18 340L210 263L402 340L210 520Z" fill="#7fb889"/><path d="M18 340L210 417L210 455L18 378Z" fill="#70a979"/><path d="M210 417L402 340L402 378L210 455Z" fill="#5f9c75"/><path d="M18 340L210 263L402 340L210 417Z" fill="url(#townGrass)" stroke="#76b987" stroke-width="3"/>
            <path d="M39 337Q73 285 133 297L186 319L120 369Z" fill="#a9d99d"/><path d="M236 316Q304 275 375 330L300 377Z" fill="#a6d89a"/><path d="M80 382Q136 345 193 376L138 411Z" fill="#b8dfa5"/><path d="M247 373Q309 337 365 363L294 407Z" fill="#b2dda0"/>
            <path d="M197 290Q157 328 202 350Q245 371 207 394L163 432L226 463L278 425Q306 402 270 379Q232 355 265 322Z" fill="url(#townRoad)" stroke="#c7a987" stroke-width="3"/><path d="M206 302Q178 329 216 348Q255 369 218 391L181 427" fill="none" stroke="#fff0d9" stroke-width="4" stroke-dasharray="8 9" stroke-linecap="round"/>
            <!-- cozy home -->
            <ellipse cx="105" cy="314" rx="65" ry="15" fill="#567b60" opacity=".17"/><path d="M64 255L116 232L116 301L64 324Z" fill="#dcae91" stroke="#bb8e75" stroke-width="2"/><path d="M116 232L164 253L164 322L116 301Z" fill="#c98f79" stroke="#b47c6d" stroke-width="2"/><path d="M53 250L112 214L175 244L164 260L116 238L65 268Z" fill="#c76f70"/><path d="M53 250L112 214L112 229L65 268Z" fill="#f4a08c"/><path d="M112 214L175 244L164 260L112 229Z" fill="url(#townRoof)"/><path d="M79 268L99 259L99 287L79 296Z" fill="#9bd4d6" stroke="#fff1dc" stroke-width="3"/><path d="M105 286L126 277L126 310L105 319Z" fill="#9a6955" stroke="#fff0d9" stroke-width="3"/>
            <!-- café -->
            <ellipse cx="304" cy="315" rx="61" ry="14" fill="#567b60" opacity=".17"/><path d="M266 254L315 232L315 299L266 322Z" fill="#f6d7ad" stroke="#d8b58f" stroke-width="2"/><path d="M315 232L358 251L358 319L315 299Z" fill="#e9b98e" stroke="#c99b7d" stroke-width="2"/><path d="M256 249L311 214L369 244L358 260L315 238L267 267Z" fill="#83b8b0"/><path d="M256 249L311 214L311 229L267 267Z" fill="#a9d6c9"/><path d="M311 214L369 244L358 260L311 229Z" fill="#6faaa3"/><path d="M276 271L302 259L302 286L276 298Z" fill="#9bd5d2" stroke="#fff2dc" stroke-width="3"/><path d="M323 271L346 281L346 308L323 298Z" fill="#9bd5d2" stroke="#fff2dc" stroke-width="3"/><path d="M292 299L315 289L315 319L292 329Z" fill="#a36f58" stroke="#fff1d9" stroke-width="3"/><path d="M270 251L355 251" stroke="#fff4df" stroke-width="5"/><path d="M278 250L278 266M292 244L292 260M306 238L306 254M320 240L320 256M334 247L334 263" stroke="#fff4df" stroke-width="3"/>
            <!-- pastel shop -->
            <path d="M155 340L190 324L190 367L155 383Z" fill="#fff0d7" stroke="#d8b68f" stroke-width="2"/><path d="M190 324L222 338L222 381L190 367Z" fill="#e8b99a" stroke="#c99b7d" stroke-width="2"/><path d="M149 338L188 314L229 334L222 345L190 327L156 348Z" fill="#e9a9b2"/><path d="M149 338L188 314L188 325L156 348Z" fill="#f5c2bd"/><path d="M188 314L229 334L222 345L188 325Z" fill="#d98d9b"/><path d="M163 351L180 343L180 365L163 373Z" fill="#9bd3d3" stroke="#fff2dc" stroke-width="2"/><path d="M194 348L211 355L211 376L194 369Z" fill="#9bd3d3" stroke="#fff2dc" stroke-width="2"/>
            <!-- park fountain -->
            <ellipse cx="235" cy="397" rx="37" ry="17" fill="#75a979" opacity=".45"/><ellipse cx="235" cy="390" rx="30" ry="13" fill="#a4dfe0" stroke="#f4f0d9" stroke-width="4"/><path d="M235 388L235 365" stroke="#8cc9cf" stroke-width="5" stroke-linecap="round"/><path d="M235 370Q221 358 215 368M235 370Q249 358 255 368" fill="none" stroke="#8cc9cf" stroke-width="4" stroke-linecap="round"/>
            <!-- trees and flowers -->
            <g><path d="M44 350L50 307L60 307L67 354Z" fill="#986d51"/><g fill="#6eae79" stroke="#57996b" stroke-width="2"><circle cx="53" cy="294" r="25"/><circle cx="36" cy="307" r="18"/><circle cx="68" cy="310" r="19"/></g><circle cx="44" cy="287" r="7" fill="#a8d89b"/></g>
            <g><path d="M352 354L359 309L369 309L376 357Z" fill="#986d51"/><g fill="#79b982" stroke="#57996b" stroke-width="2"><circle cx="362" cy="296" r="25"/><circle cx="345" cy="309" r="18"/><circle cx="377" cy="312" r="19"/></g><circle cx="352" cy="289" r="7" fill="#b9e0a7"/></g>
            <g><path d="M119 405L124 375L132 375L137 410Z" fill="#986d51"/><g fill="#85c38a" stroke="#65a878" stroke-width="2"><circle cx="128" cy="365" r="20"/><circle cx="114" cy="376" r="15"/><circle cx="142" cy="378" r="15"/></g></g>
            <g fill="#f3a9b2"><circle cx="76" cy="371" r="6"/><circle cx="88" cy="380" r="5"/><circle cx="332" cy="383" r="6"/><circle cx="345" cy="374" r="5"/><circle cx="265" cy="435" r="6"/></g><g fill="#ffe29a"><circle cx="76" cy="371" r="2"/><circle cx="332" cy="383" r="2"/><circle cx="265" cy="435" r="2"/></g>
            <path d="M173 405L194 414L194 420L173 411Z" fill="#ad8062"/><path d="M177 411L177 420M191 417L191 426" stroke="#8b654e" stroke-width="3"/>
            <g transform="translate(277 444)"><path d="M0 9L10 0L32 0L42 9L42 19L0 19Z" fill="#ef9d91" stroke="#c77e79" stroke-width="2"/><path d="M13 2L29 2L35 9L8 9Z" fill="#d9f0e8"/><circle cx="9" cy="20" r="5" fill="#667b79"/><circle cx="34" cy="20" r="5" fill="#667b79"/></g>
          </svg>
          <div class="forest-scene-caption town-caption"><span class="scene-sparkle">⌂</span><div><strong>${districts[level-1]}</strong><small>Your town is growing, one little step at a time.</small></div></div>
          <div class="forest-growth town-growth"><span>TOWN LEVEL</span><strong>${level} / 6 districts</strong><i>${progress}% to next</i></div>
        </section>
        <section class="forest-progress town-progress"><div class="forest-progress-head"><div><small>TODAY IN YOUR TOWN</small><strong>${done} of ${total} habits completed</strong></div><span>🏡</span></div><div class="forest-progress-track"><i style="width:${total?Math.round(done/total*100):0}%"></i></div><div class="forest-progress-stats"><span>✨ ${tracked} tracked actions</span><span>🏘️ ${db.projects.length} projects</span></div></section>
        <section class="forest-shortcuts town-shortcuts" aria-label="Quick actions"><button data-view="habits"><span>🌱</span>Habits</button><button data-view="tasks"><span>☑️</span>Tasks</button><button data-view="projects"><span>🧺</span>Projects</button><button data-view="calendar"><span>🗓️</span>Calendar</button></section>
        ${todayHabits(3)}${graph()}<div class="forest-footer-note">A little progress builds a lovely little town ♡</div>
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