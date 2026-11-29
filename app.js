// 1. BURAYA KENDİ FIREBASE CONFIG BİLGİLERİNİ YAPIŞTIR
const firebaseConfig = {
 apiKey: "AIzaSyBIl-ZF5etwiOMvyNpf0i8Uoa2g-aqaMHU",
  authDomain: "izusel-74afe.firebaseapp.com",
  projectId: "izusel-74afe",
  storageBucket: "izusel-74afe.firebasestorage.app",
  messagingSenderId: "540080270433",
  appId: "1:540080270433:web:b3ed2d7d9d14d227998e20"
};

// 2. BURAYA EMAILJS BİLGİLERİNİ YAPIŞTIR (Boş bırakılırsa sadece site içi bildirim çalışır)
const EMAILJS_CONFIG = {
  publicKey: "eeDl6VTzUI2BK3I12",
  serviceId: "service_d8j1uy9",
  templateId: "template_cqgpoam"
};

const INSTRUCTOR_SECRET = "HOCA2026";

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

if (EMAILJS_CONFIG.publicKey && !EMAILJS_CONFIG.publicKey.startsWith("BURAYA")) {
  emailjs.init(EMAILJS_CONFIG.publicKey);
}

let currentUser = null;
let userProfile = null;
let allUsbItems = [];
let allSites = [];

// Yardımcı Fonksiyonlar
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 3500);
}

function escapeHtml(str = "") {
  return String(str).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}

function formatUrl(url) {
  if (!url) return "";
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

// Akademik Yıl Bazlı Otomatik Sınıf Hesaplama (Her Eylül güncellenir)
function calculateGrade(startYear) {
  const now = new Date();
  const academicYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const grade = academicYear - Number(startYear) + 1;
  if (grade < 1) return "Hazırlık";
  if (grade > 4) return "Mezun";
  return `${grade}. Sınıf`;
}

// Google ile Giriş & Çıkış
document.getElementById("btn-google-login").addEventListener("click", () => {
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider).catch(err => showToast("Giriş hatası: " + err.message));
});

document.getElementById("btn-logout").addEventListener("click", () => auth.signOut());

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    currentUser = null;
    document.getElementById("auth-screen").classList.remove("hidden");
    document.getElementById("app-screen").classList.add("hidden");
    return;
  }
  currentUser = user;
  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("app-screen").classList.remove("hidden");

  const userDoc = await db.collection("users").doc(user.uid).get();
  if (!userDoc.exists) {
    openProfileModal(true);
  } else {
    userProfile = userDoc.data();
    applyProfileToUI();
    startRealtimeListeners();
  }
});

// Profil Modalı & Otomatik Sınıf Önizleme
function openProfileModal(isFirstTime = false) {
  const modal = document.getElementById("profile-modal");
  modal.classList.remove("hidden");
  document.getElementById("btn-close-profile").classList.toggle("hidden", isFirstTime);

  document.getElementById("prof-name").value = userProfile?.name || currentUser.displayName || "";
  document.getElementById("prof-dept").value = userProfile?.department || "Sosyal Hizmet";
  document.getElementById("prof-year").value = userProfile?.startYear || "2025";
  document.getElementById("prof-role").value = userProfile?.role || "student";
  updateGradePreview();
  toggleRoleInput();
}

function updateGradePreview() {
  const yr = document.getElementById("prof-year").value;
  document.getElementById("prof-grade-preview").textContent = `Hesaplanan Sınıf: ${calculateGrade(yr)}`;
}

function toggleRoleInput() {
  const isInst = document.getElementById("prof-role").value === "instructor";
  document.getElementById("prof-code-wrapper").classList.toggle("hidden", !isInst);
}

document.getElementById("prof-year").addEventListener("change", updateGradePreview);
document.getElementById("prof-role").addEventListener("change", toggleRoleInput);
document.getElementById("btn-edit-profile").addEventListener("click", () => openProfileModal(false));
document.getElementById("btn-close-profile").addEventListener("click", () => {
  document.getElementById("profile-modal").classList.add("hidden");
});

document.getElementById("profile-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const role = document.getElementById("prof-role").value;
  const code = document.getElementById("prof-code").value.trim();

  if (role === "instructor" && code !== INSTRUCTOR_SECRET) {
    showToast("Hoca doğrulama kodu hatalı!");
    return;
  }

  const data = {
    uid: currentUser.uid,
    name: document.getElementById("prof-name").value.trim(),
    email: currentUser.email,
    department: document.getElementById("prof-dept").value,
    startYear: Number(document.getElementById("prof-year").value),
    role,
    lastSeen: userProfile?.lastSeen || Date.now()
  };

  await db.collection("users").doc(currentUser.uid).set(data);
  userProfile = data;
  document.getElementById("profile-modal").classList.add("hidden");
  applyProfileToUI();
  startRealtimeListeners();
  showToast("Profil bilgilerin güncellendi!");
});

