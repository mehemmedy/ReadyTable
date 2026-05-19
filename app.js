const RESTAURANT_API = "https://69e7de2d2f51b534be5fa0ef.mockapi.io/restaurant";
const MENU_API = "https://69e7de2d2f51b534be5fa0ef.mockapi.io/menu";

function loadData(key, fallback) {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : fallback;
}

function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

let restaurants = [];
let menu = [];
let cart = loadData("rt_cart", []);
let orders = loadData("rt_orders", []);
let reservations = loadData("rt_reservations", []);
let discounts = loadData("rt_discounts", []);
let selectedRestaurantId =
  Number(localStorage.getItem("rt_selected_restaurant")) || null;
let userLocation = loadData("rt_user_location", {
  lat: 40.40062,
  lng: 49.85216,
});

let customerMap = null;
let adminMap = null;
let customerMarkers = [];
let adminMarkers = [];
let userMarker = null;
let pickMarker = null;

function persistAll() {
  saveData("rt_cart", cart);
  saveData("rt_orders", orders);
  saveData("rt_reservations", reservations);
  saveData("rt_discounts", discounts);
  saveData("rt_user_location", userLocation);
  localStorage.setItem("rt_selected_restaurant", selectedRestaurantId || "");
}

// Cari vaxtı "datetime-local" formatında qaytarır: "2025-04-28T14:35"
function getNowDateTimeLocal() {
  const now = new Date();
  // Yerli saatı düzgün almaq üçün timezone offset-i çıxırıq
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now - offset).toISOString().slice(0, 16);
}

// Input-a minimum vaxt təyin edir (keçmiş vaxt seçilməsin)
function setMinDateTime(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.min = getNowDateTimeLocal();
}

// Vaxt dəyərini yoxlayır — keçmişdirsə false qaytarır
function isValidFutureTime(value) {
  if (!value) return true; // boş olarsa keçir (vaxt optional-dır)
  return new Date(value) >= new Date();
}

// Vaxt xətasını göstər/gizlət
function showTimeError(errorId, show) {
  const el = document.getElementById(errorId);
  if (!el) return;
  el.classList.toggle("hidden", !show);
}

async function fetchRestaurants() {
  try {
    const res = await fetch(RESTAURANT_API);
    const data = await res.json();

    restaurants = data.map((item) => ({
      id: Number(item.id),
      name: item.name,
      tableCount: Number(item.tableCount),
      lat: Number(item.lat),
      lng: Number(item.lng),
    }));
  } catch (error) {
    console.log("Restoranlar yüklənmədi:", error);
    restaurants = [];
  }
}

async function fetchMenu() {
  try {
    const res = await fetch(MENU_API);
    const data = await res.json();

    menu = data.map((item) => ({
      id: Number(item.id),
      restaurantId: Number(item.restaurantId),
      name: item.name,
      price: Number(item.price),
    }));
  } catch (error) {
    console.log("Menyu yüklənmədi:", error);
    menu = [];
  }
}

function setActiveNavBtn(view) {
  ["home", "customer", "admin"].forEach((v) => {
    const btn = document.getElementById("nav-" + v);
    if (btn) btn.classList.toggle("active", v === view);
  });
}

function showView(view) {
  ["homeView", "customerView", "adminView"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("hidden-view");
    el.classList.remove("section-fade");
  });

  setActiveNavBtn(view);

  if (view === "home") {
    const el = document.getElementById("homeView");
    if (el) {
      el.classList.remove("hidden-view");
      el.classList.add("section-fade");
    }
  }

  if (view === "customer") {
    const el = document.getElementById("customerView");
    if (el) {
      el.classList.remove("hidden-view");
      el.classList.add("section-fade");
      setTimeout(() => {
        initCustomerMap();
        renderCustomerMap();
        if (customerMap) customerMap.invalidateSize();
      }, 150);
    }
  }

  if (view === "admin") {
    const el = document.getElementById("adminView");
    if (el) {
      el.classList.remove("hidden-view");
      el.classList.add("section-fade");
      setTimeout(() => {
        initAdminMap();
        renderAdminMap();
        if (adminMap) adminMap.invalidateSize();
      }, 150);
    }
  }
}

function setActiveButton(buttonsSelector, clickedButton) {
  document.querySelectorAll(buttonsSelector).forEach((btn) => {
    btn.classList.remove("bg-orange-500", "text-white");
    btn.classList.add("bg-white", "text-slate-700");
  });

  clickedButton.classList.add("bg-orange-500", "text-white");
  clickedButton.classList.remove("bg-white", "text-slate-700");
}

function showCustomerTab(tab, event) {
  document
    .querySelectorAll(".customer-section")
    .forEach((el) => el.classList.add("hidden-view"));

  const target = document.getElementById("customer-" + tab);
  if (target) target.classList.remove("hidden-view");

  setActiveButton(".customer-tab", event.currentTarget);

  if (tab === "restaurants") {
    setTimeout(() => {
      initCustomerMap();
      renderCustomerMap();
      if (customerMap) customerMap.invalidateSize();
    }, 100);
  }

  renderAll();
}

function showAdminTab(tab, event) {
  document
    .querySelectorAll(".admin-section")
    .forEach((el) => el.classList.add("hidden-view"));

  const target = document.getElementById("admin-" + tab);
  if (target) target.classList.remove("hidden-view");

  setActiveButton(".admin-tab", event.currentTarget);

  if (tab === "restaurants") {
    setTimeout(() => {
      initAdminMap();
      renderAdminMap();
      if (adminMap) adminMap.invalidateSize();
    }, 100);
  }

  renderAll();
}

function showCustomerTabDirect(tab) {
  document
    .querySelectorAll(".customer-section")
    .forEach((el) => el.classList.add("hidden-view"));

  const target = document.getElementById("customer-" + tab);
  if (target) target.classList.remove("hidden-view");

  const tabs = document.querySelectorAll(".customer-tab");
  const names = ["restaurants", "menu",  "tracking", "reservation"];

  tabs.forEach((btn, index) => {
    btn.classList.remove("bg-orange-500", "text-white");
    btn.classList.add("bg-white", "text-slate-700");

    if (names[index] === tab) {
      btn.classList.add("bg-orange-500", "text-white");
      btn.classList.remove("bg-white", "text-slate-700");
    }
  });

  if (tab === "restaurants") {
    setTimeout(() => {
      initCustomerMap();
      renderCustomerMap();
      if (customerMap) customerMap.invalidateSize();
    }, 100);
  }
}

function getRestaurantById(id) {
  return restaurants.find((r) => r.id === Number(id));
}

function getDiscountForRestaurant(restaurantId) {
  return discounts.filter((d) => d.restaurantId === Number(restaurantId));
}

function getDiscountedPrice(item) {
  const activeDiscounts = getDiscountForRestaurant(item.restaurantId);
  if (!activeDiscounts.length) return item.price;

  const maxPercent = Math.max(...activeDiscounts.map((d) => Number(d.percent)));
  return +((item.price * (100 - maxPercent)) / 100).toFixed(2);
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(a));
}

function restaurantDistanceText(r) {
  const km = haversineKm(userLocation.lat, userLocation.lng, r.lat, r.lng);
  if (km < 1) return Math.round(km * 1000) + " m";
  return km.toFixed(2) + " km";
}

function initCustomerMap() {
  if (customerMap) return;

  customerMap = L.map("customerMap").setView(
    [userLocation.lat, userLocation.lng],
    14
  );

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(customerMap);
}

function initAdminMap() {
  if (adminMap) return;

  adminMap = L.map("adminMap").setView(
    [userLocation.lat, userLocation.lng],
    14
  );

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(adminMap);

  adminMap.on("click", function (e) {
    document.getElementById("restaurantLat").value = e.latlng.lat.toFixed(6);
    document.getElementById("restaurantLng").value = e.latlng.lng.toFixed(6);

    if (pickMarker) adminMap.removeLayer(pickMarker);

    pickMarker = L.marker([e.latlng.lat, e.latlng.lng])
      .addTo(adminMap)
      .bindPopup("Yeni restoran nöqtəsi")
      .openPopup();
  });
}

