const SUPABASE_URL = 'https://hpzghfrnydyrrdzheypb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhwemdoZnJueWR5cnJkemhleXBiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3MzcwNzksImV4cCI6MjExMjMxMzA3OX0.vFIHaqh1iBY-khSqf2RNogz7rUq7UVZmNbaAYp64pXM';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

import { menuItems, tableNumbers } from "./data.js";
import { getCart, getCartKey, saveCart } from "./store.js";

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const rupiah = value => new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
}).format(value).replace("Rp", "Rp");

const table = normalizeTable(new URLSearchParams(location.search).get("table"));
const state = {
  cart: getCart(table),
  cartKey: table ? getCartKey(table) : null,
  table,
  paymentProof: null,
  paymentProofProcessing: false,
  paymentProofRequest: 0,
  checkoutSubmitting: false,
  pendingOrder: null,
  orderChannel: null
};

function renderMenu() {
  const grid = $("#menuGrid");
  grid.innerHTML = menuItems.map((item, index) => `
    <article class="menu-card" data-menu-id="${item.id}">
      <div class="menu-image">
        <img src="${item.image}" alt="${item.name}" loading="${index < 3 ? "eager" : "lazy"}">
        <span class="menu-number">${String(index + 1).padStart(2, "0")}</span>
      </div>
      <div class="menu-info">
        <div class="menu-name-row">
          <h3>${item.name}</h3>
          <span class="menu-price">${rupiah(item.price)}</span>
        </div>
        <p class="menu-description">${item.description}</p>
        <div class="menu-footer">
          <span class="menu-tag">${item.tag}</span>
          <button class="add-button" type="button" data-add="${item.id}" aria-label="Add ${item.name}" ${state.table ? "" : "disabled"}>+</button>
        </div>
      </div>
    </article>
  `).join("");

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add("visible");
    });
  }, { threshold: .12 });
  $$(".menu-card", grid).forEach(card => observer.observe(card));
}

function normalizeTable(table) {
  return tableNumbers.includes(table) ? table : null;
}

function updateTableBadge() {
  const badge = $("#tableBadge");
  const tableLabel = $("#tableLabel");
  const tableNumber = $("#tableNumber");
  const orderType = $("#checkoutOrderType");
  const tableScanNote = $("#tableScanNote");
  const cartButton = $("#openCart");
  const isDineIn = state.table !== null;

  badge.classList.toggle("takeaway", !isDineIn);
  cartButton.hidden = !isDineIn;
  tableLabel.textContent = isDineIn ? "TABLE" : "CATALOG";
  tableNumber.textContent = isDineIn ? state.table : "";
  tableNumber.hidden = !isDineIn;
  orderType.textContent = isDineIn ? `Dine-In · Table ${state.table}` : "Catalog only";
  tableScanNote.hidden = isDineIn;
  $("#catalogOnlyBanner").hidden = isDineIn;
  $$("[data-add]").forEach(button => { button.disabled = !isDineIn; });

  const parameter = new URL(location.href);
  if (state.table) {
    parameter.searchParams.set("table", state.table);
  } else {
    parameter.searchParams.delete("table");
  }
  history.replaceState({}, "", parameter);
}

function cartTotal(cart = state.cart) {
  return cart.reduce((sum, entry) => {
    const item = menuItems.find(menu => menu.id === entry.id);
    return sum + (item?.price || 0) * entry.quantity;
  }, 0);
}

function cartCount(cart = state.cart) {
  return cart.reduce((sum, entry) => sum + entry.quantity, 0);
}

function addToCart(id) {
  if (!state.table) return;
  const existing = state.cart.find(entry => entry.id === id);
  if (existing) existing.quantity += 1;
  else state.cart.push({ id, quantity: 1, note: "" });
  saveCart(state.cart, state.table);
  renderCart();
  showToast("Added to your order");
}

