// script.js — общая логика для страниц локального прототипа
// ключи localStorage: sn_users, sn_posts, sn_messages, sn_session

/* ---------- storage helpers ---------- */
const storage = {
  get(k){ try{ return JSON.parse(localStorage.getItem(k) || 'null') }catch(e){return null} },
  set(k,v){ localStorage.setItem(k, JSON.stringify(v)) },
  rm(k){ localStorage.removeItem(k) }
};
if(!storage.get('sn_users')) storage.set('sn_users', []);
if(!storage.get('sn_posts')) storage.set('sn_posts', []);
if(!storage.get('sn_messages')) storage.set('sn_messages', []);

// uid
function uid(p='id'){ return p + '_' + Math.random().toString(36).slice(2,10) }
function now(){ return new Date().toISOString() }

// safe escape
function esc(s){ return (s||'').toString().replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]) }

// demo creation if empty
function maybeCreateDemo(){
  const users = storage.get('sn_users') || [];
  if(users.length===0){
    const a = { id: uid('u'), name:'Алекс', passHash:btoa('123'), avatar:'', bio:'Люблю прототипы', createdAt:now() };
    const b = { id: uid('u'), name:'Маша', passHash:btoa('123'), avatar:'', bio:'Тестовый пользователь', createdAt:now() };
    storage.set('sn_users',[a,b]);
    storage.set('sn_posts',[
      { id: uid('p'), userId:a.id, text:'Привет! Это тестовый пост. Напиши что-нибудь.', img:null, createdAt:now(), likes:[], comments:[] }
    ]);
  }
}

/* ---------- auth UI helpers (index.html) ---------- */
function ui_register(name, pass){
  if(!name || !pass){ alert('Введите имя и пароль'); return; }
  const users = storage.get('sn_users') || [];
  if(users.some(u=>u.name.toLowerCase()===name.toLowerCase())){ alert('Имя занято'); return; }
  const u = { id: uid('u'), name, passHash:btoa(pass), avatar:'', bio:'', createdAt: now() };
  users.push(u); storage.set('sn_users',users);
  storage.set('sn_session',{ userId: u.id });
  location.href = 'feed.html';
}
function ui_login(name, pass){
  if(!name || !pass){ alert('Введите имя и пароль'); return; }
  const users = storage.get('sn_users') || [];
  const u = users.find(x=>x.name.toLowerCase()===name.toLowerCase() && x.passHash===btoa(pass));
  if(!u){ alert('Пользователь не найден или пароль неверен'); return; }
  storage.set('sn_session',{ userId: u.id });
  location.href = 'feed.html';
}
function getSession(){ return storage.get('sn_session') || null }
function logout(){ storage.set('sn_session', null); location.href='index.html' }
function currentUser(){ const s=getSession(); if(!s) return null; return (storage.get('sn_users')||[]).find(u=>u.id===s.userId) || null }

/* ---------- page initializer (feed/profile/messages) ---------- */
function initPage(page){
  // attach nav buttons (if exist)
  const elFeed = document.getElementById('navFeed');
  const elProfile = document.getElementById('navProfile');
  const elMessages = document.getElementById('navMessages');
  const elLogout = document.getElementById('navLogout');
  if(elFeed) elFeed.onclick = ()=> location.href='feed.html';
  if(elProfile) elProfile.onclick = ()=> location.href='profile.html';
  if(elMessages) elMessages.onclick = ()=> location.href='messages.html';
  if(elLogout) elLogout.onclick = ()=> { if(confirm('Выйти?')) logout(); }

  // require auth except index
  const sess = getSession();
  if(!sess){ if(confirm('Вы не вошли. Перейти на страницу входа?')) location.href='index.html'; else {/* allow read-only? */} }

  if(page==='feed') feedPage();
  if(page==='profile') profilePage();
  if(page==='messages') messagesPage();
}

