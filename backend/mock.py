"""Offline fallbacks so the demo never dies on stage (no key, no Wi-Fi, quota hit)."""

HEART_IMAGE = {
    "title": "Human heart – internal structure",
    "topic": "Human heart",
    "summary": "This diagram shows the four chambers of the human heart and the major blood vessels. "
               "The right side receives deoxygenated blood from the body and pumps it to the lungs; "
               "the left side receives oxygenated blood from the lungs and pumps it to the body.",
    "labels": [
        {"name": "Right atrium", "description": "Receives deoxygenated blood from the body through the vena cava.", "box_2d": [250, 120, 470, 380]},
        {"name": "Right ventricle", "description": "Pumps deoxygenated blood to the lungs through the pulmonary artery.", "box_2d": [480, 180, 800, 470]},
        {"name": "Left atrium", "description": "Receives oxygenated blood from the lungs through the pulmonary veins.", "box_2d": [230, 560, 440, 850]},
        {"name": "Left ventricle", "description": "Thickest wall; pumps oxygenated blood to the whole body through the aorta.", "box_2d": [460, 500, 860, 820]},
        {"name": "Aorta", "description": "Largest artery; carries oxygenated blood from the left ventricle to the body.", "box_2d": [40, 420, 250, 640]},
    ],
    "key_concepts": ["Double circulation", "Chambers of the heart", "Valves prevent backflow"],
    "common_misconceptions": ["The pulmonary artery carries deoxygenated blood even though it is an artery."],
    "model_key": "heart",
}

HEART_QUIZ = [
    {"id": "q1", "type": "mcq", "question": "Which chamber pumps oxygenated blood to the whole body?",
     "options": ["Right atrium", "Right ventricle", "Left atrium", "Left ventricle"], "answer": "Left ventricle",
     "concept": "Chambers of the heart", "explanation": "The left ventricle has the thickest muscular wall because it pumps blood through the aorta to the entire body."},
    {"id": "q2", "type": "mcq", "question": "Which blood vessel carries deoxygenated blood from the heart to the lungs?",
     "options": ["Aorta", "Pulmonary artery", "Pulmonary vein", "Vena cava"], "answer": "Pulmonary artery",
     "concept": "Double circulation", "explanation": "The pulmonary artery is the only artery that carries deoxygenated blood."},
    {"id": "q3", "type": "short", "question": "Name the blood vessel that brings oxygenated blood from the lungs back to the heart.",
     "answer": "Pulmonary vein", "concept": "Double circulation", "explanation": "Pulmonary veins return oxygenated blood to the left atrium."},
    {"id": "q4", "type": "why", "question": "Why is the wall of the left ventricle thicker than the wall of the right ventricle?",
     "answer": "The left ventricle must pump blood at high pressure to the whole body, while the right ventricle only pumps to the nearby lungs.",
     "concept": "Chambers of the heart", "explanation": "Wall thickness matches the pressure needed: body circulation is much longer than lung circulation."},
    {"id": "q5", "type": "mcq", "question": "What is the main job of the valves in the heart?",
     "options": ["Make blood oxygenated", "Prevent backflow of blood", "Produce blood cells", "Control heart rate"], "answer": "Prevent backflow of blood",
     "concept": "Valves prevent backflow", "explanation": "Valves open in one direction only, so blood flows atrium → ventricle → artery."},
]


