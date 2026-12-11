"""Builds frontend/public/data/carbonyl.json for NCERT Chemistry XII Unit 8 (Aldehydes, Ketones and Carboxylic Acids).

Every molecule gets real 3D coordinates from RDKit (ETKDG + MMFF). Reactions are lists of stages of species.
Mechanisms are atom-mapped SMILES stages: the same atoms move from stage to stage so the viewer can morph them.
Needs: pip install rdkit scipy        Run: python tools/build_carbonyl_data.py
"""
import json, math, pathlib, sys
import numpy as np  # pyrefly: ignore
from rdkit import Chem, RDLogger  # pyrefly: ignore
from rdkit.Chem import AllChem  # pyrefly: ignore
from scipy.optimize import minimize  # pyrefly: ignore
from scipy.spatial.transform import Rotation  # pyrefly: ignore

RDLogger.DisableLog("rdApp.*")
OUT = pathlib.Path(__file__).resolve().parents[1] / "frontend" / "public" / "data" / "carbonyl.json"

# ------------------------------------------------------------------ molecules (id: (SMILES, name))
M = {
 # general classes (p. 227)
 "ethanal": ("CC=O", "Ethanal (acetaldehyde)"), "propanone": ("CC(C)=O", "Propanone (acetone)"),
 "ethanoic": ("CC(=O)O", "Ethanoic acid (acetic acid)"), "acetyl-chloride": ("CC(=O)Cl", "Ethanoyl chloride (acetyl chloride)"),
 "ethanamide": ("CC(N)=O", "Ethanamide (acetamide)"), "methyl-ethanoate": ("COC(C)=O", "Methyl ethanoate (an ester)"),
 "ethanoic-anhydride": ("CC(=O)OC(C)=O", "Ethanoic anhydride (acetic anhydride)"),
 # natural (p. 228)
 "vanillin": ("COc1cc(C=O)ccc1O", "Vanillin (vanilla beans)"), "salicylaldehyde": ("O=Cc1ccccc1O", "Salicylaldehyde (meadow sweet)"),
 "cinnamaldehyde": ("O=C/C=C/c1ccccc1", "Cinnamaldehyde (cinnamon)"),
 "benzaldehyde": ("O=Cc1ccccc1", "Benzaldehyde"), "3-bromobutanal": ("CC(Br)CC=O", "β-Bromobutyraldehyde (3-bromobutanal)"),
 # p. 229
 "acetophenone": ("CC(=O)c1ccccc1", "Acetophenone (1-phenylethanone)"), "propiophenone": ("CCC(=O)c1ccccc1", "Propiophenone (1-phenylpropan-1-one)"),
 "benzophenone": ("O=C(c1ccccc1)c1ccccc1", "Benzophenone (diphenylmethanone)"),
 "4-bromo-3-methylheptanal": ("CCCC(Br)C(C)CC=O", "4-Bromo-3-methylheptanal"), "3-methylcyclopentanone": ("CC1CCC(=O)C1", "3-Methylcyclopentanone"),
 "cyclohexanecarbaldehyde": ("O=CC1CCCCC1", "Cyclohexanecarbaldehyde"), "pent-2-enal": ("CC/C=C/C=O", "Pent-2-enal"),
 # p. 230 and Table 8.1
 "3-oxopentanal": ("CCC(=O)CC=O", "3-Oxopentanal"), "2,4-dimethylpentan-3-one": ("CC(C)C(=O)C(C)C", "2,4-Dimethylpentan-3-one (diisopropyl ketone)"),
 "4-nitrobenzaldehyde": ("O=Cc1ccc([N+](=O)[O-])cc1", "4-Nitrobenzaldehyde"), "propane-1,2,3-tricarbaldehyde": ("O=CCC(C=O)CC=O", "Propane-1,2,3-tricarbaldehyde"),
 "methanal": ("C=O", "Methanal (formaldehyde)"), "2-methylpropanal": ("CC(C)C=O", "2-Methylpropanal (isobutyraldehyde)"),
 "3-methylcyclohexanecarbaldehyde": ("CC1CCCC(C=O)C1", "3-Methylcyclohexanecarbaldehyde"), "2-methoxypropanal": ("CC(OC)C=O", "2-Methoxypropanal"),
 "pentanal": ("CCCCC=O", "Pentanal (valeraldehyde)"), "prop-2-enal": ("C=CC=O", "Prop-2-enal (acrolein)"),
 "phthaldehyde": ("O=Cc1ccccc1C=O", "Benzene-1,2-dicarbaldehyde (phthaldehyde)"), "3-bromobenzaldehyde": ("O=Cc1cccc(Br)c1", "3-Bromobenzaldehyde"),
 "pentan-2-one": ("CCCC(C)=O", "Pentan-2-one (methyl n-propyl ketone)"), "2-methylcyclohexanone": ("CC1CCCCC1=O", "2-Methylcyclohexanone"),
 "mesityl-oxide": ("CC(C)=CC(C)=O", "4-Methylpent-3-en-2-one (mesityl oxide)"),
 # Table 8.3
 "methanoic": ("OC=O", "Methanoic acid (formic acid)"), "propanoic": ("CCC(=O)O", "Propanoic acid"), "butanoic": ("CCCC(=O)O", "Butanoic acid (butyric acid)"),
 "2-methylpropanoic": ("CC(C)C(=O)O", "2-Methylpropanoic acid"), "ethanedioic": ("OC(=O)C(=O)O", "Ethanedioic acid (oxalic acid)"),
 "propanedioic": ("OC(=O)CC(=O)O", "Propanedioic acid (malonic acid)"), "butanedioic": ("OC(=O)CCC(=O)O", "Butanedioic acid (succinic acid)"),
 "pentanedioic": ("OC(=O)CCCC(=O)O", "Pentanedioic acid (glutaric acid)"), "hexanedioic": ("OC(=O)CCCCC(=O)O", "Hexanedioic acid (adipic acid)"),
 "propane-1,2,3-tricarboxylic": ("OC(=O)CC(CC(=O)O)C(=O)O", "Propane-1,2,3-tricarboxylic acid"),
 "benzoic": ("OC(=O)c1ccccc1", "Benzoic acid"), "phenylethanoic": ("OC(=O)Cc1ccccc1", "2-Phenylethanoic acid (phenylacetic acid)"),
 "phthalic": ("OC(=O)c1ccccc1C(=O)O", "Benzene-1,2-dicarboxylic acid (phthalic acid)"),
 # reagents and other species
 "h2": ("[H][H]", "H₂"), "hcl": ("Cl", "HCl"), "water": ("O", "H₂O"), "benzoyl-chloride": ("O=C(Cl)c1ccccc1", "Benzoyl chloride"),
 "ethanenitrile": ("CC#N", "Ethanenitrile"), "ethanimine": ("CC=N", "Ethanimine (an imine)"), "sncl2": ("Cl[Sn]Cl", "SnCl₂"),
 "hex-4-enenitrile": ("C/C=C/CCC#N", "Hex-4-enenitrile"), "hex-4-enal": ("C/C=C/CCC=O", "Hex-4-enal"),
 "ethyl-undecanoate": ("CCCCCCCCCCC(=O)OCC", "Ethyl undecanoate (ester)"), "undecanal": ("CCCCCCCCCCC=O", "Undecanal"), "ethanol": ("CCO", "Ethanol"),
 "toluene": ("Cc1ccccc1", "Toluene (methylbenzene)"), "chromyl-chloride": ("O=[Cr](=O)(Cl)Cl", "CrO₂Cl₂ (chromyl chloride)"),
 "chromium-complex": ("ClC(Cl)(Cl)Cl", "Chromium complex C₆H₅CH(OCrOHCl₂)₂"),
 "cro3": ("O=[Cr](=O)=O", "CrO₃"), "benzylidene-diacetate": ("CC(=O)OC(OC(C)=O)c1ccccc1", "Benzylidene diacetate"),
 "benzal-chloride": ("ClC(Cl)c1ccccc1", "Benzal chloride"), "cl2": ("ClCl", "Cl₂"), "benzene": ("c1ccccc1", "Benzene"),
 "co": ("[C-]#[O+]", "CO"), "ch3mgbr": ("C[Mg]Br", "CH₃MgBr (Grignard reagent)"), "cdcl2": ("Cl[Cd]Cl", "CdCl₂"),
 "dimethylcadmium": ("C[Cd]C", "(CH₃)₂Cd (dimethylcadmium)"), "mgbrcl": ("Cl[Mg]Br", "Mg(Br)Cl"),
 "propanoyl-chloride": ("CCC(=O)Cl", "Propanoyl chloride"), "butanone": ("CCC(C)=O", "Butanone"),
 "propanenitrile": ("CCC#N", "Propanenitrile"), "phmgbr": ("Br[Mg]c1ccccc1", "C₆H₅MgBr"),
 "imine-salt": ("CCC(=N[Mg]Br)c1ccccc1", "Imine magnesium salt"),
 "hcn": ("C#N", "HCN"), "cyanohydrin": ("CC(O)C#N", "Ethanal cyanohydrin (2-hydroxypropanenitrile)"),
 "nahso3": ("O=S(O)[O-].[Na+]", "NaHSO₃"), "bisulphite-adduct": ("CC(O)S(=O)(=O)[O-].[Na+]", "Bisulphite addition compound"),
 "methanol": ("CO", "Methanol"), "hemiacetal": ("CC(O)OC", "1-Methoxyethanol (a hemiacetal)"), "acetal": ("CC(OC)OC", "1,1-Dimethoxyethane (an acetal)"),
 "ethylene-glycol": ("OCCO", "Ethane-1,2-diol (ethylene glycol)"), "ketal": ("CC1(C)OCCO1", "Ethylene glycol ketal of propanone"),
 "ammonia": ("N", "NH₃"), "methylamine": ("CN", "CH₃NH₂"), "hydroxylamine": ("NO", "NH₂OH"), "hydrazine": ("NN", "NH₂NH₂"),
 "phenylhydrazine": ("NNc1ccccc1", "Phenylhydrazine"), "dnph": ("NNc1ccc([N+](=O)[O-])cc1[N+](=O)[O-]", "2,4-Dinitrophenylhydrazine"),
 "semicarbazide": ("NNC(N)=O", "Semicarbazide"),
 "acetone-imine": ("CC(C)=N", "Propan-2-imine (imine)"), "acetone-schiff": ("CC(C)=NC", "N-Methylpropan-2-imine (Schiff's base)"),
 "acetone-oxime": ("CC(C)=NO", "Propanone oxime"), "acetone-hydrazone": ("CC(C)=NN", "Propanone hydrazone"),
 "acetone-phenylhydrazone": ("CC(C)=NNc1ccccc1", "Propanone phenylhydrazone"),
 "acetone-dnp": ("CC(C)=NNc1ccc([N+](=O)[O-])cc1[N+](=O)[O-]", "Propanone 2,4-DNP derivative"),
 "acetone-semicarbazone": ("CC(C)=NNC(N)=O", "Propanone semicarbazone"),
 "propan-2-ol": ("CC(C)O", "Propan-2-ol"), "ethylbenzene": ("CCc1ccccc1", "Ethylbenzene"),
 "acetophenone-hydrazone": ("CC(=NN)c1ccccc1", "Acetophenone hydrazone"), "n2": ("N#N", "N₂"),
 "hexan-3-one": ("CCCC(=O)CC", "Hexan-3-one"),
 "silver-ammine": ("[NH3]->[Ag+]<-[NH3]", "[Ag(NH₃)₂]⁺ (Tollens' reagent)"), "hydroxide": ("[OH-]", "OH⁻"),
 "ethanoate": ("CC(=O)[O-]", "Ethanoate ion"), "silver": ("[Ag]", "Ag (silver mirror)"), "copper2": ("[Cu+2]", "Cu²⁺ (Fehling's)"),
 "cu2o": ("[Cu]O[Cu]", "Cu₂O (red-brown ppt)"),
 "naocl": ("[O-]Cl.[Na+]", "NaOCl"), "naoi": ("[O-]I.[Na+]", "NaOI"),
 "sodium-3-methylbutenoate": ("CC(C)=CC(=O)[O-].[Na+]", "Sodium 3-methylbut-2-enoate"), "chloroform": ("ClC(Cl)Cl", "CHCl₃ (chloroform)"),
 "sodium-benzoate": ("O=C([O-])c1ccccc1.[Na+]", "Sodium benzoate"), "iodoform": ("IC(I)I", "CHI₃ (iodoform, yellow ppt)"),
 "acetophenone-dnp": ("CC(=NNc1ccc([N+](=O)[O-])cc1[N+](=O)[O-])c1ccccc1", "Acetophenone 2,4-DNP derivative"),
 "aldol": ("CC(O)CC=O", "3-Hydroxybutanal (aldol)"), "but-2-enal": ("C/C=C/C=O", "But-2-enal (aldol condensation product)"),
 "ketol": ("CC(=O)CC(C)(C)O", "4-Hydroxy-4-methylpentan-2-one (ketol)"),
 "propanal": ("CCC=O", "Propanal"), "2-methylpent-2-enal": ("CC/C=C(\\C)C=O", "2-Methylpent-2-enal"), "2-methylbut-2-enal": ("C/C=C(\\C)C=O", "2-Methylbut-2-enal"),
 "chalcone": ("O=C(/C=C/c1ccccc1)c1ccccc1", "1,3-Diphenylprop-2-en-1-one (benzalacetophenone)"),
 "benzyl-alcohol": ("OCc1ccccc1", "Benzyl alcohol"), "potassium-formate": ("O=C[O-].[K+]", "Potassium formate"),
 "koh": ("[OH-].[K+]", "KOH"), "naoh": ("[OH-].[Na+]", "NaOH"),
 "hno3": ("O[N+](=O)[O-]", "HNO₃"), "3-nitrobenzaldehyde": ("O=Cc1cccc([N+](=O)[O-])c1", "m-Nitrobenzaldehyde"),
 "decan-1-ol": ("CCCCCCCCCCO", "Decan-1-ol"), "decanoic": ("CCCCCCCCCC(=O)O", "Decanoic acid"),
 "butan-1-ol": ("CCCCO", "Butan-1-ol"),
 "potassium-benzoate": ("O=C([O-])c1ccccc1.[K+]", "Potassium benzoate"), "propylbenzene": ("CCCc1ccccc1", "Propylbenzene"),
 "benzamide": ("NC(=O)c1ccccc1", "Benzamide"), "co2": ("O=C=O", "CO₂ (dry ice)"), "acetate-mgbr": ("CC(=O)O[Mg]Br", "CH₃COOMgBr"),
 "benzoic-anhydride": ("O=C(OC(=O)c1ccccc1)c1ccccc1", "Benzoic anhydride"), "benzoic-ethanoic-anhydride": ("CC(=O)OC(=O)c1ccccc1", "Benzoic ethanoic anhydride"),
 "ethyl-benzoate": ("CCOC(=O)c1ccccc1", "Ethyl benzoate"), "ethyl-butanoate": ("CCCC(=O)OCC", "Ethyl butanoate"),
 "sodium-butanoate": ("CCCC(=O)[O-].[Na+]", "Sodium butanoate"),
 "benzyl-bromide": ("BrCc1ccccc1", "Benzyl bromide"), "benzyl-cyanide": ("N#CCc1ccccc1", "Benzyl cyanide"), "hbr": ("Br", "HBr"), "kcn": ("[C-]#N.[K+]", "KCN"),
 "3-nitrobromobenzene": ("O=[N+]([O-])c1cccc(Br)c1", "3-Nitrobromobenzene"), "3-nitrophenylmgbr": ("O=[N+]([O-])c1cccc([Mg]Br)c1", "3-Nitrophenylmagnesium bromide"),
 "3-nitrobenzoic": ("O=C(O)c1cccc([N+](=O)[O-])c1", "3-Nitrobenzoic acid"),
 "4-methylacetophenone": ("CC(=O)c1ccc(C)cc1", "4-Methylacetophenone"), "dipotassium-terephthalate": ("O=C([O-])c1ccc(C(=O)[O-])cc1.[K+].[K+]", "Dipotassium benzene-1,4-dicarboxylate"),
 "terephthalic": ("O=C(O)c1ccc(C(=O)O)cc1", "Benzene-1,4-dicarboxylic acid (terephthalic acid)"),
 "cyclohexene": ("C1=CCCCC1", "Cyclohexene"), "butanal": ("CCCC=O", "Butanal"),
 "sodium": ("[Na]", "Na"), "sodium-ethanoate": ("CC(=O)[O-].[Na+]", "Sodium ethanoate"), "nahco3": ("OC(=O)[O-].[Na+]", "NaHCO₃"),
 "hydronium": ("[OH3+]", "H₃O⁺"),
 "pcl5": ("ClP(Cl)(Cl)(Cl)Cl", "PCl₅"), "pocl3": ("O=P(Cl)(Cl)Cl", "POCl₃"), "pcl3": ("ClP(Cl)Cl", "PCl₃"), "h3po3": ("OP(O)O", "H₃PO₃"),
 "socl2": ("O=S(Cl)Cl", "SOCl₂ (thionyl chloride)"), "so2": ("O=S=O", "SO₂"),
 "ammonium-ethanoate": ("CC(=O)[O-].[NH4+]", "Ammonium ethanoate"), "ammonium-benzoate": ("O=C([O-])c1ccccc1.[NH4+]", "Ammonium benzoate"),
 "ammonium-phthalate": ("O=C([O-])c1ccccc1C(=O)[O-].[NH4+].[NH4+]", "Ammonium phthalate"),
 "phthalamide": ("NC(=O)c1ccccc1C(N)=O", "Phthalamide"), "phthalimide": ("O=C1NC(=O)c2ccccc21", "Phthalimide"),
 "methane": ("C", "Methane"), "na2co3": ("O=C([O-])[O-].[Na+].[Na+]", "Na₂CO₃"),
 "2-bromopropanoic": ("CC(Br)C(=O)O", "2-Bromopropanoic acid (α-halocarboxylic acid)"), "br2": ("BrBr", "Br₂"),
 "3-bromobenzoic": ("O=C(O)c1cccc(Br)c1", "m-Bromobenzoic acid"),
 "hexan-1-ol": ("CCCCCCO", "Hexan-1-ol"), "hexanal": ("CCCCCC=O", "Hexanal"), "cyclohexanol": ("OC1CCCCC1", "Cyclohexanol"),
 "cyclohexanone": ("O=C1CCCCC1", "Cyclohexanone"), "4-fluorotoluene": ("Cc1ccc(F)cc1", "p-Fluorotoluene"), "4-fluorobenzaldehyde": ("O=Cc1ccc(F)cc1", "p-Fluorobenzaldehyde"),
 "allyl-alcohol": ("C=CCO", "Allyl alcohol (prop-2-en-1-ol)"), "but-2-ene": ("C/C=C/C", "But-2-ene"), "o3": ("[O-][O+]=O", "O₃"),
 "dibenzylcadmium": ("c1ccc(C[Cd]Cc2ccccc2)cc1", "(C₆H₅CH₂)₂Cd"), "phenylacetone": ("CC(=O)Cc1ccccc1", "1-Phenylpropan-2-one"),
 "propyne": ("CC#C", "Propyne"), "4-nitrotoluene": ("Cc1ccc([N+](=O)[O-])cc1", "4-Nitrotoluene"),
 "cyclopentanone": ("O=C1CCCC1", "Cyclopentanone"), "cyclopentanone-oxime": ("ON=C1CCCC1", "Cyclopentanone oxime"),
 "cyclohexanone-dnp": ("O=[N+]([O-])c1ccc(NN=C2CCCCC2)c([N+](=O)[O-])c1", "Cyclohexanone 2,4-DNP derivative"),
 "but-2-enal-semicarbazone": ("C/C=C/C=NNC(N)=O", "But-2-enal semicarbazone"),
 "ethylamine": ("CCN", "Ethylamine"), "acetophenone-ethylimine": ("CCN=C(C)c1ccccc1", "N-Ethyl imine of acetophenone"),
 "styrene": ("C=Cc1ccccc1", "Phenylethene (styrene)"), "bromobenzene": ("Brc1ccccc1", "Bromobenzene"),
 "ethane-carboxylate-k": ("O=C[O-].[K+]", "HCOOK"),
 "phenol": ("Oc1ccccc1", "Phenol"), "pentan-3-one": ("CCC(=O)CC", "Pentan-3-one (diethyl ketone)"), "phenoxide": ("[O-]c1ccccc1", "Phenoxide ion"),
 "propanone-enolate": ("[CH2-]C(C)=O", "Enolate (carbanion)"),
}
M["chromium-complex"] = ("O[Cr](Cl)(Cl)OC(O[Cr](O)(Cl)Cl)c1ccccc1", "Chromium complex C₆H₅CH(OCrOHCl₂)₂")

