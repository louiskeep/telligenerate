import { faker } from '@faker-js/faker';
import { callFakerCatalogEntry, isFakerCatalogKey } from './fakerCatalog';

export interface GeneratorMetadata {
  key: string;
  label: string;
  category: 'Patient' | 'Provider' | 'Clinical' | 'Financial' | 'Standard' | 'System';
  description: string;
  defaultConfig?: Record<string, any>;
}

export const GENERATORS: GeneratorMetadata[] = [
  // Patient / Demographics
  { key: 'person.firstName', label: 'First Name', category: 'Patient', description: 'Patient first name' },
  { key: 'person.lastName', label: 'Last Name', category: 'Patient', description: 'Patient last name' },
  { key: 'person.fullName', label: 'Full Name', category: 'Patient', description: 'Combined first and last name' },
  { key: 'person.gender', label: 'Gender', category: 'Patient', description: 'Male, Female, Other' },
  { key: 'patient.dob', label: 'Date of Birth', category: 'Patient', description: 'DOB within dynamic age ranges', defaultConfig: { minAge: 0, maxAge: 95 } },
  { key: 'patient.ssn', label: 'SSN (Social Security)', category: 'Patient', description: 'Formatted SSN (###-##-####)' },
  { key: 'contact.email', label: 'Email Address', category: 'Patient', description: 'Patient or contact email' },
  { key: 'contact.phone', label: 'Phone Number', category: 'Patient', description: 'Patient contact phone (e.g., ###-###-####)' },
  { key: 'address.street', label: 'Street Address', category: 'Patient', description: 'Primary residential street address' },
  { key: 'address.city', label: 'City', category: 'Patient', description: 'City name' },
  { key: 'address.state', label: 'State (Abbrev)', category: 'Patient', description: 'Two-letter US state code' },
  { key: 'address.zip', label: 'ZIP Code', category: 'Patient', description: 'US ZIP code' },
  { key: 'patient.insuranceProvider', label: 'Insurance Provider', category: 'Patient', description: 'Major healthcare insurance carriers' },
  { key: 'patient.planType', label: 'Insurance Plan Type', category: 'Patient', description: 'HMO, PPO, EPO, HDHP, etc.' },
  { key: 'patient.groupNumber', label: 'Insurance Group #', category: 'Patient', description: 'Alphanumeric policy group numbers' },

  // Provider
  { key: 'provider.npi', label: 'NPI (National Provider ID)', category: 'Provider', description: 'Standard 10-digit National Provider Identifier' },
  { key: 'provider.specialty', label: 'Specialty', category: 'Provider', description: 'Medical specialty (e.g. Cardiology, Pediatrics)' },
  { key: 'provider.clinicName', label: 'Clinic/Hospital Name', category: 'Provider', description: 'Realistic facility and medical center names' },
  { key: 'provider.credentials', label: 'Credentials', category: 'Provider', description: 'MD, DO, NP, PA, DDS' },

  // Clinical
  { key: 'clinical.icd10', label: 'ICD-10 Diagnosis Code', category: 'Clinical', description: 'Standard diagnostic codes (e.g. I10, E11.9)' },
  { key: 'clinical.icd10Desc', label: 'ICD-10 Description', category: 'Clinical', description: 'Diagnosis text descriptions corresponding to ICD-10' },
  { key: 'clinical.cpt', label: 'CPT Procedure Code', category: 'Clinical', description: 'Standard outpatient procedure billing codes' },
  { key: 'clinical.cptDesc', label: 'CPT Description', category: 'Clinical', description: 'Procedure descriptions' },
  { key: 'clinical.medication', label: 'Medication Name (Rx)', category: 'Clinical', description: 'Common prescription drugs' },
  { key: 'clinical.bloodType', label: 'Blood Type', category: 'Clinical', description: 'ABO and Rh factor blood groups' },
  { key: 'clinical.systolicBp', label: 'Systolic BP (mmHg)', category: 'Clinical', description: 'Systolic blood pressure (90-160)', defaultConfig: { min: 90, max: 160 } },
  { key: 'clinical.diastolicBp', label: 'Diastolic BP (mmHg)', category: 'Clinical', description: 'Diastolic blood pressure (60-100)', defaultConfig: { min: 60, max: 100 } },
  { key: 'clinical.heartRate', label: 'Heart Rate (bpm)', category: 'Clinical', description: 'Resting pulse rate (50-120)', defaultConfig: { min: 50, max: 120 } },
  { key: 'clinical.temperature', label: 'Body Temperature (°F)', category: 'Clinical', description: 'Clinical body temperature (97.0 - 104.0)', defaultConfig: { min: 97, max: 104, decimals: 1 } },

  // Financial
  { key: 'billing.claimAmount', label: 'Claim Amount ($)', category: 'Financial', description: 'Total charge billed by provider', defaultConfig: { min: 100, max: 5000, decimals: 2 } },
  { key: 'billing.allowedAmount', label: 'Allowed Amount ($)', category: 'Financial', description: 'Maximum amount insurance covers (normally <= billed)', defaultConfig: { min: 50, max: 4000, decimals: 2 } },
  { key: 'billing.paidAmount', label: 'Paid Amount ($)', category: 'Financial', description: 'Actual payout from insurer', defaultConfig: { min: 40, max: 3500, decimals: 2 } },
  { key: 'billing.claimStatus', label: 'Claim Status', category: 'Financial', description: 'Approved, Denied, Pending' },
  { key: 'billing.denialReason', label: 'Denial Reason', category: 'Financial', description: 'E.g., Prior Auth Required, Out of Network' },

  // System
  { key: 'system.uuid', label: 'UUID', category: 'System', description: 'Universally Unique Identifier' },
  { key: 'system.sequence', label: 'Sequence #', category: 'System', description: 'Auto-incrementing record index' },
  { key: 'system.sql', label: 'SQL Composite/Formula', category: 'System', description: 'Custom composite member IDs or combined column equations' },
  { key: 'system.constant', label: 'Constant Value', category: 'System', description: 'Static text output across all rows' },
];

