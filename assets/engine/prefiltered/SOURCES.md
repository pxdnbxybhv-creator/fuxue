# Offline reflection atlases for Fuxue V4

These are **prefiltered CubeUV** environment radiance atlases, little-endian RGBA binary16, diffuse/specular convolution computed once using Three.js r180 before distribution. Runtime loads the active indoor/outdoor pair; it does not decode source panoramas, build PMREMs, or capture scene cube maps. Economy mode does not load these at all.

Outdoor data derives from the four CC0 Poly Haven pure-sky probes and normalization recorded in the [source manifest](../SOURCES.md). Indoor data is original analytic room-window/wood irradiance. Visible sky and scenery remain procedural/physical geometry.

- `indoor-day.bin`: 336×256, 688,128 bytes, SHA-256 `12e7737d7a87195d1efe78021fbf4ee37df0b456e080b7a03d0b1f2349fbed7b`.
- `indoor-cloudy.bin`: 336×256, 688,128 bytes, SHA-256 `bf04dd938154f25f8d602d0651aa3c69fd262f11cf45071a3cd8e291712e3209`.
- `indoor-dusk.bin`: 336×256, 688,128 bytes, SHA-256 `5c2750ee0e4d1daf862a78d0c414da512a27c72315a729655cf3b5e20414d719`.
- `indoor-night.bin`: 336×256, 688,128 bytes, SHA-256 `9a3be5906f351c6719dc16513c815fa87531f72b7a20fdb0bcff7850af179277`.
- `outdoor-day.bin`: 384×512, 1,572,864 bytes, SHA-256 `3b5771e08acec62df4fdd904d9199b553ff9633e238082a7ea692ca8afd6d6e4`.
- `outdoor-cloudy.bin`: 384×512, 1,572,864 bytes, SHA-256 `dd16a746b34c73367b95e1f5e69c687b15e763674c175b9df024e2490339a1a9`.
- `outdoor-dusk.bin`: 384×512, 1,572,864 bytes, SHA-256 `cce19cc56659bc0d80a8eb7f49fef9e270de74b976fd0fc2db682995f9a3a9ca`.
- `outdoor-night.bin`: 384×512, 1,572,864 bytes, SHA-256 `a7a61626b67c150392a44c3d474c66acdb4a1cf80e0c625418eb42040fd76ea0`.