# ------------------------------------------------------------------ reactions: stages of [ (mol, coef) ], arrows between stages
def S(*items):
    return [{"mol": m, "coef": c} if isinstance((m, c := 1)[0], str) and False else None for m in items]  # placeholder (unused)

def st(*items):
    out = []
    for it in items:
        if isinstance(it, tuple): out.append({"mol": it[1], "coef": it[0]})
        else: out.append({"mol": it, "coef": 1})
    return out

R = {}
def rx(rid, title, ref, stages, arrows, note="", group=None, rev=None):
    R[rid] = {"title": title, "ref": ref, "stages": stages, "arrows": arrows, "note": note, "group": group, "reversible": rev or []}

# §8.2 preparation of aldehydes
rx("rosenmund", "Rosenmund reduction", "§8.2.2 · p. 232", [st("benzoyl-chloride", "h2"), st("benzaldehyde", "hcl")], ["H₂, Pd–BaSO₄"],
   "Acyl chloride is hydrogenated over palladium on barium sulphate (a poisoned catalyst, so the aldehyde is not reduced further).", "prep-ald")
rx("stephen", "Stephen reaction", "§8.2.2 · p. 232", [st("ethanenitrile", "sncl2", "hcl"), st("ethanimine"), st("ethanal")], ["SnCl₂ + HCl (reduction)", "H₂O (hydrolysis)"],
   "RCN + SnCl₂ + HCl → RCH=NH → RCHO. Shown with R = CH₃.", "prep-ald")
