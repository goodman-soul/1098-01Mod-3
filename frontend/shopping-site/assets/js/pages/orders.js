import { getOrders, saveOrders, updateOrderReview } from "../order-store.js";
import { toast } from "../app.js";

function fmtTime(ts) {
  const d = new Date(Number(ts) || Date.now());
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function money(n) {
  const v = Number(n) || 0;
  return `¥${v.toFixed(0)}`;
}

function readSuccessHint() {
  const sp = new URLSearchParams(window.location.search);
  const ok = sp.get("success") === "1";
  const id = sp.get("orderId");
  if (ok && id) {
    const order = getOrders().find((o) => o.id === id);
    if (order && order.deliveryMethod === "pickup") {
      showPickupSuccessCard(order);
    } else {
      toast("下单成功", id ? `订单号：${id}` : "订单已生成");
    }
  } else if (ok) {
    toast("下单成功", "订单已生成");
  }
}

function showPickupSuccessCard(order) {
  const container = document.querySelector("[data-role='orders-wrap']");
  if (!container) return;

  const card = document.createElement("div");
  card.className = "pickup-success-card";
  card.innerHTML = `
    <div class="pickup-success-icon">✓</div>
    <div class="pickup-success-title">自提订单提交成功</div>
    <div class="pickup-success-subtitle">请凭取货码到店取货</div>
    
    <div class="pickup-code-card">
      <div class="pickup-code-label">取货码</div>
      <div class="pickup-code-large">${escapeHTML(order.pickupCode)}</div>
      <div class="pickup-code-hint">到店后出示此码给店员</div>
    </div>

    <div class="pickup-store-info">
      <div class="pickup-store-name">${escapeHTML(order.storeName)}</div>
      <div class="pickup-store-address">${escapeHTML(order.address)}</div>
      <div class="pickup-store-meta">
        <span>取货人：${escapeHTML(order.receiver)}</span>
        <span>手机：${escapeHTML(order.phone)}</span>
      </div>
    </div>

    <div class="pickup-success-tips">
      <div class="tip-item">
        <span class="tip-icon">⏱</span>
        <span>门店营业时间内均可取货</span>
      </div>
      <div class="tip-item">
        <span class="tip-icon">👕</span>
        <span>支持试穿的门店可现场试穿</span>
      </div>
      <div class="tip-item">
        <span class="tip-icon">📦</span>
        <span>取货后请确认商品完好</span>
      </div>
    </div>
  `;

  container.parentElement.insertBefore(card, container);
  toast("下单成功", `订单号：${order.id}`);
}

function initTabs() {
  const tabs = document.querySelector("[data-role='order-tabs']");
  if (!tabs) return;
  tabs.addEventListener("click", (e) => {
    const b = e.target.closest(".tab");
    if (!b) return;
    tabs.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    renderOrders(b.dataset.status || "all");
  });
}

function renderOrders(status = "all") {
  const wrap = document.querySelector("[data-role='orders-wrap']");
  if (!wrap) return;
  const orders = getOrders();
  const filtered = status === "all" ? orders : orders.filter((o) => o.status === status);

  if (filtered.length === 0) {
    wrap.innerHTML = `<div class="notice"><strong>暂无订单：</strong>请去"结算"页面提交订单（演示）。</div>`;
    return;
  }

  wrap.innerHTML = `
    <table class="table">
      <thead>
        <tr>
          <th>订单号</th>
          <th>配送方式</th>
          <th>创建时间</th>
          <th>状态</th>
          <th>应付</th>
          <th>收货/门店信息</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        ${filtered
          .map(
            (o) => `
            <tr data-id="${escapeHTML(o.id)}">
              <td>${escapeHTML(o.id)}</td>
              <td>
                ${o.deliveryMethod === "pickup" ? `<span class="chip chip--info">门店自提</span>` : `<span class="chip">快递</span>`}
              </td>
              <td>${escapeHTML(fmtTime(o.createdAt))}</td>
              <td><span class="chip">${escapeHTML(o.status)}</span></td>
              <td class="price">${money(o.payable)}</td>
              <td>
                ${o.deliveryMethod === "pickup" && o.pickupCode ? `
                  <div style="font-weight:800;">取货码：<span class="pickup-code">${escapeHTML(o.pickupCode)}</span></div>
                  <div style="color:var(--muted); font-size:13px;">${escapeHTML(o.storeName)}</div>
                  <div style="color:var(--muted-2); font-size:12px;">${escapeHTML(o.address)}</div>
                  ${o.storeReview ? `
                    <div class="store-review-mini" style="margin-top:8px; padding-top:8px; border-top:1px dashed var(--border);">
                      <div style="font-size:12px; color:var(--muted); margin-bottom:4px;">门店服务评价：</div>
                      <div style="color:#f59e0b; font-size:13px;">
                        环境 ${"★".repeat(o.storeReview.environment)}${"☆".repeat(5 - o.storeReview.environment)}
                        服务 ${"★".repeat(o.storeReview.attitude)}${"☆".repeat(5 - o.storeReview.attitude)}
                        效率 ${"★".repeat(o.storeReview.efficiency)}${"☆".repeat(5 - o.storeReview.efficiency)}
                      </div>
                      ${o.storeReview.comment ? `<div style="font-size:12px; color:var(--muted-2); margin-top:4px;">${escapeHTML(o.storeReview.comment)}</div>` : ""}
                    </div>
                  ` : ""}
                ` : `
                  ${escapeHTML(o.receiver)} · ${escapeHTML(o.phone)}<br/><span style="color:rgba(255,255,255,0.62); font-size:13px;">${escapeHTML(o.address)}</span>
                `}
              </td>
              <td>
                ${o.status !== "已完成" ? `<button class="btn" type="button" data-action="finish">标记已完成</button>` : ""}
                <button class="btn danger" type="button" data-action="delete">删除</button>
                ${o.deliveryMethod === "pickup" && o.status === "已完成" && !o.storeReview ? `<button class="btn" type="button" data-action="review-store" style="margin-top:6px;">评价门店</button>` : ""}
                ${o.storeReview ? `<span class="chip chip--ok" style="margin-top:4px;">已评价门店</span>` : ""}
              </td>
            </tr>
          `
          )
          .join("")}
      </tbody>
    </table>
  `;

  wrap.addEventListener("click", onActions, { once: true });
}

function onActions(e) {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const tr = btn.closest("tr");
  const id = tr?.dataset?.id;
  if (!id) return;
  const action = btn.dataset.action;

  const orders = getOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx < 0) return;

  if (action === "finish") {
    orders[idx].status = "已完成";
    saveOrders(orders);
    toast("订单已完成", id);
    renderOrders(document.querySelector("[data-role='order-tabs'] .tab.active")?.dataset?.status || "all");

    if (orders[idx].deliveryMethod === "pickup" && !orders[idx].storeReview) {
      setTimeout(() => showReviewInvitation(id), 600);
    }
  }

  if (action === "delete") {
    const next = orders.filter((o) => o.id !== id);
    saveOrders(next);
    toast("订单已删除", id);
    renderOrders(document.querySelector("[data-role='order-tabs'] .tab.active")?.dataset?.status || "all");
  }

  if (action === "review-store") {
    showReviewModal(id);
  }
}