function applyProfileToUI() {
  const grade = calculateGrade(userProfile.startYear);
  const roleText = userProfile.role === "instructor" ? " • Akademisyen" : "";
  document.getElementById("user-badge").textContent = `${userProfile.department} - ${grade}${roleText}`;
  document.getElementById("usb-pin-wrapper").classList.toggle("hidden", userProfile.role !== "instructor");
}

// Sekme Geçişleri & Filtre
document.getElementById("tab-usb").addEventListener("click", () => switchTab("usb"));
document.getElementById("tab-sites").addEventListener("click", () => switchTab("sites"));
document.getElementById("filter-scope").addEventListener("change", () => {
  renderUsbItems();
  renderSites();
});

function switchTab(tab) {
  document.getElementById("tab-usb").classList.toggle("active", tab === "usb");
  document.getElementById("tab-sites").classList.toggle("active", tab === "sites");
  document.getElementById("section-usb").classList.toggle("hidden", tab !== "usb");
  document.getElementById("section-sites").classList.toggle("hidden", tab !== "sites");
}

// Gerçek Zamanlı Veri Dinleyicileri
let listenersStarted = false;
function startRealtimeListeners() {
  if (listenersStarted) {
    renderUsbItems();
    renderSites();
    return;
  }
  listenersStarted = true;

  db.collection("usb_items").onSnapshot((snap) => {
    allUsbItems = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    renderUsbItems();
    updateNotifications();
  });

  db.collection("sites").onSnapshot((snap) => {
    allSites = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    renderSites();
    updateNotifications();
  });

  setInterval(renderUsbItems, 30000); // Kalan süreyi 30 sn'de bir güncelle
}

// Fotoğraf Sıkıştırma (Ücretsiz Firestore saklaması için)
function compressImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 750;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// Toplu Sınıf Maili Gönderimi (EmailJS)
async function sendClassNotificationEmails(title, typeLabel) {
  if (!EMAILJS_CONFIG.publicKey || EMAILJS_CONFIG.publicKey.startsWith("BURAYA")) {
    showToast("Paylaşım eklendi (EmailJS anahtarı girilmediği için yalnızca site içi bildirim gitti).");
    return;
  }
  try {
    const usersSnap = await db.collection("users").get();
    const classmates = usersSnap.docs
      .map(d => d.data())
      .filter(u => u.uid !== currentUser.uid && u.department === userProfile.department && u.startYear === userProfile.startYear);

    const classInfo = `${userProfile.department} ${calculateGrade(userProfile.startYear)}`;
    for (const mate of classmates) {
      await emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templateId, {
        to_email: mate.email,
        to_name: mate.name,
        sender_name: userProfile.name,
        class_info: classInfo,
        title: `[${typeLabel}] ${title}`,
        site_url: window.location.href
      });
    }
    showToast(`${classmates.length} sınıf arkadaşına e-posta bildirimi gönderildi!`);
  } catch (err) {
    showToast("Paylaşım yayınlandı (E-posta kotası dolu olduğundan yalnızca site içi bildirim gitti).");
  }
}

// 1. SANAL USB EKLEME & LİSTELEME
document.getElementById("usb-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("usb-title").value.trim();
  const content = document.getElementById("usb-content").value.trim();
  const link = formatUrl(document.getElementById("usb-link").value.trim());
  const durationMin = Number(document.getElementById("usb-duration").value);
  const isPinned = userProfile.role === "instructor" && document.getElementById("usb-pin").checked;
  const sendMail = document.getElementById("usb-send-mail").checked;
  const imgFile = document.getElementById("usb-image").files[0];

  let imageBase64 = "";
  if (imgFile) imageBase64 = await compressImage(imgFile);

  const now = Date.now();
  const expiresAt = durationMin > 0 ? now + durationMin * 60000 : null;

  await db.collection("usb_items").add({
    title,
    content,
    link,
    imageBase64,
    department: userProfile.department,
    startYear: userProfile.startYear,
    authorName: userProfile.name,
    authorUid: currentUser.uid,
    isInstructor: userProfile.role === "instructor",
    isPinned,
    expiresAt,
    createdAt: now
  });

  e.target.reset();
  showToast("İçerik Sanal USB'ye yüklendi!");
  if (sendMail) sendClassNotificationEmails(title, "Sanal USB");
});

