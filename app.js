// Firebase Yapılandırması (izusel-74afe)
const firebaseConfig = {
  apiKey: "AIzaSyBIl-ZF5etwiOMvyNpf0i8Uoa2g-aqaMHU",
  authDomain: "izusel-74afe.firebaseapp.com",
  projectId: "izusel-74afe",
  storageBucket: "izusel-74afe.firebasestorage.app",
  messagingSenderId: "540080270433",
  appId: "1:540080270433:web:b3ed2d7d9d14d227998e20"
};

// EmailJS Yapılandırması
const EMAILJS_CONFIG = {
  publicKey: "eeDl6VTzUI2BK3I12",
  serviceId: "service_d8j1uy9",
  templateId: "template_cqgpoam"
};

const INSTRUCTOR_SECRET = "HOCA2026";
const GENERAL_SCOPE = "Genel / Hepsi";
const DEFAULT_CLASSES = [
  GENERAL_SCOPE,
  "Sosyal Hizmet 1. Sınıf",
  "Sosyal Hizmet 2. Sınıf",
  "Sosyal Hizmet 3. Sınıf",
  "Sosyal Hizmet 4. Sınıf"
];

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
emailjs.init(EMAILJS_CONFIG.publicKey);

// Vektörel SVG İkonlar
const ICONS = {
  qr: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/></svg>`,
  download: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>`,
  link: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>`,
  file: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>`,
  star: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`
};

let currentUser = null;
let userProfile = null;
let activeView = "pano";
let isRegisterMode = false;
let allPanoItems = [];
let allSites = [];
let availableClassPool = [...DEFAULT_CLASSES];
let selectedPanoTargets = [GENERAL_SCOPE];
let selectedAccountClasses = [GENERAL_SCOPE];
let selectedOnboardingClasses = [GENERAL_SCOPE];
let panoFilter = "ALL";
let meydanFilter = "ALL";
let listenersStarted = false;

// Yardımcı Fonksiyonlar
function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 3500);
}

function formatAuthError(code, fallback) {
  const map = {
    "auth/email-already-in-use": "Bu e-posta adresi zaten kayıtlı. Giriş Yap sekmesini kullanın.",
    "auth/invalid-credential": "E-posta adresi veya şifre hatalı.",
    "auth/wrong-password": "Şifre hatalı.",
    "auth/user-not-found": "Bu e-posta ile kayıtlı hesap bulunamadı. Kayıt Ol sekmesini seçin.",
    "auth/weak-password": "Şifre en az 6 karakter olmalıdır.",
    "auth/invalid-email": "Geçerli bir e-posta adresi girin.",
    "auth/operation-not-allowed": "Firebase panelinden E-posta/Şifre girişini etkinleştirin."
  };
  return map[code] || ("İşlem tamamlanamadı: " + fallback);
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

function calculateGrade(startYear) {
  const now = new Date();
  const academicYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const grade = academicYear - Number(startYear) + 1;
  if (grade < 1) return "Hazırlık";
  if (grade > 4) return "Mezun";
  return `${grade}. Sınıf`;
}

function getStudentClassLabel(profile) {
  const dept = profile?.department || "Sosyal Hizmet";
  const grade = calculateGrade(profile?.startYear || 2025);
  return `${dept} ${grade}`;
}

function getItemClasses(item) {
  if (Array.isArray(item.classes) && item.classes.length) return item.classes;
  if (item.department && item.startYear) return [`${item.department} ${calculateGrade(item.startYear)}`];
  return [GENERAL_SCOPE];
}

function isGeneralTarget(cls) {
  return cls === GENERAL_SCOPE || cls === "Genel" || cls === "Hepsi";
}

function isVisibleForStudent(itemClasses, myClass) {
  return itemClasses.some(c => c === myClass || isGeneralTarget(c));
}

// Google ile Giriş
document.getElementById("btn-google-login").addEventListener("click", () => {
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider).catch(err => showToast("Giriş yapılamadı: " + err.message));
});

// E-posta (Outlook / Okul / Genel) Giriş & Kayıt Sekmeleri
const tabLogin = document.getElementById("tab-auth-login");
const tabRegister = document.getElementById("tab-auth-register");
const btnEmailSubmit = document.getElementById("btn-email-submit");
const btnForgot = document.getElementById("btn-forgot-password");

tabLogin.addEventListener("click", () => {
  isRegisterMode = false;
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");
  btnEmailSubmit.textContent = "E-posta ile Giriş Yap";
  btnForgot.classList.remove("hidden");
});

tabRegister.addEventListener("click", () => {
  isRegisterMode = true;
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");
  btnEmailSubmit.textContent = "E-posta ile Hesap Oluştur";
  btnForgot.classList.add("hidden");
});

document.getElementById("email-auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("auth-email").value.trim();
  const password = document.getElementById("auth-password").value;

  try {
    if (isRegisterMode) {
      await auth.createUserWithEmailAndPassword(email, password);
    } else {
      await auth.signInWithEmailAndPassword(email, password);
    }
  } catch (err) {
    showToast(formatAuthError(err.code, err.message));
  }
});

btnForgot.addEventListener("click", async () => {
  const email = document.getElementById("auth-email").value.trim();
  if (!email) {
    showToast("Şifre sıfırlama bağlantısı için önce e-posta adresinizi yazın.");
    return;
  }
  try {
    await auth.sendPasswordResetEmail(email);
    showToast("Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.");
  } catch (err) {
    showToast(formatAuthError(err.code, err.message));
  }
});

document.getElementById("btn-logout").addEventListener("click", () => auth.signOut());

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    currentUser = null;
    document.getElementById("auth-screen").classList.remove("hidden");
    document.getElementById("app-screen").classList.add("hidden");
    checkUrlPreviewParam();
    return;
  }

  currentUser = user;
  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("app-screen").classList.remove("hidden");

  const snap = await db.collection("users").doc(user.uid).get();
  if (!snap.exists) {
    openOnboarding();
  } else {
    userProfile = snap.data();
    if (userProfile.role !== "instructor") {
      userProfile.classes = [getStudentClassLabel(userProfile)];
    } else if (!Array.isArray(userProfile.classes) || !userProfile.classes.length) {
      userProfile.classes = [GENERAL_SCOPE];
    }
    syncUIWithProfile();
    startListeners();
  }
  checkUrlPreviewParam();
});

// İlk Giriş Modalı
function openOnboarding() {
  document.getElementById("onboarding-modal").classList.remove("hidden");
  document.getElementById("ob-name").value = currentUser.displayName || "";
  toggleOnboardingRoleUI();
  renderChipSelector("ob-classes-selector", availableClassPool, selectedOnboardingClasses, (updated) => {
    selectedOnboardingClasses = updated;
  });
}

function toggleOnboardingRoleUI() {
  const isInst = document.getElementById("ob-role").value === "instructor";
  document.getElementById("ob-code-wrapper").classList.toggle("hidden", !isInst);
  document.getElementById("ob-instructor-fields").classList.toggle("hidden", !isInst);
  document.getElementById("ob-student-fields").classList.toggle("hidden", isInst);
}

document.getElementById("ob-role").addEventListener("change", toggleOnboardingRoleUI);
document.getElementById("ob-year").addEventListener("change", (e) => {
  document.getElementById("ob-grade-preview").textContent = `Hesaplanan Sınıf: ${calculateGrade(e.target.value)}`;
});

document.getElementById("onboarding-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const role = document.getElementById("ob-role").value;
  const code = document.getElementById("ob-code").value.trim();

  if (role === "instructor") {
    if (code !== INSTRUCTOR_SECRET) {
      showToast("Akademisyen doğrulama kodu hatalı.");
      return;
    }
    if (!selectedOnboardingClasses.length) {
      showToast("En az bir hedef sınıf veya Genel / Hepsi seçeneğini işaretleyin.");
      return;
    }
  }

  const fullName = document.getElementById("ob-name").value.trim();
  const dept = document.getElementById("ob-dept").value;
  const startYear = Number(document.getElementById("ob-year").value);
  const studentLabel = `${dept} ${calculateGrade(startYear)}`;

  const profile = {
    uid: currentUser.uid,
    name: fullName,
    email: currentUser.email,
    department: role === "instructor" ? "Akademisyen" : dept,
    startYear,
    role,
    classes: role === "instructor" ? [...selectedOnboardingClasses] : [studentLabel],
    lastSeen: Date.now()
  };

  await db.collection("users").doc(currentUser.uid).set(profile);
  if (!currentUser.displayName && fullName) {
    currentUser.updateProfile({ displayName: fullName }).catch(() => {});
  }
  userProfile = profile;
  document.getElementById("onboarding-modal").classList.add("hidden");
  syncUIWithProfile();
  startListeners();
  showToast("Sınıfsal hesabın hazır.");
});

// Profil Bilgilerini Arayüze Yansıt
function syncUIWithProfile() {
  const isInst = userProfile.role === "instructor";
  const myStudentClass = getStudentClassLabel(userProfile);

  const initials = (userProfile.name || "S").charAt(0).toUpperCase();
  document.getElementById("sidebar-avatar").textContent = initials;
  document.getElementById("sidebar-user-name").textContent = userProfile.name;
  document.getElementById("sidebar-user-role").textContent = isInst ? "Akademisyen" : myStudentClass;

  document.getElementById("pano-pin-wrapper").classList.toggle("hidden", !isInst);
  document.getElementById("pano-target-wrapper").classList.toggle("hidden", !isInst);
  document.getElementById("pano-student-target-info").classList.toggle("hidden", isInst);
  document.getElementById("site-class-field").classList.toggle("hidden", !isInst);

  if (!isInst) {
    document.getElementById("pano-student-target-badge").innerHTML =
      `<span class="badge badge-score">${escapeHtml(myStudentClass)}</span>`;
    document.getElementById("active-classes-summary").innerHTML =
      `<span class="badge">${escapeHtml(myStudentClass)}</span>`;
  } else {
    userProfile.classes.forEach(c => {
      if (!availableClassPool.includes(c)) availableClassPool.push(c);
    });
    selectedPanoTargets = [...userProfile.classes];
    selectedAccountClasses = [...userProfile.classes];

    document.getElementById("active-classes-summary").innerHTML =
      userProfile.classes.map(c => `<span class="badge">${escapeHtml(c)}</span>`).join("");
    renderPanoClassSelectors();
    renderMeydanClassSelect();
  }

  fillAccountForm();
}

function renderChipSelector(containerId, pool, selectedList, onChange) {
  const container = document.getElementById(containerId);
  container.innerHTML = pool.map(cls => {
    const isSel = selectedList.includes(cls);
    return `<button type="button" class="class-chip ${isSel ? "selected" : ""}" data-cls="${escapeHtml(cls)}">${escapeHtml(cls)}</button>`;
  }).join("");

  container.querySelectorAll(".class-chip").forEach(btn => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.cls;
      const next = selectedList.includes(val)
        ? selectedList.filter(x => x !== val)
        : [...selectedList, val];
      onChange(next);
      renderChipSelector(containerId, pool, next, onChange);
    });
  });
}

function renderPanoClassSelectors() {
  renderChipSelector("pano-target-classes", availableClassPool, selectedPanoTargets, (updated) => {
    selectedPanoTargets = updated;
  });
}

document.getElementById("btn-pano-add-class").addEventListener("click", () => {
  const dept = document.getElementById("pano-new-dept").value.trim();
  const grade = document.getElementById("pano-new-grade").value;
  if (!dept) return;
  const label = `${dept} ${grade}`;
  if (!availableClassPool.includes(label)) availableClassPool.push(label);
  if (!selectedPanoTargets.includes(label)) selectedPanoTargets.push(label);
  document.getElementById("pano-new-dept").value = "";
  renderPanoClassSelectors();
  renderMeydanClassSelect();
});

function renderMeydanClassSelect() {
  const sel = document.getElementById("site-class");
  sel.innerHTML = availableClassPool.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
}

// Üst "Yeni Paylaşım / Proje Ekle" Form Aç-Kapat Kontrolü
const btnToggleCreate = document.getElementById("btn-toggle-create");
btnToggleCreate.addEventListener("click", () => {
  if (activeView === "pano") {
    document.getElementById("pano-form").classList.toggle("hidden");
  } else if (activeView === "meydan") {
    document.getElementById("meydan-form").classList.toggle("hidden");
  }
});

document.getElementById("btn-close-pano-form").addEventListener("click", () => {
  document.getElementById("pano-form").classList.add("hidden");
});

document.getElementById("btn-close-meydan-form").addEventListener("click", () => {
  document.getElementById("meydan-form").classList.add("hidden");
});

// Sol Menü Navigasyonu
const VIEW_META = {
  pano: { title: "Pano", subtitle: "Ders notları, süreli paylaşımlar ve hızlı QR belgeleri", cta: "Yeni Paylaşım" },
  meydan: { title: "Meydan", subtitle: "Öğrenci projeleri vitrini, puanlama ve geri bildirim alanı", cta: "Proje Ekle" },
  notifications: { title: "Bildirimler", subtitle: "Bölüm ve sınıfındaki son paylaşımlar ve projeler", cta: null },
  account: { title: "Hesap & Ayarlar", subtitle: "Profil bilgilerin ve bölüm/sınıf tercihlerin", cta: null }
};

document.querySelectorAll(".nav-item").forEach(btn => {
  btn.addEventListener("click", async () => {
    const view = btn.dataset.view;
    activeView = view;
    document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    document.querySelectorAll(".view-section").forEach(sec => sec.classList.add("hidden"));
    document.getElementById(`view-${view}`).classList.remove("hidden");

    document.getElementById("page-title").textContent = VIEW_META[view].title;
    document.getElementById("page-subtitle").textContent = VIEW_META[view].subtitle;

    if (VIEW_META[view].cta) {
      btnToggleCreate.classList.remove("hidden");
      document.getElementById("btn-toggle-create-label").textContent = VIEW_META[view].cta;
    } else {
      btnToggleCreate.classList.add("hidden");
    }

    if (view === "notifications" && userProfile) {
      const now = Date.now();
      userProfile.lastSeen = now;
      await db.collection("users").doc(currentUser.uid).update({ lastSeen: now });
      renderNotifications();
    }
  });
});

// Hesap & Ayarlar Formu
function toggleAccountRoleUI() {
  const isInst = document.getElementById("acc-role").value === "instructor";
  document.getElementById("acc-code-wrapper").classList.toggle("hidden", !isInst);
  document.getElementById("acc-instructor-fields").classList.toggle("hidden", !isInst);
  document.getElementById("acc-student-fields").classList.toggle("hidden", isInst);
}

function fillAccountForm() {
  document.getElementById("acc-name").value = userProfile.name || "";
  document.getElementById("acc-role").value = userProfile.role || "student";
  document.getElementById("acc-dept").value = userProfile.department && userProfile.department !== "Akademisyen"
    ? userProfile.department
    : "Sosyal Hizmet";
  document.getElementById("acc-year").value = userProfile.startYear || 2025;
  document.getElementById("acc-grade-preview").textContent = `Hesaplanan Sınıf: ${calculateGrade(userProfile.startYear || 2025)}`;

  toggleAccountRoleUI();
  renderChipSelector("acc-classes-selector", availableClassPool, selectedAccountClasses, (updated) => {
    selectedAccountClasses = updated;
  });
}

document.getElementById("acc-year").addEventListener("change", (e) => {
  document.getElementById("acc-grade-preview").textContent = `Hesaplanan Sınıf: ${calculateGrade(e.target.value)}`;
});

document.getElementById("acc-role").addEventListener("change", toggleAccountRoleUI);

document.getElementById("btn-acc-add-class").addEventListener("click", () => {
  const dept = document.getElementById("acc-new-dept").value.trim();
  const grade = document.getElementById("acc-new-grade").value;
  if (!dept) return;
  const label = `${dept} ${grade}`;
  if (!availableClassPool.includes(label)) availableClassPool.push(label);
  if (!selectedAccountClasses.includes(label)) selectedAccountClasses.push(label);
  document.getElementById("acc-new-dept").value = "";
  renderChipSelector("acc-classes-selector", availableClassPool, selectedAccountClasses, (updated) => {
    selectedAccountClasses = updated;
  });
});

document.getElementById("account-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const role = document.getElementById("acc-role").value;
  const code = document.getElementById("acc-code").value.trim();

  if (role === "instructor") {
    if (code !== INSTRUCTOR_SECRET && userProfile.role !== "instructor") {
      showToast("Akademisyen doğrulama kodu hatalı.");
      return;
    }
    if (!selectedAccountClasses.length) {
      showToast("En az bir hedef sınıf veya Genel / Hepsi seçeneğini seçin.");
      return;
    }
  }

  const dept = document.getElementById("acc-dept").value;
  const startYear = Number(document.getElementById("acc-year").value);
  const studentLabel = `${dept} ${calculateGrade(startYear)}`;

  const updated = {
    ...userProfile,
    name: document.getElementById("acc-name").value.trim(),
    department: role === "instructor" ? "Akademisyen" : dept,
    startYear,
    role,
    classes: role === "instructor" ? [...selectedAccountClasses] : [studentLabel]
  };

  await db.collection("users").doc(currentUser.uid).set(updated);
  userProfile = updated;
  panoFilter = "ALL";
  meydanFilter = "ALL";
  syncUIWithProfile();
  renderPano();
  renderSites();
  showToast("Hesap ve sınıf ayarların güncellendi.");
});

// Gerçek Zamanlı Dinleyiciler
function startListeners() {
  if (listenersStarted) return;
  listenersStarted = true;

  db.collection("usb_items").onSnapshot((snap) => {
    allPanoItems = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    expandClassPoolFromItems();
    renderPano();
    renderNotifications();
  });

  db.collection("sites").onSnapshot((snap) => {
    allSites = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    expandClassPoolFromItems();
    renderSites();
    renderNotifications();
  });

  setInterval(renderPano, 30000);
}

function expandClassPoolFromItems() {
  [...allPanoItems, ...allSites].forEach(item => {
    getItemClasses(item).forEach(cls => {
      if (!availableClassPool.includes(cls)) availableClassPool.push(cls);
    });
  });
  if (userProfile?.role === "instructor") {
    renderPanoClassSelectors();
    renderMeydanClassSelect();
  }
}

// Dosya / Görsel Okuma & Sıkıştırma
document.getElementById("pano-file").addEventListener("change", (e) => {
  const file = e.target.files[0];
  document.getElementById("pano-file-label").textContent = file
    ? `${file.name} (${Math.ceil(file.size / 1024)} KB)`
    : "PDF, Word, PowerPoint veya Görsel Seç";
});

function readUploadedFile(file) {
  return new Promise((resolve, reject) => {
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const scale = Math.min(1, 800 / img.width);
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve({ imageBase64: canvas.toDataURL("image/jpeg", 0.68), fileData: "", fileName: file.name });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    } else {
      if (file.size > 720 * 1024) {
        reject(new Error("Doğrudan yüklenen belgeler en fazla 700 KB olabilir. Daha büyük dosyalar için bağlantı alanını kullanın."));
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        resolve({ imageBase64: "", fileData: ev.target.result, fileName: file.name });
      };
      reader.readAsDataURL(file);
    }
  });
}

// Toplu E-posta Bildirimi
async function sendClassNotificationEmails(title, typeLabel, targetClasses) {
  try {
    const isGeneral = targetClasses.some(isGeneralTarget);
    const usersSnap = await db.collection("users").get();
    const recipients = usersSnap.docs
      .map(d => d.data())
      .filter(u => {
        if (u.uid === currentUser.uid) return false;
        if (isGeneral) return true;
        const uClasses = u.role === "instructor"
          ? (u.classes || [])
          : [getStudentClassLabel(u)];
        return uClasses.some(c => targetClasses.includes(c) || isGeneralTarget(c));
      });

    for (const user of recipients) {
      await emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templateId, {
        to_email: user.email,
        to_name: user.name,
        sender_name: userProfile.name,
        class_info: targetClasses.join(", "),
        title: `[${typeLabel}] ${title}`,
        site_url: window.location.origin + window.location.pathname
      });
    }
    if (recipients.length) {
      showToast(`${recipients.length} kişiye e-posta bildirimi gönderildi.`);
    }
  } catch (err) {
    showToast("Paylaşım eklendi (E-posta gönderiminde limit uyarısı oluştu).");
  }
}

// 1. PANO KAYIT & LİSTELEME
document.getElementById("pano-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const isInst = userProfile.role === "instructor";

  if (isInst && !selectedPanoTargets.length) {
    showToast("En az bir hedef sınıf veya Genel / Hepsi seçeneğini seçmelisin.");
    return;
  }

  const title = document.getElementById("pano-title").value.trim();
  const content = document.getElementById("pano-content").value.trim();
  const link = formatUrl(document.getElementById("pano-link").value.trim());
  const durationMin = Number(document.getElementById("pano-duration").value);
  const isPinned = isInst && document.getElementById("pano-pin").checked;
  const sendMail = document.getElementById("pano-send-mail").checked;
  const fileObj = document.getElementById("pano-file").files[0];

  let filePayload = { imageBase64: "", fileData: "", fileName: "" };
  if (fileObj) {
    try {
      filePayload = await readUploadedFile(fileObj);
    } catch (err) {
      showToast(err.message);
      return;
    }
  }

  const now = Date.now();
  const expiresAt = durationMin > 0 ? now + durationMin * 60000 : null;
  const targetClasses = isInst ? [...selectedPanoTargets] : [getStudentClassLabel(userProfile)];

  await db.collection("usb_items").add({
    title,
    content,
    link,
    ...filePayload,
    classes: targetClasses,
    authorName: userProfile.name,
    authorUid: currentUser.uid,
    isInstructor: isInst,
    isPinned,
    expiresAt,
    createdAt: now
  });

  e.target.reset();
  document.getElementById("pano-file-label").textContent = "PDF, Word, PowerPoint veya Görsel Seç";
  document.getElementById("pano-form").classList.add("hidden");
  showToast("Paylaşım panoya eklendi.");
  if (sendMail) sendClassNotificationEmails(title, "Pano", targetClasses);
});

function renderFilterChips(containerId, activeFilter, onSelect) {
  const container = document.getElementById(containerId);
  const isInst = userProfile.role === "instructor";
  const myClass = getStudentClassLabel(userProfile);

  const options = isInst
    ? [
        { key: "ALL", label: "Tümü" },
        { key: "MY", label: "Sınıflarım" },
        ...availableClassPool.map(c => ({ key: c, label: c }))
      ]
    : [
        { key: "ALL", label: "Tümü" },
        { key: "MY_CLASS", label: myClass },
        { key: "GENERAL", label: GENERAL_SCOPE }
      ];

  container.innerHTML = options.map(opt => `
    <button type="button" class="filter-chip ${activeFilter === opt.key ? "active" : ""}" data-key="${escapeHtml(opt.key)}">
      ${escapeHtml(opt.label)}
    </button>
  `).join("");

  container.querySelectorAll(".filter-chip").forEach(btn => {
    btn.addEventListener("click", () => onSelect(btn.dataset.key));
  });
}

function renderPano() {
  renderFilterChips("pano-filter-chips", panoFilter, (key) => {
    panoFilter = key;
    renderPano();
  });

  const container = document.getElementById("pano-list");
  const now = Date.now();
  const isInst = userProfile.role === "instructor";
  const myClass = getStudentClassLabel(userProfile);

  const items = allPanoItems.filter(item => {
    if (item.expiresAt && item.expiresAt < now && !item.isPinned) {
      db.collection("usb_items").doc(item.id).delete().catch(() => {});
      return false;
    }

    const itemClasses = getItemClasses(item);

    if (!isInst) {
      if (!isVisibleForStudent(itemClasses, myClass)) return false;
      if (panoFilter === "MY_CLASS") return itemClasses.includes(myClass);
      if (panoFilter === "GENERAL") return itemClasses.some(isGeneralTarget);
      return true;
    }

    if (panoFilter === "MY") {
      return itemClasses.some(c => userProfile.classes.includes(c) || isGeneralTarget(c));
    }
    if (panoFilter !== "ALL") {
      return itemClasses.includes(panoFilter);
    }
    return true;
  });

  items.sort((a, b) => (b.isPinned - a.isPinned) || (b.createdAt - a.createdAt));

  if (!items.length) {
    container.innerHTML = `<p class="hint-text">Bu görünümde henüz aktif bir pano paylaşımı bulunmuyor. Sağ üstteki "Yeni Paylaşım" butonundan ekleyebilirsin.</p>`;
    return;
  }

  container.innerHTML = items.map(item => {
    const minsLeft = item.expiresAt ? Math.max(1, Math.ceil((item.expiresAt - now) / 60000)) : null;
    const statusBadge = item.isPinned
      ? `<span class="badge badge-pin">Sabitlendi</span>`
      : (minsLeft ? `<span class="badge badge-timer">${minsLeft} dk kaldı</span>` : `<span class="badge">Süresiz</span>`);

    const classBadges = getItemClasses(item).map(c => `<span class="badge">${escapeHtml(c)}</span>`).join("");

    const pinBtn = (isInst && item.authorUid === currentUser.uid)
      ? `<button class="btn btn-ghost btn-sm" onclick="togglePin('${item.id}', ${!item.isPinned})">${item.isPinned ? "Sabitlemeyi Kaldır" : "Sabitle"}</button>`
      : "";

    const delBtn = (item.authorUid === currentUser.uid)
      ? `<button class="btn btn-ghost btn-sm" onclick="deletePanoItem('${item.id}')">Sil</button>`
      : "";

    return `
      <article class="item-card ${item.isPinned ? "pinned" : ""}">
        <div>
          <div class="card-badges">
            ${statusBadge}
            ${classBadges}
          </div>
          <h3 class="item-title">${escapeHtml(item.title)}</h3>
          ${item.content ? `<p class="item-desc">${escapeHtml(item.content)}</p>` : ""}
          ${item.imageBase64 ? `<img src="${item.imageBase64}" class="item-image" alt="Eklenen görsel" />` : ""}
          ${item.fileData ? `
            <div class="file-attachment">
              <span class="file-name">${ICONS.file} ${escapeHtml(item.fileName || "Belge")}</span>
              <a href="${item.fileData}" download="${escapeHtml(item.fileName || "dosya")}" class="btn btn-secondary btn-sm">
                ${ICONS.download} İndir
              </a>
            </div>
          ` : ""}
          <div class="card-actions">
            ${item.link ? `<a href="${escapeHtml(item.link)}" target="_blank" class="btn btn-outline btn-sm">${ICONS.link} Bağlantıyı Aç</a>` : ""}
            <button type="button" class="btn btn-secondary btn-sm" onclick="openQrModal('${item.id}')">${ICONS.qr} QR Kod</button>
          </div>
        </div>
        <div class="card-footer">
          <span>${escapeHtml(item.authorName)}${item.isInstructor ? " (Akademisyen)" : ""}</span>
          <div class="footer-btns">${pinBtn}${delBtn}</div>
        </div>
      </article>
    `;
  }).join("");
}

window.togglePin = (id, state) => db.collection("usb_items").doc(id).update({ isPinned: state });
window.deletePanoItem = (id) => db.collection("usb_items").doc(id).delete();

// QR Kod ve Paylaşım Önizleme
window.openQrModal = (itemId) => {
  const item = allPanoItems.find(i => i.id === itemId);
  if (!item) return;

  const baseUrl = window.location.origin + window.location.pathname;
  const isPureLink = item.link && !item.fileData && !item.imageBase64 && !item.content;
  const targetUrl = isPureLink ? item.link : `${baseUrl}?item=${item.id}`;

  document.getElementById("qr-title").textContent = item.title;
  document.getElementById("qr-url-display").textContent = targetUrl;

  const box = document.getElementById("qr-canvas");
  box.innerHTML = "";
  new QRCode(box, {
    text: targetUrl,
    width: 200,
    height: 200,
    colorDark: "#111827",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.M
  });

  document.getElementById("qr-modal").classList.remove("hidden");
};

document.getElementById("btn-close-qr").addEventListener("click", () => {
  document.getElementById("qr-modal").classList.add("hidden");
});

async function checkUrlPreviewParam() {
  const params = new URLSearchParams(window.location.search);
  const itemId = params.get("item");
  if (!itemId) return;

  try {
    const doc = await db.collection("usb_items").doc(itemId).get();
    if (!doc.exists) return;
    const item = doc.data();

    document.getElementById("preview-badges").innerHTML = getItemClasses(item)
      .map(c => `<span class="badge">${escapeHtml(c)}</span>`).join("");
    document.getElementById("preview-title").textContent = item.title;
    document.getElementById("preview-content").textContent = item.content || `${item.authorName} tarafından paylaşıldı.`;

    const imgEl = document.getElementById("preview-image");
    if (item.imageBase64) {
      imgEl.src = item.imageBase64;
      imgEl.classList.remove("hidden");
    } else {
      imgEl.classList.add("hidden");
    }

    const actionsEl = document.getElementById("preview-actions");
    actionsEl.innerHTML = "";
    if (item.fileData) {
      actionsEl.innerHTML += `<a href="${item.fileData}" download="${escapeHtml(item.fileName || "belge")}" class="btn btn-primary btn-block">${ICONS.download} ${escapeHtml(item.fileName || "Dosyayı İndir")}</a>`;
    }
    if (item.link) {
      actionsEl.innerHTML += `<a href="${escapeHtml(item.link)}" target="_blank" class="btn btn-outline btn-block">${ICONS.link} Bağlantıyı Aç</a>`;
    }

    document.getElementById("preview-modal").classList.remove("hidden");
  } catch (e) {}
}

document.getElementById("btn-close-preview").addEventListener("click", () => {
  document.getElementById("preview-modal").classList.add("hidden");
  window.history.replaceState({}, document.title, window.location.pathname);
});

// 2. MEYDAN
document.getElementById("meydan-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const isInst = userProfile.role === "instructor";
  const title = document.getElementById("site-title").value.trim();
  const url = formatUrl(document.getElementById("site-url").value.trim());
  const targetClass = isInst
    ? document.getElementById("site-class").value
    : getStudentClassLabel(userProfile);
  const description = document.getElementById("site-desc").value.trim();
  const sendMail = document.getElementById("site-send-mail").checked;

  await db.collection("sites").add({
    title,
    url,
    description,
    classes: [targetClass],
    authorName: userProfile.name,
    authorUid: currentUser.uid,
    ratings: {},
    comments: [],
    createdAt: Date.now()
  });

  e.target.reset();
  document.getElementById("meydan-form").classList.add("hidden");
  showToast("Projen Meydan'da yayınlandı.");
  if (sendMail) sendClassNotificationEmails(title, "Meydan", [targetClass]);
});

function getAverageScore(ratings = {}) {
  const vals = Object.values(ratings);
  if (!vals.length) return { avg: 0, count: 0 };
  const total = vals.reduce((sum, r) => sum + (Number(r.design) + Number(r.func)) / 2, 0);
  return { avg: (total / vals.length).toFixed(1), count: vals.length };
}

function renderSites() {
  renderFilterChips("meydan-filter-chips", meydanFilter, (key) => {
    meydanFilter = key;
    renderSites();
  });

  const container = document.getElementById("sites-list");
  const isInst = userProfile.role === "instructor";
  const myClass = getStudentClassLabel(userProfile);

  const list = allSites.filter(site => {
    const sClasses = getItemClasses(site);

    if (!isInst) {
      if (!isVisibleForStudent(sClasses, myClass)) return false;
      if (meydanFilter === "MY_CLASS") return sClasses.includes(myClass);
      if (meydanFilter === "GENERAL") return sClasses.some(isGeneralTarget);
      return true;
    }

    if (meydanFilter === "MY") return sClasses.some(c => userProfile.classes.includes(c) || isGeneralTarget(c));
    if (meydanFilter !== "ALL") return sClasses.includes(meydanFilter);
    return true;
  });

  list.sort((a, b) => Number(getAverageScore(b.ratings).avg) - Number(getAverageScore(a.ratings).avg));

  if (!list.length) {
    container.innerHTML = `<p class="hint-text">Bu görünümde henüz yayınlanmış bir proje bulunmuyor. Sağ üstteki "Proje Ekle" butonundan ekleyebilirsin.</p>`;
    return;
  }

  container.innerHTML = list.map((site, idx) => {
    const { avg, count } = getAverageScore(site.ratings);
    const isOwner = site.authorUid === currentUser.uid;
    const myVote = site.ratings?.[currentUser.uid];
    const classBadges = getItemClasses(site).map(c => `<span class="badge">${escapeHtml(c)}</span>`).join("");

    const commentsHtml = (site.comments || []).slice(-3).map(c =>
      `<div class="comment-row"><strong>${escapeHtml(c.author)}:</strong> ${escapeHtml(c.text)}</div>`
    ).join("");

    return `
      <article class="item-card">
        <div>
          <div class="card-badges">
            <span class="badge">#${idx + 1}</span>
            ${classBadges}
            <span class="badge badge-score">${ICONS.star} ${avg} (${count})</span>
          </div>
          <h3 class="item-title">${escapeHtml(site.title)}</h3>
          <p class="item-desc">${escapeHtml(site.description)}</p>
          <div class="card-actions">
            <a href="${escapeHtml(site.url)}" target="_blank" class="btn btn-primary btn-sm">${ICONS.link} Siteyi İncele</a>
            ${isOwner
              ? `<span class="badge">Senin Projen</span>`
              : `<button type="button" class="btn btn-outline btn-sm" onclick="openRatingModal('${site.id}', '${escapeHtml(site.title)}')">${myVote ? "Puanı Güncelle" : "Puan Ver"}</button>`
            }
          </div>
          <div class="comments-area">
            ${commentsHtml || `<span class="hint-text">Henüz yorum yapılmadı.</span>`}
            <form class="comment-form" onsubmit="addSiteComment(event, '${site.id}')">
              <input type="text" placeholder="Geri bildirim yaz..." required />
              <button type="submit" class="btn btn-secondary btn-sm">Gönder</button>
            </form>
          </div>
        </div>
        <div class="card-footer">
          <span>Geliştirici: ${escapeHtml(site.authorName)}</span>
          ${isOwner ? `<button class="btn btn-ghost btn-sm" onclick="deleteSite('${site.id}')">Sil</button>` : ""}
        </div>
      </article>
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
window.openRatingModal = (siteId, title) => {
  document.getElementById("rate-site-id").value = siteId;
  document.getElementById("rate-site-name").textContent = `${title} - Değerlendir`;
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
  showToast("Değerlendirmen kaydedildi.");
});

