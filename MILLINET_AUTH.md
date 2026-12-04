# Millinet sign-in for websites

Millinet sign-in uses a popup and returns the account ID, username, and display name to the verified business website. The business ID is the only configuration value. A nonce-based `postMessage` handshake binds the response to the popup and restricts delivery to that business's verified HTTPS origin. User passwords and Millinet session tokens are never shared with the website.

## Set up

Create a business with a verified website in Millinet Dashboard > Business. Copy its **Millinet sign-in client ID**.

Load the integration on your website:

```html
<script src="https://millinet-app.github.io/assets/js/millinet.js"></script>
```

Create an auth client using only your business ID and call `signIn()` from a user click:

```html
<button id="millinet-sign-in" type="button">Sign in with Millinet</button>
<script>
  const millinetAuth = Millinet.createAuthClient({
    businessId: "YOUR_MILLINET_BUSINESS_ID",
  });

  document.getElementById("millinet-sign-in").addEventListener("click", async () => {
    try {
      const user = await millinetAuth.signIn();
      // user is { id, username, display_name }.
      // Establish your website's own session here.
    } catch (error) {
      console.error("Millinet sign-in failed:", error.message);
    }
  });
</script>
```

The integration opens `https://millinet-app.github.io/auth/#BUSINESS_ID`, displays the official business name, and completes sign-in in the popup. Allow popups for your website. Start sign-in from the exact HTTPS origin registered and verified for the business; localhost and other origins are intentionally rejected. Only the verified business origin can receive the signed-in profile.

## Millinet account badge

Load the same integration script, then add a badge using the Millinet username:

```html
<script src="https://millinet-app.github.io/assets/js/millinet.js" defer></script>
<millinet-badge>username</millinet-badge>
```

The badge renders the provided username with Millinet branding. It is a visual element and does not authenticate users or verify that the username exists.

Deploy the updated `username-auth` Edge Function to enable Millinet sign-in. No additional database migration is required.