function clearMarkers(map, markers) {
  markers.forEach((marker) => map.removeLayer(marker));
  markers.length = 0;
}

function renderCustomerMap() {
  if (!customerMap) return;

  clearMarkers(customerMap, customerMarkers);

  if (userMarker) customerMap.removeLayer(userMarker);

  userMarker = L.marker([userLocation.lat, userLocation.lng])
    .addTo(customerMap)
    .bindPopup("Sənin mövqeyin");

  restaurants.forEach((r) => {
    const marker = L.marker([r.lat, r.lng])
      .addTo(customerMap)
      .bindPopup(`
        <div style="min-width:200px">
          <strong>${r.name}</strong><br>
          Məsafə: ${restaurantDistanceText(r)}<br>
          Masa sayı: ${r.tableCount}<br>
          <button onclick="selectRestaurant(${r.id})" style="margin-top:8px;background:#f97316;color:white;border:none;padding:8px 12px;border-radius:10px;font-weight:700;cursor:pointer;">Seç</button>
        </div>
      `);

    customerMarkers.push(marker);
  });

  if (restaurants.length) {
    const group = L.featureGroup([userMarker, ...customerMarkers]);
    customerMap.fitBounds(group.getBounds().pad(0.2));
  } else {
    customerMap.setView([userLocation.lat, userLocation.lng], 14);
  }
}

function renderAdminMap() {
  if (!adminMap) return;

  clearMarkers(adminMap, adminMarkers);

  restaurants.forEach((r) => {
    const marker = L.marker([r.lat, r.lng])
      .addTo(adminMap)
      .bindPopup(
        `<strong>${r.name}</strong><br>Masa sayı: ${r.tableCount}<br>Lat: ${r.lat.toFixed(6)}<br>Lng: ${r.lng.toFixed(6)}`
      );

    adminMarkers.push(marker);
  });
}

function locateUser() {
  const msg = document.getElementById("locationMessage");

  if (!navigator.geolocation) {
    msg.textContent = "Brauzer geolokasiyanı dəstəkləmir.";
    msg.className = "mt-3 text-sm font-semibold text-red-600";
    return;
  }

  msg.textContent = "Mövqe tapılır...";
  msg.className = "mt-3 text-sm font-semibold text-slate-600";

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };

      persistAll();

      msg.textContent = "Mövqeyin tapıldı və xəritə yeniləndi.";
      msg.className = "mt-3 text-sm font-semibold text-green-600";

      if (customerMap) {
        customerMap.setView([userLocation.lat, userLocation.lng], 15);
        renderCustomerMap();
      }

      if (adminMap) {
        adminMap.setView([userLocation.lat, userLocation.lng], 15);
      }

      renderRestaurants();
    },
    () => {
      msg.textContent = "Mövqe tapılmadı. Brauzerdə icazə ver.";
      msg.className = "mt-3 text-sm font-semibold text-red-600";
    }
  );
}

function locateAdminMap() {
  if (!navigator.geolocation || !adminMap) return;

  navigator.geolocation.getCurrentPosition((pos) => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    adminMap.setView([lat, lng], 15);
  });
}

function focusNearestRestaurant() {
  if (!restaurants.length || !customerMap) return;

  const sorted = [...restaurants].sort((a, b) => {
    const da = haversineKm(userLocation.lat, userLocation.lng, a.lat, a.lng);
    const db = haversineKm(userLocation.lat, userLocation.lng, b.lat, b.lng);
    return da - db;
  });

  const nearest = sorted[0];
  customerMap.setView([nearest.lat, nearest.lng], 16);

  const marker =
    customerMarkers[restaurants.findIndex((r) => r.id === nearest.id)];

  if (marker) marker.openPopup();
}

function renderRestaurants() {
  const box = document.getElementById("restaurantCards");
  if (!box) return;

  if (!restaurants.length) {
    box.innerHTML =
      '<div class="col-span-3 bg-white rounded-3xl p-10 shadow-md text-center text-slate-400"><div class="text-5xl mb-4">🏪</div><p class="font-semibold text-lg">Hələ restoran əlavə edilməyib.</p></div>';
    return;
  }

  box.innerHTML = restaurants
    .map(
      (r) => `
        <div class="card bg-white rounded-3xl p-6 shadow-md border border-orange-100">
          <div class="flex items-start justify-between mb-3">
            <div>
              <h3 class="text-xl font-extrabold">${r.name}</h3>
              <p class="text-slate-500 text-sm mt-1">🪑 ${r.tableCount} masa</p>
            </div>
            <span class="bg-orange-100 text-orange-700 text-xs font-bold px-3 py-1 rounded-full">${restaurantDistanceText(r)}</span>
          </div>
          <div class="flex gap-2 mt-4">
            <button onclick="customerMap.setView([${r.lat}, ${r.lng}], 16); customerMarkers[${restaurants.findIndex(x => x.id === r.id)}]?.openPopup();" class="bg-orange-100 text-orange-700 px-4 py-2.5 rounded-2xl font-semibold text-sm w-1/2">📍 Xəritə</button>
            <button onclick="selectRestaurant(${r.id})" class="bg-orange-500 text-white px-4 py-2.5 rounded-2xl font-semibold text-sm w-1/2">Seç →</button>
          </div>
        </div>
      `
    )
    .join("");
}

function selectRestaurant(id) {
  selectedRestaurantId = Number(id);
  persistAll();

  const restaurant = getRestaurantById(id);
  const info = document.getElementById("selectedRestaurantInfo");

  if (restaurant && info) {
    info.textContent = `${restaurant.name} seçildi. İndi məhsullara baxa bilərsən.`;
  }

  renderMenu();
  showCustomerTabDirect("menu");
}

async function addRestaurant() {
  const name = document.getElementById("restaurantName").value.trim();
  const tables = Number(document.getElementById("restaurantTables").value);
  const lat = Number(document.getElementById("restaurantLat").value);
  const lng = Number(document.getElementById("restaurantLng").value);
  const msg = document.getElementById("restaurantMessage");

  if (
    !name ||
    Number.isNaN(tables) ||
    tables <= 0 ||
    Number.isNaN(lat) ||
    Number.isNaN(lng)
  ) {
    msg.textContent = "Ad, masa sayı, latitude və longitude daxil et.";
    msg.className = "mt-3 font-semibold text-red-600";
    return;
  }

  try {
    const res = await fetch(RESTAURANT_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        tableCount: tables,
        lat,
        lng,
      }),
    });

    if (!res.ok) throw new Error("Restoran əlavə olunmadı");

    await fetchRestaurants();

    document.getElementById("restaurantName").value = "";
    document.getElementById("restaurantTables").value = "";
    document.getElementById("restaurantLat").value = "";
    document.getElementById("restaurantLng").value = "";

    if (pickMarker && adminMap) {
      adminMap.removeLayer(pickMarker);
      pickMarker = null;
    }

    msg.textContent = "Restoran API-yə əlavə olundu.";
    msg.className = "mt-3 font-semibold text-green-600";

    renderAll();
    renderAdminMap();
    renderCustomerMap();
  } catch (error) {
    console.log(error);
    msg.textContent = "Restoran əlavə edilərkən xəta baş verdi.";
    msg.className = "mt-3 font-semibold text-red-600";
  }
}

function deleteRestaurant(id) {
  const restaurant = restaurants.find((r) => r.id === Number(id));
  if (!restaurant) return;

  showConfirm(`"${restaurant.name}" silinsin?`, async () => {
    try {
      await fetch(`${RESTAURANT_API}/${id}`, {
        method: "DELETE",
      });

      const relatedMenu = menu.filter((item) => item.restaurantId === Number(id));

      for (const item of relatedMenu) {
        await fetch(`${MENU_API}/${item.id}`, {
          method: "DELETE",
        });
      }

      if (selectedRestaurantId === Number(id)) selectedRestaurantId = null;
      discounts = discounts.filter((d) => d.restaurantId !== Number(id));

      await fetchRestaurants();
      await fetchMenu();

      persistAll();
      renderAll();
      renderAdminMap();
      renderCustomerMap();

      showToast("🗑️ Restoran silindi.", "info");
    } catch (error) {
      console.log("Silinmə zamanı xəta:", error);
      showToast("❌ Restoran silinmədi.", "error");
    }
  });
}

