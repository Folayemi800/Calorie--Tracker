/* ============================================
   CaloriQ — Application Logic
   ============================================ */

(function () {
  'use strict';

  // ---- Constants ----
  const STORAGE_KEY = 'caloriq_data';
  const SETTINGS_KEY = 'caloriq_settings';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 85; // ~534.07

  const DEFAULT_SETTINGS = {
    calorieGoal: 2000,
    proteinGoal: 150,
    carbsGoal: 250,
    fatGoal: 65,
  };

  const QUICK_ADD_PRESETS = [
    { name: 'Banana', cals: 105, protein: 1.3, carbs: 27, fat: 0.4, serving: '1 medium' },
    { name: 'Egg', cals: 78, protein: 6, carbs: 0.6, fat: 5, serving: '1 large' },
    { name: 'Chicken Breast', cals: 165, protein: 31, carbs: 0, fat: 3.6, serving: '100g' },
    { name: 'Rice', cals: 206, protein: 4.3, carbs: 45, fat: 0.4, serving: '1 cup cooked' },
    { name: 'Greek Yogurt', cals: 100, protein: 17, carbs: 6, fat: 0.7, serving: '170g' },
    { name: 'Apple', cals: 95, protein: 0.5, carbs: 25, fat: 0.3, serving: '1 medium' },
    { name: 'Oatmeal', cals: 154, protein: 5, carbs: 27, fat: 2.6, serving: '1 cup cooked' },
    { name: 'Salmon', cals: 208, protein: 20, carbs: 0, fat: 13, serving: '100g' },
    { name: 'Bread', cals: 79, protein: 2.7, carbs: 15, fat: 1, serving: '1 slice' },
    { name: 'Almonds', cals: 164, protein: 6, carbs: 6, fat: 14, serving: '28g' },
  ];

  const CATEGORIES = ['breakfast', 'lunch', 'dinner', 'snacks'];
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  // ---- State ----
  let currentDate = new Date();
  let settings = { ...DEFAULT_SETTINGS };
  let selectedCategory = 'breakfast';

  // ---- Helpers ----
  function dateToKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function isToday(date) {
    const today = new Date();
    return dateToKey(date) === dateToKey(today);
  }

  function isSameDay(d1, d2) {
    return dateToKey(d1) === dateToKey(d2);
  }

  function formatDate(date) {
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // ---- Storage ----
  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('Failed to save data:', e);
    }
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        settings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      }
    } catch {
      settings = { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
      console.warn('Failed to save settings:', e);
    }
  }

  function getDayEntries(dateKey) {
    const data = loadData();
    return data[dateKey] || [];
  }

  function setDayEntries(dateKey, entries) {
    const data = loadData();
    data[dateKey] = entries;
    saveData(data);
  }

  // ---- DOM Elements ----
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    dateLabel: $('#date-label'),
    dateFull: $('#date-full'),
    btnPrevDay: $('#btn-prev-day'),
    btnNextDay: $('#btn-next-day'),
    ringFill: $('#ring-fill'),
    ringCalories: $('#ring-calories'),
    statGoal: $('#stat-goal'),
    statConsumed: $('#stat-consumed'),
    statRemaining: $('#stat-remaining'),
    progressCard: $('#progress-card'),
    macroProteinVal: $('#macro-protein-val'),
    macroCarbsVal: $('#macro-carbs-val'),
    macroFatVal: $('#macro-fat-val'),
    macroProteinBar: $('#macro-protein-bar'),
    macroCarbsBar: $('#macro-carbs-bar'),
    macroFatBar: $('#macro-fat-bar'),
    mealCategories: $('#meal-categories'),
    emptyState: $('#empty-state'),
    weeklyChart: $('#weekly-chart'),
    btnAddMeal: $('#btn-add-meal'),
    modalOverlay: $('#modal-overlay'),
    btnCloseModal: $('#btn-close-modal'),
    foodForm: $('#food-form'),
    foodName: $('#food-name'),
    foodCalories: $('#food-calories'),
    foodServing: $('#food-serving'),
    foodProtein: $('#food-protein'),
    foodCarbs: $('#food-carbs'),
    foodFat: $('#food-fat'),
    quickChips: $('#quick-chips'),
    categorySelect: $('#category-select'),
    btnSettings: $('#btn-settings'),
    settingsOverlay: $('#settings-overlay'),
    btnCloseSettings: $('#btn-close-settings'),
    settingsForm: $('#settings-form'),
    settingGoal: $('#setting-goal'),
    settingProtein: $('#setting-protein'),
    settingCarbs: $('#setting-carbs'),
    settingFat: $('#setting-fat'),
    btnClearData: $('#btn-clear-data'),
    toast: $('#toast'),
    toastIcon: $('#toast-icon'),
    toastMsg: $('#toast-msg'),
    mealsHeader: $('.meals-header h2'),
  };

  // ---- Toast ----
  let toastTimeout = null;
  function showToast(msg, icon = '✅') {
    els.toastMsg.textContent = msg;
    els.toastIcon.textContent = icon;
    els.toast.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2500);
  }

  // ---- Render Functions ----
  function renderDate() {
    if (isToday(currentDate)) {
      els.dateLabel.textContent = 'Today';
    } else {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      if (isSameDay(currentDate, yesterday)) {
        els.dateLabel.textContent = 'Yesterday';
      } else if (isSameDay(currentDate, tomorrow)) {
        els.dateLabel.textContent = 'Tomorrow';
      } else {
        els.dateLabel.textContent = DAY_NAMES[currentDate.getDay()] + 'day';
      }
    }
    els.dateFull.textContent = formatDate(currentDate);
    els.mealsHeader.textContent = isToday(currentDate) ? "Today's Meals" : 'Meals';
  }

  function renderProgress(consumed) {
    const goal = settings.calorieGoal;
    const pct = Math.min(consumed / goal, 1);
    const offset = RING_CIRCUMFERENCE * (1 - pct);
    els.ringFill.style.strokeDashoffset = offset;

    // Animate calorie counter
    animateValue(els.ringCalories, consumed);

    els.statGoal.textContent = goal.toLocaleString();
    els.statConsumed.textContent = consumed.toLocaleString();
    const remaining = Math.max(goal - consumed, 0);
    els.statRemaining.textContent = remaining.toLocaleString();

    // Color ring depending on status
    if (consumed > goal) {
      els.ringFill.style.filter = 'drop-shadow(0 0 8px rgba(239, 68, 68, 0.5))';
      els.statRemaining.style.color = 'var(--danger)';
    } else if (consumed >= goal * 0.9) {
      els.ringFill.style.filter = 'drop-shadow(0 0 8px rgba(245, 158, 11, 0.5))';
      els.statRemaining.style.color = 'var(--warning)';
    } else {
      els.ringFill.style.filter = 'drop-shadow(0 0 8px rgba(99, 102, 241, 0.4))';
      els.statRemaining.style.color = '';
    }

    // Goal-met celebration
    if (consumed >= goal && consumed <= goal * 1.1) {
      els.progressCard.classList.add('goal-met');
      setTimeout(() => els.progressCard.classList.remove('goal-met'), 600);
    }
  }

  function animateValue(el, target) {
    const start = parseInt(el.textContent.replace(/,/g, '')) || 0;
    if (start === target) return;
    const diff = target - start;
    const duration = 500;
    const startTime = performance.now();
    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(start + diff * eased).toLocaleString();
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function renderMacros(entries) {
    let protein = 0, carbs = 0, fat = 0;
    entries.forEach((e) => {
      protein += e.protein || 0;
      carbs += e.carbs || 0;
      fat += e.fat || 0;
    });

    els.macroProteinVal.textContent = Math.round(protein) + 'g';
    els.macroCarbsVal.textContent = Math.round(carbs) + 'g';
    els.macroFatVal.textContent = Math.round(fat) + 'g';

    const pPct = Math.min((protein / settings.proteinGoal) * 100, 100);
    const cPct = Math.min((carbs / settings.carbsGoal) * 100, 100);
    const fPct = Math.min((fat / settings.fatGoal) * 100, 100);

    els.macroProteinBar.style.width = pPct + '%';
    els.macroCarbsBar.style.width = cPct + '%';
    els.macroFatBar.style.width = fPct + '%';
  }

  function renderMeals(entries) {
    const hasEntries = entries.length > 0;
    els.emptyState.classList.toggle('hidden', hasEntries);
    els.mealCategories.style.display = hasEntries ? '' : 'none';

    CATEGORIES.forEach((cat) => {
      const catEntries = entries.filter((e) => e.category === cat);
      const itemsContainer = $(`#cat-items-${cat}`);
      const calsLabel = $(`#cat-cals-${cat}`);
      const catTotal = catEntries.reduce((sum, e) => sum + e.calories, 0);
      calsLabel.textContent = catTotal + ' kcal';

      itemsContainer.innerHTML = '';
      catEntries.forEach((entry) => {
        const item = document.createElement('div');
        item.className = 'food-item';
        item.dataset.id = entry.id;

        const macroHtml = [];
        if (entry.protein) macroHtml.push(`<span class="food-item-macro">P: ${entry.protein}g</span>`);
        if (entry.carbs) macroHtml.push(`<span class="food-item-macro">C: ${entry.carbs}g</span>`);
        if (entry.fat) macroHtml.push(`<span class="food-item-macro">F: ${entry.fat}g</span>`);

        item.innerHTML = `
          <div class="food-item-info">
            <span class="food-item-name">${escapeHtml(entry.name)}</span>
            ${entry.serving ? `<span class="food-item-serving">${escapeHtml(entry.serving)}</span>` : ''}
            ${macroHtml.length ? `<div class="food-item-macros">${macroHtml.join('')}</div>` : ''}
          </div>
          <span class="food-item-cals">${entry.calories} kcal</span>
          <button class="food-item-delete" data-id="${entry.id}" aria-label="Delete ${escapeHtml(entry.name)}" title="Remove">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
          </button>
        `;
        itemsContainer.appendChild(item);
      });
    });
  }

  function renderWeeklyChart() {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0=Sun
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - dayOfWeek);

    const data = loadData();
    let maxCals = settings.calorieGoal;

    // Gather weekly data
    const weekData = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const key = dateToKey(d);
      const entries = data[key] || [];
      const total = entries.reduce((s, e) => s + e.calories, 0);
      if (total > maxCals) maxCals = total;
      weekData.push({
        day: DAY_NAMES[d.getDay()],
        cals: total,
        isToday: isSameDay(d, today),
      });
    }

    els.weeklyChart.innerHTML = '';
    weekData.forEach((wd) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'week-bar-wrapper';

      const barBg = document.createElement('div');
      barBg.className = 'week-bar-bg';

      const bar = document.createElement('div');
      bar.className = 'week-bar';
      if (wd.isToday) bar.classList.add('today');
      if (wd.cals > settings.calorieGoal) bar.classList.add('over-goal');

      const heightPct = maxCals > 0 ? (wd.cals / maxCals) * 100 : 0;

      barBg.appendChild(bar);

      const calsLabel = document.createElement('span');
      calsLabel.className = 'week-cals';
      calsLabel.textContent = wd.cals > 0 ? wd.cals : '';

      const dayLabel = document.createElement('span');
      dayLabel.className = 'week-day' + (wd.isToday ? ' today' : '');
      dayLabel.textContent = wd.day;

      wrapper.appendChild(calsLabel);
      wrapper.appendChild(barBg);
      wrapper.appendChild(dayLabel);
      els.weeklyChart.appendChild(wrapper);

      // Animate bar after render
      requestAnimationFrame(() => {
        bar.style.height = heightPct + '%';
      });
    });
  }

  function renderAll() {
    const dateKey = dateToKey(currentDate);
    const entries = getDayEntries(dateKey);
    const totalCals = entries.reduce((sum, e) => sum + e.calories, 0);

    renderDate();
    renderProgress(totalCals);
    renderMacros(entries);
    renderMeals(entries);
    renderWeeklyChart();
  }

  // ---- Quick Add Chips ----
  function renderQuickChips() {
    els.quickChips.innerHTML = '';
    QUICK_ADD_PRESETS.forEach((preset) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'quick-chip';
      chip.textContent = `${preset.name} (${preset.cals})`;
      chip.addEventListener('click', () => {
        els.foodName.value = preset.name;
        els.foodCalories.value = preset.cals;
        els.foodServing.value = preset.serving || '';
        els.foodProtein.value = preset.protein || '';
        els.foodCarbs.value = preset.carbs || '';
        els.foodFat.value = preset.fat || '';
      });
      els.quickChips.appendChild(chip);
    });
  }

  // ---- Modal Controls ----
  function openModal(overlayEl) {
    overlayEl.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(overlayEl) {
    overlayEl.classList.remove('active');
    document.body.style.overflow = '';
  }

  // ---- Event Handlers ----
  function setupEvents() {
    // Date navigation
    els.btnPrevDay.addEventListener('click', () => {
      currentDate.setDate(currentDate.getDate() - 1);
      renderAll();
    });

    els.btnNextDay.addEventListener('click', () => {
      currentDate.setDate(currentDate.getDate() + 1);
      renderAll();
    });

    // Add meal modal
    els.btnAddMeal.addEventListener('click', () => {
      openModal(els.modalOverlay);
      els.foodName.focus();
    });

    els.btnCloseModal.addEventListener('click', () => {
      closeModal(els.modalOverlay);
    });

    els.modalOverlay.addEventListener('click', (e) => {
      if (e.target === els.modalOverlay) closeModal(els.modalOverlay);
    });

    // Category selection
    els.categorySelect.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-btn');
      if (!btn) return;
      $$('.cat-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedCategory = btn.dataset.cat;
    });

    // Food form submit
    els.foodForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = els.foodName.value.trim();
      const calories = parseInt(els.foodCalories.value) || 0;
      if (!name || calories <= 0) return;

      const entry = {
        id: generateId(),
        name,
        calories,
        serving: els.foodServing.value.trim(),
        protein: parseFloat(els.foodProtein.value) || 0,
        carbs: parseFloat(els.foodCarbs.value) || 0,
        fat: parseFloat(els.foodFat.value) || 0,
        category: selectedCategory,
        timestamp: Date.now(),
      };

      const dateKey = dateToKey(currentDate);
      const entries = getDayEntries(dateKey);
      entries.push(entry);
      setDayEntries(dateKey, entries);

      // Reset form
      els.foodForm.reset();
      $$('.cat-btn').forEach((b) => b.classList.remove('active'));
      $$('.cat-btn')[0].classList.add('active');
      selectedCategory = 'breakfast';

      closeModal(els.modalOverlay);
      showToast(`${name} added — ${calories} kcal`, '🍽️');
      renderAll();

      // Auto-open the category
      const catEl = document.querySelector(`.meal-category[data-category="${entry.category}"]`);
      if (catEl && !catEl.classList.contains('open')) {
        catEl.classList.add('open');
      }
    });

    // Meal category toggling
    CATEGORIES.forEach((cat) => {
      const header = $(`#cat-header-${cat}`);
      header.addEventListener('click', () => {
        const catEl = header.closest('.meal-category');
        catEl.classList.toggle('open');
      });
    });

    // Delete food item (event delegation)
    els.mealCategories.addEventListener('click', (e) => {
      const deleteBtn = e.target.closest('.food-item-delete');
      if (!deleteBtn) return;
      const id = deleteBtn.dataset.id;
      const dateKey = dateToKey(currentDate);
      let entries = getDayEntries(dateKey);
      const removed = entries.find((e) => e.id === id);
      entries = entries.filter((e) => e.id !== id);
      setDayEntries(dateKey, entries);
      showToast(`${removed ? removed.name : 'Item'} removed`, '🗑️');
      renderAll();
    });

    // Settings modal
    els.btnSettings.addEventListener('click', () => {
      els.settingGoal.value = settings.calorieGoal;
      els.settingProtein.value = settings.proteinGoal;
      els.settingCarbs.value = settings.carbsGoal;
      els.settingFat.value = settings.fatGoal;
      openModal(els.settingsOverlay);
    });

    els.btnCloseSettings.addEventListener('click', () => {
      closeModal(els.settingsOverlay);
    });

    els.settingsOverlay.addEventListener('click', (e) => {
      if (e.target === els.settingsOverlay) closeModal(els.settingsOverlay);
    });

    // Save settings
    els.settingsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      settings.calorieGoal = parseInt(els.settingGoal.value) || 2000;
      settings.proteinGoal = parseInt(els.settingProtein.value) || 150;
      settings.carbsGoal = parseInt(els.settingCarbs.value) || 250;
      settings.fatGoal = parseInt(els.settingFat.value) || 65;
      saveSettings();
      closeModal(els.settingsOverlay);
      showToast('Settings saved!', '⚙️');
      renderAll();
    });

    // Clear all data
    els.btnClearData.addEventListener('click', () => {
      if (confirm('Are you sure you want to clear all data? This cannot be undone.')) {
        localStorage.removeItem(STORAGE_KEY);
        closeModal(els.settingsOverlay);
        showToast('All data cleared', '🗑️');
        renderAll();
      }
    });

    // Keyboard: Escape to close modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal(els.modalOverlay);
        closeModal(els.settingsOverlay);
      }
    });
  }

  // ---- Utility ----
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ---- Initialize ----
  function init() {
    loadSettings();
    renderQuickChips();
    setupEvents();
    renderAll();

    // Open breakfast by default
    const breakfastCat = document.querySelector('.meal-category[data-category="breakfast"]');
    if (breakfastCat) breakfastCat.classList.add('open');
  }

  // Run when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