PHYSICS_WORDS = ("electric", "current", "ohm", "resistiv", "kirchhoff", "wheatstone", "drift", "emf")
_R = "Open the Current Electricity 3D scene, then try again"
PHYSICS_QUIZ = [
    {"id": "p1", "type": "mcq", "scene": "Cube of resistors", "question": "Twelve 1 Ω resistors form the edges of a cube. A battery is connected across diagonally opposite corners (Example 3.5). What is the equivalent resistance?",
     "options": ["5/6 Ω", "1 Ω", "3/4 Ω", "12 Ω"], "answer": "5/6 Ω", "concept": "Kirchhoff's rules and symmetry",
     "explanation": "By symmetry the current splits 3I → I → I/2 → I. The loop rule gives ε = (5/2) I R, so R_eq = ε/3I = (5/6) R."},
    {"id": "p2", "type": "mcq", "scene": "Electron drift", "question": "A copper wire of cross-section 1.0 × 10⁻⁷ m² carries 1.5 A (Example 3.1). Roughly how fast do the electrons drift?",
     "options": ["About 1 mm/s", "About 1 m/s", "About 200 m/s", "3 × 10⁸ m/s"], "answer": "About 1 mm/s", "concept": "Drift velocity",
     "explanation": "v_d = I/(neA) = 1.5 / (8.5×10²⁸ × 1.6×10⁻¹⁹ × 10⁻⁷) ≈ 1.1 × 10⁻³ m/s. It is the electric field, not the electrons, that travels at the speed of light."},
    {"id": "p3", "type": "mcq", "scene": "Resistance R = ρl/A", "question": "A wire is replaced by one of the same material and area but twice as long. Its resistance:",
     "options": ["doubles", "halves", "stays the same", "becomes four times"], "answer": "doubles", "concept": "R = ρl/A",
     "explanation": "R = ρl/A, so R is proportional to length. Two identical slabs joined end to end have resistance 2R (Fig. 3.2b)."},
    {"id": "p4", "type": "mcq", "scene": "Electron drift", "question": "Why does the resistivity of a metal increase when it is heated?",
     "options": ["Electrons collide more often, so the relaxation time τ falls", "The number of free electrons falls", "The wire gets longer", "The electrons get heavier"],
     "answer": "Electrons collide more often, so the relaxation time τ falls", "concept": "Temperature dependence of resistivity",
     "explanation": "ρ = m/(ne²τ). In a metal n hardly changes, but hotter ions vibrate more, so collisions are more frequent and τ decreases."},
    {"id": "p5", "type": "short", "scene": "Cell, emf & internal resistance", "question": "A battery of emf 10 V and internal resistance 3 Ω drives a current of 0.5 A. What is its terminal voltage? (Exercise 3.2)",
     "answer": "8.5 V", "concept": "EMF and internal resistance",
     "explanation": "V = ε − I r = 10 − 0.5 × 3 = 8.5 V. The external resistance is V/I = 17 Ω."},
    {"id": "p6", "type": "mcq", "scene": "Wheatstone bridge", "question": "In a Wheatstone bridge (Fig. 3.18) the galvanometer shows no deflection when:",
     "options": ["R₂/R₁ = R₄/R₃", "R₁ + R₂ = R₃ + R₄", "R₁R₂ = R₃R₄", "all four resistors are equal only"], "answer": "R₂/R₁ = R₄/R₃",
     "concept": "Wheatstone bridge balance", "explanation": "Then B and D are at the same potential, so no current flows through G. This lets you find an unknown R₄ = R₃R₂/R₁."},
    {"id": "p7", "type": "mcq", "scene": "Kirchhoff's rules", "question": "Kirchhoff's junction rule is a consequence of:",
     "options": ["conservation of charge", "conservation of energy", "Ohm's law", "conservation of momentum"], "answer": "conservation of charge",
     "concept": "Kirchhoff's rules", "explanation": "With steady currents no charge piles up at a junction, so current in = current out. The loop rule comes from energy (potential) being single-valued."},
    {"id": "p8", "type": "mcq", "scene": "Power transmission", "question": "Why is electric power transmitted over long distances at very high voltage?",
     "options": ["The current is smaller, so the I²R loss in the cables is much smaller", "High voltage travels faster", "Cables have less resistance at high voltage", "It is safer for people nearby"],
     "answer": "The current is smaller, so the I²R loss in the cables is much smaller", "concept": "Power loss in transmission",
     "explanation": "For a power P, I = P/V and the loss P_c = I²R_c = P²R_c/V², so raising V cuts the loss by V²."},
    {"id": "p9", "type": "mcq", "scene": "Ohm's law & its limits", "question": "Which of these does NOT obey Ohm's law?",
     "options": ["A diode", "A copper wire at constant temperature", "A nichrome resistor", "A manganin standard resistor"], "answer": "A diode",
     "concept": "Limitations of Ohm's law", "explanation": "A diode conducts easily one way only, so its V–I graph is neither straight nor symmetric (Fig. 3.6)."},
    {"id": "p10", "type": "mcq", "scene": "Cells in series & parallel", "question": "Two cells with internal resistances r₁ and r₂ are joined in series. The internal resistance of the combination is:",
     "options": ["r₁ + r₂", "r₁r₂/(r₁ + r₂)", "|r₁ − r₂|", "(r₁ + r₂)/2"], "answer": "r₁ + r₂", "concept": "Cells in series and parallel",
     "explanation": "In series both emfs and internal resistances add: ε_eq = ε₁ + ε₂ and r_eq = r₁ + r₂ (Eq. 3.45, 3.46)."},
]
for _q in PHYSICS_QUIZ:
    _q["replay"] = _R


def _physics_quiz(count: int, focus: str) -> list[dict]:
    f = (focus or "").lower()
    qs = sorted(PHYSICS_QUIZ, key=lambda q: 0 if f and q["scene"].lower() == f else 1)
    return [dict(q, id=f"q{i + 1}") for i, q in enumerate(qs[:count])]


