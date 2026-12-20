const supabaseUrl = "https://sgkidgqvibjhgejnaevj.supabase.co";
const supabaseKey = "sb_publishable_ngj7vvgY5gYdw2uZeuPAgQ_Pv1RbTfr";
const supabaseClient = window.supabase
  ? window.supabase.createClient(supabaseUrl, supabaseKey)
  : null;

const applyNameplateStyle = (element, style) => {
  if (element) element.classList.toggle("nameplate-paper", style === "paper");
};

const headerButtons = document.getElementById("header-buttons");
if (localStorage.getItem("user")) {
  const user = JSON.parse(localStorage.getItem("user"));
  headerButtons.innerHTML = `
    <span class="header-greeting"></span>
    <button><span class="title-3">Dashboard</span></button>
    <button><span class="title-3">Logout</span></button>
  `;
  const headerGreeting = headerButtons.querySelector(".header-greeting");
  headerGreeting.textContent = user.display_name || user.username || "";
  headerGreeting.classList.add("display-name-occurrence");
  applyNameplateStyle(headerGreeting, user.nameplate_style);
  headerButtons.querySelector("button:first-of-type").addEventListener("click", () => {
    window.location.href = "/dashboard/";
  });
  const logoutButton = headerButtons.querySelector("button:last-child");
  logoutButton.addEventListener("click", async () => {
    if (supabaseClient) await supabaseClient.auth.signOut();
    localStorage.removeItem("user");
    window.location.href = "/";
  });
} else {
  headerButtons.innerHTML = `
    <button><span class="title-3">Login</span></button>
  `;
  const loginButton = headerButtons.querySelector("button");
  loginButton.addEventListener("click", () => {
    window.location.href = "/login";
  });
}

const requestUsernameAuth = async (action, username, password, errorElement, displayName) => {
  const { data, error } = await supabaseClient.functions.invoke("username-auth", {
    body: { action, username, password, display_name: displayName },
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
    errorElement.textContent = message;
    return null;
  }

  if (!data || data.error) {
    errorElement.textContent = data && data.error
      ? data.error
      : "Authentication request failed.";
    return null;
  }

  return data;
};

const loginButtons = document.querySelector(".login_button");
if (loginButtons) {
  loginButtons.addEventListener("click", () => {
    window.location.href = "/login";
  });
}

const loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(loginForm);
    const username = String(formData.get("username") || "").trim();
    const password = String(formData.get("password") || "");
    const error = document.getElementById("login-error");

    if (!username || !password) {
      error.textContent = "Enter both your username and password.";
      return;
    }

    if (!supabaseClient) {
      error.textContent = "Supabase could not be loaded.";
      return;
    }

    const data = await requestUsernameAuth("login", username, password, error);
    if (!data) return;

    const { error: sessionError } = await supabaseClient.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });

    if (sessionError) {
      error.textContent = sessionError.message;
      return;
    }

    localStorage.setItem("user", JSON.stringify({
      id: data.user_id,
      username: data.username,
      display_name: data.display_name,
      nameplate_style: data.nameplate_style || null,
    }));
    window.location.href = "/";
  });
}

const signupForm = document.getElementById("signup-form");
if (signupForm) {
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(signupForm);
    const displayName = String(formData.get("display_name") || "").trim();
    const username = String(formData.get("username") || "").trim();
    const password = String(formData.get("password") || "");
    const error = document.getElementById("signup-error");

    if (!displayName || displayName.length > 40 || !username || !password) {
      error.textContent = "Enter a display name (up to 40 characters), username, and password.";
      return;
    }

    if (!supabaseClient) {
      error.textContent = "Supabase could not be loaded.";
      return;
    }

    const data = await requestUsernameAuth("signup", username, password, error, displayName);
    if (!data) return;

    const { error: sessionError } = await supabaseClient.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });

    if (sessionError) {
      error.textContent = sessionError.message;
      return;
    }

    localStorage.setItem("user", JSON.stringify({
      id: data.user_id,
      username: data.username,
      display_name: data.display_name,
      nameplate_style: data.nameplate_style || null,
    }));

    window.location.href = "/";
  });
}

