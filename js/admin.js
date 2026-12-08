const SUPABASE_URL = 'https://hpzghfrnydyrrdzheypb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhwemdoZnJueWR5cnJkemhleXBiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3MzcwNzksImV4cCI6MjExMjMxMzA3OX0.vFIHaqh1iBY-khSqf2RNogz7rUq7UVZmNbaAYp64pXM';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

import { menuItems } from "./data.js";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const ADMIN_SESSION_KEY = "kopi_ceban_admin_active";
let orders = [];
let ordersChannel = null;
const rupiah = value => new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
}).format(value).replace("Rp", "Rp");

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));
}

function isTodayOrder(order, now = new Date()) {
  const createdAt = new Date(order.createdAt);
  return Number.isFinite(createdAt.getTime()) && createdAt.toDateString() === now.toDateString();
}

function fromDatabaseOrder(order) {
  return {
    id: order.id,
    customer: order.customer_name,
    orderType: order.order_type,
    table: order.table_number,
    items: Array.isArray(order.items) ? order.items : [],
    total: Number(order.total_amount) || 0,
    payment: order.payment_method,
    paymentProof: order.payment_proof,
    status: ({
      Menunggu: "Received",
      Diproses: "Preparing",
      Selesai: "Ready"
    })[order.status] || order.status,
    createdAt: order.created_at
  };
}

function toDatabaseStatus(status) {
  return ({
    Preparing: "Diproses",
    Ready: "Selesai"
  })[status] || status;
}

function getLocalTodayRange(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start);
  end.setHours(23, 59, 59, 999);
  return { startISO: start.toISOString(), endISO: end.toISOString() };
}

function getPaymentProofStoragePath(publicUrl) {
  if (!publicUrl) return null;
  const parsedUrl = new URL(publicUrl);
  const projectUrl = new URL(SUPABASE_URL);
  const bucketPath = "/storage/v1/object/public/payment-proofs/";
  if (parsedUrl.origin !== projectUrl.origin || !parsedUrl.pathname.startsWith(bucketPath)) {
    throw new Error("URL bukti pembayaran bukan berasal dari bucket payment-proofs proyek ini.");
  }
  const storagePath = decodeURIComponent(parsedUrl.pathname.slice(bucketPath.length));
  if (!storagePath.startsWith("proofs/") || storagePath.length <= "proofs/".length) {
    throw new Error("Path bukti pembayaran tidak valid untuk dihapus.");
  }
  return storagePath;
}

async function loadOrders() {
  try {
    const { data, error } = await supabaseClient
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    orders = data.map(fromDatabaseOrder);
    renderOrders();
  } catch (error) {
    console.error("Gagal memuat pesanan dari Supabase.", error);
    showToast("Pesanan tidak dapat dimuat. Periksa koneksi Supabase.");
  }
}

function startOrdersRealtime() {
  if (ordersChannel) return;
  ordersChannel = supabaseClient
    .channel("orders-channel")
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "orders"
    }, () => {
      void loadOrders();
    })
    .subscribe(status => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.error(`Subscription realtime pesanan gagal: ${status}.`);
        showToast("Koneksi realtime pesanan terputus.");
      }
    });
}

function stopOrdersRealtime() {
  if (!ordersChannel) return;
  const channel = ordersChannel;
  ordersChannel = null;
  void supabaseClient.removeChannel(channel).then(status => {
    if (status === "error") console.error("Gagal menutup subscription realtime pesanan.");
  }).catch(error => console.error("Gagal menutup subscription realtime pesanan.", error));
}