rx("dibal-nitrile", "Nitrile → aldehyde with DIBAL-H", "§8.2.2 · p. 232", [st("hex-4-enenitrile"), st("hex-4-enal")], ["1. AlH(i-Bu)₂  2. H₂O"],
   "DIBAL-H reduces the nitrile to an imine, which is hydrolysed to the aldehyde. The C=C double bond is not touched.", "prep-ald")
rx("dibal-ester", "Ester → aldehyde with DIBAL-H", "§8.2.2 · p. 232", [st("ethyl-undecanoate"), st("undecanal", "ethanol")], ["1. DIBAL-H  2. H₂O"],
   "CH₃(CH₂)₉COOC₂H₅ → CH₃(CH₂)₉CHO.", "prep-ald")
rx("etard", "Etard reaction", "§8.2.2 · p. 233", [st("toluene", (2, "chromyl-chloride")), st("chromium-complex"), st("benzaldehyde")], ["CS₂", "H₃O⁺"],
   "Chromyl chloride turns the methyl group into a chromium complex that is hard to oxidise further; hydrolysis gives benzaldehyde.", "prep-arom")
rx("cro3-acetic", "Toluene + CrO₃ in acetic anhydride", "§8.2.2 · p. 233", [st("toluene", "cro3", "ethanoic-anhydride"), st("benzylidene-diacetate"), st("benzaldehyde")],
   ["273–283 K", "H₃O⁺, Δ"], "Benzylidene diacetate is hydrolysed by aqueous acid to benzaldehyde.", "prep-arom")
rx("side-chain", "Side chain chlorination then hydrolysis", "§8.2.2 · p. 233", [st("toluene", (2, "cl2")), st("benzal-chloride"), st("benzaldehyde")],
   ["Cl₂ / hν", "H₂O, 373 K"], "A commercial method of making benzaldehyde.", "prep-arom")
rx("gattermann-koch", "Gatterman–Koch reaction", "§8.2.2 · p. 233", [st("benzene", "co", "hcl"), st("benzaldehyde")], ["Anhyd. AlCl₃ / CuCl"],
   "Benzene + CO + HCl gives benzaldehyde.", "prep-arom")
rx("dialkylcadmium", "Ketones from acyl chlorides and dialkylcadmium", "§8.2.3 · p. 233",
   [st((2, "ch3mgbr"), "cdcl2"), st("dimethylcadmium", (2, "mgbrcl")), st((2, "propanoyl-chloride"), "dimethylcadmium"), st((2, "butanone"), "cdcl2")],
   ["", "(add acyl chloride)", ""], "2 RMgX + CdCl₂ → R₂Cd; then 2 R′COCl + R₂Cd → 2 R′COR + CdCl₂. Shown with R = CH₃, R′ = C₂H₅.", "prep-ket")
rx("nitrile-grignard", "Ketone from a nitrile and a Grignard reagent", "§8.2.3 · p. 234", [st("propanenitrile", "phmgbr"), st("imine-salt"), st("propiophenone")],
   ["ether", "H₃O⁺"], "CH₃CH₂CN + C₆H₅MgBr → propiophenone (1-phenylpropanone).", "prep-ket")
rx("friedel-crafts", "Friedel–Crafts acylation", "§8.2.3 · p. 234", [st("benzene", "acetyl-chloride"), st("acetophenone", "hcl")], ["Anhyd. AlCl₃"],
   "Benzene + acyl chloride gives an aromatic ketone. Shown with R = CH₃.", "prep-ket")
rx("ex81-i", "Hexan-1-ol → hexanal", "Example 8.1 · p. 234", [st("hexan-1-ol"), st("hexanal")], ["PCC (C₅H₅NH⁺CrO₃Cl⁻)"], "", "ex81")
rx("ex81-ii", "Cyclohexanol → cyclohexanone", "Example 8.1 · p. 234", [st("cyclohexanol"), st("cyclohexanone")], ["Anhydrous CrO₃"], "", "ex81")
rx("ex81-iii", "p-Fluorotoluene → p-fluorobenzaldehyde", "Example 8.1 · p. 234", [st("4-fluorotoluene"), st("4-fluorobenzaldehyde")], ["CrO₃ / (CH₃CO)₂O, then H₃O⁺ (or 1. CrO₂Cl₂ 2. H₂O)"], "", "ex81")
rx("ex81-iv", "Ethanenitrile → ethanal", "Example 8.1 · p. 234", [st("ethanenitrile"), st("ethanal")], ["1. DIBAL-H  2. H₂O"], "", "ex81")
rx("ex81-v", "Allyl alcohol → propenal", "Example 8.1 · p. 234", [st("allyl-alcohol"), st("prop-2-enal")], ["PCC"], "PCC oxidises the alcohol without touching the C=C bond.", "ex81")
rx("ex81-vi", "But-2-ene → ethanal", "Example 8.1 · p. 234", [st("but-2-ene", "o3"), st((2, "ethanal"))], ["O₃, then H₂O–Zn dust"], "Ozonolysis cuts the C=C bond.", "ex81")
rx("in82-i", "Benzene + propanoyl chloride", "Intext 8.2 (i) · p. 234", [st("benzene", "propanoyl-chloride"), st("propiophenone", "hcl")], ["Anhyd. AlCl₃, CS₂"], "Friedel–Crafts acylation.", "in82")
rx("in82-ii", "(C₆H₅CH₂)₂Cd + 2 CH₃COCl", "Intext 8.2 (ii) · p. 234", [st("dibenzylcadmium", (2, "acetyl-chloride")), st((2, "phenylacetone"), "cdcl2")], [""], "", "in82")
rx("in82-iii", "Hydration of propyne", "Intext 8.2 (iii) · p. 234", [st("propyne", "water"), st("propanone")], ["Hg²⁺, H₂SO₄"], "All alkynes except ethyne give ketones.", "in82")
rx("in82-iv", "Etard on 4-nitrotoluene", "Intext 8.2 (iv) · p. 234", [st("4-nitrotoluene"), st("4-nitrobenzaldehyde")], ["1. CrO₂Cl₂  2. H₃O⁺"], "", "in82")

# §8.4 reactions of aldehydes and ketones
rx("hcn", "Addition of HCN: cyanohydrin", "§8.4 · p. 237", [st("ethanal", "hcn"), st("cyanohydrin")], ["OH⁻ (base catalyst gives CN⁻)"],
   "The cyanide ion, a strong nucleophile, attacks the carbonyl carbon. Open the mechanism to watch the atoms move.", "add")
rx("bisulphite", "Addition of sodium hydrogensulphite", "§8.4 · p. 237", [st("ethanal", "nahso3"), st("bisulphite-adduct")], ["proton transfer"],
   "The crystalline adduct is water-soluble and gives back the aldehyde with dilute acid or alkali: used to purify aldehydes. Equilibrium lies right for most aldehydes, left for most ketones.", "add")
rx("acetal", "Addition of alcohols: hemiacetal and acetal", "§8.4 · p. 237", [st("ethanal", "methanol"), st("hemiacetal", "methanol"), st("acetal", "water")],
   ["dry HCl", "R′OH, H⁺"], "One alcohol gives a hemiacetal; a second gives the gem-dialkoxy acetal. Shown with R = CH₃, R′ = CH₃.", "add", [0, 1])
