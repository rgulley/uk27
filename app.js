// UK27 trip site: static page on GitHub Pages, posts and settings in Firebase (Firestore + Google sign-in).
import { firebaseConfig, OWNER_EMAIL } from './config.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GIVE = 'https://hbcwaco.managedmissions.com/Donations/Donate/107993?personId=897049';
const DEFAULT_STORY = "I'm going because Jesus changed my life, and I want people my age in the UK to have the chance to hear the same good news.\n\nMany of us think of the UK as a Christian country, but a lot has changed. Fewer than half of people there now call themselves Christian, and only about 4 in 100 people under 35 attend church each week. The churches we're partnering with are faithful and full of heart, and they've asked for help reaching young people in their towns.\n\nFor ten days, I'll be serving alongside one of those churches: teaching in schools, helping with events for kids and students, and having real conversations about faith. I need to raise $2,100 to go, and even more than that, I'd be grateful for your prayers. Would you consider being part of this with me?";
const SCHED = [['Mar 6','Depart DFW','Load the buses at Highland at 1 PM, overnight flight to Heathrow'],['Mar 7','Land in London',''],['Mar 8','London day','See the city and fight off jet lag'],['Mar 9','Train to ministry cities','Teams split, meet church leaders, start prep'],['Mar 10–13','Ministry days','Schools, outreach, events, prayer'],['Mar 14','Worship with our churches','Then back to a London hotel'],['Mar 15','Fly home','In Waco that evening']];
const CITIES = [['Birtley'],['Colburn','new'],['Consett'],['Durham'],['Edinburgh','new'],['Hexham'],['London'],['Newcastle'],['Porthcawl'],['Redcar'],['Reigate','new'],['Sunderland'],['Teesside'],['University Green','new'],['University Gold','new']];
const COST = [['Flights',1360],['Hotels',395],['Rail pass',150],['Ministry city lodging, food and travel',150],['Airport bus',45]];
const TYPES = ['All','Update','Blog','Vlog','Prayer'];

let S = { raised: 200, city: '', story: '' };
let posts = [], filter = 'All', editing = false;
let fb = null; // { db, auth, fs, au }
let justSignedIn = false;
const photoCache = new Map();

// ---------- static parts ----------
$('schedOut').innerHTML = SCHED.map(([d,t,s]) => `<li><time>${d}</time><div><strong>${t}</strong>${s?`<span>${s}</span>`:''}</div></li>`).join('');
$('cityList').innerHTML = CITIES.map(([c,n]) => `<span>${c}${n?'<em>new</em>':''}</span>`).join('');
$('costOut').innerHTML = COST.map(([l,v]) => `<div><span>${l}</span><b>$${v.toLocaleString()}</b><i style="--w:${(v/1360*100).toFixed(1)}%"></i></div>`).join('');
$('tabs').innerHTML = TYPES.map(t => `<button type="button" data-t="${t}" aria-pressed="${t===filter}">${t==='All'?'All':t==='Prayer'?'Prayer requests':t+'s'}</button>`).join('');
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.t; for (const x of $('tabs').children) x.setAttribute('aria-pressed', x.dataset.t === filter); renderFeed(); });

function renderTop() {
  const r = Math.max(0, Number(S.raised) || 0);
  $('raisedOut').textContent = '$' + r.toLocaleString();
  requestAnimationFrame(() => { $('meterOut').style.width = Math.min(100, r / 2100 * 100) + '%'; });
  $('cityOut').textContent = S.city || 'To be announced';
  $('storyOut').textContent = S.story || DEFAULT_STORY;
  $('storyNote').hidden = true;
  const now = new Date(), dep = new Date(2027, 2, 6);
  const days = Math.ceil((dep - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  $('countOut').textContent = days > 1 ? `In ${days} days` : days === 1 ? 'Tomorrow' : days === 0 ? 'Today' : 'On the trip';
}

function videoEmbed(url) {
  if (!/^https:\/\//.test(url || '')) return '';
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/);
  if (yt) return `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="Vlog" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
  return '';
}
function renderFeed() {
  const list = posts.filter(p => filter === 'All' || p.type === filter);
  if (!list.length) { $('feed').innerHTML = `<div class="empty">${posts.length ? 'Nothing in this category yet.' : 'Updates will start when we land in London on March 7. Thank you for checking in!'}</div>`; return; }
  $('feed').innerHTML = list.map(p => {
    const d = p.date ? new Date(p.date + 'T12:00:00').toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'}) : '';
    const emb = videoEmbed(p.video);
    const imgs = (p.photos || []).map(id => `<img data-photo="${esc(id)}" alt="">`).join('');
    const media = emb || imgs ? `<div class="media">${emb}${imgs}</div>` : '';
    const link = p.video && !emb && /^https:\/\//.test(p.video) ? `<a class="vlink" href="${esc(p.video)}" target="_blank" rel="noopener">Watch the vlog →</a>` : '';
    return `<article class="post">${media}<div class="body"><span class="tag">${esc(p.type)} · ${esc(d)}</span><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p>${link}${editing ? `<button class="del" type="button" data-id="${esc(p.id)}">Delete post</button>` : ''}</div></article>`;
  }).join('');
  for (const img of $('feed').querySelectorAll('img[data-photo]')) loadPhoto(img);
}
async function loadPhoto(img) {
  const id = img.dataset.photo;
  if (!photoCache.has(id)) photoCache.set(id, fb.fs.getDoc(fb.fs.doc(fb.db, 'photos', id)).then(s => s.exists() ? s.data().data : ''));
  const src = await photoCache.get(id);
  if (/^data:image\/(jpeg|png|webp);base64,/.test(src)) img.src = src;
}

renderTop(); renderFeed();
const t = new Date(); $('pDate').value = `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;

// ---------- Firebase ----------
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  for (const [max, q] of [[1600, .78], [1300, .7], [1000, .62], [800, .55]]) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q);
    if (url.length < 900000) return url;
  }
  throw new Error('That photo is too large even after shrinking.');
}

