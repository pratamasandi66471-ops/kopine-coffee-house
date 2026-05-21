document.addEventListener("DOMContentLoaded", () => {
  const searchInput = document.getElementById("menuSearchInput");
  const productCards = document.querySelectorAll("[data-product-card]");
  const shownCount = document.getElementById("menuShownCount");
  const emptyState = document.getElementById("menuEmptyState");

  const csrfToken = document
    .querySelector('meta[name="csrf-token"]')
    ?.getAttribute("content");
  const showToast = window.showToast || ((message) => console.warn(message));
  const updateCartBadge = window.updateCartBadge || (() => 0);

  let searchTimer = null;

  const parseApiResponse = async (response) => {
    try {
      return await response.json();
    } catch (_error) {
      return {};
    }
  };

  const filterProducts = () => {
    const keyword = String(searchInput?.value || "")
      .trim()
      .toLowerCase();
    let visibleCount = 0;

    productCards.forEach((card) => {
      const name = card.dataset.name || "";
      const description = card.dataset.description || "";
      const category = card.dataset.category || "";

      const isMatch =
        !keyword ||
        name.includes(keyword) ||
        description.includes(keyword) ||
        category.includes(keyword);

      const column = card.closest("[data-product-column]") || card;

      column.classList.toggle("d-none", !isMatch);

      if (isMatch) visibleCount += 1;
    });

    if (shownCount) {
      shownCount.textContent = String(visibleCount);
    }

    if (emptyState) {
      emptyState.classList.toggle("d-none", visibleCount > 0);
    }
  };

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      clearTimeout(searchTimer);

      searchTimer = setTimeout(() => {
        filterProducts();
      }, 250);
    });
  }

  document.querySelectorAll(".menu-page-add-cart-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const productId = button.dataset.productId;

      if (!productId) {
        showToast("Produk tidak valid. Coba muat ulang halaman.", "error");
        return;
      }

      const originalContent = button.innerHTML;
      let delayRestore = false;

      try {
        button.disabled = true;
        button.innerHTML = '<i class="bi bi-arrow-repeat"></i> Adding...';

        const response = await fetch("/api/cart/add", {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({
            productId: Number(productId),
            quantity: 1,
          }),
        });

        const result = await parseApiResponse(response);

        if (response.status === 401) {
          showToast("Silakan login terlebih dahulu untuk menambahkan produk ke keranjang.", "warning");
          return;
        }

        if (!response.ok) {
          throw new Error(result.message || "Gagal menambahkan produk.");
        }

        updateCartBadge(result.data);
        showToast("Produk berhasil ditambahkan ke keranjang", "success");
        button.innerHTML = '<i class="bi bi-check2"></i> Added';
        delayRestore = true;
      } catch (error) {
        showToast(error.message || "Gagal menambahkan produk.", "error");
      } finally {
        if (delayRestore) {
          window.setTimeout(() => {
            button.innerHTML = originalContent;
            button.disabled = false;
          }, 900);
        } else {
          button.innerHTML = originalContent;
          button.disabled = false;
        }
      }
    });
  });

  filterProducts();
});
