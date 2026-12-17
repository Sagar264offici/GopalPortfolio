# GopalPortfolio

Gopal Thakur’s electrical engineering portfolio includes an animated transmission tower, interactive 3D projects, a downloadable résumé and WhatsApp contact links.

Open `index.html` directly in a browser or serve it from a static website. The page works offline except for external links.

## Rebuild

Use Node.js 22 or newer. Edit `template.html` for page content and `build.js` for contact details. Run these commands from the repository root.

```sh
npm ci
npm run build
npm test
cp dist/index.html index.html
```

The tests use Google Chrome. Set the CHROME environment variable if Chrome is installed outside the default macOS location. Commit the refreshed root index.html with your source changes.
