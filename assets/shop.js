// Steal the Beat shop. Products come from data/products.json; cart lives in the browser.
// Paystack: paste the LIVE (or TEST) PUBLIC key below. Never put the secret key here.
const PAYSTACK_PUBLIC_KEY = "";

const DELIVERY = [
  { id: "lagos", label: "Delivery in Lagos", note: "3–5 working days after production", price: 5000, freeOver: 120000 },
  { id: "pickup", label: "Pick up in Lagos", note: "We'll message you on WhatsApp when it's ready", price: 0 },
  { id: "other", label: "Elsewhere in Nigeria or abroad", note: "We'll confirm the shipping cost on WhatsApp before sending", price: null },
];

const app = document.getElementById("app");
let PRODUCTS = [];

const naira = (n) => "₦" + Number(n).toLocaleString("en-NG");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const thumb = (src) => src.replace("assets/products/", "assets/products/thumbs/").replace(/\.(png|jpe?g)$/i, ".jpg");

// Cart storage (falls back to memory if storage is blocked)
let memCart = [];
function getCart() { try { return JSON.parse(localStorage.getItem("stb-cart") || "[]"); } catch (e) { return memCart; } }
function setCart(c) { memCart = c; try { localStorage.setItem("stb-cart", JSON.stringify(c)); } catch (e) {} updateCount(); }
function updateCount() { const n = getCart().reduce((s, l) => s + l.qty, 0); document.getElementById("cart-count").textContent = n || ""; }
const find = (id) => PRODUCTS.find((p) => p.id === id);
const lineKey = (l) => l.id + "|" + JSON.stringify(l.opts);
function subtotal() { return getCart().reduce((s, l) => { const p = find(l.id); return s + (p ? p.price * l.qty : 0); }, 0); }
function deliveryCost(method, sub) {
  const d = DELIVERY.find((x) => x.id === method);
  if (!d || d.price === null) return null;
  if (d.freeOver && sub >= d.freeOver) return 0;
  return d.price;
}

// Views
function viewGrid() {
  app.innerHTML = `
    <h1>2026 Collection</h1>
    <p class="lede">Handmade in Lagos, made to order. Production takes 5–7 working days.</p>
    <div class="grid">${PRODUCTS.map((p) => `
      <a class="card" href="#/p/${p.id}">
        <div class="ph"><img src="${thumb(p.images[0])}" alt="${esc(p.name)}" loading="lazy">${p.images[1] ? `<img class="alt" src="${thumb(p.images[1])}" alt="" loading="lazy">` : ""}</div>
        <div class="nm">${esc(p.name)}</div>
        <div class="pr">${naira(p.price)}</div>
      </a>`).join("")}
    </div>`;
}

function viewProduct(id) {
  const p = find(id);
  if (!p) return viewGrid();
  const sel = {}; Object.keys(p.options).forEach((k) => (sel[k] = null));
  let qty = 1;
  app.innerHTML = `
    <a class="back" href="#/">← All pieces</a>
    <div class="pdp">
      <div class="gallery">
        <div class="main"><img id="main-img" src="${p.images[0]}" alt="${esc(p.name)}"></div>
        <div class="thumbs">${p.images.map((src, i) => `<button type="button" data-i="${i}" aria-current="${i === 0}"><img src="${thumb(src)}" alt="" loading="lazy"></button>`).join("")}</div>
      </div>
      <div class="info">
        <h1>${esc(p.name)}</h1>
        <div class="price">${naira(p.price)}</div>
        ${Object.entries(p.options).map(([k, vals]) => `
          <div class="opt"><div class="label">${esc(k)}</div>
            <div class="chips" data-opt="${esc(k)}">${vals.map((v) => `<label><input type="radio" name="opt-${esc(k)}" value="${esc(v)}"><span>${esc(v)}</span></label>`).join("")}</div>
          </div>`).join("")}
        <div class="add-row">
          <div class="qty"><button type="button" id="minus" aria-label="Less">−</button><span id="q">1</span><button type="button" id="plus" aria-label="More">+</button></div>
          <button class="btn" id="add" type="button">Add to cart</button>
        </div>
        <p class="toast" id="toast" role="status"></p>
        <p class="desc">${esc(p.desc)}</p>
        <p class="note">Made to order. Production 5–7 working days, then delivery.</p>
      </div>
    </div>`;
  app.querySelectorAll(".thumbs button").forEach((b) => b.addEventListener("click", () => {
    document.getElementById("main-img").src = p.images[b.dataset.i];
    app.querySelectorAll(".thumbs button").forEach((x) => x.setAttribute("aria-current", x === b));
  }));
  app.querySelectorAll(".chips[data-opt] input").forEach((inp) => inp.addEventListener("change", () => { sel[inp.closest(".chips").dataset.opt] = inp.value; }));
  document.getElementById("minus").onclick = () => { qty = Math.max(1, qty - 1); document.getElementById("q").textContent = qty; };
  document.getElementById("plus").onclick = () => { qty = Math.min(20, qty + 1); document.getElementById("q").textContent = qty; };
  document.getElementById("add").onclick = () => {
    const toast = document.getElementById("toast");
    const missing = Object.keys(sel).filter((k) => !sel[k]);
    if (missing.length) { toast.textContent = "Choose a " + missing.join(" and ").toLowerCase() + "."; return; }
    const cart = getCart(); const line = { id: p.id, opts: { ...sel }, qty };
    const ex = cart.find((l) => lineKey(l) === lineKey(line));
    if (ex) ex.qty += qty; else cart.push(line);
    setCart(cart);
    toast.innerHTML = `Added. <a href="#/cart">View cart</a>`;
  };
}

