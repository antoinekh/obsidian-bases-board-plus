// Minimal stand-in for the obsidian module, which ships types only.
export class Plugin {
  constructor(app) { this.app = app; this.domEvents = []; this.cleanup = []; this.events = []; }
  addCommand(cmd) { this.commands = [...(this.commands || []), cmd]; }
  async loadData() { return this.storedData ?? null; }
  async saveData(data) { this.saveCount = (this.saveCount || 0) + 1; this.savedData = structuredClone(data); }
  register(callback) { this.cleanup.push(callback); }
  registerEvent(event) { this.events.push(event); }
  registerDomEvent(doc, type, callback, options) {
    doc.addEventListener(type, callback, options);
    this.domEvents.push({ doc, type, callback, options });
  }
  registerInterval(id) { this.intervals = [...(this.intervals || []), id]; }
  addSettingTab(tab) { this.settingTabs = [...(this.settingTabs || []), tab]; }
}
// Every element method CardModal.onOpen calls returns another such element.
const element = () => {
  const el = { children: [] };
  for (const name of ['addClass', 'createDiv', 'createEl', 'createSpan']) el[name] = () => { const child = element(); el.children.push(child); return child; };
  el.addEventListener = () => {};
  el.empty = () => { el.children.length = 0; };
  return el;
};
export class Modal {
  constructor(app) { this.app = app; this.modalEl = element(); this.contentEl = element(); }
  setTitle(title) { this.title = title; return this; }
  open() { this.onOpen(); }
  close() { this.onClose(); }
}
export class Scope {
  constructor(parent) { this.parent = parent; this.keys = []; }
  register(modifiers, key, func) { this.keys.push({ modifiers, key, func }); }
}
export const Platform = { isMobile: false };
const menus = new WeakMap();
export class Menu {
  constructor() { this.items = []; }
  addItem(callback) {
    const item = { setTitle(title) { item.title = title; return item; }, setIcon() { return item; }, setSection() { return item; }, onClick(fn) { item.click = fn; return item; } };
    callback(item);
    this.items.push(item);
    return this;
  }
  static forEvent(event) { if (!menus.has(event)) menus.set(event, new Menu()); return menus.get(event); }
}
export const notices = [];
export class Notice { constructor(message) { notices.push(message); } }
export class TFile { constructor(filePath) { this.path = filePath; this.parent = { path: 'items' }; this.extension = 'md'; } }
export function setIcon() {}
export const getFrontMatterInfo = text => ({ exists: true, frontmatter: text });
export const parseYaml = text => JSON.parse(text);
export let apiVersion = '1.14.4';
export function setApiVersion(v) { apiVersion = v; }
export function resetNotices() { notices.length = 0; }
export class PluginSettingTab {
  constructor(app, plugin) { this.app = app; this.plugin = plugin; }
  display() {}
  refreshDomState() { this.refreshes = (this.refreshes || 0) + 1; }
}
// Frontmatter tags and body tags, each with its #, as Obsidian returns them.
export const getAllTags = cache => [...(cache.frontmatter?.tags || []).map(tag => '#' + tag), ...(cache.tags || []).map(item => item.tag)];
// Only the call the plugin makes: today's local date as YYYY-MM-DD.
export function moment() {
  const date = new Date(), pad = value => String(value).padStart(2, '0');
  return { format: () => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` };
}