function openModal(modal) {
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal(modal) {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function updateRecap(orders) {
  const todayOrders = orders.filter(order => isTodayOrder(order));
  const activeOrders = todayOrders.filter(order => ["Received", "Preparing"].includes(order.status));
  const completedOrders = todayOrders.filter(order => order.status === "Ready");
  const settledOrders = todayOrders.filter(order => order.payment === "QRIS" || order.status === "Ready");
  const revenue = settledOrders.reduce((sum, order) => sum + (Number(order.total) || 0), 0);
  const cashTotal = settledOrders
    .filter(order => order.payment === "Cash")
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0);
  const qrisTotal = settledOrders
    .filter(order => order.payment === "QRIS")
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0);

  $("#activeOrdersKpi").textContent = String(activeOrders.length);
  $("#completedOrdersKpi").textContent = String(completedOrders.length);
  $("#todayRevenueKpi").textContent = rupiah(revenue);
  $("#todayCashTotal").textContent = rupiah(cashTotal);
  $("#todayQrisTotal").textContent = rupiah(qrisTotal);

  const sales = new Map(menuItems.map(item => [item.id, { item, quantity: 0, subtotal: 0 }]));
  settledOrders.forEach(order => {
    (order.items || []).forEach(line => {
      const sale = sales.get(line.id);
      const quantity = Number(line.quantity);
      if (!sale || !Number.isFinite(quantity) || quantity <= 0) return;
      const price = Number(line.price);
      sale.quantity += quantity;
      sale.subtotal += (Number.isFinite(price) ? price : sale.item.price) * quantity;
    });
  });
  const topSellers = [...sales.values()]
    .filter(sale => sale.quantity > 0)
    .sort((a, b) => b.quantity - a.quantity || b.subtotal - a.subtotal);
  $("#todayMenuSales").innerHTML = topSellers.length ? topSellers.map(sale => `
    <div class="menu-sale-row">
      <span class="menu-sale-name">${escapeHtml(sale.item.name)}</span>
      <span class="menu-sale-quantity">${sale.quantity} cup${sale.quantity === 1 ? "" : "s"}</span>
      <span class="menu-sale-subtotal">${rupiah(sale.subtotal)}</span>
    </div>
  `).join("") : `<div class="recap-empty">Belum ada menu terjual dari pesanan lunas hari ini.</div>`;

  $("#todayCompletedOrders").innerHTML = completedOrders.length ? `
    <div class="completed-order-head">
      <span>ID Pesanan</span><span>Nama</span><span>Tipe / Meja</span><span>Metode Bayar</span><span>Total</span>
    </div>
    ${completedOrders.map(order => `
      <div class="completed-order-row">
        <span class="completed-order-id" data-label="ID Pesanan">${escapeHtml(order.id)}</span>
        <span class="completed-order-name" data-label="Nama">${escapeHtml(order.customer)}</span>
        <span data-label="Tipe / Meja">${order.orderType === "Dine-In" ? `Table ${escapeHtml(order.table)}` : "TAKEAWAY"}</span>
        <span data-label="Metode Bayar">${order.payment === "QRIS"
          ? (order.paymentProof ? "QRIS · verifikasi bukti" : "Lunas via QRIS (Kasir)")
          : escapeHtml(order.payment)}</span>
        <span class="completed-order-total" data-label="Total">${rupiah(Number(order.total) || 0)}</span>
      </div>
    `).join("")}
  ` : `<div class="recap-empty">Belum ada pesanan selesai hari ini.</div>`;
}

