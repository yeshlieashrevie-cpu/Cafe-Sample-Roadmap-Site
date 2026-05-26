/* =============================================
   CAFE ORBIT — script.js
   30-Day Social Media Roadmap · Aero & Bean
   ============================================= */

'use strict';

// ─── STATE ───────────────────────────────────
let completedDays = JSON.parse(localStorage.getItem('completedDays') || '[]');
let currentDay = 1;

// ─── PAGE NAVIGATION ─────────────────────────
/**
 * Shows the requested page, hides all others,
 * updates the active nav link, and triggers
 * reveal animations for elements in the new page.
 */
function showPage(pageId) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

  const page = document.getElementById(pageId);
  if (!page) return;

  page.classList.add('active');
  window.scrollTo(0, 0);

  // Highlight the matching nav link
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.classList.toggle('nav-active', a.dataset.page === pageId);
  });

  // Trigger reveal animations for this page (staggered)
  const revealEls = page.querySelectorAll('.reveal');
  revealEls.forEach((el, i) => {
    if (!el.classList.contains('visible')) {
      setTimeout(() => el.classList.add('visible'), 60 + i * 55);
    }
  });
}

// ─── INDEXEDDB VAULT ─────────────────────────
/**
 * The Vault uses IndexedDB instead of localStorage so
 * there is no 5 MB cap — full-resolution photos and
 * video clips are stored without quota errors.
 * Assets can be selected directly inside a day post
 * modal via the "📁 Select from Vault" button.
 */
let db = null;

function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('CafeOrbitVault', 1);

    request.onupgradeneeded = function (e) {
      const database = e.target.result;
      if (!database.objectStoreNames.contains('assets')) {
        database.createObjectStore('assets', { keyPath: 'id', autoIncrement: true });
      }
    };

    request.onsuccess = function (e) {
      db = e.target.result;
      resolve();
    };

    request.onerror = function () {
      console.warn('IndexedDB could not be opened. Vault will be unavailable.');
      resolve(); // Resolve anyway so the rest of the app still works
    };
  });
}

