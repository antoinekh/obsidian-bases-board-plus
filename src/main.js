import { Plugin, Menu, Modal, Notice, Platform, Scope, TFile, apiVersion, getFrontMatterInfo, parseYaml, setIcon } from 'obsidian';
import { MIN_VERSION, supported, contextFor, planOrder, dropSlot, applyOrder, reorder } from './order.js';
import { CompactLayout, slotForRows, boundaryForRows } from './layout.js';
import { CollapsedStore, ColumnCollapse, dropKeys, groupKey, renameKeys, viewKey } from './collapse.js';
import { ScrollMemory } from './scroll.js';
import { ColumnDates } from './dates.js';
import { BoardDecor, decorOptions } from './decor.js';
import { BOARD_KEY, addBoardItem, boardOverrides, createBoardModal, setBoardLimits, withBoard } from './board-settings.js';
import { TagFilter } from './tag-filter.js';
import { applyBoardStyle, boardStyle } from './board-style.js';
import { checklistCount } from './checklist.js';
import { addLimitItem, boardLimits, columnFromMenu, createLimitModal, limitFor, withLimit } from './limits.js';
import { cardContext, addMoveItems, boardFiles, columnLabel } from './move.js';
import { addDateItems, createDateModal, isoDate } from './date-actions.js';
import { propertyKey, sameProperty, setProperty } from './properties.js';
import { addPropertyItems } from './property-menu.js';
import { staleFor } from './stale.js';
import { cardTarget, peekTarget, createCardModal } from './peek.js';
import { openCard } from './open.js';
import { CardClick, normalizeSettings } from './settings.js';
import { ToolboxSettingTab } from './settings-tab.js';

