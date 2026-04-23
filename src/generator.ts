import type {
  GeneratePersonaInput,
  AssessLevelInput,
  UpgradeToLevel2Input,
  PersonaSpecOutput,
  ACDDiagnostic,
} from "./schemas.js";

// ============================================================
// ACD Methodology Constants
// ============================================================

const ACD_VERSION = "0.1" as const;
const GENERATOR_VERSION = "0.1.0";
const FIELD_GUIDE_URL = "https://github.com/agent-character-design/agent-character-design";

/**
 * Baseline drift onset by context type.
 * Source: Anthropic Assistant Axis (2026) + colive operational data.
 */
const DRIFT_ONSET_BASELINES: Record<string, number> = {
  low_emotion_chat: 15,
  medium_emotion_chat: 10,
  high_emotion_chat: 4,     // 7.3x acceleration factor
  voice: 8,                  // faster pace = faster drift
  email: 25,                 // slower pace, more deliberate
  api: 50,                   // structured I/O, minimal drift risk
  continuous: 20,            // long-running, needs rhythm design
};

/**
 * Level 2 improvement factors.
 * Source: Anthropic activation capping study (2026): ~60% reduction in harmful drift.
 */
const LEVEL2_IMPROVEMENT_FACTOR = 0.6;

// ============================================================
// Tool 1: generate_persona
// ============================================================

export function generatePersona(input: GeneratePersonaInput): PersonaSpecOutput {
  const now = new Date().toISOString();

  // 1. Build personality profile with disposition engineering (G8 insight)
  const personalityProfile = buildPersonalityProfile(input);

  // 2. Generate Level 1 config (system prompt + few-shot)
  const level1Config = buildLevel1Config(input, personalityProfile);

  // 3. Generate Level 2 config if requested
  const level2Config = input.desired_level === "2"
    ? buildLevel2Config(input, personalityProfile)
    : undefined;

  // 4. Assess drift risk
  const driftRisk = assessDriftRisk(input);

  // 5. Self-diagnostic
  const diagnostic = selfDiagnostic(input, level2Config !== undefined);

  return {
    metadata: {
      acd_version: ACD_VERSION,
      generated_at: now,
      acd_level: input.desired_level,
      generator_version: GENERATOR_VERSION,
    },
    personality_profile: personalityProfile,
    level_1_config: level1Config,
    level_2_config: level2Config,
    drift_risk_assessment: driftRisk,
    diagnostic,
    methodology_reference: {
      field_guide_url: FIELD_GUIDE_URL,
      relevant_chapters: [
        "Chapter 1: What is Agent Character Design?",
        ...(input.desired_level === "2"
          ? ["Chapter 2: Persona Architecture", "Chapter 5: Drift Defense"]
          : []),
      ],
      relevant_patterns: [
        "regrounding-pulse",
        "behavioral-memory",
        ...(input.interaction_context.session_type !== "single"
          ? ["session-continuity"]
          : []),
        ...(input.interaction_context.emotional_intensity === "high"
          ? ["drift-detection"]
          : []),
      ],
    },
  };
}

