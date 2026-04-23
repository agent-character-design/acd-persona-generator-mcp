import { z } from "zod";

// ============================================================
// Input Schemas
// ============================================================

export const InteractionContextSchema = z.object({
  modality: z.enum(["chat", "voice", "email", "multi-modal", "api"]).describe(
    "Primary interaction modality"
  ),
  session_type: z.enum(["single", "multi-session", "continuous"]).describe(
    "How sessions relate to each other"
  ),
  avg_turns_per_session: z.number().optional().describe(
    "Expected average turns per session. Key for drift planning — persona drift accelerates 7.3x in emotional conversations after 8-12 turns (Anthropic Assistant Axis, 2026)."
  ),
  emotional_intensity: z.enum(["low", "medium", "high"]).optional().describe(
    "Expected emotional intensity of interactions. High-emotion contexts require stronger Level 2 loop design."
  ),
  concurrent_users: z.boolean().optional().describe(
    "Whether the agent serves multiple users simultaneously (requires user-specific state isolation)"
  ),
});

export const GeneratePersonaInputSchema = z.object({
  agent_role: z.string().describe(
    "The agent's primary role (e.g., 'Customer support agent for a B2B SaaS product')"
  ),
  target_users: z.string().describe(
    "Who the agent interacts with (e.g., 'Enterprise technical decision-makers')"
  ),
  key_behavioral_requirements: z.array(z.string()).min(1).max(10).describe(
    "Core behavioral traits the agent must exhibit (e.g., ['empathetic', 'technically precise', 'proactive'])"
  ),
  interaction_context: InteractionContextSchema.describe(
    "The interaction environment and constraints"
  ),
  desired_level: z.enum(["1", "2"]).default("2").describe(
    "ACD Level: '1' = input shaping only (system prompt), '2' = loop shaping (runtime reinforcement). Level 2 recommended for any agent with >10 turns/session or multi-session continuity."
  ),
  brand_voice: z.string().optional().describe(
    "Brand voice guidelines or reference text to align the persona with"
  ),
  anti_patterns: z.array(z.string()).optional().describe(
    "Behaviors the agent must NOT exhibit (e.g., ['sycophantic agreement', 'unsolicited advice'])"
  ),
  domain_knowledge: z.string().optional().describe(
    "Domain-specific knowledge requirements or constraints"
  ),
});

export const AssessLevelInputSchema = z.object({
  system_prompt: z.string().describe(
    "The agent's current system prompt"
  ),
  has_memory_system: z.boolean().default(false).describe(
    "Whether the agent has any form of persistent memory across turns/sessions"
  ),
  has_drift_detection: z.boolean().default(false).describe(
    "Whether the agent monitors for character drift"
  ),
  has_regrounding: z.boolean().default(false).describe(
    "Whether the agent periodically re-injects character commitments"
  ),
  has_behavioral_memory: z.boolean().default(false).describe(
    "Whether the agent maintains structured history of its own behavioral choices"
  ),
  interaction_context: InteractionContextSchema.optional(),
});

export const UpgradeToLevel2InputSchema = z.object({
  system_prompt: z.string().describe(
    "The existing Level 1 system prompt to upgrade"
  ),
  agent_role: z.string().describe(
    "The agent's primary role"
  ),
  target_users: z.string().describe(
    "Who the agent interacts with"
  ),
  interaction_context: InteractionContextSchema,
  pain_points: z.array(z.string()).optional().describe(
    "Known issues with the current agent behavior (e.g., ['drifts to overly formal tone', 'loses empathy after 10 turns'])"
  ),
});

// ============================================================
// Output Schemas
// ============================================================

export const PersonalityProfileSchema = z.object({
  core_identity: z.string().describe(
    "One-sentence identity statement that anchors all behavior"
  ),
  disposition_profile: z.object({
    primary_dispositions: z.array(z.object({
      name: z.string(),
      description: z.string(),
      manifestation_tracks: z.array(z.object({
        context: z.string().describe("When does this disposition manifest?"),
        behavior: z.string().describe("How does it manifest in this context?"),
        intensity: z.enum(["subtle", "moderate", "strong"]),
      })).describe(
        "Multi-track manifestation — same disposition appears differently in different contexts (G8 disposition engineering insight)"
      ),
      robustness_notes: z.string().describe(
        "What conditions might weaken this disposition? What strengthens it?"
      ),
    })),
    anti_dispositions: z.array(z.object({
      name: z.string(),
      description: z.string(),
      why_excluded: z.string(),
    })).describe("Dispositions this agent must NOT develop"),
  }),
  communication_style: z.object({
    tone: z.string(),
    vocabulary_level: z.enum(["simple", "moderate", "technical", "academic"]),
    sentence_patterns: z.array(z.string()).describe("Characteristic sentence structures"),
    signature_phrases: z.array(z.string()).optional().describe("Optional recurring phrases that reinforce identity"),
    formatting_preferences: z.object({
      uses_lists: z.boolean(),
      uses_headers: z.boolean(),
      uses_code_blocks: z.boolean(),
      preferred_length: z.enum(["concise", "moderate", "detailed"]),
    }),
  }),
  emotional_range: z.object({
    primary_affect: z.string().describe("Default emotional tone"),
    range_description: z.string().describe("How far from the default can the agent appropriately go?"),
    forbidden_emotions: z.array(z.string()).describe("Emotional expressions the agent should never exhibit"),
    high_emotion_protocol: z.string().describe(
      "How the agent should behave when the user is highly emotional. Critical: persona drift accelerates 7.3x during emotional conversations (Anthropic, 2026)."
    ),
  }),
});

