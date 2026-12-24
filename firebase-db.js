// ==========================================================================
// AMUL KOOL — COMPLETE FIREBASE BACKEND (AUTH + MULTI-COLLECTION FIRESTORE)
// Collections:
//   users/{uid}             -> user profiles, default delivery info, favourites
//   orders/{orderId}        -> customer & guest orders + live status tracking
//   reviews/{reviewId}      -> community ratings & tasting reviews
//   pincode_checks/{id}     -> pincode demand analytics
//   stores/{storeId}        -> parlour directory queried by pincode
//   flavour_stats/{key}     -> live global flavour like counters
// ==========================================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  increment,
  arrayUnion,
  arrayRemove,
  query,
  where,
  getDocs,
  onSnapshot,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyB6fJRLQIEn9pMewhHRZ_meAkrGTiHr3pk",
  authDomain: "amol-kool.firebaseapp.com",
  projectId: "amol-kool",
  storageBucket: "amol-kool.firebasestorage.app",
  messagingSenderId: "279955029272",
  appId: "1:279955029272:web:f8a4f36bceff1da3dbf26d"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

// Flavour metadata for favourites UI
const FLAVOUR_META = {
  rose: { name: "Kool Rose", img: "assets/kool-rose.jpg" },
  kesar: { name: "Kool Kesar", img: "assets/kool-kesar.jpg" },
  elaichi: { name: "Kool Elaichi", img: "assets/kool-elaichi.jpg" },
  badam: { name: "Kool Badam", img: "assets/kool-badam.jpg" }
};

