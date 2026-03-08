// Database initialization schema with all tables from architecture specification

export const databaseSchema = `

-- ==================== ORGANIZATIONS ====================

CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  domain VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_org_name ON organizations(name);
CREATE INDEX idx_org_domain ON organizations(domain);

-- ==================== USERS & AUTH ====================

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(255),
  password_hash VARCHAR(255),
  
  role VARCHAR(50) NOT NULL DEFAULT 'learner',
  organization_id UUID REFERENCES organizations(id),
  
  sso_provider VARCHAR(50),
  sso_id VARCHAR(255),
  
  learning_style_self_assessed VARCHAR(50),
  modality_preference VARCHAR(50),
  pacing_preference VARCHAR(50),
  
  is_active BOOLEAN DEFAULT true,
  last_login_at TIMESTAMP,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_user_email ON users(email);
CREATE UNIQUE INDEX idx_user_sso_id ON users(sso_id) WHERE sso_id IS NOT NULL;
CREATE INDEX idx_user_org ON users(organization_id);
CREATE INDEX idx_user_role ON users(role);

-- ==================== UPLOADED PROGRAMS ====================

CREATE TABLE IF NOT EXISTS uploaded_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES users(id),
  organization_id UUID REFERENCES organizations(id),
  
  program_name VARCHAR(255) NOT NULL,
  program_description TEXT,
  
  original_file_url TEXT,
  original_file_type VARCHAR(50),
  
  extracted_text TEXT,
  analysis_metadata JSONB,
  
  content_generation_status VARCHAR(50) DEFAULT 'pending',
  generation_progress_percent INT DEFAULT 0,
  generation_error_message TEXT,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  analysis_completed_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_program_org ON uploaded_programs(organization_id);
CREATE INDEX idx_program_admin ON uploaded_programs(admin_id);
CREATE INDEX idx_program_status ON uploaded_programs(content_generation_status);

-- ==================== CONCEPTS ====================

CREATE TABLE IF NOT EXISTS concepts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES uploaded_programs(id) ON DELETE CASCADE,
  
  concept_id VARCHAR(255),
  concept_name VARCHAR(255) NOT NULL,
  concept_description TEXT,
  
  bloom_level_primary INT,
  bloom_level_range VARCHAR(20),
  
  prerequisites UUID[],
  learning_objectives JSONB,
  key_terms JSONB,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_concept_program ON concepts(program_id);
CREATE INDEX idx_concept_bloom ON concepts(bloom_level_primary);
CREATE INDEX idx_concept_name ON concepts(concept_name);

-- ==================== TRANSFORMED CONTENT ====================

CREATE TABLE IF NOT EXISTS transformed_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES uploaded_programs(id),
  concept_id UUID NOT NULL REFERENCES concepts(id),
  
  bloom_level INT NOT NULL,
  modality VARCHAR(50) NOT NULL,
  
  content JSONB NOT NULL,
  content_length INT,
  
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  llm_provider VARCHAR(50),
  generation_tokens_used INT,
  
  instructor_quality_rating INT,
  instructor_notes TEXT,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_content_program_concept_bloom ON transformed_content(program_id, concept_id, bloom_level);
CREATE INDEX idx_content_modality ON transformed_content(modality);
CREATE UNIQUE INDEX idx_content_unique ON transformed_content(program_id, concept_id, bloom_level, modality);

-- ==================== CLASSROOMS ====================

CREATE TABLE IF NOT EXISTS classrooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID NOT NULL REFERENCES users(id),
  program_id UUID NOT NULL REFERENCES uploaded_programs(id),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  
  classroom_name VARCHAR(255) NOT NULL,
  classroom_code VARCHAR(20) UNIQUE NOT NULL,
  
  modality VARCHAR(50) NOT NULL,
  self_enrollment_enabled BOOLEAN DEFAULT true,
  
  scheduled_sessions JSONB,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_classroom_instructor ON classrooms(instructor_id);
CREATE INDEX idx_classroom_program ON classrooms(program_id);
CREATE INDEX idx_classroom_org ON classrooms(organization_id);
CREATE INDEX idx_classroom_code ON classrooms(classroom_code);

-- ==================== CLASSROOM LEARNERS ====================

CREATE TABLE IF NOT EXISTS classroom_learners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES classrooms(id),
  learner_id UUID NOT NULL REFERENCES users(id),
  
  enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(50) DEFAULT 'active',
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_classroom_learner_unique ON classroom_learners(classroom_id, learner_id);
CREATE INDEX idx_classroom_learner_class ON classroom_learners(classroom_id);
CREATE INDEX idx_classroom_learner_learner ON classroom_learners(learner_id);

-- ==================== LEARNER PROFILES ====================

CREATE TABLE IF NOT EXISTS learner_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID UNIQUE NOT NULL REFERENCES users(id),
  program_id UUID NOT NULL REFERENCES uploaded_programs(id),
  classroom_id UUID REFERENCES classrooms(id),
  
  bloom_level_current INT DEFAULT 1,
  bloom_level_previous INT,
  bloom_calculated_at TIMESTAMP,
  
  total_interactions INT DEFAULT 0,
  total_quiz_responses INT DEFAULT 0,
  avg_quiz_accuracy FLOAT,
  
  detected_learning_style VARCHAR(50),
  accuracy_by_modality JSONB,
  preferred_modality_evidence VARCHAR(50),
  
  behavioral_profile JSONB,
  
  visual_weight FLOAT DEFAULT 1.0,
  auditory_weight FLOAT DEFAULT 1.0,
  kinesthetic_weight FLOAT DEFAULT 1.0,
  reading_weight FLOAT DEFAULT 1.0,
  
  pacing_speed VARCHAR(50) DEFAULT 'moderate',
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_interaction_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_learner_profile_learner ON learner_profiles(learner_id);
CREATE INDEX idx_learner_profile_program ON learner_profiles(program_id);
CREATE INDEX idx_learner_profile_bloom ON learner_profiles(bloom_level_current);

-- ==================== SESSIONS ====================

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES users(id),
  classroom_id UUID NOT NULL REFERENCES classrooms(id),
  
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  ended_at TIMESTAMP,
  duration_seconds INT,
  
  items_completed INT DEFAULT 0,
  quiz_responses_count INT DEFAULT 0,
  avg_accuracy FLOAT,
  avg_response_time_ms INT,
  
  engagement_score FLOAT,
  
  user_agent TEXT,
  ip_address INET,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_session_learner ON sessions(learner_id);
CREATE INDEX idx_session_classroom ON sessions(classroom_id);
CREATE INDEX idx_session_started ON sessions(started_at);

-- ==================== INTERACTIONS ====================

CREATE TABLE IF NOT EXISTS interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES users(id),
  session_id UUID NOT NULL REFERENCES sessions(id),
  concept_id UUID REFERENCES concepts(id),
  content_id UUID REFERENCES transformed_content(id),
  
  response_text TEXT,
  is_correct BOOLEAN,
  accuracy FLOAT,
  confidence_rating INT,
  
  response_time_ms INT,
  
  cognitive_load_estimate INT,
  mouse_velocity_avg INT,
  click_precision FLOAT,
  response_hesitation_detected BOOLEAN,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_interaction_learner ON interactions(learner_id);
CREATE INDEX idx_interaction_concept ON interactions(concept_id);
CREATE INDEX idx_interaction_session ON interactions(session_id);
CREATE INDEX idx_interaction_created ON interactions(created_at);

-- ==================== BEHAVIORAL EVENTS (PARTITIONED) ====================

CREATE TABLE IF NOT EXISTS learner_behavioral_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES users(id),
  session_id UUID REFERENCES sessions(id),
  
  metrics JSONB,
  
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) PARTITION BY RANGE (timestamp);

-- Create partition for current month
CREATE TABLE IF NOT EXISTS learner_behavioral_events_2026_03
  PARTITION OF learner_behavioral_events
  FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');

CREATE INDEX idx_behavioral_learner ON learner_behavioral_events(learner_id);
CREATE INDEX idx_behavioral_session ON learner_behavioral_events(session_id);
CREATE INDEX idx_behavioral_timestamp ON learner_behavioral_events(timestamp);

-- ==================== INSTRUCTOR OVERRIDES ====================

CREATE TABLE IF NOT EXISTS instructor_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES classrooms(id),
  learner_id UUID NOT NULL REFERENCES users(id),
  instructor_id UUID NOT NULL REFERENCES users(id),
  
  override_type VARCHAR(50) NOT NULL,
  target_value VARCHAR(100),
  reason TEXT,
  
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP,
  
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_override_learner_active ON instructor_overrides(learner_id, active);
CREATE INDEX idx_override_classroom ON instructor_overrides(classroom_id);
CREATE INDEX idx_override_instructor ON instructor_overrides(instructor_id);

-- ==================== REPETITION SCHEDULE ====================

CREATE TABLE IF NOT EXISTS repetition_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES users(id),
  concept_id UUID NOT NULL REFERENCES concepts(id),
  classroom_id UUID REFERENCES classrooms(id),
  
  interval_days INT DEFAULT 1,
  ease_factor FLOAT DEFAULT 2.5,
  
  next_review_date DATE NOT NULL,
  repetition_count INT DEFAULT 0,
  
  last_reviewed_at TIMESTAMP,
  last_accuracy FLOAT,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_repetition_unique ON repetition_schedule(learner_id, concept_id);
CREATE INDEX idx_repetition_next_review ON repetition_schedule(next_review_date);
CREATE INDEX idx_repetition_learner ON repetition_schedule(learner_id);

-- ==================== EMPLOYER ACCOUNTS ====================

CREATE TABLE IF NOT EXISTS employer_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  account_owner_user_id UUID NOT NULL REFERENCES users(id),
  
  company_name VARCHAR(255),
  company_size INT,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_employer_org ON employer_accounts(organization_id);
CREATE INDEX idx_employer_owner ON employer_accounts(account_owner_user_id);

-- ==================== EMPLOYER LEARNER ASSIGNMENTS ====================

CREATE TABLE IF NOT EXISTS employer_learner_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_account_id UUID NOT NULL REFERENCES employer_accounts(id),
  learner_id UUID NOT NULL REFERENCES users(id),
  program_id UUID NOT NULL REFERENCES uploaded_programs(id),
  classroom_id UUID REFERENCES classrooms(id),
  
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_assignment_employer ON employer_learner_assignments(employer_account_id);
CREATE INDEX idx_assignment_learner ON employer_learner_assignments(learner_id);
CREATE INDEX idx_assignment_program ON employer_learner_assignments(program_id);

-- ==================== ANALYTICS CACHE ====================

CREATE TABLE IF NOT EXISTS analytics_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key VARCHAR(255) UNIQUE NOT NULL,
  
  cache_data JSONB,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP
);

CREATE INDEX idx_analytics_cache_expires ON analytics_cache(expires_at);

-- ==================== CONTENT ADAPTION LOG ====================

CREATE TABLE IF NOT EXISTS content_adaptations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID REFERENCES users(id),
  session_id UUID REFERENCES sessions(id),
  
  trigger_type VARCHAR(100),
  trigger_value JSONB,
  
  prior_content_id UUID REFERENCES transformed_content(id),
  adapted_content_id UUID REFERENCES transformed_content(id),
  adaptation_reason TEXT,
  
  effectiveness_score FLOAT,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_adaptation_learner ON content_adaptations(learner_id);
CREATE INDEX idx_adaptation_trigger ON content_adaptations(trigger_type);

-- ==================== LLM REQUESTS LOG ====================

CREATE TABLE IF NOT EXISTS llm_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID REFERENCES users(id),
  
  prompt_hash VARCHAR(64) NOT NULL,
  prompt_text TEXT,
  
  llm_provider VARCHAR(50),
  model_name VARCHAR(100),
  
  request_tokens INT,
  response_tokens INT,
  total_cost FLOAT,
  
  latency_ms INT,
  
  cached BOOLEAN DEFAULT false,
  cache_ttl_seconds INT,
  
  error_message TEXT,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_llm_user ON llm_requests(learner_id);
CREATE INDEX idx_llm_hash ON llm_requests(prompt_hash);
CREATE INDEX idx_llm_provider ON llm_requests(llm_provider);
CREATE INDEX idx_llm_created ON llm_requests(created_at);

`;

export async function initializeDatabase(db: any) {
  try {
    await db.query(databaseSchema);
    console.log('Database schema initialized successfully');
  } catch (error) {
    console.error('Error initializing database schema:', error);
    throw error;
  }
}
