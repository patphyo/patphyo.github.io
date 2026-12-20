# SuSh11’s Clickery

One source repository for the homepage, the three STL designers, Sushi Bar and the print gallery.

## Publish

Put the contents of this source archive at the root of patphyo.github.io, including .github/workflows/pages.yml. Use the main branch. Select GitHub Actions as the Pages publishing source. Push to main or run Publish Clickery manually. The workflow publishes the dist directory. Only the source needs to be committed.

If the existing Chocolate-Factory, Donut-Factory or Cupcake-Factory repositories also publish Pages under those paths, check which version loads at each live URL. A project Pages site may take precedence. Disable its separate Pages deployment only after testing the combined build and preserving your old repositories.

## Local preview

With Node 22, run npm ci and npm run build. Open dist/index.html or run python -m http.server 8000 --directory dist and visit http://localhost:8000. No server-side processing is required. The separate ready-to-upload archive contains the same static output.

## Edit

- projects.json defines factory paths, card titles, descriptions, colour classes and model numbers. Keep paths case-sensitive to preserve bookmarks.
- Each factory folder contains page.html, style.css, app.js, preview.js, geometry.js and its own model data. The shared build.cjs bundles the CAD worker, fonts, WASM and navigation. For another designer, copy the closest folder, adjust its app and add a projects.json entry. Give it an existing model number initially, then add its own mesh and a matching poster in posters.json.
- pat.html, pat.css and extras.css define the homepage. pat.js contains the model viewers, rotation controls and gallery. pastry.bin contains compressed geometry. wasabi.bin is the wasabi mesh.
- For new photographs, put the image under prints and add its filename, display name and filter type to gallery.json. Filters are generated from those entries. No external photo service is needed.
- After a change, rebuild. Check each designer download, browser back links, mobile navigation, keyboard rotation, gallery and audio controls. Do not edit generated files in dist.


## Homepage models

The three display-N.bin files are compressed geometry from each designer's default preview. Normal builds use these checked-in files and generate display-N.js for on-demand loading. Keep these scripts at the same level as index.html. Change camera presets in displays.js.

To refresh snapshots after changing the default designs, use a local machine with Chrome installed. Run node build.cjs --capture, node capture.cjs and then npm run build in that order. Commit the refreshed .bin files. The capture hook is disabled in the regular production build.
