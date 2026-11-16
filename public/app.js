const dialog = document.querySelector('#loginDialog');
const form = document.querySelector('#loginForm');
const message = document.querySelector('.form-message');

document.querySelector('#openLogin').addEventListener('click', () => dialog.showModal());
document.querySelector('.close').addEventListener('click', () => dialog.close());
document.querySelector('.menu-button').addEventListener('click', () => document.querySelector('.sidebar').classList.toggle('open'));

document.querySelectorAll('.nav-link').forEach((link) => link.addEventListener('click', () => {
  document.querySelectorAll('.nav-link').forEach((item) => item.classList.remove('active'));
  link.classList.add('active');
  document.querySelector('.sidebar').classList.remove('open');
}));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('[type="submit"]');
  const data = new FormData(form);
  button.disabled = true;
  button.textContent = 'Connecting…';
  message.textContent = '';
  message.classList.remove('success');

  try {
    const response = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: data.get('email'), password: data.get('password'), deviceLabel: 'MSNM web portal' }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Unable to sign in');
    sessionStorage.setItem('msnmAccessToken', result.accessToken);
    localStorage.setItem('msnmRefreshToken', result.refreshToken);
    message.textContent = 'Connected successfully. The portal can now call protected API routes.';
    message.classList.add('success');
  } catch (error) {
    message.textContent = Array.isArray(error.message) ? error.message.join(', ') : error.message;
  } finally {
    button.disabled = false;
    button.innerHTML = 'Sign in <span>→</span>';
  }
});