rx("ketal", "Ethylene glycol ketal", "§8.4 · p. 237", [st("propanone", "ethylene-glycol"), st("ketal", "water")], ["HCl gas / dil. HCl (reverse)"],
   "Ketones form cyclic ketals with ethylene glycol. Acetals and ketals are hydrolysed back by aqueous mineral acid.", "add", [0])
for rid, (reag, prod, nm) in {"imine": ("ammonia", "acetone-imine", "Imine"), "schiff": ("methylamine", "acetone-schiff", "Substituted imine (Schiff's base)"),
                              "oxime": ("hydroxylamine", "acetone-oxime", "Oxime"), "hydrazone": ("hydrazine", "acetone-hydrazone", "Hydrazone"),
                              "phenylhydrazone": ("phenylhydrazine", "acetone-phenylhydrazone", "Phenylhydrazone"),
                              "dnp": ("dnph", "acetone-dnp", "2,4-Dinitrophenylhydrazone"), "semicarbazone": ("semicarbazide", "acetone-semicarbazone", "Semicarbazone")}.items():
    rx(rid, f"{nm} (Table 8.2)", "§8.4 · Table 8.2 · p. 238", [st("propanone", reag), st(prod, "water")], ["H⁺ (reversible)"],
       ">C=O + H₂N–Z ⇌ >C=N–Z + H₂O. Shown with propanone." + (" 2,4-DNP derivatives are yellow, orange or red solids used to identify aldehydes and ketones." if rid == "dnp" else ""), "nz", [0])
rx("reduce-alcohol", "Reduction to alcohols", "§8.4 · p. 238", [st("propanone"), st("propan-2-ol")], ["NaBH₄ or LiAlH₄ (or H₂/catalyst)"],
   "Aldehydes give primary alcohols, ketones give secondary alcohols.", "red")
rx("clemmensen", "Clemmensen reduction", "§8.4 · p. 239", [st("acetophenone"), st("ethylbenzene", "water")], ["Zn–Hg / conc. HCl"], ">C=O becomes >CH₂.", "red")
rx("wolff-kishner", "Wolff–Kishner reduction", "§8.4 · p. 239", [st("acetophenone", "hydrazine"), st("acetophenone-hydrazone", "water"), st("ethylbenzene", "n2")],
   ["NH₂NH₂, −H₂O", "KOH / ethylene glycol, heat"], ">C=O → >C=NNH₂ → >CH₂ + N₂.", "red")
rx("oxid-aldehyde", "Oxidation of aldehydes", "§8.4 · p. 239", [st("ethanal"), st("ethanoic")], ["[O]: HNO₃, KMnO₄, K₂Cr₂O₇ (or Tollens', Fehling's)"],
   "Aldehydes are easily oxidised to carboxylic acids, even by mild oxidising agents.", "ox")
rx("oxid-ketone", "Oxidation of ketones (C–C cleavage)", "§8.4 · p. 239", [st("hexan-3-one"), st("ethanoic", "butanoic", "propanoic")], ["[O] vigorous, heat"],
   "R–CH₂–CO–CH₂–R′ breaks on either side of the carbonyl: C₁–C₂ cleavage gives RCOOH + R′CH₂COOH (acetic + butanoic acid); C₂–C₃ cleavage gives RCH₂COOH + R′COOH (2 × propanoic acid). Shown with R = CH₃, R′ = C₂H₅.", "ox")
rx("tollens", "Tollens' test: silver mirror", "§8.4 · p. 239", [st("ethanal", (2, "silver-ammine"), (3, "hydroxide")), st("ethanoate", (2, "silver"), (2, "water"), (4, "ammonia"))],
   ["warm"], "RCHO + 2[Ag(NH₃)₂]⁺ + 3OH⁻ → RCOO⁻ + 2Ag + 2H₂O + 4NH₃ (alkaline medium).", "ox")
rx("fehling", "Fehling's test: red-brown precipitate", "§8.4 · p. 239", [st("ethanal", (2, "copper2"), (5, "hydroxide")), st("ethanoate", "cu2o", (3, "water"))],
   ["heat"], "R-CHO + 2Cu²⁺ + 5OH⁻ → RCOO⁻ + Cu₂O + 3H₂O. Aromatic aldehydes do not respond.", "ox")
rx("haloform", "Haloform reaction", "§8.4 · p. 240", [st("mesityl-oxide", (3, "naocl")), st("sodium-3-methylbutenoate", "chloroform")], ["NaOCl"],
   "Methyl ketones lose one carbon: the CH₃ becomes CHX₃. The C=C double bond is not affected.", "ox")
rx("ex84", "Example 8.4: acetophenone", "Example 8.4 · p. 240–241", [st("acetophenone", "dnph"), st("acetophenone-dnp", "water")], ["−H₂O"],
   "A (C₈H₈O) gives an orange-red 2,4-DNP derivative and a yellow iodoform precipitate, but no Tollens'/Fehling's test, so it is a methyl ketone: acetophenone. Oxidation gives B = benzoic acid (C₇H₆O₂).", "ex84")
rx("ex84-iodoform", "Example 8.4: iodoform test on acetophenone", "Example 8.4 · p. 241", [st("acetophenone", (3, "naoi")), st("sodium-benzoate", "iodoform")], ["NaOH / I₂"], "", "ex84")
rx("ex84-oxid", "Example 8.4: oxidation to benzoic acid", "Example 8.4 · p. 241", [st("acetophenone"), st("benzoic")], ["H₂CrO₄"], "", "ex84")
rx("aldol", "Aldol condensation of ethanal", "§8.4 · p. 241", [st((2, "ethanal")), st("aldol"), st("but-2-enal", "water")], ["dil. NaOH", "Δ, −H₂O"],
   "Needs at least one α-hydrogen. The aldol (β-hydroxy aldehyde) loses water to give an α,β-unsaturated aldehyde.", "aldol", [0])
rx("ketol", "Aldol condensation of propanone", "§8.4 · p. 241", [st((2, "propanone")), st("ketol"), st("mesityl-oxide", "water")], ["Ba(OH)₂", "Δ, −H₂O"],
   "Ketones give ketols; the general name aldol condensation still applies.", "aldol", [0])
rx("cross-aldol", "Cross aldol condensation: ethanal + propanal", "§8.4 · p. 242", [st("ethanal", "propanal"), st("but-2-enal", "2-methylpent-2-enal", "2-methylbut-2-enal", "pent-2-enal")],
   ["1. NaOH  2. Δ"], "Both have α-hydrogens, so four products form: two self aldol (but-2-enal, 2-methylpent-2-enal) and two cross aldol (2-methylbut-2-enal, pent-2-enal).", "aldol")
rx("claisen-schmidt", "Cross aldol: benzaldehyde + acetophenone", "§8.4 · p. 242", [st("benzaldehyde", "acetophenone"), st("chalcone", "water")], ["OH⁻, 293 K"],
   "Ketones can be one partner in cross aldol reactions. Product: benzalacetophenone (major).", "aldol")
rx("cannizzaro-hcho", "Cannizzaro reaction: methanal", "§8.4 · p. 242", [st((2, "methanal"), "koh"), st("methanol", "potassium-formate")], ["conc. KOH, Δ"],
   "No α-hydrogen: one molecule is reduced to an alcohol, the other oxidised to a carboxylic acid salt (disproportionation).", "cannizzaro")
rx("cannizzaro-phcho", "Cannizzaro reaction: benzaldehyde", "§8.4 · p. 242", [st((2, "benzaldehyde"), "naoh"), st("benzyl-alcohol", "sodium-benzoate")], ["conc. NaOH, Δ"], "", "cannizzaro")
rx("nitration-ald", "Electrophilic substitution: nitration of benzaldehyde", "§8.4 · p. 243", [st("benzaldehyde", "hno3"), st("3-nitrobenzaldehyde", "water")],
   ["HNO₃ / H₂SO₄, 273–283 K"], "The –CHO group is deactivating and meta-directing.", "ring")
rx("in85-i", "Cyclopentanone + hydroxylamine", "Intext 8.5 (i) · p. 243", [st("cyclopentanone", "hydroxylamine"), st("cyclopentanone-oxime", "water")], ["H⁺"], "Product: an oxime.", "in85")
rx("in85-ii", "Cyclohexanone + 2,4-DNPH", "Intext 8.5 (ii) · p. 243", [st("cyclohexanone", "dnph"), st("cyclohexanone-dnp", "water")], [""], "Product: a 2,4-DNP derivative.", "in85")
rx("in85-iii", "R–CH=CH–CHO + semicarbazide", "Intext 8.5 (iii) · p. 243", [st("but-2-enal", "semicarbazide"), st("but-2-enal-semicarbazone", "water")], ["H⁺"], "Product: a semicarbazone. Shown with R = CH₃.", "in85")
rx("in85-iv", "Acetophenone + ethylamine", "Intext 8.5 (iv) · p. 243", [st("acetophenone", "ethylamine"), st("acetophenone-ethylimine", "water")], ["H⁺"], "Product: a substituted imine (Schiff's base).", "in85")

# §8.7 preparation of carboxylic acids
rx("kmno4-alcohol", "Primary alcohol → acid (alkaline KMnO₄)", "§8.7 · p. 245", [st("butan-1-ol"), st("butanoic")], ["1. alkaline KMnO₄  2. H₃O⁺"], "RCH₂OH → RCOOH. Shown with R = C₃H₇.", "prep-acid")
rx("jones", "Jones reagent", "§8.7 · p. 245", [st("decan-1-ol"), st("decanoic")], ["CrO₃–H₂SO₄ (Jones reagent)"], "", "prep-acid")
rx("alkylbenzene", "Oxidation of alkylbenzenes", "§8.7 · p. 246", [st("toluene"), st("potassium-benzoate"), st("benzoic")], ["KMnO₄–KOH, heat", "H₃O⁺"],
   "The whole side chain becomes –COOH whatever its length (tertiary groups are not affected).", "prep-acid")
