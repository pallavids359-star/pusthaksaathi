# 📖 PusthakSaathi — AI learning companion (hackathon MVP)

Turn a textbook page into an interactive lesson: **upload → understand → visualise (3D) → practise → improve**.

| Module (from the deck) | Where it lives |
|---|---|
| Textbook upload + OCR | `POST /api/documents` (text PDFs via pypdf; scanned PDFs and photos via Gemini OCR) |
| Page-aware textbook Q&A | `POST /api/ask` (BM25 page search, then a grounded Gemini answer with page numbers) |
| Image-to-Intelligence engine | `POST /api/analyze-image` (Gemini reads labels and returns bounding boxes; parts are linked to textbook pages) |
| 3D visual lesson | **Real MRI-based heart** `public/models/heart.glb` (BodyParts3D, 11 clickable structures: 4 chambers, valves with chordae, coronary arteries, cardiac veins, aorta, pulmonary artery, venae cavae, pulmonary veins), loaded by `components/AnatomyHeart.tsx`. Fallback while loading: `components/RealisticHeart.tsx` (realistic outside view: muscle texture, coronary arteries, great vessels, clickable hotspots) and `components/HeartModel.tsx` (**View slice**: cut-open heart, 4 chambers, animated double circulation, guided tour). Orientation presets: Front, Left side, Back, Top |
| **7 body systems in 3D** | Heart, lungs, digestive system, kidneys, brain, eye and skeleton: real MRI-based BodyParts3D models in `frontend/public/models/*.glb`, one clickable mesh per part. Part names, descriptions and guided tours live in `frontend/src/data/organs/*.json`. Viewer: `components/OrganModel.tsx`. Explore page has topic tabs, Outside / View slice / X-ray / Labels, and a guided tour |
| **Molecules in 3D (Chemistry)** | **Explore in 3D → ⚗️ Molecules**. Reads SDF/MOL files (V2000, e.g. PubChem 3D downloads) in the browser: ball & stick / space-filling / wireframe, double & triple bonds, colour by element, MMFF94 partial charge or pharmacophore feature, click atoms (neighbours, charge, bond angles) and bonds (length vs textbook value), functional-group finder (acid, ester, amide, phenol, ether, benzene/furan rings, carbon chains), conformer slider + "Flex the molecule" morph (conformers are aligned with Horn's method), formula and molar mass computed from the atoms. Sample: `frontend/public/data/sample-molecules.sdf`. Upload more with **⬆ Upload SDF**. Code: `src/chem/`, `components/MoleculeView.tsx`, `pages/MoleculeExplorer.tsx` |
| **Current Electricity in 3D (Physics)** | **Explore in 3D → ⚡ Current Electricity**, built from NCERT Physics XII Ch. 3. 11 scenes: electron drift (Drude-model particles: thermal motion, collisions with vibrating ions, drift against E, Fig. 3.1/3.3/3.4, metal vs semiconductor, Example 3.1 real-copper calculator), R = ρl/A slab (real materials, Fig. 3.2 series/split, ρ–T graph, red-hot glow, Example 3.3), Ohm's law limits (resistor / diode / GaAs V–I curves), cell with emf & internal resistance, cells in series/parallel, Kirchhoff (Fig. 3.15), cube of resistors (Ex. 3.5), two-battery network (Ex. 3.6), Wheatstone bridge (find-the-unknown game + Ex. 3.7) with a live galvanometer, Exercise 3.7 (answers hidden until you check), power transmission. Every circuit is solved by a real nodal-analysis solver (`src/physics/circuit.ts`), with moving charges (conventional current or electrons), I²R heating, clickable parts with sliders, Kirchhoff junction and loop panels, and a **⛰ Potential landscape** where height = voltage and a walker goes round any loop. Each scene shows *Textbook vs simulator* checks (all book answers reproduced). Code: `src/physics/`, `components/CircuitView.tsx`, `DriftView.tsx`, `SlabView.tsx`, `PhysicsCharts.tsx`, `pages/PhysicsLab.tsx` |
| **📸 Understand a page (main flow)** | **Scan a page → Understand a page**. Upload or paste (Ctrl+V) a screenshot. `POST /api/understand` (`backend/understand.py`) decides: **text only** → key points + flowchart; **diagram only** → opens the matching 3D model straight away; **text + diagram** → key points + flowchart + **🧊 View diagram in 3D** for each diagram (boxes drawn on the page). Prepared pages in `backend/known_pages/` are recognised by an image fingerprint (works offline, any resolution, margins, JPEG); other pages go to Gemini |
| **Page structure (DocLayNet)** | `POST /api/layout` in `backend/layout.py`: finds chapter headings, subheadings, paragraphs, tables, equations, figures, captions and page numbers using the 11 **DocLayNet** classes; links each figure to its caption ("Figure 15.2"), builds an outline, and orders regions for one- or two-column pages. UI: **Scan → Page structure** |
| Adaptive assessment | `POST /api/quiz` and `POST /api/evaluate` (MCQ, short and "why" questions; feedback, learning gap and next step) |
| Personal learning intelligence | `GET /api/progress` (mastery per concept and a "revise next" recommendation) |

**It never dies on stage:** with no API key, no Wi-Fi or an exhausted quota, every endpoint falls back to built-in data (`backend/mock.py`): heart, organ and Current Electricity quizzes.

---

## Run it (about 5 minutes)

**1. Backend** (Python 3.10+)
```bash
cd backend
python -m venv .venv && .venv\Scripts\activate        # Windows
# source .venv/bin/activate                            # Mac/Linux
pip install -r requirements.txt
copy .env.example .env      # then paste your key from https://aistudio.google.com/apikey
uvicorn main:app --reload --port 8000
```
Open http://localhost:8000/docs to try every endpoint.

**2. Frontend** (Node 18+)
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. The sidebar shows **● Gemini connected** when your key works.

**Deploy (optional):** put the backend on Render or Railway (start command `uvicorn main:app --host 0.0.0.0 --port $PORT`, env var `GEMINI_API_KEY`). Put the frontend on Vercel with env var `VITE_API_URL=https://your-backend-url`.

---

## 24-hour solo plan

The base already works. Spend your hours on **making the one heart journey flawless**, not on adding features.

| Hours | Goal | Done when |
|---|---|---|
| **0–1** | Run both servers, add your Gemini key, upload a real NCERT Class 10 "Life Processes" PDF | Sidebar is green; Q&A answers with page numbers |
| **1–4** | **Tune the AI prompts** in `main.py` on real pages and real heart diagrams (NCERT fig. 6.10, textbook photos taken on your phone) | Boxes land on the right parts; answers cite the right page |
| **4–7** | **Polish the 3D heart**: add valves (tricuspid and mitral as small rings) to the slice view; tweak the hotspot positions in `RealisticHeart.tsx` | It looks good on the projector |
| **7–9** | **Link everything**: a quiz "revisit page" opens the exact page; the 3D "Quiz me" focuses on that part | The full loop on slide 10 works with zero dead ends |
| **9–13** | 💤 **Sleep 3–4 hours.** Seriously. Tired demos fail. | — |
| **13–16** | Nice-to-haves (pick **one**): Hindi/Kannada explanations (add `language` to the prompts), voice read-aloud (`speechSynthesis`), or the camera on mobile | One extra "wow" |
| **16–19** | Test on a second laptop or phone, deploy, **record a backup demo video** | Demo runs from a URL; video saved offline |
| **19–22** | Update the deck: replace mock-ups with real screenshots; add the architecture slide | Deck matches the product |
| **22–24** | Rehearse the 3-minute demo 3 times; keep `GEMINI_API_KEY` empty as plan B (offline mode) | You can demo it in your sleep |

**Rule from slide 11:** finish one reliable learning journey before expanding the feature list.

---

## 3-minute demo script

1. **Problem (20 s):** "Textbooks are static. Students read the page but don't *see* the concept or know what they got wrong."
2. **Upload (20 s):** Upload the Life Processes chapter. Ask: *"Why does the left ventricle have thick walls?"* Click the **page chip** to show it's grounded in the textbook.
3. **Scan (30 s):** Upload a photo of the heart diagram. Labels and boxes appear and link to textbook pages. Point out the "common mistake" card.
4. **3D (40 s):** Click **Explore in 3D**. Rotate the realistic heart and click the coronary arteries. Then press **View slice** and **Follow a drop of blood**. Show blue turning red at the lungs.
5. **Practise (40 s):** Answer one question **wrong on purpose**. Show the specific feedback, the learning gap and **Replay the blood-flow animation**. Retry and get it right.
6. **Improve (20 s):** On **My progress**, show mastery per concept and the "revise next" recommendation.
7. **Close (10 s):** "PusthakSaathi doesn't replace the textbook. It makes it understandable."

---

## Project structure
```
backend/
  main.py      all API endpoints
  llm.py       Gemini wrapper (JSON output)
  store.py     JSON-file storage, BM25 page search, progress tracking
  mock.py      offline fallback data (heart, organs, physics quiz)
frontend/src/
  App.tsx                    sidebar and navigation between the 5 steps
  pages/Library.tsx          upload, ask, page viewer
  pages/Scan.tsx             image analysis with bounding-box overlay
  pages/Explore.tsx          3D page and guided tour
  pages/Quiz.tsx             adaptive quiz with feedback and next step
  pages/Progress.tsx         mastery and recommendation
  components/HeartModel.tsx  procedural 3D heart and blood-flow particles
  physics/circuit.ts         DC circuit solver (MNA), Kirchhoff loop/junction helpers
  physics/scenes.ts          the Current Electricity scenes and their textbook checks
  pages/PhysicsLab.tsx       physics page (circuit, drift, slab and V–I scenes)
```

---

## 3D model credit (required by the license)
Put this on your final slide:

> 3D anatomy: **BodyParts3D**, © The Database Center for Life Science, licensed under **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/).
> Heart structures were selected, trimmed and coloured for PusthakSaathi.