EXCRETORY_WORDS = ("excret", "nephron", "kidney", "urine", "glomerul", "renal", "henle", "micturition", "urea", "ammon", "bowman", "malpighian", "counter", "dialysis", "vasa recta")
_RX = "Open the nephron in 3D, then try again"
EXCRETORY_QUIZ = [
    {"id": "e1", "type": "mcq", "question": "Which nitrogenous waste is the most toxic and needs the most water to be eliminated?",
     "options": ["Ammonia", "Urea", "Uric acid", "Creatinine"], "answer": "Ammonia", "concept": "Nitrogenous wastes",
     "explanation": "Ammonia is the most toxic; uric acid is the least toxic and is removed with minimum loss of water."},
    {"id": "e2", "type": "mcq", "question": "Birds and reptiles excrete nitrogenous waste mainly as:",
     "options": ["Uric acid", "Urea", "Ammonia", "Amino acids"], "answer": "Uric acid", "concept": "Nitrogenous wastes",
     "explanation": "Reptiles, birds, land snails and insects are uricotelic: uric acid as pellet or paste with minimum water loss."},
    {"id": "e3", "type": "mcq", "question": "What is the glomerular filtration rate (GFR) of a healthy person?",
     "options": ["About 125 ml per minute", "About 1200 ml per minute", "About 1.5 litres per day", "About 25 ml per minute"], "answer": "About 125 ml per minute",
     "concept": "Glomerular filtration", "explanation": "GFR ≈ 125 ml/min, i.e. 180 litres per day. 1100–1200 ml is the blood filtered per minute, and 1.5 L is the urine per day."},
    {"id": "e4", "type": "mcq", "question": "Which part of the nephron reabsorbs nearly all essential nutrients and 70–80% of electrolytes and water?",
     "options": ["Proximal convoluted tubule", "Ascending limb of Henle's loop", "Collecting duct", "Bowman's capsule"], "answer": "Proximal convoluted tubule",
     "concept": "Function of the tubules", "explanation": "The PCT has a brush-border epithelium that increases the surface area for reabsorption."},
    {"id": "e5", "type": "mcq", "question": "The descending limb of Henle's loop is:",
     "options": ["Permeable to water, almost impermeable to electrolytes", "Impermeable to water, permeable to electrolytes", "Impermeable to both", "Permeable to proteins"],
     "answer": "Permeable to water, almost impermeable to electrolytes", "concept": "Henle's loop",
     "explanation": "So the filtrate concentrates as it moves down; the ascending limb is impermeable to water and the filtrate dilutes as it moves up."},
    {"id": "e6", "type": "mcq", "question": "The osmolarity of the medullary interstitium increases from the cortex to the inner medulla as:",
     "options": ["300 → 1200 mOsmol per litre", "1200 → 300 mOsmol per litre", "100 → 300 mOsmol per litre", "It stays constant at 300"], "answer": "300 → 1200 mOsmol per litre",
     "concept": "Counter-current mechanism", "explanation": "Henle's loop and the vasa recta, with counter-current flow, keep this gradient (mainly NaCl and urea)."},
    {"id": "e7", "type": "mcq", "question": "A fall in GFR makes the JG cells release:",
     "options": ["Renin", "ADH", "ANF", "Aldosterone directly"], "answer": "Renin", "concept": "Regulation of kidney function",
     "explanation": "Renin converts angiotensinogen to angiotensin I and then II, which raises glomerular blood pressure and GFR and triggers aldosterone release."},
    {"id": "e8", "type": "mcq", "question": "Glomerulus together with Bowman's capsule is called the:",
     "options": ["Malpighian body (renal corpuscle)", "Juxtaglomerular apparatus", "Vasa recta", "Renal pyramid"], "answer": "Malpighian body (renal corpuscle)",
     "concept": "Structure of the nephron", "explanation": "Bowman's capsule is a double-walled cup enclosing the glomerulus; together they form the Malpighian body."},
    {"id": "e9", "type": "short", "question": "Name the hormone that increases water reabsorption from the later parts of the tubule.",
     "answer": "ADH", "concept": "Regulation of kidney function", "explanation": "ADH (vasopressin), released from the neurohypophysis, prevents diuresis."},
    {"id": "e10", "type": "mcq", "question": "In haemodialysis, the dialysing fluid has the same composition as plasma except:",
     "options": ["Nitrogenous wastes", "Glucose", "Sodium ions", "Water"], "answer": "Nitrogenous wastes", "concept": "Disorders of the excretory system",
     "explanation": "Because the fluid has no nitrogenous wastes, they diffuse out of the blood through the cellophane membrane."},
]
for _q in EXCRETORY_QUIZ:
    _q["replay"] = _RX


def _excretory_quiz(count: int, focus: str, topic: str = "") -> list[dict]:
    import re as _re
    words = {w for w in _re.findall(r"[a-z]{4,}", (focus + " " + topic).lower())} - {"excretory", "products", "their", "elimination", "with"}
    def score(q):
        text = (q["concept"] + " " + q["question"] + " " + q["explanation"]).lower()
        return -sum(w in text for w in words)
    qs = sorted(EXCRETORY_QUIZ, key=score)
    return [dict(q, id=f"q{i + 1}") for i, q in enumerate(qs[:count])]


ATOM_WORDS = ("structure of atom", "atomic", "orbital", "quantum", "bohr", "photoelectric", "isotope", "rutherford", "thomson", "cathode", "millikan",
              "spectrum", "spectra", "aufbau", "hund", "pauli", "configuration", "broglie", "heisenberg", "black body", "sub-atomic", "neutron", "proton", "planck")