rx("propylbenzene", "Oxidation of propylbenzene", "§8.7 · p. 246", [st("propylbenzene"), st("potassium-benzoate"), st("benzoic")], ["KMnO₄–KOH, Δ", "H₃O⁺"], "", "prep-acid")
rx("nitrile-hydrolysis", "Nitrile → amide → acid", "§8.7 · p. 246", [st("ethanenitrile", "water"), st("ethanamide"), st("ethanoic", "ammonia")], ["H⁺ or OH⁻, H₂O", "H⁺ or OH⁻, Δ"],
   "Mild conditions stop the reaction at the amide stage.", "prep-acid")
rx("benzamide-hydrolysis", "Benzamide → benzoic acid", "§8.7 · p. 246", [st("benzamide", "water"), st("benzoic", "ammonia")], ["H₃O⁺, Δ"], "", "prep-acid")
rx("grignard-co2", "Grignard reagent + CO₂", "§8.7 · p. 246", [st("ch3mgbr", "co2"), st("acetate-mgbr"), st("ethanoic")], ["dry ether", "H₃O⁺"],
   "Gives an acid with one carbon more than the alkyl halide (ascending the series).", "prep-acid")
rx("acyl-hydrolysis", "Acyl chloride hydrolysis", "§8.7 · p. 247", [st("acetyl-chloride", "water"), st("ethanoic", "hcl")], ["H₂O (or OH⁻ then H₃O⁺)"], "", "prep-acid")
rx("anhydride-hydrolysis", "Anhydride hydrolysis", "§8.7 · p. 247", [st("benzoic-anhydride", "water"), st((2, "benzoic"))], ["H₂O"], "", "prep-acid")
rx("mixed-anhydride", "Benzoic ethanoic anhydride hydrolysis", "§8.7 · p. 247", [st("benzoic-ethanoic-anhydride", "water"), st("benzoic", "ethanoic")], ["H₂O"], "", "prep-acid")
rx("ester-acid", "Acidic hydrolysis of an ester", "§8.7 · p. 247", [st("ethyl-benzoate", "water"), st("benzoic", "ethanol")], ["H₃O⁺"], "", "prep-acid", [0])
rx("ester-base", "Basic hydrolysis of an ester", "§8.7 · p. 247", [st("ethyl-butanoate", "naoh"), st("sodium-butanoate", "ethanol"), st("butanoic")], ["NaOH", "H₃O⁺"], "", "prep-acid")
rx("ex85-i", "Butan-1-ol → butanoic acid", "Example 8.5 · p. 248", [st("butan-1-ol"), st("butanoic")], ["CrO₃–H₂SO₄ (Jones)"], "", "ex85")
rx("ex85-ii", "Benzyl alcohol → phenylethanoic acid", "Example 8.5 · p. 248", [st("benzyl-alcohol"), st("benzyl-bromide"), st("benzyl-cyanide"), st("phenylethanoic")],
   ["HBr", "KCN", "H₃O⁺, Δ"], "", "ex85")
rx("ex85-iii", "3-Nitrobromobenzene → 3-nitrobenzoic acid", "Example 8.5 · p. 248", [st("3-nitrobromobenzene"), st("3-nitrophenylmgbr"), st("3-nitrobenzoic")],
   ["Mg, ether", "1. CO₂ (dry ice)  2. H₃O⁺"], "", "ex85")
rx("ex85-iv", "4-Methylacetophenone → benzene-1,4-dicarboxylic acid", "Example 8.5 · p. 248", [st("4-methylacetophenone"), st("dipotassium-terephthalate"), st("terephthalic")],
   ["KMnO₄ / KOH", "dil. H₂SO₄"], "", "ex85")
rx("ex85-v", "Cyclohexene → hexanedioic acid", "Example 8.5 · p. 248", [st("cyclohexene"), st("hexanedioic")], ["KMnO₄–H₂SO₄, heat"], "The ring opens at the C=C bond.", "ex85")
rx("ex85-vi", "Butanal → butanoic acid", "Example 8.5 · p. 248", [st("butanal"), st("butanoic")], ["Tollens' reagent (ammoniacal AgNO₃)"], "", "ex85")
rx("in87-i", "Ethylbenzene → benzoic acid", "Intext 8.7 · p. 248", [st("ethylbenzene"), st("potassium-benzoate"), st("benzoic")], ["KMnO₄–KOH", "H₃O⁺"], "", "in87")
rx("in87-ii", "Acetophenone → benzoic acid", "Intext 8.7 · p. 248", [st("acetophenone"), st("potassium-benzoate"), st("benzoic")], ["KMnO₄–KOH", "H₃O⁺"], "", "in87")
rx("in87-iii", "Bromobenzene → benzoic acid", "Intext 8.7 · p. 248", [st("bromobenzene"), st("phmgbr"), st("benzoic")], ["Mg, ether", "1. CO₂  2. H₃O⁺"], "", "in87")
rx("in87-iv", "Styrene → benzoic acid", "Intext 8.7 · p. 248", [st("styrene"), st("potassium-benzoate", "ethane-carboxylate-k"), st("benzoic")], ["KMnO₄–KOH", "H₃O⁺"], "", "in87")

# §8.9 reactions of carboxylic acids
rx("acid-na", "Acid + sodium", "§8.9.1 · p. 249", [st((2, "ethanoic"), (2, "sodium")), st((2, "sodium-ethanoate"), "h2")], [""], "Like alcohols, acids give H₂ with electropositive metals.", "acid")
rx("acid-naoh", "Acid + NaOH", "§8.9.1 · p. 249", [st("ethanoic", "naoh"), st("sodium-ethanoate", "water")], [""], "Like phenols, acids form salts with alkalis.", "acid")
rx("acid-nahco3", "Acid + NaHCO₃ (test for –COOH)", "§8.9.1 · p. 249", [st("ethanoic", "nahco3"), st("sodium-ethanoate", "water", "co2")], [""],
   "Unlike phenols, acids react with hydrogencarbonates to give CO₂ (brisk effervescence): the test for a carboxyl group.", "acid")
rx("acid-dissociation", "Dissociation in water", "§8.9.1 · p. 249", [st("ethanoic", "water"), st("hydronium", "ethanoate")], [""],
   "The carboxylate ion is stabilised by two equivalent resonance structures. Kₐ = [H₃O⁺][RCOO⁻]/[RCOOH]; pKₐ = −log Kₐ.", "acid", [0])
rx("anhydride", "Formation of anhydride", "§8.9.2 · p. 251", [st((2, "ethanoic")), st("ethanoic-anhydride", "water")], ["H⁺, Δ or P₂O₅, Δ"], "", "acid-coh")
rx("esterification", "Esterification", "§8.9.2 · p. 251", [st("ethanoic", "methanol"), st("methyl-ethanoate", "water")], ["H⁺ (conc. H₂SO₄ or HCl gas)"],
   "RCOOH + R′OH ⇌ RCOOR′ + H₂O. Open the mechanism to see nucleophilic acyl substitution step by step.", "acid-coh", [0])
rx("pcl5", "Acid + PCl₅", "§8.9.2 · p. 252", [st("ethanoic", "pcl5"), st("acetyl-chloride", "pocl3", "hcl")], [""], "", "acid-coh")
rx("pcl3", "Acid + PCl₃", "§8.9.2 · p. 252", [st((3, "ethanoic"), "pcl3"), st((3, "acetyl-chloride"), "h3po3")], [""], "", "acid-coh")
rx("socl2", "Acid + SOCl₂ (preferred)", "§8.9.2 · p. 252", [st("ethanoic", "socl2"), st("acetyl-chloride", "so2", "hcl")], [""],
   "SOCl₂ is preferred: SO₂ and HCl are gases and escape, so the acyl chloride is easy to purify.", "acid-coh")
rx("acid-ammonia", "Acid + ammonia → amide", "§8.9.2 · p. 252", [st("ethanoic", "ammonia"), st("ammonium-ethanoate"), st("ethanamide", "water")], ["", "Δ, −H₂O"], "", "acid-coh", [0])
rx("benzoic-ammonia", "Benzoic acid + ammonia → benzamide", "§8.9.2 · p. 252", [st("benzoic", "ammonia"), st("ammonium-benzoate"), st("benzamide", "water")], ["", "Δ, −H₂O"], "", "acid-coh", [0])
rx("phthalimide", "Phthalic acid → phthalimide", "§8.9.2 · p. 253", [st("phthalic", (2, "ammonia")), st("ammonium-phthalate"), st("phthalamide", (2, "water")), st("phthalimide", "ammonia")],
   ["", "Δ, −2H₂O", "strong heating, −NH₃"], "", "acid-coh", [0])
rx("acid-reduction", "Reduction to primary alcohol", "§8.9.3 · p. 253", [st("ethanoic"), st("ethanol")], ["(i) LiAlH₄/ether or B₂H₆  (ii) H₃O⁺"],
   "Diborane does not easily reduce esters, nitro or halo groups; NaBH₄ does not reduce the carboxyl group.", "acid-cooh")
rx("decarboxylation", "Decarboxylation", "§8.9.3 · p. 253", [st("sodium-ethanoate", "naoh"), st("methane", "na2co3")], ["NaOH & CaO (soda lime 3:1), heat"],
   "R–COONa → R–H: one carbon is lost as CO₂ (Na₂CO₃). Kolbe electrolysis instead doubles the alkyl group.", "acid-cooh")
rx("hvz", "Hell–Volhard–Zelinsky reaction", "§8.9.4 · p. 253", [st("propanoic", "br2"), st("2-bromopropanoic", "hbr")], ["(i) X₂ / red phosphorus  (ii) H₂O"],
   "Acids with an α-hydrogen are halogenated at the α-position.", "acid-ring")
