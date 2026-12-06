// Small progressive enhancements. Everything on the page works without this file,
// except copying to the clipboard and the QR dialog, which need JavaScript.

const toast = document.querySelector<HTMLElement>('[data-toast]');
let toastTimer = 0;

function announce(message: string) {
  if (!toast) return;
  toast.textContent = '';
  // A fresh text node makes screen readers announce repeated messages.
  window.setTimeout(() => {
    toast.textContent = message;
    toast.dataset.visible = 'true';
  }, 30);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.dataset.visible = 'false';
  }, 3200);
}

async function copyText(text: string, origin?: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers without the async clipboard API.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    origin?.focus(); // the fallback moves focus to the textarea, so give it back
    return ok;
  }
}

// Copy buttons are rendered hidden and revealed here, so no-JS visitors never see a dead button.
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((btn) => {
  btn.hidden = false;
  btn.addEventListener('click', async () => {
    const value = btn.dataset.copy ?? '';
    const ok = await copyText(value, btn);
    const label = btn.dataset.copyLabel ?? 'Text';
    if (ok) {
      btn.dataset.copied = 'true';
      announce(`${label} copied to clipboard.`);
      clearTimeout(Number(btn.dataset.timer));
      btn.dataset.timer = String(window.setTimeout(() => (btn.dataset.copied = 'false'), 2000));
    } else {
      announce(`Could not copy automatically. Please select the ${label.toLowerCase()} and copy it by hand.`);
    }
  });
});

// QR code dialogs.
document.querySelectorAll<HTMLButtonElement>('[data-dialog-open]').forEach((btn) => {
  const dialog = document.getElementById(btn.dataset.dialogOpen ?? '') as HTMLDialogElement | null;
  if (!dialog || typeof dialog.showModal !== 'function') return;
  btn.hidden = false;
  btn.addEventListener('click', () => dialog.showModal());
  dialog.querySelectorAll<HTMLButtonElement>('[data-dialog-close]').forEach((c) =>
    c.addEventListener('click', () => dialog.close())
  );
  // Click on the backdrop closes the dialog.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => btn.focus());
});

// Keep the copyright year current even between rebuilds.
document.querySelectorAll<HTMLElement>('[data-year]').forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});
