import { productById } from "../product-data.js";
import { calcCartTotals, clearCart, getCart } from "../cart-store.js";
import { createOrder } from "../order-store.js";
import { syncBadges, toast } from "../app.js";
import { getStoresByCity, getStoreById, getStoreStock, checkCartPickupAvailability, generatePickupCode } from "../store-pickup-data.js";

function money(n) {
  const v = Number(n) || 0;
  return `¥${v.toFixed(0)}`;
}

let currentMethod = "express";
let selectedStoreId = "";
let selectedCity = "上海";

function readPickupParams() {
  const sp = new URLSearchParams(window.location.search);
  const pickup = sp.get("pickup") === "1";
  const storeId = sp.get("storeId");
  const city = sp.get("city");
  if (pickup) {
    currentMethod = "pickup";
    if (city) selectedCity = city;
    if (storeId) selectedStoreId = storeId;
  }
}

function renderCheckout() {
  const wrap = document.querySelector("[data-role='checkout-wrap']");
  if (!wrap) return;

  const res = calcCartTotals((id) => productById(id));
  const hasItems = res.lines.some((x) => x.product);

  if (!hasItems) {
    wrap.innerHTML = `
      <div class="card pad">
        <div class="panel-title">结算</div>
        <div class="notice"><strong>购物车为空：</strong>请先添加商品再结算。</div>
        <div style="margin-top:12px;">
          <a class="btn primary" href="./catalog.html">去挑选商品</a>
          <a class="btn" href="./cart.html">查看购物车</a>
        </div>
      </div>
    `;
    return;
  }

  const lines = res.lines
    .filter((x) => x.product)
    .slice(0, 6)
    .map((x) => `<div class="item"><div>${escapeHTML(x.product.name)} × ${x.qty}</div><div class="tag"><span class="chip">${money(x.total)}</span></div></div>`)
    .join("");

  wrap.innerHTML = `
    <div class="two-col">
      <div class="card pad">
        <div class="panel-title">配送方式</div>
        <div class="delivery-method-tabs" data-role="delivery-method">
          <button class="tab active" type="button" data-method="express">快递配送</button>
          <button class="tab" type="button" data-method="pickup">门店自提</button>
        </div>

        <div data-role="delivery-express">
          <form class="form" data-role="checkout-form">
            <div class="field">
              <label>收货人</label>
              <input name="receiver" placeholder="例如：张三" required />
            </div>
            <div class="field">
              <label>手机号</label>
              <input name="phone" placeholder="例如：13800000000" required />
            </div>
            <div class="field">
              <label>省市区</label>
              <select name="region">
                <option value="上海">上海</option>
                <option value="北京">北京</option>
                <option value="杭州">杭州</option>
                <option value="广州">广州</option>
                <option value="成都">成都</option>
              </select>
            </div>
            <div class="field">
              <label>详细地址</label>
              <textarea name="address" placeholder="街道、门牌号、楼层等" required></textarea>
            </div>

            <div class="notice">
              <strong>支付方式：</strong>本项目为静态演示，不进行真实支付，将直接生成订单并清空购物车。
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button class="btn primary" type="submit">提交订单</button>
              <a class="btn" href="./cart.html">返回购物车</a>
            </div>
          </form>
        </div>

        <div data-role="delivery-pickup" style="display:none;">
          <form class="form" data-role="pickup-form">
            <div class="field">
              <label>取货人</label>
              <input name="receiver" placeholder="例如：张三" required />
            </div>
            <div class="field">
              <label>手机号</label>
              <input name="phone" placeholder="例如：13800000000" required />
            </div>
            <div class="field">
              <label>选择城市</label>
              <select name="city" data-role="pickup-city">
                <option value="上海">上海</option>
                <option value="北京">北京</option>
                <option value="杭州">杭州</option>
                <option value="广州">广州</option>
                <option value="成都">成都</option>
              </select>
            </div>
            <div data-role="pickup-store-list"></div>
            <div data-role="pickup-stock-warning"></div>

            <div class="notice">
              <strong>门店自提说明：</strong>提交后生成取货码，凭码到店取货。免运费，可现场试穿（部分门店）。
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button class="btn primary" type="submit">提交自提订单</button>
              <a class="btn" href="./cart.html">返回购物车</a>
            </div>
          </form>
        </div>
      </div>

      <div class="card pad">
        <div class="panel-title">订单摘要</div>
        <div class="list">${lines}</div>
        <div class="list" style="margin-top:12px;">
          <div class="item"><div>商品小计</div><div class="tag"><span class="chip">${money(res.subtotal)}</span></div></div>
          <div class="item"><div>运费</div><div class="tag"><span class="chip" data-role="shipping-display">${money(res.shipping)}</span></div></div>
          <div class="item"><div>优惠</div><div class="tag"><span class="chip">-${money(res.discount)}</span></div></div>
          <div class="item"><div style="font-weight:900;">应付</div><div class="tag"><span class="chip"><span style="font-weight:900;">${money(res.payable)}</span></span></div></div>
        </div>
        <div data-role="pickup-summary" style="display:none; margin-top:12px;">
          <div class="notice">
            <strong>自提免运费</strong> — 门店取货无需支付运费
          </div>
        </div>
      </div>
    </div>
  `;

  bindMethodToggle(res);
  bindStoreSelector(res);
  bindSubmit(res);
}