_RA = "Open the Structure of Atom 3D scene, then try again"
ATOM_QUIZ = [
    {"id": "a1", "type": "mcq", "question": "In Rutherford's experiment, most α-particles passed straight through the gold foil. This shows that:",
     "options": ["most of the atom is empty space", "the nucleus is negatively charged", "electrons are heavy", "gold atoms are very large"], "answer": "most of the atom is empty space",
     "concept": "Rutherford's nuclear model", "explanation": "Only very few (about 1 in 20,000) bounced back because the positive charge and mass are concentrated in a tiny nucleus."},
    {"id": "a2", "type": "mcq", "question": "What is the charge-to-mass ratio of the electron measured by J. J. Thomson?",
     "options": ["1.758820 × 10¹¹ C kg⁻¹", "1.602176 × 10⁻¹⁹ C", "9.1094 × 10⁻³¹ kg", "6.626 × 10⁻³⁴ J s"], "answer": "1.758820 × 10¹¹ C kg⁻¹",
     "concept": "Discovery of the electron", "explanation": "e/mₑ = 1.758820 × 10¹¹ C kg⁻¹; Millikan's e = 1.602 × 10⁻¹⁹ C then gives mₑ = 9.1094 × 10⁻³¹ kg."},
    {"id": "a3", "type": "mcq", "question": "In the photoelectric effect, increasing the intensity of light (above the threshold frequency):",
     "options": ["increases the number of electrons ejected", "increases the kinetic energy of each electron", "lowers the threshold frequency", "has no effect at all"],
     "answer": "increases the number of electrons ejected", "concept": "Photoelectric effect", "explanation": "More intense light has more photons, so more electrons; their kinetic energy depends only on frequency: ½mₑv² = h(ν − ν₀)."},
    {"id": "a4", "type": "mcq", "question": "Which series of hydrogen lines lies in the visible region?",
     "options": ["Balmer", "Lyman", "Paschen", "Brackett"], "answer": "Balmer", "concept": "Atomic spectra",
     "explanation": "Balmer lines end on n = 2 and are visible; Lyman (n = 1) is ultraviolet; Paschen, Brackett and Pfund are infrared."},
    {"id": "a5", "type": "mcq", "question": "The energy of an electron in the nth Bohr orbit of hydrogen is:",
     "options": ["−2.18 × 10⁻¹⁸ (1/n²) J", "+2.18 × 10⁻¹⁸ n² J", "−52.9 n² pm", "hν/n"], "answer": "−2.18 × 10⁻¹⁸ (1/n²) J", "concept": "Bohr's model",
     "explanation": "Eₙ = −R_H/n² with R_H = 2.18 × 10⁻¹⁸ J; the radius is rₙ = 52.9 n² pm."},
    {"id": "a6", "type": "mcq", "question": "The de Broglie wavelength of a particle of mass m moving with velocity v is:",
     "options": ["h/mv", "mv/h", "hmv", "h/4πmv"], "answer": "h/mv", "concept": "Dual behaviour of matter",
     "explanation": "λ = h/mv = h/p. For large objects λ is far too small to detect; for electrons it is measurable (electron diffraction)."},
    {"id": "a7", "type": "mcq", "question": "How many orbitals are there in the shell with n = 3?",
     "options": ["9", "3", "6", "18"], "answer": "9", "concept": "Quantum numbers",
     "explanation": "One 3s, three 3p and five 3d orbitals: 9 = n². The shell can hold 2n² = 18 electrons."},
    {"id": "a8", "type": "mcq", "question": "How many radial and angular nodes does a 3p orbital have?",
     "options": ["1 radial, 1 angular", "2 radial, 0 angular", "0 radial, 2 angular", "1 radial, 2 angular"], "answer": "1 radial, 1 angular",
     "concept": "Shapes of orbitals", "explanation": "Angular nodes = l = 1; radial nodes = n − l − 1 = 1; total n − 1 = 2."},
    {"id": "a9", "type": "mcq", "question": "Which electronic configuration of chromium (Z = 24) is correct?",
     "options": ["[Ar] 3d⁵ 4s¹", "[Ar] 3d⁴ 4s²", "[Ar] 3d⁶", "[Ar] 4s² 4p⁴"], "answer": "[Ar] 3d⁵ 4s¹", "concept": "Electronic configuration",
     "explanation": "A half-filled 3d⁵ subshell is extra stable (symmetry and larger exchange energy), so one 4s electron moves to 3d."},
    {"id": "a10", "type": "mcq", "question": "'No two electrons in an atom can have the same set of four quantum numbers' is:",
     "options": ["Pauli's exclusion principle", "Hund's rule", "the aufbau principle", "Heisenberg's uncertainty principle"], "answer": "Pauli's exclusion principle",
     "concept": "Filling of orbitals", "explanation": "So an orbital holds at most two electrons, with opposite spins. Hund's rule: fill degenerate orbitals singly first."},
]
for _q in ATOM_QUIZ:
    _q["replay"] = _RA


def _topic_quiz(bank: list[dict], count: int, focus: str, topic: str) -> list[dict]:
    import re as _re
    words = {w for w in _re.findall(r"[a-z]{4,}", (focus + " " + topic).lower())} - {"structure", "atom", "with", "their"}
    def score(q):
        text = (q["concept"] + " " + q["question"] + " " + q["explanation"]).lower()
        return -sum(w in text for w in words)
    return [dict(q, id=f"q{i + 1}") for i, q in enumerate(sorted(bank, key=score)[:count])]


CARBONYL_WORDS = ("aldehyde", "ketone", "carboxylic", "carbonyl", "aldol", "cannizzaro", "tollens", "fehling", "iodoform", "haloform", "esterif",
                  "cyanohydrin", "acetal", "clemmensen", "wolff", "rosenmund", "stephen", "etard", "gatterman", "friedel", "volhard", "decarboxyl", "acidity of")