function saveAssetToDB(asset) {
  return new Promise((resolve, reject) => {
    if (!db) { reject('DB not ready'); return; }
    const tx    = db.transaction('assets', 'readwrite');
    const store = tx.objectStore('assets');
    const req   = store.add(asset);
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
}

function getAllAssetsFromDB() {
  return new Promise((resolve) => {
    if (!db) { resolve([]); return; }
    const tx    = db.transaction('assets', 'readonly');
    const store = tx.objectStore('assets');
    const req   = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror   = () => resolve([]);
  });
}

function deleteAssetFromDB(id) {
  return new Promise((resolve, reject) => {
    if (!db) { resolve(); return; }
    const tx    = db.transaction('assets', 'readwrite');
    const store = tx.objectStore('assets');
    const req   = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror   = () => reject(req.error);
  });
}

// ─── VAULT UPLOAD ─────────────────────────────
function triggerUpload() {
  document.getElementById('file-upload').click();
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async function (e) {
    const asset = {
      name:       file.name,
      type:       file.type,
      dataUrl:    e.target.result,
      uploadedAt: new Date().toISOString()
    };
    try {
      await saveAssetToDB(asset);
      await renderVault();
    } catch (err) {
      alert('Could not save asset: ' + err);
    }
  };
  reader.readAsDataURL(file);
  event.target.value = ''; // Reset so the same file can be uploaded again
}

async function deleteAsset(id) {
  await deleteAssetFromDB(id);
  await renderVault();
}

// ─── RENDER VAULT ─────────────────────────────
async function renderVault() {
  const container = document.getElementById('uploaded-files-container');
  const grid      = document.getElementById('uploaded-assets-grid');
  if (!container || !grid) return;

  const assets = await getAllAssetsFromDB();

  if (assets.length === 0) {
    container.style.display = 'none';
    return;
  }

  container.style.display = 'block';

  grid.innerHTML = assets.map(asset => {
    const isImage = asset.type && asset.type.startsWith('image/');
    const preview = isImage
      ? `<img src="${asset.dataUrl}" class="uploaded-asset-img" alt="${asset.name}">`
      : `<div class="uploaded-asset-vid">🎬</div>`;

    return `
      <div class="uploaded-asset-card">
        <button class="delete-asset-btn" onclick="deleteAsset(${asset.id})" title="Delete asset">✕</button>
        ${preview}
        <div class="uploaded-asset-info">${asset.name}</div>
      </div>`;
  }).join('');
}

// ─── VAULT PICKER (inside day modal) ──────────
async function openVaultPicker() {
  const assets    = await getAllAssetsFromDB();
  const overlay   = document.getElementById('vault-picker-overlay');
  const pickerGrid = document.getElementById('vault-picker-grid');

  if (assets.length === 0) {
    // Close day modal briefly, go to vault, come back message
    alert('Your Vault is empty! Go to the Vault page and upload your photos or videos first.');
    return;
  }

  pickerGrid.innerHTML = assets.map(asset => {
    const isImage = asset.type && asset.type.startsWith('image/');
    const preview = isImage
      ? `<img src="${asset.dataUrl}" alt="${asset.name}">`
      : `<div class="vid-thumb">🎬</div>`;

    // Escape single quotes in dataUrl for inline onclick
    const escapedUrl  = asset.dataUrl.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const escapedName = asset.name.replace(/'/g, "\\'");

    return `
      <div class="vault-picker-item" onclick="selectVaultAsset(${asset.id}, '${escapedUrl}', '${escapedName}')">
        ${preview}
        <div class="vault-picker-name">${asset.name}</div>
      </div>`;
  }).join('');

  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeVaultPicker() {
  document.getElementById('vault-picker-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

function selectVaultAsset(id, dataUrl, name) {
  const preview = document.getElementById('modal-selected-asset');
  const isImage = dataUrl.startsWith('data:image');

  if (isImage) {
    preview.innerHTML = `
      <img src="${dataUrl}" alt="${name}" style="width:100%;border-radius:12px;max-height:200px;object-fit:cover;display:block;margin-top:12px">
      <div class="selected-label">✅ Using: ${name}</div>`;
  } else {
    preview.innerHTML = `
      <div style="margin-top:12px;padding:20px;background:rgba(255,255,255,0.04);border-radius:12px;text-align:center;font-size:24px">🎬
        <div class="selected-label" style="margin-top:8px">✅ Using: ${name}</div>
      </div>`;
  }

  closeVaultPicker();
}

// ─── DAY DATA ─────────────────────────────────
const days = [
  { day: 1,  week: 1, title: "Establish your brand voice and USP.",               theme: "Profile Setup & Optimization",         platform: "IG + FB",    type: "Photo",  caption: "Welcome to Aero & Bean! 🌿 We're the only cafe in the district pairing ethically sourced single-origin coffee with daily-baked artisan pastries. Whether you need a spot to focus or unwind, your new routine starts here.",                                                                                                          asset: "Clean, minimalist storefront or interior shot.",                         hashtags: ["#AeroAndBean","#DowntownDistrictCafe","#SpecialtyCoffee","#MinimalistCafe"],                  postTime: "7:00 AM – 9:00 AM" },
  { day: 2,  week: 1, title: "Feature your top-selling drink to build desire.",    theme: "Signature Product Spotlight",           platform: "IG",         type: "Photo",  caption: "Meet the Aero Signature Latte. Ethically sourced, perfectly pulled, and crafted for your daily routine. Best paired with our fresh pastries. ☕",                                                                                                                                                                                       asset: "Close-up of the Aero Signature Latte with perfect latte art.",           hashtags: ["#AeroSignatureLatte","#SingleOriginCoffee","#CafeVibes"],            postTime: "7:00 AM – 9:00 AM" },
  { day: 3,  week: 1, title: "Highlight your fresh, in-house baking process.",    theme: "Behind the Scenes",                     platform: "IG Reels",   type: "Reel",   caption: "The magic starts at 5 AM. 🌅 Watch as we prep our daily-baked artisan pastries. Nothing beats the smell of fresh dough and espresso in the morning.",                                                                                                                                                                                    asset: "Hyper-lapse video of baking the morning artisan pastries.",               hashtags: ["#ArtisanPastries","#BehindTheScenes","#AeroAndBean"],                 postTime: "12:00 PM – 2:00 PM" },
  { day: 4,  week: 1, title: "Showcase the 'Third Place' remote-friendly vibe.",  theme: "Ambiance & Aesthetic",                  platform: "IG",         type: "Photo",  caption: "Need a change of scenery? Our space is designed for focus and comfort. Fast Wi-Fi, accessible power strips, and great coffee on tap. 💻✨",                                                                                                                                                                                                 asset: "Photo of solo seats with natural lighting and laptops.",                  hashtags: ["#WorkFromCafe","#RemoteWorkCafe","#DowntownEats"],                    postTime: "7:00 AM – 9:00 AM" },
  { day: 5,  week: 1, title: "Show off a premium food item.",                     theme: "Menu Highlight",                        platform: "IG + FB",    type: "Photo",  caption: "Our Smoked Turkey Croissant is baked fresh every single day. The perfect savory bite to pair with your mid-morning espresso. 🥐",                                                                                                                                                                                                          asset: "High-quality, natural light photo of the Smoked Turkey Croissant.",       hashtags: ["#AeroAndBean","#CafeEats","#DowntownDistrict"],                       postTime: "12:00 PM – 2:00 PM" },
  { day: 6,  week: 1, title: "Introduce the baristas behind the bar.",            theme: "Team Introduction",                     platform: "IG",         type: "Photo",  caption: "Say hi to the team! 👋 We believe great coffee starts with great people. We're here to remember your name and your usual order.",                                                                                                                                                                                                           asset: "Candid photo of a barista smiling while pulling a shot.",                 hashtags: ["#MeetTheTeam","#BaristaLife","#AeroFam"],                             postTime: "7:00 AM – 9:00 AM" },
  { day: 7,  week: 1, title: "Ensure local search visibility.",                   theme: "GMB Update",                            platform: "GMB",        type: "Update", caption: "Weekend plans? Join us for specialty coffee and fresh artisan pastries. We have fast Wi-Fi and plenty of comfortable seating. Open until 6PM!",                                                                                                                                                                                          asset: "Use a wide shot of the cafe interior showing comfortable seating.",       hashtags: ["#LocalCafe","#DowntownDistrictCafe"],                                 postTime: "9:00 AM" },
  { day: 8,  week: 2, title: "Fix the 2PM slump with a slow-hour incentive.",    theme: "Limited-Time Offer",                    platform: "IG + FB",    type: "Promo",  caption: "Need to beat the 2PM slump? 📉 Show this post to the barista between 2PM-4PM today for a free upsize on any iced drink!",                                                                                                                                                                                                              asset: "Graphic or text-overlay photo mentioning 'Chill Hours'.",                hashtags: ["#ChillHours","#AeroAndBeanPromo","#CafeDeals"],                       postTime: "1:00 PM" },
  { day: 9,  week: 2, title: "Engage followers with a simple choice.",            theme: "Preference Poll",                       platform: "IG Stories", type: "Story",  caption: "What's your go-to weekend order? Aero Signature Latte or a classic Americano? Tap to vote!",                                                                                                                                                                                                                                          asset: "Split-screen story image with poll sticker.",                             hashtags: ["#CoffeePoll","#AeroAndBean"],                                         postTime: "9:00 AM" },
  { day: 10, week: 2, title: "Encourage tags to grow reach.",                     theme: "Engagement — Tag & Poll",               platform: "IG",         type: "Photo",  caption: "Tag your favorite coworker who owes you a coffee today. We'll wait... 😉☕",                                                                                                                                                                                                                                                           asset: "Photo of two coffees on a table.",                                        hashtags: ["#CoffeeBreak","#WorkFromCafe","#DowntownEats"],                       postTime: "12:00 PM" },
  { day: 11, week: 2, title: "Promote the Work-From-Cafe Package.",               theme: "Work-From-Cafe Promo",                  platform: "FB",         type: "Photo",  caption: "Remote workers, this one is for you. Ask for our WFC Package: PHP 350 gets you fast Wi-Fi, refillable water, and 10% off all drinks for the day. 💻☕",                                                                                                                                                                              asset: "Photo of a customer happily working on a laptop.",                        hashtags: ["#WorkFromCafe","#RemoteWork","#AeroAndBean"],                         postTime: "7:00 AM – 9:00 AM" },
  { day: 12, week: 2, title: "Visually satisfying coffee creation.",              theme: "Process Video",                         platform: "IG Reels",   type: "Reel",   caption: "The perfect pour. Every single time. Come get your Aero Signature Latte. 🤎",                                                                                                                                                                                                                                                         asset: "Slow-mo video of milk pouring into espresso.",                            hashtags: ["#LatteArt","#Satisfying","#SpecialtyCoffee"],                         postTime: "7:00 AM" },
  { day: 13, week: 2, title: "Promote weekend brunch and community.",             theme: "Local Community Tie-In",                platform: "IG + FB",    type: "Carousel", caption: "Weekends are for unwinding. Grab a group table, enjoy a Smoked Turkey Croissant, and let us take care of the rest. 🥐✨",                                                                                                                                                                                                         asset: "Carousel of a group table setup and close-up food shots.",               hashtags: ["#WeekendBrunch","#DowntownDistrictCafe","#AeroAndBean"],              postTime: "9:00 AM" },
  { day: 14, week: 2, title: "Share the story behind your prices and quality.",   theme: "Educational / Fun Fact",                platform: "IG",         type: "Photo",  caption: "Did you know? All our beans are ethically sourced single-origin. It means better flavor for your cup, and better pay for the farmers. Taste the difference today. 🌱",                                                                                                                                                                  asset: "Close-up photo of coffee beans or a barista holding a bag of beans.",    hashtags: ["#SingleOrigin","#EthicalCoffee","#AeroAndBean"],                      postTime: "12:00 PM" },
  { day: 15, week: 3, title: "Launch the digital loyalty program.",               theme: "Loyalty Program Intro",                 platform: "IG + FB",    type: "Photo",  caption: "Loyalty pays off. 💳 Scan the QR code at the register today to join the Aero Club. Earn stamps, unlock free drinks, and get exclusive treats!",                                                                                                                                                                                     asset: "Graphic showing a digital stamp card on a phone.",                        hashtags: ["#AeroClub","#LoyaltyRewards","#AeroFam"],                             postTime: "7:00 AM – 9:00 AM" },
  { day: 16, week: 3, title: "Show appreciation to build emotional loyalty.",     theme: "Customer Appreciation",                 platform: "IG + FB",    type: "Carousel", caption: "To our regulars: thank you. Building a space for the Downtown District community is our dream, and seeing your faces every day makes it real. 🤎",                                                                                                                                                                               asset: "Carousel of aesthetic cafe shots and smiling staff.",                     hashtags: ["#CustomerAppreciation","#DowntownDistrict","#AeroFam"],               postTime: "12:00 PM" },
  { day: 17, week: 3, title: "Reward followers with a midweek treat.",            theme: "Follower Exclusive Offer",              platform: "IG Stories", type: "Story",  caption: "Secret menu alert! 🤫 Show this story between 2PM-4PM today for a free pastry with any large signature drink.",                                                                                                                                                                                                                    asset: "Story graphic with a 'Secret Offer' sticker.",                           hashtags: ["#CafeDeals","#AeroAndBean"],                                          postTime: "11:00 AM" },
  { day: 18, week: 3, title: "Highlight your 'Surprise & Delight' tactic.",       theme: "Surprise & Delight Recap",              platform: "IG",         type: "Photo",  caption: "We love surprising our Aero Club members. Gave out 5 free pastries to random regulars today just because! Have you scanned your app yet? 🥐🎉",                                                                                                                                                                                    asset: "Photo of a barista handing a pastry bag to a smiling customer.",         hashtags: ["#AeroClub","#SurpriseAndDelight","#AeroFam"],                         postTime: "6:00 PM" },
  { day: 19, week: 3, title: "Share a relatable customer story.",                 theme: "Customer Story Feature",                platform: "IG + FB",    type: "Photo",  caption: "Meet Alex. As a remote dev, he needed a reliable workspace. Now, we know his usual order before he even hits the counter. Thanks for making us your second home, Alex! 💻☕",                                                                                                                                                          asset: "Photo of a customer (Alex) working with a coffee.",                       hashtags: ["#CustomerStory","#RemoteWorkCafe","#AeroAndBean"],                    postTime: "12:00 PM" },
  { day: 20, week: 3, title: "Promote a combo offer for ease.",                   theme: "Menu Combo Highlight",                  platform: "FB",         type: "Photo",  caption: "The perfect pairing: Our Aero Signature Latte + Smoked Turkey Croissant. Grab the combo today and save 15%. ☕🥐",                                                                                                                                                                                                                 asset: "Beautiful top-down shot of the latte and croissant together.",            hashtags: ["#CafeCombo","#DowntownEats","#SpecialtyCoffee"],                      postTime: "7:00 AM" },
  { day: 21, week: 3, title: "Invite the community to a weekend event.",          theme: "Community Event Tease",                 platform: "IG + FB",    type: "Photo",  caption: "Join us tomorrow morning for our first Saturday Coffee-Tasting Session! Discover the notes of our new single-origin beans. Bring a friend! ☕🌿",                                                                                                                                                                                  asset: "Graphic or photo of a coffee cupping setup.",                             hashtags: ["#CoffeeTasting","#DowntownEvents","#AeroAndBean"],                    postTime: "6:00 PM" },
  { day: 22, week: 4, title: "Drive new traffic through existing loyalists.",     theme: "Referral Campaign Launch",              platform: "IG + FB",    type: "Photo",  caption: "Good coffee is better shared. 👯‍♀️ Bring a friend who has never been to Aero & Bean this week, and your drink is on us!",                                                                                                                                                                                                         asset: "Photo of two friends cheering with coffee cups.",                         hashtags: ["#BringAFriend","#AeroFam","#CafeDeals"],                              postTime: "7:00 AM – 9:00 AM" },
  { day: 23, week: 4, title: "Build curiosity for slow hours.",                   theme: "Secret Menu Tease",                     platform: "IG Reels",   type: "Reel",   caption: "We made something special... but you can only get it between 2 PM and 4 PM. Ask the barista for the 'Slow Hour Special' today. 🤫✨",                                                                                                                                                                                               asset: "Teaser video of a barista making a unique, unlisted drink.",              hashtags: ["#SecretMenu","#ChillHours","#AeroAndBean"],                           postTime: "12:00 PM" },
  { day: 24, week: 4, title: "Push for Google Reviews for local SEO.",            theme: "Review Request",                        platform: "IG Stories", type: "Story",  caption: "Love our coffee? Leave us a review on Google! It helps our small business grow more than you know. ⭐️⭐️⭐️⭐️⭐️ Link in bio!",                                                                                                                                                                                               asset: "Story graphic with 5 stars and a 'Review Us' call to action.",           hashtags: ["#SupportLocal","#DowntownDistrict"],                                  postTime: "9:00 AM" },
  { day: 25, week: 4, title: "Show off your loyal community.",                    theme: "UGC Repost",                            platform: "IG",         type: "Photo",  caption: "We love seeing Aero & Bean through your eyes. 📸 Beautiful shot by @[username]! Tag us in your photos to be featured.",                                                                                                                                                                                                          asset: "High-quality user-generated content (repost).",                           hashtags: ["#AeroAndBean","#CafeVibes","#CustomerLove"],                          postTime: "6:00 PM" },
  { day: 26, week: 4, title: "Share a milestone or reflection.",                  theme: "Milestone or Memory",                   platform: "FB",         type: "Photo",  caption: "It's been an amazing month. Watching those empty afternoon tables fill up with our amazing regulars is why we do this. Thank you, Downtown District! 🤎",                                                                                                                                                                          asset: "Photo of a bustling cafe full of people.",                                hashtags: ["#CafeJourney","#SmallBusiness","#AeroFam"],                           postTime: "12:00 PM" },
  { day: 27, week: 4, title: "Re-engage customers who haven't visited.",          theme: "Re-engagement Post",                    platform: "IG Stories", type: "Story",  caption: "It's been a while! Come grab your favorite artisan pastry before they sell out today. 🥐💨",                                                                                                                                                                                                                                 asset: "Boomerang of fresh pastries coming out of the oven.",                     hashtags: ["#FreshBaked","#AeroAndBean"],                                         postTime: "8:00 AM" },
  { day: 28, week: 4, title: "Recap the best moments of the month.",              theme: "Best-of-Month Recap",                   platform: "IG Reels",   type: "Reel",   caption: "A month of great coffee, fresh bakes, and the best community in the district. Here's to many more! ☕✨",                                                                                                                                                                                                                        asset: "Fast-paced montage reel of the month's best clips and photos.",           hashtags: ["#AeroAndBean","#CafeLife","#DowntownDistrictCafe"],                   postTime: "6:00 PM" },
  { day: 29, week: 4, title: "Prepare for the weekend rush.",                     theme: "Weekend Prep CTA",                      platform: "IG + FB",    type: "Photo",  caption: "The weekend is almost here. Whether you're brunching with friends or getting a head start on a project, we have your table ready. 🌿",                                                                                                                                                                                           asset: "Wide shot of the cafe perfectly clean and prepped for the morning.",      hashtags: ["#WeekendVibes","#SpecialtyCoffee","#AeroAndBean"],                    postTime: "7:00 AM" },
  { day: 30, week: 4, title: "Wrap up the roadmap and look ahead.",               theme: "Community Appreciation & What's Next",  platform: "IG + FB",    type: "Photo",  caption: "We're just getting started. Thank you to every single person who walked through our doors, joined the Aero Club, and supported our craft. See you tomorrow for your daily cup! ☕🤎",                                                                                                                                              asset: "Photo of the entire cafe team waving or smiling outside the shop.",       hashtags: ["#AeroFam","#DowntownDistrict","#SpecialtyCoffee","#CafeOrbit"],       postTime: "12:00 PM" }
];

// ─── CALENDAR RENDER ──────────────────────────
function renderCalendar() {
  [1, 2, 3, 4].forEach(week => {
    const el = document.getElementById(`cal-week${week}`);
    if (!el) return;
    const weekDays = days.filter(d => d.week === week);
    el.innerHTML = weekDays.map(d => {
      const done    = completedDays.includes(d.day);
      const isToday = d.day === currentDay;
      return `
        <div class="day-card ${done ? 'done' : ''} ${isToday ? 'today' : ''}" onclick="openModal(${d.day})">
          <div class="day-num">${d.day}</div>
          <div class="day-type">${d.theme}</div>
          <div class="day-check">${done ? '✓' : ''}</div>
        </div>`;
    }).join('');
  });
}

// ─── THIS-WEEK MINI STRIP ─────────────────────
function renderWeekMini() {
  const el = document.getElementById('week-mini');
  if (!el) return;
  const week     = Math.ceil(currentDay / 7);
  const weekDays = days.filter(d => d.week === week);
  const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  el.innerHTML = weekDays.map((d, idx) => {
    const done    = completedDays.includes(d.day);
    const isToday = d.day === currentDay;
    return `
      <div style="text-align:center;cursor:pointer" onclick="openModal(${d.day})">
        <div style="
          width:36px;height:36px;border-radius:10px;margin:0 auto 6px;
          display:flex;align-items:center;justify-content:center;
          font-family:var(--font-display);font-size:13px;font-weight:700;
          background:${done ? 'var(--lime)' : isToday ? 'rgba(198,255,51,0.1)' : 'rgba(255,255,255,0.05)'};
          color:${done ? 'var(--black)' : isToday ? 'var(--lime)' : 'rgba(255,255,255,0.4)'};
          border:${isToday ? '1px solid var(--lime)' : '1px solid rgba(255,255,255,0.08)'};
        ">${d.day}</div>
        <div style="font-size:9px;color:rgba(255,255,255,0.2)">${dayLabels[idx] || ''}</div>
      </div>`;
  }).join('');
}

// ─── STATS UPDATE ─────────────────────────────
function updateStats() {
  const done   = completedDays.length;
  const left   = 30 - done;
  const pct    = Math.round((done / 30) * 100);
  const week   = Math.ceil(currentDay / 7);

  let streak = 0;
  for (let i = currentDay; i >= 1; i--) {
    if (completedDays.includes(i)) streak++; else break;
  }

  // Update all stat displays
  [['s-done',  done],  ['qs-done',   done]].forEach(([id, v]) => { const el = document.getElementById(id); if (el) el.textContent = v; });
  [['s-left',  left],  ['qs-left',   left]].forEach(([id, v]) => { const el = document.getElementById(id); if (el) el.textContent = v; });
  [['s-streak',streak],['qs-streak', streak]].forEach(([id, v]) => { const el = document.getElementById(id); if (el) el.textContent = v; });

  const pctEl  = document.getElementById('hero-pct');    if (pctEl)  pctEl.textContent = pct;
  const progEl = document.getElementById('hero-progress'); if (progEl) progEl.style.width = pct + '%';
  const qw     = document.getElementById('qs-week');     if (qw)     qw.textContent = week;
  const nd     = document.getElementById('nav-day');     if (nd)     nd.textContent = currentDay;
  const hd     = document.getElementById('hero-day-num'); if (hd)    hd.textContent = currentDay;

  // Update the today's task card
  const tl = document.getElementById('task-day-label');
  if (tl) tl.textContent = `Day ${currentDay} — Today's Task`;

  const cd = days[currentDay - 1];
  if (cd) {
    const tCard = document.querySelector('.todays-task-card');
    if (tCard) {
      const badge = tCard.querySelector('.platform-badge-text');
      if (badge) badge.textContent = cd.platform;

      const titleEl = tCard.querySelector('.task-title');
      if (titleEl) titleEl.textContent = cd.theme;

      const descEl = tCard.querySelector('.task-desc');
      if (descEl) descEl.textContent = cd.title;

      const fields = tCard.querySelectorAll('.task-field-value');
      if (fields.length >= 4) {
        fields[0].textContent = cd.type;
        fields[1].textContent = cd.postTime;
        fields[2].textContent = cd.asset;
        fields[3].textContent = `Week ${cd.week} Goal`;
      }

      const captions = tCard.querySelectorAll('.task-caption-text');
      if (captions.length >= 2) {
        captions[0].textContent = cd.caption;
        captions[1].textContent = cd.hashtags.join(' ');
      }
    }
  }

  updateMilestones(done);
}

function updateMilestones(done) {
  [[7, 'm1'], [14, 'm2'], [21, 'm3'], [30, 'm4']].forEach(([threshold, id]) => {
    const dot = document.getElementById(`${id}-dot`);
    if (dot) dot.className = done >= threshold ? 'milestone-dot unlocked' : 'milestone-dot locked';
  });
}

// ─── MARK DONE ────────────────────────────────
function markDone() {
  if (!completedDays.includes(currentDay)) {
    completedDays.push(currentDay);
    localStorage.setItem('completedDays', JSON.stringify(completedDays));
    if (currentDay < 30) currentDay++;
    updateStats();
    renderCalendar();
    renderWeekMini();
  }
}

function markDoneFromModal() {
  markDone();
  closeModal();
}

// ─── DAY DETAIL MODAL ─────────────────────────
function openModal(dayNum) {
  const d = days[dayNum - 1];
  if (!d) return;

  document.getElementById('modal-day-tag').textContent   = `Day ${d.day} · Week ${d.week} · ${d.type}`;
  document.getElementById('modal-title').textContent     = d.theme;
  document.getElementById('modal-sub').innerHTML         = `Platform: <strong>${d.platform}</strong> &nbsp;·&nbsp; Best time: <strong>${d.postTime}</strong>`;
  document.getElementById('modal-details').innerHTML     = d.title;
  document.getElementById('modal-caption').textContent   = d.caption;
  document.getElementById('modal-asset').textContent     = d.asset;
  document.getElementById('modal-hashtags').innerHTML    = d.hashtags.map(h => `<span class="modal-tag">${h}</span>`).join('');

  // Clear any previously selected vault asset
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

// ─── COPY CAPTIONS ────────────────────────────
function initCaptionCopy() {
  document.querySelectorAll('.caption-copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const text = btn.nextElementSibling
        ? btn.nextElementSibling.nextElementSibling
          ? btn.nextElementSibling.nextElementSibling.textContent
          : btn.nextElementSibling.textContent
        : '';
      // Find the caption text element within the same card
      const card = btn.closest('.caption-card');
      const captionText = card ? card.querySelector('.caption-card-text').textContent : text;
      navigator.clipboard.writeText(captionText).catch(() => {});
      btn.textContent = '✓';
      btn.style.background = 'var(--lime)';
      btn.style.color      = 'var(--black)';
      setTimeout(() => {
        btn.textContent      = '⧉';
        btn.style.background = '';
        btn.style.color      = '';
      }, 1500);
    });
  });
}

// ─── COPY HASHTAGS ────────────────────────────
function initHashtagCopy() {
  document.querySelectorAll('.hashtag-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      navigator.clipboard.writeText(pill.textContent.trim()).catch(() => {});
      const orig = pill.style.background;
      pill.style.background = 'var(--violet)';
      pill.style.color      = 'white';
      setTimeout(() => {
        pill.style.background = orig;
        pill.style.color      = '';
      }, 800);
    });
  });
}

// ─── CAPTION TABS ─────────────────────────────
function initCaptionTabs() {
  document.querySelectorAll('.caption-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.caption-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });
}

// ─── PROGRESS BAR INIT ────────────────────────
function animateProgressBar() {
  setTimeout(() => {
    const prog = document.getElementById('hero-progress');
    if (prog) {
      const pct = Math.round((completedDays.length / 30) * 100);
      prog.style.width = pct + '%';
    }
  }, 600);
}

// ─── MAIN INIT ────────────────────────────────
async function init() {
  // 1. Boot IndexedDB for Vault
  await initDB();

  // 2. Determine current working day (first incomplete day)
  currentDay = 1;
  for (let i = 1; i <= 30; i++) {
    if (!completedDays.includes(i)) { currentDay = i; break; }
  }

  // 3. Render data-driven components
  renderCalendar();
  renderWeekMini();
  updateStats();
  animateProgressBar();
  await renderVault();

  // 4. Wire up UI interactions
  initCaptionCopy();
  initHashtagCopy();
  initCaptionTabs();

  // 5. Show hero page by default
  showPage('hero');
}

// Boot
init();