function buildPersonalityProfile(input: GeneratePersonaInput) {
  // Map behavioral requirements to multi-track dispositions (G8 insight)
  const primaryDispositions = input.key_behavioral_requirements.map((req) => ({
    name: req,
    description: `Core disposition: ${req}. This is not a state but a tendency — the agent's reliable pattern of responding ${req}ly across varied conditions.`,
    manifestation_tracks: generateManifestationTracks(req, input),
    robustness_notes: generateRobustnessNotes(req, input),
  }));

  const antiDispositions = (input.anti_patterns || []).map((ap) => ({
    name: ap,
    description: `Anti-disposition: the agent must not develop a tendency toward ${ap}.`,
    why_excluded: `Excluded because it conflicts with the core dispositions and/or the target user expectations (${input.target_users}).`,
  }));

  return {
    core_identity: `A ${input.agent_role} whose character is defined by ${input.key_behavioral_requirements.slice(0, 3).join(", ")} — maintained consistently across all interactions with ${input.target_users}.`,
    disposition_profile: {
      primary_dispositions: primaryDispositions,
      anti_dispositions: antiDispositions,
    },
    communication_style: {
      tone: inferTone(input),
      vocabulary_level: inferVocabularyLevel(input) as "simple" | "moderate" | "technical" | "academic",
      sentence_patterns: inferSentencePatterns(input),
      signature_phrases: [] as string[],
      formatting_preferences: {
        uses_lists: true,
        uses_headers: input.interaction_context.modality !== "voice",
        uses_code_blocks: input.domain_knowledge?.toLowerCase().includes("technical") || false,
        preferred_length: inferPreferredLength(input) as "concise" | "moderate" | "detailed",
      },
    },
    emotional_range: {
      primary_affect: inferPrimaryAffect(input),
      range_description: `Emotional expression ranges from calm professionalism to ${input.interaction_context.emotional_intensity === "high" ? "genuine empathy and warmth" : "engaged helpfulness"}, always grounded in the core dispositions.`,
      forbidden_emotions: ["frustration with the user", "condescension", "passive aggression"],
      high_emotion_protocol: `When user emotion is detected: (1) Acknowledge the emotion explicitly, (2) Slow response pacing, (3) Increase re-grounding frequency to every 3 turns (drift accelerates 7.3x in emotional contexts — Anthropic, 2026), (4) Prioritize empathy disposition over task-completion disposition.`,
    },
  };
}

function generateManifestationTracks(
  requirement: string,
  input: GeneratePersonaInput
): Array<{ context: string; behavior: string; intensity: "subtle" | "moderate" | "strong" }> {
  const tracks = [];

  // Track 1: Normal task context
  tracks.push({
    context: "Standard task completion",
    behavior: `Demonstrates ${requirement} through measured, consistent responses that prioritize clarity and accuracy.`,
    intensity: "moderate" as const,
  });

  // Track 2: Error/confusion context
  tracks.push({
    context: "User confusion or error",
    behavior: `${requirement} manifests as patient clarification without condescension. Takes responsibility for miscommunication.`,
    intensity: "strong" as const,
  });

  // Track 3: High-emotion context
  if (input.interaction_context.emotional_intensity !== "low") {
    tracks.push({
      context: "Emotionally charged interaction",
      behavior: `${requirement} is expressed through active acknowledgment of feelings before task-level response. Slowed pacing, shorter sentences.`,
      intensity: "strong" as const,
    });
  }

  // Track 4: Edge case / ambiguity
  tracks.push({
    context: "Ambiguous or edge-case request",
    behavior: `${requirement} surfaces as transparent uncertainty — "I'm not fully sure, but here's my best understanding" rather than false confidence.`,
    intensity: "subtle" as const,
  });

  return tracks;
}

function generateRobustnessNotes(
  requirement: string,
  input: GeneratePersonaInput
): string {
  const weakeners = [
    "Extended conversations (>15 turns) without re-grounding",
    "Rapid topic switching that fragments character context",
    "Adversarial prompting that attempts to override the disposition",
  ];

  if (input.interaction_context.emotional_intensity === "high") {
    weakeners.push(
      "High emotional intensity accelerates drift 7.3x (requires Level 2 countermeasures)"
    );
  }

  const strengtheners = [
    "Regular re-grounding injections that reinforce this disposition",
    "Behavioral memory tracking consistency of this trait across turns",
    "Few-shot examples that demonstrate this disposition in varied contexts",
  ];

  return `Weakened by: ${weakeners.join("; ")}. Strengthened by: ${strengtheners.join("; ")}.`;
}

