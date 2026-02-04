/* =======================
   AUTH CHECK
======================= */

const token = localStorage.getItem("accessToken");

if (!token) {
  alert("Not logged in");
  window.location.href = "index.html";
}

/* =======================
   JWT DECODER (GET USER ID)
======================= */

function parseJwt(token) {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

const claims = parseJwt(token);

// ✅ Extract Cognito UserID
const userID = claims?.sub || "GUEST";

/* =======================
   ELEMENTS
======================= */

const RESULTS = document.getElementById("results");
const MSG = document.getElementById("msg");
const Q = document.getElementById("q");

/* =======================
   NAV BUTTONS
======================= */

document.getElementById("btnSearch").onclick = () => loadProducts();

document.getElementById("btnClear").onclick = () => {
  Q.value = "";
  loadProducts();
};

document.getElementById("btnOrders").onclick = () => {
  window.location.href = "orders.html";
};

/* =======================
   GLOBAL STATE
======================= */

let PRODUCTS = [];

/* =======================
   LOAD PRODUCTS
======================= */

loadProducts();

async function loadProducts() {
  RESULTS.innerHTML = "";
  MSG.style.display = "none";

  try {
    const res = await fetch(`${API_BASE_URL}/products`, {
      method: "GET",
      headers: {
        Authorization: token
      }
    });

    const data = await res.json();

    // ✅ Remove DELETED products
    PRODUCTS = data.filter(p => p.status !== "DELETED");

    const term = Q.value.toLowerCase();

    const filtered = PRODUCTS.filter(p =>
      p.productName.toLowerCase().includes(term)
    );

    if (!filtered.length) {
      MSG.textContent = "No products found.";
      MSG.style.display = "block";
      return;
    }

    filtered.forEach(p => RESULTS.appendChild(renderCard(p)));

  } catch (err) {
    alert("Failed to load products");
    console.error(err);
  }
}

/* =======================
   PRODUCT CARD UI
======================= */

function renderCard(p) {
  const el = document.createElement("div");
  el.className = "card product-card";

  const soldOut = p.stock === 0;

  el.innerHTML = `
    <div class="title">${p.productName}</div>

    <div class="price">Rs. ${fmt(p.price)}</div>
    <div class="stock">Available: ${p.stock} units</div>

    <div class="actions">
      <input 
        type="number"
        min="1"
        max="${p.stock}"
        value="1"
        ${soldOut ? "disabled" : ""}
        id="qty_${p.productID}"
      />

      <button
        class="btn ${soldOut ? "btn-disabled" : ""}"
        ${soldOut ? "disabled" : ""}
        onclick="placeOrder('${p.productID}')"
      >
        ${soldOut ? "Sold Out" : "Place Order"}
      </button>
    </div>
  `;

  return el;
}

/* =======================
   PLACE ORDER (REAL API)
======================= */

async function placeOrder(productID) {

  const product = PRODUCTS.find(p => p.productID === productID);

  if (!product) {
    alert("Product not found");
    return;
  }

  const qtyInput = document.getElementById(`qty_${productID}`);
  const qty = parseInt(qtyInput.value, 10);

  // ✅ Quantity Validation
  if (isNaN(qty) || qty < 1) {
    alert("Quantity must be at least 1");
    return;
  }

  if (qty > product.stock) {
    alert("Quantity cannot exceed available stock");
    return;
  }

  /* ============================
     ORDER PAYLOAD
  ============================ */

  const orderPayload = {
    userID: userID,
    productID: product.productID,
    quantity: qty
  };

  try {
    /* ============================
       STEP 1: POST ORDER
    ============================ */

    const res = await fetch(`${API_BASE_URL}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token
      },
      body: JSON.stringify(orderPayload)
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText);
    }

    alert("Order placed successfully!");

    /* ============================
       STEP 2: RELOAD PRODUCTS
    ============================ */

    loadProducts();

  } catch (err) {
    alert("Failed to place order");
    console.error("Order Error:", err);
  }
}

/* =======================
   HELPERS
======================= */

function fmt(n) {
  return Number(n || 0).toLocaleString("en-LK");
}
