const adClickMessage = document.getElementById("ad-click-message");
const adId = new URLSearchParams(window.location.search).get("ad_id");
const supabaseClient = window.supabase
  ? window.supabase.createClient(
    "https://sgkidgqvibjhgejnaevj.supabase.co",
    "sb_publishable_ngj7vvgY5gYdw2uZeuPAgQ_Pv1RbTfr",
  )
  : null;

const showAdClickError = (message) => {
  adClickMessage.textContent = message;
};

const openAdDestination = async () => {
  if (!adId) {
    showAdClickError("This ad link is missing its ID.");
    return;
  }
  if (!supabaseClient) {
    showAdClickError("The destination service could not be loaded. Please try again later.");
    return;
  }

  const { data, error } = await supabaseClient.functions.invoke("username-auth", {
    body: { action: "ad-click", ad_id: adId },
  });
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
    showAdClickError(message);
    return;
  }
  if (!data || data.error) {
    showAdClickError(data?.error || "Could not open this ad destination. Please try again later.");
    return;
  }

  let destination;
  try {
    destination = new URL(data.redirect_url);
  } catch {
    showAdClickError("This ad does not have a valid destination.");
    return;
  }
  if (!["http:", "https:"].includes(destination.protocol)) {
    showAdClickError("This ad does not have a valid destination.");
    return;
  }

  window.location.replace(destination.href);
};

openAdDestination();