function renderAdminRestaurants() {
  const box = document.getElementById("adminRestaurantList");
  if (!box) return;

  box.innerHTML = restaurants
    .map(
      (r) => `
        <div class="border border-orange-100 rounded-2xl p-4">
          <h4 class="font-extrabold text-lg">${r.name}</h4>
          <p class="text-slate-600">Masa sayı: ${r.tableCount}</p>
          <p class="text-slate-600">Lat: ${r.lat.toFixed(5)}</p>
          <p class="text-slate-600 mb-3">Lng: ${r.lng.toFixed(5)}</p>
          <div class="flex gap-2">
            <button onclick="adminMap.setView([${r.lat}, ${r.lng}], 16); adminMarkers[${restaurants.findIndex(x => x.id === r.id)}]?.openPopup();" class="bg-orange-100 text-orange-700 px-4 py-2 rounded-xl font-bold w-1/2">Xəritədə bax</button>
            <button onclick="deleteRestaurant(${r.id})" class="bg-red-100 text-red-600 px-4 py-2 rounded-xl font-bold w-1/2">Sil</button>
          </div>
        </div>
      `
    )
    .join("");
}

function renderMenu() {
  const info = document.getElementById("selectedRestaurantInfo");
  const menuList = document.getElementById("menuList");

  if (!menuList || !info) return;

  if (!selectedRestaurantId) {
    info.textContent = "Hələ obyekt seçilməyib.";
    menuList.innerHTML =
      '<div class="bg-white rounded-3xl p-6 shadow-md">Əvvəlcə obyekt seç.</div>';
    return;
  }

  const restaurant = getRestaurantById(selectedRestaurantId);

  if (!restaurant) {
    info.textContent = "Seçilmiş restoran tapılmadı.";
    menuList.innerHTML =
      '<div class="bg-white rounded-3xl p-6 shadow-md">Restoran tapılmadı.</div>';
    return;
  }

  info.textContent = `${restaurant.name} üçün menyu və kampaniyalar aşağıdadır.`;

  const items = menu.filter(
    (item) => item.restaurantId === Number(selectedRestaurantId)
  );

  const restaurantDiscounts = getDiscountForRestaurant(selectedRestaurantId);

  if (!items.length) {
    menuList.innerHTML =
      '<div class="bg-white rounded-3xl p-6 shadow-md">Bu restoran üçün hələ menyu əlavə edilməyib.</div>';
    return;
  }

  menuList.innerHTML = items
    .map((item) => {
      const discounted = getDiscountedPrice(item);
      const hasDiscount = discounted !== item.price;

      return `
        <div class="bg-white rounded-3xl p-6 shadow-md">
          <h4 class="text-xl font-extrabold mb-2">${item.name}</h4>
          <p class="mb-2 text-slate-600">Obyekt: ${restaurant.name}</p>
          <p class="mb-4 font-bold text-lg">
            ${
              hasDiscount
                ? `<span class='line-through text-slate-400 mr-2'>${item.price} AZN</span><span class='text-orange-600'>${discounted} AZN</span>`
                : `${item.price} AZN`
            }
          </p>
          ${
            restaurantDiscounts.length
              ? `<p class='text-sm text-green-600 mb-3'>Aktiv kampaniya: ${restaurantDiscounts
                  .map((d) => d.title + " - " + d.percent + "%")
                  .join(", ")}</p>`
              : ""
          }
          <button onclick="addToCart(${item.id})" class="bg-orange-500 text-white px-4 py-3 rounded-2xl font-bold w-full">Səbətə əlavə et</button>
        </div>
      `;
    })
    .join("");
}

function addToCart(itemId) {
  if (!selectedRestaurantId) return;

  const item = menu.find((m) => m.id === Number(itemId));
  if (!item) return;

  const hasDifferentRestaurant = cart.some(
    (c) => c.restaurantId !== Number(selectedRestaurantId)
  );

  if (hasDifferentRestaurant) {
    showToast("⚠️ Səbətdə başqa restorandan məhsul var.", "warn");
    return;
  }

  const existing = cart.find(
    (c) =>
      c.itemId === Number(itemId) &&
      c.restaurantId === Number(selectedRestaurantId)
  );

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      id: Date.now(),
      itemId: Number(itemId),
      restaurantId: Number(selectedRestaurantId),
      name: item.name,
      price: getDiscountedPrice(item),
      quantity: 1,
    });
  }

  persistAll();
  renderCart();
  showToast("🛒 Məhsul səbətə əlavə olundu!", "success");
}

function renderCart() {
  // Köhnə customer-cart panel (artıq yoxdur, error verməsin)
  const box = document.getElementById("cartItems");
  const totalBox = document.getElementById("cartTotal");
  if (box && totalBox) {
    // Əgər köhnə panel hələ varsa onu da yenilə
    if (!cart.length) {
      box.innerHTML = '<div class="text-slate-500">Səbət boşdur.</div>';
      totalBox.textContent = "0 AZN";
    } else {
      box.innerHTML = cart.map((item) => buildCartItemHTML(item)).join("");
      const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
      totalBox.textContent = total.toFixed(2) + " AZN";
    }
  }

  // İnline səbət
  renderInlineCart();
}

function renderInlineCart() {
  const inlineBox = document.getElementById("inlineCartItems");
  const inlineTotalBox = document.getElementById("inlineCartTotal");
  const inlineCartBox = document.getElementById("inlineCartBox");

  if (!inlineBox || !inlineTotalBox || !inlineCartBox) return;

  if (!cart.length) {
    inlineCartBox.classList.add("hidden");
    return;
  }

  inlineCartBox.classList.remove("hidden");

  inlineBox.innerHTML = cart.map((item) => `
    <div class="border border-orange-100 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h4 class="font-extrabold">${item.name}</h4>
        <p class="text-slate-600">${item.price} AZN x ${item.quantity}</p>
      </div>
      <div class="flex items-center gap-2">
        <button onclick="changeCartQty(${item.id}, -1)" class="w-10 h-10 rounded-xl bg-orange-100 font-bold">-</button>
        <span class="font-bold">${item.quantity}</span>
        <button onclick="changeCartQty(${item.id}, 1)" class="w-10 h-10 rounded-xl bg-orange-100 font-bold">+</button>
        <button onclick="removeCartItem(${item.id})" class="px-3 py-2 rounded-xl bg-red-100 text-red-600 font-bold">Sil</button>
      </div>
    </div>
  `).join("");

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  inlineTotalBox.textContent = total.toFixed(2) + " AZN";
}

function changeCartQty(id, diff) {
  const item = cart.find((c) => c.id === Number(id));
  if (!item) return;

  item.quantity += diff;

  if (item.quantity <= 0) {
    cart = cart.filter((c) => c.id !== Number(id));
  }

  persistAll();
  renderCart();
}

function removeCartItem(id) {
  cart = cart.filter((c) => c.id !== Number(id));
  persistAll();
  renderCart();
}