_RC = "Open the Aldehydes, ketones and acids 3D scene, then try again"
CARBONYL_QUIZ = [
    {"id": "c1", "type": "mcq", "question": "The carbonyl carbon in aldehydes and ketones is:", "options": ["sp² hybridised, trigonal planar (≈120°)", "sp³ hybridised, tetrahedral", "sp hybridised, linear", "sp³d hybridised"],
     "answer": "sp² hybridised, trigonal planar (≈120°)", "concept": "Structure of the carbonyl group", "explanation": "Three σ bonds lie in one plane at about 120°; the p orbital forms the π bond with oxygen (Fig. 8.1)."},
    {"id": "c2", "type": "mcq", "question": "Which reagent gives a silver mirror with aldehydes but not with ketones?", "options": ["Tollens' reagent", "2,4-DNP", "NaHCO₃", "Zn–Hg/HCl"],
     "answer": "Tollens' reagent", "concept": "Tests for aldehydes", "explanation": "Ammoniacal silver nitrate oxidises RCHO to RCOO⁻ and is reduced to metallic silver."},
    {"id": "c3", "type": "mcq", "question": "Which compound gives a positive iodoform test?", "options": ["Pentan-2-one", "Pentan-3-one", "Benzaldehyde", "Benzophenone"],
     "answer": "Pentan-2-one", "concept": "Haloform reaction", "explanation": "The iodoform test needs a CH₃CO– (or CH₃CH(OH)–) group; pentan-2-one is a methyl ketone."},
    {"id": "c4", "type": "mcq", "question": "Which aldehyde undergoes the Cannizzaro reaction?", "options": ["Benzaldehyde", "Ethanal", "Propanal", "2-Methylpentanal"],
     "answer": "Benzaldehyde", "concept": "Cannizzaro reaction", "explanation": "Cannizzaro needs an aldehyde with no α-hydrogen; the others have α-H and give aldol condensation."},
    {"id": "c5", "type": "mcq", "question": "The product of aldol condensation of ethanal on heating is:", "options": ["But-2-enal", "Butanal", "3-Hydroxybutanoic acid", "Ethanol"],
     "answer": "But-2-enal", "concept": "Aldol condensation", "explanation": "2 CH₃CHO → 3-hydroxybutanal (aldol) → loses water → but-2-enal."},
    {"id": "c6", "type": "mcq", "question": "Which reaction converts an acyl chloride to an aldehyde with H₂ over Pd–BaSO₄?", "options": ["Rosenmund reduction", "Stephen reaction", "Etard reaction", "Clemmensen reduction"],
     "answer": "Rosenmund reduction", "concept": "Preparation of aldehydes", "explanation": "The poisoned catalyst stops reduction at the aldehyde stage."},
    {"id": "c7", "type": "mcq", "question": "Which is the strongest acid?", "options": ["CF₃COOH", "CH₃COOH", "ClCH₂COOH", "C₆H₅COOH"],
     "answer": "CF₃COOH", "concept": "Acidity of carboxylic acids", "explanation": "CF₃ is strongly electron-withdrawing and stabilises the carboxylate ion (pKₐ 0.23)."},
    {"id": "c8", "type": "mcq", "question": "Carboxylic acids are more acidic than phenols because:", "options": ["the carboxylate ion has two equivalent resonance structures with charge on oxygen", "phenols have no resonance", "acids have higher molar mass", "acids form hydrogen bonds"],
     "answer": "the carboxylate ion has two equivalent resonance structures with charge on oxygen", "concept": "Acidity of carboxylic acids", "explanation": "In phenoxide some structures place the charge on carbon, so it is less stabilised."},
    {"id": "c9", "type": "mcq", "question": "Which reagent is preferred for converting RCOOH to RCOCl?", "options": ["SOCl₂", "PCl₃", "HCl", "NaCl"],
     "answer": "SOCl₂", "concept": "Reactions of carboxylic acids", "explanation": "The other products (SO₂ and HCl) are gases, so the acyl chloride is easy to purify."},
    {"id": "c10", "type": "mcq", "question": "In nucleophilic addition to C=O, the carbonyl carbon changes from:", "options": ["sp² to sp³", "sp³ to sp²", "sp to sp²", "sp² to sp"],
     "answer": "sp² to sp³", "concept": "Nucleophilic addition", "explanation": "The nucleophile attacks the planar carbon, forming a tetrahedral alkoxide intermediate (Fig. 8.2)."},
]
for _q in CARBONYL_QUIZ:
    _q["replay"] = _RC

ROTATION_WORDS = ("rotation", "rotational", "torque", "moment of inertia", "centre of mass", "center of mass", "angular momentum", "rigid body", "systems of particles", "couple", "lever", "gyration")
_RR = "Open the Rotational motion 3D scene, then try again"
ROTATION_QUIZ = [
    {"id": "r1", "type": "mcq", "question": "For a cylinder rolling without slipping, the velocity of the point in contact with the ground is:", "options": ["zero", "v_cm", "2v_cm", "v_cm/2"], "answer": "zero",
     "concept": "Rolling motion", "explanation": "Rolling = translation + rotation; at the contact point v_cm and ωR cancel, while the top moves at 2v_cm."},
    {"id": "r2", "type": "mcq", "question": "A projectile explodes in mid-air. The centre of mass of the fragments:", "options": ["continues on the same parabola", "falls straight down", "stops", "moves in a straight line"], "answer": "continues on the same parabola",
     "concept": "Motion of the centre of mass", "explanation": "Explosion forces are internal; only gravity acts externally, so MA = F_ext is unchanged."},
    {"id": "r3", "type": "mcq", "question": "Masses 100 g, 150 g, 200 g at O(0,0), A(0.5,0), B(0.25,0.25√3) m. The x-coordinate of the CM is:", "options": ["5/18 m", "1/4 m", "1/2 m", "5/6 m"], "answer": "5/18 m",
     "concept": "Centre of mass", "explanation": "X = (100×0 + 150×0.5 + 200×0.25)/450 = 125/450 = 5/18 m (Example 6.1)."},
    {"id": "r4", "type": "mcq", "question": "The magnitude of a × b is:", "options": ["ab sin θ", "ab cos θ", "a + b", "ab"], "answer": "ab sin θ",
     "concept": "Vector product", "explanation": "a × b is perpendicular to a and b, |a × b| = ab sin θ, direction by the right-hand rule; a × b = −b × a."},
    {"id": "r5", "type": "mcq", "question": "The torque of a force is zero when:", "options": ["its line of action passes through the origin", "the force is perpendicular to r", "r is large", "the force is large"], "answer": "its line of action passes through the origin",
     "concept": "Torque", "explanation": "τ = rF sin θ = r⊥F; it vanishes if r⊥ = 0 (θ = 0° or 180°), r = 0 or F = 0."},
    {"id": "r6", "type": "mcq", "question": "A couple produces:", "options": ["rotation without translation", "translation without rotation", "both translation and rotation", "no motion"], "answer": "rotation without translation",
     "concept": "Couples", "explanation": "Equal and opposite forces with different lines of action: ΣF = 0 but Στ ≠ 0."},
    {"id": "r7", "type": "mcq", "question": "In a lever, the principle of moments is:", "options": ["load arm × load = effort arm × effort", "load = effort", "load × effort = 1", "load arm = effort arm"], "answer": "load arm × load = effort arm × effort",
     "concept": "Equilibrium", "explanation": "d₁F₁ = d₂F₂; mechanical advantage = F₁/F₂ = d₂/d₁."},
    {"id": "r8", "type": "mcq", "question": "The moment of inertia of a solid sphere about a diameter is:", "options": ["2MR²/5", "MR²", "MR²/2", "MR²/4"], "answer": "2MR²/5",
     "concept": "Moment of inertia", "explanation": "Table 6.1: ring MR², disc MR²/2, rod ML²/12, solid sphere 2MR²/5."},
    {"id": "r9", "type": "mcq", "question": "A wheel speeds up from 1200 rpm to 3120 rpm in 16 s. Its angular acceleration is:", "options": ["4π rad/s²", "2π rad/s²", "120 rad/s²", "64π rad/s²"], "answer": "4π rad/s²",
     "concept": "Rotational kinematics", "explanation": "ω₀ = 40π, ω = 104π rad/s; α = 64π/16 = 4π rad/s² (Example 6.11, 576 revolutions)."},
    {"id": "r10", "type": "mcq", "question": "A skater pulls her arms in while spinning. Her angular speed:", "options": ["increases", "decreases", "stays the same", "becomes zero"], "answer": "increases",
     "concept": "Conservation of angular momentum", "explanation": "No external torque: Iω is constant; smaller I → larger ω."},
]
for _q in ROTATION_QUIZ:
    _q["replay"] = _RR