function flyToCart(id, sourceButton) {
  const item = menuItems.find(menu => menu.id === id);
  const cartButton = $("#openCart");
  if (!item || !cartButton) return;

  const source = sourceButton.getBoundingClientRect();
  const destination = cartButton.getBoundingClientRect();
  const startX = source.left + source.width / 2;
  const startY = source.top + source.height / 2;
  const endX = destination.left + destination.width / 2;
  const endY = destination.top + destination.height / 2;
  const thumbnailSize = 48;
  const thumbnail = document.createElement("img");

  thumbnail.className = "fly-to-cart";
  thumbnail.src = item.image;
  thumbnail.alt = "";
  thumbnail.setAttribute("aria-hidden", "true");
  thumbnail.style.left = `${startX - thumbnailSize / 2}px`;
  thumbnail.style.top = `${startY - thumbnailSize / 2}px`;
  thumbnail.style.setProperty("--fly-x", `${endX - startX}px`);
  thumbnail.style.setProperty("--fly-y", `${endY - startY}px`);
  thumbnail.style.setProperty("--fly-x-85", `${(endX - startX) * 0.85}px`);
  thumbnail.style.setProperty("--fly-y-85", `${(endY - startY) * 0.85}px`);
  thumbnail.addEventListener("animationend", () => thumbnail.remove(), { once: true });

  window.setTimeout(() => {
    if (!cartButton.isConnected) return;
    cartButton.classList.remove("cart-bump");
    void cartButton.offsetWidth;
    cartButton.addEventListener("animationend", event => {
      if (event.animationName === "cartBump") cartButton.classList.remove("cart-bump");
    }, { once: true });
    cartButton.classList.add("cart-bump");
  }, 900);

  document.body.appendChild(thumbnail);
}

function updateCartQuantity(id, delta) {
  if (!state.table) return;
  const entry = state.cart.find(item => item.id === id);
  if (!entry) return;
  entry.quantity += delta;
  if (entry.quantity <= 0) state.cart = state.cart.filter(item => item.id !== id);
  saveCart(state.cart, state.table);
  renderCart();
}

function renderCart() {
  $("#cartCount").textContent = cartCount();
  $("#cartTotal").textContent = rupiah(cartTotal());
  $("#qrisPaymentTotal").textContent = rupiah(cartTotal());
  $("#cartItems").innerHTML = state.cart.map(entry => {
    const item = menuItems.find(menu => menu.id === entry.id);
    if (!item) return "";
    return `
      <div class="cart-item">
        <img src="${item.image}" alt="">
        <div>
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">${rupiah(item.price)}</div>
        </div>
        <div class="quantity">
          <button type="button" data-cart-minus="${item.id}" aria-label="Decrease ${item.name}" ${state.table ? "" : "disabled"}>−</button>
          <span>${entry.quantity}</span>
          <button type="button" data-cart-plus="${item.id}" aria-label="Increase ${item.name}" ${state.table ? "" : "disabled"}>+</button>
        </div>
        <div class="item-note">
          <input type="text" data-cart-note="${item.id}" value="${escapeHtml(entry.note)}" placeholder="Note: less sugar / extra ice" ${state.table ? "" : "disabled"}>
        </div>
      </div>
    `;
  }).join("");
  $("#cartEmpty").classList.toggle("show", state.cart.length === 0);
  updateCheckoutPaymentUI();
}

function updateCheckoutPaymentUI() {
  const isQris = $('input[name="payment"]:checked')?.value === "QRIS";
  const hasProof = Boolean(state.paymentProof);
  const isProcessing = state.paymentProofProcessing || state.checkoutSubmitting;
  const canSubmit = !isProcessing && (!isQris || hasProof);
  $("#qrisPaymentPanel").hidden = !isQris;
  $("#paymentProofUploadArea").hidden = hasProof || isProcessing;
  $("#paymentProofPreview").hidden = !hasProof;
  $("#paymentProofInput").disabled = isProcessing;
  $("#replacePaymentProof").disabled = isProcessing;
  $("#removePaymentProof").disabled = isProcessing;
  $("#qrisProofHint").hidden = !isQris || canSubmit;
  $("#qrisProofHint").textContent = state.checkoutSubmitting
    ? "Pesanan sedang disimpan..."
    : state.paymentProofProcessing
    ? "Bukti pembayaran sedang disiapkan..."
    : "Unggah bukti pembayaran QRIS untuk memunculkan tombol pesan";
  const checkoutButton = $("#checkoutButton");
  checkoutButton.hidden = isQris && !canSubmit && !state.checkoutSubmitting;
  checkoutButton.disabled = !state.cart.length || !state.table || !canSubmit || state.checkoutSubmitting;
  checkoutButton.innerHTML = state.checkoutSubmitting
    ? "Placing order..."
    : 'Place order <span>→</span>';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));
}

