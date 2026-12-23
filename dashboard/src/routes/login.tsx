import type { JSX } from "@solidjs/web";
import { Show, createMemo, createSignal, flush, onSettled } from "solid-js";
import { revalidate, useNavigate } from "@solidjs/router";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Icon } from "../components/Icon";
import { LoginCard } from "../components/LoginCard";
import { TextField } from "../components/TextField";
import { Wordmark } from "../components/Wordmark";
import { getCurrentUser, signIn } from "../lib/auth";
import type { SignInResult } from "../lib/auth";
import style from "../styles/pages/login.module.css";

type LoginStatus = "idle" | "validation" | "pending" | "authError" | "serverError" | "success";

interface FieldErrors {
  username?: string;
  password?: string;
}

const SUCCESS_DELAY_MS: number = 800;

export default function Login(): JSX.Element {
  const navigate = useNavigate();
  const [username, setUsername] = createSignal<string>("");
  const [password, setPassword] = createSignal<string>("");
  const [showPassword, setShowPassword] = createSignal<boolean>(false);
  const [status, setStatus] = createSignal<LoginStatus>("idle");
  const [fieldErrors, setFieldErrors] = createSignal<FieldErrors>({});

  let usernameInput: HTMLInputElement | undefined;
  let passwordInput: HTMLInputElement | undefined;
  let successTimer: number | undefined;

  const pending: () => boolean = createMemo<boolean>(() => status() === "pending");
  const success: () => boolean = createMemo<boolean>(() => status() === "success");
  const locked: () => boolean = createMemo<boolean>(() => pending() || success());
  const submitLabel: () => string = createMemo<string>(() =>
    success() ? "Signed in" : pending() ? "Signing in…" : "Sign in",
  );

  // An already signed-in visitor goes straight to the dashboard. The read is a
  // plain async side effect, so the default sign-in surface renders first.
  onSettled(() => {
    void getCurrentUser()
      .then((user) => {
        if (user !== null) {
          navigate("/", { replace: true });
        }
      })
      .catch(() => undefined);

    return () => {
      if (successTimer !== undefined) {
        window.clearTimeout(successTimer);
      }
    };
  });

  function focusFirstInvalid(errors: FieldErrors): void {
    if (errors.username !== undefined) {
      usernameInput?.focus();
      return;
    }
    if (errors.password !== undefined) {
      passwordInput?.focus();
    }
  }

  function handleUsernameInput(value: string): void {
    setUsername(value);
    if (fieldErrors().username !== undefined) {
      setFieldErrors((current: FieldErrors) => ({ ...current, username: undefined }));
    }
  }

  function handlePasswordInput(value: string): void {
    setPassword(value);
    if (fieldErrors().password !== undefined) {
      setFieldErrors((current: FieldErrors) => ({ ...current, password: undefined }));
    }
  }

  async function handleSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (locked()) {
      return;
    }

    const name: string = username().trim();
    const pass: string = password();
    const errors: FieldErrors = {};
    if (name === "") {
      errors.username = "Enter your username.";
    }
    if (pass === "") {
      errors.password = "Enter your password.";
    }
    if (errors.username !== undefined || errors.password !== undefined) {
      setFieldErrors(errors);
      setStatus("validation");
      focusFirstInvalid(errors);
      return;
    }

    setFieldErrors({});
    setStatus("pending");

    try {
      const result: SignInResult = await signIn({ username: name, password: pass });
      if (result.ok) {
        // The session cookie changed: drop the cached identity so a later read
        // (such as this route's redirect check) cannot serve the old one.
        revalidate("current-user");
        setStatus("success");
        successTimer = window.setTimeout(() => navigate("/", { replace: true }), SUCCESS_DELAY_MS);
        return;
      }
      switch (result.reason) {
        case "validation":
          setFieldErrors(result.fieldErrors);
          setStatus("validation");
          // Apply the state first: the fields are still disabled from the
          // pending state until this write lands, and a disabled input
          // cannot take focus.
          flush();
          focusFirstInvalid(result.fieldErrors);
          return;
        case "invalid-credentials":
          setPassword("");
          setStatus("authError");
          flush();
          passwordInput?.focus();
          return;
        case "unavailable":
          setStatus("serverError");
          return;
      }
    } catch {
      setStatus("serverError");
    }
  }

  return (
    <main id={style.loginPage}>
      <header id={style.loginMasthead}>
        <Wordmark />
        <span id={style.mastheadNote}>Test administration</span>
      </header>
      <div id={style.loginGrid}>
        <section id={style.loginIdentity}>
          <div id={style.identityCopy}>
            <h1 id={style.display}>Sign in to run test sessions.</h1>
            <p id={style.lede}>Auris turns the space ahead into sound. The dashboard runs on this local network.</p>
          </div>
          <span id={style.loginDial}>
            <Icon name="dial" size="fill" />
          </span>
        </section>
        <section id={style.loginPanel}>
          <LoginCard
            title="Sign in"
            support="Use the local administrator account."
            busy={pending()}
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <TextField
              id="login-username"
              name="username"
              label="Username"
              type="text"
              value={username()}
              autocomplete="username"
              spellcheck={false}
              hint={status() === "idle" ? "The name you sign in with." : undefined}
              error={fieldErrors().username}
              disabled={locked()}
              onInput={(value) => handleUsernameInput(value)}
              inputRef={(element) => {
                usernameInput = element;
              }}
            />
            <TextField
              id="login-password"
              name="password"
              label="Password"
              type="password"
              value={password()}
              autocomplete="current-password"
              error={fieldErrors().password}
              disabled={locked()}
              showPassword={showPassword()}
              onTogglePassword={() => setShowPassword((shown: boolean) => !shown)}
              onInput={(value) => handlePasswordInput(value)}
              inputRef={(element) => {
                passwordInput = element;
              }}
            />
            <Show when={status() === "authError"}>
              <Alert tone="danger" text="That username and password don't match. Try again." />
            </Show>
            <Show when={status() === "serverError"}>
              <Alert
                tone="danger"
                text="Can't reach the dashboard service. Check that it's running on this network, then try again."
              />
            </Show>
            <Show when={success()}>
              <Alert tone="success" text="Signed in. Opening the dashboard…" />
            </Show>
            <Button
              type="submit"
              variant="primary"
              block
              loading={pending()}
              disabled={success()}
              icon={success() ? <Icon name="check" /> : undefined}
            >
              {submitLabel()}
            </Button>
          </LoginCard>
        </section>
      </div>
    </main>
  );
}
