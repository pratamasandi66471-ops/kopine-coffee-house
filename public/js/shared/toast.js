(function () {
  const TOAST_CONTAINER_ID = "toastContainer";
  const DEFAULT_DURATION = 3500;
  const HIDE_ANIMATION_MS = 240;
  const VALID_TYPES = new Set(["success", "error", "info", "warning"]);

  const TOAST_META = {
    success: {
      icon: "bi-check-circle-fill",
      title: "Success",
    },
    error: {
      icon: "bi-x-circle-fill",
      title: "Error",
    },
    info: {
      icon: "bi-info-circle-fill",
      title: "Info",
    },
    warning: {
      icon: "bi-exclamation-triangle-fill",
      title: "Warning",
    },
  };

  const normalizeType = (type) => {
    const safeType = String(type || "info").toLowerCase();
    return VALID_TYPES.has(safeType) ? safeType : "info";
  };

  const getToastContainer = () => {
    let container = document.getElementById(TOAST_CONTAINER_ID);

    if (!container) {
      container = document.createElement("div");
      container.id = TOAST_CONTAINER_ID;
      container.className = "toast-container-custom";
      container.setAttribute("aria-live", "polite");
      container.setAttribute("aria-atomic", "true");
      document.body.appendChild(container);
    }

    return container;
  };

  const removeToast = (toastElement) => {
    if (!toastElement || !toastElement.parentElement) {
      return;
    }

    toastElement.classList.remove("is-visible");
    toastElement.classList.add("is-hiding");

    window.setTimeout(() => {
      toastElement.remove();
    }, HIDE_ANIMATION_MS);
  };

  const showToast = (message, type = "info", options = {}) => {
    const safeMessage = String(message || "").trim();

    if (!safeMessage) {
      return null;
    }

    const safeType = normalizeType(type);
    const meta = TOAST_META[safeType];
    const duration = Number(options.duration);
    const autoHideDuration = Number.isFinite(duration) && duration > 0 ? duration : DEFAULT_DURATION;
    const closable = options.closable !== false;

    const toast = document.createElement("div");
    toast.className = `toast-custom toast-${safeType}`;
    toast.setAttribute("role", safeType === "error" ? "alert" : "status");

    const icon = document.createElement("span");
    icon.className = "toast-custom-icon";
    icon.innerHTML = `<i class="bi ${meta.icon}" aria-hidden="true"></i>`;

    const body = document.createElement("div");
    body.className = "toast-custom-body";

    const title = document.createElement("p");
    title.className = "toast-custom-title";
    title.textContent = meta.title;

    const text = document.createElement("p");
    text.className = "toast-custom-message";
    text.textContent = safeMessage;

    body.appendChild(title);
    body.appendChild(text);

    toast.appendChild(icon);
    toast.appendChild(body);

    if (closable) {
      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "toast-custom-close";
      closeButton.setAttribute("aria-label", "Tutup notifikasi");
      closeButton.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i>';
      closeButton.addEventListener("click", () => removeToast(toast));
      toast.appendChild(closeButton);
    }

    getToastContainer().appendChild(toast);

    window.requestAnimationFrame(() => {
      toast.classList.add("is-visible");
    });

    window.setTimeout(() => {
      removeToast(toast);
    }, autoHideDuration);

    return toast;
  };

  const resolveCartCount = (value) => {
    if (typeof value === "number" && Number.isFinite(value)) {
      return Math.max(0, Math.trunc(value));
    }

    if (!value || typeof value !== "object") {
      return null;
    }

    if (typeof value.count === "number" && Number.isFinite(value.count)) {
      return Math.max(0, Math.trunc(value.count));
    }

    if (Array.isArray(value.items)) {
      return value.items.reduce((total, item) => {
        const quantity = Number(item?.quantity || 0);
        if (!Number.isFinite(quantity) || quantity <= 0) {
          return total;
        }
        return total + Math.trunc(quantity);
      }, 0);
    }

    if (value.data) {
      return resolveCartCount(value.data);
    }

    return null;
  };

  const updateCartBadge = (countOrCartData) => {
    const nextCount = resolveCartCount(countOrCartData);
    if (nextCount === null) {
      return 0;
    }

    document.querySelectorAll("[data-cart-badge]").forEach((badge) => {
      badge.textContent = String(nextCount);
      badge.classList.toggle("is-empty", nextCount <= 0);
      badge.setAttribute("aria-hidden", nextCount <= 0 ? "true" : "false");
    });

    return nextCount;
  };

  const showFlashMessages = () => {
    const container = document.getElementById(TOAST_CONTAINER_ID);

    if (!container || !container.dataset) {
      return;
    }

    const flashes = [
      { type: "success", message: container.dataset.successMessage },
      { type: "error", message: container.dataset.errorMessage },
      { type: "warning", message: container.dataset.warningMessage },
      { type: "info", message: container.dataset.infoMessage },
    ];

    flashes.forEach((item, index) => {
      const flashMessage = String(item.message || "").trim();
      if (!flashMessage) {
        return;
      }

      window.setTimeout(() => {
        showToast(flashMessage, item.type);
      }, index * 120);
    });
  };

  window.showToast = showToast;
  window.updateCartBadge = updateCartBadge;

  window.addEventListener("cart:updated", (event) => {
    const payload = event?.detail?.count ?? event?.detail?.cart ?? event?.detail;
    updateCartBadge(payload);
  });

  document.addEventListener("DOMContentLoaded", () => {
    showFlashMessages();

    const firstBadge = document.querySelector("[data-cart-badge]");
    if (firstBadge) {
      const initialCount = Number(firstBadge.textContent || 0);
      updateCartBadge(Number.isFinite(initialCount) ? initialCount : 0);
    }
  });
})();