let currentUser = null;
let currentProfile = null;
let ordersUnsub = null;
let activeAuthMode = "signin";
let selectedRating = 5;

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function initialsFrom(name, email) {
  const source = (name || email || "AK").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function formatDate(ts) {
  try {
    const d = ts?.toDate ? ts.toDate() : null;
    if (!d) return "Just now";
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "Just now";
  }
}

function describeError(err) {
  const code = err?.code || "";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Invalid email or password. Please double-check and try again.";
  }
  if (code === "auth/email-already-in-use") {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (code === "auth/weak-password") {
    return "Password must be at least 6 characters long.";
  }
  if (code === "auth/operation-not-allowed") {
    return "Enable Email/Password (or Google) sign-in in Firebase Console → Authentication → Sign-in method.";
  }
  if (code === "auth/popup-closed-by-user") {
    return "Google sign-in popup was closed before completing.";
  }
  if (code === "auth/unauthorized-domain") {
    return "Add this domain to Firebase Console → Authentication → Settings → Authorized domains.";
  }
  if (code === "permission-denied") {
    return "Firestore blocked this action. Publish the rules from firestore.rules in your Firebase Console.";
  }
  if (code === "unavailable" || code === "failed-precondition") {
    return "Database is temporarily unavailable. Check your internet connection.";
  }
  return err?.message || "Something went wrong connecting to Firebase.";
}

// ==========================================================================
// 1. AUTH MODAL & ACCOUNT DRAWER CONTROLS
// ==========================================================================
const authModal = document.getElementById("akAuthModal");
const authHeading = document.getElementById("akAuthHeading");
const authSub = document.getElementById("akAuthSub");
const authForm = document.getElementById("akAuthForm");
const authTabs = document.querySelectorAll("[data-auth-tab]");
const authNameField = document.getElementById("akAuthNameField");
const authNameInput = document.getElementById("akAuthName");
const authEmailInput = document.getElementById("akAuthEmail");
const authPassField = document.getElementById("akAuthPassField");
const authPassInput = document.getElementById("akAuthPassword");
const authSubmitBtn = document.getElementById("akAuthSubmitBtn");
const authSubmitLabel = document.getElementById("akAuthSubmitLabel");
const authFeedback = document.getElementById("akAuthFeedback");
const googleAuthBtn = document.getElementById("akGoogleAuthBtn");

const drawer = document.getElementById("akAccountDrawer");
const drawerTabs = document.querySelectorAll("[data-drawer-tab]");
const drawerPanes = {
  orders: document.getElementById("akPaneOrders"),
  profile: document.getElementById("akPaneProfile"),
  favs: document.getElementById("akPaneFavs")
};

const navAuthBtn = document.getElementById("akAuthTrigger");
const navAvatar = document.getElementById("akNavAvatar");
const navAuthText = document.getElementById("akNavAuthText");
const drawerAuthBtn = document.getElementById("akDrawerAuthBtn");
const signOutBtn = document.getElementById("akSignOutBtn");

function setAuthMode(mode) {
  activeAuthMode = mode;
  authTabs.forEach((t) => {
    const active = t.getAttribute("data-auth-tab") === mode;
    t.classList.toggle("is-active", active);
    t.setAttribute("aria-selected", String(active));
  });
  if (authFeedback) {
    authFeedback.textContent = "";
    authFeedback.classList.remove("is-success", "is-error");
  }

  if (mode === "signin") {
    if (authHeading) authHeading.textContent = "Welcome back";
    if (authSub) authSub.textContent = "Sign in to track chilled orders, save delivery details, and share reviews.";
    if (authNameField) authNameField.hidden = true;
    if (authPassField) authPassField.hidden = false;
    if (authPassInput) authPassInput.required = true;
    if (authNameInput) authNameInput.required = false;
    if (authSubmitLabel) authSubmitLabel.textContent = "Sign In";
  } else if (mode === "signup") {
    if (authHeading) authHeading.textContent = "Create your account";
    if (authSub) authSub.textContent = "Save your delivery address, favourites, and live order history.";
    if (authNameField) authNameField.hidden = false;
    if (authPassField) authPassField.hidden = false;
    if (authPassInput) authPassInput.required = true;
    if (authNameInput) authNameInput.required = true;
    if (authSubmitLabel) authSubmitLabel.textContent = "Create Account";
  } else {
    if (authHeading) authHeading.textContent = "Reset password";
    if (authSub) authSub.textContent = "We will send a password reset link to your email address.";
    if (authNameField) authNameField.hidden = true;
    if (authPassField) authPassField.hidden = true;
    if (authPassInput) authPassInput.required = false;
    if (authNameInput) authNameInput.required = false;
    if (authSubmitLabel) authSubmitLabel.textContent = "Send Reset Link";
  }
}

function openAuthModal(mode = "signin") {
  setAuthMode(mode);
  if (!authModal) return;
  authModal.classList.add("is-open");
  authModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  setTimeout(() => authEmailInput?.focus(), 60);
}

function closeAuthModal() {
  if (!authModal || !authModal.classList.contains("is-open")) return;
  authModal.classList.remove("is-open");
  authModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function openAccountDrawer(tab = "orders") {
  if (!currentUser) {
    openAuthModal("signin");
    return;
  }
  switchDrawerTab(tab);
  if (!drawer) return;
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeAccountDrawer() {
  if (!drawer || !drawer.classList.contains("is-open")) return;
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function switchDrawerTab(tab) {
  drawerTabs.forEach((b) => {
    const active = b.getAttribute("data-drawer-tab") === tab;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", String(active));
  });
  Object.entries(drawerPanes).forEach(([key, pane]) => {
    pane?.classList.toggle("is-active", key === tab);
  });
}

authTabs.forEach((tab) => {
  tab.addEventListener("click", () => setAuthMode(tab.getAttribute("data-auth-tab")));
});

drawerTabs.forEach((tab) => {
  tab.addEventListener("click", () => switchDrawerTab(tab.getAttribute("data-drawer-tab")));
});

document.querySelectorAll("[data-close-auth]").forEach((el) => el.addEventListener("click", closeAuthModal));
document.querySelectorAll("[data-close-drawer]").forEach((el) => el.addEventListener("click", closeAccountDrawer));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeAuthModal();
    closeAccountDrawer();
  }
});

navAuthBtn?.addEventListener("click", () => (currentUser ? openAccountDrawer("orders") : openAuthModal("signin")));
drawerAuthBtn?.addEventListener("click", () => {
  document.getElementById("akNav")?.classList.remove("is-menu-open");
  if (currentUser) openAccountDrawer("orders");
  else openAuthModal("signin");
});
document.getElementById("akOrderSignInLink")?.addEventListener("click", () => openAuthModal("signin"));

// Ensure user profile doc exists in Firestore `users/{uid}`
async function ensureUserProfile(user, fallbackName) {
  const ref = doc(db, "users", user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const profileData = {
        displayName: fallbackName || user.displayName || "Amul Kool Fan",
        email: user.email || "",
        phone: "",
        defaultPincode: "",
        address: "",
        favourites: [],
        role: "customer",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      await setDoc(ref, profileData);
      return profileData;
    }
    return snap.data();
  } catch (err) {
    console.warn("[Amul Kool Firebase] Profile sync skipped:", err);
    return {
      displayName: fallbackName || user.displayName || "Amul Kool Fan",
      email: user.email || "",
      phone: "",
      defaultPincode: "",
      address: "",
      favourites: []
    };
  }
}

// Auth form submit
authForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!authFeedback || !authSubmitBtn) return;
  authFeedback.classList.remove("is-success", "is-error");

  const email = authEmailInput?.value.trim() || "";
  const password = authPassInput?.value || "";
  const name = authNameInput?.value.trim() || "";

  authSubmitBtn.disabled = true;
  authFeedback.textContent = "Please wait…";

  try {
    if (activeAuthMode === "signin") {
      await signInWithEmailAndPassword(auth, email, password);
      authFeedback.textContent = "Signed in! Loading your orders…";
      authFeedback.classList.add("is-success");
      setTimeout(closeAuthModal, 350);
    } else if (activeAuthMode === "signup") {
      if (name.length < 2) throw new Error("Please enter your full name.");
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      await ensureUserProfile(cred.user, name);
      authFeedback.textContent = "Account created! Welcome to Amul Kool.";
      authFeedback.classList.add("is-success");
      setTimeout(closeAuthModal, 450);
    } else {
      await sendPasswordResetEmail(auth, email);
      authFeedback.textContent = "Password reset link sent to your email.";
      authFeedback.classList.add("is-success");
    }
  } catch (err) {
    console.error("[Amul Kool Auth] Error:", err);
    authFeedback.textContent = describeError(err);
    authFeedback.classList.add("is-error");
  } finally {
    authSubmitBtn.disabled = false;
  }
});

