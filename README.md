# GeoMiner: Subsurface GIS Exploration - Web GIS GeoGame (GMT 458 Assignment 2)

## 1. Game Description and Functional Requirements
**GeoMiner: Subsurface GIS Exploration** is an interactive, grid-based browser mining GeoGame inspired by classic *Gem Miner* mechanics and developed using HTML5, CSS3, and JavaScript. Players control a headlamp-equipped miner over a georeferenced 10×12 subterranean cave grid overlaid on real-world Turkish mineral basins, digging along X (East/West) and Y (Depth) axes to extract valuable gems while avoiding solid granite boulders.

### Functional Requirements:
- **Interactive Cave & Subsurface Grid on Real Basemap:** Projects a 10×12 georeferenced spatial grid onto real Turkish mining basins using Leaflet.js and an HTML5 Canvas excavation layer styled in a dark subterranean cave theme with custom geometric mineral and rock shapes.
- **Intro Briefing & On-Screen Guidance:** Opens with a mission briefing overlay explaining controls, gem point values, and hazards, which can be reopened anytime via the "Show Instructions" button.
- **X/Y Directional Excavation:** Players navigate and excavate underground soil layers using keyboard controls (`WASD` / `Arrow Keys`) or on-screen D-Pad buttons, automatically placing wooden mine ladders on vertical shafts.
- **Temporal Component:** A 60-second countdown timer challenges players to maximize mineral extraction before their shift ends.
- **Live Resource Analytics:** Dynamically updates a bar chart of extracted minerals (Diamond, Gold, Ruby, Fossil) using **Chart.js**.
- **Persistent High Score:** Saves the player's highest score in `localStorage`.

---

## 2. Proposed Frontend Layout (Wireframe Sketch)
```text
+-------------------------------------------------------------------+
|               GeoMiner: Subsurface GIS Cave                       |
+-------------------------------------------------------------------+
|  [Time: 60s]  [Score: 0]  [Pickaxe Lives: 3]  [High Score: 0]     |
+-------------------------------------------------------------------+
|   Coord: 39.4500N, 31.5300E | Depth: -20m | Gems Left: 14        |
+-------------------------------------------------------------------+
|   [New Cave Sector]  [Geophysical Sonar (-15)]  [Show Instructions]|
+----------------------------------------+--------------------------+
|                                        |  Extracted Mineral       |
|      Dark Cave Leaflet Map Frame       |  Analytics (Chart.js)    |
|      (10x12 Georeferenced Grid)        |  +--------------------+  |
|     Headlamp Miner + Custom Gem/Rock   |  |   Bar Chart        |  |
|      Shapes + Ladder Tunnels           |  |  (Diamond/Gold...) |  |
|                                        |  +--------------------+  |
|                                        |      [ UP ]              |
|                                        |  [LEFT][DOWN][RIGHT]     |
|                                        |  [ Excavation Log Box ]  |
+----------------------------------------+--------------------------+

3. Game Mechanics & Progression
Number of Tasks / Cave Sectors: Each sector generates a 10×12 subsurface matrix (120 spatial cells) populated with randomized Diamonds, Gold, Rubies, Fossils, and Granite Boulders. Clearing all gems in a sector awards a +150 point bonus and opens a deeper cavern.

Number of Lives (Pickaxe Durability): Players start with 3 Pickaxe Lives. Attempting to dig into solid granite rocks (ROCK) blocks movement and deducts 1 life.

Scoring & High-Score Mechanism:

Diamond: +150 pts | Gold: +100 pts | Ruby: +80 pts | Fossil: +60 pts | Soil: +5 pts.

Geophysical Sonar: Costs 15 pts and highlights buried Diamond cells on the grid for 2 seconds.

High scores persist across browser sessions via localStorage (geoMinerHighScore).

Temporal Component: Players have 60 seconds per shift. When the timer reaches 0, excavation ends immediately.

4. JavaScript Libraries & Datasets Used
Leaflet.js (v1.9.4): Initializes the spatial map view over Turkish mining coordinates and pairs with a dedicated HTML5 Canvas layer for rendering soil strata, geometric gem/rock shapes, ladders, and the headlamp miner.

Chart.js: Visualizes real-time counts of extracted subsurface resources (Diamond, Gold, Ruby, Fossil).

Dataset: Openly available WGS84 coordinates of major geological and mining basins in Turkey (Eskişehir - Sivrihisar, Artvin - Murgul, Kütahya - Emet, Elazığ - Maden).

5. Technical Implementation Details
A. Three Event Handlers Implemented
startBtn.addEventListener('click', ...) & introStartBtn.addEventListener('click', ...): Dismisses the intro briefing screen, initializes a new mining shift at a randomly selected geological site, generates the 10×12 subsurface grid matrix, resets the Chart.js dataset, and starts the 1-second setInterval countdown timer.

document.addEventListener('keydown', ...): Listens for ArrowUp/W, ArrowDown/S, ArrowLeft/A, and ArrowRight/D key presses to update the miner's facing direction, move across X and Y grid coordinates, and trigger cell excavation.

radarBtn.addEventListener('click', ...): Deducts 15 points and highlights unexcavated Diamond cells for 2 seconds using setTimeout.

B. Use of Closures
In script.js, createMiningGameManager() uses a closure to encapsulate private game state variables (grid, playerPos, facing, score, lives, timeLeft, isRunning, currentSite, stats, and highScore). External functions interact with the game state exclusively through returned privileged methods (initGame, addScore, loseLife, recordMineral, setPlayerPos, setFacing, etc.), protecting the subsurface grid array and score from unintended global modification.

C. DOM Interaction
The application dynamically manipulates the Document Object Model (DOM) by:

Querying interface elements via document.getElementById() and document.querySelectorAll() (intro-overlay, intro-start-btn, timer, score, lives, high-score, mission-box, feedback-log, .dir-btn).

Updating HUD counters, coordinates, and status logs via .textContent and .innerHTML after every grid movement and timer tick.

Controlling modal visibility (introOverlay.style.display) and button states (radarBtn.disabled) dynamically based on game state.

6. AI Assistance Reflection
What I Learned: I collaborated with Gemini to design a Gem Miner-inspired spatial grid excavation game on a Web GIS framework, build custom canvas graphics for a headlamp miner and geometric mineral deposits, encapsulate the 2D grid state with JavaScript closures, and visualize extracted mineral counts dynamically with Chart.js.

AI Interaction URL: https://gemini.google.com/app/10a3c478b685bb02?hl=tr