`tools/build_heart_glb.py` rebuilds `heart.glb` from the BodyParts3D download (`partof_BP3D_4.0_obj_99.zip` + `partof_element_parts.txt`).

### Rebuilding or adding organ models
`tools/organs.py` defines every organ (which BodyParts3D concepts form each part, colours, descriptions, tour).
```bash
pip install trimesh scipy scikit-image shapely fast-simplification
python tools/build_organs.py <bodyparts3d_dir> frontend/public/models lungs brain   # or no names = all
# then copy the generated .json files to frontend/src/data/organs/ and backend/organs/
```
`<bodyparts3d_dir>` needs `element_parts.txt` (= `partof_element_parts.txt`) and `objs/partof_BP3D_4.0_obj_99/*.obj` (unzipped `partof_BP3D_4.0_obj_99.zip`).
Note: BodyParts3D has no lung tissue, so the see-through lung lobes are generated around the real airways and vessels.

---

## Page structure and DocLayNet

**DocLayNet** (IBM, CDLA-Permissive 1.0) has 80,863 human-labelled pages with 11 layout classes.
PusthakSaathi uses its label set and maps it to what students need:

| DocLayNet class | Shown as |
|---|---|
| Title | Chapter heading |
| Section-header | Subheading |
| Text, List-item | Paragraph |
| Table | Table |
| Formula | Equation |
| Picture | Figure |
| Caption | Caption (linked to its figure or table) |
| Page-footer / Page-header | Page number (when it is just a number) or header/footer |
| Footnote | Footnote |

