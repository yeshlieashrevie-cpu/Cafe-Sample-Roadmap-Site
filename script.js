/* =============================================
   CAFE ORBIT — script.js  v2.0
   30-Day Social Media Roadmap · Aero & Bean
   Fully Interactive · Enhanced UX
   ============================================= */

'use strict';

/* ─── STATE ─────────────────────────────────── */
let completedDays = JSON.parse(localStorage.getItem('completedDays') || '[]');
let currentDay    = 1;
let modalDay      = 1;

/* ─── SVG GRADIENT for progress ring ─────────── */
document.addEventListener('DOMContentLoaded', () => {
  const svgNS = 'http://www.w3.org/2000/svg';
  const defs  = document.createElementNS(svgNS, 'defs');
  const grad  = document.createElementNS(svgNS, 'linearGradient');
  grad.id = 'ringGrad';
  grad.setAttribute('gradientTransform', 'rotate(90)');
  const s1 = document.createElementNS(svgNS, 'stop');
  s1.setAttribute('offset','0%'); s1.setAttribute('stop-color','#7D39EB');
  const s2 = document.createElementNS(svgNS, 'stop');
  s2.setAttribute('offset','100%'); s2.setAttribute('stop-color','#C6FF33');
  grad.appendChild(s1); grad.appendChild(s2);
  defs.appendChild(grad);
  const ring = document.querySelector('.op-ring');
  if (ring) ring.insertBefore(defs, ring.firstChild);
});