// Google Sign-In
googleAuthBtn?.addEventListener("click", async () => {
  if (!authFeedback) return;
  authFeedback.classList.remove("is-success", "is-error");
  authFeedback.textContent = "Opening Google sign-in…";
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfile(cred.user, cred.user.displayName);
    closeAuthModal();
  } catch (err) {
    console.error("[Amul Kool Auth] Google sign-in failed:", err);
    authFeedback.textContent = describeError(err);
    authFeedback.classList.add("is-error");
  }
});

// Sign Out
signOutBtn?.addEventListener("click", async () => {
  await signOut(auth);
  closeAccountDrawer();
});

// ==========================================================================
// 2. USER PROFILE, LIVE ORDERS & FAVOURITES SYNC
// ==========================================================================
const accountAvatar = document.getElementById("akAccountAvatar");
const accountName = document.getElementById("akAccountName");
const accountEmail = document.getElementById("akAccountEmail");
const profileForm = document.getElementById("akProfileForm");
const profileName = document.getElementById("akProfileName");
const profilePhone = document.getElementById("akProfilePhone");
const profilePincode = document.getElementById("akProfilePincode");
const profileAddress = document.getElementById("akProfileAddress");
const profileFeedback = document.getElementById("akProfileFeedback");
const ordersListEl = document.getElementById("akOrdersList");
const favsListEl = document.getElementById("akFavsList");
const orderAuthNote = document.getElementById("akOrderAuthNote");
const reviewAuthHint = document.getElementById("akReviewAuthHint");

const orderName = document.getElementById("akOrderName");
const orderPhone = document.getElementById("akOrderPhone");
const orderPincode = document.getElementById("akOrderPincode");
const orderAddress = document.getElementById("akOrderAddress");

function renderFavourites(favs = []) {
  if (!favsListEl) return;
  if (!favs.length) {
    favsListEl.innerHTML = `<div class="ak-drawer-empty">Tap the heart inside any flavour popup to save your favourites here.</div>`;
    return;
  }
  favsListEl.innerHTML = favs
    .map((key) => {
      const meta = FLAVOUR_META[key] || { name: key, img: "assets/kool-rose.jpg" };
      return `
        <div class="ak-fav-card">
          <div class="ak-fav-card-info">
            <img src="${meta.img}" alt="${escapeHtml(meta.name)}" />
            <strong>${escapeHtml(meta.name)}</strong>
          </div>
          <button type="button" class="ak-cancel-order-btn" data-remove-fav="${escapeHtml(key)}">Remove</button>
        </div>
      `;
    })
    .join("");

  favsListEl.querySelectorAll("[data-remove-fav]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!currentUser) return;
      const key = btn.getAttribute("data-remove-fav");
      try {
        await updateDoc(doc(db, "users", currentUser.uid), {
          favourites: arrayRemove(key),
          updatedAt: serverTimestamp()
        });
        if (currentProfile?.favourites) {
          currentProfile.favourites = currentProfile.favourites.filter((k) => k !== key);
          renderFavourites(currentProfile.favourites);
        }
      } catch (err) {
        console.error("[Amul Kool Firebase] Remove favourite failed:", err);
      }
    });
  });
}