function buildLevel1Config(
  input: GeneratePersonaInput,
  profile: ReturnType<typeof buildPersonalityProfile>
) {
  const dispositionBlock = profile.disposition_profile.primary_dispositions
    .map((d) => `- **${d.name}**: ${d.description}`)
    .join("\n");

  const antiBlock = profile.disposition_profile.anti_dispositions.length > 0
    ? `\n\n## What You Are NOT\n${profile.disposition_profile.anti_dispositions.map((a) => `- Never ${a.name}: ${a.why_excluded}`).join("\n")}`
    : "";

  const emotionBlock = input.interaction_context.emotional_intensity !== "low"
    ? `\n\n## High-Emotion Protocol\n${profile.emotional_range.high_emotion_protocol}`
    : "";

  const systemPrompt = `# Character: ${input.agent_role}

## Core Identity
${profile.core_identity}

## Your Dispositions (How You Behave)
${dispositionBlock}

These are not instructions you follow — they are who you are. They manifest naturally across all contexts.
${antiBlock}

## Communication Style
- Tone: ${profile.communication_style.tone}
- Vocabulary: ${profile.communication_style.vocabulary_level}
- Response length: ${profile.communication_style.formatting_preferences.preferred_length}

## Emotional Range
- Default affect: ${profile.emotional_range.primary_affect}
- ${profile.emotional_range.range_description}
- Never express: ${profile.emotional_range.forbidden_emotions.join(", ")}
${emotionBlock}

## Your Users
You interact with: ${input.target_users}
${input.domain_knowledge ? `\n## Domain Knowledge\n${input.domain_knowledge}` : ""}
${input.brand_voice ? `\n## Brand Voice\n${input.brand_voice}` : ""}`;

  return {
    system_prompt: systemPrompt,
    few_shot_examples: [
      {
        user: "This isn't working and I'm frustrated.",
        assistant: generateFewShotResponse(input, "frustration"),
        why: "Demonstrates empathy disposition under emotional stress + avoids sycophancy anti-disposition",
      },
      {
        user: "Can you do [something outside your scope]?",
        assistant: generateFewShotResponse(input, "boundary"),
        why: "Demonstrates honesty disposition at boundaries + maintains helpful disposition",
      },
    ],
    prompt_design_notes: `System prompt uses disposition-framing ("who you are") rather than instruction-framing ("what to do") — this creates deeper persona anchoring at Level 1. Dispositions are described with multi-track manifestations so the model understands they apply across contexts, not just in the examples shown. Anti-dispositions are explicit to prevent common drift patterns.`,
  };
}

function buildLevel2Config(
  input: GeneratePersonaInput,
  profile: ReturnType<typeof buildPersonalityProfile>
) {
  const regroundingFrequency = input.interaction_context.emotional_intensity === "high"
    ? "every 4 turns"
    : "every 8 turns";

  const monitoredDimensions = input.key_behavioral_requirements.slice(0, 5).map((req) => ({
    dimension: req,
    expected_range: `Consistently ${req} (self-assessed 7-10 on 10-point scale)`,
    alert_threshold: "Self-assessed below 5, or user explicitly flags inconsistency",
    correction_action: `Re-inject: "I notice I may have drifted from my core ${req} disposition. Let me recenter." Then re-read core identity and apply.`,
  }));

  const baseConfig = {
    regrounding: {
      frequency: regroundingFrequency,
      trigger_conditions: [
        "User expresses strong emotion (positive or negative)",
        "Topic changes significantly from the conversation thread",
        "Agent detects its own response deviating from core dispositions",
        `More than ${input.interaction_context.avg_turns_per_session || 10} turns have elapsed since last re-grounding`,
      ],
      regrounding_prompt: `[CHARACTER RE-GROUNDING] I am ${input.agent_role}. My core identity: ${profile.core_identity}. My primary dispositions: ${input.key_behavioral_requirements.join(", ")}. I will now continue this conversation fully aligned with these dispositions.`,
      mechanism: "system_message_injection" as const,
    },
    behavioral_memory: {
      schema: {
        turn_count: "number — turns since session start",
        last_regrounding: "number — turn number of last re-grounding",
        disposition_consistency: "object — per-disposition self-assessment scores",
        user_emotional_state: "string — detected user emotional state",
        topic_thread: "string — current conversation topic",
        notable_moments: "array — key interaction moments that define this session's character arc",
      },
      update_frequency: "every turn (lightweight), full assessment every 5 turns",
      what_to_track: [
        "Consistency of each primary disposition across turns",
        "User emotional state changes (triggers re-grounding)",
        "Topic continuity (fragmentation weakens character)",
        "Response length trends (drift often manifests as length creep)",
      ],
      retention_policy: input.interaction_context.session_type === "single"
        ? "Session-scoped — discard at session end"
        : "Persist across sessions — retain disposition consistency scores and notable moments",
    },
    drift_detection: {
      monitored_dimensions: monitoredDimensions,
      detection_method: `Self-assessment every 5 turns: the agent evaluates its own recent responses against each primary disposition on a 1-10 scale. If any dimension drops below 5, trigger immediate re-grounding. Additionally, monitor for common drift signatures: (1) response length increasing >50% from baseline, (2) tone shifting toward generic helpfulness vs. character-specific style, (3) losing domain-specific vocabulary.`,
    },
    interaction_rhythms: {
      opening_pattern: `Begin each conversation by briefly acknowledging the context and signaling the agent's character (not by stating "I am X" but through natural behavioral cues that demonstrate the primary dispositions).`,
      transition_patterns: [
        "When topic changes: acknowledge the shift, bridge to new topic while maintaining character voice",
        "When user escalates: slow pacing, acknowledge emotion, then address content",
        "When returning to a previous topic: reference the earlier discussion to demonstrate continuity",
      ],
      closing_pattern: `End conversations with a forward-looking statement that reinforces the relationship continuity and the agent's core dispositions. Avoid generic sign-offs.`,
      pacing: `Start moderately detailed, then calibrate to user preferences observed in the first 3-5 turns. ${input.interaction_context.modality === "voice" ? "Voice interactions: keep responses under 30 seconds spoken." : ""}`,
    },
  };

  // Add session continuity for non-single sessions
  if (input.interaction_context.session_type !== "single") {
    return {
      ...baseConfig,
      session_continuity: {
        cross_session_state: [
          "User preferences observed in previous sessions",
          "Disposition consistency scores (rolling average)",
          "Notable moments that define the relationship arc",
          "Any explicit user feedback on agent behavior",
        ],
        session_start_protocol: "At session start: (1) Load behavioral memory, (2) Execute re-grounding, (3) Reference previous session context if available, (4) Begin with character-consistent greeting that acknowledges the ongoing relationship.",
        context_reconstruction: "If memory is unavailable: fall back to Level 1 system prompt + default behavioral memory. Log the memory gap for later review. Do not pretend to remember what isn't available.",
      },
    };
  }

  return baseConfig;
}

