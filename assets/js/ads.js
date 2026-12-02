const adsEndpoint = "https://sgkidgqvibjhgejnaevj.supabase.co/functions/v1/username-auth";
const adsPublishableKey = "sb_publishable_ngj7vvgY5gYdw2uZeuPAgQ_Pv1RbTfr";
const adFormats = {
  banner: { field: "banner_url", maxWidth: 1280 },
  sidebar: { field: "sidebar_url", maxWidth: 120 },
  square: { field: "square_url", maxWidth: 800 },
  wide: { field: "wide_url", maxWidth: 1280 },
};

const shuffleAds = (ads) => {
  const shuffled = [...ads];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
};

const isSecureUrl = (value) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

const makeAdElement = (ad, formatName) => {
  const format = adFormats[formatName];
  const imageUrl = ad[format.field];
  if (!isSecureUrl(imageUrl)) return null;

  const placement = document.createElement("aside");
  placement.className = "millinet-ad";
  placement.dataset.adFormat = formatName;
  placement.style.cssText =
    `width:min(100%,${format.maxWidth}px);margin:28px auto;text-align:center`;

  const label = document.createElement("span");
  label.className = "millinet-ad-label";
  label.style.cssText = "display:block; margin-bottom:6px; font-size:18px; background-color:#f0f0f0; color:#555; padding:4px 8px; border-radius:6px";
  label.innerHTML = "Advertisement from Millinet Ads <button style='background-color: #7f2da1; color: #63ebfd; border-radius: 20px; border: 3px solid #63ebfd;' onclick='window.open(\"https://millinet-app.github.io/\", \"_blank\")'>Learn more</button> <button style='background-color: #7f2da1; color: #63ebfd; border-radius: 20px; border: 3px solid #63ebfd;' onclick='window.open(\"https://millinet-app.github.io/login\", \"_blank\")'>Log in to Millinet</button>";

  const link = document.createElement("a");
  link.href = `https://millinet-app.github.io/ad-click.html?ad_id=${encodeURIComponent(ad.id)}`;
  link.setAttribute("aria-label", "Open advertised destination");
  link.style.cssText = "display:block;line-height:0";

  const image = document.createElement("img");
  image.src = imageUrl;
  image.alt = "Sponsored advertisement";
  image.loading = "lazy";
  image.decoding = "async";
  image.style.cssText = "display:block;width:100%;height:auto;margin:0 auto;border-radius:12px";

  link.append(image);
  placement.append(label, link);
  return placement;
};

const findRandomAdForFormat = (ads, formatName) => {
  const format = adFormats[formatName];
  return shuffleAds(ads.filter((ad) =>
    typeof ad.id === "string" && isSecureUrl(ad[format.field])
  ))[0];
};

const placeBannerAd = (ad) => {
  if (!ad) return;
  const placement = makeAdElement(ad, "banner");
  if (!placement) return;

  const header = document.querySelector("header");
  const main = document.querySelector("main");
  if (header) header.after(placement);
  else if (main) main.before(placement);
  else document.body.prepend(placement);
};

const placeSquareAd = (ad) => {
  if (!ad) return;
  const placement = makeAdElement(ad, "square");
  if (!placement) return;

  const main = document.querySelector("main");
  if (!main) {
    const footer = document.querySelector("footer");
    if (footer) footer.before(placement);
    else document.body.append(placement);
    return;
  }

  const dashboard = main.querySelector("#dashboard-page");
  const loginCard = main.querySelector(".login-card");
  const heading = main.querySelector("h1");
  if (dashboard) dashboard.after(placement);
  else if (loginCard) loginCard.after(placement);
  else if (heading) heading.after(placement);
  else main.append(placement);
};

const placeSidebarAd = (ad) => {
  if (!ad) return;
  const placement = makeAdElement(ad, "sidebar");
  if (!placement) return;

  const image = placement.querySelector("img");
  image.style.maxHeight = "calc(100vh - 32px)";
  const updatePosition = () => {
    if (window.innerWidth >= 1400) {
      placement.style.cssText =
        "position:fixed;z-index:10;right:16px;top:50%;transform:translateY(-50%);width:120px;margin:0;text-align:center";
      return;
    }
    placement.style.cssText =
      "position:static;width:min(100%,120px);margin:28px auto;text-align:center";
  };
  updatePosition();
  window.addEventListener("resize", updatePosition);

  const footer = document.querySelector("footer");
  if (footer) footer.before(placement);
  else document.body.append(placement);
};

const placeWideAd = (ad) => {
  if (!ad) return;
  const placement = makeAdElement(ad, "wide");
  if (!placement) return;

  const footer = document.querySelector("footer");
  if (footer) {
    footer.after(placement);
    return;
  }
  document.body.append(placement);
};

const loadAndPlaceAds = async () => {
  try {
    const response = await fetch(adsEndpoint, {
      method: "POST",
      headers: {
        apikey: adsPublishableKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action: "ad-list" }),
    });
    const result = await response.json();
    if (!response.ok || result.error) {
      throw new Error(result.error || "Advertisement request failed.");
    }
    if (!Array.isArray(result.ads)) {
      throw new Error("Advertisement response was invalid.");
    }

    placeBannerAd(findRandomAdForFormat(result.ads, "banner"));
    placeSidebarAd(findRandomAdForFormat(result.ads, "sidebar"));
    placeSquareAd(findRandomAdForFormat(result.ads, "square"));
    placeWideAd(findRandomAdForFormat(result.ads, "wide"));
  } catch (error) {
    console.error("Could not load Millinet advertisements.", error);
  }
};

loadAndPlaceAds();
