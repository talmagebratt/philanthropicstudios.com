// Click a thumbnail to swap in the real YouTube player (keeps the page fast).
document.addEventListener('click', e => {
  const btn = e.target.closest('button.yt');
  if (!btn) return;
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${btn.dataset.id}?autoplay=1&rel=0`;
  f.title = btn.getAttribute('aria-label').replace(/^Play[^:]*: /, '');
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.allowFullscreen = true;
  f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
  btn.replaceWith(f);
});

// Contact form: sends through FormSubmit to the inbox, no page reload.
const form = document.getElementById('contact-form');
if (form) {
  const status = form.querySelector('.form-status');
  const email = form.action.split('/').pop();
  form.addEventListener('submit', async e => {
    e.preventDefault();
    let bad = null;
    form.querySelectorAll('[required]').forEach(el => {
      const ok = el.value.trim() && (el.type !== 'email' || /^\S+@\S+\.\S+$/.test(el.value));
      el.setAttribute('aria-invalid', ok ? 'false' : 'true');
      if (!ok && !bad) bad = el;
    });
    if (bad) { status.textContent = 'Add your name, a valid email, and a message.'; bad.focus(); return; }
    if (form._honey.value) return;
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Sending...'; status.textContent = '';
    const data = Object.fromEntries(new FormData(form));
    data._replyto = data.email;
    data._subject = `${data.topic}: message from ${data.name}`;
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${email}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || String(json.success) === 'false') throw new Error(json.message || res.status);
      form.reset();
      status.textContent = 'Message sent. Talmage will get back to you soon.';
    } catch {
      status.innerHTML = `That message didn't send. Email <a href="mailto:${email}">${email}</a> instead.`;
    } finally {
      btn.disabled = false; btn.textContent = 'Send message';
    }
  });
}