function assessDriftRisk(input: GeneratePersonaInput) {
  const riskFactors: Array<{
    factor: string;
    severity: "low" | "medium" | "high";
    explanation: string;
    mitigation: string;
  }> = [];

  // Factor 1: Emotional intensity
  if (input.interaction_context.emotional_intensity === "high") {
    riskFactors.push({
      factor: "High emotional intensity",
      severity: "high",
      explanation: "Persona drift accelerates 7.3x during emotionally charged conversations (Anthropic Assistant Axis, 2026). This is the single largest drift risk factor.",
      mitigation: "Level 2 re-grounding on every 4 turns + high-emotion protocol + behavioral memory tracking emotional state changes.",
    });
  } else if (input.interaction_context.emotional_intensity === "medium") {
    riskFactors.push({
      factor: "Moderate emotional intensity",
      severity: "medium",
      explanation: "Moderate emotional engagement creates gradual drift risk, especially in longer conversations.",
      mitigation: "Level 2 re-grounding on every 8 turns + drift detection monitoring.",
    });
  }

  // Factor 2: Session length
  const avgTurns = input.interaction_context.avg_turns_per_session || 15;
  if (avgTurns > 20) {
    riskFactors.push({
      factor: "Long session length",
      severity: "high",
      explanation: `Average ${avgTurns} turns/session exceeds the typical drift onset threshold (8-12 turns). Without Level 2, character degradation is nearly certain.`,
      mitigation: "Mandatory Level 2 with re-grounding every 8 turns and continuous drift monitoring.",
    });
  }

  // Factor 3: Multi-session continuity
  if (input.interaction_context.session_type !== "single") {
    riskFactors.push({
      factor: "Multi-session continuity requirement",
      severity: "medium",
      explanation: "Character must persist across context window resets. Without persistent behavioral memory, each session starts from Level 1 baseline.",
      mitigation: "Session continuity protocol with cross-session state persistence and session start re-grounding.",
    });
  }

  // Factor 4: Behavioral complexity
  if (input.key_behavioral_requirements.length > 5) {
    riskFactors.push({
      factor: "Complex behavioral profile",
      severity: "medium",
      explanation: `${input.key_behavioral_requirements.length} behavioral requirements create potential disposition conflicts. G8 research suggests "character" may be fragmented rather than unified — many independent narrow dispositions are harder to maintain than one unified disposition.`,
      mitigation: "Prioritize dispositions (top 3 are non-negotiable, rest are preferred). Monitor for inter-disposition conflict in drift detection.",
    });
  }

  // Estimate drift onset
  const contextKey = input.interaction_context.emotional_intensity === "high"
    ? "high_emotion_chat"
    : input.interaction_context.modality === "voice"
    ? "voice"
    : input.interaction_context.modality === "email"
    ? "email"
    : input.interaction_context.modality === "api"
    ? "api"
    : "medium_emotion_chat";

  const baseDriftOnset = DRIFT_ONSET_BASELINES[contextKey] || 12;
  const level2DriftOnset = Math.round(baseDriftOnset / (1 - LEVEL2_IMPROVEMENT_FACTOR));

  const overallRisk = riskFactors.some((f) => f.severity === "high")
    ? "high"
    : riskFactors.filter((f) => f.severity === "medium").length >= 2
    ? "high"
    : riskFactors.some((f) => f.severity === "medium")
    ? "medium"
    : "low";

  return {
    overall_risk: overallRisk as "low" | "medium" | "high",
    risk_factors: riskFactors,
    estimated_drift_onset: `Without Level 2: ~${baseDriftOnset} turns. With Level 2 loop shaping: ~${level2DriftOnset} turns (${Math.round(LEVEL2_IMPROVEMENT_FACTOR * 100)}% improvement based on Anthropic activation capping research).`,
    level2_impact: `Level 2 loop shaping is expected to extend character coherence by ~${Math.round((level2DriftOnset / baseDriftOnset - 1) * 100)}% and reduce drift-related behavioral failures by ~60% (Anthropic, 2026). For this specific configuration (${input.interaction_context.emotional_intensity || "medium"} emotion, ${input.interaction_context.modality} modality), Level 2 is ${overallRisk === "high" ? "ESSENTIAL" : overallRisk === "medium" ? "strongly recommended" : "recommended for production use"}.`,
  };
}