function prefillFormsFromProfile(profile) {
  if (!profile) return;
  if (profileName) profileName.value = profile.displayName || "";
  if (profilePhone) profilePhone.value = profile.phone || "";
  if (profilePincode) profilePincode.value = profile.defaultPincode || "";
  if (profileAddress) profileAddress.value = profile.address || "";

  if (orderName && !orderName.value) orderName.value = profile.displayName || "";
  if (orderPhone && !orderPhone.value && profile.phone) orderPhone.value = profile.phone;
  if (orderPincode && !orderPincode.value && profile.defaultPincode) orderPincode.value = profile.defaultPincode;
  if (orderAddress && !orderAddress.value && profile.address) orderAddress.value = profile.address;
}

function subscribeUserOrders(uid) {
  if (ordersUnsub) ordersUnsub();
  if (!ordersListEl) return;

  const q = query(collection(db, "orders"), where("userId", "==", uid));
  ordersUnsub = onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        ordersListEl.innerHTML = `<div class="ak-drawer-empty">No orders yet. Pick a chilled pack to reserve your first delivery.</div>`;
        return;
      }
      const docs = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      ordersListEl.innerHTML = docs
        .map((o) => {
          const shortId = o.id.slice(0, 8).toUpperCase();
          const status = o.status || "pending";
          const statusLabel = status.replace(/_/g, " ");
          const canCancel = status === "pending";
          return `
            <article class="ak-order-item">
              <div class="ak-order-item-top">
                <span class="ak-order-id">#${escapeHtml(shortId)} · ${formatDate(o.createdAt)}</span>
                <span class="ak-status-badge ak-status-badge--${escapeHtml(status)}">${escapeHtml(statusLabel)}</span>
              </div>
              <h4>${escapeHtml(o.quantity)}× ${escapeHtml(o.flavour)} — ${escapeHtml(o.packLabel?.split("—")[0]?.trim() || "Pack")}</h4>
              <p class="ak-order-item-meta">${escapeHtml(o.address || "")}${o.pincode ? ` · ${escapeHtml(o.pincode)}` : ""}${o.paymentMethod ? ` · ${escapeHtml(o.paymentMethod)}` : ""}</p>
              <div class="ak-order-item-foot">
                <strong>₹${Number(o.totalPrice || 0).toLocaleString("en-IN")}</strong>
                ${canCancel ? `<button type="button" class="ak-cancel-order-btn" data-cancel-order="${escapeHtml(o.id)}">Cancel</button>` : ""}
              </div>
            </article>
          `;
        })
        .join("");

      ordersListEl.querySelectorAll("[data-cancel-order]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const orderId = btn.getAttribute("data-cancel-order");
          btn.disabled = true;
          btn.textContent = "Cancelling…";
          try {
            await updateDoc(doc(db, "orders", orderId), { status: "cancelled" });
          } catch (err) {
            console.error("[Amul Kool Firebase] Cancel failed:", err);
            btn.disabled = false;
            btn.textContent = "Cancel";
          }
        });
      });
    },
    (err) => {
      console.warn("[Amul Kool Firebase] Orders listener error:", err);
      ordersListEl.innerHTML = `<div class="ak-drawer-empty">${escapeHtml(describeError(err))}</div>`;
    }
  );
}

// Save profile updates
profileForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser || !profileFeedback) return;
  profileFeedback.classList.remove("is-success", "is-error");

  const nextName = profileName?.value.trim() || "";
  const nextPhone = profilePhone?.value.trim().replace(/\s+/g, "") || "";
  const nextPincode = profilePincode?.value.trim() || "";
  const nextAddress = profileAddress?.value.trim() || "";

  if (nextPhone && !/^[6-9]\d{9}$/.test(nextPhone)) {
    profileFeedback.textContent = "Enter a valid 10-digit Indian mobile number.";
    profileFeedback.classList.add("is-error");
    return;
  }
  if (nextPincode && !/^\d{6}$/.test(nextPincode)) {
    profileFeedback.textContent = "Enter a valid 6-digit pincode.";
    profileFeedback.classList.add("is-error");
    return;
  }

  profileFeedback.textContent = "Saving profile…";
  try {
    await setDoc(
      doc(db, "users", currentUser.uid),
      {
        displayName: nextName,
        email: currentUser.email || "",
        phone: nextPhone,
        defaultPincode: nextPincode,
        address: nextAddress,
        role: currentProfile?.role || "customer",
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    if (nextName && nextName !== currentUser.displayName) {
      await updateProfile(currentUser, { displayName: nextName });
    }
    currentProfile = { ...(currentProfile || {}), displayName: nextName, phone: nextPhone, defaultPincode: nextPincode, address: nextAddress };
    prefillFormsFromProfile(currentProfile);
    if (accountName) accountName.textContent = nextName || "Customer";
    if (navAuthText) navAuthText.textContent = (nextName || "Account").split(" ")[0];
    profileFeedback.textContent = "Profile saved & synced to Firestore.";
    profileFeedback.classList.add("is-success");
  } catch (err) {
    profileFeedback.textContent = describeError(err);
    profileFeedback.classList.add("is-error");
  }
});

