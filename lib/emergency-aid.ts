/**
 * Medora Emergency Aid — Offline First-Aid & Paramedic Protocols.
 *
 * 100% deterministic, zero network calls. Cached locally for offline triage,
 * disasters, accidents, or cellular outages.
 */

import { loadEHRProfile, loadMedications, loadClinicalSlots } from './health-store';

export interface EmergencyProtocolStep {
  step: number;
  title: string;
  instruction: string;
  caution?: string;
}

export interface EmergencyProtocol {
  id: string;
  name: string;
  category: 'cardiac' | 'respiratory' | 'trauma' | 'neurological' | 'environmental' | 'allergic';
  severity: 'immediate-life-threat' | 'urgent' | 'standard';
  callEmergencyImmediately: boolean;
  cprBpm?: number; // e.g., 100-120 for CPR
  overview: string;
  steps: EmergencyProtocolStep[];
  redFlags: string[];
}

export const EMERGENCY_PROTOCOLS: Record<string, EmergencyProtocol> = {
  cpr_adult: {
    id: 'cpr_adult',
    name: 'Adult CPR (Cardiopulmonary Resuscitation)',
    category: 'cardiac',
    severity: 'immediate-life-threat',
    callEmergencyImmediately: true,
    cprBpm: 110,
    overview: 'For an adult who is unresponsive and not breathing normally. Push hard and fast in the center of the chest.',
    steps: [
      {
        step: 1,
        title: 'Check Safety & Responsiveness',
        instruction: 'Ensure the scene is safe. Tap shoulders firmly and shout: "Are you okay?" If no response, yell for someone to call emergency services (911/112) and bring an AED.',
      },
      {
        step: 2,
        title: 'Check Breathing (Max 10 seconds)',
        instruction: 'Tilt head back gently, lift chin. Look, listen, and feel for normal breathing. Agonal gasping is NOT normal breathing.',
        caution: 'If gasping or not breathing, begin chest compressions immediately.',
      },
      {
        step: 3,
        title: 'Hand Placement',
        instruction: 'Place the heel of one hand in the center of the chest (lower half of breastbone). Interlock fingers of your other hand on top. Keep arms straight and shoulders directly over hands.',
      },
      {
        step: 4,
        title: 'Compress at 100–120 BPM',
        instruction: 'Push down at least 2 inches (5 cm). Allow full chest recoil between compressions. Maintain a cadence of 100 to 120 beats per minute.',
        caution: 'Do not lean on the chest between compressions.',
      },
      {
        step: 5,
        title: 'Rescue Breaths (Trained Only: 30:2)',
        instruction: 'If trained, give 2 rescue breaths after every 30 compressions. If untrained, continue Hands-Only CPR without interruption until emergency help or AED arrives.',
      },
    ],
    redFlags: ['No pulse', 'No breathing', 'Cyanosis (blue lips/face)', 'Collapse with no response'],
  },

  choking_adult: {
    id: 'choking_adult',
    name: 'Choking (Heimlich Maneuver)',
    category: 'respiratory',
    severity: 'immediate-life-threat',
    callEmergencyImmediately: true,
    overview: 'For a person with severe airway obstruction who cannot speak, cough forcefully, or breathe.',
    steps: [
      {
        step: 1,
        title: 'Confirm Choking',
        instruction: 'Ask "Are you choking?" If they nod, cannot speak, or clutch their throat (universal choking sign), take action immediately.',
      },
      {
        step: 2,
        title: '5 Back Blows',
        instruction: 'Stand to the side and slightly behind the person. Support their chest with one hand and lean them forward. Deliver up to 5 sharp blows between the shoulder blades with the heel of your hand.',
      },
      {
        step: 3,
        title: '5 Abdominal Thrusts (Heimlich)',
        instruction: 'Stand behind them. Wrap arms around waist. Make a fist with thumb side against their upper abdomen, just above the navel. Grasp fist with your other hand and pull sharply inward and upward.',
      },
      {
        step: 4,
        title: 'Repeat Cycle',
        instruction: 'Alternate between 5 back blows and 5 abdominal thrusts until the object is expelled or the person becomes unconscious.',
        caution: 'If the person becomes unconscious, lower them gently to the floor and start CPR.',
      },
    ],
    redFlags: ['Inability to speak or cough', 'Stridor / high-pitched wheezing', 'Turning blue or unconscious'],
  },

  severe_bleeding: {
    id: 'severe_bleeding',
    name: 'Severe Bleeding & Hemorrhage Control',
    category: 'trauma',
    severity: 'immediate-life-threat',
    callEmergencyImmediately: true,
    overview: 'Uncontrolled bleeding can lead to shock and death in minutes. Immediate direct pressure is essential.',
    steps: [
      {
        step: 1,
        title: 'Call Help & Apply Direct Pressure',
        instruction: 'Call emergency services. Cover the wound with a clean cloth, sterile gauze, or gloved hand. Press down firmly and continuously directly over the bleeding site.',
      },
      {
        step: 2,
        title: 'Maintain Constant Pressure',
        instruction: 'Do not remove the cloth if blood soaks through. Add more layers on top and continue pressing hard. Secure with a pressure bandage if available.',
        caution: 'Do not lift the cloth to check if bleeding has stopped.',
      },
      {
        step: 3,
        title: 'Limb Arterial Bleeding (Tourniquet)',
        instruction: 'For severe spurting or life-threatening arm/leg bleeding unresponsive to direct pressure, apply a commercial tourniquet 2–3 inches above the wound (never over a joint). Tighten until bleeding stops and record application time.',
        caution: 'Never loosen or remove a tourniquet once applied; only hospital staff should remove it.',
      },
      {
        step: 4,
        title: 'Treat for Shock',
        instruction: 'Keep the person calm, lay them flat on their back, and cover them with a blanket to maintain body warmth. Do not give food or water.',
      },
    ],
    redFlags: ['Spurting bright red blood', 'Blood pooling on the ground', 'Pale, cold, clammy skin', 'Confusion or fainting'],
  },

  stroke_fast: {
    id: 'stroke_fast',
    name: 'Stroke Assessment (F.A.S.T.)',
    category: 'neurological',
    severity: 'immediate-life-threat',
    callEmergencyImmediately: true,
    overview: 'Stroke is a medical emergency. Every minute saved preserves brain tissue.',
    steps: [
      {
        step: 1,
        title: 'F — Face Drooping',
        instruction: 'Ask the person to smile. Does one side of the face droop or feel numb? Is the smile uneven or crooked?',
      },
      {
        step: 2,
        title: 'A — Arm Weakness',
        instruction: 'Ask the person to raise both arms. Does one arm drift downward or feel weak and heavy?',
      },
      {
        step: 3,
        title: 'S — Speech Difficulty',
        instruction: 'Ask the person to repeat a simple sentence (e.g., "The sky is blue"). Is speech slurred, strange, or are they unable to speak or understand you?',
      },
      {
        step: 4,
        title: 'T — Time to Call Emergency Services',
        instruction: 'If the person shows ANY of these signs, even if symptoms go away, call emergency services immediately. Note the exact time symptoms first began.',
        caution: 'Do NOT give aspirin, medication, food, or drink.',
      },
    ],
    redFlags: ['Sudden numbness on one side', 'Sudden confusion', 'Loss of balance or coordination', 'Severe abrupt headache'],
  },

  anaphylaxis: {
    id: 'anaphylaxis',
    name: 'Anaphylaxis (Severe Allergic Reaction)',
    category: 'allergic',
    severity: 'immediate-life-threat',
    callEmergencyImmediately: true,
    overview: 'Rapidly progressive systemic allergic reaction involving airways and circulation.',
    steps: [
      {
        step: 1,
        title: 'Use Epinephrine Auto-Injector (EpiPen)',
        instruction: 'Inject immediately into the outer mid-thigh. Hold firmly in place for 3 seconds, then massage area for 10 seconds.',
      },
      {
        step: 2,
        title: 'Call Emergency Services (911/112)',
        instruction: 'State clearly: "Severe allergic reaction, epinephrine given." Request an ambulance with ALS.',
      },
      {
        step: 3,
        title: 'Positioning',
        instruction: 'Have the person lie flat with legs elevated. If breathing is difficult, allow them to sit upright. Do NOT stand up quickly.',
      },
      {
        step: 4,
        title: 'Second Dose if No Improvement',
        instruction: 'If symptoms do not improve within 5–15 minutes and paramedics have not arrived, administer a second epinephrine injection in the opposite thigh.',
      },
    ],
    redFlags: ['Throat swelling / hoarseness', 'Difficulty breathing or wheezing', 'Dizziness / fainting', 'Generalized hives / swelling'],
  },
};

