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

The badge renders the provided username with Millinet branding. Clicking it opens that username's public Millinet profile in a new tab. The badge itself is visual and does not authenticate users.

The profile page loads the account's display name, username, and Millitoken balance, and reflects its Paper nameplate when equipped. If the viewer is signed in to Millinet, it also compares the profile's balance with the viewer's. Until the updated `username-auth` Edge Function is deployed, it shows the username only. Deploy the function to enable Millinet sign-in and full public profiles; no additional database migration is required.

Loading `millinet.js` from a verified HTTPS business domain also increments that business's total visits once per script load. Apply `20261220123000_millinet_business_visit_tracking.sql` and deploy the updated `username-auth` function to enable visit tracking.
