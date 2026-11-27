import '../styles/app.css';
import { api } from '../lib/api';
import { $, formData, showFormErrors, withLoading } from '../lib/dom';
import { flashNext, mountPublic } from '../lib/layout';

mountPublic('masuk');
const form = $<HTMLFormElement>('#register-form')!;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await withLoading($<HTMLButtonElement>('#register-submit'), async () => {
    try {
      const res = await api('/auth/register', { method: 'POST', body: formData(form) });
      flashNext(res.message);
      location.href = '/app/dashboard.html';
    } catch (error) {
      showFormErrors(form, error);
    }
  });
});