function renderUsbItems() {
  const container = document.getElementById("usb-list");
  const scope = document.getElementById("filter-scope").value;
  const now = Date.now();

  const validItems = allUsbItems.filter(item => {
    if (item.expiresAt && item.expiresAt < now && !item.isPinned) {
      db.collection("usb_items").doc(item.id).delete().catch(() => {});
      return false;
    }
    if (scope === "class") {
      return item.department === userProfile.department && item.startYear === userProfile.startYear;
    }
    return true;
  });

  validItems.sort((a, b) => (b.isPinned - a.isPinned) || (b.createdAt - a.createdAt));

  if (!validItems.length) {
    container.innerHTML = `<p class="muted">Bu alanda henüz aktif bir Sanal USB paylaşımı yok.</p>`;
    return;
  }

  container.innerHTML = validItems.map(item => {
    const minsLeft = item.expiresAt ? Math.max(1, Math.ceil((item.expiresAt - now) / 60000)) : null;
    const timerBadge = item.isPinned
      ? `<span class="tag tag-pin">📌 Sabitlendi</span>`
      : (minsLeft ? `<span class="tag tag-timer">⏳ ${minsLeft} dk kaldı</span>` : `<span class="tag">Süresiz</span>`);

    const pinBtn = (userProfile.role === "instructor" && item.authorUid === currentUser.uid)
      ? `<button class="btn-ghost" onclick="togglePin('${item.id}', ${!item.isPinned})">${item.isPinned ? "Sabitlemeyi Kaldır" : "📌 Sabitle"}</button>`
      : "";

    const delBtn = (item.authorUid === currentUser.uid)
      ? `<button class="btn-ghost" onclick="deleteUsbItem('${item.id}')">Sil</button>`
      : "";

    return `
      <div class="card item-card ${item.isPinned ? "pinned" : ""}">
        <div>
          <div class="card-top">
            <span class="tag">${escapeHtml(item.department)} • ${calculateGrade(item.startYear)}</span>
            ${timerBadge}
          </div>
          <div class="item-title">${escapeHtml(item.title)}</div>
          ${item.content ? `<p class="item-desc">${escapeHtml(item.content)}</p>` : ""}
          ${item.imageBase64 ? `<img src="${item.imageBase64}" class="item-img" alt="Paylaşılan görsel" />` : ""}
          ${item.link ? `<a href="${escapeHtml(item.link)}" target="_blank" class="btn-outline">🔗 Belgeyi / Linki Aç</a>` : ""}
        </div>
        <div class="card-meta">
          <span>${escapeHtml(item.authorName)} ${item.isInstructor ? "(Hoca)" : ""}</span>
          <div>${pinBtn}${delBtn}</div>
        </div>
      </div>
    `;
  }).join("");
}

window.togglePin = (id, newState) => db.collection("usb_items").doc(id).update({ isPinned: newState });
window.deleteUsbItem = (id) => db.collection("usb_items").doc(id).delete();

// 2. SİTE VİTRİNİ & PUANLAMA
document.getElementById("site-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("site-title").value.trim();
  const url = formatUrl(document.getElementById("site-url").value.trim());
  const description = document.getElementById("site-desc").value.trim();
  const sendMail = document.getElementById("site-send-mail").checked;

  await db.collection("sites").add({
    title,
    url,
    description,
    department: userProfile.department,
    startYear: userProfile.startYear,
    authorName: userProfile.name,
    authorUid: currentUser.uid,
    ratings: {},
    comments: [],
    createdAt: Date.now()
  });

  e.target.reset();
  showToast("Proje siten vitrine eklendi!");
  if (sendMail) sendClassNotificationEmails(title, "Yeni Proje Sitesi");
});

function getSiteAverage(ratings = {}) {
  const entries = Object.values(ratings);
  if (!entries.length) return { avg: 0, count: 0 };
  const sum = entries.reduce((acc, r) => acc + (Number(r.design) + Number(r.func)) / 2, 0);
  return { avg: (sum / entries.length).toFixed(1), count: entries.length };
}