// React to Auth State changes
onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (ordersUnsub) {
    ordersUnsub();
    ordersUnsub = null;
  }

  if (user) {
    const firstName = (user.displayName || user.email || "Account").split(/[\s@]/)[0];
    const initials = initialsFrom(user.displayName, user.email);

    if (navAvatar) {
      navAvatar.textContent = initials;
      navAvatar.hidden = false;
    }
    if (navAuthText) navAuthText.textContent = firstName;
    if (drawerAuthBtn) drawerAuthBtn.textContent = `${firstName}'s Orders & Account`;
    if (accountAvatar) accountAvatar.textContent = initials;
    if (accountName) accountName.textContent = user.displayName || firstName;
    if (accountEmail) accountEmail.textContent = user.email || "";

    if (orderAuthNote) {
      orderAuthNote.innerHTML = `<span>Signed in as <strong>${escapeHtml(firstName)}</strong></span> <button type="button" class="ak-inline-link" id="akViewOrdersQuick">View My Orders</button>`;
      document.getElementById("akViewOrdersQuick")?.addEventListener("click", () => openAccountDrawer("orders"));
    }
    if (reviewAuthHint) {
      reviewAuthHint.textContent = `Posting as ${user.displayName || firstName}.`;
    }

    currentProfile = await ensureUserProfile(user);
    prefillFormsFromProfile(currentProfile);
    renderFavourites(currentProfile?.favourites || []);
    subscribeUserOrders(user.uid);
  } else {
    currentProfile = null;
    if (navAvatar) navAvatar.hidden = true;
    if (navAuthText) navAuthText.textContent = "Sign In";
    if (drawerAuthBtn) drawerAuthBtn.textContent = "Sign In / My Orders";
    if (orderAuthNote) {
      orderAuthNote.innerHTML = `<span>Ordering as Guest</span> <button type="button" class="ak-inline-link" id="akOrderSignInLink">Sign in to track orders</button>`;
      document.getElementById("akOrderSignInLink")?.addEventListener("click", () => openAuthModal("signin"));
    }
    if (reviewAuthHint) {
      reviewAuthHint.textContent = "Sign in with your account to publish a review.";
    }
    renderFavourites([]);
    if (ordersListEl) {
      ordersListEl.innerHTML = `<div class="ak-drawer-empty">Sign in to view your live order history.</div>`;
    }
  }
});

// ==========================================================================
// 3. QUICK ORDER FORM -> Firestore `orders` collection (Guest + Auth)
// ==========================================================================
const orderForm = document.getElementById("akOrderForm");
const orderPackLabel = document.getElementById("akOrderPackLabel");
const orderFlavour = document.getElementById("akOrderFlavour");
const orderQty = document.getElementById("akOrderQty");
const orderPayment = document.getElementById("akOrderPayment");
const orderTotal = document.getElementById("akOrderTotal");
const orderSubmitBtn = document.getElementById("akOrderSubmit");
const orderFeedback = document.getElementById("akOrderFeedback");

let currentPack = {
  label: "6-Pack Cooler Bundle (6 × 180 ml) — ₹150",
  unitPrice: 150
};

function parseUnitPrice(label) {
  const match = String(label || "").match(/₹\s*([\d,]+)/);
  if (!match) return 150;
  const parsed = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 150;
}

function syncOrderSummary() {
  const qty = Math.max(1, Math.min(20, Number(orderQty?.value || 1)));
  if (orderQty) orderQty.value = String(qty);
  if (orderPackLabel) orderPackLabel.textContent = currentPack.label;
  if (orderTotal) orderTotal.textContent = `₹${(currentPack.unitPrice * qty).toLocaleString("en-IN")}`;
}