function placeOrder() {
  const msg = document.getElementById("cartMessage");
  const orderTimeInput = document.getElementById("orderTime");

  if (!cart.length) {
    msg.textContent = "Səbət boşdur.";
    msg.className = "mt-3 text-sm font-semibold text-red-600";
    return;
  }

  const restaurant = getRestaurantById(cart[0].restaurantId);
  if (!restaurant) {
    msg.textContent = "Restoran tapılmadı.";
    msg.className = "mt-3 text-sm font-semibold text-red-600";
    return;
  }

  const orderTime = orderTimeInput ? orderTimeInput.value : "";

  // Keçmiş vaxt yoxlaması
  if (!isValidFutureTime(orderTime)) {
    showTimeError("orderTimeError", true);
    showToast("⛔ Keçmiş vaxt seçmək olmaz.", "warn");
    return;
  }

  showTimeError("orderTimeError", false);

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  showOrderConfirmModal(
    `${restaurant.name} üçün sifarişi təsdiqləyirsən?`,
    () => {
      orders.unshift({
        id: Date.now(),
        restaurantId: cart[0].restaurantId,
        restaurantName: restaurant.name,
        items: [...cart],
        total: total.toFixed(2),
        status: "Qəbul edildi",
        createdAt: new Date().toLocaleString("az-AZ"),
        orderTime: orderTime || null,
      });

      cart = [];
      if (orderTimeInput) orderTimeInput.value = "";
      showTimeError("orderTimeError", false);

      persistAll();
      renderCart();
      renderOrders();
      renderTracking();
      renderDashboard();

      msg.textContent = "Sifariş uğurla yaradıldı.";
      msg.className = "mt-3 text-sm font-semibold text-green-600";

      showToast("✅ Sifariş təsdiqləndi", "success");
    }
  );
}

function placeOrderInline() {
  const msg = document.getElementById("inlineCartMessage");
  const orderTimeInput = document.getElementById("inlineOrderTime");

  if (!cart.length) {
    msg.textContent = "Səbət boşdur.";
    msg.className = "mt-3 text-sm font-semibold text-red-600";
    return;
  }

  const restaurant = getRestaurantById(cart[0].restaurantId);
  if (!restaurant) {
    msg.textContent = "Restoran tapılmadı.";
    msg.className = "mt-3 text-sm font-semibold text-red-600";
    return;
  }

  const orderTime = orderTimeInput ? orderTimeInput.value : "";

  if (!isValidFutureTime(orderTime)) {
    showTimeError("inlineOrderTimeError", true);
    showToast("⛔ Keçmiş vaxt seçmək olmaz.", "warn");
    return;
  }

  showTimeError("inlineOrderTimeError", false);

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  showOrderConfirmModal(
    `${restaurant.name} üçün sifarişi təsdiqləyirsən?`,
    () => {
      orders.unshift({
        id: Date.now(),
        restaurantId: cart[0].restaurantId,
        restaurantName: restaurant.name,
        items: [...cart],
        total: total.toFixed(2),
        status: "Qəbul edildi",
        createdAt: new Date().toLocaleString("az-AZ"),
        orderTime: orderTime || null,
      });

      cart = [];
      if (orderTimeInput) orderTimeInput.value = "";
      showTimeError("inlineOrderTimeError", false);

      persistAll();
      renderCart();
      renderOrders();
      renderTracking();
      renderDashboard();

      msg.textContent = "Sifariş uğurla yaradıldı.";
      msg.className = "mt-3 text-sm font-semibold text-green-600";

      showToast("✅ Sifariş təsdiqləndi", "success");
    }
  );
}

function renderTracking() {
  const box = document.getElementById("trackingList");
  if (!box) return;

  if (!orders.length) {
    box.innerHTML = '<div class="text-slate-500">Hələ sifariş yoxdur.</div>';
    return;
  }

  box.innerHTML = orders.map((order) => buildOrderCard(order, false)).join("");
}

function createReservation() {
  const name = document.getElementById("reservationName").value.trim();
  const people = document.getElementById("reservationPeople").value.trim();
  const time = document.getElementById("reservationTime").value;
  const msg = document.getElementById("reservationMessage");

  if (!selectedRestaurantId) {
    msg.textContent = "Əvvəlcə obyekt seç.";
    msg.className = "mt-3 font-semibold text-red-600";
    return;
  }

  if (!name || !people || !time) {
    msg.textContent = "Bütün xanaları doldur.";
    msg.className = "mt-3 font-semibold text-red-600";
    return;
  }

  const restaurant = getRestaurantById(selectedRestaurantId);
  if (!restaurant) {
    msg.textContent = "Restoran tapılmadı.";
    msg.className = "mt-3 font-semibold text-red-600";
    return;
  }

  reservations.unshift({
    id: Date.now(),
    restaurantId: selectedRestaurantId,
    restaurantName: restaurant.name,
    customerName: name,
    people,
    time,
    status: "Gözləmədə",
  });

  persistAll();

  document.getElementById("reservationName").value = "";
  document.getElementById("reservationPeople").value = "";
  document.getElementById("reservationTime").value = "";

  msg.textContent = "Rezerv yaradıldı.";
  msg.className = "mt-3 font-semibold text-green-600";

  renderReservations();
  renderAdminReservations();
  renderDashboard();
}

function renderReservations() {
  const box = document.getElementById("reservationList");
  if (!box) return;

  if (!reservations.length) {
    box.innerHTML = '<div class="text-slate-500">Hələ rezerv yoxdur.</div>';
    return;
  }

  box.innerHTML = reservations
    .map(
      (r) => `
        <div class="border border-orange-100 rounded-2xl p-4">
          <h4 class="font-extrabold">${r.restaurantName}</h4>
          <p class="text-slate-600">${r.customerName} - ${r.people} nəfər</p>
          <p class="text-slate-600">${r.time}</p>
          <span class="inline-block mt-2 px-3 py-1 rounded-full bg-orange-100 text-orange-700 font-bold">${r.status}</span>
        </div>
      `
    )
    .join("");
}

function renderDashboard() {
  const box = document.getElementById("admin-dashboard");
  if (!box) return;

  box.innerHTML = `
    <div class="bg-white rounded-3xl p-6 shadow-md"><p class="text-slate-500">Obyekt sayı</p><h3 class="text-4xl font-extrabold text-orange-600 mt-2">${restaurants.length}</h3></div>
    <div class="bg-white rounded-3xl p-6 shadow-md"><p class="text-slate-500">Məhsul sayı</p><h3 class="text-4xl font-extrabold text-orange-600 mt-2">${menu.length}</h3></div>
    <div class="bg-white rounded-3xl p-6 shadow-md"><p class="text-slate-500">Sifariş sayı</p><h3 class="text-4xl font-extrabold text-orange-600 mt-2">${orders.length}</h3></div>
    <div class="bg-white rounded-3xl p-6 shadow-md"><p class="text-slate-500">Rezerv sayı</p><h3 class="text-4xl font-extrabold text-orange-600 mt-2">${reservations.length}</h3></div>
  `;
}

function populateRestaurantSelects() {
  const options = restaurants
    .map((r) => `<option value="${r.id}">${r.name}</option>`)
    .join("");

  const menuRestaurant = document.getElementById("menuRestaurant");
  const discountRestaurant = document.getElementById("discountRestaurant");

  if (menuRestaurant) {
    menuRestaurant.innerHTML = options || "<option>Əvvəl restoran əlavə et</option>";
  }

  if (discountRestaurant) {
    discountRestaurant.innerHTML =
      options || "<option>Əvvəl restoran əlavə et</option>";
  }
}

async function addMenuItem() {
  const restaurantId = Number(document.getElementById("menuRestaurant").value);
  const name = document.getElementById("menuName").value.trim();
  const price = Number(document.getElementById("menuPrice").value);
  const msg = document.getElementById("menuMessage");

  if (!restaurantId || !name || Number.isNaN(price) || price <= 0) {
    msg.textContent = "Restoran, məhsul adı və qiymət yaz.";
    msg.className = "mt-3 font-semibold text-red-600";
    return;
  }

  try {
    const res = await fetch(MENU_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        restaurantId,
        name,
        price,
      }),
    });

    if (!res.ok) throw new Error("Məhsul əlavə olunmadı");

    await fetchMenu();

    document.getElementById("menuName").value = "";
    document.getElementById("menuPrice").value = "";

    msg.textContent = "Məhsul əlavə olundu.";
    msg.className = "mt-3 font-semibold text-green-600";

    renderAdminMenu();
    renderMenu();
    renderDashboard();
  } catch (error) {
    console.log(error);
    msg.textContent = "Məhsul əlavə edilərkən xəta baş verdi.";
    msg.className = "mt-3 font-semibold text-red-600";
  }
}