MAGNET_WORDS = ("magnetism", "magnet", "magnetic", "diamagnet", "paramagnet", "ferromagnet", "susceptib", "permeab", "monopole", "domain", "meissner")
_MR = "Open the Magnetism and matter 3D scene, then try again"
MAGNET_QUIZ = [
    {"id": "g1", "type": "mcq", "question": "If a bar magnet is cut into two pieces across its length, you get:", "options": ["two magnets, each with N and S", "an isolated N pole and S pole", "two unmagnetised pieces", "one magnet and one iron piece"], "answer": "two magnets, each with N and S",
     "concept": "No monopoles", "explanation": "Isolated magnetic poles do not exist; each piece is a smaller (weaker) magnet."},
    {"id": "g2", "type": "mcq", "question": "Magnetic field lines of a bar magnet:", "options": ["form continuous closed loops", "start at N and end at S", "cross at the poles", "start and end at infinity"], "answer": "form continuous closed loops",
     "concept": "Field lines", "explanation": "Outside they go N → S, inside S → N; unlike electric dipole lines, which begin on + and end on −."},
    {"id": "g3", "type": "mcq", "question": "A dipole in a uniform magnetic field experiences:", "options": ["a torque but no net force", "a force but no torque", "both force and torque", "neither"], "answer": "a torque but no net force",
     "concept": "Dipole in a uniform field", "explanation": "τ = m × B; the forces on the two poles are equal and opposite. A non-uniform field also gives a force."},
    {"id": "g4", "type": "mcq", "question": "The potential energy of a magnetic dipole is minimum when θ (between m and B) is:", "options": ["0°", "90°", "180°", "45°"], "answer": "0°",
     "concept": "Potential energy", "explanation": "U = −mB cos θ: −mB at 0° (stable), +mB at 180° (unstable)."},
    {"id": "g5", "type": "mcq", "question": "The axial field of a short bar magnet at distance r (r ≫ l) is:", "options": ["(μ0/4π)(2m/r³)", "(μ0/4π)(m/r³)", "(μ0/4π)(m/r²)", "μ0 m / r"], "answer": "(μ0/4π)(2m/r³)",
     "concept": "Dipole field", "explanation": "Axial: (μ0/4π)2m/r³; equatorial: −(μ0/4π)m/r³ — twice as strong on the axis."},
    {"id": "g6", "type": "mcq", "question": "Gauss's law for magnetism states that the net magnetic flux through any closed surface is:", "options": ["zero", "μ0 times the enclosed current", "q/ε0", "infinite"], "answer": "zero",
     "concept": "Gauss's law", "explanation": "There are no magnetic monopoles, so as many field lines enter as leave."},
    {"id": "g7", "type": "mcq", "question": "A short bar magnet at 30° to a 0.25 T field feels a torque of 4.5 × 10⁻² J. Its magnetic moment is:", "options": ["0.36 J/T", "0.18 J/T", "0.72 J/T", "0.09 J/T"], "answer": "0.36 J/T",
     "concept": "Torque on a dipole", "explanation": "m = τ/(B sin θ) = 4.5×10⁻²/(0.25 × 0.5) = 0.36 J/T (Exercise 5.1)."},
    {"id": "g8", "type": "mcq", "question": "For a diamagnetic material the susceptibility χ is:", "options": ["small and negative", "small and positive", "large and positive", "exactly zero"], "answer": "small and negative",
     "concept": "Diamagnetism", "explanation": "Dia: −1 ≤ χ < 0 (M opposite to H, repelled); para: small positive; ferro: χ ≫ 1."},
    {"id": "g9", "type": "mcq", "question": "A superconductor expels magnetic field completely. Its relative permeability μr is:", "options": ["0", "1", "−1", "very large"], "answer": "0",
     "concept": "Meissner effect", "explanation": "Perfect diamagnet: χ = −1, so μr = 1 + χ = 0."},
    {"id": "g10", "type": "mcq", "question": "In a ferromagnet, applying an external field makes the magnetisation grow mainly because:", "options": ["domains align and aligned domains grow", "atoms gain new electrons", "the temperature rises", "the field creates monopoles"], "answer": "domains align and aligned domains grow",
     "concept": "Domains", "explanation": "Domains (~1 mm, ~10¹¹ atoms) turn towards B₀ and the aligned ones grow into a giant domain."},
]
for _q in MAGNET_QUIZ:
    _q["replay"] = _MR

