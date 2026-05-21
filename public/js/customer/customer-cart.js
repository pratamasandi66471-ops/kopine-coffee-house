document.addEventListener("DOMContentLoaded", () => {
  const showToast = window.showToast || ((message) => console.warn(message));
  const showConfirmModal = window.showConfirmModal
    || (async ({ onConfirm } = {}) => {
      if (typeof onConfirm === "function") {
        await onConfirm();
      }
      return true;
    });
  const updateCartBadge = window.updateCartBadge || (() => 0);
  const csrfToken = document
    .querySelector('meta[name="csrf-token"]')
    ?.getAttribute("content");
  const cartRoot = document.querySelector("[data-cart-root]");

  if (!cartRoot) {
    return;
  }

  const itemsContainer = cartRoot.querySelector("[data-cart-items]");
  const emptyState = cartRoot.querySelector("[data-cart-empty-state]");
  const cartActions = cartRoot.querySelector("[data-cart-actions]");
  const clearCartButton = cartRoot.querySelector("[data-clear-cart-btn]");
  const checkoutLink = document.querySelector("[data-cart-checkout-link]");
  const subtotalElement = document.querySelector("[data-cart-summary-subtotal]");
  const taxElement = document.querySelector("[data-cart-summary-tax]");
  const adminElement = document.querySelector("[data-cart-summary-admin]");
  const totalElement = document.querySelector("[data-cart-summary-total]");
  const toastCooldownByItem = new Map();

  const safeShowToast = (message, type = "info", options = {}) => {
    const text = String(message || "").trim();
    if (!text) return;
    showToast(text, type, options);
  };

  const parseApiResponse = async (response) => {
    try {
      return await response.json();
    } catch (_error) {
      return {};
    }
  };

  const formatCurrency = (value) => {
    return `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
  };

  const escapeHtml = (value) => {
    return String(value || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  };

  const normalizeCartItems = (cartData) => {
    const rawItems = Array.isArray(cartData?.items) ? cartData.items : [];

    return rawItems.map((item) => {
      const product = item?.product || {};
      const quantity = Math.max(0, Number(item?.quantity || 0));
      const price = Math.max(0, Number(product.price || 0));

      return {
        id: Number(item?.id || 0),
        name: product.name || "Unknown Product",
        type: "Coffee Menu",
        image: product.imageUrl || "/images/placeholder.jpg",
        quantity,
        price,
        total: price * quantity,
      };
    }).filter((item) => item.id > 0);
  };

  const getCartSummary = (cartData) => {
    const subtotal = Math.max(0, Number(cartData?.subtotal || 0));
    const tax = Math.round(subtotal * 0.11);
    const itemCount = normalizeCartItems(cartData).length;
    const adminFee = itemCount > 0 ? 5000 : 0;
    const total = subtotal + tax + adminFee;

    return { subtotal, tax, adminFee, total, itemCount };
  };

  const setRowBusy = (itemId, isBusy) => {
    cartRoot.querySelectorAll(`[data-item-id="${itemId}"]`).forEach((element) => {
      if (element.matches("button")) {
        element.disabled = isBusy;
      }
    });
  };

  const renderCartFromApi = (cartData) => {
    if (!itemsContainer || !emptyState || !cartActions) {
      return;
    }

    const items = normalizeCartItems(cartData);
    const summary = getCartSummary(cartData);

    if (items.length === 0) {
      itemsContainer.innerHTML = "";
    } else {
      itemsContainer.innerHTML = items.map((item) => `
        <div class="row align-items-center mb-4" data-cart-item-row data-item-id="${item.id}" data-item-price="${item.price}">
          <div class="col-md-2">
            <img src="${escapeHtml(item.image)}" class="img-fluid product-img" alt="${escapeHtml(item.name)}">
          </div>
          <div class="col-md-4">
            <h6>${escapeHtml(item.name)}</h6>
            <small class="text-muted">${escapeHtml(item.type)}</small>
          </div>
          <div class="col-md-3">
            <div class="input-group">
              <button class="btn btn-outline-secondary cart-qty-btn" type="button" data-action="decrease" data-item-id="${item.id}" data-current-qty="${item.quantity}">-</button>
              <input type="text" class="form-control text-center" data-item-qty-display value="${item.quantity}" readonly>
              <button class="btn btn-outline-secondary cart-qty-btn" type="button" data-action="increase" data-item-id="${item.id}" data-current-qty="${item.quantity}">+</button>
            </div>
          </div>
          <div class="col-md-2">
            <strong data-item-total>${formatCurrency(item.total)}</strong>
          </div>
          <div class="col-md-1 text-end">
            <button class="btn btn-outline-danger cart-remove-btn" type="button" data-item-id="${item.id}">x</button>
          </div>
        </div>
        <hr>
      `).join("");
    }

    emptyState.classList.toggle("d-none", items.length > 0);
    cartActions.classList.toggle("d-none", items.length === 0);

    if (subtotalElement) subtotalElement.textContent = formatCurrency(summary.subtotal);
    if (taxElement) taxElement.textContent = formatCurrency(summary.tax);
    if (adminElement) adminElement.textContent = formatCurrency(summary.adminFee);
    if (totalElement) totalElement.textContent = formatCurrency(summary.total);

    if (checkoutLink) {
      checkoutLink.classList.toggle("disabled", items.length === 0);
      checkoutLink.setAttribute("aria-disabled", items.length === 0 ? "true" : "false");
      checkoutLink.tabIndex = items.length === 0 ? -1 : 0;
    }

    if (clearCartButton) {
      clearCartButton.disabled = items.length === 0;
    }

    updateCartBadge(cartData);
    bindItemActionListeners();
  };

  const updateCartItem = async (itemId, quantity) => {
    const response = await fetch(`/api/cart/item/${itemId}`, {
      method: "PATCH",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({ quantity }),
    });

    const result = await parseApiResponse(response);

    if (!response.ok) {
      throw new Error(result.message || "Gagal update cart.");
    }

    return result;
  };

  const removeCartItem = async (itemId) => {
    const response = await fetch(`/api/cart/item/${itemId}`, {
      method: "DELETE",
      credentials: "same-origin",
      headers: {
        "X-CSRF-Token": csrfToken,
      },
    });

    const result = await parseApiResponse(response);

    if (!response.ok) {
      throw new Error(result.message || "Gagal menghapus item.");
    }

    return result;
  };

  const clearCart = async () => {
    const response = await fetch("/api/cart/clear", {
      method: "DELETE",
      credentials: "same-origin",
      headers: {
        "X-CSRF-Token": csrfToken,
      },
    });

    const result = await parseApiResponse(response);

    if (!response.ok) {
      throw new Error(result.message || "Gagal mengosongkan keranjang.");
    }

    return result;
  };

  const bindItemActionListeners = () => {
    cartRoot.querySelectorAll(".cart-qty-btn").forEach((button) => {
      button.addEventListener("click", async () => {
        const itemId = button.dataset.itemId;
        const action = button.dataset.action;
        const currentQty = Number(button.dataset.currentQty || 1);

        const nextQty = action === "increase" ? currentQty + 1 : currentQty - 1;
        if (nextQty < 1) return;

        try {
          setRowBusy(itemId, true);
          const result = await updateCartItem(itemId, nextQty);
          renderCartFromApi(result.data);

          const now = Date.now();
          const lastShown = toastCooldownByItem.get(itemId) || 0;
          if (now - lastShown >= 1000) {
            safeShowToast("Jumlah item di keranjang diperbarui.", "info", { duration: 1800 });
            toastCooldownByItem.set(itemId, now);
          }
        } catch (error) {
          safeShowToast(error.message || "Gagal update cart.", "error");
          setRowBusy(itemId, false);
        }
      });
    });

    cartRoot.querySelectorAll(".cart-remove-btn").forEach((button) => {
      button.addEventListener("click", async () => {
        const itemId = button.dataset.itemId;

        await showConfirmModal({
          title: "Hapus item?",
          message: "Produk akan dihapus dari keranjang.",
          confirmText: "Hapus",
          cancelText: "Batal",
          variant: "danger",
          onConfirm: async () => {
            try {
              setRowBusy(itemId, true);
              const result = await removeCartItem(itemId);
              renderCartFromApi(result.data);
              safeShowToast("Item berhasil dihapus dari keranjang.", "success");
            } catch (error) {
              setRowBusy(itemId, false);
              throw error;
            }
          },
        });
      });
    });
  };

  bindItemActionListeners();

  clearCartButton?.addEventListener("click", async () => {
    await showConfirmModal({
      title: "Kosongkan keranjang?",
      message: "Semua item di keranjang akan dihapus.",
      confirmText: "Kosongkan",
      cancelText: "Batal",
      variant: "danger",
      onConfirm: async () => {
        const result = await clearCart();
        renderCartFromApi(result.data);
        safeShowToast("Keranjang berhasil dikosongkan.", "success");
      },
    });
  });

  if (checkoutLink) {
    checkoutLink.addEventListener("click", (event) => {
      if (checkoutLink.classList.contains("disabled")) {
        event.preventDefault();
        safeShowToast("Keranjang masih kosong.", "warning", { duration: 1800 });
      }
    });
  }
});