async function deleteMenuItem(id) {
  try {
    await fetch(`${MENU_API}/${id}`, {
      method: "DELETE",
    });

    await fetchMenu();

    persistAll();
    renderAdminMenu();
    renderMenu();
    renderDashboard();
  } catch (error) {
    console.log("Məhsul silinmədi:", error);
  }
}

function renderAdminMenu() {
  const box = document.getElementById("adminMenuList");
  if (!box) return;

  const selectedId = Number(document.getElementById("menuRestaurant")?.value);

  const filteredMenu = selectedId
    ? menu.filter((item) => item.restaurantId === selectedId)
    : menu;

  if (!filteredMenu.length) {
    box.innerHTML =
      '<div class="text-slate-500">Seçilmiş restoran üçün hələ məhsul yoxdur.</div>';
    return;
  }

  box.innerHTML = filteredMenu
    .map(
      (item) => `
        <div class="border border-orange-100 rounded-2xl p-4">
          <h4 class="font-extrabold">${item.name}</h4>
          <p class="text-slate-600">${getRestaurantById(item.restaurantId)?.name || ""}</p>
          <p class="font-bold my-2">${item.price} AZN</p>
          <button onclick="deleteMenuItem(${item.id})" class="bg-red-100 text-red-600 px-4 py-2 rounded-xl font-bold">Sil</button>
        </div>
      `
    )
    .join("");
}

function renderOrders() {
  const box = document.getElementById("adminOrdersList");
  if (!box) return;

  if (!orders.length) {
    box.innerHTML = '<div class="text-slate-500">Hələ sifariş yoxdur.</div>';
    return;
  }

  box.innerHTML = orders.map((order) => {
    return `
      <div class="border border-orange-100 rounded-2xl p-4 bg-white">

        <div class="flex justify-between mb-3">
          <div>
            <h4 class="font-extrabold text-lg">${order.restaurantName}</h4>
            <p class="text-slate-600">${order.createdAt}</p>
            ${
              order.orderTime
                ? `<p class="text-sm text-slate-500">🕐 ${order.orderTime}</p>`
                : ""
            }
          </div>
          <div class="font-bold text-orange-600">${order.total} AZN</div>
        </div>

        <p class="mb-3">
          ${order.items.map(i => `${i.name} x${i.quantity}`).join(", ")}
        </p>

        <span class="px-3 py-1 rounded-xl bg-orange-100 text-orange-700 font-bold">
          ${order.status}
        </span>

        <!-- ADMIN ACTIONS -->
        <div class="flex gap-2 mt-3">
          <button onclick="updateOrderStatus(${order.id}, 'Hazırlanır')" class="px-3 py-2 bg-amber-100 text-amber-700 rounded-xl font-bold">Hazırlanır</button>
          <button onclick="updateOrderStatus(${order.id}, 'Hazırdır')" class="px-3 py-2 bg-green-100 text-green-700 rounded-xl font-bold">Hazırdır</button>
          <button onclick="updateOrderStatus(${order.id}, 'Təhvil verildi')" class="px-3 py-2 bg-blue-100 text-blue-700 rounded-xl font-bold">Təhvil verildi</button>
        </div>

      </div>
    `;
  }).join("");
}

function updateOrderStatus(id, status) {
  const order = orders.find((o) => o.id === Number(id));
  if (!order) return;

  order.status = status;
  persistAll();
  renderOrders();
  renderTracking();
}

function renderAdminReservations() {
  const box = document.getElementById("adminReservationsList");
  if (!box) return;

  if (!reservations.length) {
    box.innerHTML = '<div class="text-slate-500">Hələ rezerv yoxdur.</div>';
    return;
  }

  box.innerHTML = reservations
    .map(
      (r) => `
        <div class="border border-orange-100 rounded-2xl p-4 flex flex-wrap justify-between gap-3">
          <div>
            <h4 class="font-extrabold">${r.restaurantName}</h4>
            <p class="text-slate-600">${r.customerName} - ${r.people} nəfər</p>
            <p class="text-slate-600">${r.time}</p>
          </div>
          <div class="flex flex-wrap gap-2 h-fit">
            <button onclick="updateReservationStatus(${r.id}, 'Təsdiqləndi')" class="px-4 py-2 rounded-xl bg-green-100 text-green-700 font-bold">Təsdiq et</button>
            <button onclick="updateReservationStatus(${r.id}, 'Ləğv edildi')" class="px-4 py-2 rounded-xl bg-red-100 text-red-700 font-bold">Ləğv et</button>
            <button onclick="deleteReservation(${r.id})" class="px-4 py-2 rounded-xl bg-red-100 text-red-700 font-bold">Sil</button>
            <span class="px-4 py-2 rounded-xl bg-orange-100 text-orange-700 font-bold">${r.status}</span>
          </div>
        </div>
      `
    )
    .join("");
}

function updateReservationStatus(id, status) {
  const reservation = reservations.find((r) => r.id === Number(id));
  if (!reservation) return;

  reservation.status = status;
  persistAll();
  renderReservations();
  renderAdminReservations();
}

function addDiscount() {
  const restaurantId = Number(document.getElementById("discountRestaurant").value);
  const title = document.getElementById("discountTitle").value.trim();
  const percent = Number(document.getElementById("discountPercent").value);
  const msg = document.getElementById("discountMessage");

  if (!restaurantId || !title || Number.isNaN(percent) || percent <= 0) {
    msg.textContent = "Restoran, kampaniya adı və faiz yaz.";
    msg.className = "mt-3 font-semibold text-red-600";
    return;
  }

  discounts.unshift({
    id: Date.now(),
    restaurantId,
    title,
    percent,
  });

  persistAll();

  document.getElementById("discountTitle").value = "";
  document.getElementById("discountPercent").value = "";

  msg.textContent = "Endirim əlavə olundu.";
  msg.className = "mt-3 font-semibold text-green-600";

  renderDiscounts();
  renderMenu();
}

function deleteDiscount(id) {
  discounts = discounts.filter((d) => d.id !== Number(id));
  persistAll();
  renderDiscounts();
  renderMenu();
}

function renderDiscounts() {
  const box = document.getElementById("discountList");
  if (!box) return;

  if (!discounts.length) {
    box.innerHTML = '<div class="text-slate-500">Aktiv endirim yoxdur.</div>';
    return;
  }

  box.innerHTML = discounts
    .map(
      (d) => `
        <div class="border border-orange-100 rounded-2xl p-4 flex flex-wrap justify-between gap-3">
          <div>
            <h4 class="font-extrabold">${d.title}</h4>
            <p class="text-slate-600">${getRestaurantById(d.restaurantId)?.name || ""}</p>
          </div>
          <div class="flex items-center gap-3">
            <span class="px-4 py-2 rounded-xl bg-green-100 text-green-700 font-bold">${d.percent}%</span>
            <button onclick="deleteDiscount(${d.id})" class="px-4 py-2 rounded-xl bg-red-100 text-red-700 font-bold">Sil</button>
          </div>
        </div>
      `
    )
    .join("");
}

function renderAll() {
  populateRestaurantSelects();
  renderRestaurants();
  renderMenu();
  renderCart();
  renderTracking();
  renderReservations();
  renderDashboard();
  renderAdminRestaurants();
  renderAdminMenu();
  renderOrders();
  renderAdminReservations();
  renderDiscounts();
}

function showToast(message, type = "info", duration = 3200) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const icons = {
    success: "✅",
    error: "❌",
    info: "ℹ️",
    warn: "⚠️",
  };

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || ""}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = "toastOut 0.3s ease forwards";
    setTimeout(() => toast.remove(), 300);
  }, duration);
}


async function initApp() {
  await fetchRestaurants();
  await fetchMenu();
  persistAll();
  renderAll();
  showView("home");
}

initApp();

