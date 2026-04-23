import { describe, it, expect } from "vitest";
import { generatePersona, assessLevel, upgradeToLevel2 } from "../src/generator.js";

describe("generate_persona", () => {
  it("generates a complete Level 1 spec", () => {
    const result = generatePersona({
      agent_role: "Customer support agent",
      target_users: "Enterprise B2B customers",
      key_behavioral_requirements: ["empathetic", "technically precise"],
      interaction_context: {
        modality: "chat",
        session_type: "multi-session",
      },
      desired_level: "1",
    });

    expect(result.metadata.acd_level).toBe("1");
    expect(result.personality_profile.core_identity).toContain("Customer support");
    expect(result.level_1_config.system_prompt).toBeTruthy();
    expect(result.level_2_config).toBeUndefined();
    expect(result.drift_risk_assessment).toBeTruthy();
    expect(result.diagnostic.current_level).toBe("1");
  });

  it("generates a complete Level 2 spec with loop architecture", () => {
    const result = generatePersona({
      agent_role: "AI companion for elderly care",
      target_users: "Elderly individuals (65+) with limited tech experience",
      key_behavioral_requirements: ["warm", "patient", "clear", "encouraging"],
      interaction_context: {
        modality: "voice",
        session_type: "continuous",
        avg_turns_per_session: 30,
        emotional_intensity: "high",
      },
      desired_level: "2",
      anti_patterns: ["condescension", "rushing", "technical jargon"],
    });

    expect(result.metadata.acd_level).toBe("2");
    expect(result.level_2_config).toBeTruthy();
    expect(result.level_2_config!.regrounding.frequency).toBe("every 4 turns");
    expect(result.drift_risk_assessment.overall_risk).toBe("high");
    expect(result.personality_profile.disposition_profile.anti_dispositions.length).toBe(3);
  });

  it("includes multi-track dispositions (G8 disposition engineering)", () => {
    const result = generatePersona({
      agent_role: "Coding assistant",
      target_users: "Senior software engineers",
      key_behavioral_requirements: ["precise", "proactive"],
      interaction_context: {
        modality: "chat",
        session_type: "single",
        emotional_intensity: "low",
      },
      desired_level: "2",
    });

    const dispositions = result.personality_profile.disposition_profile.primary_dispositions;
    expect(dispositions[0].manifestation_tracks.length).toBeGreaterThan(1);
    const tracks = dispositions[0].manifestation_tracks;
    const contexts = tracks.map((t) => t.context);
    expect(new Set(contexts).size).toBe(contexts.length);
  });

  it("references Anthropic research data in drift risk assessment", () => {
    const result = generatePersona({
      agent_role: "Therapist chatbot",
      target_users: "Individuals seeking mental health support",
      key_behavioral_requirements: ["empathetic", "non-judgmental", "safe"],
      interaction_context: {
        modality: "chat",
        session_type: "multi-session",
        emotional_intensity: "high",
      },
      desired_level: "2",
    });

    const riskText = JSON.stringify(result.drift_risk_assessment);
    expect(riskText).toContain("7.3x");
    expect(riskText).toContain("60%");
  });
});

describe("assess_level", () => {
  it("correctly identifies Level 0 (minimal prompt)", () => {
    const result = assessLevel({
      system_prompt: "You are helpful.",
      has_memory_system: false,
      has_drift_detection: false,
      has_regrounding: false,
      has_behavioral_memory: false,
    });

    expect(result.current_level).toBe("0");
    expect(result.total_score).toBeLessThan(10);
    expect(result.gaps.length).toBeGreaterThan(0);
  });

  it("correctly identifies Level 1 (good prompt, no loop)", () => {
    const result = assessLevel({
      system_prompt: `You are a customer support agent with a warm, professional personality.
      Your character traits: empathetic, precise, proactive.
      You must never be condescending or dismissive.
      Your tone is warm but professional. You avoid jargon.
      When handling frustrated customers, acknowledge their feelings first.`,
      has_memory_system: false,
      has_drift_detection: false,
      has_regrounding: false,
      has_behavioral_memory: false,
    });

    expect(result.current_level).toBe("1");
    expect(result.score_breakdown.input_shaping).toBeGreaterThanOrEqual(3);
    expect(result.score_breakdown.loop_shaping).toBe(0);
  });

  it("correctly identifies Level 2 (full architecture)", () => {
    const result = assessLevel({
      system_prompt: `You are a customer support agent with a warm, professional personality.
      Your character dispositions: empathetic, precise, proactive.
      Your behavioral traits manifest differently across contexts.
      You must never be condescending or dismissive.
      Avoid being sycophantic.`,
      has_memory_system: true,
      has_drift_detection: true,
      has_regrounding: true,
      has_behavioral_memory: true,
    });

    expect(result.current_level).toBe("2");
    expect(result.total_score).toBeGreaterThanOrEqual(15);
  });
});

describe("upgrade_to_level2", () => {
  it("generates upgrade guide with implementation steps", () => {
    const result = upgradeToLevel2({
      system_prompt: "You are a friendly customer support agent. Be helpful and empathetic.",
      agent_role: "Customer support agent",
      target_users: "B2B enterprise customers",
      interaction_context: {
        modality: "chat",
        session_type: "multi-session",
        emotional_intensity: "medium",
      },
      pain_points: ["drifts to overly formal tone after 10 turns", "loses empathy during technical discussions"],
    });

    expect(result.upgrade_guide).toBeTruthy();
    expect(result.upgrade_guide.implementation_steps.length).toBe(5);
    expect(result.upgrade_guide.pain_point_mapping.length).toBe(2);
    expect(result.level_2_config).toBeTruthy();
  });
});