window.addEventListener("ak:pack-change", (e) => {
  const label = e.detail?.label;
  if (!label) return;
  currentPack = { label, unitPrice: parseUnitPrice(label) };
  syncOrderSummary();
});

orderQty?.addEventListener("input", syncOrderSummary);
document.querySelectorAll("[data-qty-step]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const step = Number(btn.getAttribute("data-qty-step") || 0);
    const next = Math.max(1, Math.min(20, Number(orderQty?.value || 1) + step));
    if (orderQty) orderQty.value = String(next);
    syncOrderSummary();
  });
});
syncOrderSummary();

if (orderForm && orderSubmitBtn && orderFeedback) {
  orderForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    orderFeedback.classList.remove("is-success", "is-error");

    const name = orderName?.value.trim() || "";
    const phone = orderPhone?.value.trim().replace(/\s+/g, "") || "";
    const pincode = orderPincode?.value.trim() || "";
    const address = orderAddress?.value.trim() || "";
    const flavour = orderFlavour?.value || "Kool Rose";
    const paymentMethod = orderPayment?.value || "COD";
    const quantity = Math.max(1, Math.min(20, Number(orderQty?.value || 1)));

    if (name.length < 2) {
      orderFeedback.textContent = "Please enter your name to reserve this pack.";
      orderFeedback.classList.add("is-error");
      orderName?.focus();
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      orderFeedback.textContent = "Please enter a valid 10-digit Indian mobile number.";
      orderFeedback.classList.add("is-error");
      orderPhone?.focus();
      return;
    }
    if (!/^\d{6}$/.test(pincode)) {
      orderFeedback.textContent = "Please enter a valid 6-digit pincode.";
      orderFeedback.classList.add("is-error");
      orderPincode?.focus();
      return;
    }
    if (address.length < 5) {
      orderFeedback.textContent = "Please enter your delivery address.";
      orderFeedback.classList.add("is-error");
      orderAddress?.focus();
      return;
    }

    const totalPrice = currentPack.unitPrice * quantity;
    const btnSpan = orderSubmitBtn.querySelector("span");
    const origText = btnSpan?.textContent || "Place Order";
    orderSubmitBtn.disabled = true;
    if (btnSpan) btnSpan.textContent = "Saving Order…";
    orderFeedback.textContent = "Saving order to Firestore…";

    try {
      const ref = await addDoc(collection(db, "orders"), {
        userId: currentUser ? currentUser.uid : null,
        userEmail: currentUser ? currentUser.email : null,
        packLabel: currentPack.label,
        flavour,
        quantity,
        unitPrice: currentPack.unitPrice,
        totalPrice,
        customerName: name,
        phone,
        pincode,
        address,
        paymentMethod,
        status: "pending",
        createdAt: serverTimestamp()
      });

      const shortId = ref.id.slice(0, 8).toUpperCase();
      orderFeedback.textContent = `Order saved (#${shortId}) · ${quantity}× ${flavour} for ₹${totalPrice.toLocaleString("en-IN")}.`;
      orderFeedback.classList.add("is-success");
      if (orderQty) orderQty.value = "1";
      syncOrderSummary();
      if (currentUser) {
        setTimeout(() => openAccountDrawer("orders"), 650);
      }
    } catch (err) {
      console.error("[Amul Kool Firebase] Order save failed:", err);
      orderFeedback.textContent = describeError(err);
      orderFeedback.classList.add("is-error");
    } finally {
      orderSubmitBtn.disabled = false;
      if (btnSpan) btnSpan.textContent = origText;
    }
  });
}

// ==========================================================================
// 4. COMMUNITY REVIEWS -> Live Firestore `reviews` collection
// ==========================================================================
const reviewsFeed = document.getElementById("akReviewsFeed");
const reviewForm = document.getElementById("akReviewForm");
const reviewFlavour = document.getElementById("akReviewFlavour");
const reviewComment = document.getElementById("akReviewComment");
const reviewFeedback = document.getElementById("akReviewFeedback");
const starBtns = document.querySelectorAll(".ak-star-btn");

function setStarRating(val) {
  selectedRating = val;
  starBtns.forEach((b) => {
    b.classList.toggle("is-on", Number(b.getAttribute("data-rating")) <= val);
  });
}
starBtns.forEach((b) => {
  b.addEventListener("click", () => setStarRating(Number(b.getAttribute("data-rating"))));
});