function deleteOrder(id) {
  const order = orders.find((o) => Number(o.id) === Number(id));

  if (!order) {
    showToast("❌ Sifariş tapılmadı", "error");
    return;
  }

  if (order.status !== "Qəbul edildi") {
    showToast("🔒 Bu sifariş artıq hazırlanır, silinə bilməz", "warn");
    return;
  }

  showConfirmModal("Bu sifariş silinsin?", () => {
    orders = orders.filter((o) => Number(o.id) !== Number(id));

    persistAll();

    renderOrders();
    renderTracking();
    renderDashboard();

    showToast("🗑️ Sifariş silindi", "success");
  });
}

// Redaktə panelini aç/bağla
function editOrder(orderId) {
  const panel = document.getElementById(`editPanel-${orderId}`);
  if (!panel) return;

  const isOpen = !panel.classList.contains("hidden");

  // Əvvəlcə bütün açıq panelləri bağla
  document.querySelectorAll('[id^="editPanel-"]').forEach((p) => {
    p.classList.add("hidden");
  });

  // Əgər bağlı idisə aç, açıq idisə bağlı qal
  if (!isOpen) {
    panel.classList.remove("hidden");
    // Min vaxtı təyin et
    const order = orders.find((o) => o.id === Number(orderId));
    if (order) {
      const timeInput = document.getElementById(`editPanelTime-${orderId}`);
      if (timeInput) setMinDateTime(`editPanelTime-${orderId}`);
    }
  }
}

// Sifariş məhsulunun sayını dəyiş
function changeOrderItemQty(orderId, itemId, diff) {
  const order = orders.find((o) => o.id === Number(orderId));
  if (!order || order.status !== "Qəbul edildi") return;

  const item = order.items.find((i) => i.itemId === Number(itemId));
  if (!item) return;

  item.quantity += diff;

  // Say 0-a düşərsə məhsulu sil
  if (item.quantity <= 0) {
    order.items = order.items.filter((i) => i.itemId !== Number(itemId));
  }

  // Əgər heç məhsul qalmadısa sifarişi sil
  if (!order.items.length) {
    orders = orders.filter((o) => o.id !== Number(orderId));
    persistAll();
    renderTracking();
    renderOrders();
    renderDashboard();
    showToast("🗑️ Bütün məhsullar silindi, sifariş ləğv edildi.", "info");
    return;
  }

  // Totali yenidən hesabla
  order.total = order.items
    .reduce((sum, i) => sum + i.price * i.quantity, 0)
    .toFixed(2);

  persistAll();

  // Yalnız həmin kartı yenilə (performans üçün)
  rerenderOrderCard(orderId);
}

// Sifarişdən məhsul sil
function removeOrderItem(orderId, itemId) {
  const order = orders.find((o) => o.id === Number(orderId));
  if (!order || order.status !== "Qəbul edildi") return;

  order.items = order.items.filter((i) => i.itemId !== Number(itemId));

  if (!order.items.length) {
    orders = orders.filter((o) => o.id !== Number(orderId));
    persistAll();
    renderTracking();
    renderOrders();
    renderDashboard();
    showToast("🗑️ Bütün məhsullar silindi, sifariş ləğv edildi.", "info");
    return;
  }

  order.total = order.items
    .reduce((sum, i) => sum + i.price * i.quantity, 0)
    .toFixed(2);

  persistAll();
  rerenderOrderCard(orderId);
}

// Sifarişi yenilə (vaxt dəyişikliyi + məhsul dəyişikliklərini saxla)
function updateOrder(orderId) {
  const order = orders.find((o) => o.id === Number(orderId));
  if (!order || order.status !== "Qəbul edildi") return;

  const timeInput = document.getElementById(`editPanelTime-${orderId}`);
  const newTime = timeInput ? timeInput.value : "";

  // Keçmiş vaxt yoxlaması
  if (!isValidFutureTime(newTime)) {
    // Input-u qırmızı vurğula
    if (timeInput) {
      timeInput.classList.add("border-red-500", "ring-1", "ring-red-400");
      setTimeout(() => {
        timeInput.classList.remove("border-red-500", "ring-1", "ring-red-400");
      }, 2000);
    }
    showToast("⛔ Keçmiş vaxt seçmək olmaz.", "warn");
    return;
  }

  order.orderTime = newTime || null;

  persistAll();
  renderTracking();
  renderOrders();
  showToast("✅ Sifariş yeniləndi.", "success");
}

// Yalnız bir sifariş kartını yenidən render et (bütün listi yeniləmədən)
function rerenderOrderCard(orderId) {
  const order = orders.find((o) => o.id === Number(orderId));
  const cardEl = document.getElementById(`orderCard-${orderId}`);

  if (!order) {
    // Sifariş silinibsə kartı DOM-dan sil
    if (cardEl) cardEl.remove();
    renderDashboard();
    return;
  }

  if (!cardEl) {
    // Kart yoxdursa tam render et
    renderTracking();
    return;
  }

  // Kartı yenilə, redaktə panelini açıq saxla
  const newCard = buildOrderCard(order);
  cardEl.outerHTML = newCard;

  // Yenidən render olandan sonra paneli açıq saxla
  const newPanel = document.getElementById(`editPanel-${orderId}`);
  if (newPanel) newPanel.classList.remove("hidden");

  renderDashboard();
}

// Tək sifariş kartının HTML-ini qaytar
function buildOrderCard(order) {
  const editable = order.status === "Qəbul edildi";

  const orderTimeDisplay = order.orderTime
    ? `<p class="text-slate-500 text-sm">🕐 Sifariş vaxtı: ${order.orderTime}</p>`
    : `<p class="text-slate-400 text-sm italic">🕐 Sifariş vaxtı seçilməyib</p>`;

  // Redaktə düyməsi yalnız "Qəbul edildi"də görünür
  const actionBlock = editable
    ? `
      <div class="mt-3 flex flex-wrap gap-2">
        <button
          onclick="editOrder(${order.id})"
          class="px-4 py-2 rounded-xl bg-orange-500 text-white font-bold text-sm"
        >✏️ Dəyiş</button>
        <button
          onclick="deleteOrder(${order.id})"
          class="px-4 py-2 rounded-xl bg-red-100 text-red-600 font-bold text-sm"
        >🗑️ Sil</button>
      </div>`
    : `<p class="mt-3 text-xs text-slate-400 italic">
        🔒 Status "${order.status}" olduğuna görə dəyişiklik mümkün deyil.
       </p>`;

  // Redaktə paneli — yalnız "Qəbul edildi"də render edilir
  const editPanel = editable
    ? `
      <div id="editPanel-${order.id}" class="hidden mt-4 border-t border-orange-100 pt-4 space-y-3">
        <h5 class="font-extrabold text-slate-700 mb-2">✏️ Sifarişi redaktə et</h5>

        <!-- Məhsul siyahısı -->
        <div class="space-y-2">
          ${order.items
            .map(
              (item) => `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-orange-50 rounded-xl px-4 py-2">
              <div>
                <p class="font-semibold text-slate-800">${item.name}</p>
                <p class="text-sm text-slate-500">${item.price} AZN × ${item.quantity} =
                  <span class="font-bold text-slate-700">
                    ${(item.price * item.quantity).toFixed(2)} AZN
                  </span>
                </p>
              </div>
              <div class="flex items-center gap-2">
                <button
                  onclick="changeOrderItemQty(${order.id}, ${item.itemId}, -1)"
                  class="w-9 h-9 rounded-xl bg-orange-100 font-bold text-lg"
                >−</button>
                <span class="font-bold w-5 text-center">${item.quantity}</span>
                <button
                  onclick="changeOrderItemQty(${order.id}, ${item.itemId}, 1)"
                  class="w-9 h-9 rounded-xl bg-orange-100 font-bold text-lg"
                >+</button>
                <button
                  onclick="removeOrderItem(${order.id}, ${item.itemId})"
                  class="px-3 py-1.5 rounded-xl bg-red-100 text-red-600 font-bold text-sm"
                >Sil</button>
              </div>
            </div>
          `
            )
            .join("")}
        </div>

        <!-- Vaxt dəyişikliyi -->
        <div class="flex flex-wrap gap-2 items-end pt-1">
          <div class="flex flex-col gap-1">
            <label class="text-xs font-semibold text-slate-500">Sifariş vaxtı</label>
            <input
              type="datetime-local"
              id="editPanelTime-${order.id}"
              value="${order.orderTime || ""}"
              class="border rounded-xl px-3 py-2 text-sm transition"
              onfocus="setMinDateTime('editPanelTime-${order.id}')"
              oninput="setMinDateTime('editPanelTime-${order.id}')"
            />
          </div>
          <button
            onclick="updateOrder(${order.id})"
            class="px-5 py-2 rounded-xl bg-orange-500 text-white font-bold text-sm h-fit"
          >💾 Yadda saxla</button>
        </div>

        <!-- Yenilənmiş cəm -->
        <div class="flex justify-between items-center bg-orange-100 rounded-xl px-4 py-3 mt-2">
          <span class="font-semibold text-slate-700">Yenilənmiş cəm:</span>
          <span class="font-extrabold text-orange-600 text-lg">${order.total} AZN</span>
        </div>
      </div>`
    : "";

  return `
    <div id="orderCard-${order.id}" class="border border-orange-100 rounded-2xl p-4">
      <div class="flex flex-wrap justify-between gap-3 mb-2">
        <h4 class="font-extrabold text-lg">${order.restaurantName}</h4>
        <span class="px-3 py-1 rounded-full bg-orange-100 text-orange-700 font-bold">
          ${order.status}
        </span>
      </div>
      <p class="text-slate-600 mb-1">📅 Yaradılma: ${order.createdAt}</p>
      ${orderTimeDisplay}
      <p class="font-semibold mt-1">Məbləğ: <span class="text-orange-600">${order.total} AZN</span></p>
      ${actionBlock}
      ${editPanel}
    </div>
  `;
}