/* ─── TOAST ──────────────────────────────────── */
let toastTimer;
function showToast(msg, icon = '✓') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.innerHTML = `<span class="toast-icon">${icon}</span>${msg}`;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ─── RIPPLE EFFECT ──────────────────────────── */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.ripple');
  if (!btn) return;
  const rect = btn.getBoundingClientRect();
  const size = Math.max(btn.clientWidth, btn.clientHeight) * 1.6;
  const x    = e.clientX - rect.left  - size / 2;
  const y    = e.clientY - rect.top   - size / 2;
  const wave = document.createElement('span');
  wave.className = 'ripple-wave';
  wave.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px`;
  btn.appendChild(wave);
  wave.addEventListener('animationend', () => wave.remove());
});

/* ─── CUSTOM CURSOR ──────────────────────────── */
(function initCursor() {
  const dot  = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  if (!dot || !ring) return;

  let mx = -100, my = -100, rx = -100, ry = -100;
  document.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; });

  function animateCursor() {
    dot.style.left  = mx + 'px';
    dot.style.top   = my + 'px';
    rx += (mx - rx) * 0.14;
    ry += (my - ry) * 0.14;
    ring.style.left = rx + 'px';
    ring.style.top  = ry + 'px';
    requestAnimationFrame(animateCursor);
  }
  animateCursor();

  document.addEventListener('mouseover', e => {
    if (e.target.closest('a,button,.day-card,.caption-card,.hashtag-pill,.vault-card,.vault-upload-btn')) {
      ring.classList.add('hovered');
    }
  });
  document.addEventListener('mouseout', e => {
    if (e.target.closest('a,button,.day-card,.caption-card,.hashtag-pill,.vault-card,.vault-upload-btn')) {
      ring.classList.remove('hovered');
    }
  });
})();

/* ─── NAV SCROLL EFFECT ──────────────────────── */
window.addEventListener('scroll', () => {
  const nav = document.getElementById('main-nav');
  if (nav) nav.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

/* ─── MOBILE MENU ────────────────────────────── */
function toggleMobileMenu() {
  const menu    = document.getElementById('mobile-menu');
  const burger  = document.getElementById('hamburger');
  const backdrop = document.getElementById('mob-backdrop');
  menu.classList.toggle('open');
  burger.classList.toggle('open');
  backdrop.classList.toggle('show');
  document.body.style.overflow = menu.classList.contains('open') ? 'hidden' : '';
}
function closeMobileMenu() {
  const menu    = document.getElementById('mobile-menu');
  const burger  = document.getElementById('hamburger');
  const backdrop = document.getElementById('mob-backdrop');
  menu.classList.remove('open');
  burger.classList.remove('open');
  backdrop.classList.remove('show');
  document.body.style.overflow = '';
}

/* ─── PAGE NAVIGATION ────────────────────────── */
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const page = document.getElementById(pageId);
  if (!page) return;
  page.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  document.querySelectorAll('.nav-links a').forEach(a => {
    a.classList.toggle('nav-active', a.dataset.page === pageId);
  });

  // Trigger reveals
  const revealEls = page.querySelectorAll('.reveal');
  revealEls.forEach((el, i) => {
    if (!el.classList.contains('visible')) {
      setTimeout(() => el.classList.add('visible'), 50 + i * 50);
    }
  });

  // Page-specific inits
  if (pageId === 'vault') renderVault();
}

/* ─── INDEXEDDB VAULT ────────────────────────── */
let db = null;

function initDB() {
  return new Promise((resolve) => {
    const request = indexedDB.open('CafeOrbitVault', 1);
    request.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('assets')) {
        db.createObjectStore('assets', { keyPath: 'id', autoIncrement: true });
      }
    };
    request.onsuccess = e => { db = e.target.result; resolve(); };
    request.onerror   = () => { console.warn('IndexedDB unavailable'); resolve(); };
  });
}

function saveAssetToDB(asset) {
  return new Promise((resolve, reject) => {
    if (!db) { reject('DB not ready'); return; }
    const tx  = db.transaction('assets', 'readwrite');
    const req = tx.objectStore('assets').add(asset);
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
}

function getAllAssetsFromDB() {
  return new Promise(resolve => {
    if (!db) { resolve([]); return; }
    const req = db.transaction('assets','readonly').objectStore('assets').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror   = () => resolve([]);
  });
}

function deleteAssetFromDB(id) {
  return new Promise((resolve, reject) => {
    if (!db) { resolve(); return; }
    const req = db.transaction('assets','readwrite').objectStore('assets').delete(id);
    req.onsuccess = resolve;
    req.onerror   = () => reject(req.error);
  });
}

/* ─── VAULT UI ───────────────────────────────── */
function triggerUpload() { document.getElementById('file-upload').click(); }

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async e => {
    try {
      await saveAssetToDB({ name: file.name, type: file.type, dataUrl: e.target.result, uploadedAt: new Date().toISOString() });
      await renderVault();
      showToast('Asset uploaded!', '📁');
    } catch (err) { alert('Could not save asset: ' + err); }
  };
  reader.readAsDataURL(file);
  event.target.value = '';
}

async function deleteAsset(id) {
  await deleteAssetFromDB(id);
  await renderVault();
  showToast('Asset deleted', '🗑️');
}

async function renderVault() {
  const container = document.getElementById('uploaded-files-container');
  const grid      = document.getElementById('uploaded-assets-grid');
  if (!container || !grid) return;
  const assets = await getAllAssetsFromDB();
  if (!assets.length) { container.style.display = 'none'; return; }
  container.style.display = 'block';
  grid.innerHTML = assets.map(a => {
    const isImg = a.type && a.type.startsWith('image/');
    const thumb = isImg
      ? `<img src="${a.dataUrl}" class="uploaded-asset-img" alt="${a.name}">`
      : `<div class="uploaded-asset-vid">🎬</div>`;
    return `<div class="uploaded-asset-card">
      <button class="delete-asset-btn" onclick="deleteAsset(${a.id})" title="Delete">✕</button>
      ${thumb}<div class="uploaded-asset-info">${a.name}</div>
    </div>`;
  }).join('');
}

/* ─── VAULT PICKER ───────────────────────────── */
async function openVaultPicker() {
  const assets = await getAllAssetsFromDB();
  if (!assets.length) {
    showToast('Vault is empty — upload assets first', '📁');
    return;
  }
  const grid = document.getElementById('vault-picker-grid');
  grid.innerHTML = assets.map(a => {
    const isImg = a.type && a.type.startsWith('image/');
    const thumb = isImg
      ? `<img src="${a.dataUrl}" alt="${a.name}">`
      : `<div class="vid-thumb">🎬</div>`;
    const eUrl  = a.dataUrl.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
    const eName = a.name.replace(/'/g,"\\'");
    return `<div class="vault-picker-item" onclick="selectVaultAsset(${a.id},'${eUrl}','${eName}')">
      ${thumb}<div class="vault-picker-name">${a.name}</div>
    </div>`;
  }).join('');
  document.getElementById('vault-picker-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeVaultPicker() {
  document.getElementById('vault-picker-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

function selectVaultAsset(id, dataUrl, name) {
  const preview = document.getElementById('modal-selected-asset');
  const isImage = dataUrl.startsWith('data:image');
  preview.innerHTML = isImage
    ? `<img src="${dataUrl}" alt="${name}" style="width:100%;border-radius:12px;max-height:180px;object-fit:cover;display:block;margin-top:12px">
       <div class="selected-label">✅ Using: ${name}</div>`
    : `<div style="margin-top:12px;padding:20px;background:rgba(255,255,255,.04);border-radius:12px;text-align:center;font-size:24px">
       🎬<div class="selected-label">✅ Using: ${name}</div></div>`;
  closeVaultPicker();
  showToast(`Asset attached: ${name}`, '✅');
}

/* ─── DAY DATA ───────────────────────────────── */
const days = [
  { day:1,  week:1, theme:"Profile Setup & Optimization",         platform:"IG + FB",    type:"Photo",    postTime:"7:00 AM – 9:00 AM",  title:"Establish your brand voice and USP.",              caption:"Welcome to Aero & Bean! 🌿 We're the only cafe in the district pairing ethically sourced single-origin coffee with daily-baked artisan pastries. Whether you need a spot to focus or unwind, your new routine starts here.",                           asset:"Clean, minimalist storefront or interior shot.",                       hashtags:["#AeroAndBean","#DowntownDistrictCafe","#SpecialtyCoffee","#MinimalistCafe"] },
  { day:2,  week:1, theme:"Signature Product Spotlight",          platform:"IG",         type:"Photo",    postTime:"7:00 AM – 9:00 AM",  title:"Feature your top-selling drink to build desire.",   caption:"Meet the Aero Signature Latte. Ethically sourced, perfectly pulled, and crafted for your daily routine. Best paired with our fresh pastries. ☕",                                                                                                       asset:"Close-up of the Aero Signature Latte with perfect latte art.",        hashtags:["#AeroSignatureLatte","#SingleOriginCoffee","#CafeVibes"] },
  { day:3,  week:1, theme:"Behind the Scenes",                    platform:"IG Reels",   type:"Reel",     postTime:"12:00 PM – 2:00 PM", title:"Highlight your fresh, in-house baking process.",    caption:"The magic starts at 5 AM. 🌅 Watch as we prep our daily-baked artisan pastries. Nothing beats the smell of fresh dough and espresso in the morning.",                                                                                                  asset:"Hyper-lapse video of baking the morning artisan pastries.",            hashtags:["#ArtisanPastries","#BehindTheScenes","#AeroAndBean"] },
  { day:4,  week:1, theme:"Ambiance & Aesthetic",                 platform:"IG",         type:"Photo",    postTime:"7:00 AM – 9:00 AM",  title:"Showcase the 'Third Place' remote-friendly vibe.",  caption:"Need a change of scenery? Our space is designed for focus and comfort. Fast Wi-Fi, accessible power strips, and great coffee on tap. 💻✨",                                                                                                           asset:"Photo of solo seats with natural lighting and laptops.",               hashtags:["#WorkFromCafe","#RemoteWorkCafe","#DowntownEats"] },
  { day:5,  week:1, theme:"Menu Highlight",                       platform:"IG + FB",    type:"Photo",    postTime:"12:00 PM – 2:00 PM", title:"Show off a premium food item.",                     caption:"Our Smoked Turkey Croissant is baked fresh every single day. The perfect savory bite to pair with your mid-morning espresso. 🥐",                                                                                                                       asset:"High-quality, natural light photo of the Smoked Turkey Croissant.",   hashtags:["#AeroAndBean","#CafeEats","#DowntownDistrict"] },
  { day:6,  week:1, theme:"Team Introduction",                    platform:"IG",         type:"Photo",    postTime:"7:00 AM – 9:00 AM",  title:"Introduce the baristas behind the bar.",            caption:"Say hi to the team! 👋 We believe great coffee starts with great people. We're here to remember your name and your usual order.",                                                                                                                    asset:"Candid photo of a barista smiling while pulling a shot.",              hashtags:["#MeetTheTeam","#BaristaLife","#AeroFam"] },
  { day:7,  week:1, theme:"GMB Update",                           platform:"GMB",        type:"Update",   postTime:"9:00 AM",            title:"Ensure local search visibility.",                    caption:"Weekend plans? Join us for specialty coffee and fresh artisan pastries. We have fast Wi-Fi and plenty of comfortable seating. Open until 6PM!",                                                                                                        asset:"Wide shot of the cafe interior showing comfortable seating.",          hashtags:["#LocalCafe","#DowntownDistrictCafe"] },
  { day:8,  week:2, theme:"Limited-Time Offer",                   platform:"IG + FB",    type:"Promo",    postTime:"1:00 PM",            title:"Fix the 2PM slump with a slow-hour incentive.",     caption:"Need to beat the 2PM slump? 📉 Show this post to the barista between 2PM–4PM today for a free upsize on any iced drink!",                                                                                                                          asset:"Graphic or text-overlay photo mentioning 'Chill Hours'.",             hashtags:["#ChillHours","#AeroAndBeanPromo","#CafeDeals"] },
  { day:9,  week:2, theme:"Preference Poll",                      platform:"IG Stories", type:"Story",    postTime:"9:00 AM",            title:"Engage followers with a simple choice.",            caption:"What's your go-to weekend order? Aero Signature Latte or a classic Americano? Tap to vote!",                                                                                                                                                        asset:"Split-screen story image with poll sticker.",                         hashtags:["#CoffeePoll","#AeroAndBean"] },
  { day:10, week:2, theme:"Engagement — Tag & Poll",              platform:"IG",         type:"Photo",    postTime:"12:00 PM",           title:"Encourage tags to grow reach.",                     caption:"Tag your favorite coworker who owes you a coffee today. We'll wait... 😉☕",                                                                                                                                                                        asset:"Photo of two coffees on a table.",                                    hashtags:["#CoffeeBreak","#WorkFromCafe","#DowntownEats"] },
  { day:11, week:2, theme:"Work-From-Cafe Promo",                 platform:"FB",         type:"Photo",    postTime:"7:00 AM – 9:00 AM",  title:"Promote the Work-From-Cafe Package.",               caption:"Remote workers, this one is for you. Ask for our WFC Package: PHP 350 gets you fast Wi-Fi, refillable water, and 10% off all drinks for the day. 💻☕",                                                                                           asset:"Photo of a customer happily working on a laptop.",                    hashtags:["#WorkFromCafe","#RemoteWork","#AeroAndBean"] },
  { day:12, week:2, theme:"Process Video",                        platform:"IG Reels",   type:"Reel",     postTime:"7:00 AM",            title:"Visually satisfying coffee creation.",              caption:"The perfect pour. Every single time. Come get your Aero Signature Latte. 🤎",                                                                                                                                                                        asset:"Slow-mo video of milk pouring into espresso.",                        hashtags:["#LatteArt","#Satisfying","#SpecialtyCoffee"] },
  { day:13, week:2, theme:"Local Community Tie-In",               platform:"IG + FB",    type:"Carousel", postTime:"9:00 AM",            title:"Promote weekend brunch and community.",             caption:"Weekends are for unwinding. Grab a group table, enjoy a Smoked Turkey Croissant, and let us take care of the rest. 🥐✨",                                                                                                                          asset:"Carousel of a group table setup and close-up food shots.",            hashtags:["#WeekendBrunch","#DowntownDistrictCafe","#AeroAndBean"] },
  { day:14, week:2, theme:"Educational / Fun Fact",               platform:"IG",         type:"Photo",    postTime:"12:00 PM",           title:"Share the story behind your prices and quality.",   caption:"Did you know? All our beans are ethically sourced single-origin. It means better flavor for your cup, and better pay for the farmers. Taste the difference today. 🌱",                                                                              asset:"Close-up photo of coffee beans or a barista holding a bag of beans.", hashtags:["#SingleOrigin","#EthicalCoffee","#AeroAndBean"] },
  { day:15, week:3, theme:"Loyalty Program Intro",                platform:"IG + FB",    type:"Photo",    postTime:"7:00 AM – 9:00 AM",  title:"Launch the digital loyalty program.",               caption:"Loyalty pays off. 💳 Scan the QR code at the register today to join the Aero Club. Earn stamps, unlock free drinks, and get exclusive treats!",                                                                                                   asset:"Graphic showing a digital stamp card on a phone.",                    hashtags:["#AeroClub","#LoyaltyRewards","#AeroFam"] },
  { day:16, week:3, theme:"Customer Appreciation",                platform:"IG + FB",    type:"Carousel", postTime:"12:00 PM",           title:"Show appreciation to build emotional loyalty.",     caption:"To our regulars: thank you. Building a space for the Downtown District community is our dream, and seeing your faces every day makes it real. 🤎",                                                                                                  asset:"Carousel of aesthetic cafe shots and smiling staff.",                 hashtags:["#CustomerAppreciation","#DowntownDistrict","#AeroFam"] },
  { day:17, week:3, theme:"Follower Exclusive Offer",             platform:"IG Stories", type:"Story",    postTime:"11:00 AM",           title:"Reward followers with a midweek treat.",            caption:"Secret menu alert! 🤫 Show this story between 2PM–4PM today for a free pastry with any large signature drink.",                                                                                                                                   asset:"Story graphic with a 'Secret Offer' sticker.",                        hashtags:["#CafeDeals","#AeroAndBean"] },
  { day:18, week:3, theme:"Surprise & Delight Recap",             platform:"IG",         type:"Photo",    postTime:"6:00 PM",            title:"Highlight your 'Surprise & Delight' tactic.",       caption:"We love surprising our Aero Club members. Gave out 5 free pastries to random regulars today just because! Have you scanned your app yet? 🥐🎉",                                                                                                  asset:"Photo of a barista handing a pastry bag to a smiling customer.",      hashtags:["#AeroClub","#SurpriseAndDelight","#AeroFam"] },
  { day:19, week:3, theme:"Customer Story Feature",               platform:"IG + FB",    type:"Photo",    postTime:"12:00 PM",           title:"Share a relatable customer story.",                 caption:"Meet Alex. As a remote dev, he needed a reliable workspace. Now, we know his usual order before he even hits the counter. Thanks for making us your second home, Alex! 💻☕",                                                                       asset:"Photo of a customer (Alex) working with a coffee.",                   hashtags:["#CustomerStory","#RemoteWorkCafe","#AeroAndBean"] },
  { day:20, week:3, theme:"Menu Combo Highlight",                 platform:"FB",         type:"Photo",    postTime:"7:00 AM",            title:"Promote a combo offer for ease.",                   caption:"The perfect pairing: Our Aero Signature Latte + Smoked Turkey Croissant. Grab the combo today and save 15%. ☕🥐",                                                                                                                                asset:"Beautiful top-down shot of the latte and croissant together.",        hashtags:["#CafeCombo","#DowntownEats","#SpecialtyCoffee"] },
  { day:21, week:3, theme:"Community Event Tease",                platform:"IG + FB",    type:"Photo",    postTime:"6:00 PM",            title:"Invite the community to a weekend event.",          caption:"Join us tomorrow morning for our first Saturday Coffee-Tasting Session! Discover the notes of our new single-origin beans. Bring a friend! ☕🌿",                                                                                                  asset:"Graphic or photo of a coffee cupping setup.",                         hashtags:["#CoffeeTasting","#DowntownEvents","#AeroAndBean"] },
  { day:22, week:4, theme:"Referral Campaign Launch",             platform:"IG + FB",    type:"Photo",    postTime:"7:00 AM – 9:00 AM",  title:"Drive new traffic through existing loyalists.",     caption:"Good coffee is better shared. 👯‍♀️ Bring a friend who has never been to Aero & Bean this week, and your drink is on us!",                                                                                                                         asset:"Photo of two friends cheering with coffee cups.",                     hashtags:["#BringAFriend","#AeroFam","#CafeDeals"] },
  { day:23, week:4, theme:"Secret Menu Tease",                    platform:"IG Reels",   type:"Reel",     postTime:"12:00 PM",           title:"Build curiosity for slow hours.",                   caption:"We made something special... but you can only get it between 2 PM and 4 PM. Ask the barista for the 'Slow Hour Special' today. 🤫✨",                                                                                                               asset:"Teaser video of a barista making a unique, unlisted drink.",          hashtags:["#SecretMenu","#ChillHours","#AeroAndBean"] },
  { day:24, week:4, theme:"Review Request",                       platform:"IG Stories", type:"Story",    postTime:"9:00 AM",            title:"Push for Google Reviews for local SEO.",            caption:"Love our coffee? Leave us a review on Google! It helps our small business grow more than you know. ⭐️⭐️⭐️⭐️⭐️ Link in bio!",                                                                                                               asset:"Story graphic with 5 stars and a 'Review Us' call to action.",        hashtags:["#SupportLocal","#DowntownDistrict"] },
  { day:25, week:4, theme:"UGC Repost",                           platform:"IG",         type:"Photo",    postTime:"6:00 PM",            title:"Show off your loyal community.",                    caption:"We love seeing Aero & Bean through your eyes. 📸 Beautiful shot by @[username]! Tag us in your photos to be featured.",                                                                                                                           asset:"High-quality user-generated content (repost).",                       hashtags:["#AeroAndBean","#CafeVibes","#CustomerLove"] },
  { day:26, week:4, theme:"Milestone or Memory",                  platform:"FB",         type:"Photo",    postTime:"12:00 PM",           title:"Share a milestone or reflection.",                  caption:"It's been an amazing month. Watching those empty afternoon tables fill up with our amazing regulars is why we do this. Thank you, Downtown District! 🤎",                                                                                          asset:"Photo of a bustling cafe full of people.",                            hashtags:["#CafeJourney","#SmallBusiness","#AeroFam"] },
  { day:27, week:4, theme:"Re-engagement Post",                   platform:"IG Stories", type:"Story",    postTime:"8:00 AM",            title:"Re-engage customers who haven't visited.",          caption:"It's been a while! Come grab your favorite artisan pastry before they sell out today. 🥐💨",                                                                                                                                                     asset:"Boomerang of fresh pastries coming out of the oven.",                 hashtags:["#FreshBaked","#AeroAndBean"] },
  { day:28, week:4, theme:"Best-of-Month Recap",                  platform:"IG Reels",   type:"Reel",     postTime:"6:00 PM",            title:"Recap the best moments of the month.",              caption:"A month of great coffee, fresh bakes, and the best community in the district. Here's to many more! ☕✨",                                                                                                                                          asset:"Fast-paced montage reel of the month's best clips and photos.",       hashtags:["#AeroAndBean","#CafeLife","#DowntownDistrictCafe"] },
  { day:29, week:4, theme:"Weekend Prep CTA",                     platform:"IG + FB",    type:"Photo",    postTime:"7:00 AM",            title:"Prepare for the weekend rush.",                     caption:"The weekend is almost here. Whether you're brunching with friends or getting a head start on a project, we have your table ready. 🌿",                                                                                                              asset:"Wide shot of the cafe perfectly clean and prepped for the morning.",  hashtags:["#WeekendVibes","#SpecialtyCoffee","#AeroAndBean"] },
  { day:30, week:4, theme:"Community Appreciation & What's Next", platform:"IG + FB",    type:"Photo",    postTime:"12:00 PM",           title:"Wrap up the roadmap and look ahead.",               caption:"We're just getting started. Thank you to every single person who walked through our doors, joined the Aero Club, and supported our craft. See you tomorrow for your daily cup! ☕🤎",                                                              asset:"Photo of the entire cafe team waving or smiling outside the shop.",   hashtags:["#AeroFam","#DowntownDistrict","#SpecialtyCoffee","#CafeOrbit"] },
];

/* ─── CALENDAR RENDER ────────────────────────── */
function renderCalendar(filter = 'all') {
  [1,2,3,4].forEach(week => {
    const el = document.getElementById(`cal-week${week}`);
    if (!el) return;
    const weekDays = days.filter(d => d.week === week);
    el.innerHTML = weekDays.map(d => {
      const done    = completedDays.includes(d.day);
      const isToday = d.day === currentDay;
      let hide = false;
      if (filter === 'done'    && !done)  hide = true;
      if (filter === 'pending' &&  done)  hide = true;
      if (hide) return `<div class="day-card" style="opacity:.2;pointer-events:none">
        <div class="day-num">${d.day}</div>
        <div class="day-type">${d.theme}</div>
        <div class="day-check"></div></div>`;
      return `<div class="day-card ${done ? 'done' : ''} ${isToday ? 'today' : ''}" onclick="openModal(${d.day})" title="${d.theme}">
        <div class="day-num">${d.day}</div>
        <div class="day-type">${d.theme}</div>
        <div class="day-check">${done ? '✓' : ''}</div>
      </div>`;
    }).join('');
  });
}

/* ─── WEEK MINI STRIP ────────────────────────── */
function renderWeekMini() {
  const el = document.getElementById('week-mini');
  if (!el) return;
  const week     = Math.ceil(currentDay / 7);
  const weekDays = days.filter(d => d.week === week);
  const labels   = ['M','T','W','T','F','S','S'];
  el.innerHTML   = weekDays.map((d, i) => {
    const done    = completedDays.includes(d.day);
    const isToday = d.day === currentDay;
    const bg      = done ? 'var(--lime)' : isToday ? 'rgba(198,255,51,.1)' : 'rgba(255,255,255,.04)';
    const color   = done ? 'var(--black)' : isToday ? 'var(--lime)' : 'rgba(255,255,255,.35)';
    const border  = isToday ? '1px solid var(--lime)' : done ? '1px solid transparent' : '1px solid rgba(255,255,255,.07)';
    return `<div class="week-mini-cell" onclick="openModal(${d.day})" title="Day ${d.day}: ${d.theme}">
      <div class="wmc-num" style="background:${bg};color:${color};border:${border}">${d.day}</div>
      <div class="wmc-day">${labels[i]||''}</div>
    </div>`;
  }).join('');
}

/* ─── STATS UPDATE ───────────────────────────── */
function updateStats() {
  const done   = completedDays.length;
  const left   = 30 - done;
  const pct    = Math.round((done / 30) * 100);
  const week   = Math.ceil(currentDay / 7);

  let streak = 0;
  for (let i = currentDay; i >= 1; i--) {
    if (completedDays.includes(i)) streak++; else break;
  }

  // Helper
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  // Hero card stats
  set('s-done', done); set('s-left', left); set('s-streak', streak);
  set('hero-pct', pct); set('hero-day-num', currentDay);

  // Hero progress bar
  const pb = document.getElementById('hero-progress');
  if (pb) pb.style.width = pct + '%';

  // Mobile hero stats
  set('hms-done', done); set('hms-left', left); set('hms-streak', streak);

  // Nav & sidebar
  set('nav-day', currentDay); set('mob-nav-day', currentDay);
  set('qs-done', done); set('qs-streak', streak); set('qs-left', left); set('qs-week', week);

  // Progress tracker page
  set('op-done', done); set('op-left', left); set('op-streak', streak); set('op-pct', pct + '%');
  const circumference = 2 * Math.PI * 50; // r=50
  const offset = circumference - (pct / 100) * circumference;
  const ring = document.getElementById('progress-ring-circle');
  if (ring) ring.style.strokeDashoffset = offset;

  // Today's task card
  set('task-day-label', `Day ${currentDay} — Today's Task`);
  const cd = days[currentDay - 1];
  if (cd) {
    set('task-platform-badge', cd.platform);
    set('task-title-text', cd.theme);
    set('task-desc-text', cd.title);
    set('tf-type', cd.type); set('tf-time', cd.postTime);
    set('tf-asset', cd.asset); set('tf-goal', `Week ${cd.week} Goal`);
    set('tf-caption', cd.caption);
    set('tf-hashtags', cd.hashtags.join(' '));
  }

  updateMilestones(done);
}