function openModal(modal) {
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}
function closeModal(modal) {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function openCart() {
  openModal($("#cartDrawer"));
  $("#openCart").setAttribute("aria-expanded", "true");
}

function closeCart() {
  closeModal($("#cartDrawer"));
  $("#openCart").setAttribute("aria-expanded", "false");
}

function toggleCart() {
  if ($("#cartDrawer").classList.contains("open")) {
    closeCart();
  } else {
    openCart();
  }
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function compressPaymentProof(file) {
  return new Promise((resolve, reject) => {
    const sourceUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(sourceUrl);
      try {
        if (!image.naturalWidth || !image.naturalHeight) {
          reject(new Error("Gambar bukti pembayaran tidak memiliki ukuran yang valid."));
          return;
        }
        const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
        const scale = Math.min(1, 600 / longestSide);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Canvas tidak tersedia untuk memproses gambar."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(sourceUrl);
      reject(new Error("File bukti pembayaran tidak dapat dibaca sebagai gambar."));
    };
    image.src = sourceUrl;
  });
}

async function handlePaymentProofSelection(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("Pilih file gambar untuk bukti pembayaran QRIS.");
    event.target.value = "";
    return;
  }

  const request = ++state.paymentProofRequest;
  state.paymentProofProcessing = true;
  updateCheckoutPaymentUI();
  try {
    const proof = await compressPaymentProof(file);
    if (request !== state.paymentProofRequest) return;
    state.paymentProof = proof;
    $("#paymentProofPreviewImage").src = proof;
  } catch (error) {
    if (request !== state.paymentProofRequest) return;
    console.error("Gagal memproses bukti pembayaran QRIS.", error);
    showToast("Bukti pembayaran tidak dapat diproses. Silakan pilih gambar lain.");
  } finally {
    if (request === state.paymentProofRequest) {
      state.paymentProofProcessing = false;
      updateCheckoutPaymentUI();
    }
  }
}

function clearPaymentProof() {
  state.paymentProofRequest += 1;
  state.paymentProof = null;
  state.paymentProofProcessing = false;
  $("#paymentProofInput").value = "";
  $("#paymentProofPreviewImage").removeAttribute("src");
  updateCheckoutPaymentUI();
}

async function createOrder(payment) {
  if (state.checkoutSubmitting) return;
  if (!state.table) {
    showToast("Scan a table QR code to place a Dine-In order");
    return;
  }
  const customer = $("#customerName").value.trim();
  if (!customer) {
    $("#customerName").focus();
    showToast("Please enter your name");
    return;
  }
  if (!state.cart.length) {
    showToast("Your cart is empty");
    return;
  }
  if (payment === "QRIS" && !state.paymentProof) {
    showToast("Unggah bukti pembayaran QRIS sebelum memesan.");
    updateCheckoutPaymentUI();
    return;
  }

  const orderId = `CEBAN-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const items = state.cart.map(entry => {
    const item = menuItems.find(menu => menu.id === entry.id);
    return { id: entry.id, name: item.name, quantity: entry.quantity, price: item.price, note: entry.note };
  });
  let uploadedProofPath = null;
  let orderSaved = false;
  state.checkoutSubmitting = true;
  updateCheckoutPaymentUI();
  try {
    let paymentProofUrl = null;
    if (payment === "QRIS") {
      const proofBlob = await (await fetch(state.paymentProof)).blob();
      const proofPath = `proofs/${orderId}.jpg`;
      const { error: uploadError } = await supabaseClient.storage
        .from("payment-proofs")
        .upload(proofPath, proofBlob, { contentType: "image/jpeg", upsert: false });
      if (uploadError) throw uploadError;
      uploadedProofPath = proofPath;
      const { data } = supabaseClient.storage.from("payment-proofs").getPublicUrl(proofPath);
      paymentProofUrl = data.publicUrl;
    }

    const order = {
      id: orderId,
      customer_name: customer,
      order_type: "Dine-In",
      table_number: state.table,
      items,
      total_amount: cartTotal(),
      payment_method: payment,
      payment_proof: paymentProofUrl,
      status: "Menunggu"
    };
    const { error: insertError } = await supabaseClient.from("orders").insert([order]);
    if (insertError) throw insertError;
    orderSaved = true;

    state.pendingOrder = {
      id: order.id,
      status: "Received"
    };
    state.cart = [];
    clearPaymentProof();
    $("#checkoutForm").reset();
    saveCart(state.cart, state.table);
    renderCart();
    closeCart();
    showTracker(state.pendingOrder);
    subscribeToOrderStatus(order.id);
  } catch (error) {
    if (uploadedProofPath && !orderSaved) {
      const { error: cleanupError } = await supabaseClient.storage
        .from("payment-proofs")
        .remove([uploadedProofPath]);
      if (cleanupError) console.error("Gagal membersihkan bukti pembayaran yang tidak terpakai.", cleanupError);
    }
    console.error("Gagal menyimpan pesanan ke Supabase.", error);
    showToast("Pesanan gagal disimpan. Periksa koneksi lalu coba lagi.");
  } finally {
    state.checkoutSubmitting = false;
    updateCheckoutPaymentUI();
  }
}

function subscribeToOrderStatus(orderId) {
  if (state.orderChannel) {
    void supabaseClient.removeChannel(state.orderChannel);
  }
  state.orderChannel = supabaseClient
    .channel(`customer-order-${orderId}`)
    .on("postgres_changes", {
      event: "UPDATE",
      schema: "public",
      table: "orders",
      filter: `id=eq.${orderId}`
    }, payload => {
      const status = toDisplayStatus(payload.new.status);
      state.pendingOrder.status = status;
      $("#trackerStatus").textContent = status;
      updateTrackerSteps(status);
    })
    .subscribe();
}

function toDisplayStatus(status) {
  return ({
    Menunggu: "Received",
    Diproses: "Preparing",
    Selesai: "Ready"
  })[status] || status;
}

function showTracker(order) {
  $("#trackerOrderId").textContent = `ORDER ${order.id}`;
  $("#trackerStatus").textContent = order.status;
  updateTrackerSteps(order.status);
  $("#trackerToast").classList.add("open");
  $("#trackerToast").setAttribute("aria-hidden", "false");
  state.pendingOrder = order;
}

function updateTrackerSteps(status) {
  const levels = ["Received", "Preparing", "Ready"];
  const activeIndex = levels.indexOf(status);
  $$(".step").forEach((step, index) => step.classList.toggle("active", index <= activeIndex));
  $$(".track-line").forEach((line, index) => line.classList.toggle("done", index < activeIndex));
  if (state.pendingOrder) $("#trackerStatus").textContent = status;
}

function setupEvents() {
  $("#openCart").addEventListener("click", () => {
    if (state.table) toggleCart();
  });
  $("#backToTop").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  $("#closeCartButton").addEventListener("click", closeCart);
  $(".drawer-backdrop").addEventListener("click", closeCart);
  $$('input[name="payment"]').forEach(input => input.addEventListener("change", event => {
    if (event.target.value === "Cash") clearPaymentProof();
    else updateCheckoutPaymentUI();
  }));
  $("#paymentProofInput").addEventListener("change", handlePaymentProofSelection);
  $("#replacePaymentProof").addEventListener("click", () => $("#paymentProofInput").click());
  $("#removePaymentProof").addEventListener("click", clearPaymentProof);

  $("#menuGrid").addEventListener("click", event => {
    const button = event.target.closest("[data-add]");
    if (button && !button.disabled) {
      flyToCart(button.dataset.add, button);
      addToCart(button.dataset.add);
    }
  });
  $("#cartItems").addEventListener("click", event => {
    const plus = event.target.closest("[data-cart-plus]");
    const minus = event.target.closest("[data-cart-minus]");
    if (plus) updateCartQuantity(plus.dataset.cartPlus, 1);
    if (minus) updateCartQuantity(minus.dataset.cartMinus, -1);
  });
  $("#cartItems").addEventListener("input", event => {
    const noteInput = event.target.closest("[data-cart-note]");
    if (!noteInput) return;
    const entry = state.cart.find(item => item.id === noteInput.dataset.cartNote);
    if (entry) {
      entry.note = noteInput.value;
      saveCart(state.cart, state.table);
    }
  });

  $("#checkoutForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!state.table) {
      showToast("Scan a table QR code to place a Dine-In order");
      return;
    }
    const payment = $('input[name="payment"]:checked').value;
    if (payment === "QRIS") {
      if (!state.paymentProof) {
        showToast("Unggah bukti pembayaran QRIS sebelum memesan.");
        updateCheckoutPaymentUI();
        return;
      }
    }
    await createOrder(payment);
  });

  $("#closeTracker").addEventListener("click", () => {
    $("#trackerToast").classList.remove("open");
    $("#trackerToast").setAttribute("aria-hidden", "true");
  });

  const navbar = $(".navbar");
  const updateNavbar = () => navbar.classList.toggle("scrolled", window.scrollY > 20);
  updateNavbar();
  window.addEventListener("scroll", () => {
    updateNavbar();
    if (window.innerWidth <= 768) {
      $("#heroImage").style.transform = "none";
    } else {
      const shift = Math.min(window.scrollY * .08, 38);
      $("#heroImage").style.transform = `translateY(calc(-4% + ${shift}px))`;
    }
  }, { passive: true });
  window.addEventListener("storage", event => {
    if (state.cartKey && event.key === state.cartKey) {
      state.cart = getCart(state.table);
      renderCart();
    }
  });
  window.addEventListener("oru:cart", event => {
    if (event.detail?.key === state.cartKey) renderCart();
  });
}

renderMenu();
updateTableBadge();
renderCart();
setupEvents();
