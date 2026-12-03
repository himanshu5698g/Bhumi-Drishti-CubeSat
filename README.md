# Bhumi-Drishti CubeSat — Official Website

Plain HTML, CSS, and JavaScript website for the **Bhumi-Drishti CubeSat Project** at IISER Bhopal. No build step or frameworks required (uses Three.js via CDN for interactive 3D hardware models and Google Fonts with system fallbacks).

## Notes

- Images are web-optimized JPEGs (about 900 px wide for the portrait photos); gallery photos open in a full-size viewer.
- Nav highlights the current section on scroll; animated canvases pause when off-screen.
- Team portraits in `cubesat people/` are optional; initials show if a file is missing.

## Project Structure

Keep all core files in the root folder alongside your image assets:

```text
bhumi-drishti-website/
├── index.html            # Main site (Hero, About, Mission, Progress, Research, Gallery, Join)
├── people.html           # Faculty Advisor, Project Leaders, and Core Team
├── style.css             # Unified Sage & Sand theme, layout, and responsive styles
├── script.js             # Mobile nav, scroll reveals, 3D CubeSat/PCB (Three.js), NDVI scan
├── README.md             # Project documentation
├── bhumidrishtilogo.jpg  # Project logo
├── openhouse01.jpg       # IISER Bhopal Open House poster
├── openhouse02.jpg       # 1U CubeSat hardware prototype
├── openhouse03.jpg       # Open House demonstration photo
├── openhouse04.jpg       # Custom flight electronics / sensor board
└── cubesat people/       # Team member portraits (falls back to initials if missing)
    ├── arijitsen.png
    ├── shubham.png
    ├── agastya.png
    ├── himanshu.png
    ├── arya.png
    ├── ujjwal.png
    ├── shrey.png
    ├── krish.png
    ├── vaibhav.png
    └── saivignesh.png