function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatPrice(amount) {
  const numeric = Number(amount);
  if (Number.isNaN(numeric)) return escapeHtml(amount);
  return numeric % 1 === 0 ? String(numeric) : numeric.toFixed(2);
}

function normalizePlan(plan = {}) {
  return {
    title: plan.title ?? "Plan",
    description: plan.description ?? "",
    price: plan.price ?? 0,
    currency: plan.currency ?? "$",
    period: plan.period ?? "month",
    features: Array.isArray(plan.features) ? plan.features : [],
    ctaText: plan.ctaText ?? "Get Started",
    featured: Boolean(plan.featured),
    badge: plan.badge ?? "Most Popular",
  };
}

function createPricingCardMarkup(plan) {
  const normalized = normalizePlan(plan);
  const featuredClass = normalized.featured ? " pricing-card--featured" : "";
  const badge = normalized.featured
    ? `<span class="pricing-card__badge">${escapeHtml(normalized.badge)}</span>`
    : "";

  const description = normalized.description
    ? `<p class="pricing-card__description">${escapeHtml(normalized.description)}</p>`
    : "";

  const features = normalized.features
    .map(
      (feature) =>
        `<li class="pricing-card__feature"><span>${escapeHtml(feature)}</span></li>`
    )
    .join("");

  return `
    <article class="pricing-card${featuredClass}">
      ${badge}
      <h2 class="pricing-card__title">${escapeHtml(normalized.title)}</h2>
      ${description}
      <p class="pricing-card__price">
        ${escapeHtml(normalized.currency)}${formatPrice(normalized.price)}
        <span class="pricing-card__period">/ ${escapeHtml(normalized.period)}</span>
      </p>
      <ul class="pricing-card__features">
        ${features}
      </ul>
      <button type="button" class="pricing-card__cta" data-plan="${escapeHtml(normalized.title)}">
        ${escapeHtml(normalized.ctaText)}
      </button>
    </article>
  `;
}

/**
 * Reusable card factory — Card(title, price, features)
 * @param {string} title
 * @param {number|string} price
 * @param {string[]} features
 * @param {object} [options]
 * @returns {HTMLElement}
 */
function createPricingCard(title, price, features, options = {}) {
  const card = document.createElement("pricing-card");
  card.plan = { title, price, features, ...options };
  return card;
}

class PricingCard extends HTMLElement {
  static get observedAttributes() {
    return [
      "title",
      "description",
      "price",
      "currency",
      "period",
      "features",
      "cta-text",
      "featured",
      "badge",
    ];
  }

  connectedCallback() {
    this.render();
    this.addEventListener("click", this.handleClick);
  }

  disconnectedCallback() {
    this.removeEventListener("click", this.handleClick);
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }

  get plan() {
    return normalizePlan({
      title: this.getAttribute("title"),
      description: this.getAttribute("description"),
      price: this.getAttribute("price"),
      currency: this.getAttribute("currency"),
      period: this.getAttribute("period"),
      features: this.getAttribute("features")
        ? JSON.parse(this.getAttribute("features"))
        : [],
      ctaText: this.getAttribute("cta-text"),
      featured: this.hasAttribute("featured"),
      badge: this.getAttribute("badge"),
    });
  }

  set plan(value) {
    const normalized = normalizePlan(value);
    this.setAttribute("title", normalized.title);
    normalized.description
      ? this.setAttribute("description", normalized.description)
      : this.removeAttribute("description");
    this.setAttribute("price", normalized.price);
    this.setAttribute("currency", normalized.currency);
    this.setAttribute("period", normalized.period);
    this.setAttribute("features", JSON.stringify(normalized.features));
    this.setAttribute("cta-text", normalized.ctaText);
    normalized.featured
      ? this.setAttribute("featured", "")
      : this.removeAttribute("featured");
    normalized.badge
      ? this.setAttribute("badge", normalized.badge)
      : this.removeAttribute("badge");
  }

  handleClick = (event) => {
    const button = event.target.closest(".pricing-card__cta");
    if (!button || !this.contains(button)) return;

    this.dispatchEvent(
      new CustomEvent("plan-select", {
        bubbles: true,
        detail: { plan: button.dataset.plan },
      })
    );
  };

  render() {
    this.innerHTML = createPricingCardMarkup(this.plan);
  }
}

class PricingGrid extends HTMLElement {
  static get observedAttributes() {
    return ["plans"];
  }

  connectedCallback() {
    this.render();
    this.addEventListener("plan-select", this.handlePlanSelect);
  }

  disconnectedCallback() {
    this.removeEventListener("plan-select", this.handlePlanSelect);
  }

  attributeChangedCallback(name) {
    if (name === "plans" && this.isConnected) this.render();
  }

  get plans() {
    const raw = this.getAttribute("plans");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(normalizePlan) : [];
    } catch {
      console.warn("pricing-grid: invalid plans JSON");
      return [];
    }
  }

  set plans(value) {
    this.setAttribute("plans", JSON.stringify(value));
  }

  handlePlanSelect = (event) => {
    this.dispatchEvent(
      new CustomEvent("plan-select", {
        bubbles: true,
        detail: event.detail,
      })
    );
  };

  render() {
    if (this.querySelectorAll(":scope > pricing-card").length > 0) return;

    this.innerHTML = this.plans.map(() => "<pricing-card></pricing-card>").join("");
    [...this.querySelectorAll("pricing-card")].forEach((card, index) => {
      card.plan = this.plans[index];
    });
  }
}

function renderPricingGrid(container, plans, options = {}) {
  const element =
    typeof container === "string"
      ? document.querySelector(container)
      : container;

  if (!element) throw new Error("renderPricingGrid: container not found");

  element.innerHTML = "";
  const grid = document.createElement("pricing-grid");
  grid.plans = plans;
  element.appendChild(grid);

  if (typeof options.onSelect === "function") {
    grid.addEventListener("plan-select", (event) => {
      options.onSelect(event.detail.plan);
    });
  }

  return grid;
}

customElements.define("pricing-card", PricingCard);
customElements.define("pricing-grid", PricingGrid);

export {
  PricingCard,
  PricingGrid,
  createPricingCard,
  renderPricingGrid,
  normalizePlan,
};
