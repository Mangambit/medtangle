/**
 * lib/reaction-glossary.ts
 *
 * Plain-language explanations of the serious MedDRA reaction terms MedTangle
 * surfaces, so a non-technical reader (a patient or caregiver, not just a
 * clinician) can understand what "torsade de pointes" or "rhabdomyolysis"
 * actually means. Each entry is DESCRIPTIVE ONLY — what the condition is and
 * what it can feel like — never advice on what to do about it. Educational,
 * not medical advice.
 *
 * Keyed by the openFDA / MedDRA Preferred Term in its stored UPPERCASE form;
 * `explainReaction` looks up case-insensitively and returns a safe generic
 * fallback for any term not listed, so the UI can always show *something*.
 */

export interface ReactionExplanation {
  /** A short, plain-English name a non-clinician instantly recognizes. */
  plain: string;
  /** One or two plain sentences: what the condition is + what it can feel like. */
  meaning: string;
}

const GLOSSARY: Record<string, ReactionExplanation> = {
  HAEMORRHAGE: {
    plain: "Bleeding",
    meaning:
      "Bleeding, which can range from minor to serious. Blood-thinning medicines make bleeding more likely and harder to stop.",
  },
  "GASTROINTESTINAL HAEMORRHAGE": {
    plain: "Bleeding in the gut",
    meaning:
      "Bleeding in the stomach or intestines. It can show up as black or bloody stools or vomiting blood, and can be serious.",
  },
  "INTERNATIONAL NORMALISED RATIO INCREASED": {
    plain: "Blood clotting too slowly",
    meaning:
      "A blood test (the INR) showing the blood is clotting more slowly than intended — usually a sign a blood thinner like warfarin is acting too strongly, which raises bleeding risk.",
  },
  RHABDOMYOLYSIS: {
    plain: "Severe muscle breakdown",
    meaning:
      "Serious muscle damage where muscle tissue breaks down and leaks into the blood, which can harm the kidneys. Often felt as severe muscle pain, weakness, or dark-coloured urine.",
  },
  HYPERKALAEMIA: {
    plain: "Too much potassium in the blood",
    meaning:
      "A high blood-potassium level. Severe cases can disturb the heart's rhythm and be dangerous.",
  },
  HYPOKALAEMIA: {
    plain: "Too little potassium in the blood",
    meaning:
      "A low blood-potassium level, which can cause muscle weakness and, if severe, abnormal heart rhythms.",
  },
  HYPONATRAEMIA: {
    plain: "Too little sodium (salt) in the blood",
    meaning:
      "A low blood-sodium level. It can cause confusion and headaches, and in severe cases seizures.",
  },
  "LACTIC ACIDOSIS": {
    plain: "Acid build-up in the blood",
    meaning:
      "A rare but serious build-up of lactic acid in the body, sometimes linked to the diabetes drug metformin. Signs can include deep or rapid breathing, weakness, and stomach pain.",
  },
  "ELECTROCARDIOGRAM QT PROLONGED": {
    plain: "A change in the heart's electrical timing",
    meaning:
      "The heart takes longer than normal to reset electrically between beats (seen on an ECG as a long 'QT'). It raises the risk of a dangerous rhythm called torsade de pointes.",
  },
  "TORSADE DE POINTES": {
    plain: "A dangerous fast heart rhythm",
    meaning:
      "A specific, dangerous fast heart rhythm that can cause fainting and, rarely, sudden cardiac arrest. Some drug combinations that affect the heart's electrical timing make it more likely.",
  },
  BRADYCARDIA: {
    plain: "A slow heart rate",
    meaning:
      "An unusually slow heart rate. Mild cases may cause no symptoms; more severe ones can cause dizziness, tiredness, or fainting.",
  },
  HYPOGLYCAEMIA: {
    plain: "Low blood sugar",
    meaning:
      "Blood sugar dropping too low, which can cause shakiness, sweating, and confusion, and if severe, loss of consciousness. Diabetes medicines can cause it.",
  },
  "SEROTONIN SYNDROME": {
    plain: "Too much serotonin activity",
    meaning:
      "A reaction from too much serotonin in the body, usually when two serotonin-raising drugs are combined. Signs include agitation, a fast heart rate, sweating, and tremor, and in severe cases a high fever.",
  },
  SEIZURE: {
    plain: "A seizure (fit)",
    meaning:
      "A sudden burst of abnormal electrical activity in the brain, which can cause convulsions or a loss of awareness.",
  },
  "ACUTE KIDNEY INJURY": {
    plain: "A sudden drop in kidney function",
    meaning:
      "A sudden decline in how well the kidneys filter the blood. It is often reversible if caught early but can be serious. Some drug combinations put extra strain on the kidneys.",
  },
  HEPATOTOXICITY: {
    plain: "Liver damage",
    meaning:
      "Damage to the liver caused by a medicine. It can show up as tiredness, nausea, or a yellowing of the skin or eyes (jaundice).",
  },
  PANCYTOPENIA: {
    plain: "Low counts of all blood cells",
    meaning:
      "A drop in all three main types of blood cells (red cells, white cells, and platelets), which can cause tiredness, frequent infections, and easy bruising or bleeding.",
  },
};

/**
 * Returns a plain-language explanation for a MedDRA reaction term.
 * Case-insensitive; falls back to a safe generic description for any term not
 * in the curated glossary, so the "what's this?" affordance never comes up empty.
 */
export function explainReaction(reaction: string): ReactionExplanation {
  const key = reaction.trim().toUpperCase();
  const hit = GLOSSARY[key];
  if (hit) return hit;
  return {
    plain: reaction.trim().toLowerCase(),
    meaning:
      "A serious adverse event reported to the FDA. A clinician or pharmacist can explain what it means in a specific situation.",
  };
}

/** True when a curated (non-fallback) explanation exists for the term. */
export function hasExplanation(reaction: string): boolean {
  return reaction.trim().toUpperCase() in GLOSSARY;
}
