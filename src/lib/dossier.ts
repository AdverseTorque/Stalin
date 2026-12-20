// The "Dossier" nav entry (the analyst behind SITREP). Until it has been
// opened once, the nav avatar shows an "unread" dot and a one-time teaser
// slides in; both are hidden by CSS once <html data-dossier-seen> is set
// (by the boot script on later visits, or markDossierSeen() on open).
export const LINKEDIN_URL = "https://www.linkedin.com/in/guptautkarsh1320/";

export const DOSSIER_SEEN_KEY = "sitrep-dossier-seen";

export const DOSSIER_BOOT_SCRIPT = `(function(){try{if(localStorage.getItem("${DOSSIER_SEEN_KEY}"))document.documentElement.setAttribute("data-dossier-seen","")}catch(e){}})()`;

export function markDossierSeen() {
  document.documentElement.setAttribute("data-dossier-seen", "");
  try {
    localStorage.setItem(DOSSIER_SEEN_KEY, "1");
  } catch {
    // storage blocked: hidden for this visit only
  }
}
