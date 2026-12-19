# Third-party code in this wallpaper

Every reused file sits in `js/vendor/` (or `models/rs_arm.glb`) and carries a header with its source, commit, licence and changes.

| Project (commit) | Licence | Used for | Files |
|---|---|---|---|
| [rsara01/roboFORGE](https://github.com/rsara01/roboFORGE) (ab93a67) | MIT as declared in its README, (c) 2024-2026 Rishik Saravanan | 6-axis CAD arm, CCD inverse kinematics, quintic trajectories, drone rigid-body physics, PID cascade, drone airframe | `roboforge-*.js`, `models/rs_arm.glb` |
| [vroby65/DroneCommander](https://github.com/vroby65/DroneCommander) (a0e7b6f) | MIT, (c) 2025 vroby65 | Curved flight arcs, exhaust trail | `dronecommander-flight.js` |
| [thomas-v2/Web-3D-HMI-Demo](https://github.com/thomas-v2/Web-3D-HMI-Demo) (a03d5cc) | ISC (package.json), Thomas Wiens | Rate-limited axis servo loop | `hmi-axis-servo.js` |
| [ektogamat/threejs-vanilla-holographic-material](https://github.com/ektogamat/threejs-vanilla-holographic-material) (25d7ce0) | MIT, (c) 2023 Anderson Mancini | Armor hologram and Suit Scan shader | `HolographicMaterialVanilla.js` |
| [aligh993/JARVIS](https://github.com/aligh993/JARVIS) (c52bfae) | MIT, (c) 2026 Ali Ghanbari | AI core in the control room, subsystem data on the panels | `jarvis-core.js` |
| [nitishhansa1/spatial-hud](https://github.com/nitishhansa1/spatial-hud) (e9985e6) | MIT, (c) 2026 Nitish | GPU-animated volumetric data particles | `spatial-hud-volumetric.js` |
| [PSCactux/audio-visualizer](https://github.com/PSCactux/audio-visualizer) (ccafda9) | MIT, (c) 2026 PSCactux | Log-frequency bands, spectral-flux beat detection, 3D terrain, radial spectrum layout | `audio-bins.js`, `audio-onset.js`, `audio-terrain3d.js` |
| [pajadasty/audiowave](https://github.com/pajadasty/audiowave) (fbe5f04) | MIT as declared in its README | 3D bar ring, audio sphere | `audiowave-visualizers.js` |
| [three.js](https://threejs.org) r147 | MIT, (c) 2010-2022 three.js authors | Renderer, loaders, post-processing | `js/threejs/` |

Reviewed but **not** used, because they publish no licence: CommunityPokeOrg/autonomous-quadcopter-flight-simulator (28b7978) and
Sylenia/Audio-Visualizer (ac7791b). Also left out: the KUKA CAD models in Web-3D-HMI-Demo (manufacturer data) and roboFORGE's
`meshLibrary.js` (its header reserves all rights).

## MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## ISC License

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
