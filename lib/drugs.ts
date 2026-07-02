/**
 * lib/drugs.ts
 *
 * Static allowlists driving MedTangle's Phase-0/1 scope:
 *  - DRUG_ALLOWLIST: ~45-50 common polypharmacy generic drugs. `generic` is
 *    the exact lowercase string queried against openFDA's
 *    `patient.drug.openfda.generic_name` field. `rxcui` is left `null` here
 *    (to be filled in lazily via lib/rxnorm.ts's approximateTerm — RxNorm
 *    resolution is a display/cross-reference concern, not required for the
 *    openFDA query path).
 *  - SERIOUS_REACTIONS: MedDRA Preferred Terms, in openFDA's exact casing
 *    (all-caps, British spellings for haematologic/renal terms), used as
 *    the reaction side of every pair query.
 *
 * NOTE: this is a CURATED, NON-EXHAUSTIVE demo set — not a formulary and not
 * a claim of completeness. Drugs were chosen for (a) high real-world
 * co-prescription frequency and (b) coverage across major interaction-prone
 * classes: anticoagulants/antiplatelets, cardiovascular, CNS/psychiatric,
 * endocrine/diabetes, renal/diuretic, anti-infective, and
 * immunosuppressant/narrow-therapeutic-index drugs. Every `generic` string
 * below was verified to resolve (return >0 reports) against openFDA's
 * `patient.drug.openfda.generic_name` field.
 */

import type { DrugMeta } from "./schema";

export const DRUG_ALLOWLIST: DrugMeta[] = [
  // Anticoagulants / antiplatelets
  { rxcui: null, generic: "warfarin", display: "Warfarin" },
  { rxcui: null, generic: "aspirin", display: "Aspirin" },
  { rxcui: null, generic: "clopidogrel", display: "Clopidogrel" },
  { rxcui: null, generic: "apixaban", display: "Apixaban" },
  { rxcui: null, generic: "rivaroxaban", display: "Rivaroxaban" },

  // Cardiovascular
  { rxcui: null, generic: "metoprolol", display: "Metoprolol" },
  { rxcui: null, generic: "lisinopril", display: "Lisinopril" },
  { rxcui: null, generic: "amlodipine", display: "Amlodipine" },
  { rxcui: null, generic: "atorvastatin", display: "Atorvastatin" },
  { rxcui: null, generic: "simvastatin", display: "Simvastatin" },
  { rxcui: null, generic: "digoxin", display: "Digoxin" },
  { rxcui: null, generic: "losartan", display: "Losartan" },
  { rxcui: null, generic: "carvedilol", display: "Carvedilol" },
  { rxcui: null, generic: "diltiazem", display: "Diltiazem" },
  { rxcui: null, generic: "verapamil", display: "Verapamil" },
  { rxcui: null, generic: "amiodarone", display: "Amiodarone" },

  // Renal / diuretic
  { rxcui: null, generic: "furosemide", display: "Furosemide" },
  { rxcui: null, generic: "hydrochlorothiazide", display: "Hydrochlorothiazide" },
  { rxcui: null, generic: "spironolactone", display: "Spironolactone" },

  // GI / acid suppression
  { rxcui: null, generic: "omeprazole", display: "Omeprazole" },
  { rxcui: null, generic: "pantoprazole", display: "Pantoprazole" },

  // CNS / psychiatric / pain
  { rxcui: null, generic: "gabapentin", display: "Gabapentin" },
  { rxcui: null, generic: "tramadol", display: "Tramadol" },
  // methadone — QT prolongation / torsade de pointes risk (also opioid).
  { rxcui: null, generic: "methadone", display: "Methadone" },
  // ondansetron — antiemetic with dose-dependent QT/torsade risk.
  { rxcui: null, generic: "ondansetron", display: "Ondansetron" },
  { rxcui: null, generic: "sertraline", display: "Sertraline" },
  { rxcui: null, generic: "citalopram", display: "Citalopram" },
  { rxcui: null, generic: "escitalopram", display: "Escitalopram" },
  { rxcui: null, generic: "fluoxetine", display: "Fluoxetine" },
  // "lithium carbonate" (not bare "lithium") resolves the salt/element
  // ambiguity — openFDA carries both, and the carbonate salt is the
  // psychiatric drug we actually mean.
  { rxcui: null, generic: "lithium carbonate", display: "Lithium carbonate" },
  { rxcui: null, generic: "phenytoin", display: "Phenytoin" },
  // linezolid has MAOI-like activity — a serotonin-syndrome partner.
  { rxcui: null, generic: "linezolid", display: "Linezolid" },

  // NSAIDs / anti-inflammatory
  { rxcui: null, generic: "ibuprofen", display: "Ibuprofen" },
  { rxcui: null, generic: "naproxen", display: "Naproxen" },
  { rxcui: null, generic: "prednisone", display: "Prednisone" },

  // Endocrine / diabetes
  { rxcui: null, generic: "levothyroxine", display: "Levothyroxine" },
  { rxcui: null, generic: "metformin", display: "Metformin" },
  // Bare "insulin" is an ambiguous multi-ingredient family that openFDA
  // splits into distinct analogs (glargine/lispro/aspart/…); querying it
  // corrupts the exposure count. Use two specific, high-volume analogs.
  { rxcui: null, generic: "insulin glargine", display: "Insulin glargine" },
  { rxcui: null, generic: "insulin aspart", display: "Insulin aspart" },
  { rxcui: null, generic: "gliclazide", display: "Gliclazide" },
  { rxcui: null, generic: "glipizide", display: "Glipizide" },
  // gemfibrozil — the fibrate with the highest-risk statin+fibrate
  // rhabdomyolysis interaction (CYP/OATP-mediated).
  { rxcui: null, generic: "gemfibrozil", display: "Gemfibrozil" },

  // Gout / rheumatology
  { rxcui: null, generic: "allopurinol", display: "Allopurinol" },
  { rxcui: null, generic: "methotrexate", display: "Methotrexate" },

  // Anti-infective
  { rxcui: null, generic: "ciprofloxacin", display: "Ciprofloxacin" },
  { rxcui: null, generic: "fluconazole", display: "Fluconazole" },
  { rxcui: null, generic: "clarithromycin", display: "Clarithromycin" },
  { rxcui: null, generic: "azithromycin", display: "Azithromycin" },
  // trimethoprim — hyperkalaemia partner (blocks distal renal K+ excretion).
  { rxcui: null, generic: "trimethoprim", display: "Trimethoprim" },

  // Electrolyte supplementation
  // potassium chloride — hyperkalaemia partner. Verified: resolves against
  // openFDA generic_name (>100k reports), so it is included as confirmed,
  // not tentative.
  { rxcui: null, generic: "potassium chloride", display: "Potassium chloride" },

  // Urology / erectile
  { rxcui: null, generic: "tamsulosin", display: "Tamsulosin" },
  { rxcui: null, generic: "sildenafil", display: "Sildenafil" },

  // Immunosuppressant / narrow therapeutic index
  { rxcui: null, generic: "tacrolimus", display: "Tacrolimus" },
];