REL_WORDS = ("relation", "function", "cartesian", "ordered pair", "codomain", "domain")
TRIG_WORDS = ("trigonometr", "radian", "sin", "cos", "tan ", "angle", "unit circle")
_MATHR = "Open the Mathematics 3D scene, then try again"
REL_QUIZ = [{"id": "f1", "type": "mcq", "question": "If n(A) = 3 and n(B) = 4, then n(A × B) is:", "options": ["12", "7", "81", "64"], "answer": "12", "concept": "Cartesian product", "explanation": "n(A × B) = n(A) · n(B) = 3 × 4 = 12."}, {"id": "f2", "type": "mcq", "question": "If (x + 1, y − 2) = (3, 1), then (x, y) is:", "options": ["(2, 3)", "(3, 1)", "(4, −1)", "(2, −1)"], "answer": "(2, 3)", "concept": "Ordered pairs", "explanation": "Equal ordered pairs have equal first and second elements: x + 1 = 3, y − 2 = 1."}, {"id": "f3", "type": "mcq", "question": "The number of relations from A = {1, 2} to B = {3, 4} is:", "options": ["16", "4", "8", "2"], "answer": "16", "concept": "Relations", "explanation": "A × B has 4 pairs, so there are 2⁴ = 16 subsets (relations)."}, {"id": "f4", "type": "mcq", "question": "Which relation is a function?", "options": ["{(2,1), (3,1), (4,2)}", "{(2,2), (2,4), (3,3)}", "{(1,3), (1,5), (2,5)}", "{(9,3), (9,−3)}"], "answer": "{(2,1), (3,1), (4,2)}", "concept": "Functions", "explanation": "Each first element has exactly one image; in the others an element has two images."}, {"id": "f5", "type": "mcq", "question": "The range of f(x) = x² (x ∈ R) is:", "options": ["[0, ∞)", "R", "(0, ∞)", "(−∞, 0]"], "answer": "[0, ∞)", "concept": "Polynomial function", "explanation": "Squares are never negative and every non-negative number is a square."}, {"id": "f6", "type": "mcq", "question": "The domain of f(x) = (x² + 3x + 5)/(x² − 5x + 4) is:", "options": ["R − {1, 4}", "R − {−1, −4}", "R", "R − {0}"], "answer": "R − {1, 4}", "concept": "Domain", "explanation": "x² − 5x + 4 = (x − 1)(x − 4) must not be zero (Example 21)."}, {"id": "f7", "type": "mcq", "question": "[−1.5] (greatest integer) equals:", "options": ["−2", "−1", "1", "−1.5"], "answer": "−2", "concept": "Greatest integer function", "explanation": "[x] is the greatest integer ≤ x; −2 ≤ −1.5 < −1."}, {"id": "f8", "type": "mcq", "question": "The range of the signum function is:", "options": ["{−1, 0, 1}", "{−1, 1}", "R", "[−1, 1]"], "answer": "{−1, 0, 1}", "concept": "Signum function", "explanation": "1 for x > 0, 0 at x = 0, −1 for x < 0."}, {"id": "f9", "type": "mcq", "question": "If f(x) = x² and g(x) = 2x + 1, then (f + g)(x) =", "options": ["x² + 2x + 1", "x² − 2x − 1", "2x³ + x²", "x²/(2x + 1)"], "answer": "x² + 2x + 1", "concept": "Algebra of functions", "explanation": "(f + g)(x) = f(x) + g(x) (Example 16)."}, {"id": "f10", "type": "mcq", "question": "A graph represents a function if every vertical line meets it:", "options": ["at most once", "exactly twice", "at least twice", "never"], "answer": "at most once", "concept": "Vertical line test", "explanation": "Each x may have only one image y."}]
TRIG_QUIZ = [{"id": "t1", "type": "mcq", "question": "40°20′ in radians is:", "options": ["121π/540", "π/4", "2π/9", "121π/180"], "answer": "121π/540", "concept": "Radian measure", "explanation": "40⅓ × π/180 = 121π/540 (Example 1)."}, {"id": "t2", "type": "mcq", "question": "1 radian is approximately:", "options": ["57°16′", "60°", "45°", "180°"], "answer": "57°16′", "concept": "Radian measure", "explanation": "1 radian = 180°/π ≈ 57°16′."}, {"id": "t3", "type": "mcq", "question": "In a circle of radius r, an arc of length l subtends θ radian where:", "options": ["l = rθ", "l = θ/r", "r = lθ", "l = r²θ"], "answer": "l = rθ", "concept": "Arc length", "explanation": "θ = l/r."}, {"id": "t4", "type": "mcq", "question": "If cos x = −3/5 and x is in quadrant III, sin x is:", "options": ["−4/5", "4/5", "3/5", "−3/4"], "answer": "−4/5", "concept": "Unit circle", "explanation": "sin²x = 16/25 and sin is negative in quadrant III (Example 6)."}, {"id": "t5", "type": "mcq", "question": "sin(31π/3) equals:", "options": ["√3/2", "1/2", "−√3/2", "0"], "answer": "√3/2", "concept": "Periodicity", "explanation": "31π/3 = 10π + π/3 (Example 8)."}, {"id": "t6", "type": "mcq", "question": "Which function is positive in quadrant III?", "options": ["tan x", "sin x", "cos x", "sec x"], "answer": "tan x", "concept": "Signs", "explanation": "In III both sin and cos are negative, so tan = sin/cos is positive."}, {"id": "t7", "type": "mcq", "question": "The period of tan x is:", "options": ["π", "2π", "π/2", "4π"], "answer": "π", "concept": "Graphs", "explanation": "tan(π + x) = tan x."}, {"id": "t8", "type": "mcq", "question": "cos(x + y) equals:", "options": ["cos x cos y − sin x sin y", "cos x cos y + sin x sin y", "sin x cos y + cos x sin y", "cos x − cos y"], "answer": "cos x cos y − sin x sin y", "concept": "Sum formula", "explanation": "Proved from congruent chords on the unit circle (Fig 3.14)."}, {"id": "t9", "type": "mcq", "question": "sin 15° equals:", "options": ["(√3 − 1)/(2√2)", "(√3 + 1)/(2√2)", "1/2", "√3/2"], "answer": "(√3 − 1)/(2√2)", "concept": "Difference formula", "explanation": "sin(45° − 30°) (Example 11)."}, {"id": "t10", "type": "mcq", "question": "cos 2x is NOT equal to:", "options": ["2 sin x cos x", "cos²x − sin²x", "2cos²x − 1", "1 − 2sin²x"], "answer": "2 sin x cos x", "concept": "Double angle", "explanation": "2 sin x cos x = sin 2x."}]
for _q in REL_QUIZ + TRIG_QUIZ:
    _q["replay"] = _MATHR