// Curated lists for rich clinical/healthcare data
const INSURANCE_PROVIDERS = [
  'Blue Cross Blue Shield',
  'UnitedHealthcare',
  'Aetna',
  'Cigna',
  'Humana',
  'Kaiser Permanente',
  'Medicare Advantage',
  'Medicaid Coordinated Care',
];

const PLAN_TYPES = ['HMO', 'PPO', 'EPO', 'POS', 'HDHP'];

const PROVIDER_SPECIALTIES = [
  'Cardiology',
  'Pediatrics',
  'Family Medicine',
  'Internal Medicine',
  'Dermatology',
  'Orthopedic Surgery',
  'Neurology',
  'Oncology',
  'Psychiatry',
  'Gastroenterology',
  'Emergency Medicine',
  'Obstetrics and Gynecology',
];

const CLINIC_NAMES = [
  'Mercy Health Medical Center',
  'St. Jude Clinical Suites',
  'Evergreen Family Practice',
  'Summit Urgent Care',
  'Apex Cardiovascular Institute',
  'Valley Pediatric Care',
  'Hope Oncology Center',
  'Clearwater Dermatology',
  'Beacon Neurology Group',
  'Pinnacle Orthopedics & Rehab',
];

const CREDENTIALS = ['MD', 'DO', 'NP', 'PA', 'DDS'];

// ICD-10 diagnosis mappings for matching descriptions
const ICD10_MAPPINGS = [
  { code: 'I10', desc: 'Essential (primary) hypertension' },
  { code: 'E11.9', desc: 'Type 2 diabetes mellitus without complications' },
  { code: 'J45.909', desc: 'Unspecified asthma, uncomplicated' },
  { code: 'M54.50', desc: 'Low back pain, unspecified' },
  { code: 'E78.5', desc: 'Hyperlipidemia, unspecified' },
  { code: 'Z00.00', desc: 'Encounter for general adult medical examination' },
  { code: 'F41.1', desc: 'Generalized anxiety disorder' },
  { code: 'F32.9', desc: 'Major depressive disorder, single episode, unspecified' },
  { code: 'K21.9', desc: 'Gastro-esophageal reflux disease without esophagitis' },
  { code: 'M17.9', desc: 'Osteoarthritis of knee, unspecified' },
  { code: 'R07.9', desc: 'Chest pain, unspecified' },
  { code: 'R51.9', desc: 'Headache, unspecified' },
  { code: 'N39.0', desc: 'Urinary tract infection, site not specified' },
  { code: 'H10.9', desc: 'Unspecified conjunctivitis' },
  { code: 'J06.9', desc: 'Acute nasopharyngitis (common cold)' },
];