function updateOrderTime(id) {
  const order = orders.find((o) => o.id === Number(id));
  if (!order) return;

  if (order.status !== "Qəbul edildi") {
    showToast("🔒 Bu sifariş artıq hazırlanır, dəyişdirilə bilməz.", "warn");
    return;
  }

  const input = document.getElementById(`editTime-${id}`);
  if (!input) return;

  // Keçmiş vaxt yoxlaması
  if (!isValidFutureTime(input.value)) {
    showToast("⛔ Keçmiş vaxt seçmək olmaz.", "warn");

    // Input-u vizual olaraq xəta rənginə al
    input.classList.add("border-red-500", "ring-1", "ring-red-400");
    setTimeout(() => {
      input.classList.remove("border-red-500", "ring-1", "ring-red-400");
    }, 2000);

    return;
  }

  order.orderTime = input.value || null;
  persistAll();
  renderTracking();
  showToast("✅ Sifariş vaxtı yeniləndi.", "success");
}

let _confirmCallback = null;

function showConfirmModal(text, onYes) {
  const modal = document.getElementById("confirm-modal");
  const textEl = document.getElementById("confirm-text");
  const yesBtn = document.getElementById("confirm-yes");
  const noBtn = document.getElementById("confirm-no");

  if (!modal || !textEl || !yesBtn || !noBtn) {
    console.log("Confirm elementləri tapılmadı");
    return;
  }

  textEl.textContent = text;

  modal.classList.remove("hidden"); // 🔥 aç
  modal.classList.add("flex");

  _confirmCallback = onYes;

  yesBtn.onclick = () => {
    if (_confirmCallback) _confirmCallback();
    closeConfirmModal();
  };

  noBtn.onclick = closeConfirmModal;
}

function closeConfirmModal() {
  const modal = document.getElementById("confirm-modal");
  if (!modal) return;

  modal.classList.add("hidden");   // 🔥 gizlət
  modal.classList.remove("flex");  // 🔥 göstərməyi söndür

  _confirmCallback = null;
}


let orderConfirmCallback = null;

function showOrderConfirmModal(text, onYes) {
  const modal = document.getElementById("order-confirm-modal");
  const textEl = document.getElementById("order-confirm-text");
  const itemsBox = document.getElementById("order-confirm-items");
  const totalBox = document.getElementById("order-confirm-total");
  const yesBtn = document.getElementById("order-confirm-yes");
  const noBtn = document.getElementById("order-confirm-no");

  if (!modal || !textEl || !itemsBox || !totalBox || !yesBtn || !noBtn) {
    console.log("Order confirm elementləri tapılmadı");
    return;
  }

  textEl.textContent = text;

  itemsBox.innerHTML = cart
    .map(
      (item) => `
        <div class="flex items-center justify-between border-b border-orange-100 pb-2">
          <div>
            <p class="font-semibold text-slate-800">${item.name}</p>
            <p class="text-sm text-slate-500">${item.quantity} ədəd × ${item.price} AZN</p>
          </div>
          <span class="font-bold text-slate-700">
            ${(item.quantity * item.price).toFixed(2)} AZN
          </span>
        </div>
      `
    )
    .join("");

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  totalBox.textContent = `${total.toFixed(2)} AZN`;

  modal.classList.remove("hidden");
  modal.classList.add("flex");

  orderConfirmCallback = onYes;

  yesBtn.onclick = () => {
    if (orderConfirmCallback) orderConfirmCallback();
    closeOrderConfirmModal();
  };

  noBtn.onclick = closeOrderConfirmModal;
}

function closeOrderConfirmModal() {
  const modal = document.getElementById("order-confirm-modal");
  if (!modal) return;

  modal.classList.add("hidden");
  modal.classList.remove("flex");
  orderConfirmCallback = null;
}


function deleteReservation(id) {
  showConfirmModal("Bu rezerv silinsin?", () => {
    reservations = reservations.filter((r) => r.id !== Number(id));
    persistAll();
    renderReservations();
    renderAdminReservations();
    renderDashboard();
    showToast("🗑️ Rezerv silindi.", "info");
  });
}

function calculateOrderTotal(order) {
  order.total = order.items
    .reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0)
    .toFixed(2);
}