function renderSites() {
  const container = document.getElementById("sites-list");
  const scope = document.getElementById("filter-scope").value;

  const filtered = allSites.filter(s => {
    if (scope === "class") {
      return s.department === userProfile.department && s.startYear === userProfile.startYear;
    }
    return true;
  });

  filtered.sort((a, b) => Number(getSiteAverage(b.ratings).avg) - Number(getSiteAverage(a.ratings).avg));

  if (!filtered.length) {
    container.innerHTML = `<p class="muted">Henüz eklenmiş bir proje sitesi bulunmuyor.</p>`;
    return;
  }

  container.innerHTML = filtered.map((site, index) => {
    const { avg, count } = getSiteAverage(site.ratings);
    const isOwner = site.authorUid === currentUser.uid;
    const myVote = site.ratings?.[currentUser.uid];
    const commentsHtml = (site.comments || []).slice(-3).map(c =>
      `<div class="comment-line"><strong>${escapeHtml(c.author)}:</strong> ${escapeHtml(c.text)}</div>`
    ).join("");

    return `
      <div class="card item-card">
        <div>
          <div class="card-top">
            <span class="tag">#${index + 1} • ${escapeHtml(site.department)}</span>
            <span class="score-box">⭐ ${avg} (${count} oy)</span>
          </div>
          <div class="item-title">${escapeHtml(site.title)}</div>
          <p class="item-desc">${escapeHtml(site.description)}</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <a href="${escapeHtml(site.url)}" target="_blank" class="btn-primary">🌐 Siteyi İncele</a>
            ${isOwner
              ? `<span class="tag" style="align-self:center;">Kendi Projen</span>`
              : `<button class="btn-outline" onclick="openRatingModal('${site.id}', '${escapeHtml(site.title)}')">${myVote ? "Puanını Güncelle" : "Puan Ver"}</button>`
            }
          </div>
          <div class="comments-box">
            ${commentsHtml || `<span class="muted">Henüz yorum yok.</span>`}
            <form class="comment-form" onsubmit="addSiteComment(event, '${site.id}')">
              <input type="text" placeholder="Kısa geri bildirim yaz..." required />
              <button type="submit" class="btn-outline">Gönder</button>
            </form>
          </div>
        </div>
        <div class="card-meta">
          <span>Geliştirici: ${escapeHtml(site.authorName)}</span>
          ${isOwner ? `<button class="btn-ghost" onclick="deleteSite('${site.id}')">Sil</button>` : ""}
        </div>
      </div>
    `;
  }).join("");
}

window.deleteSite = (id) => db.collection("sites").doc(id).delete();

window.addSiteComment = async (e, siteId) => {
  e.preventDefault();
  const input = e.target.querySelector("input");
  const text = input.value.trim();
  if (!text) return;

  await db.collection("sites").doc(siteId).update({
    comments: firebase.firestore.FieldValue.arrayUnion({
      author: userProfile.name,
      text,
      date: Date.now()
    })
  });
  input.value = "";
};

// Puanlama Modalı
window.openRatingModal = (siteId, siteName) => {
  document.getElementById("rate-site-id").value = siteId;
  document.getElementById("rate-site-name").textContent = `${siteName} - Puanla`;
  document.getElementById("rating-modal").classList.remove("hidden");
};

document.getElementById("rate-design").addEventListener("input", e => {
  document.getElementById("rate-design-val").textContent = e.target.value;
});
document.getElementById("rate-func").addEventListener("input", e => {
  document.getElementById("rate-func-val").textContent = e.target.value;
});
document.getElementById("btn-close-rating").addEventListener("click", () => {
  document.getElementById("rating-modal").classList.add("hidden");
});

document.getElementById("rating-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const siteId = document.getElementById("rate-site-id").value;
  const design = Number(document.getElementById("rate-design").value);
  const func = Number(document.getElementById("rate-func").value);

  await db.collection("sites").doc(siteId).update({
    [`ratings.${currentUser.uid}`]: { design, func }
  });
  document.getElementById("rating-modal").classList.add("hidden");
  showToast("Puanın kaydedildi!");
});

// 3. CANLI BİLDİRİM ÇANI (Son Ziyaretten Beri Yeni)
function updateNotifications() {
  if (!userProfile) return;
  const lastSeen = userProfile.lastSeen || 0;

  const newUsb = allUsbItems
    .filter(i => i.department === userProfile.department && i.startYear === userProfile.startYear && i.authorUid !== currentUser.uid)
    .map(i => ({ title: `Sanal USB: ${i.title}`, time: i.createdAt }));

  const newSites = allSites
    .filter(s => s.department === userProfile.department && s.startYear === userProfile.startYear && s.authorUid !== currentUser.uid)
    .map(s => ({ title: `Yeni Site: ${s.title}`, time: s.createdAt }));

  const combined = [...newUsb, ...newSites].sort((a, b) => b.time - a.time);
  const unreadCount = combined.filter(item => item.time > lastSeen).length;

  const badge = document.getElementById("notif-count");
  badge.textContent = unreadCount;
  badge.classList.toggle("hidden", unreadCount === 0);
  document.title = unreadCount > 0 ? `(${unreadCount}) Sınıf Ortak Alanı` : "Sınıf Ortak Alanı";

  const listEl = document.getElementById("notif-list");
  listEl.innerHTML = combined.length
    ? combined.slice(0, 6).map(n => `<div class="notif-item">${escapeHtml(n.title)}</div>`).join("")
    : "Sınıfında henüz yeni bir hareket yok.";
}

document.getElementById("notif-btn").addEventListener("click", async () => {
  const dd = document.getElementById("notif-dropdown");
  dd.classList.toggle("hidden");
  if (!dd.classList.contains("hidden") && userProfile) {
    const now = Date.now();
    userProfile.lastSeen = now;
    await db.collection("users").doc(currentUser.uid).update({ lastSeen: now });
    updateNotifications();
  }
});