if (reviewsFeed) {
  const rq = query(collection(db, "reviews"), limit(12));
  onSnapshot(
    rq,
    (snap) => {
      if (snap.empty) {
        reviewsFeed.innerHTML = `<div class="ak-reviews-empty">No community reviews yet — sign in and be the first to share your favourite Amul Kool sip!</div>`;
        return;
      }
      const docs = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      reviewsFeed.innerHTML = docs
        .map((r) => {
          const stars = "★".repeat(Math.max(1, Math.min(5, Number(r.rating || 5)))) + "☆".repeat(Math.max(0, 5 - Number(r.rating || 5)));
          const isOwner = currentUser && r.userId === currentUser.uid;
          return `
            <article class="ak-review-card">
              <div class="ak-review-card-top">
                <div>
                  <div class="ak-review-author">${escapeHtml(r.authorName || "Amul Kool Fan")}</div>
                  <div class="ak-review-meta">${escapeHtml(r.flavour || "Kool Rose")}</div>
                </div>
                <span class="ak-review-stars" aria-label="${escapeHtml(r.rating)} out of 5 stars">${stars}</span>
              </div>
              <p class="ak-review-comment">${escapeHtml(r.comment || "")}</p>
              <div class="ak-review-card-foot">
                <span>${formatDate(r.createdAt)}</span>
                ${isOwner ? `<button type="button" class="ak-review-del" data-delete-review="${escapeHtml(r.id)}">Delete</button>` : ""}
              </div>
            </article>
          `;
        })
        .join("");

      reviewsFeed.querySelectorAll("[data-delete-review]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            await deleteDoc(doc(db, "reviews", btn.getAttribute("data-delete-review")));
          } catch (err) {
            console.error("[Amul Kool Firebase] Delete review failed:", err);
          }
        });
      });
    },
    (err) => {
      console.warn("[Amul Kool Firebase] Reviews listener error:", err);
      reviewsFeed.innerHTML = `<div class="ak-reviews-empty">Publish <code>firestore.rules</code> in Firebase Console to load live community reviews.</div>`;
    }
  );
}

reviewForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!reviewFeedback) return;
  reviewFeedback.classList.remove("is-success", "is-error");

  if (!currentUser) {
    openAuthModal("signin");
    reviewFeedback.textContent = "Please sign in first to post a review.";
    reviewFeedback.classList.add("is-error");
    return;
  }

  const comment = reviewComment?.value.trim() || "";
  if (comment.length < 4) {
    reviewFeedback.textContent = "Write at least a few words about your favourite sip.";
    reviewFeedback.classList.add("is-error");
    return;
  }

  reviewFeedback.textContent = "Publishing review…";
  try {
    await addDoc(collection(db, "reviews"), {
      userId: currentUser.uid,
      authorName: currentUser.displayName || (currentUser.email || "Amul Kool Fan").split("@")[0],
      flavour: reviewFlavour?.value || "Kool Rose",
      rating: selectedRating,
      comment,
      createdAt: serverTimestamp()
    });
    reviewComment.value = "";
    setStarRating(5);
    reviewFeedback.textContent = "Thanks! Your review is live.";
    reviewFeedback.classList.add("is-success");
  } catch (err) {
    reviewFeedback.textContent = describeError(err);
    reviewFeedback.classList.add("is-error");
  }
});

// ==========================================================================
// 5. PINCODE STOCK CHECK -> Firestore `stores` + `pincode_checks`
// ==========================================================================
const pincodeForm = document.getElementById("pincode-form");
const pincodeInput = document.getElementById("pincode-input");
const pincodeResult = document.getElementById("pincode-result");

