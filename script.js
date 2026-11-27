/**
 * Kopi Senja - Main JavaScript
 * Handles: navigation, order form, WhatsApp integration, reviews, toasts
 */

(() => {
  'use strict';

  // ========================================
  // Configuration
  // ========================================
  const CONFIG = {
    whatsappNumber: '62815733381628', // Ganti dengan nomor WhatsApp asli (format: 628xxxxxxxxxx)
    productName: 'Kopi Senja — Kopi susu gula aren 250 ml',
    pricePerBottle: 15000,
    maxBottles: 100,
    minOrderDate: new Date().toISOString().split('T')[0], // Hari ini
    storageKeys: {
      reviews: 'kopisenja_reviews',
      formData: 'kopisenja_form_draft'
    }
  };

  // ========================================
  // Utility Functions
  // ========================================
  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));

  const formatRupiah = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const generateWhatsAppLink = (message) => {
    const encoded = encodeURIComponent(message);
    return `https://wa.me/${CONFIG.whatsappNumber}?text=${encoded}`;
  };

  const showToast = (message, type = 'info') => {
    const container = $('#toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `
      <span class="toast__message">${message}</span>
      <button class="toast__close" aria-label="Tutup notifikasi">&times;</button>
    `;

    container.appendChild(toast);

    toast.querySelector('.toast__close').addEventListener('click', () => {
      toast.style.animation = 'slideIn 0.3s ease reverse';
      setTimeout(() => toast.remove(), 300);
    });

    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
      }
    }, 5000);
  };

  const saveFormDraft = (formData) => {
    try {
      localStorage.setItem(CONFIG.storageKeys.formData, JSON.stringify(formData));
    } catch (e) {
      console.warn('Gagal menyimpan draft formulir:', e);
    }
  };

  const loadFormDraft = () => {
    try {
      const data = localStorage.getItem(CONFIG.storageKeys.formData);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  };

  const clearFormDraft = () => {
    try {
      localStorage.removeItem(CONFIG.storageKeys.formData);
    } catch (e) {
      console.warn('Gagal menghapus draft formulir:', e);
    }
  };

  // ========================================
  // Mobile Navigation
  // ========================================
  function initNavigation() {
    const toggle = $('#navToggle');
    const menu = $('#navMenu');
    const links = $$('.nav__link', menu);

    if (!toggle || !menu) return;

    toggle.addEventListener('click', () => {
      const isOpen = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', !isOpen);
      menu.classList.toggle('is-open');
      document.body.style.overflow = isOpen ? '' : 'hidden';
    });

    links.forEach(link => {
      link.addEventListener('click', () => {
        toggle.setAttribute('aria-expanded', 'false');
        menu.classList.remove('is-open');
        document.body.style.overflow = '';
      });
    });

    // Close on escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) {
        toggle.setAttribute('aria-expanded', 'false');
        menu.classList.remove('is-open');
        document.body.style.overflow = '';
        toggle.focus();
      }
    });
  }

  // ========================================
  // Smooth Scroll with Header Offset
  // ========================================
  function initSmoothScroll() {
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;

      const href = link.getAttribute('href');
      if (href === '#') return;

      const target = document.querySelector(href);
      if (!target) return;

      e.preventDefault();

      const navHeight = $('.nav')?.offsetHeight || 64;
      const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - navHeight;

      window.scrollTo({
        top: targetPosition,
        behavior: 'smooth'
      });

      // Update URL without scrolling
      history.pushState(null, '', href);
    });
  }

  // ========================================
  // Order Form
  // ========================================
  function initOrderForm() {
    const form = $('#orderForm');
    if (!form) return;

    const qtyInput = $('#jumlah');
    const minusBtn = $('[data-action="decrease"]');
    const plusBtn = $('[data-action="increase"]');
    const caraTerimaRadios = $$('input[name="cara_terima"]');
    const alamatRow = $('#alamatRow');
    const alamatInput = $('#alamat');
    const previewTextarea = $('#preview');
    const submitBtn = $('#submitBtn');
    const summaryQty = $('#summaryQty');
    const summarySubtotal = $('#summarySubtotal');

    // Set min date for tanggal input
    const tanggalInput = $('#tanggal');
    if (tanggalInput) {
      tanggalInput.min = CONFIG.minOrderDate;
    }

    // Load draft
    const draft = loadFormDraft();
    if (draft) {
      populateForm(draft);
    }

    // Save draft on input
    form.addEventListener('input', debounce(() => {
      saveFormDraft(getFormData(form));
    }, 500));

    // Quantity buttons
    minusBtn?.addEventListener('click', () => {
      const current = parseInt(qtyInput.value, 10);
      if (current > 1) {
        qtyInput.value = current - 1;
        qtyInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    plusBtn?.addEventListener('click', () => {
      const current = parseInt(qtyInput.value, 10);
      if (current < CONFIG.maxBottles) {
        qtyInput.value = current + 1;
        qtyInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    qtyInput?.addEventListener('change', updateSummary);
    qtyInput?.addEventListener('input', updateSummary);

    // Cara terima change
    caraTerimaRadios.forEach(radio => {
      radio.addEventListener('change', () => {
        const isAntar = radio.value === 'antar';
        alamatRow.hidden = !isAntar;
        alamatInput.required = isAntar;
        if (!isAntar) {
          alamatInput.value = '';
        }
        // Update tanggal label
        const tanggalLabel = $('#tanggalLabel');
        if (tanggalLabel) {
          tanggalLabel.textContent = isAntar ? 'Tanggal antar' : 'Tanggal ambil';
        }
        updatePreview();
      });
    });

    // Form inputs for preview
    $$('input, textarea, select', form).forEach(input => {
      input.addEventListener('input', updatePreview);
      input.addEventListener('change', updatePreview);
    });

    // Form submit
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!validateForm(form)) {
        showToast('Mohon lengkapi semua kolom yang wajib diisi', 'error');
        return;
      }

      const formData = getFormData(form);
      const message = buildWhatsAppMessage(formData);
      const whatsappUrl = generateWhatsAppLink(message);

      // Show loading
      submitBtn.disabled = true;
      submitBtn.querySelector('.btn__text').hidden = true;
      submitBtn.querySelector('.btn__loading').hidden = false;

      // Small delay for UX
      await new Promise(r => setTimeout(r, 300));

      // Open WhatsApp
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');

      // Reset
      submitBtn.disabled = false;
      submitBtn.querySelector('.btn__text').hidden = false;
      submitBtn.querySelector('.btn__loading').hidden = true;

      showToast('Membuka WhatsApp... Silakan kirim pesan Anda', 'success');
      clearFormDraft();
      form.reset();
      updateSummary();
      updatePreview();
    });

    function updateSummary() {
      const qty = parseInt(qtyInput?.value || '1', 10);
      const subtotal = qty * CONFIG.pricePerBottle;

      if (summaryQty) {
        summaryQty.textContent = `${qty} × ${formatRupiah(CONFIG.pricePerBottle)}`;
      }
      if (summarySubtotal) {
        summarySubtotal.textContent = formatRupiah(subtotal);
      }
    }

    function updatePreview() {
      const formData = getFormData(form);
      const message = buildWhatsAppMessage(formData);
      if (previewTextarea) {
        previewTextarea.value = message;
      }
    }

    function getFormData(formEl) {
      const data = new FormData(formEl);
      const obj = {};
      for (const [key, value] of data.entries()) {
        if (obj[key]) {
          if (!Array.isArray(obj[key])) obj[key] = [obj[key]];
          obj[key].push(value);
        } else {
          obj[key] = value;
        }
      }
      return obj;
    }

    function populateForm(data) {
      Object.entries(data).forEach(([key, value]) => {
        const input = form.querySelector(`[name="${key}"]`);
        if (!input) return;

        if (input.type === 'radio') {
          const radio = form.querySelector(`[name="${key}"][value="${value}"]`);
          if (radio) radio.checked = true;
        } else if (input.type === 'checkbox') {
          const values = Array.isArray(value) ? value : [value];
          values.forEach(v => {
            const checkbox = form.querySelector(`[name="${key}"][value="${v}"]`);
            if (checkbox) checkbox.checked = true;
          });
        } else {
          input.value = value;
        }
      });

      // Trigger updates
      caraTerimaRadios.forEach(r => r.dispatchEvent(new Event('change')));
      qtyInput?.dispatchEvent(new Event('change'));
      updatePreview();

      // Set initial tanggal label based on cara_terima
      const caraTerima = data.cara_terima || 'ambil';
      const tanggalLabel = $('#tanggalLabel');
      if (tanggalLabel) {
        tanggalLabel.textContent = caraTerima === 'antar' ? 'Tanggal antar' : 'Tanggal ambil';
      }
    }

    function validateForm(formEl) {
      const requiredInputs = formEl.querySelectorAll('[required]');
      let isValid = true;

      requiredInputs.forEach(input => {
        if (!input.value.trim()) {
          isValid = false;
          input.focus();
          input.reportValidity?.();
        }
      });

      return isValid;
    }

    function buildWhatsAppMessage(data) {
      const qty = parseInt(data.jumlah || '1', 10);
      const subtotal = qty * CONFIG.pricePerBottle;
      const nama = data.nama || '';
      const whatsapp = data.whatsapp || '';
      const caraTerima = data.cara_terima === 'antar' ? 'Diantar' : 'Ambil langsung';
      const tanggal = data.tanggal ? formatDateIndo(data.tanggal) : '-';
      const waktu = data.waktu || '-';
      const alamat = data.alamat || '-';
      const catatan = data.catatan || '-';

      let message = `Halo Kopi Senja, saya ${nama}. Saya mau pesan ${qty} botol untuk ${tanggal}, ${waktu}`;

      if (data.cara_terima === 'antar') {
        message += `, diantar ke ${alamat}`;
      } else {
        message += `, ambil langsung`;
      }

      message += `.\n\n`;
      message += `Ringkasan pesanan:\n`;
      message += `${qty} × ${CONFIG.productName} = ${formatRupiah(subtotal)}\n`;
      message += `Ongkos kirim: Dikonfirmasi\n`;
      message += `Catatan: ${catatan}\n\n`;
      message += `Nomor WhatsApp: ${whatsapp}\n`;
      message += `Pesanan berlaku setelah dikonfirmasi. Terima kasih!`;

      return message;
    }

    function formatDateIndo(dateStr) {
      const date = new Date(dateStr + 'T00:00:00');
      const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      return date.toLocaleDateString('id-ID', options);
    }
  }

  // ========================================
  // Review Form
  // ========================================
  function initReviewForm() {
    const form = $('#reviewForm');
    const list = $('#reviewsList');
    const emptyState = $('#reviewsEmpty');

    if (!form || !list) return;

    // Load existing reviews
    loadReviews();

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      if (!validateReviewForm(form)) {
        showToast('Mohon lengkapi semua penilaian yang wajib', 'error');
        return;
      }

      const review = getReviewData(form);
      saveReview(review);
      renderReview(review);
      form.reset();

      if (emptyState) emptyState.hidden = true;
      showToast('Terima kasih atas ulasannya!', 'success');
    });

    function validateReviewForm(formEl) {
      const requiredGroups = ['rasa', 'manis', 'harga', 'ukuran', 'mudah'];
      let isValid = true;

      requiredGroups.forEach(name => {
        const checked = formEl.querySelector(`input[name="${name}"]:checked`);
        if (!checked) {
          isValid = false;
          const firstRadio = formEl.querySelector(`input[name="${name}"]`);
          firstRadio?.focus();
        }
      });

      // Check consent
      const consent = formEl.querySelector('#izinTampil');
      if (consent && !consent.checked) {
        isValid = false;
        consent.focus();
      }

      return isValid;
    }

    function getReviewData(formEl) {
      const data = new FormData(formEl);
      const review = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        rasa: data.get('rasa'),
        manis: data.get('manis'),
        harga: data.get('harga'),
        ukuran: data.get('ukuran'),
        waktu_beli: data.getAll('waktu_beli'),
        mudah: data.get('mudah'),
        cerita: data.get('cerita') || '',
        izin_tampil: data.get('izin_tampil') === 'on'
      };
      return review;
    }

    function saveReview(review) {
      try {
        const reviews = getStoredReviews();
        reviews.unshift(review);
        localStorage.setItem(CONFIG.storageKeys.reviews, JSON.stringify(reviews));
      } catch (e) {
        console.warn('Gagal menyimpan ulasan:', e);
      }
    }

    function getStoredReviews() {
      try {
        const data = localStorage.getItem(CONFIG.storageKeys.reviews);
        return data ? JSON.parse(data) : [];
      } catch (e) {
        return [];
      }
    }

    function loadReviews() {
      const reviews = getStoredReviews().filter(r => r.izin_tampil);
      if (reviews.length === 0) {
        if (emptyState) emptyState.hidden = false;
        return;
      }

      if (emptyState) emptyState.hidden = true;
      reviews.forEach(renderReview);
    }

    function renderReview(review) {
      const item = document.createElement('li');
      item.className = 'review-card';
      item.dataset.id = review.id;

      const date = new Date(review.timestamp);
      const dateStr = date.toLocaleDateString('id-ID', {
        day: 'numeric', month: 'long', year: 'numeric'
      });

      const ratingLabels = {
        rasa: ['Kurang', 'Cukup', 'Enak', 'Enak sekali'],
        manis: ['Kurang manis', 'Pas', 'Terlalu manis'],
        harga: ['Murah', 'Sesuai', 'Mahal'],
        ukuran: ['Terlalu kecil', 'Pas', 'Terlalu besar'],
        mudah: ['Sulit', 'Biasa', 'Mudah']
      };

      const ratingsHtml = [
        { key: 'rasa', label: 'Rasa' },
        { key: 'manis', label: 'Kemanisan' },
        { key: 'harga', label: 'Harga' },
        { key: 'ukuran', label: 'Ukuran' },
        { key: 'mudah', label: 'Kemudahan' }
      ].map(({ key, label }) => {
        const value = parseInt(review[key], 10);
        const stars = '★'.repeat(value) + '☆'.repeat(4 - (key === 'manis' || key === 'harga' || key === 'ukuran' || key === 'mudah' ? 3 : 4));
        return `<span title="${label}: ${ratingLabels[key][value - 1]}">${stars}</span>`;
      }).join(' ');

      const waktuBeliLabels = {
        jeda_kuliah: 'Jeda kuliah',
        sebelum_kerja: 'Sebelum bekerja',
        lainnya: 'Lainnya'
      };

      const waktuBeli = (review.waktu_beli || []).map(w => waktuBeliLabels[w] || w).join(', ') || '-';

      item.innerHTML = `
        <div class="review-card__header">
          <div class="review-card__meta">
            <span>${dateStr}</span>
            <span>${waktuBeli}</span>
          </div>
          <div class="review-card__rating" aria-label="Penilaian">${ratingsHtml}</div>
        </div>
        ${review.cerita ? `<div class="review-card__content">${escapeHtml(review.cerita)}</div>` : ''}
      `;

      list.prepend(item);
    }

    function escapeHtml(text) {
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }
  }

  // ========================================
  // Scroll Effects
  // ========================================
  function initScrollEffects() {
    const nav = $('.nav');
    if (!nav) return;

    let lastScroll = 0;
    const threshold = 100;

    window.addEventListener('scroll', () => {
      const currentScroll = window.pageYOffset;

      if (currentScroll > threshold) {
        nav.style.boxShadow = 'var(--shadow-md)';
        nav.style.backgroundColor = 'rgba(246, 243, 250, 0.98)';
      } else {
        nav.style.boxShadow = 'none';
        nav.style.backgroundColor = 'rgba(246, 243, 250, 0.95)';
      }

      lastScroll = currentScroll;
    }, { passive: true });
  }

  // ========================================
  // Intersection Observer for Animations
  // ========================================
  function initAnimations() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.body.classList.add('no-animations');
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.style.animationPlayState = 'running';
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -50px 0px'
    });

    $$('.step, .detail-card, .process__card, .info-card, .review-form-card').forEach(el => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(20px)';
      el.style.animation = 'fadeInUp 0.6s ease forwards';
      el.style.animationPlayState = 'paused';
      observer.observe(el);
    });

    // Add keyframes dynamically
    const style = document.createElement('style');
    style.textContent = `
      @keyframes fadeInUp {
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      .no-animations .step,
      .no-animations .detail-card,
      .no-animations .process__card,
      .no-animations .info-card,
      .no-animations .review-form-card {
        opacity: 1;
        transform: none;
        animation: none;
      }
    `;
    document.head.appendChild(style);
  }

  // ========================================
  // Debounce Helper
  // ========================================
  function debounce(fn, delay) {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn(...args), delay);
    };
  }

  // ========================================
  // Initialize All
  // ========================================
  function init() {
    // Wait for DOM
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
      return;
    }

    initNavigation();
    initSmoothScroll();
    initOrderForm();
    initReviewForm();
    initScrollEffects();
    initAnimations();

    // Focus management for anchor links
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (link) {
        const href = link.getAttribute('href');
        const target = document.querySelector(href);
        if (target) {
          setTimeout(() => {
            target.focus({ preventScroll: true });
          }, 500);
        }
      }
    });
  }

  init();
})();