function updateMilestones(done) {
  [[7,'m1'],[14,'m2'],[21,'m3'],[30,'m4']].forEach(([t, id]) => {
    const dot = document.getElementById(`${id}-dot`);
    if (dot) dot.className = done >= t ? 'milestone-dot unlocked' : 'milestone-dot locked';
  });
}

/* ─── MARK DONE ──────────────────────────────── */
function markDone() {
  if (!completedDays.includes(currentDay)) {
    completedDays.push(currentDay);
    localStorage.setItem('completedDays', JSON.stringify(completedDays));
    const dayNum = currentDay;
    if (currentDay < 30) currentDay++;
    updateStats();
    renderCalendar();
    renderWeekMini();
    showToast(`Day ${dayNum} complete! 🎉`, '✓');
    // Small confetti burst
    triggerConfetti();
  } else {
    showToast('Already completed!', 'ℹ️');
  }
}

function markDoneFromModal() { markDone(); closeModal(); }

/* ─── CONFETTI ───────────────────────────────── */
function triggerConfetti() {
  for (let i = 0; i < 18; i++) {
    const el = document.createElement('div');
    const colors = ['#C6FF33','#7D39EB','#9B5FF5','#ffffff'];
    const size   = 4 + Math.random() * 6;
    el.style.cssText = `
      position:fixed;top:${30 + Math.random() * 40}%;
      left:${20 + Math.random() * 60}%;
      width:${size}px;height:${size}px;
      background:${colors[Math.floor(Math.random()*colors.length)]};
      border-radius:${Math.random() > .5 ? '50%' : '2px'};
      pointer-events:none;z-index:9999;
      animation:confettiFall .9s ${Math.random() * .4}s ease-out forwards;
    `;
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }
}
// Inject confetti keyframes
const style = document.createElement('style');
style.textContent = `
  @keyframes confettiFall {
    0%   { opacity:1; transform:translateY(0) rotate(0deg) scale(1); }
    100% { opacity:0; transform:translateY(80px) rotate(360deg) scale(.5); }
  }`;