def _organ_for(topic: str):
    """Find the organ model whose title matches the quiz topic (organ JSON copied from the 3D models)."""
    import json, pathlib, random
    t = topic.lower()
    for f in sorted((pathlib.Path(__file__).parent / "organs").glob("*.json")):
        meta = json.loads(f.read_text(encoding="utf-8"))
        words = [meta["id"], meta["title"].lower().replace("human ", "")]
        if any(w in t for w in words) or t in meta["title"].lower():
            return meta
    return None


def quiz(topic: str, count: int, focus: str = "") -> list[dict]:
    """Offline questions: heart and physics have hand-written sets; other organs get 'which part does this?' questions."""
    import random
    # a page quiz carries its chapter name ("<page title> — Chapter 2 Relations and Functions"): use the chapter's bank
    t = topic.lower()
    for names, bank in ((("relations and functions",), REL_QUIZ), (("trigonometric functions",), TRIG_QUIZ), (("magnetism and matter",), MAGNET_QUIZ),
                        (("systems of particles", "rotational motion"), ROTATION_QUIZ), (("aldehydes", "ketones and carboxylic"), CARBONYL_QUIZ), (("structure of atom",), ATOM_QUIZ)):
        if any(n in t for n in names):
            return _topic_quiz(bank, count, focus, topic)
    if "current electricity" in t:
        return _physics_quiz(count, focus)
    if "excretory products" in t:
        return _excretory_quiz(count, focus, topic)
    if any(w in topic.lower() for w in EXCRETORY_WORDS):
        return _excretory_quiz(count, focus, topic)
    if any(w in (topic + " " + focus).lower() for w in TRIG_WORDS):
        return _topic_quiz(TRIG_QUIZ, count, focus, topic)
    if any(w in topic.lower() for w in REL_WORDS):
        return _topic_quiz(REL_QUIZ, count, focus, topic)
    if any(w in (topic + " " + focus).lower() for w in MAGNET_WORDS):
        return _topic_quiz(MAGNET_QUIZ, count, focus, topic)
    if any(w in (topic + " " + focus).lower() for w in ROTATION_WORDS):
        return _topic_quiz(ROTATION_QUIZ, count, focus, topic)
    if any(w in (topic + " " + focus).lower() for w in CARBONYL_WORDS):
        return _topic_quiz(CARBONYL_QUIZ, count, focus, topic)
    if any(w in topic.lower() for w in ATOM_WORDS):
        return _topic_quiz(ATOM_QUIZ, count, focus, topic)
    if any(w in topic.lower() for w in PHYSICS_WORDS):
        return _physics_quiz(count, focus)
    if "heart" in topic.lower():
        return HEART_QUIZ[:count]
    meta = _organ_for(topic)
    if not meta:
        return HEART_QUIZ[:count]
    rnd = random.Random(topic)
    parts = [p for p in meta["parts"] if len(p.get("info", "")) > 20]
    rnd.shuffle(parts)
    out = []
    for i, p in enumerate(parts[:count]):
        others = rnd.sample([q["name"] for q in meta["parts"] if q["id"] != p["id"]], k=min(3, len(meta["parts"]) - 1))
        options = others + [p["name"]]; rnd.shuffle(options)
        first = p["info"].split(". ")[0].rstrip(".")
        out.append({"id": f"q{i + 1}", "type": "mcq", "question": f"Which part is described here: “{first}.”",
                    "options": options, "answer": p["name"], "concept": p["name"], "explanation": p["info"]})
    return out


def evaluate(question: dict, answer: str) -> dict:
    expected = (question.get("answer") or "").lower()
    given = (answer or "").lower().strip()
    if question.get("type") == "why":
        keys = ["pressure", "body", "whole", "far", "lungs"]
        hits = sum(k in given for k in keys)
        score = min(1.0, hits / 3)
    else:
        e, g = expected.replace(" ", ""), given.replace(" ", "")
        score = 1.0 if g and (g == e or e in g or g in e) else 0.0
    correct = score >= 0.6
    return {
        "correct": correct,
        "score": score,
        "feedback": question.get("explanation", ""),
        "gap": None if correct else f"Confusion about {question.get('concept', 'this concept').lower()}",
        "next_step": {"action": "retry" if correct else "replay_model", "label": "Next question" if correct else question.get("replay", "Replay the blood-flow animation, then try again")},
    }


def ask(question: str, hits: list[dict]) -> dict:
    if hits:
        return {"answer": f"From your textbook (page {hits[0]['page']}): {hits[0]['snippet']}\n\n(Offline mode: add a GEMINI_API_KEY for full AI explanations.)", "pages": [h["page"] for h in hits]}
    return {"answer": "I couldn't find this in the uploaded textbook. (Offline mode.)", "pages": []}
