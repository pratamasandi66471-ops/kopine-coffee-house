document.addEventListener("DOMContentLoaded", () => {
  const purchaseBox = document.querySelector(".product-detail-page-purchase-box");

  if (!purchaseBox) {
    return;
  }

  const productId = Number.parseInt(purchaseBox.dataset.productId || "", 10);
  const maxStock = Math.max(0, Number.parseInt(purchaseBox.dataset.stock || "0", 10) || 0);

  const decreaseBtn = purchaseBox.querySelector('[data-action="decrease"]');
  const increaseBtn = purchaseBox.querySelector('[data-action="increase"]');
  const qtyInput = purchaseBox.querySelector(".product-detail-page-qty-input");
  const addCartBtn = purchaseBox.querySelector(".product-detail-page-add-cart-btn");
  const feedback = purchaseBox.querySelector(".product-detail-page-feedback");

  if (!decreaseBtn || !increaseBtn || !qtyInput || !addCartBtn || !feedback) {
    return;
  }

  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute("content") || "";
  const showToast = window.showToast || ((message) => console.warn(message));
  const updateCartBadge = window.updateCartBadge || (() => 0);

  let quantity = maxStock > 0 ? 1 : 0;

  const parseApiResponse = async (response) => {
    try {
      return await response.json();
    } catch (_error) {
      return {};
    }
  };

  const setFeedback = (message, type = "error") => {
    feedback.textContent = message;
    feedback.classList.toggle("is-success", type === "success");
  };

  const updateControls = () => {
    qtyInput.value = String(quantity);

    const minQty = maxStock > 0 ? 1 : 0;

    decreaseBtn.disabled = quantity <= minQty;
    increaseBtn.disabled = quantity >= maxStock || maxStock === 0;
    addCartBtn.disabled = maxStock === 0;

    if (maxStock === 0) {
      setFeedback("Produk ini sedang habis.");
    } else if (!feedback.classList.contains("is-success")) {
      setFeedback("");
    }
  };

  decreaseBtn.addEventListener("click", () => {
    if (maxStock < 1) {
      return;
    }

    quantity = Math.max(1, quantity - 1);
    updateControls();
  });

  increaseBtn.addEventListener("click", () => {
    if (maxStock < 1) {
      return;
    }

    quantity = Math.min(maxStock, quantity + 1);
    updateControls();
  });

  addCartBtn.addEventListener("click", async () => {
    if (!Number.isInteger(productId) || productId < 1) {
      setFeedback("Produk tidak valid. Silakan muat ulang halaman.");
      return;
    }

    if (maxStock < 1) {
      setFeedback("Stok habis. Produk tidak bisa ditambahkan.");
      return;
    }

    addCartBtn.disabled = true;
    const originalContent = addCartBtn.innerHTML;
    addCartBtn.innerHTML = '<i class="bi bi-arrow-repeat"></i><span>Adding...</span>';
    setFeedback("");

    try {
      const response = await fetch("/api/cart/add", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        credentials: "same-origin",
        body: JSON.stringify({
          productId,
          quantity,
        }),
      });

      if (response.status === 401) {
        const loginMessage = "Silakan login terlebih dahulu untuk menambahkan produk ke keranjang.";
        setFeedback(loginMessage);
        showToast(loginMessage, "warning");
        addCartBtn.innerHTML = originalContent;
        updateControls();
        return;
      }

      const result = await parseApiResponse(response);

      if (!response.ok) {
        throw new Error(result.message || "Gagal menambahkan ke keranjang.");
      }

      updateCartBadge(result.data);
      showToast("Produk berhasil ditambahkan ke keranjang", "success");
      setFeedback("Produk berhasil ditambahkan ke keranjang.", "success");
      addCartBtn.innerHTML = '<i class="bi bi-check2"></i><span>Added</span>';

      window.setTimeout(() => {
        addCartBtn.innerHTML = originalContent;
        updateControls();
      }, 1000);
    } catch (error) {
      setFeedback(error.message || "Terjadi kesalahan. Coba lagi.");
      showToast(error.message || "Terjadi kesalahan. Coba lagi.", "error");
      addCartBtn.innerHTML = originalContent;
      updateControls();
    }
  });

  updateControls();
});