**Engines** (picked automatically by `backend/layout.py`):
1. **Gemini** (default, nothing to install): returns DocLayNet-labelled boxes plus the text inside them.
2. **YOLO trained on DocLayNet** (optional, fast, works offline): install `pip install ultralytics`, download a DocLayNet-trained
   weights file from Hugging Face (for example the `Armaggheddon/yolo11-document-layout` or `hantian/yolo-doclaynet` model pages)
   and save it as `backend/models/yolo-doclaynet.pt` (or set `LAYOUT_MODEL=` in `.env`). Restart the backend: the engine badge
   will show `yolo-doclaynet`. When Gemini is also set up, YOLO finds the boxes and Gemini reads the text.
   Note: Ultralytics is AGPL-3.0 licensed.

**Measure accuracy on DocLayNet** (backend running; streams pages, no 40 GB download):
```bash
pip install datasets pillow requests
python tools/eval_doclaynet.py --pages 30 --category scientific_articles
```
It writes `eval_results.md` (precision / recall / F1 per class at IoU ≥ 0.5) for your slides.
DocLayNet has no school textbooks (it covers reports, papers, manuals, laws, tenders and patents), so
`scientific_articles` and `manuals` are the closest match. With the free Gemini tier keep `--delay 4` or more.

---

## Adding more molecules
On pubchem.ncbi.nlm.nih.gov search a compound (e.g. *ethanol*, *benzene*, *glucose*), open it, then **Download → 3D Conformer → SDF**.
Load it with **⬆ Upload SDF** in the Molecules tab, or put the file in `frontend/public/data/` and append its contents to `sample-molecules.sdf` so it is always there.
Names come from the file (PUBCHEM_IUPAC_NAME / NAME fields) when present; otherwise the CID is shown.

---

## Adding a circuit from another chapter
Add a scene to `frontend/src/physics/scenes.ts`: give the nodes book-style coordinates with `P(x, y)` (x right, y up as on the page), list the elements (`R`, `cell` with `a` = negative and `b` = positive terminal, `wire`, `galv`), optional loops for the loop-rule walker, and optional `checks` comparing the solver with the book's answer. The solver, 3D drawing, moving charges, heating and potential landscape all work automatically.

---

