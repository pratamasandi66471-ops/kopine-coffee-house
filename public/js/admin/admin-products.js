document.querySelectorAll(".btn-edit").forEach((button) => {
  button.addEventListener("click", () => {
    try {
      const product = JSON.parse(button.dataset.product);

      openEdit(product);
    } catch (error) {
      console.error(error);
    }
  });
});

function openEdit(product) {
  document.getElementById("editName").value = product.name;

  document.getElementById("editPrice").value = product.price;
  document.getElementById("editImage").value = product.image;
}