function showReviewInvitation(orderId) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;

  const existing = document.querySelector("[data-role='review-invite-modal']");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.setAttribute("data-role", "review-invite-modal");
  modal.className = "review-modal-overlay";
  modal.innerHTML = `
    <div class="review-modal review-invite-modal">
      <div class="review-invite-icon">⭐</div>
      <div class="panel-title" style="text-align:center;">邀请您评价门店服务</div>
      <div class="muted" style="text-align:center; margin-bottom:16px;">
        您在 <strong>${escapeHTML(order.storeName)}</strong> 的取货体验如何？<br/>
        您的评价将帮助其他用户了解门店服务质量。
      </div>
      
      <div class="review-invite-dims">
        <div class="invite-dim">
          <div class="invite-dim-icon">🏪</div>
          <div class="invite-dim-label">门店环境</div>
        </div>
        <div class="invite-dim">
          <div class="invite-dim-icon">😊</div>
          <div class="invite-dim-label">服务态度</div>
        </div>
        <div class="invite-dim">
          <div class="invite-dim-icon">⚡</div>
          <div class="invite-dim-label">取货效率</div>
        </div>
      </div>

      <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center; margin-top:16px;">
        <button class="btn primary" type="button" data-action="go-review">去评价</button>
        <button class="btn" type="button" data-action="later-review">稍后再说</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector("[data-action='go-review']")?.addEventListener("click", () => {
    modal.remove();
    showReviewModal(orderId);
  });

  modal.querySelector("[data-action='later-review']")?.addEventListener("click", () => {
    modal.remove();
  });

  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.remove();
  });
}

function showReviewModal(orderId) {
  const existing = document.querySelector("[data-role='review-modal']");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.setAttribute("data-role", "review-modal");
  modal.className = "review-modal-overlay";
  modal.innerHTML = `
    <div class="review-modal">
      <div class="panel-title">评价门店服务</div>
      <div class="muted" style="margin-bottom:12px;">请对本次门店取货体验进行评价，帮助其他用户了解门店服务质量。</div>
      <form class="form" data-role="review-form">
        <div class="field">
          <label>门店环境</label>
          <div class="review-stars" data-role="stars-env">
            ${[1,2,3,4,5].map((n) => `<button type="button" class="star-btn" data-value="${n}">☆</button>`).join("")}
          </div>
        </div>
        <div class="field">
          <label>服务态度</label>
          <div class="review-stars" data-role="stars-att">
            ${[1,2,3,4,5].map((n) => `<button type="button" class="star-btn" data-value="${n}">☆</button>`).join("")}
          </div>
        </div>
        <div class="field">
          <label>取货效率</label>
          <div class="review-stars" data-role="stars-eff">
            ${[1,2,3,4,5].map((n) => `<button type="button" class="star-btn" data-value="${n}">☆</button>`).join("")}
          </div>
        </div>
        <div class="field">
          <label>评价内容</label>
          <textarea name="comment" placeholder="请分享您的门店取货体验..." data-role="review-comment"></textarea>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn primary" type="submit">提交评价</button>
          <button class="btn" type="button" data-action="close-review">取消</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  let starRatings = { env: 0, att: 0, eff: 0 };

  modal.querySelectorAll(".review-stars").forEach((group) => {
    const key = group.dataset.role === "stars-env" ? "env" : group.dataset.role === "stars-att" ? "att" : "eff";
    group.addEventListener("click", (e) => {
      const btn = e.target.closest(".star-btn");
      if (!btn) return;
      starRatings[key] = Number(btn.dataset.value);
      group.querySelectorAll(".star-btn").forEach((s) => {
        s.textContent = Number(s.dataset.value) <= starRatings[key] ? "★" : "☆";
        s.classList.toggle("star-btn--active", Number(s.dataset.value) <= starRatings[key]);
      });
    });
  });

  modal.querySelector("[data-action='close-review']")?.addEventListener("click", () => modal.remove());
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.remove();
  });

  modal.querySelector("[data-role='review-form']")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const comment = String(modal.querySelector("[data-role='review-comment']")?.value || "").trim();
    if (!starRatings.env || !starRatings.att || !starRatings.eff) {
      toast("评价提示", "请完成星级评分");
      return;
    }

    updateOrderReview(orderId, {
      environment: starRatings.env,
      attitude: starRatings.att,
      efficiency: starRatings.eff,
      comment,
      reviewedAt: Date.now()
    });

    modal.remove();
    toast("评价成功", "感谢您的门店服务评价");
    renderOrders(document.querySelector("[data-role='order-tabs'] .tab.active")?.dataset?.status || "all");
  });
}

function escapeHTML(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

readSuccessHint();
initTabs();
renderOrders("all");
