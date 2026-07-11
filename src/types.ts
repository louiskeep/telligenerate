export interface ColumnDefinition {
  id: string;
  name: string;
  type: 'faker' | 'sql' | 'sequence' | 'constant' | 'reference';
  generator: string; // e.g., 'person.firstName', 'phone.number', etc.
  config: {
    formula?: string; // For SQL composite fields
    constantValue?: string; // For constant fields
    min?: number; // Numeric ranges
    max?: number;
    minAge?: number; // Age limits
    maxAge?: number;
    decimals?: number;
    nullable?: boolean;
    nullPercentage?: number; // 0 to 100
    unique?: boolean;
    dateFormat?: string; // e.g. YYYY-MM-DD
    prefix?: string;
    suffix?: string;
    width?: number; // For fixed-width output formatting
    paddingChar?: string; // For fixed-width output
    paddingAlign?: 'left' | 'right'; // For fixed-width output
    foreignKeyTable?: string; // Table to reference
    foreignKeyColumn?: string; // Column in the table to reference
    relationshipGroup?: string; // Optional: link 2+ FK columns targeting the same
    // parent table so they resolve to ONE consistent parent row per generated
    // record (e.g. patient_id + patient_last_name both describing "this
    // patient"). Columns pointing at the same table WITHOUT a shared group
    // are treated as independent relationships (e.g. primary_provider_id vs
    // referring_provider_id) and are NOT forced to match.
    customVocabularyId?: string; // ID of the user-declared custom reference vocabulary
  };
}

export interface TableDefinition {
  id: string;
  name: string;
  rowCount: number;
  columns: ColumnDefinition[];
}

export interface CustomVocabulary {
  id: string;
  name: string;
  description: string;
  values: string[];
}

export interface TableSet {
  id: string;
  name: string;
  tables: TableDefinition[];
}

export interface SavedLayout {
  id: string;
  name: string;
  description: string;
  sets: TableSet[];
  customVocabularies?: CustomVocabulary[];
  createdAt: string;
  isPrebuilt?: boolean;
}

export interface S3Config {
  bucketName: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  folderPath: string;
}

export type OutputFormat = 'csv' | 'pipe' | 'fixedWidth' | 'json' | 'sql';

export interface GenerationOptions {
  format: OutputFormat;
  s3Upload: boolean;
  s3Config?: S3Config;
  generateCountMultiplier?: number;
  includeHeader?: boolean; // Only applies to delimited formats (csv, pipe); default true
}
