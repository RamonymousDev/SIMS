type LoginViewProps = {
  error: string;
  onSubmit: (event: SubmitEvent) => void;
};

export default function LoginView(props: LoginViewProps) {
  return (
    <main class="login-view">
      <form class="login-card" onSubmit={props.onSubmit}>
        <svg class="icon login-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 7.5 12 2.25 3 7.5m18 0-9 5.25m9-5.25v9L12 21.75M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
        </svg>
        <div class="login-head">
          <h1 class="text-ui-large-title">SIMS</h1>
          <p class="text-ui-callout text-ink-2">Masuk untuk mencatat dan memantau stok material.</p>
        </div>
        <div class="field">
          <label class="field-label" for="loginUser">Username</label>
          <input class="lg-input" id="loginUser" name="username" autocomplete="username" required />
        </div>
        <div class="field">
          <label class="field-label" for="loginPass">Password</label>
          <input class="lg-input" id="loginPass" name="password" type="password" autocomplete="current-password" required />
        </div>
        <p class="error" role="alert">{props.error}</p>
        <button class="btn btn-accent btn-lg btn-block" type="submit">Masuk</button>
      </form>
    </main>
  );
}