function linesHtml(editable) {
  return getCart().map((l, i) => {
    const p = find(l.id); if (!p) return "";
    const v = Object.entries(l.opts).map(([k, val]) => `${esc(k)}: ${esc(val)}`).join(" · ");
    return `<div class="line">
      <img src="${thumb(p.images[0])}" alt="">
      <div><div class="nm">${esc(p.name)}</div>${v ? `<div class="vr">${v}</div>` : ""}
        ${editable ? `<div class="qty"><button type="button" data-dec="${i}">−</button><span>${l.qty}</span><button type="button" data-inc="${i}">+</button></div><br><button class="rm" type="button" data-rm="${i}">Remove</button>` : `<div class="vr">Qty ${l.qty}</div>`}
      </div>
      <div class="right">${naira(p.price * l.qty)}</div>
    </div>`;
  }).join("");
}

function viewCart() {
  const cart = getCart();
  if (!cart.length) { app.innerHTML = `<h1>Cart</h1><p class="empty">Your cart is empty. <a href="#/">See the collection</a>.</p>`; return; }
  const sub = subtotal();
  app.innerHTML = `
    <h1>Cart</h1>
    <div class="lines">${linesHtml(true)}</div>
    <div class="totals">
      <div><span>Subtotal</span><span>${naira(sub)}</span></div>
      <div><span>Delivery</span><span>Chosen at checkout</span></div>
      <p class="note">Free Lagos delivery on orders of ${naira(120000)} or more.</p>
    </div>
    <div class="right"><a class="btn" href="#/checkout">Checkout</a></div>`;
  const edit = (i, fn) => { const c = getCart(); fn(c, i); setCart(c.filter((l) => l.qty > 0)); viewCart(); };
  app.querySelectorAll("[data-inc]").forEach((b) => b.onclick = () => edit(+b.dataset.inc, (c, i) => c[i].qty++));
  app.querySelectorAll("[data-dec]").forEach((b) => b.onclick = () => edit(+b.dataset.dec, (c, i) => c[i].qty--));
  app.querySelectorAll("[data-rm]").forEach((b) => b.onclick = () => edit(+b.dataset.rm, (c, i) => (c[i].qty = 0)));
}