function buildOrderCard(order, isAdmin = false) {
  const editable = order.status === "Qəbul edildi";

  const restaurantMenu = menu.filter(
    (item) => Number(item.restaurantId) === Number(order.restaurantId)
  );

  return `
    <div id="orderCard-${order.id}" class="border border-orange-100 rounded-2xl p-4 bg-white">
      <div class="flex flex-wrap justify-between gap-3 mb-3">
        <div>
          <h4 class="font-extrabold text-lg">${order.restaurantName}</h4>
          <p class="text-slate-600">📅 ${order.createdAt}</p>
          <p class="text-slate-500 text-sm">
            🕐 Sifariş vaxtı: ${order.orderTime || "Seçilməyib"}
          </p>
        </div>
        <div class="font-bold text-orange-600">
          ${order.total} AZN
        </div>
      </div>

      <p class="mb-3">
        ${order.items.map((i) => `${i.name} x${i.quantity}`).join(", ")}
      </p>

      <span class="inline-block mb-3 px-4 py-2 rounded-xl bg-orange-100 text-orange-700 font-bold">
        Cari status: ${order.status}
      </span>

      ${
        isAdmin
          ? `
            <div class="flex flex-wrap gap-2 mt-3">
              <button onclick="updateOrderStatus(${order.id}, 'Hazırlanır')" class="px-4 py-2 rounded-xl bg-amber-100 text-amber-700 font-bold">Hazırlanır</button>
              <button onclick="updateOrderStatus(${order.id}, 'Hazırdır')" class="px-4 py-2 rounded-xl bg-green-100 text-green-700 font-bold">Hazırdır</button>
              <button onclick="updateOrderStatus(${order.id}, 'Təhvil verildi')" class="px-4 py-2 rounded-xl bg-blue-100 text-blue-700 font-bold">Təhvil verildi</button>
              <button onclick="deleteOrder(${order.id})" class="px-4 py-2 rounded-xl bg-red-100 text-red-700 font-bold">Sil</button>
            </div>
          `
          : editable
            ? `
              <div class="mt-1 flex flex-wrap gap-2">
                <button
                  onclick="editOrder(${order.id})"
                  class="px-4 py-2 rounded-xl bg-orange-500 text-white font-bold"
                >✏️ Dəyiş</button>
                <button
                  onclick="deleteOrder(${order.id})"
                  class="px-4 py-2 rounded-xl bg-red-500 text-white font-bold"
                >🗑️ Sil</button>
              </div>
            `
            : `
              <p class="text-sm text-slate-400 italic mt-2">
                🔒 Bu statusda sifariş redaktə edilə bilməz.
              </p>
            `
      }

      ${
        editable
          ? `
            <div id="editPanel-${order.id}" class="hidden mt-4 border-t border-orange-100 pt-4 space-y-4">
              <h5 class="font-extrabold text-slate-700">Sifarişi redaktə et</h5>

              <div class="space-y-3">
                ${order.items
                  .map(
                    (item) => `
                      <div class="flex flex-wrap items-center justify-between gap-3 border border-orange-100 rounded-2xl p-3">
                        <div>
                          <p class="font-bold">${item.name}</p>
                          <p class="text-sm text-slate-500">${item.price} AZN x ${item.quantity}</p>
                        </div>
                        <div class="flex items-center gap-2">
                          <button onclick="changeOrderItemQty(${order.id}, ${item.itemId}, -1)" class="w-9 h-9 rounded-xl bg-orange-100 font-bold">-</button>
                          <span class="font-bold">${item.quantity}</span>
                          <button onclick="changeOrderItemQty(${order.id}, ${item.itemId}, 1)" class="w-9 h-9 rounded-xl bg-orange-100 font-bold">+</button>
                          <button onclick="removeOrderItem(${order.id}, ${item.itemId})" class="px-3 py-2 rounded-xl bg-red-100 text-red-600 font-bold">Sil</button>
                        </div>
                      </div>
                    `
                  )
                  .join("")}
              </div>

              <div>
                <label class="block text-sm font-semibold text-slate-600 mb-1">
                  Yeni məhsul əlavə et
                </label>
                <select
                  id="addItemSelect-${order.id}"
                  onchange="addItemToOrder(${order.id}, this.value); this.value=''"
                  class="w-full border rounded-2xl px-4 py-3"
                >
                  <option value="">Məhsul seç</option>
                  ${restaurantMenu
                    .map(
                      (item) => `
                        <option value="${item.id}">
                          ${item.name} - ${getDiscountedPrice(item)} AZN
                        </option>
                      `
                    )
                    .join("")}
                </select>
              </div>

              <div>
                <label class="block text-sm font-semibold text-slate-600 mb-1">
                  Sifariş vaxtını dəyiş
                </label>
                <input
                  id="editOrderTime-${order.id}"
                  type="datetime-local"
                  value="${order.orderTime || ""}"
                  min="${getNowDateTimeLocal()}"
                  class="w-full border rounded-2xl px-4 py-3"
                />
                <p id="editOrderTimeError-${order.id}" class="hidden text-red-500 text-sm font-semibold mt-2">
                  ⛔ Keçmiş vaxt seçmək olmaz.
                </p>
              </div>

              <button
                onclick="updateOrder(${order.id})"
                class="w-full bg-green-500 text-white py-3 rounded-2xl font-bold"
              >
                Yadda saxla
              </button>
            </div>
          `
          : ""
      }
    </div>
  `;
}

function editOrder(orderId) {
  const order = orders.find((o) => Number(o.id) === Number(orderId));
  if (!order) return;

  if (order.status !== "Qəbul edildi") {
    showToast("🔒 Bu sifariş artıq redaktə edilə bilməz.", "warn");
    return;
  }

  document.querySelectorAll('[id^="editPanel-"]').forEach((panel) => {
    if (panel.id !== `editPanel-${orderId}`) {
      panel.classList.add("hidden");
    }
  });

  const panel = document.getElementById(`editPanel-${orderId}`);
  if (!panel) return;

  panel.classList.toggle("hidden");

  const timeInput = document.getElementById(`editOrderTime-${orderId}`);
  if (timeInput) {
    timeInput.min = getNowDateTimeLocal();
  }
}

function changeOrderItemQty(orderId, itemId, diff) {
  const order = orders.find((o) => Number(o.id) === Number(orderId));
  if (!order || order.status !== "Qəbul edildi") {
    showToast("🔒 Bu sifariş redaktə edilə bilməz.", "warn");
    return;
  }

  const item = order.items.find((i) => Number(i.itemId) === Number(itemId));
  if (!item) return;

  item.quantity += diff;

  if (item.quantity <= 0) {
    order.items = order.items.filter((i) => Number(i.itemId) !== Number(itemId));
  }

  if (!order.items.length) {
    showToast("⚠️ Sifarişdə ən azı 1 məhsul qalmalıdır.", "warn");
    return;
  }

  calculateOrderTotal(order);
  persistAll();
  renderOrders();
  renderTracking();

  setTimeout(() => editOrder(orderId), 0);
}

function removeOrderItem(orderId, itemId) {
  const order = orders.find((o) => Number(o.id) === Number(orderId));
  if (!order || order.status !== "Qəbul edildi") {
    showToast("🔒 Bu sifariş redaktə edilə bilməz.", "warn");
    return;
  }

  if (order.items.length === 1) {
    showToast("⚠️ Sifarişdə ən azı 1 məhsul qalmalıdır.", "warn");
    return;
  }

  order.items = order.items.filter((i) => Number(i.itemId) !== Number(itemId));

  calculateOrderTotal(order);
  persistAll();
  renderOrders();
  renderTracking();

  setTimeout(() => editOrder(orderId), 0);
}

function addItemToOrder(orderId, itemId) {
  if (!itemId) return;

  const order = orders.find((o) => Number(o.id) === Number(orderId));
  if (!order || order.status !== "Qəbul edildi") {
    showToast("🔒 Bu sifariş redaktə edilə bilməz.", "warn");
    return;
  }

  const menuItem = menu.find((m) => Number(m.id) === Number(itemId));
  if (!menuItem) return;

  if (Number(menuItem.restaurantId) !== Number(order.restaurantId)) {
    showToast("⚠️ Yalnız həmin restorana aid məhsul əlavə edilə bilər.", "warn");
    return;
  }

  const existing = order.items.find((i) => Number(i.itemId) === Number(itemId));

  if (existing) {
    existing.quantity += 1;
  } else {
    order.items.push({
      id: Date.now(),
      itemId: Number(menuItem.id),
      restaurantId: Number(menuItem.restaurantId),
      name: menuItem.name,
      price: getDiscountedPrice(menuItem),
      quantity: 1,
    });
  }

  calculateOrderTotal(order);
  persistAll();
  renderOrders();
  renderTracking();

  setTimeout(() => editOrder(orderId), 0);
}

function updateOrder(orderId) {
  const order = orders.find((o) => Number(o.id) === Number(orderId));
  if (!order || order.status !== "Qəbul edildi") {
    showToast("🔒 Bu sifariş redaktə edilə bilməz.", "warn");
    return;
  }

  const timeInput = document.getElementById(`editOrderTime-${orderId}`);
  const errorText = document.getElementById(`editOrderTimeError-${orderId}`);
  const newTime = timeInput ? timeInput.value : "";

  if (!isValidFutureTime(newTime)) {
    if (errorText) errorText.classList.remove("hidden");

    if (timeInput) {
      timeInput.classList.add("border-red-500", "ring-1", "ring-red-400");
    }

    showToast("⛔ Keçmiş vaxt seçmək olmaz.", "warn");
    return;
  }

  if (errorText) errorText.classList.add("hidden");

  if (timeInput) {
    timeInput.classList.remove("border-red-500", "ring-1", "ring-red-400");
  }

  order.orderTime = newTime || null;
  calculateOrderTotal(order);

  persistAll();
  renderOrders();
  renderTracking();
  renderDashboard();

  showToast("✅ Sifariş uğurla yeniləndi.", "success");
}