/* ---------- POSTS / FEED ---------- */
async function feedPage(){
  const me = currentUser();
  const createSection = document.getElementById('createSection');
  const createForm = document.getElementById('createForm');
  const toggleCreate = document.getElementById('toggleCreate');
  const btnPost = document.getElementById('btnPost');
  const btnCancelPost = document.getElementById('btnCancelPost');
  const postsEl = document.getElementById('posts');
  const meAvatar = document.getElementById('meAvatar');
  const meName = document.getElementById('meName');

  if(me){
    createSection.style.display='block';
    meAvatar.src = me.avatar || '';
    meName.textContent = me.name;
    toggleCreate.onclick = ()=> createForm.style.display = createForm.style.display==='none'?'block':'none';
    btnCancelPost.onclick = ()=> { document.getElementById('postText').value=''; document.getElementById('postImg').value=''; createForm.style.display='none' };
    btnPost.onclick = async ()=>{
      const text = document.getElementById('postText').value.trim();
      const file = document.getElementById('postImg').files[0];
      if(!text && !file){ alert('Пост пуст'); return; }
      let data = null;
      if(file) data = await fileToDataUrl(file);
      const posts = storage.get('sn_posts') || [];
      posts.push({ id: uid('p'), userId: me.id, text, img: data, createdAt: now(), likes:[], comments:[] });
      storage.set('sn_posts', posts);
      document.getElementById('postText').value=''; document.getElementById('postImg').value='';
      renderPosts();
      createForm.style.display='none';
    };
  } else {
    createSection.style.display='none';
  }

  renderPosts();

  function renderPosts(){
    const posts = (storage.get('sn_posts')||[]).slice().sort((a,b)=> new Date(b.createdAt)-new Date(a.createdAt));
    const users = storage.get('sn_users')||[];
    if(postsEl) postsEl.innerHTML = posts.length? posts.map(p=>{
      const u = users.find(x=>x.id===p.userId) || {name:'?','avatar':''};
      const liked = me && p.likes && p.likes.includes(me.id);
      return `
      <div class="post">
        <div class="meta">
          <img src="${u.avatar||''}" class="avatar small" onerror="this.style.visibility='hidden'">
          <div style="flex:1">
            <div style="display:flex;justify-content:space-between">
              <div><b>${esc(u.name)}</b><div class="muted" style="font-size:12px">${new Date(p.createdAt).toLocaleString()}</div></div>
              <div><button class="ghost" onclick="location.href='profile.html'">Профиль</button></div>
            </div>
            <div style="margin-top:8px">${esc(p.text).replace(/\n/g,'<br>')}</div>
            ${p.img?`<img class="post-img" src="${p.img}">`:''}
            <div class="row" style="margin-top:8px">
              <button class="like" onclick="toggleLike('${p.id}')">${liked? '♥':'♡'} ${p.likes?p.likes.length:0}</button>
              <button class="ghost" onclick="openComments('${p.id}')">Комменты (${p.comments?p.comments.length:0})</button>
            </div>
            <div id="comments_${p.id}" class="comment-box"></div>
          </div>
        </div>
      </div>
      `;
    }).join('') : '<div class="muted">Постов пока нет.</div>';
  }
}

/* like */
function toggleLike(postId){
  const s = getSession();
  if(!s){ alert('Войдите чтобы ставить лайки'); return; }
  const posts = storage.get('sn_posts')||[];
  const p = posts.find(x=>x.id===postId); if(!p) return;
  p.likes = p.likes||[];
  const idx = p.likes.indexOf(s.userId);
  if(idx>=0) p.likes.splice(idx,1); else p.likes.push(s.userId);
  storage.set('sn_posts', posts);
  location.reload(); // quick refresh on feed
}

/* comments UI */
function openComments(postId){
  const el = document.getElementById('comments_'+postId);
  if(!el) return;
  const posts = storage.get('sn_posts')||[];
  const p = posts.find(x=>x.id===postId);
  const users = storage.get('sn_users')||[];
  let html = '';
  if(p.comments && p.comments.length){
    html += p.comments.map(c=>{
      const u = users.find(x=>x.id===c.userId) || {name:c.name||'Гость', avatar:''};
      return `<div class="post" style="background:transparent;border:1px dashed rgba(255,255,255,0.02)">
        <div><b>${esc(u.name)}</b> <span class="muted" style="font-size:12px">${new Date(c.at).toLocaleString()}</span></div>
        <div style="margin-top:6px">${esc(c.text)}</div>
      </div>`;
    }).join('');
  }
  html += `<div style="margin-top:8px">
    <input id="c_name_${postId}" class="field" placeholder="Имя (если не в системе)" />
    <textarea id="c_text_${postId}" class="field" rows="2" placeholder="Комментарий"></textarea>
    <div class="row" style="margin-top:6px"><button onclick="sendComment('${postId}')">Отправить</button><button class="ghost" onclick="document.getElementById('comments_${postId}').innerHTML=''">Скрыть</button></div>
  </div>`;
  el.innerHTML = html;
}
function sendComment(postId){
  const txt = document.getElementById('c_text_'+postId).value.trim();
  const name = document.getElementById('c_name_'+postId).value.trim();
  if(!txt){ alert('Комментарий пуст'); return; }
  const session = getSession();
  const posts = storage.get('sn_posts')||[];
  const p = posts.find(x=>x.id===postId);
  const comment = { id: uid('c'), text: txt, at: now(), userId: session?session.userId:null, name: name || (session?currentUser().name:'Гость') };
  p.comments = p.comments||[];
  p.comments.push(comment);
  storage.set('sn_posts', posts);
  location.reload();
}

