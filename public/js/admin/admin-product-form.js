document.addEventListener("DOMContentLoaded", () => {
  // ELEMENTS

  const form = document.getElementById("productForm");
  const imageInput = document.getElementById("imageInput");
  const previewImage = document.getElementById("preview");
  const errorContainer = document.getElementById("imageError");
  const DEFAULT_PREVIEW = "/images/placeholder.jpg";
  const originalImage = previewImage?.dataset?.original || DEFAULT_PREVIEW;
  const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
  const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);

  // HELPERS

  const showImageError = (message) => {
    if (!errorContainer) return;

    errorContainer.textContent = message;
    errorContainer.classList.remove("d-none");
  };

  const clearImageError = () => {
    if (!errorContainer) return;

    errorContainer.textContent = "";
    errorContainer.classList.add("d-none");
  };

  const resetPreview = () => {
    if (!previewImage) return;

    previewImage.src = originalImage;
  };

  // IMAGE PREVIEW

  const handleImagePreview = (event) => {
    clearImageError();

    const file = event.target.files?.[0];

    if (!file) {
      resetPreview();
      return;
    }

    // VALIDATE TYPE

    const fileName = String(file.name || "").toLowerCase();
    const extension = fileName.includes(".") ? fileName.slice(fileName.lastIndexOf(".")) : "";

    if (!allowedMimeTypes.has(file.type) || !allowedExtensions.has(extension)) {
      showImageError("Format gambar tidak didukung. Gunakan JPG, PNG, atau WEBP.");

      event.target.value = "";

      resetPreview();

      return;
    }

    // VALIDATE SIZE

    const maxSize = 2 * 1024 * 1024;

    if (file.size > maxSize) {
      showImageError("Ukuran gambar maksimal 2MB.");

      event.target.value = "";

      resetPreview();

      return;
    }

    // CLEAN OLD BLOB

    if (previewImage?.src && previewImage.src.startsWith("blob:")) {
      URL.revokeObjectURL(previewImage.src);
    }

    // SET PREVIEW

    previewImage.src = URL.createObjectURL(file);
  };

  // FORM VALIDATION

  const handleFormValidation = (event) => {
    if (!form.checkValidity()) {
      event.preventDefault();
      event.stopPropagation();
    }

    form.classList.add("was-validated");
  };

  // EVENTS

  imageInput?.addEventListener("change", handleImagePreview);

  form?.addEventListener("submit", handleFormValidation);

  // CLEANUP

  window.addEventListener("beforeunload", () => {
    if (previewImage?.src && previewImage.src.startsWith("blob:")) {
      URL.revokeObjectURL(previewImage.src);
    }
  });

  console.log("[admin-product-form] initialized");
});
