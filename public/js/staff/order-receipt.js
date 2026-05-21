document.addEventListener("DOMContentLoaded", () => {
  const printButton = document.querySelector("[data-print-receipt]");

  if (!printButton) {
    return;
  }

  printButton.addEventListener("click", () => {
    window.print();
  });
});
