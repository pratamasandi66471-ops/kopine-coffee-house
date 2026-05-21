document.addEventListener("DOMContentLoaded", () => {
  const dots = document.querySelectorAll(".home-page-dot");
  if (dots.length === 0) {
    return;
  }

  dots.forEach((dot, index) => {
    dot.classList.toggle("is-active", index === 0);
  });
});