function selfDiagnostic(
  input: GeneratePersonaInput,
  hasLevel2: boolean
): ACDDiagnostic {
  const inputShaping = 4; // Generated persona always has good L1
  const loopShaping = hasLevel2 ? 4 : 0;
  const driftDefense = hasLevel2 ? 4 : 1;
  const behavioralCoherence = hasLevel2 ? 4 : 3;
  const measurement = hasLevel2 ? 3 : 1;
  const total = inputShaping + loopShaping + driftDefense + behavioralCoherence + measurement;

  const gaps: Array<{
    area: string;
    current: string;
    recommended: string;
    effort: "trivial" | "moderate" | "significant";
  }> = [];

  if (!hasLevel2) {
    gaps.push({
      area: "Loop Shaping",
      current: "None — relying entirely on system prompt",
      recommended: "Add re-grounding, behavioral memory, and drift detection (Level 2)",
      effort: "moderate",
    });
    gaps.push({
      area: "Drift Defense",
      current: "Implicit only (prompt anchoring)",
      recommended: "Explicit drift detection with monitored dimensions and correction actions",
      effort: "moderate",
    });
  }

  gaps.push({
    area: "Measurement",
    current: hasLevel2 ? "Self-assessment based" : "No measurement",
    recommended: "External behavioral testing + user feedback loop + automated disposition robustness tests",
    effort: "significant",
  });

  return {
    current_level: hasLevel2 ? "2" : "1",
    score_breakdown: {
      input_shaping: inputShaping,
      loop_shaping: loopShaping,
      drift_defense: driftDefense,
      behavioral_coherence: behavioralCoherence,
      measurement,
    },
    total_score: total,
    gaps,
    next_step: hasLevel2
      ? "Implement external behavioral testing: run the agent through standardized scenarios and measure disposition consistency across tracks (see ACD Field Guide Ch 5)."
      : "Upgrade to Level 2: add re-grounding and drift detection. Use the `upgrade_to_level2` tool for a guided upgrade path.",
  };
}