function renderOrders() {
  updateRecap(orders);
  $("#orderBadge").textContent = String(orders.filter(order => order.status !== "Ready").length);
  $("#ordersList").innerHTML = orders.length ? orders.map(order => `
    <article class="order-card">
      <div class="order-card-head">
        <strong>${escapeHtml(order.id)}</strong>
        <span>${escapeHtml(order.status).toUpperCase()}</span>
      </div>
      <div class="order-meta">
        <span>${escapeHtml(order.customer)}</span>
        <span>${order.orderType === "Dine-In" ? `Table ${escapeHtml(order.table)}` : "TAKEAWAY"}</span>
        <span>${order.payment === "QRIS" ? (order.paymentProof ? "QRIS · verifikasi bukti" : "Lunas via QRIS (Kasir)") : "Bayar Cash"}</span>
      </div>
      <div class="order-items">
        ${(order.items || []).map(item => `
          <div class="order-item">
            <div>${Number(item.quantity) || 0}× ${escapeHtml(item.name)}${item.note ? `<small>Note: ${escapeHtml(item.note)}</small>` : ""}</div>
            <span>${rupiah((Number(item.price) || 0) * (Number(item.quantity) || 0))}</span>
          </div>
        `).join("")}
      </div>
      <div class="order-total"><span>Total</span><strong>${rupiah(Number(order.total) || 0)}</strong></div>
      ${order.payment === "QRIS" && order.paymentProof ? `
        <div class="order-proof-actions">
          <button type="button" data-view-payment-proof="${escapeHtml(order.id)}">Lihat Bukti QRIS</button>
        </div>
      ` : ""}
      <div class="order-actions">
        <button type="button" data-process="${escapeHtml(order.id)}" ${order.status !== "Received" ? "disabled" : ""}>Terima & Proses Pesanan</button>
        <button type="button" data-ready="${escapeHtml(order.id)}" ${order.status === "Ready" ? "disabled" : ""}>Konfirmasi Pesanan Selesai</button>
      </div>
    </article>
  `).join("") : `<div class="cart-empty show"><p>No incoming orders.</p></div>`;
}

function setLocked(locked) {
  document.body.classList.toggle("admin-locked", locked);
  $("#adminLoginScreen").hidden = !locked;
  if (locked) {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    $("#adminPin").value = "";
    $("#adminPinError").textContent = "";
    $("#adminPin").focus();
  } else {
    sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
    startOrdersRealtime();
    void loadOrders();
  }
  if (locked) stopOrdersRealtime();
}

