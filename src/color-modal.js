// Asks for a new name and its color; the name keeps no leading #.
export function createColorModal(Modal) {
  return class ColorModal extends Modal {
    constructor(app, title, placeholder, onSubmit) { super(app); this.heading = title; this.placeholder = placeholder; this.onSubmit = onSubmit; }
    onOpen() {
      this.setTitle(this.heading);
      const row = this.contentEl.createDiv('bkt-color-row');
      const name = row.createEl('input', { type: 'text', attr: { placeholder: this.placeholder } });
      const color = row.createEl('input', { type: 'color' });
      color.value = '#3a7bd5';
      const submit = () => {
        const value = name.value.trim().replace(/^#/, '');
        if (!value) { name.focus(); return; }
        this.onSubmit(value, color.value);
        this.close();
      };
      name.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); submit(); } });
      const buttons = this.contentEl.createDiv('modal-button-container');
      buttons.createEl('button', { cls: 'mod-cta', text: 'Add' }).addEventListener('click', submit);
      buttons.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
      name.focus();
    }
    onClose() { this.contentEl.empty(); }
  };
}
