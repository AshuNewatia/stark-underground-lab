# Stark Underground Lab — Autonomous

An interactive 3D Three.js web scene and **Lively Wallpaper** environment featuring Tony Stark's underground lab, complete with the Mark 85 armor, autonomous drones, inverse-kinematics robotic arms, a volumetric JARVIS HUD, and real-time audio reactivity.

## Features

- **3D Lab Environment & Mark 85 Armor**: Built with Three.js (`GLTFLoader`, `RGBELoader`, `OrbitControls`) featuring full-detail and LOD models (`ironman.glb`, `ironman_lod.glb`), an arc reactor system, and post-processing (`UnrealBloomPass`, `FilmPass`).
- **Autonomous Robotics & Drones**: Simulated robotic arms with inverse kinematics (`roboforge-ik.js`, `rs_arm.glb`) and autonomous flight/PID-controlled drones (`dronecommander-flight.js`, `roboforge-drone-physics.js`).
- **Volumetric JARVIS HUD & Holograms**: Custom holographic shaders (`HolographicMaterialVanilla.js`), spatial volumetric HUD overlays, and interactive displays.
- **Audio Reactivity**: Real-time audio bin analysis, onset detection, 3D audio terrain, and wave visualizers, paired with a Windows PowerShell media helper script.
- **Lively Wallpaper Ready**: Pre-configured with `LivelyInfo.json` and `LivelyProperties.json` for seamless desktop integration.

## Project Structure

```text
├── index.html                   # Main entry point
├── LICENSE                      # MIT License
├── LivelyInfo.json              # Lively Wallpaper metadata
├── LivelyProperties.json        # Customizable Lively Wallpaper settings
├── START-media-helper.bat       # Launcher for the Windows media helper
├── media-helper.ps1             # PowerShell script for local media integration
├── README_CONTROLS.txt          # Controls reference
├── fonts/                       # Digital HUD fonts (DS-DIGIB.TTF)
├── js/
│   ├── lab_scene.js             # Main Three.js scene controller
│   ├── armor_mk85.js            # Mark 85 armor logic
│   ├── hud.js                   # HUD controller
│   ├── systems/                 # Core subsystems (arms, audio, displays, drones, flight, holograms, reactor, render, robots)
│   ├── threejs/                 # Bundled Three.js core, loaders, controls, and post-processing
│   └── vendor/                  # Custom IK, drone physics/PID, JARVIS core, holographic & audio libraries
├── models/                      # 3D GLB assets (ironman.glb, ironman_lod.glb, rs_arm.glb) & attribution
├── photos/                      # Scene textures/images
├── styles/                      # Main and HUD stylesheets
└── licenses/                    # Third-party license notices
```

## Getting Started

### Option 1: Use with Lively Wallpaper (Windows)
1. Download or clone this repository.
2. Open **Lively Wallpaper** and click **Add Wallpaper (+)**.
3. Drag and drop `index.html` (or the zipped folder) into Lively.
4. *(Optional)* Run `START-media-helper.bat` if you want local media/audio helper integration.

### Option 2: Run Locally in a Browser
Because the project loads ES modules and `.glb` 3D models, it must be served over a local web server (opening `index.html` directly via `file://` will trigger CORS errors).

Using Python:
```bash
python -m http.server 8000
```
Or using Node.js:
```bash
npx serve .
```
Then open `http://localhost:8000` in your browser.

## Controls

Refer to `README_CONTROLS.txt` for the full list of camera, HUD, and interactive controls.

## Credits & Licenses

- **Project license**: MIT — see [LICENSE](LICENSE).
- **3D model credits**: See `models/ATTRIBUTION.md`.
- **Third-party libraries**: See `licenses/THIRD_PARTY.md`.