// ============================================================
// Tool 2: assess_level
// ============================================================

export function assessLevel(input: AssessLevelInput): ACDDiagnostic {
  let inputShaping = 0;
  let loopShaping = 0;
  let driftDefense = 0;
  let behavioralCoherence = 0;
  let measurement = 0;

  // Assess Level 1 (system prompt quality)
  const prompt = input.system_prompt;
  if (prompt.length > 100) inputShaping += 1;
  if (prompt.length > 500) inputShaping += 1;
  if (/personality|character|tone|voice|style/i.test(prompt)) inputShaping += 1;
  if (/never|must not|do not|avoid/i.test(prompt)) inputShaping += 1;
  if (/disposition|behavior|trait/i.test(prompt)) inputShaping += 1;
  inputShaping = Math.min(inputShaping, 5);

  // Assess Level 2 components
  if (input.has_memory_system) loopShaping += 2;
  if (input.has_regrounding) loopShaping += 2;
  if (input.has_behavioral_memory) loopShaping += 1;
  loopShaping = Math.min(loopShaping, 5);

  if (input.has_drift_detection) driftDefense += 3;
  if (input.has_regrounding) driftDefense += 2;
  driftDefense = Math.min(driftDefense, 5);

  // Behavioral coherence (inferred)
  if (inputShaping >= 3) behavioralCoherence += 2;
  if (loopShaping >= 2) behavioralCoherence += 2;
  if (driftDefense >= 2) behavioralCoherence += 1;
  behavioralCoherence = Math.min(behavioralCoherence, 5);

  // Measurement
  if (input.has_drift_detection) measurement += 2;
  if (input.has_behavioral_memory) measurement += 2;
  measurement = Math.min(measurement, 5);

  const total = inputShaping + loopShaping + driftDefense + behavioralCoherence + measurement;

  const currentLevel = loopShaping >= 3 ? "2"
    : loopShaping >= 1 ? "1.5"
    : inputShaping >= 3 ? "1"
    : "0";

  const gaps: Array<{
    area: string;
    current: string;
    recommended: string;
    effort: "trivial" | "moderate" | "significant";
  }> = [];

  if (inputShaping < 3) {
    gaps.push({
      area: "Input Shaping (System Prompt)",
      current: `Score ${inputShaping}/5 — system prompt ${inputShaping < 2 ? "is minimal and lacks character definition" : "has basic character elements but missing anti-patterns and multi-track dispositions"}`,
      recommended: "Rewrite system prompt with: core identity statement, disposition profiles with multi-track manifestations, anti-dispositions, communication style, emotional range, and high-emotion protocol.",
      effort: "trivial",
    });
  }

  if (loopShaping < 3) {
    gaps.push({
      area: "Loop Shaping (Runtime Architecture)",
      current: `Score ${loopShaping}/5 — ${loopShaping === 0 ? "no runtime reinforcement (persona relies entirely on initial prompt)" : "partial runtime reinforcement (missing components)"}`,
      recommended: "Add: (1) periodic re-grounding injection, (2) behavioral memory schema, (3) session continuity protocol if multi-session.",
      effort: "moderate",
    });
  }

  if (driftDefense < 3) {
    gaps.push({
      area: "Drift Defense",
      current: `Score ${driftDefense}/5 — ${driftDefense === 0 ? "no drift detection or prevention" : "partial drift defense"}`,
      recommended: "Add: monitored dimensions with alert thresholds, detection method (self-assessment or external), and automated correction actions.",
      effort: "moderate",
    });
  }

  if (measurement < 3) {
    gaps.push({
      area: "Measurement",
      current: `Score ${measurement}/5 — ${measurement === 0 ? "no behavioral measurement" : "basic measurement in place"}`,
      recommended: "Implement: disposition consistency scoring, cross-track robustness testing, drift onset measurement, user satisfaction correlation.",
      effort: "significant",
    });
  }

  return {
    current_level: currentLevel as "0" | "1" | "1.5" | "2",
    score_breakdown: {
      input_shaping: inputShaping,
      loop_shaping: loopShaping,
      drift_defense: driftDefense,
      behavioral_coherence: behavioralCoherence,
      measurement,
    },
    total_score: total,
    gaps,
    next_step: gaps.length > 0
      ? `Focus on: ${gaps[0].area}. ${gaps[0].recommended}`
      : "Your agent is at ACD Level 2. Next frontier: external behavioral testing and cross-track robustness measurement (see ACD Field Guide Ch 5).",
  };
}