/* ---------- PROFILE ---------- */
function profilePage(){
  const user = currentUser();
  if(!user) return;
  document.getElementById('profileAvatar').src = user.avatar || '';
  document.getElementById('profileName').textContent = user.name;
  document.getElementById('profileId').textContent = 'ID: ' + user.id;
  document.getElementById('profileBio').value = user.bio || '';

  document.getElementById('changeAvatar').onclick = async ()=>{
    const f = document.createElement('input'); f.type='file'; f.accept='image/*';
    f.onchange = async ()=> {
      const file = f.files[0]; if(!file) return;
      user.avatar = await fileToDataUrl(file);
      saveUser(user);
      location.reload();
    }
    f.click();
  };
  document.getElementById('saveProfile').onclick = ()=>{
    user.bio = document.getElementById('profileBio').value.trim();
    saveUser(user);
    alert('Сохранено');
    location.reload();
  };
  renderMyPosts();
}
function saveUser(u){
  const users = storage.get('sn_users')||[];
  const idx = users.findIndex(x=>x.id===u.id);
  if(idx>=0) users[idx] = u; else users.push(u);
  storage.set('sn_users', users);
}
function renderMyPosts(){
  const user = currentUser();
  const myPostsEl = document.getElementById('myPosts');
  if(!user || !myPostsEl) return;
  const posts = (storage.get('sn_posts')||[]).filter(p=>p.userId===user.id).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  myPostsEl.innerHTML = posts.length? posts.map(p=>`<div class="post"><div class="muted" style="font-size:12px">${new Date(p.createdAt).toLocaleString()}</div><div style="margin-top:6px">${esc(p.text)}</div>${p.img?`<img src="${p.img}" class="post-img">`:''}</div>`).join('') : '<div class="muted">Постов нет</div>';
}

/* ---------- MESSAGES (simple bilateral chat) ---------- */
function messagesPage(){
  const me = currentUser();
  if(!me) return;
  const dialogsEl = document.getElementById('dialogs');
  const chatArea = document.getElementById('chatArea');
  const chatHeader = document.getElementById('chatHeader');
  const chatSend = document.getElementById('chatSend');
  const chatInput = document.getElementById('chatInput');
  const chatSendBtn = document.getElementById('chatSendBtn');

  // render users
  const users = (storage.get('sn_users')||[]).filter(u=>u.id!==me.id);
  if(users.length===0){ dialogsEl.innerHTML = '<div class="muted">Нет других пользователей</div>'; return; }
  dialogsEl.innerHTML = users.map(u=>`<div class="dialog-item" data-id="${u.id}"><b>${esc(u.name)}</b><div class="muted" style="font-size:12px">ID: ${u.id}</div></div>`).join('');

  // click handlers
  dialogsEl.querySelectorAll('.dialog-item').forEach(d=>{
    d.onclick = ()=> openDialog(d.getAttribute('data-id'));
  });

  let active = null;
  function openDialog(userId){
    active = userId;
    const u = (storage.get('sn_users')||[]).find(x=>x.id===userId);
    chatHeader.textContent = 'Чат с ' + (u?u.name:userId);
    chatSend.style.display = 'flex';
    renderMessages();
  }
  function renderMessages(){
    const meId = me.id;
    const msgs = (storage.get('sn_messages')||[]).filter(m=> (m.from===meId && m.to===active) || (m.from===active && m.to===meId)).sort((a,b)=>new Date(a.at)-new Date(b.at));
    chatArea.innerHTML = msgs.map(m=>`<div class="msg ${m.from===meId?'me':''}"><div class="muted" style="font-size:12px">${esc((storage.get('sn_users')||[]).find(u=>u.id===m.from)?.name||m.from)} · ${new Date(m.at).toLocaleTimeString()}</div><div style="margin-top:6px">${esc(m.text)}</div></div>`).join('');
    chatArea.scrollTop = chatArea.scrollHeight;
  }
  chatSendBtn.onclick = ()=> {
    const text = chatInput.value.trim();
    if(!text || !active) return;
    const msgs = storage.get('sn_messages')||[];
    msgs.push({ id: uid('m'), from: me.id, to: active, text, at: now() });
    storage.set('sn_messages', msgs);
    chatInput.value='';
    renderMessages();
  };
}

/* ---------- Utilities ---------- */
function getSession(){ return storage.get('sn_session') || null }
function fileToDataUrl(file){
  return new Promise((res,rej)=>{
    const r = new FileReader();
    r.onload = ()=> res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
function maybeCreateDemo(){ if(typeof window.maybeCreateDemoRun==='undefined'){ window.maybeCreateDemoRun=true; (function(){ const u=storage.get('sn_users')||[]; if(u.length===0){ const a={id:uid('u'),name:'Алекс',passHash:btoa('123'),avatar:'',bio:'Люблю прототипы',createdAt:now()}; const b={id:uid('u'),name:'Маша',passHash:btoa('123'),avatar:'',bio:'Тестовый пользователь',createdAt:now()}; storage.set('sn_users',[a,b]); storage.set('sn_posts',[{id:uid('p'),userId:a.id,text:'Привет! Это тестовый пост.',img:null,createdAt:now(),likes:[],comments:[]}]); } })() } }