document.head.appendChild(style);

/* ─── MODAL ──────────────────────────────────── */
function openModal(dayNum) {
  const d = days[dayNum - 1];
  if (!d) return;
  modalDay = dayNum;

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const setHTML = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };

  set('modal-day-tag', `Day ${d.day} · Week ${d.week} · ${d.type}`);
  set('modal-title', d.theme);
  setHTML('modal-sub', `Platform: <strong>${d.platform}</strong> &nbsp;·&nbsp; Best time: <strong>${d.postTime}</strong>`);
  set('modal-details', d.title);
  set('modal-asset', d.asset);

  // Caption with copy hint
  const captionEl = document.getElementById('modal-caption');
  if (captionEl) {
    captionEl.dataset.text = d.caption;
    captionEl.querySelector('.copy-hint').textContent = 'tap to copy';
    captionEl.childNodes.forEach(n => { if (n.nodeType === Node.TEXT_NODE) n.remove(); });
    captionEl.insertBefore(document.createTextNode(d.caption), captionEl.firstChild);
  }

  setHTML('modal-hashtags', d.hashtags.map(h =>
    `<span class="modal-tag" onclick="copyTag('${h}')">${h}</span>`).join(''));

  // Reset vault
  const sel = document.getElementById('modal-selected-asset');
  if (sel) sel.innerHTML = '';

  document.getElementById('modal-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

function closeModalOutside(e) {
  if (e.target === document.getElementById('modal-overlay')) closeModal();
}

function copyModalCaption() {
  const el = document.getElementById('modal-caption');
  const text = el ? el.dataset.text : '';
  if (!text) return;
  navigator.clipboard.writeText(text).catch(() => {});
  el.querySelector('.copy-hint').textContent = '✓ Copied!';
  showToast('Caption copied!', '⧉');
  setTimeout(() => {
    const h = el.querySelector('.copy-hint');
    if (h) h.textContent = 'tap to copy';
  }, 1800);
}

function copyTag(tag) {
  navigator.clipboard.writeText(tag).catch(() => {});
  showToast(`Copied ${tag}`, '⧉');
}

/* ─── CAPTION COPY ───────────────────────────── */
function copyCaption(btn) {
  const card = btn.closest('.caption-card');
  const text = card ? card.querySelector('.caption-card-text').textContent : '';
  navigator.clipboard.writeText(text).catch(() => {});
  btn.textContent = '✓';
  btn.style.background = 'var(--lime)';
  btn.style.borderColor = 'var(--lime)';
  btn.style.color = 'var(--black)';
  showToast('Caption copied!', '⧉');
  setTimeout(() => {
    btn.textContent = '⧉';
    btn.style.background = '';
    btn.style.borderColor = '';
    btn.style.color = '';
  }, 1600);
}

/* ─── TASK CAPTION COPY ──────────────────────── */
function copyTaskCaption() {
  const text = document.getElementById('tf-caption')?.textContent;
  if (!text) return;
  navigator.clipboard.writeText(text).catch(() => {});
  showToast('Caption copied!', '⧉');
}
function copyTaskHashtags() {
  const text = document.getElementById('tf-hashtags')?.textContent;
  if (!text) return;
  navigator.clipboard.writeText(text).catch(() => {});
  showToast('Hashtags copied!', '#️⃣');
}

/* ─── CAPTION TABS ───────────────────────────── */
function initCaptionTabs() {
  document.querySelectorAll('.caption-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.caption-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const cat = tab.dataset.cat;
      document.querySelectorAll('.caption-card').forEach(card => {
        const show = cat === 'all' || card.dataset.cat === cat;
        card.classList.toggle('hidden', !show);
      });
    });
  });
}