function viewCheckout() {
  if (!getCart().length) return viewCart();
  const sub = subtotal();
  app.innerHTML = `
    <a class="back" href="#/cart">← Back to cart</a>
    <h1>Checkout</h1>
    ${PAYSTACK_PUBLIC_KEY ? "" : `<p class="proto">Prototype: payments aren't connected yet. Paystack will open here once the key is added.</p>`}
    <div class="co">
      <form id="co" novalidate>
        <fieldset><legend>Contact</legend>
          <div class="field"><label for="c-name">Full name</label><input id="c-name" name="name" type="text" autocomplete="name" required></div>
          <div class="field"><label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" required><p class="hint">For your Paystack receipt.</p></div>
          <div class="field"><label for="c-wa">WhatsApp number</label><input id="c-wa" name="whatsapp" type="tel" autocomplete="tel" placeholder="+234 801 234 5678" required><p class="hint">We'll message you about production and delivery.</p></div>
        </fieldset>
        <fieldset><legend>Delivery</legend>
          <div class="radio-list" id="ship">${DELIVERY.map((d, i) => {
            const c = deliveryCost(d.id, sub);
            return `<label><span><input type="radio" name="delivery" value="${d.id}" ${i === 0 ? "checked" : ""}>${esc(d.label)}<br><span class="hint">${esc(d.note)}</span></span><span>${c === null ? "TBC" : c === 0 ? "Free" : naira(c)}</span></label>`;
          }).join("")}</div>
          <div class="field" id="addr-wrap"><label for="c-addr">Delivery address</label><textarea id="c-addr" name="address" autocomplete="street-address"></textarea></div>
          <div class="field"><label for="c-notes">Notes <span class="opt">optional</span></label><input id="c-notes" name="notes" type="text"></div>
        </fieldset>
        <div class="submit-row">
          <button class="btn" type="submit" id="pay">Pay</button>
          <p class="form-msg" id="co-msg" role="status"></p>
        </div>
      </form>
      <aside class="summary">
        <div class="lines" style="border-top:0">${linesHtml(false)}</div>
        <div class="totals" style="max-width:none;margin:16px 0 0">
          <div><span>Subtotal</span><span>${naira(sub)}</span></div>
          <div><span>Delivery</span><span id="t-ship"></span></div>
          <div class="grand"><span>Total</span><span id="t-total"></span></div>
        </div>
      </aside>
    </div>`;
  const form = document.getElementById("co");
  const refresh = () => {
    const m = form.delivery.value; const c = deliveryCost(m, sub);
    document.getElementById("t-ship").textContent = c === null ? "TBC" : c === 0 ? "Free" : naira(c);
    document.getElementById("t-total").textContent = naira(sub + (c || 0)) + (c === null ? " + delivery" : "");
    document.getElementById("addr-wrap").style.display = m === "pickup" ? "none" : "";
    document.getElementById("pay").textContent = "Pay " + naira(sub + (c || 0));
  };
  form.querySelectorAll("input[name=delivery]").forEach((r) => r.addEventListener("change", refresh));
  refresh();
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const msg = document.getElementById("co-msg"); msg.className = "form-msg error";
    const f = Object.fromEntries(new FormData(form));
    if (!f.name) return (msg.textContent = "Add your name.");
    if (!/^\S+@\S+\.\S+$/.test(f.email || "")) return (msg.textContent = "Add a valid email.");
    if ((f.whatsapp || "").replace(/\D/g, "").length < 10) return (msg.textContent = "Add your WhatsApp number with country code.");
    if (f.delivery !== "pickup" && !f.address) return (msg.textContent = "Add a delivery address.");
    const ship = deliveryCost(f.delivery, sub) || 0;
    const total = sub + ship;
    if (!PAYSTACK_PUBLIC_KEY) { msg.className = "form-msg"; msg.textContent = `Prototype: this is where Paystack would open to charge ${naira(total)}.`; return; }
    const items = getCart().map((l) => ({ id: l.id, name: find(l.id).name, opts: l.opts, qty: l.qty, price: find(l.id).price }));
    const popup = new PaystackPop();
    popup.newTransaction({
      key: PAYSTACK_PUBLIC_KEY,
      email: f.email,
      amount: total * 100, // kobo
      currency: "NGN",
      metadata: { name: f.name, whatsapp: f.whatsapp, delivery: f.delivery, address: f.address || "", notes: f.notes || "", items },
      onSuccess: (tx) => { setCart([]); app.innerHTML = `<h1>Thank you.</h1><p class="lede">Payment received (ref ${esc(tx.reference)}). We'll message you on WhatsApp about production and delivery.</p>`; },
      onCancel: () => { msg.textContent = "Payment cancelled. Your cart is still here."; },
    });
  });
}

function route() {
  const h = location.hash.replace(/^#/, "") || "/";
  window.scrollTo(0, 0);
  if (h.startsWith("/p/")) viewProduct(h.slice(3));
  else if (h === "/cart") viewCart();
  else if (h === "/checkout") viewCheckout();
  else viewGrid();
}

fetch("data/products.json")
  .then((r) => r.json())
  .then((d) => { PRODUCTS = d.products.filter((p) => p.available); updateCount(); route(); window.addEventListener("hashchange", route); })
  .catch(() => { app.innerHTML = `<p class="empty">The shop couldn't load. Try again in a moment.</p>`; });
