# Lean Production Factory

An interactive 3D website for **IB Business Management HL, Unit 5.3: Features & Methods of Lean Production**. Students walk into a factory and learn by exploring it.

- **Front page:** a 3D factory building. Click to enter the business.
- **Waste belt (Feature 1: Less waste):** find all 8 DOWNTIME wastes, each shown as an object on a messy conveyor.
- **Efficiency belt (Feature 2: Greater efficiency):** a clean line with 4 machines, one per efficiency measure, plus an efficiency board.
- **Managers' balcony (Methods):** the Kaizen Manager and the JIT Manager, a just-in-time delivery truck and a just-in-case stockpile.

## Run it

No build step and no internet needed. Open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari), or serve the folder with any static server. It also works on GitHub Pages.

Controls: click glowing objects, use the bottom bar (or keys 1–4) to move between areas, drag to look around, scroll to zoom, Esc to close a panel.

## Structure

```
index.html        page and UI
css/style.css     styles
js/content.js     all educational text
js/main.js        renderer, navigation, panels, performance
js/exterior.js    the building (front page)
js/factory.js     factory hall + waste belt
js/factory-stage2.js  efficiency belt + managers' balcony
js/kit.js, js/props.js  shared 3D parts
js/bubble.js      cursor bubble (WebGL2)
js/sound.js       click sound
lib/              Three.js r147 and add-ons
fonts/            Inter and Instrument Serif
```

## Credits

- Educational content: based on *Lean Production: Features & Methods*, IB DP Business Management Unit 5.3, InThinking Business Management.
- [Three.js](https://threejs.org) (MIT licence).
- Cursor bubble: a vanilla WebGL2 port of Canvas UI's "Bubble" component, tuned smaller for this site.
- Fonts: Inter and Instrument Serif (SIL Open Font Licence).