## Preparing the demo pages ("training" the 20 pages)
1. Save the screenshots in a folder, e.g. `demo_pages/` (one PNG/JPG per page, named the way you want them shown).
2. With your Gemini key in `backend/.env`, run from the project folder:
   `backend\.venv\Scripts\python tools\add_known_page.py demo_pages`
3. Each page is stored in `backend/known_pages/` as the image plus a JSON (title, content type, key points, flowchart, diagrams and their 3D model). Open any JSON, correct it by hand, and re-save with `python tools\add_known_page.py demo_pages\page7.png backend\known_pages\page7.json`.
4. On stage, a screenshot of any prepared page is recognised instantly, even with no internet. The prepared pages are also shown as thumbnails you can click.
Use the same screenshots on stage that you prepared: a crop of only part of a page is matched by content only when Gemini is available.

---

## Explore in 3D shows only what a page asks for
The 3D catalogue (organs, molecules, physics scenes) is internal: `frontend/src/data/organs.ts` (TOPICS), `frontend/src/physics/scenes.ts` (SCENES).
Explore in 3D has no topic list: it opens only the model linked to the uploaded page or image (**View diagram in 3D** / **Explore in 3D**), with a **← Back** button to that page. Opened directly, it shows "No 3D model opened yet".
Prepared pages live only in `backend/known_pages/` (any number of them); they are not listed in the UI.

---

## Whole chapter PDFs
Upload a chapter PDF in **📘 Textbook**: you get a chapter summary, chapter key points and a chapter flowchart, then a page bar (p. 205 … p. 216). Each page shows its image with diagrams outlined, its key points and flowchart, and **🧊 View diagram in 3D** for each diagram. The PDF is also added for **Ask your textbook**.
- Prepared chapters: `backend/known_chapters/<id>/` (chapter.json + page images). Recognised from the PDF itself (works offline).
- Other PDFs are analysed by Gemini (needs the key).
- Add a chapter: `python tools/add_known_chapter.py chapter.pdf chapter.json page_images_folder`. This also registers every page image (Textbook screenshots) and every figure crop (Scan an image) as known pages.

### Prepared: Biology XI Ch. 16 Excretory Products and their Elimination (kebo116.pdf)
12 pages, 6 figures, all with 3D:
| Figure | 3D view |
|---|---|
| 16.1 Human urinary system | real MRI-based urinary system (BodyParts3D) |
| 16.2 L.S. of kidney | new cut-away kidney: capsule, cortex, pyramids, Columns of Bertini, calyces, pelvis, hilum, vessels, ureter |
| 16.3 Nephron | new nephron: glomerulus, Bowman's capsule, PCT, Henle's loop, DCT, collecting duct, JGA, peritubular capillaries, vasa recta, flowing filtrate |
| 16.4 Malpighian body | new renal corpuscle with animated ultrafiltration |
| 16.5 Reabsorption and secretion | the nephron with every substance moving out of / into each segment |
| 16.6 Counter-current mechanism | the nephron and vasa recta coloured by osmolarity, 300 → 1200 mOsmol/L |
Code: `components/ExcretoryViews.tsx`, `pages/ExcretoryLab.tsx`. Offline quiz: 10 questions in `backend/mock.py`.
Demo shortcut: `http://localhost:5173/#3d=excretory:nephron` (also `kidney-ls`, `corpuscle`, `reabsorb`, `counter`).


## Chemistry XI · Unit 2 Structure of Atom (prepared)

Upload `kech102.pdf` in the Textbook tab: 45 pages (book pp. 29–73) with key points, a flowchart and 25 figures, each opening a live 3D scene.

| Figure | 3D scene |
|---|---|
| 2.1 (a, b) Cathode ray tube | `atom:cathode` |
| 2.2 e/m apparatus | `atom:cathode-em` |
| 2.3 Millikan oil drop | `atom:millikan` |
| 2.4 Thomson model | `atom:thomson` |
| 2.5 A, B Rutherford scattering | `atom:rutherford` |
| 2.6, 2.7 EM wave and spectrum | `atom:emwave` |
| 2.8 Black body | `atom:blackbody` |
| 2.9 Photoelectric effect | `atom:photoelectric` |
| 2.10 Emission and absorption spectra | `atom:spectrum` |
| 2.11 Hydrogen transitions | `atom:bohr` |
| 2.12–2.15 Orbitals (1s, 2s, 2p, 3d) | `atom:orbitals-1s` … `atom:orbitals-3d` |
| 2.16–2.18, Tables 2.5, 2.6 Filling of orbitals | `atom:aufbau-10`, `aufbau-24` (Cr), `aufbau-26`, `aufbau-79` (Au) |

