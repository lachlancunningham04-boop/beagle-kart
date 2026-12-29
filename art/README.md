# art

**Owner: Track B.** One shared Blender kit: dogs, karts and town pieces, remixed into
many towns. Look: low-poly shapes under
soft light, like a console kart racer from around 2008. Smooth, low-detail painted textures,
a deep blue gradient sky, small soft clouds, turquoise sea. `kit/tiles.webp` and `kit/clouds.webp`
come from `tools/map-builder/tiles.py`. Menus look like a
handheld's home screen (see `docs/decisions.md`, 26 Dec 2026). Everything is our own
design: no Nintendo art, logos or layouts. The client reads `.model.gz`, which `tools/map-builder/pack.py` makes from a `.glb`; keep `.blend` sources here.
Large files: decide on Git LFS before the first big `.blend` lands.