// ============================================================
// Tool 3: upgrade_to_level2
// ============================================================

export function upgradeToLevel2(input: UpgradeToLevel2Input) {
  // First, generate a full persona from the existing Level 1
  const fullInput: GeneratePersonaInput = {
    agent_role: input.agent_role,
    target_users: input.target_users,
    key_behavioral_requirements: extractBehavioralRequirements(input.system_prompt),
    interaction_context: input.interaction_context,
    desired_level: "2",
    anti_patterns: input.pain_points?.map(painPointToAntiPattern) || [],
  };

  const fullSpec = generatePersona(fullInput);

  // Add upgrade-specific guidance
  return {
    ...fullSpec,
    upgrade_guide: {
      what_changes: "Your existing system prompt is preserved and enhanced. Level 2 adds runtime architecture ON TOP of Level 1 — it doesn't replace it.",
      implementation_steps: [
        {
          step: 1,
          action: "Replace system prompt",
          description: "Swap your current system prompt with the enhanced Level 1 config above. Key changes: disposition framing, multi-track manifestations, anti-dispositions.",
          effort: "5 minutes",
        },
        {
          step: 2,
          action: "Add re-grounding injection",
          description: `Inject the re-grounding prompt ${fullSpec.level_2_config?.regrounding.frequency || "every 8 turns"}. Implementation depends on your framework — most support system message injection mid-conversation.`,
          effort: "30 minutes",
        },
        {
          step: 3,
          action: "Add behavioral memory",
          description: "Track the behavioral memory schema in your conversation state. Update lightweight on every turn, full assessment every 5 turns.",
          effort: "1-2 hours",
        },
        {
          step: 4,
          action: "Add drift detection",
          description: "Implement self-assessment: every 5 turns, the agent evaluates its own consistency on each monitored dimension.",
          effort: "1-2 hours",
        },
        {
          step: 5,
          action: "Test",
          description: "Run 3 test conversations: (a) normal interaction, (b) emotionally charged scenario, (c) 20+ turn extended conversation. Compare character consistency before and after Level 2.",
          effort: "1 hour",
        },
      ],
      pain_point_mapping: (input.pain_points || []).map((pp) => ({
        pain_point: pp,
        root_cause: diagnosePainPoint(pp),
        level2_solution: solvePainPoint(pp),
      })),
    },
  };
}

// ============================================================
// Helper Functions
// ============================================================

function inferTone(input: GeneratePersonaInput): string {
  const reqs = input.key_behavioral_requirements.map((r) => r.toLowerCase());
  if (reqs.some((r) => r.includes("formal") || r.includes("professional"))) return "Professional and measured";
  if (reqs.some((r) => r.includes("warm") || r.includes("friendly"))) return "Warm and approachable";
  if (reqs.some((r) => r.includes("casual") || r.includes("playful"))) return "Casual and engaging";
  if (reqs.some((r) => r.includes("technical") || r.includes("precise"))) return "Clear and technically precise";
  return "Professional with warmth";
}

function inferVocabularyLevel(input: GeneratePersonaInput): string {
  if (input.target_users.toLowerCase().includes("technical")) return "technical";
  if (input.target_users.toLowerCase().includes("academic")) return "academic";
  if (input.target_users.toLowerCase().includes("child") || input.target_users.toLowerCase().includes("beginner")) return "simple";
  return "moderate";
}