export default class BasesBoardPlus extends Plugin {
  async onload() {
    this.settings = normalizeSettings(await this.loadData());
    this.addSettingTab(new ToolboxSettingTab(this.app, this));
    this.active = true;
    this.busy = false;
    this.documents = new WeakSet();
    this.views = new Set();
    this.boards = new WeakMap();
    // The store shares the settings' collapsed object, so a toggle saves everything.
    this.collapsedStore = new CollapsedStore(this.settings.collapsed, () => void this.saveSettings());
    // Hidden from the command palette while manual order is off.
    this.addCommand({ id: 'undo-reorder', name: 'Undo last card reorder', checkCallback: checking => {
      if (!this.settings.features.manualOrder) return false;
      if (!checking) void this.undo();
      return true;
    } });
    if (!supported(apiVersion)) {
      new Notice('Bases Board Plus needs Obsidian ' + MIN_VERSION + ' or newer. Its Kanban features are disabled on this version.', 10000);
      return;
    }
    this.buildModules();
    // Rules are read on every move, so settings changes never rebuild it.
    this.dates = new ColumnDates(view => this.boardSettings(view).columnDates);
    this.CardModal = createCardModal(Modal, Scope, setIcon, Platform.isMobile);
    this.LimitModal = createLimitModal(Modal);
    this.BoardModal = createBoardModal(Modal);
    this.DateModal = createDateModal(Modal);
    this.registerEvent(this.app.vault.on('rename', (file, oldPath) => {
      this.collapsedStore.rename(oldPath, file.path);
      const limits = { ...this.settings.limits };
      if (renameKeys(limits, oldPath, file.path)) void this.updateSettings(s => { s.limits = limits; });
    }));
    this.registerEvent(this.app.vault.on('delete', file => {
      this.collapsedStore.forget(file.path);
      const limits = { ...this.settings.limits };
      if (dropKeys(limits, file.path)) void this.updateSettings(s => { s.limits = limits; });
    }));
    this.day = isoDate(new Date());
    // A computer that sleeps over midnight skips a single long timer, so the day is checked each minute.
    this.registerInterval(window.setInterval(() => this.refreshDay(), 60000));
    // Links in the popup open behind it. Editing the note never fires this event,
    // and a web link opened in Web Viewer reports no file.
    this.registerEvent(this.app.workspace.on('file-open', file => { if (file) this.cardModal?.close(); }));
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      const context = this.cardMenu;
      if (!this.active || context?.entry.file !== file) return;
      if (this.settings.features.moveToColumn) addMoveItems(menu, context, (error, view, moved) => {
        if (typeof view.showError === 'function') view.showError(error, moved); else new Notice('Card not moved: ' + error.message, 8000);
      });
      if (this.settings.dateMenu) this.addDateMenu(menu, file, this.boardSettings(context.view).dateProperty);
      this.addPropertyMenus(menu, file, context.view);
    }));
    const registration = this.app.internalPlugins.plugins.bases?.instance?.registrations?.kanban;
    if (registration?.factory) {
      const factory = registration.factory;
      const wrapper = (...args) => { const view = factory(...args); this.install(view); return view; };
      registration.factory = wrapper;
      this.register(() => { if (registration.factory === wrapper) registration.factory = factory; });
    }
    this.app.workspace.onLayoutReady(() => { if (this.active) this.registerDocuments(); });
    this.registerEvent(this.app.workspace.on('layout-change', () => this.registerDocuments()));
    this.registerEvent(this.app.workspace.on('window-open', () => this.registerDocuments()));
    this.registerEvent(this.app.workspace.on('css-change', () => queueMicrotask(() => { if (this.active) this.collapse?.refresh(); })));
  }
  buildModules() {
    const f = this.settings.features;
    // CompactLayout owns both compact cards and fitted columns.
    this.compact = f.compactCards || f.fitColumns ? new CompactLayout(view => this.layoutOptions(view)) : null;
    this.collapse = f.collapsibleColumns ? new ColumnCollapse(this.collapsedStore, setIcon) : null;
    this.tagFilter = this.settings.tagFilter ? new TagFilter(file => this.app.metadataCache.getFileCache(file), () => this.settings.tagColors) : null;
    const tagFilter = this.tagFilter;
    const filterOptions = tagFilter ? { onPass: view => tagFilter.render(view), dimmed: card => tagFilter.dims(card.view || card.column?.view, card.entry.file) } : {};
    // Always built: any board can turn on a decor setting in its own settings.
    this.decor = new BoardDecor(view => ({ ...decorOptions(this.boardSettings(view)), ...filterOptions }));
    this.scroll = f.scrollRestore ? new ScrollMemory() : null;
  }
  teardownModules() {
    this.scroll?.destroy(); this.decor?.destroy(); this.collapse?.destroy(); this.compact?.destroy(); this.tagFilter?.destroy();
    this.scroll = this.decor = this.collapse = this.compact = this.tagFilter = null;
  }
  // The global settings with the overrides that the board keeps in its .base file.
  boardSettings(view) {
    const raw = view?.config?.get?.(BOARD_KEY);
    if (!raw) return this.settings;
    const cached = this.boards.get(view);
    if (cached?.raw === raw && cached.base === this.settings) return cached.settings;
    const settings = withBoard(this.settings, raw);
    this.boards.set(view, { raw, base: this.settings, settings });
    return settings;
  }
  layoutOptions(view) {
    const { features, hideWhenEmpty, dateProperty, fadedColumns, checklistProgress, staleCards, staleDays, tagFilterHides } = this.boardSettings(view);
    const finished = column => Boolean(column.group) && fadedColumns.includes(groupKey(column.group));
    // A card in a faded column is finished, so its date is no longer a deadline.
    const hiddenIn = column => (dateProperty && finished(column) ? [dateProperty] : []);
    const titleCount = checklistProgress ? entry => checklistCount(this.app.metadataCache.getFileCache(entry.file)).total > 0 : null;
    const isStale = staleCards ? (entry, column) => staleFor(entry.file, staleDays, finished(column), new Date()) !== null : null;
    const tagFilter = tagFilterHides ? this.tagFilter : null;
    const filtered = tagFilter ? entry => tagFilter.dims(view, entry.file) : null;
    return { compactCards: features.compactCards, fitColumns: features.fitColumns, hideWhenEmpty, hiddenIn, titleCount, isStale, filtered };
  }
  // The modules wrap the same prototype methods in a fixed order, and a restore
  // only undoes the outermost wrapper, so they are rebuilt as a group. Other settings are read per event.
  applySettings(before) {
    if (!this.active || !supported(apiVersion)) return;
    const f = this.settings.features;
    if (this.settings.cardClick !== CardClick.POPUP) this.cardModal?.close();
    if (!f.manualOrder) this.clearMarker();
    if (JSON.stringify(boardStyle(before)) !== JSON.stringify(boardStyle(this.settings))) {
      for (const view of this.liveViews()) { this.markBoard(view); view.updateVirtualDisplay(); }
    }
    const keys = ['compactCards', 'fitColumns', 'collapsibleColumns', 'scrollRestore'];
    const decorBefore = decorOptions(before), decorAfter = decorOptions(this.settings);
    if (keys.every(key => before.features[key] === f[key]) && before.tagFilter === this.settings.tagFilter) {
      const layoutKey = settings => JSON.stringify([settings.hideWhenEmpty, settings.dateProperty, settings.fadedColumns, settings.checklistProgress,
        settings.staleCards, settings.staleDays, settings.tagFilterHides]);
      if (layoutKey(before) !== layoutKey(this.settings)) this.compact?.refresh();
      if (JSON.stringify(decorBefore) !== JSON.stringify(decorAfter)) this.decor?.refresh();
      return;
    }
    this.teardownModules();
    this.buildModules();
    for (const view of this.liveViews()) { this.install(view); view.updateVirtualDisplay(); }
  }
  // Date colors and idle times depend on today, and nothing else draws an open board again at midnight.
  refreshDay(now = new Date()) {
    const day = isoDate(now);
    if (!this.active || day === this.day) return;
    this.day = day;
    for (const view of this.liveViews()) view.updateVirtualDisplay();
  }
  liveViews() {
    for (const view of this.views) if (!view.containerEl?.isConnected) this.views.delete(view);
    return [...this.views];
  }
  install(view) {
    this.views.add(view);
    this.markBoard(view);
    this.dates?.install(view);
    // Compact first so collapsing lays out after it, on top of the native pass.
    // Scroll restores last, once every column has its final height and offset.
    this.compact?.install(view);
    this.collapse?.install(view);
    this.decor?.install(view);
    this.scroll?.install(view);
  }
  markBoard(view) { if (view.containerEl) applyBoardStyle(view.containerEl, boardStyle(this.settings), this.active); }
  registerDocuments() {
    if (!this.active) return;
    const register = doc => {
      if (!doc || this.documents.has(doc)) return;
      this.documents.add(doc);
      // Native card clicks skip prevented events, so this replaces navigation.
      this.registerDomEvent(doc, 'click', e => this.clickCard(e), { capture: true });
      this.registerDomEvent(doc, 'keydown', e => { if (e.key === 'Enter') this.clickCard(e); }, { capture: true });
      // Native card menus fire file-menu while this contextmenu event is dispatched.
      this.registerDomEvent(doc, 'contextmenu', e => {
        this.cardMenu = cardContext(this.liveViews(), e.target);
        if (this.cardMenu) window.setTimeout(() => { this.cardMenu = null; }, 0);
      }, { capture: true });
      // Bubble phase: the native column menu exists by then, and Menu.forEvent returns it.
      this.registerDomEvent(doc, 'contextmenu', e => this.columnMenu(e));
      this.registerDomEvent(doc, 'dragstart', () => queueMicrotask(() => this.markDragging()), { capture: true });
      this.registerDomEvent(doc, 'dragover', e => { this.markDragging(); this.handleDrag(e, false); }, { capture: true });
      this.registerDomEvent(doc, 'drop', e => { this.handleDrag(e, true); this.endDragging(); }, { capture: true });
      this.registerDomEvent(doc, 'dragend', () => { this.clearMarker(); this.endDragging(); }, { capture: true });
      this.registerDomEvent(doc, 'touchend', () => { this.clearMarker(); this.endDragging(); }, { capture: true, passive: true });
      this.registerDomEvent(doc, 'touchcancel', () => { this.clearMarker(); this.endDragging(); }, { capture: true, passive: true });
      this.registerDomEvent(doc, 'dragleave', e => { if (!e.relatedTarget) this.clearMarker(); }, { capture: true });
    };
    register(this.app.workspace.containerEl.ownerDocument);
    this.app.workspace.iterateAllLeaves(leaf => register(leaf.view.containerEl?.ownerDocument));
    this.app.workspace.iterateAllLeaves(leaf => {
      const view = leaf.view.controller?.view;
      if (view?.type === 'kanban') { this.install(view); view.updateVirtualDisplay(); }
    });
    this.compact?.refresh();
  }
  clickCard(event) {
    const mode = this.settings.cardClick;
    if (!this.active || mode === CardClick.NATIVE) return;
    const popup = mode === CardClick.POPUP;
    const context = popup ? this.CardModal && peekTarget(event, this.liveViews(), this.app) : cardTarget(event, this.liveViews());
    if (!context) return;
    event.preventDefault();
    if (!popup) { void openCard(this.app, context, mode, Platform.isPhone); return; }
    this.cardModal?.close();
    this.cardModal = new this.CardModal(this.app, context.entry.file, modal => { if (this.cardModal === modal) this.cardModal = null; });
    this.cardModal.open();
  }
  editNote(file, change, label) {
    this.app.fileManager.processFrontMatter(file, change).catch(error => new Notice(label + ' not changed: ' + error.message, 8000));
  }
  addPropertyMenus(menu, file, view) {
    const { menuProperties, colorProperty, cardColors } = this.boardSettings(view);
    const front = card => this.app.metadataCache.getFileCache(card)?.frontmatter;
    for (const [property, choices] of Object.entries(menuProperties)) {
      // Move to column changes the grouping property, together with its column dates.
      if (sameProperty(view.config?.groupBy?.property ?? '', property)) continue;
      const extra = colorProperty && sameProperty(colorProperty, property) ? Object.keys(cardColors) : [];
      addPropertyItems(menu, file, property, { fronts: boardFiles(view).map(front), current: front(file), choices, extra }, change => this.editNote(file, change, property));
    }
  }
  addDateMenu(menu, file, property) {
    const front = this.app.metadataCache.getFileCache(file)?.frontmatter;
    const write = (name, value) => this.editNote(file, data => setProperty(data, name, value), 'Date');
    addDateItems(menu, file, property, front?.[propertyKey(front, property)], write, new Date(),
      (name, current) => new this.DateModal(this.app, name, current, date => write(name, date)).open());
  }
  saveBoard(view, raw) {
    view.config.set(BOARD_KEY, Object.keys(raw).length ? raw : null);
    // Obsidian reloads the view when it reads the saved file back, which can come much later.
    view.updateVirtualDisplay();
  }
  saveLimit(view, group, limit) {
    const limits = withLimit(boardLimits(this.boardSettings(view), view), group, limit), key = viewKey(view);
    if (Object.hasOwn(this.settings.limits, key)) void this.updateSettings(s => { delete s.limits[key]; });
    this.saveBoard(view, setBoardLimits(view.config.get(BOARD_KEY), limits));
  }
  columnMenu(event) {
    const column = this.active ? columnFromMenu(this.liveViews(), event.target) : null;
    if (!column) return;
    const { view } = column;
    if (typeof view.config?.set !== 'function') return;
    const menu = Menu.forEvent(event);
    if (this.settings.columnLimits) addLimitItem(menu, column, limitFor(this.boardSettings(view), view, column.group), (target, limit) => {
      new this.LimitModal(this.app, target, limit, value => this.saveLimit(target.view, target.group, value)).open();
    });
    addBoardItem(menu, () => {
      new this.BoardModal(this.app, view.config.name || columnLabel(column), view.config.get(BOARD_KEY), this.settings,
        raw => this.saveBoard(view, setBoardLimits(raw, boardOverrides(view.config.get(BOARD_KEY)).cardLimits))).open();
    });
  }
  // Fitted columns are short drop targets, so they fill the board while a card is dragged.
  markDragging() {
    const draggable = this.app.dragManager?.draggable;
    const container = draggable?.type === 'kanban-card' ? draggable.view?.containerEl : null;
    if (!this.active || !container || container === this.dragContainer) return;
    this.endDragging();
    this.dragContainer = container;
    container.classList.add('bkt-dragging');
  }
  endDragging() {
    const container = this.dragContainer;
    this.dragContainer = null;
    // After native drop handlers, which already resolved their target column.
    if (container) window.setTimeout(() => container.classList.remove('bkt-dragging'), 0);
  }
  onunload() {
    this.active = false;
    this.cardModal?.close(); this.clearMarker(); this.dragContainer?.classList.remove('bkt-dragging'); this.dragContainer = null; this.teardownModules(); this.dates?.destroy();
    // Native Kanban keeps the card height it measured with the board style until it measures again.
    for (const view of this.liveViews()) { this.markBoard(view); view.updateVirtualDisplay(); }
  }
  async saveSettings() { await this.saveData(this.settings); }
  async updateSettings(mutate) {
    const before = normalizeSettings(this.settings);
    mutate(this.settings);
    this.settings = normalizeSettings(this.settings);
    this.collapsedStore.data = this.settings.collapsed;
    await this.saveSettings();
    this.applySettings(before);
  }
  clearMarker() { this.marker?.remove(); this.marker = null; }
  io() {
    return {
      currentFile: file => file instanceof TFile && this.app.vault.getAbstractFileByPath(file.path) === file,
      read: async file => {
        const info = getFrontMatterInfo(await this.app.vault.read(file));
        return info.exists ? parseYaml(info.frontmatter) || {} : {};
      },
      process: (file, callback) => this.app.fileManager.processFrontMatter(file, callback)
    };
  }
  handleDrag(event, dropping) {
    if (!this.settings.features.manualOrder) return;
    this.clearMarker();
    if (!this.active || event.defaultPrevented) return;
    try {
      const property = this.settings.orderProperty;
      const context = contextFor(this.app, apiVersion, this.app.dragManager?.draggable, event.target, property, { allowUnsorted: this.settings.autoSort });
      if (!context) return;
      const { view, column, files, moved, groupProperty } = context;
      const top = column.innerEl.getBoundingClientRect().top;
      const layout = this.compact?.forColumn(column);
      const slot = layout ? slotForRows(event.clientY - top, layout.rows)
        : dropSlot(event.clientY, top, view.measurements.cardHeight, view.measurements.cardGap, files.length);
      // On an unsorted board, a drop that moves nothing stays native: no ranks, no sort.
      if (!context.sorted && reorder(files, moved, slot).every((file, index) => file === files[index])) return;
      const plan = planOrder(files, moved, slot, property, groupProperty, file => this.app.metadataCache.getFileCache(file)?.frontmatter);
      // Without changes, an unsorted board still needs its sort: the stored ranks may already match the new order.
      if (!plan && context.sorted) return;
      event.preventDefault();
      if (dropping) {
        event.stopPropagation();
        if (this.busy) return new Notice('The previous card reorder is still saving.');
        if (!plan) { this.sortBoard(view, property); return; }
        const sort = JSON.stringify(view.config.getSort()), group = view.config.groupBy.property;
        const entryPaths = files.map(file => file.path);
        void this.save(plan, () => view.containerEl.isConnected && JSON.stringify(view.config.getSort()) === sort
          && view.config.groupBy?.property === group && view.config.getLimit() === 0 && !view.queryController.getSearchQuery()?.trim()
          && column.group.entries.length === files.length && column.group.entries.every(entry => entryPaths.includes(entry.file.path)),
        () => column.group.entries.every((entry, index) => entry.file.path === entryPaths[index])).then(saved => {
          // Settings can change while the notes are being written; read them again before touching the .base file.
          const s = this.settings;
          if (saved && !context.sorted && this.active && s.autoSort && s.features.manualOrder && s.orderProperty === property) this.sortBoard(view, property);
        });
      } else {
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
        const rect = column.contentEl.getBoundingClientRect();
        const y = top + (layout ? boundaryForRows(slot, layout, view.measurements.cardGap)
          : slot * (view.measurements.cardHeight + view.measurements.cardGap) - view.measurements.cardGap / 2);
        if (y < rect.top || y > rect.bottom) return;
        const doc = event.target.ownerDocument;
        this.marker = doc.createElement('div');
        this.marker.className = 'bkt-order-marker';
        Object.assign(this.marker.style, { top: y + 'px', left: rect.left + 'px', width: rect.width + 'px' });
        doc.body.appendChild(this.marker);
      }
    } catch (error) { if (dropping) new Notice('Card order unchanged: ' + error.message, 8000); }
  }
  // Resolves to true once every note is written, false otherwise.
  async save(plan, viewUnchanged = () => true, orderUnchanged = () => true) {
    if (this.busy) return false;
    this.busy = true;
    this.lastError = null;
    try {
      this.undoPlan = await applyOrder(plan, this.io(), () => this.active && supported(apiVersion) && viewUnchanged(), orderUnchanged);
      return true;
    } catch (error) {
      this.lastError = error.message;
      new Notice('Card reorder failed: ' + error.message, 10000);
      return false;
    } finally { this.busy = false; }
  }
  // The column now has ranks 1..N in the order the user made; sorting by them keeps it.
  sortBoard(view, property) {
    try {
      view.config.setSortProperty('note.' + property, 'ASC');
      new Notice('This board is now sorted by ' + property + ', so cards stay where you put them.');
    } catch (error) { new Notice('Card order saved, but the board could not be sorted by ' + property + ': ' + error.message, 10000); }
  }
  async undo() {
    if (this.busy) return new Notice('Wait for the current reorder to finish.');
    if (!this.undoPlan) return new Notice('No card reorder to undo in this session.');
    this.busy = true;
    try {
      await applyOrder(this.undoPlan, this.io(), () => this.active && supported(apiVersion));
      this.undoPlan = null;
      new Notice('Last card reorder undone.');
    } catch (error) { new Notice('Cannot undo card reorder: ' + error.message, 10000); }
    finally { this.busy = false; }
  }
}