// CPT procedure mappings
const CPT_MAPPINGS = [
  { code: '99213', desc: 'Office visit, established patient, 15-29 minutes' },
  { code: '99214', desc: 'Office visit, established patient, 30-39 minutes' },
  { code: '99203', desc: 'Office visit, new patient, 30-44 minutes' },
  { code: '99204', desc: 'Office visit, new patient, 45-59 minutes' },
  { code: '93000', desc: 'Electrocardiogram (EKG), tracing, interpretation and report' },
  { code: '36415', desc: 'Collection of venous blood by venipuncture' },
  { code: '80053', desc: 'Comprehensive metabolic panel' },
  { code: '85025', desc: 'Complete blood count (CBC) with automated differential' },
  { code: '99283', desc: 'Emergency department visit, moderate severity' },
  { code: '90686', desc: 'Influenza vaccine injection' },
  { code: '71045', desc: 'Chest X-ray, single view' },
];

const MEDICATIONS = [
  'Lisinopril 10mg',
  'Metformin HCl 500mg',
  'Atorvastatin Calcium 20mg',
  'Levothyroxine Sodium 50mcg',
  'Amlodipine Besylate 5mg',
  'Metoprolol Succinate 50mg',
  'Albuterol HFA Inhaler',
  'Omeprazole 20mg',
  'Gabapentin 300mg',
  'Losartan Potassium 50mg',
  'Hydrochlorothiazide 12.5mg',
  'Sertraline HCl 50mg',
];

const DENIAL_REASONS = [
  'Prior Authorization Required',
  'Services Not Covered under Policy',
  'Out of Network Provider',
  'Duplicate Claim Submitted',
  'Filing Limit Expired',
  'Patient Not Eligible on Service Date',
  'Coordination of Benefits Required',
];

