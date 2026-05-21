document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("checkoutBtn");
  const qrisManualBox = document.querySelector("[data-qris-manual-box]");
  const paymentMethodInputs = document.querySelectorAll('input[name="paymentMethod"]');

  const csrfToken = document
    .querySelector('meta[name="csrf-token"]')
    ?.getAttribute("content")
    || document.getElementById("csrfToken")?.value;
  const showToast = window.showToast || ((message) => console.warn(message));

  const parseApiResponse = async (response) => {
    try {
      return await response.json();
    } catch (_error) {
      return {};
    }
  };

  if (!button) return;

  const updateQrisManualVisibility = () => {
    if (!qrisManualBox) return;

    const selectedPaymentMethod = document.querySelector(
      'input[name="paymentMethod"]:checked',
    )?.value;

    if (selectedPaymentMethod === "qris_manual") {
      qrisManualBox.classList.remove("d-none");
      return;
    }

    qrisManualBox.classList.add("d-none");
  };

  paymentMethodInputs.forEach((input) => {
    input.addEventListener("change", updateQrisManualVisibility);
  });

  updateQrisManualVisibility();

  button.addEventListener("click", async () => {
    const selectedOrderType = document.querySelector(
      'input[name="orderType"]:checked',
    )?.value;

    const paymentMethod = document.querySelector(
      'input[name="paymentMethod"]:checked',
    )?.value;

    if (!selectedOrderType) {
      showToast("Pilih opsi layanan terlebih dahulu.", "warning");
      return;
    }

    if (!paymentMethod) {
      showToast("Pilih metode pembayaran terlebih dahulu.", "warning");
      return;
    }

    const originalContent = button.innerHTML;

    try {
      button.disabled = true;
      button.textContent = "Memproses pesanan...";

      // CREATE ORDER
      const orderResponse = await fetch("/api/orders", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          orderType: selectedOrderType,
        }),
      });

      const orderResult = await parseApiResponse(orderResponse);

      if (!orderResponse.ok) {
        throw new Error(orderResult.message || "Gagal membuat pesanan.");
      }

      const orderId = orderResult.data.id;

      // CREATE PAYMENT
      button.textContent = "Memproses pembayaran...";

      const paymentResponse = await fetch("/api/payments", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          orderId,
          method: paymentMethod,
        }),
      });

      const paymentResult = await parseApiResponse(paymentResponse);

      if (!paymentResponse.ok) {
        throw new Error(paymentResult.message || "Gagal membuat pembayaran.");
      }

      // MIDTRANS FLOW
      if (paymentMethod === "midtrans") {
        const redirectUrl = paymentResult?.data?.gateway?.redirect_url;

        if (!redirectUrl) {
          throw new Error("Midtrans redirect URL tidak tersedia.");
        }

        window.location.href = redirectUrl;
        return;
      }

      // MANUAL PAYMENT FLOW (cash / qris_manual)
      window.location.href = `/order-success?orderId=${orderId}`;
    } catch (error) {
      console.error(error);
      showToast(error.message || "Terjadi kesalahan.", "error");

      button.disabled = false;
      button.innerHTML = originalContent;
    }
  });
});