function setupEvents() {
  $("#adminPinForm").addEventListener("submit", event => {
    event.preventDefault();
    if ($("#adminPin").value === "23312065") {
      $("#adminPinError").textContent = "";
      setLocked(false);
    } else {
      $("#adminPinError").textContent = "PIN tidak sesuai.";
      $("#adminPin").select();
    }
  });
  $("#lockAdmin").addEventListener("click", () => setLocked(true));

  $("#newTakeawayOrder").addEventListener("click", () => {
    $("#takeawayOrderForm").reset();
    updateTakeawayQrisConfirmation();
    openModal($("#takeawayModal"));
    $("#walkinCustomer").focus();
  });
  $$('input[name="walkinPayment"]').forEach(input =>
    input.addEventListener("change", updateTakeawayQrisConfirmation)
  );
  $$("[data-close-takeaway]").forEach(button => button.addEventListener("click", () => closeModal($("#takeawayModal"))));
  $("#takeawayOrderForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const customer = $("#walkinCustomer").value.trim();
    const item = menuItems.find(menu => menu.id === $("#walkinItem").value);
    const quantity = Number($("#walkinQuantity").value);
    const payment = $('input[name="walkinPayment"]:checked', form)?.value;
    if (!customer || !item || !Number.isInteger(quantity) || quantity < 1 || !payment) {
      showToast("Periksa nama, menu, jumlah, dan metode pembayaran.");
      return;
    }
    if (payment === "QRIS" && !$("#walkinQrisVerified").checked) {
      showToast("Konfirmasi pembayaran QRIS yang sudah diverifikasi kasir.");
      return;
    }

    const newOrder = {
      id: `CEBAN-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      customer_name: customer,
      order_type: "Takeaway",
      table_number: null,
      payment_method: payment,
      payment_proof: null,
      items: [{ id: item.id, name: item.name, quantity, price: item.price, note: "" }],
      total_amount: item.price * quantity,
      status: "Menunggu"
    };
    try {
      const { error } = await supabaseClient.from("orders").insert([newOrder]);
      if (error) throw error;
      await loadOrders();
      closeModal($("#takeawayModal"));
      showToast("Pesanan takeaway ditambahkan.");
    } catch (error) {
      console.error("Gagal menambahkan pesanan takeaway.", error);
      showToast("Pesanan takeaway gagal disimpan.");
    }
  });

  $$(".tab").forEach(tab => tab.addEventListener("click", () => {
    $$(".tab").forEach(button => button.classList.remove("active"));
    $$(".tab-pane").forEach(pane => pane.classList.remove("active"));
    tab.classList.add("active");
    $(`#${tab.dataset.tab}Pane`).classList.add("active");
  }));
  $("#ordersList").addEventListener("click", event => {
    const proofButton = event.target.closest("[data-view-payment-proof]");
    const processButton = event.target.closest("[data-process]");
    const readyButton = event.target.closest("[data-ready]");
    if (proofButton) {
      const order = orders.find(item => item.id === proofButton.dataset.viewPaymentProof);
      let proofUrl;
      try {
        proofUrl = new URL(order?.paymentProof);
      } catch {
        proofUrl = null;
      }
      if (!proofUrl || proofUrl.protocol !== "https:") {
        showToast("Bukti pembayaran QRIS tidak tersedia atau formatnya tidak valid.");
        return;
      }
      $("#paymentProofTitle").textContent = `Bukti Pembayaran · ${order.id}`;
      $("#paymentProofModalImage").src = proofUrl.href;
      openModal($("#paymentProofModal"));
      return;
    }
    if (processButton) void updateOrderStatus(processButton.dataset.process, "Preparing");
    if (readyButton) void updateOrderStatus(readyButton.dataset.ready, "Ready");
  });
  $$("[data-close-payment-proof]").forEach(button => button.addEventListener("click", () => {
    closeModal($("#paymentProofModal"));
    $("#paymentProofModalImage").removeAttribute("src");
  }));
  $("#resetTodayOrders").addEventListener("click", async () => {
    if (!window.confirm("Hapus semua pesanan hari ini beserta bukti pembayaran QRIS? Tindakan ini tidak dapat dibatalkan.")) return;
    const { startISO, endISO } = getLocalTodayRange();
    try {
      const { data: todayOrders, error: selectError } = await supabaseClient
        .from("orders")
        .select("payment_proof")
        .gte("created_at", startISO)
        .lte("created_at", endISO);
      if (selectError) throw selectError;

      const proofPaths = [...new Set(todayOrders
        .map(order => getPaymentProofStoragePath(order.payment_proof))
        .filter(Boolean))];
      if (proofPaths.length) {
        const { error: storageError } = await supabaseClient.storage
          .from("payment-proofs")
          .remove(proofPaths);
        if (storageError) throw storageError;
      }

      const { error: deleteError } = await supabaseClient
        .from("orders")
        .delete()
        .gte("created_at", startISO)
        .lte("created_at", endISO);
      if (deleteError) throw deleteError;
      await loadOrders();
    } catch (error) {
      console.error("Gagal menghapus data pesanan.", error);
      showToast("Data pesanan gagal dihapus.");
    }
  });
}

function updateTakeawayQrisConfirmation() {
  const isQris = $('input[name="walkinPayment"]:checked')?.value === "QRIS";
  const confirmation = $("#walkinQrisConfirmation");
  const checkbox = $("#walkinQrisVerified");
  confirmation.hidden = !isQris;
  checkbox.required = isQris;
  if (!isQris) checkbox.checked = false;
}

async function updateOrderStatus(orderId, status) {
  try {
    const { error } = await supabaseClient
      .from("orders")
      .update({ status: toDatabaseStatus(status) })
      .eq("id", orderId);
    if (error) throw error;
    await loadOrders();
  } catch (error) {
    console.error("Gagal memperbarui status pesanan.", error);
    showToast("Status pesanan gagal diperbarui.");
  }
}

$("#walkinItem").innerHTML = menuItems.map(item =>
  `<option value="${item.id}">${escapeHtml(item.name)} · ${rupiah(item.price)}</option>`
).join("");

setupEvents();
if (sessionStorage.getItem(ADMIN_SESSION_KEY) === "true") {
  setLocked(false);
} else {
  setLocked(true);
}