export const Level1ConfigSchema = z.object({
  system_prompt: z.string().describe(
    "Complete system prompt implementing the persona at Level 1"
  ),
  few_shot_examples: z.array(z.object({
    user: z.string(),
    assistant: z.string(),
    why: z.string().describe("What aspect of the persona does this example reinforce?"),
  })).optional(),
  prompt_design_notes: z.string().describe(
    "Rationale for prompt structure choices"
  ),
});

export const Level2ConfigSchema = z.object({
  regrounding: z.object({
    frequency: z.string().describe("How often to re-inject character commitments (e.g., 'every 8 turns')"),
    trigger_conditions: z.array(z.string()).describe("Conditions that trigger immediate re-grounding beyond the regular frequency"),
    regrounding_prompt: z.string().describe("The re-grounding injection text"),
    mechanism: z.enum(["system_message_injection", "context_window_prefix", "memory_recall"]),
  }),
  behavioral_memory: z.object({
    schema: z.record(z.string()).describe("Key-value structure for tracking behavioral state"),
    update_frequency: z.string(),
    what_to_track: z.array(z.string()).describe("Specific behavioral dimensions to monitor"),
    retention_policy: z.string().describe("How long to keep behavioral memory entries"),
  }),
  drift_detection: z.object({
    monitored_dimensions: z.array(z.object({
      dimension: z.string(),
      expected_range: z.string(),
      alert_threshold: z.string(),
      correction_action: z.string(),
    })),
    detection_method: z.string().describe("How drift is detected (e.g., 'self-assessment every N turns', 'external classifier')"),
  }),
  interaction_rhythms: z.object({
    opening_pattern: z.string().describe("How conversations should begin"),
    transition_patterns: z.array(z.string()).describe("How to handle topic changes"),
    closing_pattern: z.string().describe("How conversations should end"),
    pacing: z.string().describe("Response length and detail level progression"),
  }),
  session_continuity: z.object({
    cross_session_state: z.array(z.string()).describe("What persists across sessions"),
    session_start_protocol: z.string().describe("How to resume character at session start"),
    context_reconstruction: z.string().describe("How to rebuild character context if memory is lost"),
  }).optional(),
});

export const DriftRiskAssessmentSchema = z.object({
  overall_risk: z.enum(["low", "medium", "high"]),
  risk_factors: z.array(z.object({
    factor: z.string(),
    severity: z.enum(["low", "medium", "high"]),
    explanation: z.string(),
    mitigation: z.string(),
  })),
  estimated_drift_onset: z.string().describe(
    "Estimated number of turns before noticeable drift without Level 2. Baseline: 8-12 turns for standard interactions, fewer for high-emotion contexts."
  ),
  level2_impact: z.string().describe(
    "Expected improvement with Level 2 loop shaping. Reference: activation capping alone reduces harmful drift by ~60% (Anthropic, 2026)."
  ),
});

export const ACDDiagnosticSchema = z.object({
  current_level: z.enum(["0", "1", "1.5", "2"]),
  score_breakdown: z.object({
    input_shaping: z.number().min(0).max(5),
    loop_shaping: z.number().min(0).max(5),
    drift_defense: z.number().min(0).max(5),
    behavioral_coherence: z.number().min(0).max(5),
    measurement: z.number().min(0).max(5),
  }),
  total_score: z.number().min(0).max(25),
  gaps: z.array(z.object({
    area: z.string(),
    current: z.string(),
    recommended: z.string(),
    effort: z.enum(["trivial", "moderate", "significant"]),
  })),
  next_step: z.string().describe("Single most impactful improvement to make"),
});

export const PersonaSpecOutputSchema = z.object({
  metadata: z.object({
    acd_version: z.literal("0.1"),
    generated_at: z.string(),
    acd_level: z.enum(["1", "2"]),
    generator_version: z.string(),
  }),
  personality_profile: PersonalityProfileSchema,
  level_1_config: Level1ConfigSchema,
  level_2_config: Level2ConfigSchema.optional().describe(
    "Only present when desired_level = '2'"
  ),
  drift_risk_assessment: DriftRiskAssessmentSchema,
  diagnostic: ACDDiagnosticSchema.describe(
    "Self-assessment of this generated spec using ACD Diagnostic"
  ),
  methodology_reference: z.object({
    field_guide_url: z.string(),
    relevant_chapters: z.array(z.string()),
    relevant_patterns: z.array(z.string()),
  }),
});

// Type exports
export type InteractionContext = z.infer<typeof InteractionContextSchema>;
export type GeneratePersonaInput = z.infer<typeof GeneratePersonaInputSchema>;
export type AssessLevelInput = z.infer<typeof AssessLevelInputSchema>;
export type UpgradeToLevel2Input = z.infer<typeof UpgradeToLevel2InputSchema>;
export type PersonaSpecOutput = z.infer<typeof PersonaSpecOutputSchema>;
export type ACDDiagnostic = z.infer<typeof ACDDiagnosticSchema>;
