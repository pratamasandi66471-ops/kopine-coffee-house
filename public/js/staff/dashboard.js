(() => {
  const pageRoot = document.querySelector("[data-staff-dashboard]");
  if (!pageRoot) {
    return;
  }

  const dataUrl = pageRoot.getAttribute("data-dashboard-data-url") || "/staff/dashboard/data";
  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute("content") || "";

  const metricNodes = {
    activeOrders: pageRoot.querySelector("[data-metric-active-orders]"),
    paidOrders: pageRoot.querySelector("[data-metric-paid-orders]"),
    processingOrders: pageRoot.querySelector("[data-metric-processing-orders]"),
    readyOrders: pageRoot.querySelector("[data-metric-ready-orders]"),
    completedToday: pageRoot.querySelector("[data-metric-completed-today]"),
  };

  const quickStatNodes = {
    pendingCashPayment: pageRoot.querySelector("[data-stat-pending-cash]"),
    qrisManualWaiting: pageRoot.querySelector("[data-stat-qris-waiting]"),
    ordersReady: pageRoot.querySelector("[data-stat-orders-ready]"),
    avgPrepTimeMinutes: pageRoot.querySelector("[data-stat-avg-prep]"),
  };

  const recentOrdersListNode = pageRoot.querySelector("[data-recent-orders-list]");
  const activeQueueListNode = pageRoot.querySelector("[data-active-queue-list]");
  const lowStockListNode = pageRoot.querySelector("[data-low-stock-list]");
  const lastUpdatedNode = pageRoot.querySelector("[data-dashboard-last-updated]");
  const refreshButton = pageRoot.querySelector("[data-refresh-orders-btn]");

  const parseInitialPayload = () => {
    const payloadNode = document.getElementById("staff-dashboard-json");
    if (!payloadNode) {
      return null;
    }

    try {
      return JSON.parse(payloadNode.textContent || "{}");
    } catch (_error) {
      return null;
    }
  };

  const escapeHtml = (value) => {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  const formatNumber = (value) => Number(value || 0).toLocaleString("id-ID");

  const formatCurrency = (value) => `Rp ${formatNumber(value)}`;

  const formatTime = (value) => {
    if (!value) {
      return "-";
    }

    const orderDate = new Date(value);
    const diffMs = Date.now() - orderDate.getTime();
    const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

    if (diffMinutes < 1) {
      return "Baru saja";
    }

    if (diffMinutes < 60) {
      return `${diffMinutes} menit lalu`;
    }

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
      return `${diffHours} jam lalu`;
    }

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} hari lalu`;
  };

  const formatPaymentMethod = (method) => {
    const normalized = String(method || "").toLowerCase();
    if (normalized === "cash") return "Cash";
    if (normalized === "qris_manual") return "QRIS Manual";
    if (normalized === "midtrans") return "Midtrans";
    return "-";
  };

  const getStatusBadgeClass = (status) => {
    const normalized = String(status || "").toLowerCase();
    if (normalized === "paid") return "is-paid";
    if (normalized === "processing") return "is-processing";
    if (normalized === "ready") return "is-ready";
    if (normalized === "completed") return "is-completed";
    if (normalized === "pending") return "is-pending";
    if (normalized === "cancelled") return "is-cancelled";
    return "is-neutral";
  };

  const canProcess = (status) => String(status || "").toLowerCase() === "paid";
  const canReady = (status) => String(status || "").toLowerCase() === "processing";

  const buildActionForm = (orderId, nextStatus, label, buttonClass) => {
    return `
      <form method="POST" action="/staff/orders/${orderId}/status" class="m-0">
        <input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}">
        <input type="hidden" name="status" value="${escapeHtml(nextStatus)}">
        <button type="submit" class="staff-order-btn ${buttonClass}">${escapeHtml(label)}</button>
      </form>
    `;
  };

  const renderRecentOrderItem = (order) => {
    const status = String(order.status || "").toLowerCase();

    return `
      <div class="staff-order-item">
        <div class="staff-order-main">
          <p class="staff-order-invoice">${escapeHtml(order.invoiceCode)}</p>
          <p class="staff-order-customer">${escapeHtml(order.customerName || "Guest")}</p>
          <p class="staff-order-payment">${escapeHtml(formatPaymentMethod(order.paymentMethod))}</p>
        </div>

        <div class="staff-order-meta">
          <span class="staff-status-badge ${getStatusBadgeClass(status)}">${escapeHtml(status)}</span>
          <p class="staff-order-total">${escapeHtml(formatCurrency(order.totalPrice))}</p>
          <p class="staff-order-time" data-order-created-at="${escapeHtml(order.createdAt)}">${escapeHtml(formatTime(order.createdAt))}</p>
        </div>

        <div class="staff-order-actions">
          <a href="/staff/orders/${order.id}" class="staff-order-btn is-view">View</a>
          ${canProcess(status)
            ? buildActionForm(order.id, "processing", "Process", "is-process")
            : '<button type="button" class="staff-order-btn is-process is-disabled" disabled>Process</button>'}
          ${canReady(status)
            ? buildActionForm(order.id, "ready", "Ready", "is-ready")
            : '<button type="button" class="staff-order-btn is-ready is-disabled" disabled>Ready</button>'}
        </div>
      </div>
    `;
  };

  const renderQueueItem = (order) => {
    const status = String(order.status || "").toLowerCase();

    const actionMarkup = canProcess(status)
      ? buildActionForm(order.id, "processing", "Process", "is-process")
      : canReady(status)
        ? buildActionForm(order.id, "ready", "Ready", "is-ready")
        : '<button type="button" class="staff-order-btn is-disabled" disabled>Done</button>';

    return `
      <div class="staff-queue-item status-${escapeHtml(status)}">
        <div class="staff-queue-main">
          <p class="staff-queue-invoice">${escapeHtml(order.invoiceCode)}</p>
          <p class="staff-queue-customer">${escapeHtml(order.customerName || "Guest")}</p>
          <p class="staff-queue-time" data-order-created-at="${escapeHtml(order.createdAt)}">${escapeHtml(formatTime(order.createdAt))}</p>
        </div>

        <div class="staff-queue-meta">
          <span class="staff-status-badge ${getStatusBadgeClass(status)}">${escapeHtml(status)}</span>
          <p class="staff-queue-total">${escapeHtml(formatCurrency(order.totalPrice))}</p>
        </div>

        <div class="staff-queue-actions">
          <a href="/staff/orders/${order.id}" class="staff-order-btn is-view">View</a>
          ${actionMarkup}
        </div>
      </div>
    `;
  };

  const renderLowStockItem = (item) => {
    return `
      <div class="staff-low-stock-item">
        <div>
          <p class="staff-low-stock-name">${escapeHtml(item.name)}</p>
          <p class="staff-low-stock-hint">Perlu restock segera</p>
        </div>
        <span class="staff-low-stock-badge">Stock: ${escapeHtml(formatNumber(item.stock))}</span>
      </div>
    `;
  };

  const updateRelativeTimes = () => {
    pageRoot.querySelectorAll("[data-order-created-at]").forEach((node) => {
      const dateValue = node.getAttribute("data-order-created-at");
      node.textContent = formatTime(dateValue);
    });
  };

  const renderPayload = (payload) => {
    const metrics = payload?.metrics || {};
    const recentOrders = Array.isArray(payload?.recentOrders) ? payload.recentOrders : [];
    const activeQueue = Array.isArray(payload?.activeQueue) ? payload.activeQueue : [];
    const quickStats = payload?.quickStats || {};
    const lowStockItems = Array.isArray(payload?.lowStockItems) ? payload.lowStockItems : [];

    if (metricNodes.activeOrders) metricNodes.activeOrders.textContent = formatNumber(metrics.activeOrders);
    if (metricNodes.paidOrders) metricNodes.paidOrders.textContent = formatNumber(metrics.paidOrders);
    if (metricNodes.processingOrders) metricNodes.processingOrders.textContent = formatNumber(metrics.processingOrders);
    if (metricNodes.readyOrders) metricNodes.readyOrders.textContent = formatNumber(metrics.readyOrders);
    if (metricNodes.completedToday) metricNodes.completedToday.textContent = formatNumber(metrics.completedToday);

    if (quickStatNodes.pendingCashPayment) {
      quickStatNodes.pendingCashPayment.textContent = formatNumber(quickStats.pendingCashPayment);
    }
    if (quickStatNodes.qrisManualWaiting) {
      quickStatNodes.qrisManualWaiting.textContent = formatNumber(quickStats.qrisManualWaiting);
    }
    if (quickStatNodes.ordersReady) {
      quickStatNodes.ordersReady.textContent = formatNumber(quickStats.ordersReady);
    }
    if (quickStatNodes.avgPrepTimeMinutes) {
      quickStatNodes.avgPrepTimeMinutes.textContent = `${formatNumber(quickStats.avgPrepTimeMinutes || 18)} min`;
    }

    if (recentOrdersListNode) {
      recentOrdersListNode.innerHTML = recentOrders.length > 0
        ? recentOrders.map(renderRecentOrderItem).join("")
        : '<p class="staff-empty-state">Belum ada incoming order terbaru.</p>';
    }

    if (activeQueueListNode) {
      activeQueueListNode.innerHTML = activeQueue.length > 0
        ? activeQueue.map(renderQueueItem).join("")
        : '<p class="staff-empty-state">Antrean aktif masih kosong.</p>';
    }

    if (lowStockListNode) {
      lowStockListNode.innerHTML = lowStockItems.length > 0
        ? lowStockItems.map(renderLowStockItem).join("")
        : '<p class="staff-empty-state">Stok aman. Belum ada produk di bawah batas minimum.</p>';
    }

    if (lastUpdatedNode) {
      const lastUpdate = payload?.generatedAt
        ? new Date(payload.generatedAt).toLocaleTimeString("id-ID")
        : new Date().toLocaleTimeString("id-ID");
      lastUpdatedNode.textContent = `Last update: ${lastUpdate}`;
    }

    updateRelativeTimes();
  };

  const fetchDashboardData = async () => {
    const response = await fetch(dataUrl, {
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch dashboard data: ${response.status}`);
    }

    return response.json();
  };

  let isRefreshing = false;

  const refreshDashboard = async () => {
    if (isRefreshing) {
      return;
    }

    isRefreshing = true;

    try {
      const payload = await fetchDashboardData();
      renderPayload(payload);
    } catch (_error) {
      // Keep the current UI state when polling fails.
    } finally {
      isRefreshing = false;
    }
  };

  const initialPayload = parseInitialPayload();
  if (initialPayload) {
    renderPayload(initialPayload);
  } else {
    updateRelativeTimes();
  }

  if (refreshButton) {
    refreshButton.addEventListener("click", () => {
      refreshDashboard();
    });
  }

  setInterval(refreshDashboard, 20000);
  setInterval(updateRelativeTimes, 60000);
})();
