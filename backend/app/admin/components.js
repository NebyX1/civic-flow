import '@fluentui/web-components/anchor-button.js';
import '@fluentui/web-components/badge.js';
import '@fluentui/web-components/button.js';
import '@fluentui/web-components/dialog.js';
import '@fluentui/web-components/dialog-body.js';
import '@fluentui/web-components/dropdown.js';
import '@fluentui/web-components/field.js';
import '@fluentui/web-components/label.js';
import '@fluentui/web-components/link.js';
import '@fluentui/web-components/listbox.js';
import '@fluentui/web-components/message-bar.js';
import '@fluentui/web-components/option.js';
import '@fluentui/web-components/progress-bar.js';
import '@fluentui/web-components/text-input.js';
import '@fluentui/web-components/textarea.js';
import { setTheme } from '@fluentui/web-components';
import { webDarkTheme, webLightTheme } from '@fluentui/tokens';

const preference = window.matchMedia('(prefers-color-scheme: dark)');
const applyTheme = () => {
  document.documentElement.style.colorScheme = preference.matches ? 'dark' : 'light';
  setTheme(preference.matches ? webDarkTheme : webLightTheme);
};
applyTheme();
preference.addEventListener('change', applyTheme);

const confirmDialog = document.querySelector('#confirm-action');
let pendingForm;

document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const open = target.closest('[data-open-dialog]');
  const close = target.closest('[data-close-dialog]');
  if (open) document.getElementById(open.dataset.openDialog)?.show();
  if (close) close.closest('fluent-dialog')?.hide();

  const pickColor = target.closest('[data-pick-color]');
  if (pickColor) {
    const editor = pickColor.closest('.unit-color-editor');
    const picker = editor?.querySelector('input[type="color"]');
    const field = editor?.querySelector('fluent-text-input');
    if (picker && field) {
      if (/^#[0-9a-f]{6}$/i.test(field.value)) picker.value = field.value;
      picker.click();
    }
  }
});

document.addEventListener('input', (event) => {
  const picker = event.target;
  if (picker instanceof HTMLInputElement && picker.matches('.unit-color-picker')) {
    const field = picker.closest('.unit-color-editor')?.querySelector('fluent-text-input');
    if (field) field.value = picker.value;
  }
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (!confirmDialog || !(form instanceof HTMLFormElement) || !form.dataset.confirm) return;
  event.preventDefault();
  pendingForm = form;
  confirmDialog.querySelector('[data-confirm-message]').textContent = form.dataset.confirm;
  confirmDialog.show();
});

confirmDialog?.querySelector('[data-confirm-submit]').addEventListener('click', () => {
  const form = pendingForm;
  pendingForm = undefined;
  if (form?.isConnected) HTMLFormElement.prototype.submit.call(form);
});

for (const field of document.querySelectorAll('fluent-text-input[data-input-mode]')) {
  field.shadowRoot?.querySelector('input')?.setAttribute('inputmode', field.dataset.inputMode);
}

for (const dialog of document.querySelectorAll('fluent-dialog[data-initial-open]')) {
  dialog.show();
}