const dashboardPage = document.getElementById("dashboard-page");
if (dashboardPage) {
  const adsEmbedCode = document.getElementById("ads-embed-code");
  if (adsEmbedCode) {
    adsEmbedCode.textContent =
      `<script src="https://millinet-app.github.io/assets/js/ads.js" defer></script>`;
  }

  const tabs = Array.from(dashboardPage.querySelectorAll("[role='tab']"));
  const panels = Array.from(dashboardPage.querySelectorAll("[role='tabpanel']"));
  const businessMessage = document.getElementById("business-action-message");
  const adForm = document.getElementById("ad-form");
  let currentUserId = "";
  let editingAd = null;

  const setAdFormMode = (ad = null) => {
    editingAd = ad;
    adForm.reset();
    document.getElementById("ad-form-error").textContent = "";
    document.getElementById("ad-form-message").textContent = "";
    document.getElementById("ad-form-title").textContent = ad ? "Edit ad" : "Create an ad";
    document.getElementById("ad-submit").textContent = ad ? "Save changes" : "Submit Ad";
    document.getElementById("ad-target").value = ad ? ad.target : "";
    document.getElementById("ad-image-guidance").textContent = ad
      ? "Keep an existing image or add at least one replacement. Each format accepts any dimensions with its exact aspect ratio. Changes to published ads take effect immediately."
      : "Add at least one image. Each format accepts any dimensions with its exact aspect ratio.";

    const imageSpecs = [
      { name: "Banner", path: "banner_path", labelId: "ad-banner-label", ratio: "32:3" },
      { name: "Sidebar", path: "sidebar_path", labelId: "ad-sidebar-label", ratio: "6:35" },
      { name: "Square", path: "square_path", labelId: "ad-square-label", ratio: "1:1" },
      { name: "Wide", path: "wide_path", labelId: "ad-wide-label", ratio: "16:5" },
    ];
    const currentImages = document.getElementById("ad-current-images");
    currentImages.replaceChildren();
    imageSpecs.forEach((spec) => {
      const label = document.getElementById(spec.labelId);
      label.textContent = ad
        ? `${spec.name} image — ${spec.ratio} aspect ratio (optional replacement, PNG/JPEG/WebP, up to 10 MB)`
        : `${spec.name} image — ${spec.ratio} aspect ratio (optional, PNG/JPEG/WebP, up to 10 MB)`;
      const path = ad && ad[spec.path];
      if (!path) return;

      const figure = document.createElement("figure");
      const image = document.createElement("img");
      const caption = document.createElement("figcaption");
      image.src = supabaseClient.storage.from("millinet-ad-assets").getPublicUrl(path).data.publicUrl;
      image.alt = `Current ${spec.name.toLowerCase()} ad image`;
      caption.textContent = `Current ${spec.name.toLowerCase()} image`;
      figure.append(image, caption);
      currentImages.append(figure);
    });
    currentImages.hidden = currentImages.childElementCount === 0;
  };

  const activateTab = (selectedTab) => {
    tabs.forEach((tab) => {
      const selected = tab === selectedTab;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });

    panels.forEach((panel) => {
      panel.hidden = panel.id !== selectedTab.getAttribute("aria-controls");
    });
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(tab));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const nextTab = tabs[(index + direction + tabs.length) % tabs.length];
      activateTab(nextTab);
      nextTab.focus();
    });
  });

  const callDashboardAction = async (body, errorElement) => {
    if (!supabaseClient) {
      errorElement.textContent = "Supabase could not be loaded.";
      return null;
    }

    const { data, error } = await supabaseClient.functions.invoke("username-auth", { body });
    if (error) {
      let message = error.message;
      if (error.context instanceof Response) {
        try {
          const responseBody = await error.context.clone().json();
          if (
            responseBody.error === "Unsupported authentication action."
            && body.action === "ad-edit"
          ) {
            message = "Ad editing needs the updated username-auth function. Deploy the latest function, then try again.";
          } else if (
            responseBody.error === "Unsupported authentication action."
            && body.action === "app-create"
          ) {
            message = "Adding apps needs the updated username-auth function and millinet-apps migration. Apply the migration and deploy the latest function, then try again.";
          } else if (
            responseBody.error === "Unsupported authentication action."
            && ["shop-purchase", "nameplate-equip"].includes(body.action)
          ) {
            message = "The nameplate shop needs the updated username-auth function. Apply its migration and redeploy the function.";
          } else if (responseBody.error) {
            message = responseBody.error;
          }
        } catch {
          // Keep the Functions client error when the response is not JSON.
        }
      }
      errorElement.textContent = message;
      return null;
    }
    if (!data || data.error) {
      errorElement.textContent = data && data.error
        ? data.error
        : "The request could not be completed.";
      return null;
    }
    return data;
  };

  const shellForm = document.getElementById("shell-form");
  const shellCommand = document.getElementById("shell-command");
  const shellOutput = document.getElementById("shell-output");
  const appendShellLine = (text, className = "") => {
    const line = document.createElement("p");
    if (className) line.className = className;
    line.textContent = text;
    shellOutput.append(line);
    shellOutput.scrollTop = shellOutput.scrollHeight;
  };

  shellForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const command = shellCommand.value.trim();
    if (!command) return;

    appendShellLine(`> ${command}`, "shell-command-output");
    shellCommand.value = "";

    if (/^help$/i.test(command)) {
      appendShellLine("Available commands: help, clear, app start <app id>");
      return;
    }
    if (/^clear$/i.test(command)) {
      shellOutput.replaceChildren();
      return;
    }

    const appCommand = command.match(/^app\s+start\s+(\S+)$/i);
    if (!appCommand) {
      appendShellLine("Unknown command. Type help to see available commands.", "shell-error");
      return;
    }

    const appId = appCommand[1];
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?){2}$/.test(appId)) {
      appendShellLine("Enter a valid app ID in creator.name.type format.", "shell-error");
      return;
    }

    const popup = window.open("about:blank", "_blank", "popup,width=1100,height=760");
    if (!popup) {
      appendShellLine("Allow popups for Millinet to start this app.", "shell-error");
      return;
    }
    popup.opener = null;
    appendShellLine(`Starting ${appId}…`, "shell-status");

    try {
      if (!supabaseClient) throw new Error("Supabase could not be loaded.");
      const { data, error } = await supabaseClient.functions.invoke("username-auth", {
        body: { action: "app-lookup", app_id: appId },
      });
      if (error) {
        let message = error.message;
        if (error.context instanceof Response) {
          try {
            const responseBody = await error.context.clone().json();
            if (responseBody.error === "Unsupported authentication action.") {
              message = "App launching needs the updated username-auth function and millinet-apps migration.";
            } else if (responseBody.error) {
              message = responseBody.error;
            }
          } catch {
            // Keep the Functions client error when the response is not JSON.
          }
        }
        throw new Error(message);
      }
      if (!data || data.error) {
        throw new Error(data?.error || "Could not find this app.");
      }

      const appUrl = new URL(data.url);
      if (appUrl.protocol !== "https:" || appUrl.username || appUrl.password) {
        throw new Error("This app's registered URL is invalid.");
      }
      popup.location.replace(appUrl.href);
      appendShellLine(`Started ${appId}.`);
    } catch (error) {
      popup.close();
      appendShellLine(
        error instanceof Error ? error.message : "Could not start this app.",
        "shell-error",
      );
    }
  });

  const renderShopData = (balance, inventory) => {
    const buyButton = document.getElementById("buy-nameplate-paper");
    const ownsPaper = inventory.some((item) => item.item_id === "nameplate-paper");
    buyButton.disabled = ownsPaper || balance < 300;
    buyButton.textContent = ownsPaper
      ? "Owned"
      : balance < 300
        ? "Insufficient balance"
        : "Buy";
  };

  const renderNameplateData = (displayName, style, inventory) => {
    const preview = document.getElementById("nameplate-preview-name");
    const paperButton = document.getElementById("nameplate-paper-button");
    const ownsPaper = inventory.some((item) => item.item_id === "nameplate-paper");
    preview.textContent = displayName;
    applyNameplateStyle(preview, "paper");
    paperButton.disabled = !ownsPaper;
    paperButton.setAttribute("aria-pressed", String(style === "paper"));
    paperButton.textContent = style === "paper" ? "Paper (Applied)" : "Paper";
    if (!ownsPaper) {
      document.getElementById("nameplate-message").textContent =
        "Purchase Nameplate - Paper in the Shop to use it.";
    }
  };

  const renderBusinessData = (domains, businesses, apps) => {
    const verifiedList = document.getElementById("verified-domain-list");
    const pendingList = document.getElementById("pending-domain-list");
    const businessList = document.getElementById("business-list");
    const appList = document.getElementById("app-list");
    const createBusinessButton = document.getElementById("create-business-toggle");
    const businessForm = document.getElementById("business-form");
    const businessDomainSelect = document.getElementById("business-domain");
    const verifiedDomains = domains.filter((domain) => domain.verification_status === "verified");
    const pendingDomains = domains.filter((domain) => domain.verification_status === "pending");
    const availableDomains = verifiedDomains.filter((domain) =>
      !businesses.some((business) => business.domain_id === domain.id)
    );

    verifiedList.replaceChildren();
    if (!verifiedDomains.length) {
      const empty = document.createElement("li");
      empty.textContent = "No verified domains yet.";
      verifiedList.append(empty);
    }

    verifiedDomains.forEach((domain) => {
      const business = businesses.find((item) => item.domain_id === domain.id);
      const item = document.createElement("li");
      const domainName = document.createElement("strong");
      const status = document.createElement("span");
      domainName.textContent = domain.domain;
      status.textContent = business ? `Used by ${business.name}` : "Available";
      item.append(domainName, status);
      verifiedList.append(item);
    });

    createBusinessButton.hidden = availableDomains.length === 0;
    businessForm.hidden = true;
    businessDomainSelect.replaceChildren();
    availableDomains.forEach((domain) => {
      const option = document.createElement("option");
      option.value = domain.id;
      option.textContent = domain.domain;
      businessDomainSelect.append(option);
    });

    pendingList.replaceChildren();
    if (!pendingDomains.length) {
      const empty = document.createElement("li");
      empty.textContent = "No pending domains.";
      pendingList.append(empty);
    }

    pendingDomains.forEach((domain) => {
      const item = document.createElement("li");
      const domainName = document.createElement("strong");
      const instructions = document.createElement("p");
      const fileContent = document.createElement("code");
      const expiry = document.createElement("p");
      const verifyButton = document.createElement("button");
      const expired = new Date(domain.expires_at).getTime() <= Date.now();

      item.className = "pending-domain";
      domainName.textContent = domain.domain;
      instructions.textContent = "Place a file named verify.mnetverify in this site's root folder. Its contents must be your user ID:";
      fileContent.textContent = currentUserId;
      expiry.textContent = expired
        ? "This verification request expired."
        : `Expires ${new Date(domain.expires_at).toLocaleString()}`;
      verifyButton.type = "button";
      verifyButton.className = "dashboard-action";
      verifyButton.textContent = expired ? "Restart verification" : "Check verification";
      verifyButton.addEventListener("click", async () => {
        verifyButton.disabled = true;
        businessMessage.textContent = "";
        const result = await callDashboardAction(
          expired
            ? { action: "domain-request", domain: domain.domain }
            : { action: "domain-check", domain_id: domain.id },
          businessMessage,
        );
        if (result) {
          await loadDashboard();
          businessMessage.textContent = result.message
            || "Verification request updated.";
        }
        verifyButton.disabled = false;
      });

      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = "copy-user-id";
      copyButton.textContent = "Copy user ID";
      copyButton.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(currentUserId);
          businessMessage.textContent = "User ID copied.";
        } catch {
          businessMessage.textContent = "Copy failed. Select and copy the user ID above.";
        }
      });

      item.append(domainName, instructions, fileContent, expiry, copyButton, verifyButton);
      pendingList.append(item);
    });

    businessList.replaceChildren();
    if (!businesses.length) {
      const empty = document.createElement("li");
      empty.textContent = "No businesses yet.";
      businessList.append(empty);
    }

    appList.replaceChildren();
    if (!apps.length) {
      const empty = document.createElement("li");
      empty.textContent = "No apps yet.";
      appList.append(empty);
    }

    apps.forEach((app) => {
      const item = document.createElement("li");
      const appLink = document.createElement("a");
      const appId = document.createElement("code");
      const appUrl = new URL(app.url);
      appLink.href = appUrl.href;
      appLink.textContent = appUrl.href;
      appLink.target = "_blank";
      appLink.rel = "noopener noreferrer";
      appId.textContent = app.app_id;
      item.append(appId, appLink);
      appList.append(item);
    });

    businesses.forEach((business, index) => {
      const domain = domains.find((item) => item.id === business.domain_id);
      const item = document.createElement("li");
      if (business.icon) {
        const icon = document.createElement("img");
        icon.src = business.icon;
        icon.alt = "";
        icon.referrerPolicy = "no-referrer";
        item.append(icon);
      }
      const details = document.createElement("span");
      details.textContent = domain
        ? `${business.name} — ${domain.domain}`
        : business.name;
      const authClient = document.createElement("span");
      const authClientLabel = document.createElement("span");
      const authClientId = document.createElement("code");
      const copyAuthClientId = document.createElement("button");
      authClient.className = "business-auth-client";
      authClientLabel.textContent = "Millinet sign-in client ID: ";
      authClientId.textContent = business.id;
      copyAuthClientId.type = "button";
      copyAuthClientId.className = "dashboard-action";
      copyAuthClientId.textContent = "Copy client ID";
      copyAuthClientId.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(business.id);
          businessMessage.textContent = "Millinet sign-in client ID copied.";
        } catch {
          businessMessage.textContent =
            "Copy failed. Select and copy the Millinet sign-in client ID.";
        }
      });
      authClient.append(authClientLabel, authClientId, copyAuthClientId);
      const analyticsButton = document.createElement("button");
      const analytics = document.createElement("div");
      const totalVisits = document.createElement("p");
      const adVisits = document.createElement("p");
      const formatCount = (value) => {
        const count = Number(value);
        return Number.isFinite(count) ? new Intl.NumberFormat().format(count) : "Unavailable";
      };

      analyticsButton.type = "button";
      analyticsButton.className = "dashboard-action analytics-toggle";
      analyticsButton.textContent = "Analytics";
      analyticsButton.setAttribute("aria-expanded", "false");
      analyticsButton.setAttribute("aria-controls", `business-analytics-${index}`);
      analytics.id = `business-analytics-${index}`;
      analytics.className = "business-analytics";
      analytics.hidden = true;
      totalVisits.textContent = `Total visits: ${formatCount(business.total_visits)}`;
      adVisits.textContent = `Millinet Ads visits: ${formatCount(business.mn_ads_visits)}`;
      analytics.append(totalVisits, adVisits);
      analyticsButton.addEventListener("click", () => {
        analytics.hidden = !analytics.hidden;
        analyticsButton.setAttribute("aria-expanded", String(!analytics.hidden));
      });

      item.append(details, authClient, analyticsButton, analytics);
      businessList.append(item);
    });
  };

  const renderAdData = (ads) => {
    const adList = document.getElementById("ad-list");
    const errorElement = document.getElementById("ad-action-error");
    const messageElement = document.getElementById("ad-action-message");
    const formatCount = (value) => {
      const count = Number(value);
      return Number.isFinite(count) ? new Intl.NumberFormat().format(count) : "Unavailable";
    };
    const createTokenAmount = (value) => {
      const amount = document.createElement("span");
      const icon = document.createElement("img");
      const count = document.createElement("span");
      amount.className = "ad-token-amount";
      icon.className = "millitoken-icon";
      icon.src = "/assets/images/millitoken.png";
      icon.alt = "";
      icon.setAttribute("aria-hidden", "true");
      count.textContent = formatCount(value);
      amount.append(icon, count);
      return amount;
    };
    adList.replaceChildren();
    errorElement.textContent = "";
    messageElement.textContent = "";

    if (!ads.length) {
      const empty = document.createElement("li");
      empty.textContent = "No ads yet.";
      adList.append(empty);
      return;
    }

    const statusLabels = {
      draft: "Draft",
      active: "Published",
      pending: "Pending review",
      rejected: "Rejected",
    };

    ads.forEach((ad) => {
      const item = document.createElement("li");
      const target = document.createElement("span");
      const status = document.createElement("span");
      const actions = document.createElement("div");
      const editButton = document.createElement("button");
      const deleteButton = document.createElement("button");
      const clickSummary = document.createElement("div");
      const clicksPerDay = document.createElement("span");
      const tokensPerDay = document.createElement("span");
      const historyToggle = document.createElement("button");
      const history = document.createElement("div");
      const historyList = document.createElement("ul");
      const historyId = `ad-click-history-${ad.id}`;
      target.className = "ad-list-target";
      target.textContent = ad.target;
      status.textContent = statusLabels[ad.status] || ad.status;
      actions.className = "ad-list-actions";
      clickSummary.className = "ad-click-summary";
      clicksPerDay.textContent = `Clicks/day: ${formatCount(ad.clicks_day)}`;
      tokensPerDay.className = "ad-tokens-per-day";
      tokensPerDay.append(document.createTextNode("Earned/day: "), createTokenAmount(ad.millitokens_day));
      historyToggle.type = "button";
      historyToggle.className = "ad-click-history-toggle";
      historyToggle.textContent = "+";
      historyToggle.setAttribute("aria-expanded", "false");
      historyToggle.setAttribute("aria-controls", historyId);
      historyToggle.setAttribute("aria-label", `Show click totals for ${ad.target}`);
      history.id = historyId;
      history.className = "ad-click-history";
      history.hidden = true;
      historyList.className = "ad-click-history-list";
      [
        ["1 day", ad.clicks_day],
        ["1 week", ad.clicks_week],
        ["1 month", ad.clicks_month],
        ["6 months", ad.clicks_six_months],
        ["1 year", ad.clicks_year],
        ["All time", ad.clicks_all_time],
      ].forEach(([period, value]) => {
        const row = document.createElement("li");
        const label = document.createElement("span");
        const count = document.createElement("strong");
        label.textContent = period;
        count.textContent = formatCount(value);
        row.append(label, count);
        historyList.append(row);
      });
      history.append(historyList);
      historyToggle.addEventListener("click", () => {
        history.hidden = !history.hidden;
        historyToggle.setAttribute("aria-expanded", String(!history.hidden));
        historyToggle.textContent = history.hidden ? "+" : "-";
        historyToggle.setAttribute(
          "aria-label",
          `${history.hidden ? "Show" : "Hide"} click totals for ${ad.target}`,
        );
      });
      clickSummary.append(clicksPerDay, tokensPerDay, historyToggle);

      editButton.type = "button";
      editButton.className = "dashboard-action";
      editButton.textContent = "Edit";
      editButton.addEventListener("click", () => {
        setAdFormMode(ad);
        adForm.hidden = false;
        activateTab(document.getElementById("tab-advertising"));
        document.getElementById("ad-target").focus();
      });

      deleteButton.type = "button";
      deleteButton.className = "dashboard-action delete-ad-action";
      deleteButton.textContent = "Delete";
      deleteButton.addEventListener("click", async () => {
        if (!window.confirm(`Delete this ad: ${ad.target}? This cannot be undone.`)) return;

        deleteButton.disabled = true;
        errorElement.textContent = "";
        messageElement.textContent = "";
        const result = await callDashboardAction(
          { action: "ad-delete", ad_id: ad.id },
          errorElement,
        );
        if (!result) {
          deleteButton.disabled = false;
          return;
        }

        await loadDashboard();
        messageElement.textContent = result.cleanup_warning || "Ad deleted.";
      });

      if (ad.status === "draft") {
        const publishButton = document.createElement("button");
        publishButton.type = "button";
        publishButton.className = "dashboard-action";
        publishButton.textContent = "Publish";
        publishButton.addEventListener("click", async () => {
          publishButton.disabled = true;
          errorElement.textContent = "";
          messageElement.textContent = "";
          const result = await callDashboardAction(
            { action: "ad-publish", ad_id: ad.id },
            errorElement,
          );
          if (!result) {
            publishButton.disabled = false;
            return;
          }

          await loadDashboard();
          messageElement.textContent = "Ad published.";
        });
        actions.append(publishButton);
      }

      actions.append(editButton, status, deleteButton);
      item.append(target, actions, clickSummary, history);
      adList.append(item);
    });
  };

  const loadDashboard = async () => {
    const errorElement = document.getElementById("dashboard-error");
    const balanceElement = document.getElementById("millitokens-balance");
    const welcomeElement = document.getElementById("dashboard-welcome");
    errorElement.textContent = "";

    if (!supabaseClient) {
      errorElement.textContent = "Supabase could not be loaded.";
      return;
    }

    const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) {
      errorElement.textContent = sessionError.message;
      return;
    }
    if (!sessionData.session) {
      window.location.href = "/login.html";
      return;
    }
    currentUserId = sessionData.session.user.id;

    const data = await callDashboardAction({ action: "dashboard" }, errorElement);
    if (!data) return;

    const balance = Number(data.millitokens);
    if (!Number.isFinite(balance)) {
      errorElement.textContent = "Your balance is unavailable.";
      return;
    }

    const displayName = data.display_name || data.username;
    const nameplateStyle = data.nameplate_style || null;
    const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
    localStorage.setItem("user", JSON.stringify({
      ...storedUser,
      id: data.user_id,
      username: data.username,
      display_name: displayName,
      nameplate_style: nameplateStyle,
    }));
    welcomeElement.replaceChildren(document.createTextNode("Welcome, "));
    const welcomeName = document.createElement("span");
    welcomeName.className = "display-name-occurrence";
    welcomeName.textContent = displayName;
    applyNameplateStyle(welcomeName, nameplateStyle);
    welcomeElement.append(welcomeName);
    const formattedBalance = new Intl.NumberFormat().format(balance);
    balanceElement.textContent = formattedBalance;
    balanceElement.closest(".token-card").classList.toggle(
      "token-card-large-balance",
      formattedBalance.replace(/\D/g, "").length > 9,
    );
    const profileName = document.getElementById("profile-display-name");
    profileName.textContent = displayName;
    applyNameplateStyle(profileName, nameplateStyle);
    document.getElementById("profile-username").textContent = data.username;
    renderShopData(balance, data.inventory || []);
    renderNameplateData(displayName, nameplateStyle, data.inventory || []);
    renderBusinessData(data.domains || [], data.businesses || [], data.apps || []);
    renderAdData(data.ads || []);
  };

  document.getElementById("profile-customize-toggle").addEventListener("click", (event) => {
    const panel = document.getElementById("profile-customize-panel");
    panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
  });

  document.getElementById("profile-nameplate-toggle").addEventListener("click", (event) => {
    const panel = document.getElementById("profile-nameplate-panel");
    panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
  });

  document.getElementById("buy-nameplate-paper").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const errorElement = document.getElementById("shop-error");
    const messageElement = document.getElementById("shop-message");
    errorElement.textContent = "";
    messageElement.textContent = "";
    button.disabled = true;
    const result = await callDashboardAction(
      { action: "shop-purchase", item_id: "nameplate-paper" },
      errorElement,
    );
    if (!result) {
      button.disabled = false;
      return;
    }
    await loadDashboard();
    messageElement.textContent =
      "Nameplate - Paper purchased. Equip it in Profile > Customize > Nameplate.";
  });

  document.getElementById("nameplate-paper-button").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const errorElement = document.getElementById("nameplate-error");
    const messageElement = document.getElementById("nameplate-message");
    errorElement.textContent = "";
    messageElement.textContent = "";
    button.disabled = true;
    const result = await callDashboardAction(
      { action: "nameplate-equip", nameplate_style: "paper" },
      errorElement,
    );
    if (!result) {
      button.disabled = false;
      return;
    }
    const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
    localStorage.setItem("user", JSON.stringify({
      ...storedUser,
      nameplate_style: result.nameplate_style,
    }));
    document.querySelectorAll(".display-name-occurrence").forEach((name) => {
      applyNameplateStyle(name, result.nameplate_style);
    });
    button.setAttribute("aria-pressed", "true");
    button.textContent = "Paper (Applied)";
    messageElement.textContent = "Paper nameplate applied.";
    button.disabled = false;
  });

  document.getElementById("verify-domain-toggle").addEventListener("click", () => {
    const form = document.getElementById("verify-domain-form");
    form.hidden = !form.hidden;
    if (!form.hidden) document.getElementById("domain-input").focus();
  });

  document.getElementById("create-business-toggle").addEventListener("click", () => {
    const form = document.getElementById("business-form");
    form.hidden = !form.hidden;
    if (!form.hidden) document.getElementById("business-name").focus();
  });

  document.getElementById("add-app-toggle").addEventListener("click", () => {
    const form = document.getElementById("app-form");
    form.hidden = !form.hidden;
    if (!form.hidden) document.getElementById("app-url").focus();
  });

  document.getElementById("app-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const errorElement = document.getElementById("app-form-error");
    const submitButton = document.getElementById("app-submit");
    errorElement.textContent = "";
    submitButton.disabled = true;

    const formData = new FormData(form);
    const url = String(formData.get("url") || "").trim();
    const appId = String(formData.get("app_id") || "").trim();
    const idPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?){2}$/;
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      errorElement.textContent = "Enter a valid app URL.";
      submitButton.disabled = false;
      return;
    }
    if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password) {
      errorElement.textContent = "App URLs must use HTTPS and cannot include credentials.";
      submitButton.disabled = false;
      return;
    }
    if (!idPattern.test(appId)) {
      errorElement.textContent = "Use the creator.name.type format, such as mpo.fight-stickmen.game.";
      submitButton.disabled = false;
      return;
    }

    const result = await callDashboardAction({
      action: "app-create",
      app_id: appId,
      app_url: parsedUrl.href,
    }, errorElement);
    if (result) {
      form.reset();
      form.hidden = true;
      document.getElementById("app-action-message").textContent = "App added.";
      await loadDashboard();
    }
    submitButton.disabled = false;
  });

  document.getElementById("verify-domain-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    businessMessage.textContent = "";
    const domain = String(new FormData(event.currentTarget).get("domain") || "").trim();
    const result = await callDashboardAction(
      { action: "domain-request", domain },
      businessMessage,
    );
    if (!result) return;
    document.getElementById("verify-domain-form").hidden = true;
    document.getElementById("verify-domain-form").reset();
    await loadDashboard();
    businessMessage.textContent =
      `Add verify.mnetverify to the root of ${result.domain.domain} with this exact content: ${result.user_id}`;
  });

  document.getElementById("business-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const errorElement = document.getElementById("business-form-error");
    errorElement.textContent = "";
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") || "").trim();
    const domainId = String(formData.get("domain_id") || "");
    let iconUrl = String(formData.get("icon_url") || "").trim();
    const iconFile = formData.get("icon_file");
    let uploadedPath = "";

    if (iconFile && iconFile.size && iconUrl) {
      errorElement.textContent = "Choose an icon URL or upload a file, not both.";
      return;
    }

    if (iconFile && iconFile.size) {
      const allowedTypes = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/webp": "webp",
      };
      if (!allowedTypes[iconFile.type] || iconFile.size > 2 * 1024 * 1024) {
        errorElement.textContent = "Choose a PNG, JPEG, or WebP image up to 2 MB.";
        return;
      }

      uploadedPath = `${currentUserId}/${crypto.randomUUID()}.${allowedTypes[iconFile.type]}`;
      const { error: uploadError } = await supabaseClient.storage
        .from("business-icons")
        .upload(uploadedPath, iconFile, {
          cacheControl: "3600",
          contentType: iconFile.type,
          upsert: false,
        });
      if (uploadError) {
        errorElement.textContent = uploadError.message;
        return;
      }
      iconUrl = supabaseClient.storage.from("business-icons").getPublicUrl(uploadedPath).data.publicUrl;
    }

    if (iconUrl) {
      try {
        if (new URL(iconUrl).protocol !== "https:") throw new Error("HTTPS required");
      } catch {
        errorElement.textContent = "Icon URLs must use HTTPS.";
        return;
      }
    }

    const result = await callDashboardAction({
      action: "business-create",
      name,
      domain_id: domainId,
      icon_url: iconUrl || null,
    }, errorElement);

    if (!result) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabaseClient.storage
          .from("business-icons")
          .remove([uploadedPath]);
        if (cleanupError) {
          errorElement.textContent += " The uploaded icon could not be removed.";
        }
      }
      return;
    }

    form.reset();
    form.hidden = true;
    businessMessage.textContent = "Business created. This domain is now in use.";
    await loadDashboard();
  });

  document.getElementById("make-ad-toggle").addEventListener("click", () => {
    const showCreateForm = adForm.hidden || editingAd;
    if (showCreateForm) {
      setAdFormMode();
      adForm.hidden = false;
      document.getElementById("ad-banner").focus();
    } else {
      adForm.hidden = true;
      setAdFormMode();
    }
  });

  document.getElementById("ad-cancel").addEventListener("click", () => {
    adForm.hidden = true;
    setAdFormMode();
    document.getElementById("ad-form-error").textContent = "";
    document.getElementById("ad-form-message").textContent = "";
  });

  adForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submitButton = document.getElementById("ad-submit");
    const errorElement = document.getElementById("ad-form-error");
    const messageElement = document.getElementById("ad-form-message");
    const formData = new FormData(form);
    const adBeingEdited = editingAd;
    const target = String(formData.get("target") || "").trim();
    const imageSpecs = [
      { field: "banner", name: "banner", width: 32, height: 3 },
      { field: "sidebar", name: "sidebar", width: 6, height: 35 },
      { field: "square", name: "square", width: 1, height: 1 },
      { field: "wide", name: "wide", width: 16, height: 5 },
    ];
    const allowedTypes = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp",
    };
    const images = [];

    errorElement.textContent = "";
    messageElement.textContent = "";
    if (!supabaseClient || !currentUserId) {
      errorElement.textContent = "Sign in before creating or editing an ad.";
      return;
    }
    if (!target || target.length > 2048) {
      errorElement.textContent = "Enter a destination URL or business name.";
      return;
    }

    for (const spec of imageSpecs) {
      const file = formData.get(spec.field);
      if (!file || !file.size) {
        continue;
      }

      if (!allowedTypes[file.type] || file.size > 10 * 1024 * 1024) {
        errorElement.textContent = `${spec.name} must be a PNG, JPEG, or WebP image up to 10 MB.`;
        return;
      }

      let bitmap;
      try {
        bitmap = await createImageBitmap(file);
      } catch {
        errorElement.textContent = `Could not read the ${spec.name} image.`;
        return;
      }
      const dimensionsMatch = bitmap.width * spec.height === bitmap.height * spec.width;
      bitmap.close();
      if (!dimensionsMatch) {
        errorElement.textContent =
          `${spec.name} image must have an exact ${spec.width}:${spec.height} aspect ratio.`;
        return;
      }

      images.push({ ...spec, file, extension: allowedTypes[file.type] });
    }

    const hasExistingImage = adBeingEdited
      && [adBeingEdited.banner_path, adBeingEdited.sidebar_path, adBeingEdited.square_path, adBeingEdited.wide_path]
        .some(Boolean);
    if (!images.length && !hasExistingImage) {
      errorElement.textContent = "Add at least one ad image.";
      return;
    }

    const uploadedPaths = [];
    const assetPaths = adBeingEdited
      ? {
        banner: adBeingEdited.banner_path,
        sidebar: adBeingEdited.sidebar_path || null,
        square: adBeingEdited.square_path || null,
        wide: adBeingEdited.wide_path || null,
      }
      : {};
    submitButton.disabled = true;
    for (const image of images) {
      const path = `${currentUserId}/${crypto.randomUUID()}-${image.name}.${image.extension}`;
      const { error: uploadError } = await supabaseClient.storage
        .from("millinet-ad-assets")
        .upload(path, image.file, {
          cacheControl: "3600",
          contentType: image.file.type,
          upsert: false,
        });

      if (uploadError) {
        errorElement.textContent = uploadError.message;
        if (uploadedPaths.length) {
          const { error: cleanupError } = await supabaseClient.storage
            .from("millinet-ad-assets")
            .remove(uploadedPaths);
          if (cleanupError) {
            errorElement.textContent += " Some uploaded files could not be removed.";
          }
        }
        submitButton.disabled = false;
        return;
      }

      uploadedPaths.push(path);
      assetPaths[image.name] = path;
    }

    const requestBody = {
      action: adBeingEdited ? "ad-edit" : "ad-create",
      target,
      banner_path: assetPaths.banner,
      sidebar_path: assetPaths.sidebar || null,
      square_path: assetPaths.square || null,
      wide_path: assetPaths.wide || null,
    };
    if (adBeingEdited) requestBody.ad_id = adBeingEdited.id;
    const result = await callDashboardAction(requestBody, errorElement);

    if (!result) {
      if (uploadedPaths.length) {
        const { error: cleanupError } = await supabaseClient.storage
          .from("millinet-ad-assets")
          .remove(uploadedPaths);
        if (cleanupError) {
          errorElement.textContent += " Uploaded ad images could not be removed.";
        }
      }
      submitButton.disabled = false;
      return;
    }

    form.reset();
    form.hidden = true;
    setAdFormMode();
    await loadDashboard();
    if (adBeingEdited) {
      messageElement.textContent = result.cleanup_warning || "Ad updated.";
    } else {
      const trackingUrl = new URL("/ad-click.html", window.location.origin);
      trackingUrl.searchParams.set("ad_id", result.ad.id);
      messageElement.textContent = "Ad saved as a draft. Use this link as the ad's click destination: ";
      const trackingLink = document.createElement("a");
      trackingLink.href = trackingUrl.href;
      trackingLink.textContent = trackingUrl.href;
      messageElement.append(trackingLink);
    }
    submitButton.disabled = false;
  });

  loadDashboard();
}