(async () => {
  if (!firebaseConfig || !firebaseConfig.apiKey) return; // not wired yet: page still works, just no posts
  const V = '10.14.1';
  const [{ initializeApp }, fs, au] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`)]);
  const app = initializeApp(firebaseConfig);
  fb = { db: fs.getFirestore(app), auth: au.getAuth(app), fs, au };

  fs.onSnapshot(fs.doc(fb.db, 'settings', 'main'), s => { if (s.exists()) { S = { ...S, ...s.data() }; renderTop(); if (editing) fillSettings(); } });
  fs.onSnapshot(fs.query(fs.collection(fb.db, 'posts'), fs.orderBy('date', 'desc')), q => {
    posts = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.at || 0) - (a.at || 0));
    renderFeed();
  });

  $('signIn').addEventListener('click', async () => {
    justSignedIn = true;
    try { await au.signInWithPopup(fb.auth, new au.GoogleAuthProvider()); }
    catch (e) { if (e.code !== 'auth/popup-closed-by-user') alert('Sign-in failed: ' + e.message); }
  });
  $('signOut').addEventListener('click', () => au.signOut(fb.auth));
  au.onAuthStateChanged(fb.auth, user => {
    editing = !!user && user.email === OWNER_EMAIL;
    $('editor').hidden = !editing;
    $('signIn').hidden = editing;
    if (user && !editing) { au.signOut(fb.auth); alert('Sorry, only Rob can post on this site.'); }
    if (editing) { fillSettings(); if (justSignedIn) $('editor').scrollIntoView({ behavior: 'smooth' }); }
    justSignedIn = false;
    renderFeed();
  });
})();

function fillSettings() { $('sRaised').value = S.raised || 0; $('sCity').value = S.city || ''; $('sStory').value = S.story || DEFAULT_STORY; }

$('postForm').addEventListener('submit', async e => {
  e.preventDefault(); const msg = $('pMsg'), btn = e.submitter;
  if (!fb || !editing) { msg.textContent = 'Sign in first.'; return; }
  btn.disabled = true;
  try {
    const { fs, db } = fb;
    const files = [...$('pMedia').files].slice(0, 6), ids = [];
    const postRef = fs.doc(fs.collection(db, 'posts'));
    for (let i = 0; i < files.length; i++) {
      msg.textContent = `Preparing photo ${i + 1} of ${files.length}…`;
      const ref = fs.doc(fs.collection(db, 'photos'));
      await fs.setDoc(ref, { data: await shrink(files[i]), post: postRef.id });
      ids.push(ref.id);
    }
    msg.textContent = 'Publishing…';
    await fs.setDoc(postRef, { type: $('pType').value, date: $('pDate').value, title: $('pTitle').value.trim(), body: $('pBody').value.trim(),
      photos: ids, video: $('pVideo').value.trim(), at: Date.now() });
    e.target.reset(); $('pDate').value = new Date().toLocaleDateString('en-CA');
    msg.textContent = 'Posted! It’s live for everyone.';
  } catch (err) { msg.textContent = 'Could not post: ' + (err?.message || 'unknown error'); }
  btn.disabled = false;
});

$('setForm').addEventListener('submit', async e => {
  e.preventDefault(); const msg = $('sMsg');
  if (!fb || !editing) { msg.textContent = 'Sign in first.'; return; }
  try {
    await fb.fs.setDoc(fb.fs.doc(fb.db, 'settings', 'main'), { raised: Math.max(0, Math.round(Number($('sRaised').value) || 0)), city: $('sCity').value.trim(), story: $('sStory').value.trim() });
    msg.textContent = 'Saved.';
  } catch (err) { msg.textContent = 'Could not save: ' + (err?.message || 'unknown error'); }
});

$('feed').addEventListener('click', async e => {
  const b = e.target.closest('.del'); if (!b || !fb) return;
  if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to delete'; return; }
  const p = posts.find(x => x.id === b.dataset.id); if (!p) return;
  try {
    for (const id of p.photos || []) await fb.fs.deleteDoc(fb.fs.doc(fb.db, 'photos', id));
    await fb.fs.deleteDoc(fb.fs.doc(fb.db, 'posts', p.id));
  } catch (err) { b.textContent = 'Could not delete'; }
});
