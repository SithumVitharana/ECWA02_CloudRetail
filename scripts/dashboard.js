/* ===============================
   AUTH CHECK (ADMIN ONLY)
================================ */

const token = localStorage.getItem("accessToken");

if (!token) {
  alert("Not logged in");
  window.location.href = "index.html";
}

const authHeader = `Bearer ${token}`; // ✅ FIXED

/* ===============================
   DOM ELEMENTS
================================ */

const tbody = document.getElementById("productTbody");

const searchInput = document.getElementById("searchInput");

const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modalTitle");
const modalClose = document.getElementById("modalClose");
const modalCancel = document.getElementById("modalCancel");

const form = document.getElementById("productForm");
const formMode = document.getElementById("formMode");
const productIdEl = document.getElementById("productId");

const fName = document.getElementById("f_name");
const fPrice = document.getElementById("f_price");
const fStock = document.getElementById("f_stock");

/* ===============================
   STATE
================================ */

let PRODUCTS = [];

/* ===============================
   INIT LOAD
================================ */

loadProducts();

/* ===============================
   LOAD PRODUCTS
================================ */

async function loadProducts() {
  try {
    const res = await fetch(`${API_BASE_URL}/products`, {
      method: "GET",
      headers: {
        Authorization: authHeader
      }
    });

    const data = await res.json();

    PRODUCTS = data
      .filter(p => p.status !== "DELETED")
      .map(p => ({
        id: p.productID,
        name: p.productName,
        price: p.price,
        stock: p.stock,
        status: p.status
      }));

    renderProducts(PRODUCTS);

  } catch (err) {
    alert("Failed to load products");
    console.error(err);
  }
}

/* ===============================
   RENDER PRODUCTS
================================ */

function renderProducts(list) {
  tbody.innerHTML = "";

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4">No products found.</td></tr>`;
    return;
  }

  list.forEach(p => {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${p.name}</td>
      <td>Rs. ${p.price}</td>
      <td>${p.stock}</td>
      <td>
        <button class="secondary">Edit</button>
        <button class="primary">Delete</button>
      </td>
    `;

    tr.querySelector(".secondary").onclick = () => openModal("edit", p);
    tr.querySelector(".primary").onclick = () => deleteProduct(p.id);

    tbody.appendChild(tr);
  });
}

/* ===============================
   MODAL CONTROL
================================ */

document.getElementById("addProductBtn").onclick = () => openModal("create");

modalClose.onclick = modalCancel.onclick = closeModal;

function openModal(mode, product = null) {
  formMode.value = mode;

  if (mode === "create") {
    modalTitle.textContent = "Add Product";
    form.reset();
    productIdEl.value = "";
  }

  if (mode === "edit") {
    modalTitle.textContent = "Edit Product";

    productIdEl.value = product.id;
    fName.value = product.name;
    fPrice.value = product.price;
    fStock.value = product.stock;
  }

  modal.classList.remove("hidden");
}

function closeModal() {
  modal.classList.add("hidden");
}

/* ===============================
   SAVE PRODUCT
================================ */

form.onsubmit = async (e) => {
  e.preventDefault();

  try {

    if (formMode.value === "create") {

      const productData = {
        productID: "PRO-" + Date.now(),
        productName: fName.value.trim(),
        price: Number(fPrice.value),
        stock: Number(fStock.value)
      };

      const res = await fetch(`${API_BASE_URL}/products`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader
        },
        body: JSON.stringify(productData)
      });

      if (!res.ok) throw new Error("POST failed");

      alert("Product added successfully!");

    } else {

      const id = productIdEl.value;

      const productData = {
        productName: fName.value.trim(),
        price: Number(fPrice.value),
        stock: Number(fStock.value)
      };

      const res = await fetch(`${API_BASE_URL}/products/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader
        },
        body: JSON.stringify(productData)
      });

      if (!res.ok) throw new Error("PUT failed");

      alert("Product updated successfully!");
    }

    closeModal();
    loadProducts();

  } catch (err) {
    alert("Failed to save product");
    console.error(err);
  }
};

/* ===============================
   DELETE PRODUCT
================================ */

async function deleteProduct(id) {
  if (!confirm("Delete this product?")) return;

  try {
    const res = await fetch(`${API_BASE_URL}/products/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: authHeader
      }
    });

    if (!res.ok) throw new Error("DELETE failed");

    alert("Product deleted successfully!");
    loadProducts();

  } catch (err) {
    alert("Failed to delete product");
    console.error(err);
  }
}

/* ===============================
   SEARCH
================================ */

document.getElementById("searchBtn").onclick = () => {
  const q = searchInput.value.toLowerCase();

  renderProducts(
    PRODUCTS.filter(p => p.name.toLowerCase().includes(q))
  );
};

document.getElementById("clearBtn").onclick = () => {
  searchInput.value = "";
  renderProducts(PRODUCTS);
};
