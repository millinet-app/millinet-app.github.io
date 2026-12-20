(() => {
  const projectUrl = "https://sgkidgqvibjhgejnaevj.supabase.co";
  const publishableKey = "sb_publishable_ngj7vvgY5gYdw2uZeuPAgQ_Pv1RbTfr";
  const authorizeUrl = "https://millinet-app.github.io/auth/";
  const authorizeOrigin = new URL(authorizeUrl).origin;
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const noncePattern = /^[A-Za-z0-9_-]{43}$/;
  const base64Url = (bytes) =>
    btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
  const randomNonce = () =>
    base64Url(window.crypto.getRandomValues(new Uint8Array(32)));

  if (window.customElements && !window.customElements.get("millinet-badge")) {
    class MillinetBadge extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;

        const username = this.textContent.trim().replace(/^@/, "");
        const root = this.attachShadow({ mode: "open" });
        const style = document.createElement("style");
        const badge = document.createElement("span");

        style.textContent = `
          :host {
            display: inline-flex;
            vertical-align: middle;
            font: 600 13px/1.2 system-ui, sans-serif;
          }
          .badge {
            box-sizing: border-box;
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 4px 10px 4px 5px;
            border: 1px solid #63ebfd;
            border-radius: 999px;
            background: #1d3869;
            color: #bcd6ee;
            white-space: nowrap;
          }
          .logo {
            width: 20px;
            height: 20px;
            border-radius: 50%;
            object-fit: cover;
          }
          .error {
            border-color: #ff9da8;
            color: #ffb8bf;
          }
          .badge-link {
            color: inherit;
            border-radius: 999px;
            text-decoration: none;
          }
          .badge-link:hover .badge {
            filter: brightness(1.12);
          }
          .badge-link:focus-visible {
            outline: 3px solid #63ebfd;
            outline-offset: 3px;
          }
        `;

        if (!/^[A-Za-z0-9_\x2D]{3,24}$/.test(username)) {
          badge.className = "badge error";
          badge.textContent = "Invalid Millinet username";
          root.append(style, badge);
          this.setAttribute("role", "status");
          this.setAttribute("aria-label", badge.textContent);
          this.setAttribute("data-state", "error");
          console.error("Millinet badge has an invalid username.");
          return;
        }

        const logo = document.createElement("img");
        const link = document.createElement("a");
        const usernameLabel = document.createElement("span");
        logo.className = "logo";
        logo.src = `${authorizeOrigin}/assets/images/logo.png`;
        logo.alt = "";
        logo.setAttribute("aria-hidden", "true");
        logo.width = 20;
        logo.height = 20;
        usernameLabel.textContent = `@${username}`;
        badge.className = "badge";
        badge.append(logo, usernameLabel);
        link.className = "badge-link";
        link.href = `${authorizeOrigin}/profile/#${encodeURIComponent(username)}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", `View Millinet profile for @${username} (opens in a new tab)`);
        link.append(badge);
        root.append(style, link);
        this.setAttribute("data-state", "ready");
      }
    }

    window.customElements.define("millinet-badge", MillinetBadge);
  }

  const publicProfilePage = document.getElementById("millinet-public-profile");
  if (publicProfilePage) {
    const status = document.getElementById("millinet-profile-status");
    const details = document.getElementById("millinet-profile-details");
    const displayName = document.getElementById("millinet-profile-name");
    const usernameLabel = document.getElementById("millinet-profile-username");
    const balanceLabel = document.getElementById("millinet-profile-balance");
    const comparisonLabel = document.getElementById("millinet-profile-comparison");
    let profileUsername = "";
    let profileLookupStarted = false;
    const loadProfile = async () => {
      try {
        profileUsername = decodeURIComponent(window.location.hash.slice(1)).replace(/^@/, "");
      } catch {
        throw new Error("This Millinet profile link is invalid.");
      }
      if (!/^[A-Za-z0-9_\x2D]{3,24}$/.test(profileUsername)) {
        throw new Error("This Millinet profile link is invalid.");
      }

      document.title = `@${profileUsername} | Millinet Profile`;
      profileLookupStarted = true;
      let accessToken = publishableKey;
      let sessionLookupFailed = false;
      let viewerLoggedIn = false;
      if (window.supabase) {
        const client = window.supabase.createClient(projectUrl, publishableKey);
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) {
          sessionLookupFailed = true;
          console.error("Could not check the Millinet profile viewer session", sessionError);
        } else if (sessionData.session?.access_token) {
          viewerLoggedIn = true;
          accessToken = sessionData.session.access_token;
        }
      }

      const response = await fetch(`${projectUrl}/functions/v1/username-auth`, {
        method: "POST",
        headers: {
          apikey: publishableKey,
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "public-profile", username: profileUsername }),
      });
      const result = await response.json();
      if (result?.error === "Unsupported authentication action.") {
        displayName.textContent = profileUsername;
        usernameLabel.textContent = `@${profileUsername}`;
        balanceLabel.textContent = "Unavailable";
        comparisonLabel.hidden = true;
        details.hidden = false;
        status.textContent = "Millitoken details aren't available yet. Showing username only.";
        status.dataset.state = "unavailable";
        return;
      }
      if (response.status === 404) {
        status.textContent = "This Millinet profile could not be found.";
        status.dataset.state = "error";
        return;
      }
      if (!response.ok || result?.error || !result?.profile) {
        throw new Error(
          result?.error || "Could not load this Millinet profile.",
        );
      }

      displayName.textContent = result.profile.display_name;
      displayName.classList.toggle(
        "nameplate-paper",
        result.profile.nameplate_style === "paper",
      );
      usernameLabel.textContent = `@${result.profile.username}`;
      const balance = Number(result.profile.millitokens);
      if (!Number.isFinite(balance)) {
        throw new Error("This Millinet profile has an invalid balance.");
      }
      balanceLabel.textContent = new Intl.NumberFormat().format(balance);
      if (result.profile.balance_difference !== null
        && result.profile.balance_difference !== undefined) {
        const difference = Number(result.profile.balance_difference);
        if (!Number.isFinite(difference)) {
          throw new Error("The balance comparison is unavailable.");
        }
        comparisonLabel.textContent = difference === 0
          ? "You have the same number of Millitokens."
          : `${new Intl.NumberFormat().format(Math.abs(difference))} ${
            difference > 0 ? "more" : "fewer"
          } Millitokens than you.`;
        comparisonLabel.hidden = false;
      } else if (viewerLoggedIn) {
        comparisonLabel.textContent = "Your balance comparison is unavailable.";
        comparisonLabel.hidden = false;
      }
      details.hidden = false;
      if (sessionLookupFailed) {
        status.textContent = "Profile loaded, but your balance comparison is unavailable.";
        status.dataset.state = "unavailable";
      } else {
        status.hidden = true;
      }
    };

    loadProfile().catch((error) => {
      status.textContent = error instanceof Error
        ? error.message
        : "Could not load this Millinet profile.";
      status.dataset.state = "error";
      if (profileLookupStarted) {
        displayName.textContent = profileUsername;
        usernameLabel.textContent = `@${profileUsername}`;
        balanceLabel.textContent = "Unavailable";
        details.hidden = false;
      }
      console.error("Millinet public profile could not be loaded", error);
    });
  }

  const homepageHostname = window.location.hostname.toLowerCase().replace(/\.$/, "");
  if (
    window.location.protocol === "https:"
    && homepageHostname.includes(".")
    && homepageHostname !== authorizeOrigin.replace(/^https:\/\//, "")
  ) {
    fetch(`${projectUrl}/functions/v1/username-auth`, {
      method: "POST",
      headers: {
        apikey: publishableKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action: "business-visit" }),
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok || result?.error) {
        throw new Error(result?.error || "Could not record this business visit.");
      }
    }).catch((error) => {
      console.warn("Millinet business visit could not be recorded.", error);
    });
  }

  const createAuthClient = ({ businessId } = {}) => {
    if (!uuidPattern.test(businessId || "")) {
      throw new Error("Provide your Millinet business ID.");
    }

    const signIn = () => new Promise((resolve, reject) => {
      const popup = window.open(
        "about:blank",
        `millinet-auth-${randomNonce().slice(0, 12)}`,
        "popup,width=520,height=720",
      );
      if (!popup) {
        reject(new Error("Allow popups for this site to sign in with Millinet."));
        return;
      }

      const nonce = randomNonce();
      let timeoutId;
      let settled = false;
      const finish = (error, user) => {
        if (settled) return;
        settled = true;
        window.removeEventListener("message", handleMessage);
        window.clearTimeout(timeoutId);
        if (!popup.closed) popup.close();
        if (error) reject(error);
        else resolve(user);
      };
      const handleMessage = (event) => {
        if (event.origin !== authorizeOrigin || event.source !== popup) return;
        if (event.data?.type === "millinet-auth-ready") {
          popup.postMessage({ type: "millinet-auth-init", nonce }, authorizeOrigin);
          return;
        }
        if (event.data?.nonce !== nonce) return;
        if (event.data.type === "millinet-auth-cancelled") {
          finish(new Error("Millinet sign-in was cancelled."));
          return;
        }
        const user = event.data.type === "millinet-auth-success" ? event.data.user : null;
        if (
          !user
          || typeof user.id !== "string"
          || typeof user.username !== "string"
          || typeof user.display_name !== "string"
        ) {
          return;
        }
        finish(null, user);
      };

      window.addEventListener("message", handleMessage);
      timeoutId = window.setTimeout(
        () => finish(new Error("Millinet sign-in timed out. Please try again.")),
        5 * 60 * 1000,
      );
      try {
        popup.location.href = `${authorizeUrl}#${businessId}`;
      } catch {
        finish(new Error("Could not open Millinet sign-in. Please try again."));
      }
    });

    return Object.freeze({ signIn });
  };

  window.Millinet = Object.freeze({ createAuthClient });

  const authPage = document.getElementById("millinet-auth-page");
  if (!authPage) return;

  const supabaseClient = window.supabase
    ? window.supabase.createClient(projectUrl, publishableKey)
    : null;
  const businessId = window.location.hash.slice(1);
  const errorElement = document.getElementById("auth-error");
  const statusElement = document.getElementById("auth-status");
  const loginForm = document.getElementById("auth-login-form");
  const consentPanel = document.getElementById("auth-consent");
  const requestPanel = document.getElementById("auth-request");
  const loginSubmit = document.getElementById("auth-login-submit");
  const approveButton = document.getElementById("auth-approve");
  let authBusiness = null;
  let signedInUser = null;
  let openerNonce = null;
  let openerOrigin = null;

  const showAuthError = (message) => {
    errorElement.textContent = message;
    if (message) statusElement.textContent = "";
  };

  const invokeAuth = async (body) => {
    if (!supabaseClient) {
      throw new Error("Millinet sign-in is unavailable. Please try again later.");
    }
    const { data, error } = await supabaseClient.functions.invoke("username-auth", { body });
    if (error) {
      let message = error.message;
      if (error.context instanceof Response) {
        try {
          const responseBody = await error.context.clone().json();
          if (responseBody.error) message = responseBody.error;
        } catch {
          // Keep the Functions client error when the response is not JSON.
        }
      }
      throw new Error(message);
    }
    if (!data || data.error) {
      throw new Error(data?.error || "Millinet sign-in could not be completed.");
    }
    return data;
  };

  const connectToOpener = (business) => {
    if (!window.opener || window.opener.closed) {
      throw new Error("Open this page from the business website using its Millinet sign-in button.");
    }
    const expectedOrigin = `https://${business.domain}`;
    return new Promise((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        window.removeEventListener("message", handleMessage);
        reject(new Error(`Could not connect. Start sign-in from https://${business.domain}.`));
      }, 10000);
      const handleMessage = (event) => {
        if (
          event.source !== window.opener
          || event.data?.type !== "millinet-auth-init"
        ) {
          return;
        }
        if (event.origin !== expectedOrigin) {
          window.clearTimeout(timeoutId);
          window.removeEventListener("message", handleMessage);
          reject(new Error(`Sign-in must be started from the verified business website: ${expectedOrigin}.`));
          return;
        }
        if (!noncePattern.test(event.data.nonce || "")) return;
        window.clearTimeout(timeoutId);
        window.removeEventListener("message", handleMessage);
        resolve({ origin: event.origin, nonce: event.data.nonce });
      };

      window.addEventListener("message", handleMessage);
      window.opener.postMessage({ type: "millinet-auth-ready" }, "*");
    });
  };

  const showLogin = () => {
    loginForm.hidden = false;
    consentPanel.hidden = true;
    statusElement.textContent = "";
    document.getElementById("auth-username").focus();
  };

  const showConsent = (user) => {
    signedInUser = user;
    loginForm.hidden = true;
    consentPanel.hidden = false;
    document.getElementById("auth-signed-in-user").textContent =
      `Signed in as ${user.display_name} (@${user.username}).`;
  };

  const loadAuthRequest = async () => {
    if (!uuidPattern.test(businessId)) {
      throw new Error("This sign-in page needs a valid Millinet business ID in its address.");
    }

    const { client } = await invokeAuth({
      action: "auth-client",
      client_id: businessId,
    });
    authBusiness = client;
    document.getElementById("auth-business-name").textContent = client.name;
    document.getElementById("auth-business-domain").textContent = client.domain;
    document.title = `Sign in to ${client.name} with Millinet`;
    requestPanel.hidden = false;
    statusElement.textContent = "Connecting to the business website…";

    const connection = await connectToOpener(client);
    openerOrigin = connection.origin;
    openerNonce = connection.nonce;

    const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) throw new Error("Could not check your Millinet session. Please reload.");
    if (!sessionData.session) {
      showLogin();
      return;
    }

    try {
      const profile = await invokeAuth({ action: "auth-profile" });
      showConsent(profile.user);
    } catch {
      statusElement.textContent = "Your Millinet session has expired. Sign in again to continue.";
      showLogin();
    }
  };

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAuthError("");
    statusElement.textContent = "";
    loginSubmit.disabled = true;

    const formData = new FormData(loginForm);
    const username = String(formData.get("username") || "").trim();
    const password = String(formData.get("password") || "");
    try {
      const result = await invokeAuth({ action: "login", username, password });
      const { error: sessionError } = await supabaseClient.auth.setSession({
        access_token: result.access_token,
        refresh_token: result.refresh_token,
      });
      if (sessionError) throw new Error(sessionError.message);
      localStorage.setItem("user", JSON.stringify({
        id: result.user_id,
        username: result.username,
        display_name: result.display_name,
        nameplate_style: result.nameplate_style || null,
      }));
      showConsent({
        id: result.user_id,
        username: result.username,
        display_name: result.display_name,
      });
      loginForm.reset();
    } catch (error) {
      showAuthError(error instanceof Error ? error.message : "Could not sign in to Millinet.");
    } finally {
      loginSubmit.disabled = false;
    }
  });

  approveButton.addEventListener("click", async () => {
    if (!authBusiness || !signedInUser || !openerOrigin || !openerNonce) return;
    showAuthError("");
    statusElement.textContent = "Connecting your account…";
    approveButton.disabled = true;
    document.getElementById("auth-cancel").disabled = true;
    try {
      const profile = await invokeAuth({ action: "auth-profile" });
      if (profile.user.id !== signedInUser.id) {
        throw new Error("Your Millinet session changed. Please reload and try again.");
      }
      window.opener.postMessage({
        type: "millinet-auth-success",
        nonce: openerNonce,
        user: profile.user,
      }, openerOrigin);
      statusElement.textContent = "Signed in. You can close this window.";
      window.setTimeout(() => window.close(), 300);
    } catch (error) {
      showAuthError(error instanceof Error ? error.message : "Could not connect your Millinet account.");
      statusElement.textContent = "";
      approveButton.disabled = false;
      document.getElementById("auth-cancel").disabled = false;
    }
  });

  document.getElementById("auth-cancel").addEventListener("click", () => {
    if (openerOrigin && openerNonce && window.opener && !window.opener.closed) {
      window.opener.postMessage({
        type: "millinet-auth-cancelled",
        nonce: openerNonce,
      }, openerOrigin);
      window.close();
      return;
    }
    window.location.assign("/");
  });

  loadAuthRequest().catch((error) => {
    showAuthError(error instanceof Error ? error.message : "This Millinet sign-in request is invalid.");
  });
})();