rx("ring-nitration", "Nitration of benzoic acid", "§8.9.4 · p. 254", [st("benzoic", "hno3"), st("3-nitrobenzoic", "water")], ["conc. HNO₃ + conc. H₂SO₄"],
   "–COOH is deactivating and meta-directing. Aromatic acids do not undergo Friedel–Crafts reactions.", "acid-ring")
rx("ring-bromination", "Bromination of benzoic acid", "§8.9.4 · p. 254", [st("benzoic", "br2"), st("3-bromobenzoic", "hbr")], ["Br₂ / FeBr₃"], "", "acid-ring")

GROUPS = {"prep-ald": "Preparing aldehydes", "prep-arom": "Aromatic aldehydes", "prep-ket": "Preparing ketones", "ex81": "Example 8.1", "in82": "Intext 8.2",
          "add": "Nucleophilic addition", "nz": "Table 8.2: >C=N–Z derivatives", "red": "Reduction", "ox": "Oxidation", "ex84": "Example 8.4",
          "aldol": "Aldol reactions", "cannizzaro": "Cannizzaro reaction", "ring": "Ring substitution", "in85": "Intext 8.5",
          "prep-acid": "Preparing carboxylic acids", "ex85": "Example 8.5", "in87": "Intext 8.7", "acid": "Acidity reactions",
          "acid-coh": "Cleavage of C–OH", "acid-cooh": "Reactions of –COOH", "acid-ring": "Substitution in the hydrocarbon part"}

# ------------------------------------------------------------------ mechanisms: atom-mapped SMILES per stage
MECH = {
 "nucleophilic": {"title": "Nucleophilic addition to the carbonyl group (Fig. 8.2)", "ref": "§8.4 · Fig. 8.2 · p. 236–237",
  "note": "Shown with ethanal and the cyanide ion: formation of a cyanohydrin.",
  "stages": [
   ("[CH3:1][CH:2]=[O:3].[C-:4]#[N:5].[H:6][C:7]#[N:8]", "Planar carbonyl, sp² carbon. CN⁻ approaches almost perpendicular to the plane."),
   ("[CH3:1][CH:2]([O-:3])[C:4]#[N:5].[H:6][C:7]#[N:8]", "Step 1 (slow): Nu⁻ bonds to carbon. Carbon becomes sp³: a tetrahedral alkoxide intermediate."),
   ("[CH3:1][CH:2]([O:3][H:6])[C:4]#[N:5].[C-:7]#[N:8]", "Step 2 (fast): the alkoxide takes H⁺ (from HCN). Addition product: a cyanohydrin; CN⁻ is regenerated."),
  ]},
 "acetal": {"title": "Hemiacetal and acetal formation", "ref": "§8.4 · p. 237", "note": "Ethanal + methanol with dry HCl.",
  "stages": [
   ("[CH3:1][CH:2]=[O:3].[CH3:4][O:5][H:6].[CH3:7][O:8][H:9]", "Aldehyde + two molecules of alcohol (dry HCl protonates C=O and makes carbon more electrophilic)."),
   ("[CH3:1][CH:2]([O:3][H:6])[O:5][CH3:4].[CH3:7][O:8][H:9]", "One alcohol adds: a hemiacetal (alkoxyalcohol)."),
   ("[CH3:1][CH:2]([O:8][CH3:7])[O:5][CH3:4].[H:6][O:3][H:9]", "A second alcohol replaces –OH, which leaves as water: an acetal (gem-dialkoxy compound)."),
  ]},
 "aldol": {"title": "Aldol condensation of ethanal (mechanism)", "ref": "§8.4 · p. 241", "note": "dil. NaOH; the α-hydrogen is acidic because the conjugate base is resonance-stabilised.",
  "stages": [
   ("[H:10][C:1]([H:11])([H:12])[CH:2]=[O:3].[CH3:4][CH:5]=[O:6].[O-:7][H:8]", "Two ethanal molecules and OH⁻. The α-hydrogens (on the CH₃ next to C=O) are acidic."),
   ("[C-:1]([H:11])([H:12])[CH:2]=[O:3].[CH3:4][CH:5]=[O:6].[H:10][O:7][H:8]", "OH⁻ removes an α-H: a resonance-stabilised carbanion (enolate)."),
   ("[CH3:4][CH:5]([O-:6])[C:1]([H:11])([H:12])[CH:2]=[O:3].[H:10][O:7][H:8]", "The carbanion attacks the carbonyl carbon of the second ethanal."),
   ("[CH3:4][CH:5]([O:6][H:10])[C:1]([H:11])([H:12])[CH:2]=[O:3].[O-:7][H:8]", "The alkoxide takes H⁺ from water: 3-hydroxybutanal (the aldol)."),
   ("[CH3:4][CH:5]=[C:1]([H:12])[CH:2]=[O:3].[H:10][O:6][H:11].[O-:7][H:8]", "On heating the aldol loses water: but-2-enal, an α,β-unsaturated aldehyde (aldol condensation product)."),
  ]},
 "cannizzaro": {"title": "Cannizzaro reaction (mechanism)", "ref": "§8.4 · p. 242", "note": "Methanal has no α-hydrogen. Conc. alkali.",
  "stages": [
   ("[H:12][CH:1]=[O:2].[CH2:3]=[O:4].[O-:5][H:6]", "Two methanal molecules (no α-H) and OH⁻."),
   ("[H:12][CH:1]([O-:2])[O:5][H:6].[CH2:3]=[O:4]", "OH⁻ adds to one carbonyl carbon."),
   ("[CH:1](=[O:2])[O:5][H:6].[H:12][CH2:3][O-:4]", "A hydride ion moves to the second methanal: one is oxidised, the other reduced."),
   ("[CH:1](=[O:2])[O-:5].[H:12][CH2:3][O:4][H:6]", "Proton exchange: formate ion + methanol (disproportionation)."),
  ]},
 "esterification": {"title": "Mechanism of esterification", "ref": "§8.9.2 · p. 252", "note": "Ethanoic acid + methanol with an acid catalyst (nucleophilic acyl substitution).",
  "stages": [
   ("[CH3:1][C:2](=[O:3])[O:4][H:5].[H+:6].[CH3:7][O:8][H:9]", "Carboxylic acid, H⁺ catalyst and the alcohol."),
   ("[CH3:1][C:2](=[O+:3][H:6])[O:4][H:5].[CH3:7][O:8][H:9]", "H⁺ protonates the carbonyl oxygen: the carbonyl carbon becomes more electrophilic."),
   ("[CH3:1][C:2]([O:3][H:6])([O:4][H:5])[O+:8]([H:9])[CH3:7]", "The alcohol oxygen attacks: a tetrahedral intermediate."),
   ("[CH3:1][C:2]([O:3][H:6])([O+:4]([H:5])[H:9])[O:8][CH3:7]", "Proton transfer turns –OH into –⁺OH₂, a good leaving group."),
   ("[CH3:1][C:2](=[O+:3][H:6])[O:8][CH3:7].[H:5][O:4][H:9]", "A neutral water molecule leaves: the protonated ester."),
   ("[CH3:1][C:2](=[O:3])[O:8][CH3:7].[H+:6].[H:5][O:4][H:9]", "Loss of H⁺ gives the ester and regenerates the catalyst."),
  ]},
}

# ------------------------------------------------------------------ hydrogen-bond complexes (mapped H and acceptor)
HB = {
 "dimer": {"title": "Carboxylic acid dimer (vapour / aprotic solvent)", "ref": "§8.8 · p. 249",
  "mols": ["C[C:1](=[O:2])[O:3][H:4]", "C[C:1](=[O:2])[O:3][H:4]"], "bonds": [(0, 4, 1, 2), (1, 4, 0, 2)],
  "note": "Two O–H···O=C hydrogen bonds hold two acid molecules together as a cyclic dimer. They are not fully broken even in the vapour, so acids boil higher than alcohols of similar mass."},
 "acid-water": {"title": "Hydrogen bonding of RCOOH with H₂O", "ref": "§8.8 · p. 249",
  "mols": ["C[C:1](=[O:2])[O:3][H:4]", "[O:1]([H:2])[H:3]", "[O:1]([H:2])[H:3]"], "bonds": [(0, 4, 1, 1), (2, 2, 0, 2)],
  "note": "The acid donates H to one water and accepts H from another. Acids up to four carbons mix with water; solubility falls as the hydrocarbon part grows."},
 "carbonyl-water": {"title": "Aldehydes and ketones hydrogen-bond with water", "ref": "§8.3 · p. 235",
  "mols": ["C[C:1](C)=[O:2]", "[O:1]([H:2])[H:3]", "C[C:1](C)=[O:2]"], "bonds": [(1, 2, 0, 2), (1, 3, 2, 2)],
  "note": "Carbonyl compounds cannot H-bond with each other (no O–H), only dipole–dipole forces: they boil above hydrocarbons and ethers but below alcohols. Lower members (methanal, ethanal, propanone) mix with water in all proportions because the C=O oxygen accepts H-bonds from water."},
}

