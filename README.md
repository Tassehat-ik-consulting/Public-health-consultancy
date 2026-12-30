# Shadi Henchiri — Public Health Consultant

An original, responsive consultant website with a purple palette, condensed Fjalla One headings, and Roboto body text, following the typography of the linked reference. It presents Shadi’s consulting bio and practice rather than a chronological CV.

## Run locally

Open `index.html` in a modern browser. This static site uses plain HTML, CSS, and JavaScript; there are no dependencies or build step.

## Publish with GitHub Pages

The repository-level GitHub Actions workflow publishes only the `shadi-public-health` folder, keeping the other workspace files out of the website.

1. Push the project to a GitHub repository on the `main` or `master` branch.
2. In the repository, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source.
3. Push a change to `shadi-public-health/` or manually run the **Deploy Shadi website** workflow from the Actions tab.

The deployment URL appears in the workflow run after it completes. This workspace has no GitHub remote configured, so the files still need to be pushed to your repository.

## Before publishing

- The biography and practice details are based on the provided profile documents; review wording before publishing.
- LinkedIn blocks unauthenticated profile access, so the profile photo could not be retrieved. Provide a local portrait image to add it to the branding.
- The profile documents list different email addresses. Confirm which one should be public before adding an email contact link.
- Three consultant profile slots are included; replace their placeholder text and portrait areas when those details are available.

Google Fonts are used when online, with local sans-serif fallbacks.
