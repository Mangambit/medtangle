/**
 * lib/known-interactions.ts
 *
 * A small curated ground-truth set of well-established, textbook drug–drug
 * interactions that occur among MedTangle's demo drug set — the kind taught in
 * pharmacology and flagged by clinical references. It exists for ONE purpose:
 * to let MedTangle validate itself. lib/validation.ts checks how many of these
 * MedTangle independently flags as signals — with NO interaction rules built
 * in, purely from FAERS co-reporting — as an honest "does it actually work?"
 * measure (recall against known medicine).
 *
 * Each `reaction` is the hallmark serious MedDRA Preferred Term for that
 * interaction, in openFDA's stored UPPERCASE form (must match SERIOUS_REACTIONS
 * and the reactions stored in signals.json). Drug names are lowercase generics
 * matching the drug allowlist / signals.json. `mechanism` is a short, plain
 * clinical note (educational, not advice).
 *
 * This is a DELIBERATELY conservative, defensible list — every entry is a
 * broadly-recognised interaction, not a borderline case — so the recall number
 * is meaningful and honest, misses included.
 */

export interface KnownInteraction {
  drugA: string;
  drugB: string;
  /** Hallmark serious reaction, exact MedDRA PT (uppercase). */
  reaction: string;
  /** Short, plain clinical note on why the pair interacts. */
  mechanism: string;
}

export const KNOWN_INTERACTIONS: KnownInteraction[] = [
  {
    drugA: "warfarin",
    drugB: "fluconazole",
    reaction: "INTERNATIONAL NORMALISED RATIO INCREASED",
    mechanism:
      "Fluconazole inhibits warfarin's metabolism (CYP2C9), amplifying its blood-thinning effect and bleeding risk.",
  },
  {
    drugA: "warfarin",
    drugB: "clarithromycin",
    reaction: "INTERNATIONAL NORMALISED RATIO INCREASED",
    mechanism:
      "Clarithromycin inhibits warfarin metabolism, raising the INR and the risk of bleeding.",
  },
  {
    drugA: "warfarin",
    drugB: "aspirin",
    reaction: "GASTROINTESTINAL HAEMORRHAGE",
    mechanism:
      "Two agents that impair clotting — additive risk of gastrointestinal bleeding.",
  },
  {
    drugA: "warfarin",
    drugB: "ibuprofen",
    reaction: "GASTROINTESTINAL HAEMORRHAGE",
    mechanism:
      "An NSAID plus an anticoagulant — additive gastrointestinal bleeding risk.",
  },
  {
    drugA: "apixaban",
    drugB: "fluconazole",
    reaction: "HAEMORRHAGE",
    mechanism:
      "Fluconazole (CYP3A4/P-gp inhibition) raises apixaban levels and bleeding risk.",
  },
  {
    drugA: "simvastatin",
    drugB: "gemfibrozil",
    reaction: "RHABDOMYOLYSIS",
    mechanism:
      "The classic statin–fibrate combination — a well-known driver of severe muscle breakdown.",
  },
  {
    drugA: "simvastatin",
    drugB: "amiodarone",
    reaction: "RHABDOMYOLYSIS",
    mechanism:
      "Amiodarone inhibits simvastatin's metabolism (CYP3A4); the FDA warns to limit the simvastatin dose.",
  },
  {
    drugA: "simvastatin",
    drugB: "clarithromycin",
    reaction: "RHABDOMYOLYSIS",
    mechanism:
      "Clarithromycin (a strong CYP3A4 inhibitor) sharply raises simvastatin levels — the combination is contraindicated.",
  },
  {
    drugA: "linezolid",
    drugB: "sertraline",
    reaction: "SEROTONIN SYNDROME",
    mechanism:
      "Linezolid acts like an MAO inhibitor; combined with an SSRI it can trigger serotonin syndrome.",
  },
  {
    drugA: "tramadol",
    drugB: "sertraline",
    reaction: "SEROTONIN SYNDROME",
    mechanism:
      "Two serotonin-raising drugs together can trigger serotonin syndrome.",
  },
  {
    drugA: "amiodarone",
    drugB: "ondansetron",
    reaction: "ELECTROCARDIOGRAM QT PROLONGED",
    mechanism:
      "Two QT-prolonging drugs — additive risk of a dangerous heart rhythm.",
  },
  {
    drugA: "lisinopril",
    drugB: "spironolactone",
    reaction: "HYPERKALAEMIA",
    mechanism:
      "An ACE inhibitor plus a potassium-sparing diuretic — a classic cause of high blood potassium.",
  },
  {
    drugA: "lisinopril",
    drugB: "trimethoprim",
    reaction: "HYPERKALAEMIA",
    mechanism:
      "Trimethoprim has a potassium-sparing effect; with an ACE inhibitor it can raise potassium dangerously.",
  },
  {
    drugA: "spironolactone",
    drugB: "trimethoprim",
    reaction: "HYPERKALAEMIA",
    mechanism: "Two potassium-raising drugs combined can push potassium too high.",
  },
  {
    drugA: "methotrexate",
    drugB: "trimethoprim",
    reaction: "PANCYTOPENIA",
    mechanism:
      "Both are antifolates; together they can suppress the bone marrow and drop all blood-cell counts.",
  },
  {
    drugA: "digoxin",
    drugB: "amiodarone",
    reaction: "BRADYCARDIA",
    mechanism:
      "Amiodarone raises digoxin levels, risking digoxin toxicity — a dangerously slow heart rate and arrhythmias.",
  },
];
