/* Mossline storefront — vanilla JS, one file shared by every page. */
(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const money = (n) => `$${Number(n).toFixed(2)}`;
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);


  async function api(path, options = {}) {
    const res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  function safeNext(value) {
    return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
  }

  // ---------------------------------------------------------------------------
  // Cart (guest cart kept in localStorage, priced by the server)
  // ---------------------------------------------------------------------------
  const CART_KEY = 'ml_cart';
  const cart = {
    read() {
      try {
        const items = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
        return Array.isArray(items) ? items : [];
      } catch {
        return [];
      }
    },
    write(items) {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
      renderCartCount();
    },
    add(id) {
      const items = cart.read();
      const hit = items.find((i) => i.id === id);
      if (hit) hit.qty = Math.min(99, hit.qty + 1);
      else items.push({ id, qty: 1 });
      cart.write(items);
    },
    setQty(id, qty) {
      cart.write(cart.read().map((i) => (i.id === id ? { ...i, qty } : i)));
    },
    remove(id) {
      cart.write(cart.read().filter((i) => i.id !== id));
    },
    clear() {
      cart.write([]);
    },
    count() {
      return cart.read().reduce((n, i) => n + i.qty, 0);
    },
  };

  // ---------------------------------------------------------------------------
  // Shared chrome
  // ---------------------------------------------------------------------------
  let currentUser = null;

  function renderHeader() {
    const header = $('#site-header');
    if (!header) return;
    const page = document.body.dataset.page;
    header.innerHTML = `
      <div class="wrap">
        <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span>Mossline</a>
        <nav class="nav" aria-label="Main">
          <a href="/" ${page === 'shop' ? 'aria-current="page"' : ''}>Shop</a>
        </nav>
        <div class="auth-area" data-testid="auth-area"></div>
        <a class="cart-link" href="/cart" data-testid="cart-link">Cart <span class="cart-count" data-testid="cart-count">0</span></a>
      </div>`;
    renderCartCount();
  }

  function renderAuthArea() {
    const area = $('[data-testid="auth-area"]');
    if (!area) return;
    if (currentUser) {
      area.innerHTML = `
        <span data-testid="user-greeting">Signed in as <strong>${esc(currentUser.name)}</strong></span>
        <button class="btn btn-ghost" type="button" data-action="logout">Sign out</button>`;
      $('[data-action="logout"]', area).addEventListener('click', async () => {
        await api('/api/auth/logout', { method: 'POST' });
        currentUser = null;
        window.location.href = '/';
      });
    } else {
      area.innerHTML = `
        <a class="btn btn-ghost" href="/login">Sign in</a>
        <a class="btn" href="/register">Create account</a>`;
    }
  }

  function renderCartCount() {
    const el = $('[data-testid="cart-count"]');
    if (!el) return;
    const n = cart.count();
    el.textContent = String(n);
    $('[data-testid="cart-link"]').setAttribute('aria-label', `Cart, ${n} ${n === 1 ? 'item' : 'items'}`);
  }

  let toastTimer;
  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.textContent = ''), 2500);
  }

  // ---------------------------------------------------------------------------
  // Form validation helpers
  // ---------------------------------------------------------------------------
  function setFieldErrors(form, errors) {
    form.querySelectorAll('input').forEach((input) => {
      const msg = errors[input.name];
      const errEl = form.querySelector(`#err-${input.name}`);
      if (msg) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      if (errEl) errEl.textContent = msg || '';
    });
  }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // ---------------------------------------------------------------------------
  // Pages
  // ---------------------------------------------------------------------------
  const pages = {};

  pages.shop = async () => {
    const params = new URLSearchParams(window.location.search);
    const search = $('#search');
    const category = $('#category');
    const sort = $('#sort');
    const grid = $('[data-testid="product-grid"]');
    const meta = $('[data-testid="result-count"]');
    search.value = params.get('q') || '';
    sort.value = params.get('sort') || 'featured';

    let requestId = 0;
    let categoriesLoaded = false;

    async function load() {
      const id = ++requestId;
      const qs = new URLSearchParams();
      if (search.value.trim()) qs.set('q', search.value.trim());
      if (category.value) qs.set('category', category.value);
      if (sort.value !== 'featured') qs.set('sort', sort.value);
      history.replaceState(null, '', qs.toString() ? `/?${qs}` : '/');

      const { data } = await api(`/api/products?${qs}`);
      if (id !== requestId) return; // a newer request superseded this one

      if (!categoriesLoaded) {
        category.innerHTML =
          '<option value="">All categories</option>' +
          data.categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
        category.value = params.get('category') || '';
        categoriesLoaded = true;
        if (category.value) return load();
      }

      const n = data.products.length;
      meta.textContent = `${n} ${n === 1 ? 'product' : 'products'}`;
      grid.innerHTML = n
        ? data.products
            .map(
              (p) => `
          <li class="card" data-testid="product-card" data-product-id="${p.id}">
            <div class="card-art"><img src="${esc(p.image)}" alt="" loading="lazy" width="400" height="300"></div>
            <div class="card-body">
              <span class="card-category" data-testid="product-category">${esc(p.category)}</span>
              <h2 data-testid="product-name">${esc(p.name)}</h2>
              <p>${esc(p.description)}</p>
            </div>
            <div class="card-foot">
              <span class="price" data-testid="product-price">${money(p.price)}</span>
              <button class="btn btn-primary" type="button" data-add="${p.id}">Add to cart</button>
            </div>
          </li>`,
            )
            .join('')
        : `<li class="empty" data-testid="no-results">No products match your search. Try a different keyword or category.</li>`;
    }

    let debounce;
    search.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(load, 250);
    });
    $('#catalog-form').addEventListener('submit', (e) => {
      e.preventDefault();
      clearTimeout(debounce);
      load();
    });
    category.addEventListener('change', load);
    sort.addEventListener('change', load);
    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add]');
      if (!btn) return;
      cart.add(btn.dataset.add);
      const name = btn.closest('.card').querySelector('h2').textContent;
      toast(`Added ${name} to cart`);
    });

    await load();
  };

  pages.login = async () => {
    const form = $('#login-form');
    const alertEl = $('#form-alert');
    const next = safeNext(new URLSearchParams(window.location.search).get('next'));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertEl.textContent = '';
      const body = { email: form.email.value.trim(), password: form.password.value };
      if (!body.email || !body.password) {
        alertEl.textContent = 'Enter your email and password.';
        return;
      }
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      const { ok, data } = await api('/api/auth/login', { method: 'POST', body });
      btn.disabled = false;
      if (!ok) {
        alertEl.textContent = data.error || 'Sign in failed.';
        form.password.value = '';
        return;
      }
      window.location.href = next;
    });
  };

  pages.register = async () => {
    const form = $('#register-form');
    const alertEl = $('#form-alert');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertEl.textContent = '';
      const values = Object.fromEntries(new FormData(form));
      const errors = {};
      if (!values.name.trim()) errors.name = 'Name is required.';
      if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Enter a valid email address.';
      if (values.password.length < 8 || !/\d/.test(values.password)) {
        errors.password = 'Password must be at least 8 characters and include a number.';
      }
      if (values.confirmPassword !== values.password) errors.confirmPassword = 'Passwords do not match.';
      setFieldErrors(form, errors);
      if (Object.keys(errors).length) {
        alertEl.textContent = 'Please fix the highlighted fields.';
        return;
      }
      const { ok, data } = await api('/api/auth/register', {
        method: 'POST',
        body: { name: values.name.trim(), email: values.email.trim(), password: values.password },
      });
      if (!ok) {
        setFieldErrors(form, data.fields || {});
        alertEl.textContent = data.error || 'Registration failed.';
        return;
      }
      window.location.href = '/';
    });
  };

  function renderSummary(container, quote, { showCheckoutLink }) {
    container.innerHTML = `
      <h2>Order summary</h2>
      <dl>
        <div><dt>Subtotal</dt><dd data-testid="cart-subtotal">${money(quote.subtotal)}</dd></div>
        <div><dt>Shipping</dt><dd data-testid="cart-shipping">${quote.shipping === 0 ? 'Free' : money(quote.shipping)}</dd></div>
        <div class="total"><dt>Total</dt><dd data-testid="cart-total">${money(quote.total)}</dd></div>
      </dl>
      <small>Free shipping on orders of $150.00 or more.</small>
      ${showCheckoutLink ? '<a class="btn btn-primary" href="/checkout">Proceed to checkout</a>' : ''}`;
  }

  async function quoteCart() {
    const { data } = await api('/api/cart/quote', { method: 'POST', body: { items: cart.read() } });
    return data;
  }

  pages.cart = async () => {
    const root = $('#cart-root');
    let qtyTimer;

    async function render() {
      const quote = await quoteCart();
      if (!quote.items.length) {
        root.innerHTML = `
          <div class="empty" data-testid="empty-cart">
            <p>Your cart is empty.</p>
            <a class="btn" href="/">Continue shopping</a>
          </div>`;
        return;
      }
      root.innerHTML = `
        <div class="cart-layout">
          <ul class="cart-list" aria-label="Cart items">
            ${quote.items
              .map(
                (i) => `
              <li class="cart-item" data-testid="cart-item" data-product-id="${i.id}">
                <div class="cart-thumb"><img src="${esc(i.image)}" alt="" width="64" height="64"></div>
                <div>
                  <h2 data-testid="cart-item-name">${esc(i.name)}</h2>
                  <span class="unit">${money(i.price)} each</span>
                </div>
                <div class="qty">
                  <button type="button" data-step="-1" aria-label="Decrease quantity of ${esc(i.name)}">−</button>
                  <input type="number" min="1" max="99" value="${i.qty}" aria-label="Quantity of ${esc(i.name)}" data-qty="${i.id}">
                  <button type="button" data-step="1" aria-label="Increase quantity of ${esc(i.name)}">+</button>
                </div>
                <span class="line-total" data-testid="line-total">${money(i.price * i.qty)}</span>
                <button class="btn btn-ghost" type="button" data-remove="${i.id}">Remove</button>
              </li>`,
              )
              .join('')}
          </ul>
          <aside class="summary" data-testid="order-summary"></aside>
        </div>`;
      renderSummary($('[data-testid="order-summary"]', root), quote, { showCheckoutLink: true });
    }

    function commitQty(input) {
      const qty = Number(input.value);
      if (!Number.isInteger(qty) || qty < 1 || qty > 99) return;
      cart.setQty(input.dataset.qty, qty);
      render();
    }

    root.addEventListener('input', (e) => {
      if (!e.target.matches('[data-qty]')) return;
      clearTimeout(qtyTimer);
      qtyTimer = setTimeout(() => commitQty(e.target), 300);
    });
    root.addEventListener('click', (e) => {
      const step = e.target.closest('[data-step]');
      if (step) {
        const input = step.parentElement.querySelector('[data-qty]');
        input.value = Math.max(1, Math.min(99, Number(input.value) + Number(step.dataset.step)));
        commitQty(input);
      }
      const remove = e.target.closest('[data-remove]');
      if (remove) {
        const name = remove.closest('.cart-item').querySelector('h2').textContent;
        cart.remove(remove.dataset.remove);
        toast(`Removed ${name} from cart`);
        render();
      }
    });

    await render();
  };

  pages.checkout = async () => {
    if (!currentUser) {
      window.location.replace('/login?next=/checkout');
      return;
    }
    const root = $('#checkout-root');
    const quote = await quoteCart();
    if (!quote.items.length) {
      root.hidden = false;
      root.classList.remove('cart-layout');
      root.innerHTML = `<div class="empty" data-testid="empty-cart"><p>Your cart is empty.</p><a class="btn" href="/">Continue shopping</a></div>`;
      return;
    }
    root.hidden = false;
    $('#checkout-form').hidden = false;
    renderSummary($('[data-testid="order-summary"]'), quote, { showCheckoutLink: false });

    const form = $('#checkout-form');
    const alertEl = $('#form-alert');

    function validate(v) {
      const errors = {};
      if (!v.fullName.trim()) errors.fullName = 'Full name is required.';
      if (!v.email.trim()) errors.email = 'Email is required.';
      else if (!EMAIL_RE.test(v.email.trim())) errors.email = 'Enter a valid email address.';
      if (!v.address.trim()) errors.address = 'Street address is required.';
      if (!v.city.trim()) errors.city = 'City is required.';
      if (!v.postalCode.trim()) errors.postalCode = 'Postal code is required.';
      else if (!/^\d{5}$/.test(v.postalCode.trim())) errors.postalCode = 'Postal code must be 5 digits.';
      return errors;
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(form));
      const errors = validate(values);
      setFieldErrors(form, errors);
      const count = Object.keys(errors).length;
      if (count) {
        alertEl.textContent = `Please fix ${count} ${count === 1 ? 'field' : 'fields'} before placing your order.`;
        form.querySelector('[aria-invalid="true"]').focus();
        return;
      }
      alertEl.textContent = '';
      const shipping = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v).trim()]));
      const { ok, data } = await api('/api/orders', { method: 'POST', body: { items: cart.read(), shipping } });
      if (!ok) {
        setFieldErrors(form, data.fields || {});
        alertEl.textContent = data.error || 'Could not place order.';
        return;
      }
      cart.clear();
      window.location.href = `/order?id=${encodeURIComponent(data.order.id)}`;
    });
  };

  pages.order = async () => {
    const root = $('#order-root');
    const id = new URLSearchParams(window.location.search).get('id') || '';
    const { ok, data } = await api(`/api/orders/${encodeURIComponent(id)}`);
    if (!ok) {
      root.innerHTML = `<h1>Order not found</h1><p class="muted">We couldn't find that order.</p>`;
      return;
    }
    const o = data.order;
    root.innerHTML = `
      <div class="eyebrow"><span>(04)</span><span>Confirmation</span></div>
      <h1>Order confirmed</h1>
      <p class="muted">Order number <strong data-testid="order-number">${esc(o.id)}</strong> — total <strong data-testid="order-total">${money(o.total)}</strong>.</p>
      <p class="notice">This is a simulated order in a demo store. Nothing was charged and nothing will ship.</p>
      <p><a class="btn" href="/">Back to shop</a></p>`;
  };

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  async function boot() {
    renderHeader();
    const { data } = await api('/api/auth/me');
    currentUser = data.user || null;
    renderAuthArea();
    const page = pages[document.body.dataset.page];
    if (page) await page();
    document.body.dataset.ready = 'true';
  }

  boot();
})();