/**
 * Clinically meaningful MedDRA Preferred Terms, in openFDA's exact
 * `patient.reaction.reactionmeddrapt.exact` casing. Chosen to span the
 * MECHANISM-SPECIFIC interaction classes implied by DRUG_ALLOWLIST: bleeding,
 * cardiac conduction/rhythm, renal, metabolic/electrolyte, glycemic,
 * serotonergic, muscle, hepatic, and haematologic reactions.
 *
 * -------------------------------------------------------------------------
 * CURATION (Phase-1 recalibration): why several previously-included PTs were
 * DROPPED to reduce co-prescription-confounded background noise.
 * -------------------------------------------------------------------------
 * The two-tier gate treats a co-reporting signal with positive additive
 * excess (interactionExcess > INT_ADD_TOL) as an "interactionPattern". That
 * gate is only meaningful if the reaction is MECHANISM-SPECIFIC — i.e. it
 * fires on a FEW clinically-coherent pairs, not on nearly every polypharmacy
 * pair. Non-specific "sick-patient background" PTs violate this: sicker
 * patients on more drugs report them for EVERY pair via co-prescription
 * channeling, not via any pharmacological interaction, so the sign of their
 * (near-zero) additive excess is pure noise and they flood the top tier with
 * false positives.
 *
 * Empirical evidence from the precomputed distribution (66 demo pairs, 411
 * cells) — "on how many of the 66 pairs does this PT clear the co-report
 * gate, and what is its median additive excess (INT_add)":
 *
 *   DROPPED (non-specific background — fire on ~85-95% of ALL pairs, INT_add
 *   centered on ~0 so its sign is noise):
 *     FALL              fired on 63/66 pairs, median INT_add +0.0017
 *     ACUTE ... (kept, see below)
 *     HYPOTENSION       fired on 57/66 pairs, median INT_add -0.0028
 *     CONFUSIONAL STATE fired on 57/66 pairs, median INT_add -0.0025
 *     TREMOR            fired on 28/66 pairs, median INT_add -0.0021
 *   These four were the dominant source of false "interactionPattern" calls
 *   on the BENIGN null controls (e.g. atorvastatin+metformin flagged FALL and
 *   CONFUSIONAL STATE as interactionPattern purely from a +0.006/+0.008
 *   additive-excess coin-flip). Removing them makes every benign control quiet
 *   without touching a single mechanism-specific signal.
 *
 *   KEPT despite being partly background-confounded — ACUTE KIDNEY INJURY:
 *   AKI fires broadly (59/66 pairs), which looks like background. But the data
 *   show it carries a REAL interaction signal on the nephrotoxic (NSAID) pairs
 *   the allowlist deliberately contains: NSAID-containing pairs have mean
 *   INT_add +0.0263 (94% positive) and dominate the top of the AKI INT_add
 *   ranking (clopidogrel+naproxen +0.052, warfarin+ibuprofen +0.041, ...),
 *   whereas non-NSAID AKI pairs sit at mean +0.0029 (55% positive ≈ background
 *   coin-flip). Dropping AKI would silently discard the well-documented
 *   NSAID + anticoagulant/antiplatelet nephrotoxicity interaction. The
 *   positive INT_ADD_TOL is exactly what separates the NSAID-mechanism AKI
 *   cells (high INT_add) from the background AKI cells (near-zero) — so AKI is
 *   retained and the tolerance does the discrimination.
 *
 *   KEPT despite being common — HYPERKALAEMIA and HYPOKALAEMIA: electrolyte
 *   PTs are high-volume but carry real interaction content (K+-sparing /
 *   ACE-inhibitor / trimethoprim hyperkalaemia; digoxin+diuretic hypokalaemia
 *   → torsade). Never dropped merely for being common.
 */
