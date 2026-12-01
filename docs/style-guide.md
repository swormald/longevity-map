# Longevity Map style guide

Longevity Map uses modernist editorial design for an interactive atlas. Oversized type, thin rules, simple geometry, and open space give the globe and the selected site clear roles. IKONY’s documentary pairs a near-monochrome field with deliberate accents and bold type. Longevity Map applies that approach with warm off-white, sage, amber, and dark brown. [IKONY chapter one](https://www.ikony.tv/#/chapter1) · [Slowrat design case study](https://slowrat.com/work/ikony)

## Typography and layout

- Use Archivo Variable for the interface. Set the page title in wide, bold uppercase with tight tracking. Preserve each site name’s capitalization and reserve smaller uppercase text for specification labels and the site picker label.
- Give the globe roughly three quarters of the desktop layout. Use one flat sage panel for the site name and plain specification rows. Separate groups with thin rules and use open space around the globe.
- On narrow screens, stack the details beneath the map. Keep the globe within the shorter side of its viewport and keep the site picker accessible by keyboard.

## Core colors

| Core color | Hex | Use |
| --- | --- | --- |
| Sage green | `#93C193` | Details panel, play/pause control, and landing-page link background |
| Warm off-white | `#F6F5F0` | Globe canvas, ocean, masthead, and static landing-page background |
| Amber | `#C87620` | Landing-page focus ring |
| Dark brown | `#453724` | The main title and text on light surfaces |

## Palette ramps

Each row runs from lightest to darkest.

| Ramp | Lightest | | | | | | Darkest |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Green | `#BBE7BA` | `#93C193` | `#749974` | `#597659` | `#3D523D` | `#212E21` | `#080E08` |
| Warm neutral | `#F6F5F0` | `#D1CEBF` | `#AAA89B` | `#88867C` | `#65635B` | `#41403A` | `#201F1C` |
| Amber | `#FCCEA9` | `#FA9631` | `#C87620` | `#9B5A16` | `#6D3E0C` | `#3F2104` | `#150801` |
| Brown | `#F6ECDE` | `#E3C090` | `#BC9A6C` | `#967A55` | `#6E593C` | `#453724` | `#20180E` |
| Cool neutral | `#EDEFF0` | `#C2C9CC` | `#9BA3A8` | `#7B8285` | `#595F61` | `#383B3D` | `#191B1C` |

## Map states and motion

- Fill land with dark green (`#3D523D`). Use muted green (`#749974`) for the globe outline and translucent sage for country and regional borders. Use the lightest boundary strokes for regional lines at closer zoom.
- Fill site dots with orange (`#FA9631`) and use a dark amber edge (`#6D3E0C`). Use a larger dot for the selected site and repeat it beside the site name in the details panel.
- Set headings and plain specification rows in `#212E21` on the sage panel. Use `#65635B` for map instructions and `#6D3E0C` for keyboard focus on the globe page.
- Rotate the globe slowly by default when reduced motion is off. The small sage play/pause button sits at the upper right of the map. Selecting a site pauses rotation. The site picker rotates the globe toward the selected site in 650 ms and moves instantly when reduced motion is preferred.
