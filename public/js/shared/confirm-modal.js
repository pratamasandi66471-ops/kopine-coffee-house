(function () {
  const ROOT_ID = "confirmModalRoot";
  const DEFAULTS = {
    title: "Konfirmasi",
    message: "Apakah Anda yakin ingin melanjutkan?",
    confirmText: "Lanjutkan",
    cancelText: "Batal",
    variant: "default",
  };

  let state = {
    isOpen: false,
    isBusy: false,
    onConfirm: null,
    resolve: null,
    activeTrigger: null,
  };

  const ensureRoot = () => {
    let root = document.getElementById(ROOT_ID);
    if (root) return root;

    root = document.createElement("div");
    root.id = ROOT_ID;
    root.className = "confirm-modal-root";
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = `
      <div class="confirm-modal-backdrop" data-confirm-close="backdrop"></div>
      <div
        class="confirm-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmModalTitle"
        aria-describedby="confirmModalMessage"
      >
        <button type="button" class="confirm-modal-close" data-confirm-close="button" aria-label="Tutup konfirmasi">
          <i class="bi bi-x-lg" aria-hidden="true"></i>
        </button>
        <h2 id="confirmModalTitle" class="confirm-modal-title">Konfirmasi</h2>
        <p id="confirmModalMessage" class="confirm-modal-message">Apakah Anda yakin?</p>
        <div class="confirm-modal-actions">
          <button type="button" class="btn btn-outline-secondary" data-confirm-cancel>Batal</button>
          <button type="button" class="btn confirm-modal-confirm-btn" data-confirm-confirm>Lanjutkan</button>
        </div>
      </div>
    `;
    document.body.appendChild(root);
    return root;
  };

  const getElements = () => {
    const root = ensureRoot();
    return {
      root,
      dialog: root.querySelector(".confirm-modal-dialog"),
      backdrop: root.querySelector("[data-confirm-close='backdrop']"),
      closeButton: root.querySelector("[data-confirm-close='button']"),
      title: root.querySelector("#confirmModalTitle"),
      message: root.querySelector("#confirmModalMessage"),
      cancelButton: root.querySelector("[data-confirm-cancel]"),
      confirmButton: root.querySelector("[data-confirm-confirm]"),
    };
  };

  const showErrorToast = (error) => {
    const message = String(error?.message || "Terjadi kesalahan. Silakan coba lagi.");
    if (typeof window.showToast === "function") {
      window.showToast(message, "error");
      return;
    }

    console.warn(message);
  };

  const setBusyState = (isBusy) => {
    const { root, cancelButton, confirmButton } = getElements();
    state.isBusy = isBusy;
    root.classList.toggle("is-busy", isBusy);

    if (cancelButton) cancelButton.disabled = isBusy;
    if (confirmButton) confirmButton.disabled = isBusy;
  };

  const closeModal = (result = false) => {
    const { root } = getElements();
    if (!state.isOpen) return;

    state.isOpen = false;
    setBusyState(false);
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
    document.body.style.removeProperty("overflow");

    if (state.activeTrigger && typeof state.activeTrigger.focus === "function") {
      state.activeTrigger.focus();
    }

    if (typeof state.resolve === "function") {
      state.resolve(result);
    }

    state.resolve = null;
    state.onConfirm = null;
    state.activeTrigger = null;
  };

  const handleKeydown = (event) => {
    if (!state.isOpen) return;
    if (event.key !== "Escape") return;
    if (state.isBusy) return;
    closeModal(false);
  };

  const onConfirmClicked = async () => {
    if (!state.isOpen || state.isBusy) return;

    setBusyState(true);
    const { confirmButton } = getElements();
    const originalContent = confirmButton?.innerHTML || "";

    if (confirmButton) {
      confirmButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Memproses...';
    }

    try {
      if (typeof state.onConfirm === "function") {
        await state.onConfirm();
      }

      closeModal(true);
    } catch (error) {
      showErrorToast(error);
      setBusyState(false);
      if (confirmButton) {
        confirmButton.innerHTML = originalContent;
      }
    }
  };

  const bindEventsOnce = () => {
    const elements = getElements();
    if (elements.root.dataset.bound === "true") return;

    elements.root.dataset.bound = "true";
    elements.dialog?.addEventListener("click", (event) => {
      event.stopPropagation();
    });

    elements.backdrop?.addEventListener("click", () => {
      if (!state.isBusy) closeModal(false);
    });

    elements.closeButton?.addEventListener("click", () => {
      if (!state.isBusy) closeModal(false);
    });

    elements.cancelButton?.addEventListener("click", () => {
      if (!state.isBusy) closeModal(false);
    });

    elements.confirmButton?.addEventListener("click", onConfirmClicked);
    window.addEventListener("keydown", handleKeydown);
  };

  const showConfirmModal = (options = {}) => {
    bindEventsOnce();
    const elements = getElements();
    const config = { ...DEFAULTS, ...options };

    if (state.isOpen) {
      closeModal(false);
    }

    state.isOpen = true;
    state.onConfirm = typeof config.onConfirm === "function" ? config.onConfirm : null;
    state.activeTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    elements.title.textContent = String(config.title || DEFAULTS.title);
    elements.message.textContent = String(config.message || DEFAULTS.message);
    elements.cancelButton.textContent = String(config.cancelText || DEFAULTS.cancelText);
    elements.confirmButton.textContent = String(config.confirmText || DEFAULTS.confirmText);
    elements.confirmButton.classList.toggle("is-danger", String(config.variant || "").toLowerCase() === "danger");

    elements.root.setAttribute("aria-hidden", "false");
    elements.root.classList.add("is-open");
    document.body.style.overflow = "hidden";
    setBusyState(false);

    window.setTimeout(() => {
      if (elements.cancelButton) {
        elements.cancelButton.focus();
      } else {
        elements.confirmButton?.focus();
      }
    }, 0);

    return new Promise((resolve) => {
      state.resolve = resolve;
    });
  };

  window.showConfirmModal = showConfirmModal;
})();