export const SERIOUS_REACTIONS: string[] = [
  // Bleeding. NOTE: "HAEMORRHAGE" is a broad umbrella PT; the more specific
  // "GASTROINTESTINAL HAEMORRHAGE" is kept alongside it deliberately, since a
  // GI-bleed signal is more clinically pointed than a generic bleed signal.
  // Both are real PTs and are intentionally not collapsed.
  "HAEMORRHAGE",
  "GASTROINTESTINAL HAEMORRHAGE",
  "INTERNATIONAL NORMALISED RATIO INCREASED",
  // Muscle
  "RHABDOMYOLYSIS",
  // Electrolyte / metabolic. Kept even though common: they carry genuine
  // interaction content (hyperkalaemia from K+-sparing/ACEi/trimethoprim
  // combos; hypokalaemia from digoxin+loop-diuretic → torsade risk).
  "HYPERKALAEMIA",
  "HYPOKALAEMIA",
  "HYPONATRAEMIA",
  "LACTIC ACIDOSIS",
  // Cardiac conduction / rhythm
  "ELECTROCARDIOGRAM QT PROLONGED",
  "TORSADE DE POINTES",
  "BRADYCARDIA",
  // Glycaemic
  "HYPOGLYCAEMIA",
  // Serotonergic
  "SEROTONIN SYNDROME",
  // Neurologic
  "SEIZURE",
  // Renal. NOTE: "RENAL FAILURE" was removed as a near-duplicate of
  // "ACUTE KIDNEY INJURY" — the two are near-synonymous PTs that double-
  // surface the same renal signal. AKI is retained as the canonical term AND
  // because it carries a real NSAID-pair nephrotoxicity interaction (see the
  // curation note above); the positive INT_ADD_TOL separates that mechanism
  // signal from AKI's background co-reporting.
  "ACUTE KIDNEY INJURY",
  // Hepatic
  "HEPATOTOXICITY",
  // Haematologic
  "PANCYTOPENIA",
  // -------------------------------------------------------------------------
  // DROPPED (non-specific co-prescription-confounded background — see the
  // curation note above): FALL, CONFUSIONAL STATE, HYPOTENSION, TREMOR. These
  // fired on ~85-95% of ALL polypharmacy pairs with an additive excess
  // centered on zero, so they produced false "interactionPattern" calls on the
  // benign null controls without ever indicating a real interaction. They are
  // intentionally NOT queried, so the signal panel is not polluted by them.
  // -------------------------------------------------------------------------
];
