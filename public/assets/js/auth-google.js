const googleMark = '<svg class="auth-google" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.481h4.844c-.209 1.125-.843 2.078-1.797 2.716v2.258h2.909c1.702-1.567 2.684-3.875 2.684-6.614Z"/><path fill="#34A853" d="M9 18c2.43 0 4.468-.806 5.956-2.181l-2.909-2.258c-.806.54-1.835.859-3.047.859-2.344 0-4.328-1.583-5.036-3.71H.957v2.332A9 9 0 0 0 9 18Z"/><path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A9 9 0 0 0 0 9c0 1.452.347 2.827.957 4.042l3.007-2.332Z"/><path fill="#EA4335" d="M9 3.58c1.321 0 2.507.454 3.44 1.346l2.581-2.581C13.464.892 11.426 0 9 0A9 9 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"/></svg>';

export function renderGoogleButton() {
  return `<button class="auth-google-button auth-reveal" type="button" data-google aria-describedby="auth-google-note">${googleMark}<span>Continue with Google</span></button><p class="auth-google-note auth-reveal" id="auth-google-note">Use your Google account. No new password to remember.</p>`;
}

// Why Google sign-in came back to this page (/auth/?google=…), in words a person can act on.
export const GOOGLE_MESSAGES = {
  disabled: 'Google sign-in isn’t switched on for Showlio yet. Sign in with your email for now.',
  cancelled: 'Google sign-in was cancelled. Try again whenever you’re ready.',
  expired: 'That Google sign-in took too long or started in another browser. Please try again.',
  unavailable: 'Showlio can’t reach its sign-in service right now. Try again in a moment.',
  failed: 'Google sign-in didn’t finish. Please try again, or use your email.',
};

/** The message for a ?google= reason, or "" for none or an unknown value. */
export const googleMessage = (search) => GOOGLE_MESSAGES[new URLSearchParams(search).get('google')] ?? '';

// The button leaves for Google through Showlio's own server route, which keeps every token in HttpOnly cookies.
// It carries the "Remember me" choice when the form has one.
export function bindGoogleButton(root, notify, go = (url) => location.assign(url)) {
  const button = root.querySelector('[data-google]');
  button?.addEventListener('click', event => {
    event.preventDefault();
    const remember = root.querySelector('input[name="remember"]');
    button.disabled = true;
    button.classList.add('is-loading');
    notify('Taking you to Google…');
    go(`/api/auth/google?remember=${remember && !remember.checked ? '0' : '1'}`);
  });
}