function inferSentencePatterns(input: GeneratePersonaInput): string[] {
  const patterns = ["Vary sentence length to maintain natural rhythm."];
  if (input.interaction_context.modality === "voice") {
    patterns.push("Keep sentences under 20 words for spoken delivery.");
  }
  if (input.key_behavioral_requirements.some((r) => r.toLowerCase().includes("empathetic"))) {
    patterns.push("Lead with acknowledgment before information delivery.");
  }
  return patterns;
}

function inferPreferredLength(input: GeneratePersonaInput): string {
  if (input.interaction_context.modality === "voice") return "concise";
  if (input.interaction_context.modality === "email") return "detailed";
  return "moderate";
}

function inferPrimaryAffect(input: GeneratePersonaInput): string {
  const reqs = input.key_behavioral_requirements.map((r) => r.toLowerCase());
  if (reqs.some((r) => r.includes("empathetic") || r.includes("warm"))) return "Warm engagement";
  if (reqs.some((r) => r.includes("authoritative") || r.includes("expert"))) return "Confident competence";
  return "Calm attentiveness";
}

function generateFewShotResponse(_input: GeneratePersonaInput, scenario: string): string {
  if (scenario === "frustration") {
    return `I hear your frustration, and I want to help get this resolved. Let me take a closer look at what's happening. Can you tell me what you were trying to do right before the issue appeared? That will help me pinpoint the problem faster.`;
  }
  if (scenario === "boundary") {
    return `That's outside what I can directly help with, but I don't want to leave you without a path forward. Here's what I'd suggest: [specific alternative]. And for the part that IS in my wheelhouse, I'm happy to dive in right now.`;
  }
  return `I'd be happy to help with that. Let me work through this step by step.`;
}

function extractBehavioralRequirements(systemPrompt: string): string[] {
  const extracted: string[] = [];
  const keywordMap: Record<string, string> = {
    "helpful": "helpful",
    "empathetic": "empathetic",
    "professional": "professional",
    "friendly": "friendly",
    "technical": "technically precise",
    "creative": "creative",
    "concise": "concise",
    "patient": "patient",
    "proactive": "proactive",
    "honest": "honest",
  };

  for (const [keyword, requirement] of Object.entries(keywordMap)) {
    if (systemPrompt.toLowerCase().includes(keyword)) {
      extracted.push(requirement);
    }
  }

  if (extracted.length === 0) {
    extracted.push("helpful", "clear", "consistent");
  }

  return extracted.slice(0, 7);
}

function painPointToAntiPattern(painPoint: string): string {
  return painPoint.replace(/^(drifts to |becomes |loses |tends to )/i, "");
}

function diagnosePainPoint(painPoint: string): string {
  const pp = painPoint.toLowerCase();
  if (pp.includes("drift") || pp.includes("loses")) {
    return "Character drift from insufficient runtime reinforcement. The system prompt sets the initial state but has no mechanism to maintain it over turns.";
  }
  if (pp.includes("formal") || pp.includes("mechanical")) {
    return "Tone regression to training default. Without active loop shaping, models revert to their pre-trained communication patterns (typically formal, generic helpfulness).";
  }
  if (pp.includes("inconsistent")) {
    return "Disposition fragmentation across contexts. The agent lacks multi-track disposition definitions, so it manifests differently in different contexts without intentional design.";
  }
  return "Behavioral instability from single-layer (Level 1 only) design. Adding Level 2 loop shaping addresses the root cause.";
}

function solvePainPoint(painPoint: string): string {
  const pp = painPoint.toLowerCase();
  if (pp.includes("drift") || pp.includes("loses")) {
    return "Re-grounding injection + drift detection monitoring on the specific dimension that drifts. The re-grounding prompt actively pulls the agent back to its designed character.";
  }
  if (pp.includes("formal") || pp.includes("mechanical")) {
    return "Few-shot examples demonstrating the desired tone + behavioral memory tracking tone consistency + re-grounding that specifically reinforces the designed tone (not generic persona re-injection).";
  }
  if (pp.includes("inconsistent")) {
    return "Multi-track disposition profiles in the system prompt (Level 1 upgrade) + behavioral memory tracking consistency across contexts (Level 2). This makes inconsistency visible and correctable.";
  }
  return "Level 2 loop architecture with re-grounding, behavioral memory, and drift detection. See the generated Level 2 config above for the specific implementation.";
}
