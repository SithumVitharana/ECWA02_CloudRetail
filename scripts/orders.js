const token = localStorage.getItem("accessToken");

if (!token) {
  alert("Not logged in");
  window.location.href = "index.html";
}

const banner = document.getElementById("banner");
const emptyState = document.getElementById("emptyState");
const ordersWrap = document.getElementById("ordersWrap");
const ordersTable = document.getElementById("ordersTable");

loadOrders();

async function loadOrders() {
  hide(banner);
  hide(emptyState);
  hide(ordersWrap);

  ordersTable.innerHTML = "";

  try {
    const res = await fetch(`${API_BASE_URL}/orders`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message);
    }

    const orders = await res.json();

    if (!orders.length) {
      show(emptyState);
      return;
    }

    orders.forEach(o => ordersTable.appendChild(renderRow(o)));
    show(ordersWrap);

  } catch (err) {
    banner.textContent = "Failed to load orders: " + err.message;
    show(banner);
  }
}

function renderRow(o) {
  const tr = document.createElement("tr");

  tr.innerHTML = `
    <td>${o.orderID}</td>
    <td>${o.productName}</td>
    <td class="center">${o.quantity}</td>
    <td class="right">Rs. ${fmt(o.totalPrice)}</td>
    <td>CONFIRMED</td>
    <td>${new Date(o.placedAt).toLocaleString()}</td>
  `;

  return tr;
}

function fmt(n) {
  return Number(n || 0).toLocaleString("en-LK");
}

function show(el) {
  el.style.display = "";
}

function hide(el) {
  el.style.display = "none";
}
