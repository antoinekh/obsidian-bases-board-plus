// The element helpers Obsidian adds to the DOM, for code that builds a modal.
export function addObsidianDom() {
  HTMLElement.prototype.createEl ??= function(tag, options = {}) {
    const el = this.ownerDocument.createElement(tag);
    if (options.type) el.type = options.type;
    if (options.cls) el.className = options.cls;
    if (options.text) el.textContent = options.text;
    for (const [name, value] of Object.entries(options.attr || {})) el.setAttribute(name, value);
    this.appendChild(el);
    return el;
  };
  HTMLElement.prototype.createDiv ??= function(cls) { return this.createEl('div', { cls }); };
}
export class FakeModal {
  constructor() { this.contentEl = document.createElement('div'); this.contentEl.empty = () => this.contentEl.replaceChildren(); }
  setTitle(title) { this.title = title; }
  open() { this.onOpen(); }
  close() { this.closed = true; this.onClose(); }
}