/* ─── HASHTAG COPY ───────────────────────────── */
function initHashtagCopy() {
  document.querySelectorAll('.hashtag-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      navigator.clipboard.writeText(pill.textContent.trim()).catch(() => {});
      pill.classList.add('copied');
      showToast(`Copied ${pill.textContent.trim()}`, '⧉');
      setTimeout(() => pill.classList.remove('copied'), 900);
    });
  });
}

/* ─── CALENDAR FILTER ────────────────────────── */
function initCalendarFilter() {
  document.querySelectorAll('.cal-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cal-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderCalendar(btn.dataset.filter);
    });
  });
}

/* ─── HERO CARD 3D TILT ──────────────────────── */
function initHeroCardTilt() {
  const card = document.querySelector('.hero-card');
  if (!card || window.matchMedia('(hover: none)').matches) return;
  card.addEventListener('mousemove', e => {
    const r   = card.getBoundingClientRect();
    const cx  = r.left + r.width / 2;
    const cy  = r.top  + r.height / 2;
    const dx  = (e.clientX - cx) / (r.width  / 2);
    const dy  = (e.clientY - cy) / (r.height / 2);
    const rx  = dy * -6;
    const ry  = dx *  6;
    card.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg) scale3d(1.015,1.015,1)`;
  });
  card.addEventListener('mouseleave', () => {
    card.style.transform = '';
  });
}

/* ─── PROGRESS BAR ANIMATE ───────────────────── */
function animateProgressBar() {
  setTimeout(() => {
    const pct  = Math.round((completedDays.length / 30) * 100);
    const pb   = document.getElementById('hero-progress');
    if (pb) pb.style.width = pct + '%';
    const ring = document.getElementById('progress-ring-circle');
    if (ring) {
      const circumference = 2 * Math.PI * 50;
      ring.style.strokeDashoffset = circumference - (pct / 100) * circumference;
    }
  }, 700);
}

/* ─── KEYBOARD SHORTCUTS ─────────────────────── */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeVaultPicker(); closeMobileMenu(); }
  if (e.key === 'Enter' && document.getElementById('modal-overlay').classList.contains('open')) markDoneFromModal();
});

/* ─── SWIPE TO CLOSE MODALS (Touch) ─────────── */
(function initSwipeClose() {
  let startY = 0;
  const modals = ['modal-overlay', 'vault-picker-overlay'];
  modals.forEach(id => {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    overlay.addEventListener('touchstart', e => { startY = e.touches[0].clientY; }, { passive: true });
    overlay.addEventListener('touchend',   e => {
      const modal = overlay.querySelector('.modal');
      if (!modal) return;
      const dy = e.changedTouches[0].clientY - startY;
      if (dy > 80) {
        if (id === 'modal-overlay') closeModal();
        else closeVaultPicker();
      }
    }, { passive: true });
  });
})();

/* ─── MAIN INIT ──────────────────────────────── */
async function init() {
  // 1. IndexedDB
  await initDB();

  // 2. Calculate current day (first incomplete day)
  currentDay = 1;
  for (let i = 1; i <= 30; i++) {
    if (!completedDays.includes(i)) { currentDay = i; break; }
  }
  if (completedDays.length === 30) currentDay = 30;

  // 3. Render
  renderCalendar();
  renderWeekMini();
  updateStats();
  animateProgressBar();
  await renderVault();

  // 4. Interactions
  initCaptionCopy();
  initHashtagCopy();
  initCaptionTabs();
  initCalendarFilter();
  initHeroCardTilt();

  // 5. Show hero
  showPage('hero');
}

function initCaptionCopy() {
  // Already handled via onclick="copyCaption(this)" — no-op here for legacy compat
}

// Boot
init();