# acidity series (pKa): book values marked
ACIDS = [
 ("CF₃COOH", "OC(=O)C(F)(F)F", 0.23, True), ("CCl₃COOH", "OC(=O)C(Cl)(Cl)Cl", 0.64, False), ("CHCl₂COOH", "OC(=O)C(Cl)Cl", 1.26, False),
 ("NO₂CH₂COOH", "OC(=O)C[N+](=O)[O-]", 1.68, False), ("NC–CH₂COOH", "OC(=O)CC#N", 2.47, False), ("FCH₂COOH", "OC(=O)CF", 2.59, False),
 ("ClCH₂COOH", "OC(=O)CCl", 2.87, False), ("BrCH₂COOH", "OC(=O)CBr", 2.90, False), ("4-Nitrobenzoic acid", "OC(=O)c1ccc([N+](=O)[O-])cc1", 3.41, True),
 ("HCOOH", "OC=O", 3.75, False), ("ClCH₂CH₂COOH", "OC(=O)CCCl", 4.0, False), ("C₆H₅COOH (benzoic)", "OC(=O)c1ccccc1", 4.19, True),
 ("C₆H₅CH₂COOH", "OC(=O)Cc1ccccc1", 4.31, False), ("4-Methoxybenzoic acid", "OC(=O)c1ccc(OC)cc1", 4.46, True),
 ("CH₃COOH", "OC(=O)C", 4.76, True), ("CH₃CH₂COOH", "OC(=O)CC", 4.88, False), ("Phenol", "Oc1ccccc1", 10.0, True), ("Ethanol", "OCC", 16.0, True),
]
RESONANCE = {
 "carboxylate": {"smiles": "CC(=O)[O-]", "title": "Carboxylate ion: two equivalent structures", "forms": [[3], [2]], "hybrid": {2: -0.5, 3: -0.5},
  "note": "The negative charge sits on the more electronegative oxygen in both structures and is shared equally by two oxygens: strong stabilisation."},
 "phenoxide": {"smiles": "[O-]c1ccccc1", "title": "Phenoxide ion: non-equivalent structures", "forms": [[0], [2], [4], [6]], "hybrid": {0: -0.55, 2: -0.15, 4: -0.15, 6: -0.15},
  "note": "Three of the structures put the charge on less electronegative carbon atoms, so the delocalisation helps less. Carboxylate is more stable, so carboxylic acids are more acidic than phenols."},
 "carboxyl": {"smiles": "CC(=O)O", "title": "Carboxyl group: why the carbon is less electrophilic", "forms": [[], [2, 1], [2, 3]], "hybrid": {2: -0.3, 3: 0.15, 1: 0.15},
  "note": "The –OH lone pair is delocalised onto C=O (C⁺ and ⁺OH form), so the carboxyl carbon is less electrophilic than a carbonyl carbon."},
 "enolate": {"smiles": "[CH2-]C=O", "title": "α-Hydrogen acidity: enolate resonance", "forms": [[0], [2]], "hybrid": {0: -0.4, 2: -0.6},
  "note": "After an α-H leaves, the negative charge is shared between the α-carbon and the oxygen. This stabilisation makes α-hydrogens acidic (aldol reactions)."},
 "benzaldehyde": {"smiles": "O=Cc1ccccc1", "title": "Benzaldehyde: resonance lowers C=O polarity (Example 8.3)", "forms": [[], [0, 1], [0, 5]], "hybrid": {0: -0.45, 1: 0.2, 3: 0.08, 5: 0.08, 7: 0.08},
  "note": "The ring pushes electrons into C=O, so the carbonyl carbon is less electrophilic: benzaldehyde is less reactive than propanal in nucleophilic addition."},
}

# ------------------------------------------------------------------ geometry helpers
def parse(smi):
    ps = Chem.SmilesParserParams(); ps.removeHs = False
    return Chem.MolFromSmiles(smi, ps)

def embed(smi, seed=7):
    m = Chem.MolFromSmiles(smi)
    if m is None:
        raise ValueError(f"bad SMILES {smi}")
    mh = Chem.AddHs(m)
    if mh.GetNumAtoms() == 1:
        AllChem.Compute2DCoords(mh); return mh
    p = AllChem.ETKDGv3(); p.randomSeed = seed
    cids = list(AllChem.EmbedMultipleConfs(mh, 8, p))
    if not cids:
        p.useRandomCoords = True; cids = list(AllChem.EmbedMultipleConfs(mh, 8, p))
    if not cids:
        raise RuntimeError(f"embed failed {smi}")
    energies = None
    try:
        if AllChem.MMFFHasAllMoleculeParams(mh): energies = [e for _, e in AllChem.MMFFOptimizeMoleculeConfs(mh, maxIters=800)]
        elif AllChem.UFFHasAllMoleculeParams(mh): energies = [e for _, e in AllChem.UFFOptimizeMoleculeConfs(mh, maxIters=800)]
    except Exception:
        energies = None
    def clearance(cid):  # smallest distance between atoms that are 3+ bonds apart
        X = mh.GetConformer(cid).GetPositions(); D = Chem.GetDistanceMatrix(mh)
        d = [np.linalg.norm(X[i] - X[j]) for i in range(len(X)) for j in range(i + 1, len(X)) if D[i, j] >= 3]
        return min(d) if d else 9
    best = min(cids, key=lambda c: energies[c]) if energies else max(cids, key=clearance)
    keep = Chem.Mol(mh, confId=best) if False else mh
    conf = Chem.Conformer(mh.GetConformer(best)); keep = Chem.Mol(mh); keep.RemoveAllConformers(); keep.AddConformer(conf, assignId=True)
    return keep

def coords(mh):
    c = mh.GetConformer()
    return np.array([[c.GetAtomPosition(i).x, c.GetAtomPosition(i).y, c.GetAtomPosition(i).z] for i in range(mh.GetNumAtoms())])

def spread_fragments(mh, X):
    """put disconnected fragments of one species side by side (ions of a salt etc.)"""
    frags = Chem.GetMolFrags(mh)
    if len(frags) < 2: return X
    X = X.copy(); x0 = None
    for f in sorted(frags, key=len, reverse=True):
        idx = list(f); P = X[idx] - X[idx].mean(0)
        if x0 is None: X[idx] = P; x0 = P[:, 0].max() + 1.6
        else: X[idx] = P + [x0 - P[:, 0].min(), 0, 0]; x0 = X[idx][:, 0].max() + 1.6
    return X

def orient(X):
    X = X - X.mean(0)
    if len(X) < 3:
        return X if len(X) < 2 or abs(X[0, 0] - X[1, 0]) >= 1e-6 or True else X
    _, _, Vt = np.linalg.svd(X, full_matrices=False)
    Y = X @ Vt.T
    if Y.shape[1] < 3: Y = np.hstack([Y, np.zeros((len(Y), 3 - Y.shape[1]))])
    return Y

def bonds_of(mh):
    m = Chem.Mol(mh)
    try: Chem.Kekulize(m, clearAromaticFlags=True)
    except Exception: pass
    out = []
    for b in m.GetBonds():
        t = b.GetBondType()
        o = 2 if t == Chem.BondType.DOUBLE else 3 if t == Chem.BondType.TRIPLE else 1
        out.append([b.GetBeginAtomIdx(), b.GetEndAtomIdx(), o])
    return out

FG = [("Carboxylic acid –COOH", "[CX3](=O)[OX2H1]"), ("Carboxylate ion –COO⁻", "[CX3](=O)[O-]"), ("Acid anhydride –CO–O–CO–", "[CX3](=O)O[CX3](=O)"),
      ("Ester –COOR", "[CX3](=O)[OX2][#6]"), ("Acyl chloride –COCl", "[CX3](=O)Cl"), ("Amide –CONH₂", "[CX3](=O)[NX3]"),
      ("Aldehyde –CHO", "[CX3H1](=O)"), ("Aldehyde –CHO", "[CH2]=O"), ("Ketone >C=O", "[#6][CX3](=O)[#6]")]
def groups(smi):
    m = Chem.MolFromSmiles(smi); out = []
    for name, sma in FG:
        if m.HasSubstructMatch(Chem.MolFromSmarts(sma)) and name not in out:
            if name.startswith("Ester") and any(o.startswith("Acid anhydride") for o in out): continue
            out.append(name)
    return out

def mol_entry(smi, name):
    mh = embed(smi)
    X = orient(spread_fragments(mh, coords(mh)))
    atoms = [[a.GetSymbol(), *map(lambda v: round(float(v), 3), X[i]), a.GetFormalCharge()] for i, a in enumerate(mh.GetAtoms())]
    return {"name": name, "smiles": smi, "formula": Chem.rdMolDescriptors.CalcMolFormula(mh), "fg": groups(smi), "atoms": atoms, "bonds": bonds_of(mh)}

def kabsch(P, Q):
    """R, t with R @ p + t ≈ q"""
    pc, qc = P.mean(0), Q.mean(0)
    H = (P - pc).T @ (Q - qc)
    U, _, Vt = np.linalg.svd(H)
    d = np.sign(np.linalg.det(Vt.T @ U.T))
    D = np.diag([1, 1, d])
    Rm = Vt.T @ D @ U.T
    return Rm, qc - Rm @ pc

# ------------------------------------------------------------------ mechanism builder
def stage_atoms(smi, seed=7):
    """embed each fragment; return list of fragments: dict(ids, els, X, bonds, charges)"""
    m = parse(smi)
    frags = []
    for fm in Chem.GetMolFrags(m, asMols=True, sanitizeFrags=True):
        mh = Chem.AddHs(fm)
        p = AllChem.ETKDGv3(); p.randomSeed = seed
        if mh.GetNumAtoms() == 1:
            X = np.zeros((1, 3))
        else:
            if AllChem.EmbedMolecule(mh, p) != 0:
                p.useRandomCoords = True; AllChem.EmbedMolecule(mh, p)
            try:
                if AllChem.MMFFHasAllMoleculeParams(mh): AllChem.MMFFOptimizeMolecule(mh, maxIters=500)
                else: AllChem.UFFOptimizeMolecule(mh, maxIters=500)
            except Exception:
                pass
            X = coords(mh)
        ids, parents = [], []
        for a in mh.GetAtoms():
            mp = a.GetAtomMapNum()
            if mp: ids.append(str(mp)); parents.append(None)
            else:
                nb = a.GetNeighbors()
                par = str(nb[0].GetAtomMapNum()) if nb and nb[0].GetAtomMapNum() else None
                ids.append(None); parents.append(par)
        # unmapped H: name by parent
        cnt = {}
        for i, a in enumerate(mh.GetAtoms()):
            if ids[i] is None:
                k = parents[i] or "x"; cnt[k] = cnt.get(k, 0) + 1
                ids[i] = f"{k}h{cnt[k]}"
        frags.append({"ids": ids, "parents": parents, "els": [a.GetSymbol() for a in mh.GetAtoms()], "X": X,
                      "bonds": bonds_of(mh), "charges": [a.GetFormalCharge() for a in mh.GetAtoms()]})
    return frags