Shortcut for rehearsal: `http://localhost:5173/#3d=atom:orbitals-3d`. Exercise pages list the short answers to every numerical problem.

## Chemistry XII · Unit 8 Aldehydes, Ketones and Carboxylic Acids (prepared)

Upload `lech203.pdf` in the Textbook tab: 32 pages (book pp. 227–258), key points + flowchart per page, exercise answers, and 91 figures that open in 3D:
real 3D molecules (RDKit), every reaction scheme as an animated 3D reaction, morphing mechanisms (Fig. 8.2 nucleophilic addition, acetal, aldol,
Cannizzaro, esterification), Fig. 8.1 carbonyl orbitals, H-bonding (acid dimer), acidity/resonance, and a test-tube bench (Tollens', Fehling's,
iodoform, 2,4-DNP, NaHCO₃ — Exercise 8.13 pairs). Rehearsal shortcut: `http://localhost:5173/#3d=carbonyl:tests-tollens`.
3D data: `frontend/public/data/carbonyl.json`, rebuilt by `python tools/build_carbonyl_data.py` (needs rdkit, scipy).

## Physics XII · Chapter 3 Current Electricity (prepared)

Upload `leph103.pdf` in the Textbook tab: 26 pages (book pp. 81–106), key points + flowchart per page, worked answers for Examples 3.1–3.7 and
Exercises 3.1–3.9, and 21 figures that open the live circuit scenes (drift, R = ρl/A, Ohm's law limits, cells, Kirchhoff, cube, network,
Wheatstone bridge, Exercise 3.7, power transmission).

## Physics XI · Chapter 6 Systems of Particles and Rotational Motion (keph106.pdf)
- Upload the PDF in **Textbook**: 35 pages (book pp. 92–126) give key points, a flowchart and 47 figures, each opening a 3D scene (model `rotation`).
- 3D scenes: translation vs rolling, fixed-axis rotation, spinning top / table fan / bicycle rim, centre of mass (two particles, Ex 6.1 triangle, lamina, L-shape, rod, pencil, suspension), exploding projectile, radium decay, binary stars, vector product (Ex 6.4), torque (Ex 6.5), angular momentum, couples, levers (Ex 6.8 knife-edges, Ex 6.9 ladder, Ex 6.8 strings), Table 6.1, dumbbell, rolling race, kinematics (Ex 6.11), flywheel (Ex 6.12), swivel-chair skater.
- Exercise answers 6.1–6.17 are on the last two pages; the offline quiz has 10 rotation MCQs.
- Dev: `http://localhost:5173/#3d=rotation:skater`

## Physics XII · Chapter 5 Magnetism and Matter (leph105.pdf)
- Upload the PDF in **Textbook**: 18 pages (book pp. 136–153) give key points, a flowchart and 27 figures, each opening a 3D scene (model `magnetism`).
- Field lines are computed from real fields: a solenoid of current loops (elliptic integrals), point charges, point dipoles, the exact solution for a sphere of permeability μr in a uniform field, and an image dipole for the superconductor.
- Scenes: iron filings + compass, field lines of magnet/solenoid/electric dipole with a movable Gaussian surface (flux counter), equivalent solenoid (exact vs dipole formula), needle in a uniform field (τ, U graph, Exercises 5.1/5.2/5.5), cutting a magnet, Table 5.1 analogy (Exercise 5.7), Example 5.2 needles Q₁–Q₆, Example 5.3 right/wrong figures (a)–(g) with the correct picture, magnetisation (Example 5.5), dia/para/ferro/superconductor, Meissner levitation, domains (field, heating, hard vs soft).
- Exercise answers 5.1–5.7 are on the last two pages; the offline quiz has 10 magnetism MCQs.
- Dev: `http://localhost:5173/#3d=magnetism:gauss`

## Mathematics XI · Chapter 2 Relations and Functions (kemh102.pdf) and Chapter 3 Trigonometric Functions (kemh103.pdf)
- Upload either PDF in **Textbook**: Ch 2 gives 19 pages (pp. 24–42, 19 figures), Ch 3 gives 33 pages (pp. 43–75, 19 figures), each with key points, a flowchart and worked answers to every exercise.
- 3D lab (model `maths`): Cartesian products (incl. 3-D P × P × P), arrow diagrams with a live function test, all function graphs with a vertical line test, algebra of functions;
  rotating angles, radian arcs and the real line wrapped onto the circle, unit circle with signs and −x, the six trig graphs traced from the circle (+ 3-D helix), the cos(x + y) proof, identity checker (LHS/RHS curves).
- Offline quizzes: 10 MCQs each for relations/functions and trigonometry.
- Dev: `http://localhost:5173/#3d=maths:trig-sin`
