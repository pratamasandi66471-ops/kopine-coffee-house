document.addEventListener("DOMContentLoaded", () => {
  const page = document.querySelector("[data-staff-orders-page]");
  if (!page) return;

  const tableBody = page.querySelector("[data-orders-table-body]");
  const tableWrap = page.querySelector("[data-orders-table-wrap]");
  const emptyRow = page.querySelector("[data-empty-row]");
  const lastUpdatedText = page.querySelector("[data-orders-last-updated]");
  const realtimeClock = page.querySelector("[data-realtime-clock]");
  const searchInput = page.querySelector("[data-order-search]");
  const lowStockList = page.querySelector("[data-low-stock-list]");
  const refreshTriggers = page.querySelectorAll("[data-refresh-trigger]");

  if (!tableBody || !tableWrap) return;

  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute("content") || "";
  const currentStatus = page.dataset.currentStatus || "all";
  const statusButtons = page.querySelectorAll("[data-status-filter]");

  const metricNodes = {
    activeOrders: page.querySelector("[data-metric-active-orders]"),
    paidOrders: page.querySelector("[data-metric-paid-orders]"),
    processingOrders: page.querySelector("[data-metric-processing-orders]"),
    readyOrders: page.querySelector("[data-metric-ready-orders]"),
    completedToday: page.querySelector("[data-metric-completed-today]"),
  };

  const widgetNodes = {
    totalOrders: page.querySelector("[data-widget-total-orders]"),
    totalRevenue: page.querySelector("[data-widget-total-revenue]"),
    avgPrep: page.querySelector("[data-widget-avg-prep]"),
    cashWaiting: page.querySelector("[data-widget-cash-waiting]"),
    qrisWaiting: page.querySelector("[data-widget-qris-waiting]"),
  };

  const statusClassMap = {
    pending: "is-pending",
    paid: "is-paid",
    processing: "is-processing",
    ready: "is-ready",
    completed: "is-completed",
    cancelled: "is-cancelled",
  };

  let cachedOrders = [];

  const formatNumber = (value) => Number(value || 0).toLocaleString("id-ID");

  const formatRupiah = (value) => `Rp ${formatNumber(value)}`;

  const escapeHtml = (value) => {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  };

  const paymentMethodLabel = (method) => {
    const normalized = String(method || "").toLowerCase();
    if (normalized === "qris_manual") return "QRIS Manual";
    if (normalized === "midtrans") return "Midtrans";
    if (normalized === "cash") return "Cash";
    return "-";
  };

  const formatRelativeTime = (value) => {
    if (!value) return "-";

    const date = new Date(value);
    const diffMs = Date.now() - date.getTime();
    const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

    if (diffMinutes < 1) return "Baru saja";
    if (diffMinutes < 60) return `${diffMinutes} menit lalu`;

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} hari lalu`;
  };

  const getStatusClass = (status) => {
    return statusClassMap[String(status || "").toLowerCase()] || "is-neutral";
  };

  const canProcess = (status) => String(status || "").toLowerCase() === "paid";
  const canReady = (status) => String(status || "").toLowerCase() === "processing";

  const renderActionButtons = (order) => {
    const detailLink = `<a href="/staff/orders/${encodeURIComponent(order.id)}" class="staff-action-chip is-detail">Detail</a>`;

    const processBtn = canProcess(order.status)
      ? `
        <form method="POST" action="/staff/orders/${encodeURIComponent(order.id)}/status" class="m-0">
          <input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}">
          <input type="hidden" name="status" value="processing">
          <button type="submit" class="staff-action-chip is-process">Process</button>
        </form>
      `
      : '<button type="button" class="staff-action-chip is-process is-disabled" disabled>Process</button>';

    const readyBtn = canReady(order.status)
      ? `
        <form method="POST" action="/staff/orders/${encodeURIComponent(order.id)}/status" class="m-0">
          <input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}">
          <input type="hidden" name="status" value="ready">
          <button type="submit" class="staff-action-chip is-ready">Ready</button>
        </form>
      `
      : '<button type="button" class="staff-action-chip is-ready is-disabled" disabled>Ready</button>';

    return `${detailLink}${processBtn}${readyBtn}`;
  };

  const renderOrderRow = (order) => {
    const statusClass = getStatusClass(order.status);

    return `
      <tr class="staff-order-row" data-order-row data-order-id="${escapeHtml(order.id)}">
        <td><p class="staff-row-primary mb-0">${escapeHtml(order.invoiceCode)}</p></td>
        <td><p class="staff-row-primary mb-0">${escapeHtml(order.customerName || "Guest")}</p></td>
        <td><span class="staff-payment-chip">${escapeHtml(paymentMethodLabel(order.paymentMethod))}</span></td>
        <td class="text-capitalize">${escapeHtml(order.orderType || "-")}</td>
        <td><span class="staff-status-badge ${statusClass}">${escapeHtml(order.status || "-")}</span></td>
        <td>${formatRupiah(order.totalPrice)}</td>
        <td><span data-order-created-at="${escapeHtml(order.createdAt)}">${escapeHtml(formatRelativeTime(order.createdAt))}</span></td>
        <td><div class="staff-table-actions">${renderActionButtons(order)}</div></td>
      </tr>
    `;
  };

  const renderLowStockItems = (items) => {
    if (!lowStockList) return;

    const stockItems = Array.isArray(items) ? items : [];

    if (stockItems.length === 0) {
      lowStockList.innerHTML = '<p class="staff-widget-empty">Stok aman, belum ada item kritis.</p>';
      return;
    }

    lowStockList.innerHTML = stockItems
      .map((item) => {
        return `
          <div class="staff-low-stock-item">
            <div>
              <p class="staff-low-stock-name">${escapeHtml(item.name)}</p>
              <p class="staff-low-stock-hint">Segera restock</p>
            </div>
            <span class="staff-low-stock-badge">${formatNumber(item.stock)}</span>
          </div>
        `;
      })
      .join("");
  };

  const renderOrders = (orders) => {
    const rows = Array.isArray(orders) ? orders : [];
    const existingRows = tableBody.querySelectorAll("[data-order-row]");
    existingRows.forEach((row) => row.remove());

    if (rows.length === 0) {
      if (emptyRow) {
        emptyRow.classList.remove("d-none");
        if (!emptyRow.parentElement) {
          tableBody.insertAdjacentHTML(
            "beforeend",
            '<tr data-empty-row><td colspan="8" class="text-center py-4 text-muted">Belum ada order masuk.</td></tr>',
          );
        }
      } else {
        tableBody.insertAdjacentHTML(
          "beforeend",
          '<tr data-empty-row><td colspan="8" class="text-center py-4 text-muted">Belum ada order masuk.</td></tr>',
        );
      }
      return;
    }

    const localEmpty = tableBody.querySelector("[data-empty-row]");
    if (localEmpty) {
      localEmpty.classList.add("d-none");
    }

    tableBody.insertAdjacentHTML("beforeend", rows.map(renderOrderRow).join(""));
  };

  const filterBySearch = (orders, keyword) => {
    const normalized = String(keyword || "").trim().toLowerCase();
    if (!normalized) return orders;

    return orders.filter((order) => {
      const invoice = String(order.invoiceCode || "").toLowerCase();
      const customer = String(order.customerName || "").toLowerCase();
      return invoice.includes(normalized) || customer.includes(normalized);
    });
  };

  const updateActiveFilter = () => {
    statusButtons.forEach((button) => {
      const status = button.dataset.statusFilter;
      if (status === currentStatus) {
        button.classList.add("active");
      } else {
        button.classList.remove("active");
      }
    });
  };

  const updateMetricAndWidgets = (widgets) => {
    if (!widgets) return;

    const metrics = widgets.metrics || {};
    const paymentStats = widgets.paymentStats || {};
    const todaySummary = widgets.todaySummary || {};

    if (metricNodes.activeOrders) metricNodes.activeOrders.textContent = formatNumber(metrics.activeOrders);
    if (metricNodes.paidOrders) metricNodes.paidOrders.textContent = formatNumber(metrics.paidOrders);
    if (metricNodes.processingOrders) metricNodes.processingOrders.textContent = formatNumber(metrics.processingOrders);
    if (metricNodes.readyOrders) metricNodes.readyOrders.textContent = formatNumber(metrics.readyOrders);
    if (metricNodes.completedToday) metricNodes.completedToday.textContent = formatNumber(metrics.completedToday);

    if (widgetNodes.totalOrders) widgetNodes.totalOrders.textContent = formatNumber(todaySummary.totalOrders);
    if (widgetNodes.totalRevenue) widgetNodes.totalRevenue.textContent = formatRupiah(todaySummary.totalRevenue);
    if (widgetNodes.avgPrep) widgetNodes.avgPrep.textContent = `${formatNumber(todaySummary.avgPrepTimeMinutes || 18)} min`;
    if (widgetNodes.cashWaiting) widgetNodes.cashWaiting.textContent = formatNumber(paymentStats.pendingCashPayment);
    if (widgetNodes.qrisWaiting) widgetNodes.qrisWaiting.textContent = formatNumber(paymentStats.qrisManualWaiting);

    renderLowStockItems(widgets.lowStockItems || []);
  };

  const updateLastUpdatedText = (timestamp) => {
    if (!lastUpdatedText) return;

    const now = timestamp ? new Date(timestamp) : new Date();
    const time = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    lastUpdatedText.textContent = time;
  };

  const updateRealtimeClock = () => {
    if (!realtimeClock) return;

    realtimeClock.textContent = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const updateRelativeTimes = () => {
    page.querySelectorAll("[data-order-created-at]").forEach((node) => {
      node.textContent = formatRelativeTime(node.getAttribute("data-order-created-at"));
    });
  };

  const applyCurrentSearch = () => {
    const keyword = searchInput ? searchInput.value : "";
    const filteredRows = filterBySearch(cachedOrders, keyword);
    renderOrders(filteredRows);
    updateRelativeTimes();
  };

  let isFetching = false;

  const fetchOrders = async () => {
    if (isFetching) return;

    isFetching = true;
    tableWrap.classList.add("is-refreshing");

    try {
      const url = new URL("/staff/orders/data", window.location.origin);
      url.searchParams.set("status", currentStatus);

      const response = await fetch(url.toString(), {
        method: "GET",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Gagal mengambil data orders.");
      }

      const ordersArray = Array.isArray(result)
        ? result
        : Array.isArray(result?.data)
          ? result.data
          : Array.isArray(result?.data?.orders)
            ? result.data.orders
            : [];

      cachedOrders = ordersArray;
      applyCurrentSearch();
      updateMetricAndWidgets(result.widgets || null);
      updateLastUpdatedText(result.generatedAt);
    } catch (error) {
      console.error("Auto refresh orders failed:", error);

      if (typeof window.showToast === "function") {
        window.showToast(error.message || "Gagal memperbarui data orders.", "error");
      }
    } finally {
      isFetching = false;
      tableWrap.classList.remove("is-refreshing");
    }
  };

  updateActiveFilter();
  updateRealtimeClock();

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      applyCurrentSearch();
    });
  }

  refreshTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      fetchOrders();
    });
  });

  fetchOrders();

  setInterval(fetchOrders, 20000);
  setInterval(updateRealtimeClock, 1000);
  setInterval(updateRelativeTimes, 60000);
});