function bindMethodToggle(res) {
  const tabs = document.querySelector("[data-role='delivery-method']");
  const expressPanel = document.querySelector("[data-role='delivery-express']");
  const pickupPanel = document.querySelector("[data-role='delivery-pickup']");
  const shippingDisplay = document.querySelector("[data-role='shipping-display']");
  const pickupSummary = document.querySelector("[data-role='pickup-summary']");

  if (!tabs) return;

  function applyMethod() {
    tabs.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.method === currentMethod));
    if (currentMethod === "pickup") {
      if (expressPanel) expressPanel.style.display = "none";
      if (pickupPanel) pickupPanel.style.display = "";
      if (shippingDisplay) shippingDisplay.textContent = "¥0（自提免运费）";
      if (pickupSummary) pickupSummary.style.display = "";
    } else {
      if (expressPanel) expressPanel.style.display = "";
      if (pickupPanel) pickupPanel.style.display = "none";
      if (shippingDisplay) shippingDisplay.textContent = money(res.shipping);
      if (pickupSummary) pickupSummary.style.display = "none";
    }
  }

  applyMethod();

  tabs.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-method]");
    if (!btn) return;
    currentMethod = btn.dataset.method;
    applyMethod();
  });
}

function bindStoreSelector(res) {
  const citySelect = document.querySelector("[data-role='pickup-city']");
  const storeList = document.querySelector("[data-role='pickup-store-list']");
  const warning = document.querySelector("[data-role='pickup-stock-warning']");
  if (!citySelect || !storeList) return;

  const cart = getCart();

  function renderStores(city) {
    selectedCity = city;
    const stores = getStoresByCity(city);
    if (stores.length === 0) {
      storeList.innerHTML = `<div class="notice"><strong>暂无门店</strong>：该城市暂无 Aurora 门店。</div>`;
      return;
    }

    storeList.innerHTML = `
      <div class="field">
        <label>选择门店</label>
        <div class="store-list">
          ${stores
            .map((s) => {
              const avail = checkCartPickupAvailability(cart.items, s.id);
              const hasOOS = avail.unavailable.length > 0;
              const isSelected = selectedStoreId === s.id;
              return `
                <div class="store-item store-item--selectable ${hasOOS ? "store-item--partial" : ""} ${isSelected ? "store-item--selected" : ""}" data-store-id="${s.id}">
                  <div class="store-info">
                    <div class="store-name">${escapeHTML(s.name)}</div>
                    <div class="store-meta">
                      <span>${escapeHTML(s.district)} · ${escapeHTML(s.address)}</span>
                      <span>${s.distance} km</span>
                    </div>
                  </div>
                  <div class="store-badges">
                    ${hasOOS ? `<span class="chip chip--warn">部分缺货</span>` : `<span class="chip chip--ok">全部有货</span>`}
                    ${s.fittingRoom ? `<span class="chip chip--accent">支持试穿</span>` : ""}
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `;

    storeList.querySelectorAll(".store-item--selectable").forEach((el) => {
      el.addEventListener("click", () => {
        storeList.querySelectorAll(".store-item--selectable").forEach((x) => x.classList.remove("store-item--selected"));
        el.classList.add("store-item--selected");
        selectedStoreId = el.dataset.storeId;
        showStockWarning();
      });
    });

    if (selectedStoreId) {
      showStockWarning();
    }
  }

  function showStockWarning() {
    if (!warning || !selectedStoreId) {
      if (warning) warning.innerHTML = "";
      return;
    }
    const avail = checkCartPickupAvailability(cart.items, selectedStoreId);
    if (avail.unavailable.length === 0) {
      warning.innerHTML = "";
      return;
    }

    const names = avail.unavailable
      .map((u) => {
        const p = productById(u.id);
        return p ? `${p.name}（需${u.qty}件，门店仅${u.stock}件）` : u.id;
      })
      .join("、");

    warning.innerHTML = `
      <div class="notice notice--warn">
        <strong>部分商品库存不足：</strong>${escapeHTML(names)}
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:10px;">
          <button class="btn" type="button" data-action="switch-store">换一家门店</button>
          <button class="btn" type="button" data-action="switch-express">改为快递配送</button>
        </div>
      </div>
    `;

    warning.querySelector("[data-action='switch-store']")?.addEventListener("click", () => {
      toast("换店提示", "请从上方选择其他门店查看库存");
    });

    warning.querySelector("[data-action='switch-express']")?.addEventListener("click", () => {
      const expressTab = document.querySelector("[data-method='express']");
      if (expressTab) expressTab.click();
    });
  }

  if (selectedCity) {
    citySelect.value = selectedCity;
  }
  citySelect.addEventListener("change", () => {
    selectedStoreId = "";
    renderStores(citySelect.value);
  });
  renderStores(citySelect.value);
}

function bindSubmit(res) {
  const expressForm = document.querySelector("[data-role='checkout-form']");
  const pickupForm = document.querySelector("[data-role='pickup-form']");

  if (expressForm) {
    expressForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(expressForm);
      const receiver = String(fd.get("receiver") || "").trim();
      const phone = String(fd.get("phone") || "").trim();
      const region = String(fd.get("region") || "").trim();
      const address = String(fd.get("address") || "").trim();

      if (!receiver || !phone || !address) return toast("表单提示", "请完整填写收货信息");
      if (!/^[0-9+\-\s]{7,20}$/.test(phone)) return toast("手机号格式", "请输入正确的手机号/电话");

      const cart = getCart();
      const order = createOrder({
        payable: res.payable,
        receiver,
        phone,
        address: `${region} ${address}`,
        items: cart.items,
        deliveryMethod: "express"
      });

      clearCart();
      syncBadges();
      redirectToOrders(order.id);
    });
  }

  if (pickupForm) {
    pickupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(pickupForm);
      const receiver = String(fd.get("receiver") || "").trim();
      const phone = String(fd.get("phone") || "").trim();

      if (!receiver || !phone) return toast("表单提示", "请填写取货人信息");
      if (!/^[0-9+\-\s]{7,20}$/.test(phone)) return toast("手机号格式", "请输入正确的手机号/电话");
      if (!selectedStoreId) return toast("门店提示", "请选择取货门店");

      const cart = getCart();
      const avail = checkCartPickupAvailability(cart.items, selectedStoreId);
      if (avail.unavailable.length > 0) {
        const names = avail.unavailable
          .map((u) => {
            const p = productById(u.id);
            return p ? `${p.name}（需${u.qty}件，门店仅${u.stock}件）` : u.id;
          })
          .join("、");
        toast("库存不足", `以下商品库存不足：${names}。请换店或改为快递配送。`);
        return;
      }

      const store = getStoreById(selectedStoreId);
      if (!store) return toast("门店提示", "门店信息异常");

      const pickupCode = generatePickupCode();
      const pickupPayable = Math.max(0, res.subtotal - res.discount);

      const order = createOrder({
        payable: pickupPayable,
        receiver,
        phone,
        address: `${store.city} ${store.district} ${store.address}`,
        items: cart.items,
        deliveryMethod: "pickup",
        storeId: selectedStoreId,
        storeName: store.name,
        pickupCode
      });

      clearCart();
      syncBadges();
      redirectToOrders(order.id);
    });
  }
}

function redirectToOrders(orderId) {
  const url = new URL("./orders.html", window.location.href);
  url.searchParams.set("success", "1");
  url.searchParams.set("orderId", orderId);
  window.location.href = url.toString();
}

function escapeHTML(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

readPickupParams();
renderCheckout();