/**
 * Builds a structured, emergency-ready paramedic handoff summary card.
 * Can be serialized into a high-density QR code or displayed on screen.
 */
export function buildParamedicHandoffCard(): {
  patient: {
    name: string;
    age: string;
    sex: string;
    bloodType: string;
  };
  criticalAllergies: string[];
  activeMedications: string[];
  chronicConditions: string[];
  confirmedNegatives: string[];
  emergencyContacts: string[];
  generatedAt: string;
} {
  const profile = loadEHRProfile();
  const meds = loadMedications().filter((m) => m.active);
  const slots = loadClinicalSlots();

  let ageStr = 'Unknown';
  if (profile.dateOfBirth) {
    const age = Math.floor((Date.now() - new Date(profile.dateOfBirth).getTime()) / (365.25 * 86400000));
    if (age >= 0 && age < 130) ageStr = `${age} yrs`;
  }

  return {
    patient: {
      name: profile.firstName ? `${profile.firstName} ${profile.lastName || ''}`.trim() : 'Patient (Emergency)',
      age: ageStr,
      sex: profile.gender || 'Unknown',
      bloodType: profile.bloodType || 'Unknown',
    },
    criticalAllergies: profile.allergies && profile.allergies.length ? profile.allergies : ['None recorded'],
    activeMedications: meds.length ? meds.map((m) => `${m.name} (${m.dose})`) : ['None recorded'],
    chronicConditions: profile.chronicConditions && profile.chronicConditions.length ? profile.chronicConditions : ['None recorded'],
    confirmedNegatives: slots.confirmedNegatives && slots.confirmedNegatives.length ? slots.confirmedNegatives : [],
    emergencyContacts: profile.familyHistory || [],
    generatedAt: new Date().toISOString(),
  };
}