// 3. BİLDİRİMLER
function renderNotifications() {
  if (!userProfile) return;
  const lastSeen = userProfile.lastSeen || 0;
  const isInst = userProfile.role === "instructor";
  const myClass = getStudentClassLabel(userProfile);

  const matchScope = (itemClasses) => isInst
    ? itemClasses.some(c => userProfile.classes.includes(c) || isGeneralTarget(c))
    : isVisibleForStudent(itemClasses, myClass);

  const panoEvents = allPanoItems
    .filter(i => i.authorUid !== currentUser.uid && matchScope(getItemClasses(i)))
    .map(i => ({ text: `Pano: ${i.title} (${i.authorName})`, time: i.createdAt }));

  const siteEvents = allSites
    .filter(s => s.authorUid !== currentUser.uid && matchScope(getItemClasses(s)))
    .map(s => ({ text: `Meydan: ${s.title} projesi yayınlandı (${s.authorName})`, time: s.createdAt }));

  const all = [...panoEvents, ...siteEvents].sort((a, b) => b.time - a.time);
  const unreadCount = all.filter(x => x.time > lastSeen).length;

  const badge = document.getElementById("nav-notif-badge");
  badge.textContent = unreadCount;
  badge.classList.toggle("hidden", unreadCount === 0);
  document.title = unreadCount > 0 ? `(${unreadCount}) Sınıfsal` : "Sınıfsal | Ortak Sınıf Panosu ve Meydan";

  const listEl = document.getElementById("notifications-list");
  listEl.innerHTML = all.length
    ? all.slice(0, 20).map(item => `
        <div class="notif-row ${item.time > lastSeen ? "unread" : ""}">
          <span>${escapeHtml(item.text)}</span>
          <small class="hint-text">${new Date(item.time).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</small>
        </div>
      `).join("")
    : `<p class="hint-text">Henüz yeni bir hareket bulunmuyor.</p>`;
}

document.getElementById("btn-mark-read").addEventListener("click", async () => {
  if (!userProfile) return;
  const now = Date.now();
  userProfile.lastSeen = now;
  await db.collection("users").doc(currentUser.uid).update({ lastSeen: now });
  renderNotifications();
  showToast("Tüm bildirimler okundu işaretlendi.");
});
