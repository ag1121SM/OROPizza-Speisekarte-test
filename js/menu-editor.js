(function (global) {
  const NEW_ITEM_TEMPLATE = {
    number: '',
    name: 'Neues Gericht',
    description: '',
    note: '',
    price: 0,
    isAvailable: true,
    displayOrder: 0,
    vatRate: 7,
    preparationTime: 0,
  };

  function clone(value) {
    try {
      return structuredClone(value);
    } catch (error) {
      try {
        return JSON.parse(JSON.stringify(value));
      } catch (cloneError) {
        console.warn('Clone failed, returning original reference.', cloneError);
        return value;
      }
    }
  }

  class MenuEditor {
    constructor(options) {
      this.options = options;
      this.root = options.root ?? document.getElementById('menuEditor');
      this.state = {
        isOpen: false,
        selectedCategory: null,
        itemSearch: '',
      };

      this.pendingItemRefs = new Set();

      this.handleClick = this.handleClick.bind(this);
      this.handleSubmit = this.handleSubmit.bind(this);
      this.handleInput = this.handleInput.bind(this);

      if (this.root) {
        this.root.addEventListener('click', this.handleClick);
        this.root.addEventListener('submit', this.handleSubmit);
        this.root.addEventListener('input', this.handleInput);
      }

      const resetBtn = options.resetButton ?? document.getElementById('resetMenuBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          if (
            confirm(
              'Willst du wirklich alle Änderungen verwerfen und die Ausgangsdaten laden?'
            )
          ) {
            const data = this.options.resetMenuDataToDefault();
            this.options.setMenuData(data);
            this.state.selectedCategory = null;
            this.options.clearActiveOrders?.();
            this.persistAndRefresh();
            this.close();
            alert('Ausgangsdaten wurden geladen.');
          }
        });
      }

      const exportBtn = options.exportButton ?? document.getElementById('exportMenuBtn');
      if (exportBtn) {
        exportBtn.addEventListener('click', () => this.exportMenuData());
      }

      const importInput = options.importInput ?? document.getElementById('importMenuInput');
      if (importInput) {
        importInput.addEventListener('change', (event) => this.handleImport(event));
      }

      const overlay = this.root?.querySelector('.menu-editor-overlay');
      const closeBtn = this.root?.querySelector('.menu-editor-close');
      if (overlay) {
        overlay.addEventListener('click', () => this.close());
      }
      if (closeBtn) {
        closeBtn.addEventListener('click', () => this.close());
      }
    }

    open(categoryKey) {
      if (!this.root) return;
      this.state.isOpen = true;
      this.root.classList.add('open');
      document.body.classList.add('menu-editor-open');
      if (categoryKey) {
        this.state.selectedCategory = categoryKey;
        this.options.setCurrentCategory?.(categoryKey);
      }
      this.state.itemSearch = '';
      this.options.ensureCurrentCategory?.();
      this.render();
    }

    close() {
      if (!this.root) return;
      this.state.isOpen = false;
      this.root.classList.remove('open');
      document.body.classList.remove('menu-editor-open');
      this.state.itemSearch = '';
    }

    isOpen() {
      return this.state.isOpen;
    }

    refresh() {
      if (this.state.isOpen) {
        this.render();
      }
    }

    toggle() {
      if (this.state.isOpen) {
        this.close();
      } else {
        this.open();
      }
    }

    render() {
      if (!this.root || !this.state.isOpen) return;
      this.renderSidebar();
      this.renderCategorySection();
      this.renderItemsSection();
    }

    renderSidebar() {
      const list = this.root.querySelector('#editorCategoryList');
      if (!list) return;
      const categories = this.options.getSortedCategories?.() ?? [];
      if (!categories.length) {
        this.state.selectedCategory = null;
        list.innerHTML = '';
        return;
      }
      if (
        !this.state.selectedCategory ||
        !this.options.getMenuData?.()[this.state.selectedCategory]
      ) {
        this.state.selectedCategory = categories[0][0];
        this.options.setCurrentCategory?.(this.state.selectedCategory);
      }

      list.innerHTML = categories
        .map(([key, data], index) => {
          const title = data?.title ?? key;
          const activeClass = key === this.state.selectedCategory ? 'active' : '';
          const upDisabled = index === 0 ? 'disabled' : '';
          const downDisabled = index === categories.length - 1 ? 'disabled' : '';
          const escapedKey = this.helpers.escapeHtml(key);
          return `<li class="editor-category-entry">
            <button type="button" data-action="select-category" data-category="${escapedKey}" class="editor-category-btn ${activeClass}">
              ${this.helpers.escapeHtml(title)}
            </button>
            <div class="editor-category-actions">
              <button type="button" class="editor-order-btn" data-action="move-category-up" data-category="${escapedKey}" ${upDisabled} aria-label="Kategorie nach oben">&uarr;</button>
              <button type="button" class="editor-order-btn" data-action="move-category-down" data-category="${escapedKey}" ${downDisabled} aria-label="Kategorie nach unten">&darr;</button>
            </div>
          </li>`;
        })
        .join('');
    }

    renderCategorySection() {
      const container = this.root.querySelector('#categoryEditor');
      if (!container) return;
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category) {
        container.innerHTML =
          '<div class="menu-editor-empty">Lege links eine Kategorie an oder wähle eine bestehende aus.</div>';
        return;
      }

      const stats = this.getCategoryStats(category);
      const isActive = category.isActive !== false;
      const statusBadge = `<span class="editor-status-badge ${
        isActive ? 'editor-status-badge--active' : 'editor-status-badge--inactive'
      }">${isActive ? 'Aktiv' : 'Inaktiv'}</span>`;
      const formatMultiline = (value) =>
        this.helpers.escapeHtml(value).replace(/\n/g, '<br>');
      const summaryDescription = category.description
        ? `<p class="editor-category-summary__description">${formatMultiline(
            category.description
          )}</p>`
        : '';
      const summaryNote = category.note
        ? `<div class="editor-category-summary__note"><strong>Hinweis im Menü:</strong> ${formatMultiline(
            category.note
          )}</div>`
        : '';
      const availabilityInfo = isActive
        ? 'Kategorie ist sichtbar und kann in der Kasse bestellt werden.'
        : 'Kategorie ist inaktiv und wird im Kassenlayout ausgeblendet.';
      const numberingInfo =
        'Nummern werden automatisch vergeben; bestehende Sondernummern bleiben erhalten.';

      container.innerHTML = `
        <div class="editor-category-summary">
          <div class="editor-category-summary__header">
            <div>
              <h3>${this.helpers.escapeHtml(category.title ?? this.state.selectedCategory)}</h3>
              ${summaryDescription}
            </div>
            ${statusBadge}
          </div>
          <div class="editor-category-summary__stats">
            <div class="editor-summary-stat">
              <span class="editor-summary-stat-value">${stats.total}</span>
              <span class="editor-summary-stat-label">Gerichte</span>
            </div>
            <div class="editor-summary-stat">
              <span class="editor-summary-stat-value">${stats.available}</span>
              <span class="editor-summary-stat-label">Verfügbar</span>
            </div>
            <div class="editor-summary-stat">
              <span class="editor-summary-stat-value">${stats.withSizes}</span>
              <span class="editor-summary-stat-label">Mit Größen</span>
            </div>
            <div class="editor-summary-stat">
              <span class="editor-summary-stat-value">${stats.withPrice}</span>
              <span class="editor-summary-stat-label">Einzelpreis</span>
            </div>
          </div>
          <div class="editor-category-summary__info">
            <span>${availabilityInfo}</span>
            <span>${numberingInfo}</span>
          </div>
          ${summaryNote}
        </div>
        <h3>Kategorie bearbeiten</h3>
        <form id="categoryForm" class="editor-form" data-category-key="${this.helpers.escapeHtml(
          this.state.selectedCategory
        )}">
          <label>
            Technischer Name
            <input type="text" name="key" required value="${this.helpers.escapeHtml(
              this.state.selectedCategory
            )}">
          </label>
          <label>
            Titel
            <input type="text" name="title" required value="${this.helpers.escapeHtml(
              category.title ?? ''
            )}">
          </label>
          <label>
            Beschreibung (optional)
            <textarea name="description" placeholder="z. B. Zusatzinfos für das Team">${this.helpers.escapeTextarea(
              category.description ?? ''
            )}</textarea>
          </label>
          <label>
            Hinweis für Kassenansicht (optional)
            <textarea name="note" placeholder="wird prominent in der Kategorie angezeigt">${this.helpers.escapeTextarea(
              category.note ?? ''
            )}</textarea>
          </label>
          <label>
            Anzeige-Reihenfolge
            <input type="number" name="displayOrder" value="${this.helpers.escapeHtml(
              String(category.displayOrder ?? 0)
            )}">
          </label>
          <label class="editor-checkbox">
            <input type="checkbox" name="isActive" ${
              category.isActive === false ? '' : 'checked'
            }>
            Kategorie aktiv
          </label>
          <div class="category-form-actions">
            <button type="submit" class="btn-primary">Speichern</button>
            <button type="button" class="btn-danger" data-action="delete-category" data-category="${this.helpers.escapeHtml(
              this.state.selectedCategory
            )}">Kategorie löschen</button>
          </div>
        </form>
      `;
    }

    renderItemsSection() {
      const container = this.root.querySelector('#itemsEditor');
      if (!container) return;
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category) {
        container.innerHTML = '';
        return;
      }

      if (!Array.isArray(category.items)) {
        category.items = [];
      }
      this.sortCategoryItems(category);
      const items = category.items;
      const totalItems = items.length;
      const hasPendingItem = items.some((item) => this.pendingItemRefs.has(item));
      const searchValue = this.state.itemSearch ?? '';
      const normalizedSearch = searchValue.trim().toLowerCase();
      const effectiveSearch = normalizedSearch.startsWith('#')
        ? normalizedSearch.slice(1)
        : normalizedSearch;
      const entries = items.map((item, index) => ({ item, index }));
      const filteredEntries = effectiveSearch
        ? entries.filter(({ item }) => this.itemMatchesSearch(item, effectiveSearch))
        : entries;
      const filteredCount = filteredEntries.length;
      const cards = filteredEntries
        .map(({ item, index }) =>
          this.renderItemCard(item, index, this.state.selectedCategory, totalItems)
        )
        .join('');
      const stats = this.getCategoryStats(category);
      const emptyState = totalItems
        ? `<div class="menu-editor-empty">Keine Treffer für „${this.helpers.escapeHtml(
            searchValue.trim()
          )}“.</div>`
        : '<div class="menu-editor-empty">Noch keine Gerichte vorhanden.</div>';

      container.innerHTML = `
        <div class="editor-items-header">
          <div>
            <h3>Gerichte verwalten</h3>
            <p class="menu-editor-hint editor-items-hint">
              Pflege Namen, Preise, Beschreibungen und optionale Größen. Für Sonderfälle steht die JSON-Bearbeitung unten zur Verfügung.
            </p>
          </div>
          <div class="editor-items-actions">
            <button type="button" class="btn-primary" data-action="create-empty-item">Gericht hinzufügen</button>
            <button type="button" class="btn-secondary" data-action="cancel-item-creation" ${
              hasPendingItem ? '' : 'disabled'
            }>Abbrechen</button>
          </div>
        </div>
        <div class="editor-items-toolbar">
          <div class="editor-items-search">
            <input type="search" data-role="item-search" placeholder="Gerichte durchsuchen (z. B. &quot;Salami&quot; oder &quot;#23&quot;)" value="${this.helpers.escapeHtml(
              searchValue
            )}">
            ${
              searchValue.trim()
                ? '<button type="button" class="btn-secondary btn-compact" data-action="clear-item-search">Zurücksetzen</button>'
                : ''
            }
          </div>
          <div class="editor-items-stats">
            <span><strong>${filteredCount}</strong> von ${totalItems} Gerichten sichtbar</span>
            <span>${stats.available} verfügbar</span>
            <span>${stats.withSizes} mit Größen</span>
          </div>
        </div>
        <div class="editor-items-list">
          ${cards || emptyState}
        </div>
      `;
    }

    renderItemCard(item, index, categoryKey, totalCount) {
      const escapedIndex = this.helpers.escapeHtml(String(index));
      const simplePrice = this.helpers.getMenuItemPriceLabel(item);
      const description = item?.description ?? '';
      const note = item?.note ?? '';
      const hasSizes = Array.isArray(item?.sizes) && item.sizes.length > 0;
      const sizesMarkup = this.renderSizeRows(item, index);
      const advancedJson = this.helpers.escapeTextarea(JSON.stringify(item, null, 2));
      const isAlcoholic = this.isAlcoholicItem(item, categoryKey);
      const showAlcoholInfo = true;
      const isFirst = index === 0;
      const isLast = totalCount <= 1 || index === totalCount - 1;
      const upDisabledAttr = isFirst ? 'disabled' : '';
      const downDisabledAttr = isLast ? 'disabled' : '';
      const alcoholBadge = showAlcoholInfo
        ? `<span class="editor-item-badge editor-item-badge--alcohol" data-role="alcohol-badge" style="${
            isAlcoholic ? '' : 'display:none;'
          }">Alkohol</span>`
        : '';
      const alcoholHintTextActive = 'Dieses Produkt ist als alkoholhaltig markiert. Entferne den Haken, falls das nicht zutrifft.';
      const alcoholHintTextInactive = 'Aktiviere das Kontrollkästchen, wenn das Produkt Alkohol enthält.';
      const alcoholHint = showAlcoholInfo
        ? `<div class="editor-item-hint${isAlcoholic ? ' editor-item-hint--alcohol' : ''}" data-role="alcohol-hint">${
            isAlcoholic ? alcoholHintTextActive : alcoholHintTextInactive
          }</div>`
        : '';

      return `
        <article class="editor-item" data-index="${escapedIndex}">
          <header class="editor-item-header">
            <div class="editor-item-title">
              ${item?.number ? `<span class="editor-item-number">#${this.helpers.escapeHtml(item.number)}</span>` : ''}
              <strong>${this.helpers.escapeHtml(item?.name ?? `Gericht ${index + 1}`)}</strong>
              ${alcoholBadge}
            </div>
            <div class="editor-item-controls">
              ${
                simplePrice
                  ? `<span class="editor-item-price">${this.helpers.escapeHtml(simplePrice)}</span>`
                  : ''
              }
              <div class="editor-item-control-buttons">
                <button type="button" class="editor-order-btn" data-action="move-item-up" data-index="${escapedIndex}" ${upDisabledAttr} aria-label="Gericht nach oben">&uarr;</button>
                <button type="button" class="editor-order-btn" data-action="move-item-down" data-index="${escapedIndex}" ${downDisabledAttr} aria-label="Gericht nach unten">&darr;</button>
                <button type="button" class="btn-secondary btn-compact" data-action="duplicate-item" data-index="${escapedIndex}">Duplizieren</button>
                <button type="button" class="btn-danger btn-compact" data-action="delete-item" data-index="${escapedIndex}">Löschen</button>
              </div>
            </div>
          </header>

          <form class="editor-item-form" data-role="item-form" data-index="${escapedIndex}">
            <div class="editor-item-grid">
              <label>
                Nummer
                <input type="text" value="${this.helpers.escapeHtml(item?.number ?? '')}" disabled readonly>
                <span class="field-hint">Wird automatisch vergeben.</span>
              </label>
              <label>
                Name *
                <input type="text" name="name" required value="${this.helpers.escapeHtml(item?.name ?? '')}">
              </label>
              <label>
                Einzelpreis
                <input type="number" step="0.01" name="price" value="${this.helpers.escapeHtml(
                  typeof item?.price === 'number' ? String(item.price) : ''
                )}" ${hasSizes ? 'placeholder="Wird durch Größen ersetzt"' : ''}>
                <span class="field-hint">Leer lassen, wenn Größen verwendet werden.</span>
              </label>
              <label>
                MwSt (%)
                <input type="number" step="0.01" name="vatRate" value="${this.helpers.escapeHtml(
                  typeof item?.vatRate === 'number' ? String(item.vatRate) : '7'
                )}">
              </label>
              <label>
                Anzeige-Reihenfolge
                <input type="number" name="displayOrder" value="${this.helpers.escapeHtml(
                  typeof item?.displayOrder === 'number' ? String(item.displayOrder) : '0'
                )}">
              </label>
              <label>
                Zubereitungszeit (Minuten)
                <input type="number" name="preparationTime" value="${this.helpers.escapeHtml(
                  typeof item?.preparationTime === 'number' ? String(item.preparationTime) : '0'
                )}">
              </label>
              <label class="editor-checkbox">
                <input type="checkbox" name="isAvailable" ${item?.isAvailable === false ? '' : 'checked'}>
                Gericht verfügbar
              </label>
              <label class="editor-checkbox">
                <input type="checkbox" name="isAlcoholic" ${isAlcoholic ? 'checked' : ''}>
                Alkoholhaltig
              </label>
            </div>

            <label>
              Beschreibung
              <textarea name="description" placeholder="Interne Info oder kurze Beschreibung">${this.helpers.escapeTextarea(
                description
              )}</textarea>
            </label>

            <label>
              Hinweis im Menü (z. B. Allergene)
              <textarea name="note" placeholder="Wird farblich hervorgehoben">${this.helpers.escapeTextarea(
                note
              )}</textarea>
            </label>

            ${alcoholHint}

            <div class="editor-sizes" data-index="${escapedIndex}">
              <div class="editor-sizes-header">
                <h4>Größen (optional)</h4>
                <button type="button" class="btn-secondary" data-action="add-size" data-index="${escapedIndex}">Größe hinzufügen</button>
              </div>
              <div class="editor-sizes-list">
                ${sizesMarkup}
              </div>
              <p class="field-hint">Wenn mindestens eine Größe angegeben ist, wird der Einzelpreis ignoriert.</p>
            </div>

            <div class="editor-item-actions">
              <button type="submit" class="btn-primary">Speichern</button>
            </div>
          </form>

          <details class="editor-item-advanced">
            <summary>Erweiterte JSON-Bearbeitung</summary>
            <textarea class="editor-item-json" data-index="${escapedIndex}" spellcheck="false">${advancedJson}</textarea>
            <div class="editor-item-actions">
              <button type="button" class="btn-secondary" data-action="save-item-json" data-index="${escapedIndex}">JSON anwenden</button>
            </div>
          </details>
        </article>
      `;
    }

    renderSizeRows(item, index) {
      if (!Array.isArray(item?.sizes) || !item.sizes.length) {
        return `<div class="editor-sizes-empty">Noch keine Größen vorhanden.</div>`;
      }
      return item.sizes
        .map((size, sizeIndex) => {
          const idx = this.helpers.escapeHtml(String(sizeIndex));
          return `
            <div class="editor-size-row" data-size-index="${idx}">
              <input type="text" name="sizeName" placeholder="Name" value="${this.helpers.escapeHtml(
                size?.name ?? ''
              )}">
              <input type="number" step="0.01" name="sizePrice" placeholder="Preis" value="${this.helpers.escapeHtml(
                typeof size?.price === 'number' ? String(size.price) : ''
              )}">
              <button type="button" class="btn-danger-outline" data-action="remove-size" data-index="${this.helpers.escapeHtml(
                String(index)
              )}" data-size-index="${idx}" title="Größe entfernen">✕</button>
            </div>
          `;
        })
        .join('');
    }

    handleClick(event) {
      const action = event.target.getAttribute('data-action');
      if (!action) return;

      switch (action) {
        case 'close-editor':
          this.close();
          break;
        case 'select-category':
          this.selectCategory(event.target.dataset.category);
          break;
        case 'move-category-up':
          this.moveCategory(event.target.dataset.category, -1);
          break;
        case 'move-category-down':
          this.moveCategory(event.target.dataset.category, 1);
          break;
        case 'delete-category':
          this.deleteCategory(event.target.dataset.category);
          break;
        case 'cancel-add-category':
          this.cancelAddCategory();
          break;
        case 'create-empty-item':
          this.createEmptyItem();
          break;
        case 'cancel-item-creation':
          this.cancelItemCreation();
          break;
        case 'clear-item-search':
          this.state.itemSearch = '';
          this.renderItemsSection();
          break;
        case 'delete-item':
          this.deleteItem(parseInt(event.target.dataset.index, 10));
          break;
        case 'duplicate-item':
          this.duplicateItem(parseInt(event.target.dataset.index, 10));
          break;
        case 'move-item-up':
          this.moveItem(parseInt(event.target.dataset.index, 10), -1);
          break;
        case 'move-item-down':
          this.moveItem(parseInt(event.target.dataset.index, 10), 1);
          break;
        case 'add-size':
          this.addSizeRow(parseInt(event.target.dataset.index, 10));
          break;
        case 'remove-size':
          this.removeSizeRow(
            parseInt(event.target.dataset.index, 10),
            parseInt(event.target.dataset.sizeIndex, 10)
          );
          break;
        case 'save-item-json':
          this.saveItemFromJson(parseInt(event.target.dataset.index, 10));
          break;
        default:
          break;
      }
    }

    handleSubmit(event) {
      if (event.target.matches('#addCategoryForm')) {
        event.preventDefault();
        this.addCategory(event.target);
        return;
      }
      if (event.target.matches('#categoryForm')) {
        event.preventDefault();
        this.saveCategory(event.target);
        return;
      }
      if (event.target.matches('form[data-role="item-form"]')) {
        event.preventDefault();
        const index = parseInt(event.target.dataset.index, 10);
        this.saveItemFromForm(index, event.target);
      }
    }

    handleInput(event) {
      if (event.target.matches('[data-role="item-search"]')) {
        this.state.itemSearch = event.target.value ?? '';
        this.renderItemsSection();
        return;
      }
      if (event.target.name === 'isAlcoholic') {
        this.handleAlcoholToggle(event);
        return;
      }
      if (!event.target.closest('.editor-size-row')) return;
      const container = event.target.closest('.editor-sizes');
      if (!container) return;
      const emptyNotice = container.querySelector('.editor-sizes-empty');
      const hasRows = container.querySelectorAll('.editor-size-row').length > 0;
      if (emptyNotice) {
        emptyNotice.style.display = hasRows ? 'none' : '';
      }
    }

    selectCategory(categoryKey) {
      if (!categoryKey) return;
      this.state.selectedCategory = categoryKey;
      this.state.itemSearch = '';
      this.options.setCurrentCategory?.(categoryKey);
      this.options.ensureCurrentCategory?.();
      this.options.refreshMenuUI?.();
      this.render();
    }

    addCategory(form) {
      const key = form.elements['key'].value.trim();
      const title = form.elements['title'].value.trim();
      if (!key || !title) {
        alert('Bitte technischen Namen und Titel angeben.');
        return;
      }
      const data = this.options.getMenuData?.() ?? {};
      if (data[key]) {
        alert('Es existiert bereits eine Kategorie mit diesem Namen.');
        return;
      }
      const nextOrder = this.getNextCategoryDisplayOrder(data);
      const newCategory = clone({
        title,
        description: '',
        note: '',
        displayOrder: nextOrder,
        isActive: true,
        items: [],
      });
      data[key] = newCategory;
      this.rebalanceCategoryDisplayOrder(data);
      this.options.setMenuData?.(data);
      this.state.selectedCategory = key;
      this.state.itemSearch = '';
      this.persistAndRefresh();
      this.options.setCurrentCategory?.(key);
      this.options.ensureCurrentCategory?.();
      form.reset();
    }

    cancelAddCategory() {
      const form = this.root?.querySelector('#addCategoryForm');
      if (!form) return;
      form.reset();
      const firstInput = form.querySelector('input');
      firstInput?.focus();
    }

    saveCategory(form) {
      const originalKey = form.dataset.categoryKey;
      const data = this.options.getMenuData?.() ?? {};
      const category = data[originalKey];
      if (!category) {
        alert('Kategorie nicht gefunden.');
        return;
      }
      const newKey = form.elements['key'].value.trim();
      const newTitle = form.elements['title'].value.trim();
      if (!newKey || !newTitle) {
        alert('Bitte technischen Namen und Titel angeben.');
        return;
      }

      const description = form.elements['description'].value.trim();
      const note = form.elements['note'].value.trim();
      const displayOrder = parseInt(form.elements['displayOrder'].value, 10);
      const isActive = form.elements['isActive'].checked;

      category.title = newTitle;
      if (description) {
        category.description = description;
      } else {
        delete category.description;
      }
      if (note) {
        category.note = note;
      } else {
        delete category.note;
      }
      category.displayOrder = Number.isNaN(displayOrder) ? 0 : displayOrder;
      category.isActive = isActive;

      if (newKey !== originalKey) {
        if (data[newKey]) {
          alert('Es existiert bereits eine Kategorie mit diesem Namen.');
          return;
        }
        data[newKey] = category;
        delete data[originalKey];
        this.options.setMenuData?.(data);
        if (this.state.selectedCategory === originalKey) {
          this.state.selectedCategory = newKey;
        }
        this.state.itemSearch = '';
        this.options.setCurrentCategory?.(newKey);
      }

      this.persistAndRefresh();
    }

    deleteCategory(categoryKey) {
      if (!categoryKey) return;
      const data = this.options.getMenuData?.() ?? {};
      if (!data[categoryKey]) return;
      if (
        !confirm(
          'Kategorie wirklich löschen? Alle zugehörigen Gerichte gehen verloren.'
        )
      ) {
        return;
      }
      delete data[categoryKey];
      this.rebalanceCategoryDisplayOrder(data);
      this.options.setMenuData?.(data);
      this.state.selectedCategory = null;
      this.state.itemSearch = '';
      this.options.clearActiveOrders?.();
      this.persistAndRefresh();
    }

    moveCategory(categoryKey, direction) {
      if (!categoryKey || !direction) return;
      const data = this.options.getMenuData?.() ?? {};
      if (!data[categoryKey]) return;
      const entries = Object.keys(data).map((key) => ({
        key,
        order: typeof data[key]?.displayOrder === 'number' ? data[key].displayOrder : 0,
        title: data[key]?.title ?? key,
      }));
      entries.sort((a, b) => {
        if (a.order !== b.order) {
          return a.order - b.order;
        }
        return a.title.localeCompare(b.title, 'de', { sensitivity: 'base' });
      });
      const index = entries.findIndex((entry) => entry.key === categoryKey);
      if (index === -1) return;
      const offset = Number(direction);
      if (!offset || Number.isNaN(offset)) return;
      const targetIndex = index + offset;
      if (targetIndex < 0 || targetIndex >= entries.length) return;
      const [moved] = entries.splice(index, 1);
      entries.splice(targetIndex, 0, moved);
      entries.forEach((entry, idx) => {
        if (data[entry.key]) {
          data[entry.key].displayOrder = idx * 10;
        }
      });
      this.options.setMenuData?.(data);
      this.state.selectedCategory = categoryKey;
      this.persistAndRefresh();
    }

    rebalanceCategoryDisplayOrder(data) {
      if (!data || typeof data !== 'object') return;
      const entries = Object.keys(data).map((key) => ({
        key,
        order: typeof data[key]?.displayOrder === 'number' ? data[key].displayOrder : 0,
        title: data[key]?.title ?? key,
      }));
      entries.sort((a, b) => {
        if (a.order !== b.order) {
          return a.order - b.order;
        }
        return a.title.localeCompare(b.title, 'de', { sensitivity: 'base' });
      });
      entries.forEach((entry, idx) => {
        const category = data[entry.key];
        if (category) {
          category.displayOrder = idx * 10;
        }
      });
    }

    getNextCategoryDisplayOrder(data) {
      if (!data || typeof data !== 'object') {
        return 0;
      }
      const values = Object.values(data)
        .map((category) =>
          typeof category?.displayOrder === 'number' ? category.displayOrder : null
        )
        .filter((value) => value !== null);
      if (!values.length) {
        return 0;
      }
      return Math.max(...values) + 10;
    }

    createEmptyItem() {
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category) return;
      if (!Array.isArray(category.items)) {
        category.items = [];
      }

      const newItem = clone(NEW_ITEM_TEMPLATE);
      newItem.displayOrder = this.getNextItemDisplayOrder(category);
      this.pendingItemRefs.add(newItem);
      category.items.push(newItem);
      this.state.itemSearch = '';
      this.persistAndRefresh(false);
      this.render();
      this.scrollToItem(category.items.length - 1);
    }

    cancelItemCreation() {
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category || !Array.isArray(category.items)) {
        return;
      }

      for (let i = category.items.length - 1; i >= 0; i -= 1) {
        const item = category.items[i];
        if (!this.pendingItemRefs.has(item)) {
          continue;
        }
        category.items.splice(i, 1);
        this.pendingItemRefs.delete(item);
        this.rebalanceItemDisplayOrder(category);
        this.persistAndRefresh();
        return;
      }
    }

    isAlcoholicItem(item, categoryKey) {
      if (!item) return false;
      if (typeof item.isAlcoholic === 'boolean') {
        return item.isAlcoholic;
      }
      const detector = this.options.isAlcoholicMenuItem;
      if (typeof detector === 'function') {
        return detector(item, categoryKey);
      }
      return false;
    }

    handleAlcoholToggle(event) {
      const checkbox = event.target;
      const form = checkbox.closest('form[data-role="item-form"]');
      if (!form) return;
      const index = parseInt(form.dataset.index, 10);
      if (Number.isNaN(index)) return;
      const card = form.closest('.editor-item');
      this.updateAlcoholPreview(card, checkbox.checked);

      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category || !Array.isArray(category.items)) return;
      const item = category.items[index];
      if (!item) return;

      if (checkbox.checked) {
        item.isAlcoholic = true;
      } else {
        const detector = this.options.isAlcoholicMenuItem;
        if (typeof detector === 'function') {
          const probe = clone(item);
          delete probe.isAlcoholic;
          const autoDetected = detector(probe, this.state.selectedCategory);
          if (autoDetected) {
            item.isAlcoholic = false;
          } else {
            delete item.isAlcoholic;
          }
        } else {
          delete item.isAlcoholic;
        }
      }

      this.options.refreshMenuUI?.();
    }

    updateAlcoholPreview(card, isAlcoholic) {
      if (!card) return;
      const badge = card.querySelector('[data-role="alcohol-badge"]');
      if (badge) {
        badge.style.display = isAlcoholic ? '' : 'none';
      }
      const hint = card.querySelector('[data-role="alcohol-hint"]');
      if (hint) {
        hint.classList.toggle('editor-item-hint--alcohol', isAlcoholic);
        hint.textContent = isAlcoholic
          ? 'Dieses Produkt ist als alkoholhaltig markiert. Entferne den Haken, falls das nicht zutrifft.'
          : 'Aktiviere das Kontrollkästchen, wenn das Produkt Alkohol enthält.';
      }
    }

    // Keeps numbering consecutive across all categories while respecting offers and custom codes.
    recalculateItemNumbers() {
      const data = this.options.getMenuData?.();
      if (!data || typeof data !== 'object') {
        return;
      }

      const entries = Object.entries(data);
      let nextNumber = 1;

      entries.forEach(([categoryKey, category]) => {
        if (!category || !Array.isArray(category.items)) {
          return;
        }

        category.items.forEach((item) => {
          const mode = this.resolveNumberingMode(item, categoryKey, category);
          if (mode === 'clear') {
            if (item && 'number' in item) {
              delete item.number;
            }
            return;
          }
          if (mode === 'keep') {
            return;
          }
          if (!item) {
            return;
          }
          item.number = String(nextNumber++);
        });
      });
    }

    // Determines how a single item participates in automatic numbering.
    resolveNumberingMode(item, categoryKey, category) {
      if (!item) {
        return 'skip';
      }

      if (item.autoNumbering === false || item.keepNumber === true) {
        return 'keep';
      }

      const categoryTitle = category?.title ?? '';
      if (item.offerKey || categoryKey === 'angebote' || /angebot/i.test(categoryTitle)) {
        return 'clear';
      }

      const rawValue = item.number;
      if (rawValue !== undefined && rawValue !== null) {
        const strValue = rawValue.toString().trim();
        if (strValue && !/^[0-9]+$/.test(strValue)) {
          return 'keep';
        }
      }

      return 'assign';
    }

    deleteItem(index) {
      if (Number.isNaN(index)) return;
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category || !Array.isArray(category.items)) return;
      if (!confirm('Gericht wirklich löschen?')) return;
      const item = category.items[index];
      if (item) {
        this.pendingItemRefs.delete(item);
      }
      category.items.splice(index, 1);
      this.rebalanceItemDisplayOrder(category);
      this.persistAndRefresh();
    }

    moveItem(index, direction) {
      if (Number.isNaN(index)) return;
      const offset = Number(direction);
      if (!offset || Number.isNaN(offset)) return;
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category || !Array.isArray(category.items)) return;
      const items = category.items;
      const targetIndex = index + offset;
      if (targetIndex < 0 || targetIndex >= items.length) return;
      const [moved] = items.splice(index, 1);
      items.splice(targetIndex, 0, moved);
      this.rebalanceItemDisplayOrder(category);
      this.persistAndRefresh();
      this.scrollToItem(targetIndex);
    }

    duplicateItem(index) {
      if (Number.isNaN(index)) return;
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category || !Array.isArray(category.items)) return;
      const originalItem = category.items[index];
      if (!originalItem) return;
      const duplicated = clone(originalItem);
      if (duplicated && typeof duplicated === 'object') {
        delete duplicated.number;
        if (Array.isArray(duplicated.sizes)) {
          duplicated.sizes = duplicated.sizes.map((size) =>
            size && typeof size === 'object' ? { ...size } : size
          );
        }
      }
      category.items.splice(index + 1, 0, duplicated);
      this.rebalanceItemDisplayOrder(category);
      this.persistAndRefresh();
      this.scrollToItem(index + 1);
    }

    rebalanceItemDisplayOrder(category) {
      if (!category || !Array.isArray(category.items)) return;
      category.items.forEach((item, idx) => {
        if (item && typeof item === 'object') {
          item.displayOrder = (idx + 1) * 10;
        }
      });
    }

    sortCategoryItems(category) {
      if (!category || !Array.isArray(category.items)) return;
      category.items.sort((a, b) => {
        const orderA =
          typeof a?.displayOrder === 'number' ? a.displayOrder : Number.MAX_SAFE_INTEGER;
        const orderB =
          typeof b?.displayOrder === 'number' ? b.displayOrder : Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) {
          return orderA - orderB;
        }
        const numberA = (a?.number ?? '').toString();
        const numberB = (b?.number ?? '').toString();
        return numberA.localeCompare(numberB, 'de', { sensitivity: 'base', numeric: true });
      });
    }

    sortAllCategoryItems() {
      const data = this.options.getMenuData?.();
      if (!data || typeof data !== 'object') return;
      Object.values(data).forEach((category) => this.sortCategoryItems(category));
    }

    getCategoryStats(category) {
      const stats = {
        total: 0,
        available: 0,
        withSizes: 0,
        withPrice: 0,
      };
      if (!category || !Array.isArray(category.items)) {
        return stats;
      }
      stats.total = category.items.length;
      category.items.forEach((item) => {
        if (!item || typeof item !== 'object') {
          return;
        }
        if (item.isAvailable !== false) {
          stats.available += 1;
        }
        if (Array.isArray(item.sizes) && item.sizes.length) {
          stats.withSizes += 1;
        }
        if (typeof item.price === 'number' && Number.isFinite(item.price)) {
          stats.withPrice += 1;
        }
      });
      return stats;
    }

    itemMatchesSearch(item, term) {
      if (!term) return true;
      if (!item || typeof item !== 'object') return false;
      const tokens = term
        .split(/\s+/)
        .map((value) => value.trim())
        .filter(Boolean);
      if (!tokens.length) return true;

      const haystacks = [];
      const collect = (value) => {
        if (value === null || value === undefined) return;
        const str = value.toString().toLowerCase();
        if (str) {
          haystacks.push(str);
        }
      };

      collect(item.number);
      collect(item.name);
      collect(item.description);
      collect(item.note);

      if (Array.isArray(item.sizes)) {
        item.sizes.forEach((size) => {
          collect(size?.name);
        });
      }

      if (Array.isArray(item.optionGroups)) {
        item.optionGroups.forEach((group) => {
          collect(group?.label);
          if (Array.isArray(group?.options)) {
            group.options.forEach((option) => collect(option));
          }
          if (Array.isArray(group?.choices)) {
            group.choices.forEach((choice) => collect(choice?.label ?? choice));
          }
        });
      }

      return tokens.every((token) => {
        if (!token) return true;
        return haystacks.some((value) => value.includes(token));
      });
    }

    getNextItemDisplayOrder(category) {
      if (!category || !Array.isArray(category.items) || !category.items.length) {
        return 10;
      }
      const values = category.items
        .map((item) => (typeof item?.displayOrder === 'number' ? item.displayOrder : null))
        .filter((value) => value !== null);
      if (!values.length) {
        return (category.items.length + 1) * 10;
      }
      return Math.max(...values) + 10;
    }

    removeSizeRow(index, sizeIndex) {
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category || !Array.isArray(category.items)) return;
      const item = category.items[index];
      if (!item || !Array.isArray(item.sizes)) return;
      item.sizes.splice(sizeIndex, 1);
      if (!item.sizes.length) {
        delete item.sizes;
      }
      this.persistAndRefresh(false);
      this.render();
      this.scrollToItem(index);
    }

    saveItemFromForm(index, form) {
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category || !Array.isArray(category.items)) return;
      const originalItem = category.items[index];
      if (!originalItem) return;

      const formData = new FormData(form);
      const updated = clone(originalItem);
      updated.name = (formData.get('name') ?? '').toString().trim();
      if (!updated.name) {
        alert('Bitte einen Namen angeben.');
        return;
      }

      const description = formData.get('description')?.toString().trim() ?? '';
      const note = formData.get('note')?.toString().trim() ?? '';
      if (description) {
        updated.description = description;
      } else {
        delete updated.description;
      }
      if (note) {
        updated.note = note;
      } else {
        delete updated.note;
      }

      const priceValue = formData.get('price');
      const priceNumber = priceValue !== null && priceValue !== ''
        ? parseFloat(priceValue)
        : null;
      if (priceNumber !== null && !Number.isNaN(priceNumber)) {
        updated.price = Number(priceNumber.toFixed(2));
      } else if (!updated.sizes || !updated.sizes.length) {
        delete updated.price;
      }

      const vatRate = parseFloat(formData.get('vatRate'));
      if (!Number.isNaN(vatRate)) {
        updated.vatRate = Number(vatRate.toFixed(2));
      } else {
        delete updated.vatRate;
      }

      const displayOrder = parseInt(formData.get('displayOrder'), 10);
      updated.displayOrder = Number.isNaN(displayOrder) ? 0 : displayOrder;

      const prepTime = parseInt(formData.get('preparationTime'), 10);
      updated.preparationTime = Number.isNaN(prepTime) ? 0 : prepTime;

      updated.isAvailable = formData.get('isAvailable') !== null;

      const isAlcoholicChecked = formData.get('isAlcoholic') !== null;
      if (isAlcoholicChecked) {
        updated.isAlcoholic = true;
      } else {
        const detector = this.options.isAlcoholicMenuItem;
        if (typeof detector === 'function') {
          const probe = clone(updated);
          delete probe.isAlcoholic;
          const autoDetected = detector(probe, this.state.selectedCategory);
          if (autoDetected) {
            updated.isAlcoholic = false;
          } else {
            delete updated.isAlcoholic;
          }
        } else {
          delete updated.isAlcoholic;
        }
      }

      const sizesContainer = form.querySelector('.editor-sizes-list');
      if (sizesContainer) {
        const sizeRows = Array.from(
          sizesContainer.querySelectorAll('.editor-size-row')
        );
        const newSizes = sizeRows
          .map((row) => {
            const nameInput = row.querySelector('input[name="sizeName"]');
            const priceInput = row.querySelector('input[name="sizePrice"]');
            const name = nameInput?.value.trim() ?? '';
            const rawPrice = priceInput?.value;
            if (!name) return null;
            const price = rawPrice === '' || rawPrice === undefined ? null : parseFloat(rawPrice);
            if (price === null || Number.isNaN(price)) return null;
            return { name, price: Number(price.toFixed(2)) };
          })
          .filter(Boolean);
        if (newSizes.length) {
          updated.sizes = newSizes;
          delete updated.price;
        } else if (updated.sizes) {
          delete updated.sizes;
        }
      }

      category.items[index] = updated;
      this.pendingItemRefs.delete(originalItem);
      this.persistAndRefresh(false);
      this.render();
      this.scrollToItem(index);
    }

    saveItemFromJson(index) {
      const textarea = this.root.querySelector(
        `.editor-item-json[data-index="${index}"]`
      );
      if (!textarea) return;
      try {
        const parsed = JSON.parse(textarea.value);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('JSON muss ein Objekt sein.');
        }
        const data = this.options.getMenuData?.() ?? {};
        const category = data[this.state.selectedCategory];
        if (!category || !Array.isArray(category.items)) return;
        const originalItem = category.items[index];
        if (typeof parsed.displayOrder !== 'number') {
          parsed.displayOrder = (index + 1) * 10;
        }
        category.items[index] = parsed;
        this.pendingItemRefs.delete(originalItem);
        this.persistAndRefresh(false);
        this.render();
        this.scrollToItem(index);
      } catch (error) {
        alert('JSON konnte nicht gespeichert werden: ' + error.message);
      }
    }

    addSizeRow(index) {
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category || !Array.isArray(category.items)) return;
      const item = category.items[index];
      if (!item) return;
      if (!Array.isArray(item.sizes)) {
        item.sizes = [];
      }
      item.sizes.push({ name: '', price: 0 });
      this.persistAndRefresh(false);
      this.render();
      this.scrollToItem(index);
    }

    removeSizeRow(index, sizeIndex) {
      if (Number.isNaN(index) || Number.isNaN(sizeIndex)) return;
      const data = this.options.getMenuData?.() ?? {};
      const category = data[this.state.selectedCategory];
      if (!category || !Array.isArray(category.items)) return;
      const item = category.items[index];
      if (!item || !Array.isArray(item.sizes)) return;
      item.sizes.splice(sizeIndex, 1);
      if (!item.sizes.length) {
        delete item.sizes;
      }
      this.persistAndRefresh(false);
      this.render();
      this.scrollToItem(index);
    }

    scrollToItem(index) {
      const card = this.root.querySelector(`.editor-item[data-index="${index}"]`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('editor-item--highlight');
        setTimeout(() => card.classList.remove('editor-item--highlight'), 1200);
      }
    }

    exportMenuData() {
      try {
        const snapshot = this.options.exportMenuDataSnapshot?.();
        const dataStr = JSON.stringify(snapshot, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const timestamp = new Date().toISOString().split('T')[0];
        link.href = url;
        link.download = `oro-menu-${timestamp}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch (error) {
        alert('Export fehlgeschlagen: ' + error.message);
      }
    }

    handleImport(event) {
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        try {
          const parsed = JSON.parse(loadEvent.target.result);
          const data = this.options.importMenuData?.(parsed);
          this.options.setMenuData?.(data);
          this.state.selectedCategory = null;
          this.options.clearActiveOrders?.();
          this.persistAndRefresh();
          this.close();
          alert('Menü erfolgreich importiert.');
        } catch (error) {
          alert('Import fehlgeschlagen: ' + error.message);
        } finally {
          event.target.value = '';
        }
      };
      reader.readAsText(file);
    }

    persistAndRefresh(reRender = true) {
      this.sortAllCategoryItems();
      this.recalculateItemNumbers();
      this.options.persistMenuData?.();
      this.options.refreshMenuUI?.();
      this.cleanupPendingItemRefs();
      if (reRender) {
        this.render();
      }
    }

    cleanupPendingItemRefs() {
      if (!this.pendingItemRefs.size) {
        return;
      }
      const data = this.options.getMenuData?.();
      if (!data || typeof data !== 'object') {
        this.pendingItemRefs.clear();
        return;
      }
      const activeItems = new Set();
      Object.values(data).forEach((category) => {
        if (!category || !Array.isArray(category.items)) {
          return;
        }
        category.items.forEach((item) => activeItems.add(item));
      });
      const toRemove = [];
      this.pendingItemRefs.forEach((item) => {
        if (!activeItems.has(item)) {
          toRemove.push(item);
        }
      });
      toRemove.forEach((item) => this.pendingItemRefs.delete(item));
    }

    get helpers() {
      return {
        escapeHtml: this.options.escapeHtml ?? ((value) => value),
        escapeTextarea: this.options.escapeTextarea ?? ((value) => value),
        formatCurrency: this.options.formatCurrency ?? ((value) => value),
        getMenuItemPriceLabel: this.options.getMenuItemPriceLabel ?? (() => ''),
      };
    }
  }

  global.MenuEditor = MenuEditor;
})(window);