export function generateFakerValue(
  generatorKey: string,
  config: Record<string, any> = {},
  rowIndex: number = 0,
  context: { rowData: Record<string, any>; previousRows: any[] } = { rowData: {}, previousRows: [] }
): any {
  switch (generatorKey) {
    // Demographics
    case 'person.firstName':
      return faker.person.firstName();
    case 'person.lastName':
      return faker.person.lastName();
    case 'person.fullName':
      return faker.person.fullName();
    case 'person.gender':
      return faker.helpers.arrayElement(['Male', 'Female', 'Non-binary']);
    case 'patient.dob': {
      const minAge = config.minAge !== undefined ? config.minAge : 18;
      const maxAge = config.maxAge !== undefined ? config.maxAge : 90;
      const date = faker.date.birthdate({ min: minAge, max: maxAge, mode: 'age' });
      const format = config.dateFormat || 'YYYY-MM-DD';
      return formatDate(date, format);
    }
    case 'patient.ssn':
      return faker.helpers.replaceSymbols('###-##-####');
    case 'contact.email':
      return faker.internet.email();
    case 'contact.phone':
      return faker.helpers.replaceSymbols('310-###-####');
    case 'address.street':
      return faker.location.streetAddress();
    case 'address.city':
      return faker.location.city();
    case 'address.state':
      return faker.location.state({ abbreviated: true });
    case 'address.zip':
      return faker.location.zipCode('#####');
    case 'patient.insuranceProvider':
      return faker.helpers.arrayElement(INSURANCE_PROVIDERS);
    case 'patient.planType':
      return faker.helpers.arrayElement(PLAN_TYPES);
    case 'patient.groupNumber':
      return faker.string.alphanumeric({ length: 8, casing: 'upper' });

    // Provider
    case 'provider.npi':
      return faker.helpers.replaceSymbols('1#########');
    case 'provider.specialty':
      return faker.helpers.arrayElement(PROVIDER_SPECIALTIES);
    case 'provider.clinicName':
      return faker.helpers.arrayElement(CLINIC_NAMES);
    case 'provider.credentials':
      return faker.helpers.arrayElement(CREDENTIALS);

    // Clinical
    case 'clinical.icd10': {
      const mapping = faker.helpers.arrayElement(ICD10_MAPPINGS);
      // Keep it in rowData so description can match!
      context.rowData['_icd10_pair'] = mapping;
      return mapping.code;
    }
    case 'clinical.icd10Desc': {
      // Check if we already generated a code in this row and use its description
      const pair = context.rowData['_icd10_pair'];
      if (pair) return pair.desc;
      return faker.helpers.arrayElement(ICD10_MAPPINGS).desc;
    }
    case 'clinical.cpt': {
      const mapping = faker.helpers.arrayElement(CPT_MAPPINGS);
      context.rowData['_cpt_pair'] = mapping;
      return mapping.code;
    }
    case 'clinical.cptDesc': {
      const pair = context.rowData['_cpt_pair'];
      if (pair) return pair.desc;
      return faker.helpers.arrayElement(CPT_MAPPINGS).desc;
    }
    case 'clinical.medication':
      return faker.helpers.arrayElement(MEDICATIONS);
    case 'clinical.bloodType':
      return faker.helpers.arrayElement(['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']);
    case 'clinical.systolicBp': {
      const min = config.min !== undefined ? config.min : 90;
      const max = config.max !== undefined ? config.max : 140;
      return faker.number.int({ min, max });
    }
    case 'clinical.diastolicBp': {
      const min = config.min !== undefined ? config.min : 60;
      const max = config.max !== undefined ? config.max : 90;
      return faker.number.int({ min, max });
    }
    case 'clinical.heartRate': {
      const min = config.min !== undefined ? config.min : 60;
      const max = config.max !== undefined ? config.max : 100;
      return faker.number.int({ min, max });
    }
    case 'clinical.temperature': {
      const min = config.min !== undefined ? config.min : 97;
      const max = config.max !== undefined ? config.max : 101;
      const decimals = config.decimals !== undefined ? config.decimals : 1;
      return Number(faker.number.float({ min, max, fractionDigits: decimals }));
    }

    // Financial
    case 'billing.claimAmount': {
      const min = config.min !== undefined ? config.min : 100;
      const max = config.max !== undefined ? config.max : 3000;
      const num = faker.number.float({ min, max, fractionDigits: 2 });
      context.rowData['_claim_amount'] = num;
      return Number(num.toFixed(2));
    }
    case 'billing.allowedAmount': {
      const claimAmount = context.rowData['_claim_amount'] || config.claimAmount || 1000;
      const min = config.min !== undefined ? config.min : 50;
      // Allowed amount must be <= claim amount
      const max = Math.min(claimAmount, config.max !== undefined ? config.max : 2500);
      const num = faker.number.float({ min: Math.min(min, max), max, fractionDigits: 2 });
      context.rowData['_allowed_amount'] = num;
      return Number(num.toFixed(2));
    }
    case 'billing.paidAmount': {
      const allowedAmount = context.rowData['_allowed_amount'] || config.allowedAmount || 800;
      const min = config.min !== undefined ? config.min : 0;
      // Paid amount must be <= allowed amount
      const max = Math.min(allowedAmount, config.max !== undefined ? config.max : 2000);
      const num = faker.number.float({ min: Math.min(min, max), max, fractionDigits: 2 });
      return Number(num.toFixed(2));
    }
    case 'billing.claimStatus': {
      const status = faker.helpers.arrayElement(['Approved', 'Approved', 'Approved', 'Denied', 'Pending']);
      context.rowData['_claim_status'] = status;
      return status;
    }
    case 'billing.denialReason': {
      const status = context.rowData['_claim_status'];
      if (status === 'Denied') {
        return faker.helpers.arrayElement(DENIAL_REASONS);
      }
      return ''; // No denial reason if approved/pending
    }

    // System
    case 'system.uuid':
      return faker.string.uuid();
    case 'system.sequence':
      return rowIndex + 1;
    case 'system.constant':
      return config.constantValue !== undefined ? config.constantValue : 'STATIC';

    default:
      // Not one of the curated healthcare presets above -- fall through to
      // the full faker.js library surface (e.g. 'commerce.productName',
      // 'vehicle.manufacturer') for a column wired to it via the "Full
      // Faker Library" sub-select.
      if (isFakerCatalogKey(generatorKey)) {
        const val = callFakerCatalogEntry(generatorKey);
        return val === null ? '' : val;
      }
      return '';
  }
}

function formatDate(date: Date, format: string): string {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  
  if (format === 'MM/DD/YYYY') return `${mm}/${dd}/${yyyy}`;
  if (format === 'DD-MM-YYYY') return `${dd}-${mm}-${yyyy}`;
  return `${yyyy}-${mm}-${dd}`; // Default YYYY-MM-DD
}