def place_stage(frags, ref):
    """align fragments onto ref positions (dict id->xyz), then push them apart"""
    placed = []
    for f in frags:
        shared = [i for i, k in enumerate(f["ids"]) if k in ref]
        X = f["X"]
        if len(shared) >= 3:
            Rm, t = kabsch(X[shared], np.array([ref[f["ids"][i]] for i in shared]))
            X = X @ Rm.T + t
        elif len(shared) >= 1:
            X = X - X[shared].mean(0) + np.array([ref[f["ids"][i]] for i in shared]).mean(0)
        else:
            X = X - X.mean(0) + np.array([8.0, 0, 0])
        placed.append(X)
    # de-overlap: keep separate fragments at least 2.4 Å apart (atoms), push smaller ones
    for _ in range(60):
        moved = False
        for a in range(len(placed)):
            for b in range(a + 1, len(placed)):
                D = np.linalg.norm(placed[a][:, None] - placed[b][None], axis=2)
                dmin = D.min()
                if dmin < 2.4:
                    ca, cb = placed[a].mean(0), placed[b].mean(0)
                    v = cb - ca
                    if np.linalg.norm(v) < 1e-3: v = np.array([1.0, 0.3, 0.2])
                    v = v / np.linalg.norm(v)
                    small = b if len(placed[b]) <= len(placed[a]) else a
                    placed[small] += v * (2.6 - dmin + 0.05) * (1 if small == b else -1)
                    moved = True
        if not moved: break
    for f, X in zip(frags, placed): f["X"] = X
    return frags

def rename_h(frags, ref):
    """match unmapped H ids to the nearest H of the same parent in the reference stage"""
    for f in frags:
        groups = {}
        for i, k in enumerate(f["ids"]):
            if f["parents"][i] is not None and "h" in k: groups.setdefault(f["parents"][i], []).append(i)
        for par, idxs in groups.items():
            cands = [k for k in ref if k.startswith(f"{par}h")]
            used = set()
            for i in sorted(idxs, key=lambda i: min([np.linalg.norm(f["X"][i] - ref[k]) for k in cands] or [0])):
                best = min((k for k in cands if k not in used), key=lambda k: np.linalg.norm(f["X"][i] - ref[k]), default=None)
                if best is not None: f["ids"][i] = best; used.add(best)

def build_mech(spec):
    stages = [stage_atoms(s) for s, _ in spec["stages"]]
    # anchor = stage with the fewest fragments (most bonded), first such
    anchor = min(range(len(stages)), key=lambda k: (len(stages[k]), k))
    def as_ref(frags): return {k: f["X"][i] for f in frags for i, k in enumerate(f["ids"])}
    stages[anchor] = place_stage(stages[anchor], {})
    if len(stages[anchor]) > 1:  # spread fragments of the anchor
        x0 = 0
        for f in stages[anchor]:
            f["X"] = f["X"] - f["X"].mean(0) + [x0, 0, 0]; x0 += np.ptp(f["X"][:, 0]) + 3
    for k in list(range(anchor + 1, len(stages))) + list(range(anchor - 1, -1, -1)):
        ref = as_ref(stages[k - 1] if k > anchor else stages[k + 1])
        place_stage(stages[k], ref); rename_h(stages[k], ref); place_stage(stages[k], ref)
    # center everything on the anchor centroid and orient by the anchor
    A = np.vstack([f["X"] for f in stages[anchor]]); c = A.mean(0)
    _, _, Vt = np.linalg.svd(A - c, full_matrices=False)
    els, out = {}, []
    for k, frags in enumerate(stages):
        pos, bonds, charges = {}, [], {}
        for f in frags:
            Y = (f["X"] - c) @ Vt.T
            for i, idn in enumerate(f["ids"]):
                pos[idn] = [round(float(v), 3) for v in Y[i]]; els[idn] = f["els"][i]
                if f["charges"][i]: charges[idn] = f["charges"][i]
            for a, b, o in f["bonds"]: bonds.append([f["ids"][a], f["ids"][b], o])
        out.append({"caption": spec["stages"][k][1], "pos": pos, "bonds": bonds, "charges": charges})
    return {"title": spec["title"], "ref": spec["ref"], "note": spec["note"], "els": els, "stages": out}

# ------------------------------------------------------------------ H-bond complexes
def build_hb(spec):
    mols = []
    for smi in spec["mols"]:
        m = parse(smi); mh = Chem.AddHs(m)
        p = AllChem.ETKDGv3(); p.randomSeed = 7
        if mh.GetNumAtoms() > 1: AllChem.EmbedMolecule(mh, p); AllChem.MMFFOptimizeMolecule(mh)
        X = coords(mh); X = X - X.mean(0)
        mp = {a.GetAtomMapNum(): a.GetIdx() for a in mh.GetAtoms() if a.GetAtomMapNum()}
        mols.append((mh, X, mp))
    # donor heavy atom for each H
    def donor(mh, i): return mh.GetAtomWithIdx(i).GetNeighbors()[0].GetIdx()
    pairs = [(a, mols[a][2][h], b, mols[b][2][o]) for a, h, b, o in spec["bonds"]]
    n = len(mols)
    def place(params):
        out = [mols[0][1]]
        for j in range(1, n):
            r = Rotation.from_rotvec(params[(j - 1) * 6:(j - 1) * 6 + 3]); t = params[(j - 1) * 6 + 3:(j - 1) * 6 + 6]
            out.append(r.apply(mols[j][1]) + t)
        return out
    def f(params):
        P = place(params); e = 0.0
        for a, h, b, o in pairs:
            d = np.linalg.norm(P[a][h] - P[b][o]); e += 20 * (d - 1.8) ** 2
            D = np.linalg.norm(P[a][donor(mols[a][0], h)] - P[b][o]); e += 10 * (D - 2.78) ** 2
        for a in range(n):
            for b in range(a + 1, n):
                Dm = np.linalg.norm(P[a][:, None] - P[b][None], axis=2)
                lim = np.where((np.array([x.GetSymbol() == "H" for x in mols[a][0].GetAtoms()])[:, None]) |
                               (np.array([x.GetSymbol() == "H" for x in mols[b][0].GetAtoms()])[None]), 2.1, 2.9)
                for (pa, ph, pb, po) in pairs:
                    if pa == a and pb == b: lim[ph, po] = 0; lim[donor(mols[a][0], ph), po] = 0
                    if pa == b and pb == a: lim[po, ph] = 0; lim[po, donor(mols[b][0], ph)] = 0
                e += 5 * np.sum(np.clip(lim - Dm, 0, None) ** 2)
        return e
    rng = np.random.default_rng(3); best = None
    for _ in range(40):
        x0 = np.concatenate([np.concatenate([rng.normal(size=3), rng.normal(scale=4, size=3)]) for _ in range(n - 1)])
        r = minimize(f, x0, method="L-BFGS-B", options={"maxiter": 3000})
        if best is None or r.fun < best.fun: best = r
    P = place(best.x)
    A = np.vstack(P); c = A.mean(0); _, _, Vt = np.linalg.svd(A - c, full_matrices=False)
    out = []
    for (mh, _, mp), X in zip(mols, P):
        Y = (X - c) @ Vt.T
        out.append({"atoms": [[a.GetSymbol(), *[round(float(v), 3) for v in Y[i]], a.GetFormalCharge()] for i, a in enumerate(mh.GetAtoms())], "bonds": bonds_of(mh)})
    hb = [[a, mols[a][2][h], b, mols[b][2][o]] for a, h, b, o in spec["bonds"]]
    lens = [round(float(np.linalg.norm(np.array(out[a]["atoms"][h][1:4]) - np.array(out[b]["atoms"][o][1:4]))), 2) for a, h, b, o in hb]
    return {"title": spec["title"], "ref": spec["ref"], "note": spec["note"], "mols": out, "hbonds": hb, "lengths": lens, "fit": round(float(best.fun), 3)}

def main():
    mols = {}
    used = set(M)
    for r in R.values():
        for s in r["stages"]:
            for sp in s:
                if sp["mol"] not in M: sys.exit(f"missing molecule {sp['mol']} in {r['title']}")
    for k, (smi, name) in M.items():
        try: mols[k] = mol_entry(smi, name)
        except Exception as e: sys.exit(f"{k}: {e}")
    mech = {k: build_mech(v) for k, v in MECH.items()}
    hb = {k: build_hb(v) for k, v in HB.items()}
    acids = [{"name": n, "pka": p, "book": b, **mol_entry(s, n)} for n, s, p, b in ACIDS]
    res = {k: {**{kk: vv for kk, vv in v.items() if kk not in ("smiles", "hybrid")}, "hybrid": {str(a): q for a, q in v["hybrid"].items()}, **mol_entry(v["smiles"], v["title"])} for k, v in RESONANCE.items()}
    for k, v in res.items(): v["title"] = RESONANCE[k]["title"]
    data = {"molecules": mols, "reactions": R, "groups": GROUPS, "mechanisms": mech, "hbond": hb, "acids": acids, "resonance": res}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(mols)} molecules, {len(R)} reactions, {len(mech)} mechanisms, {len(hb)} H-bond scenes → {OUT} ({OUT.stat().st_size // 1024} KB)")
    for k, v in hb.items(): print("  hbond", k, "H···O lengths", v["lengths"], "fit", v["fit"])

if __name__ == "__main__":
    main()