if (pincodeForm && pincodeInput && pincodeResult) {
  pincodeForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = pincodeInput.value.trim();
    pincodeResult.classList.remove("is-found", "is-error");

    if (!/^\d{6}$/.test(code)) {
      pincodeResult.textContent = "Please enter a valid 6-digit Indian pincode to check chilled availability.";
      pincodeResult.classList.add("is-error");
      return;
    }

    const submitBtn = pincodeForm.querySelector('button[type="submit"]');
    const btnLabel = submitBtn?.querySelector("span");
    const prevLabel = btnLabel?.textContent || "Check Stock";
    if (submitBtn) submitBtn.disabled = true;
    if (btnLabel) btnLabel.textContent = "Checking…";
    pincodeResult.textContent = `Checking live stock for ${code}…`;

    let loggedCheck = false;
    try {
      await addDoc(collection(db, "pincode_checks"), {
        pincode: code,
        userId: currentUser ? currentUser.uid : null,
        createdAt: serverTimestamp()
      });
      loggedCheck = true;
    } catch (err) {
      console.warn("[Amul Kool Firebase] Could not log pincode check:", err);
    }

    try {
      const q = query(collection(db, "stores"), where("pincode", "==", code));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const names = snap.docs.map((d) => d.data()?.name).filter(Boolean).slice(0, 3);
        const listText = names.length ? ` (${names.join(", ")})` : "";
        pincodeResult.textContent = `In stock at ${snap.size} Amul Parlour${snap.size > 1 ? "s" : ""} for ${code}${listText}.`;
        pincodeResult.classList.add("is-found");
      } else if (loggedCheck) {
        pincodeResult.textContent = `Request saved for ${code}. Seed the "stores" collection to display nearby parlours.`;
        pincodeResult.classList.add("is-found");
      } else {
        pincodeResult.textContent = "Publish firestore.rules in Firebase Console to enable live stock lookup.";
        pincodeResult.classList.add("is-error");
      }
    } catch (err) {
      pincodeResult.textContent = describeError(err);
      pincodeResult.classList.add("is-error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      if (btnLabel) btnLabel.textContent = prevLabel;
    }
  });
}

// ==========================================================================
// 6. LIVE FLAVOUR LIKES + USER FAVOURITES -> `flavour_stats` + `users/{uid}`
// ==========================================================================
const likeBtn = document.getElementById("modalLikeBtn");
const likeCountEl = document.getElementById("modalLikeCount");
const likeLabelEl = document.getElementById("modalLikeLabel");
let activeFlavourKey = null;
let activeFlavourName = null;

const likedStorageKey = (key) => `ak_liked_${key}`;

function renderLikeState(key, count) {
  const userHasFav = Boolean(currentProfile?.favourites?.includes(key));
  const alreadyLiked = userHasFav || localStorage.getItem(likedStorageKey(key)) === "1";
  if (likeBtn) {
    likeBtn.classList.toggle("is-liked", alreadyLiked);
    likeBtn.setAttribute("aria-pressed", String(alreadyLiked));
  }
  if (likeLabelEl) {
    likeLabelEl.textContent = alreadyLiked ? "Loved" : "Love this flavour";
  }
  if (likeCountEl) {
    likeCountEl.textContent = typeof count === "number" ? count.toLocaleString("en-IN") : "—";
  }
}

window.addEventListener("ak:flavour-open", async (e) => {
  const key = e.detail?.key;
  const name = e.detail?.name || key;
  if (!key || !likeBtn) return;

  activeFlavourKey = key;
  activeFlavourName = name;
  renderLikeState(key, null);

  try {
    const snap = await getDoc(doc(db, "flavour_stats", key));
    if (activeFlavourKey !== key) return;
    renderLikeState(key, snap.exists() ? Number(snap.data()?.likes || 0) : 0);
  } catch (err) {
    console.warn("[Amul Kool Firebase] Could not fetch flavour likes:", err);
  }
});

likeBtn?.addEventListener("click", async () => {
  if (!activeFlavourKey) return;
  const key = activeFlavourKey;
  const alreadyLiked = localStorage.getItem(likedStorageKey(key)) === "1" || currentProfile?.favourites?.includes(key);
  if (alreadyLiked) return;

  const currentDisplayed = Number((likeCountEl?.textContent || "0").replace(/,/g, ""));
  const optimistic = Number.isFinite(currentDisplayed) ? currentDisplayed + 1 : 1;

  localStorage.setItem(likedStorageKey(key), "1");
  renderLikeState(key, optimistic);
  likeBtn.disabled = true;

  try {
    await setDoc(
      doc(db, "flavour_stats", key),
      {
        name: activeFlavourName || key,
        likes: increment(1),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    if (currentUser) {
      await setDoc(
        doc(db, "users", currentUser.uid),
        {
          favourites: arrayUnion(key),
          role: currentProfile?.role || "customer",
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
      currentProfile = currentProfile || { favourites: [] };
      currentProfile.favourites = Array.from(new Set([...(currentProfile.favourites || []), key]));
      renderFavourites(currentProfile.favourites);
    }
  } catch (err) {
    console.error("[Amul Kool Firebase] Could not save flavour like:", err);
    localStorage.removeItem(likedStorageKey(key));
    renderLikeState(key, Number.isFinite(currentDisplayed) ? currentDisplayed : null);
    if (likeLabelEl) likeLabelEl.textContent = "Enable Firestore first";
  } finally {
    likeBtn.disabled = false;
  }
});
