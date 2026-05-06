/* EcoTaxi v2 — login & register UI logic */

document.addEventListener('DOMContentLoaded', () => {
  // Login
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const err = document.getElementById('loginErr');
      err.textContent = '';
      try {
        const res = await EcoAPI.post('/api/auth/login', { email, password });
        EcoAuth.save(res.token, res.user);
        EcoAuth.redirectByRole(res.user.role);
      } catch (e) {
        err.textContent = e.message;
      }
    });
  }

  // Register — role tabs
  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    const roleInputs = document.querySelectorAll('input[name="reg_role"]');
    const driverFields = document.getElementById('driverFields');
    function syncRole() {
      const role = document.querySelector('input[name="reg_role"]:checked')?.value || 'passenger';
      if (driverFields) {
        driverFields.style.display = role === 'driver' ? 'block' : 'none';
      }
    }
    roleInputs.forEach((r) => r.addEventListener('change', syncRole));
    syncRole();

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const role = document.querySelector('input[name="reg_role"]:checked')?.value || 'passenger';
      const payload = {
        role,
        full_name: document.getElementById('full_name').value.trim(),
        email: document.getElementById('email').value.trim(),
        password: document.getElementById('password').value,
        phone: document.getElementById('phone').value.trim() || null,
      };
      if (role === 'driver') {
        payload.driver_license = document.getElementById('driver_license').value.trim();
      }
      const err = document.getElementById('registerErr');
      err.textContent = '';
      try {
        const res = await EcoAPI.post('/api/auth/register', payload);
        EcoAuth.save(res.token, res.user);
        EcoAuth.redirectByRole(res.user.role);
      } catch (e) {
        err.textContent = e.message;
      }
    });
  }
});
