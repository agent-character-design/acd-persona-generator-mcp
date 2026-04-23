#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  GeneratePersonaInputSchema,
  AssessLevelInputSchema,
  UpgradeToLevel2InputSchema,
} from "./schemas.js";
import { generatePersona, assessLevel, upgradeToLevel2 } from "./generator.js";

const server = new McpServer({
  name: "acd-persona-generator",
  version: "0.1.0",
});

// ============================================================
// Tool: generate_persona
// ============================================================

server.tool(
  "generate_persona",
  `Generate a complete ACD-compliant agent persona specification.

Unlike "generate a system prompt" tools, this outputs a full character architecture:
- Personality profile with multi-track dispositions
- Level 1 config (system prompt + few-shot examples)
- Level 2 config (re-grounding, behavioral memory, drift detection, interaction rhythms)
- Drift risk assessment with mitigation strategies
- Self-diagnostic with ACD Score

Based on the Agent Character Design methodology: https://github.com/agent-character-design/agent-character-design`,
  GeneratePersonaInputSchema.shape,
  async (params) => {
    try {
      const input = GeneratePersonaInputSchema.parse(params);
      const result = generatePersona(input);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error generating persona: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// ============================================================
// Tool: assess_level
// ============================================================

server.tool(
  "assess_level",
  `Assess an existing agent's ACD level and identify gaps.

Input your agent's current configuration (system prompt + which Level 2 components exist).
Get back: current ACD level (0/1/1.5/2), score breakdown across 5 dimensions, specific gaps with effort estimates, and the single most impactful next step.

This is the "diagnostic" tool — use it before generate_persona or upgrade_to_level2.`,
  AssessLevelInputSchema.shape,
  async (params) => {
    try {
      const input = AssessLevelInputSchema.parse(params);
      const result = assessLevel(input);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error assessing level: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// ============================================================
// Tool: upgrade_to_level2
// ============================================================

server.tool(
  "upgrade_to_level2",
  `Upgrade an existing Level 1 agent to ACD Level 2.

Input your current system prompt + interaction context.
Get back: enhanced system prompt + complete Level 2 loop architecture + step-by-step implementation guide + pain point diagnosis.

Most impactful for agents experiencing: persona drift, tone regression, behavioral inconsistency, or character breakdown in emotional conversations.`,
  UpgradeToLevel2InputSchema.shape,
  async (params) => {
    try {
      const input = UpgradeToLevel2InputSchema.parse(params);
      const result = upgradeToLevel2(input);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error upgrading to Level 2: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// ============================================================
// Resources: ACD Methodology Reference
// ============================================================

server.resource(
  "acd://methodology/three-layer-model",
  "acd://methodology/three-layer-model",
  async () => ({
    contents: [
      {
        uri: "acd://methodology/three-layer-model",
        mimeType: "text/markdown",
        text: `# The Three-Layer Shaping Model

ACD's core insight: there are exactly three timescales at which you can shape an agent's behavior.

## Level 1: Input Shaping (Prompt)
- What: System prompt, persona description, few-shot examples
- When: At conversation start
- Cost: Free
- Durability: Fragile — degrades after 8-12 turns
- Metaphor: Writing a character description on a sticky note

## Level 2: Loop Shaping (Architecture)
- What: Re-grounding, behavioral memory, drift detection, interaction rhythms
- When: Continuously during conversation
- Cost: Moderate (engineering effort)
- Durability: Robust — maintains character across extended interactions
- Metaphor: Building habits and routines for the character

## Level 3: Prior Shaping (Training)
- What: Fine-tuning, RLHF, DPO
- When: Before deployment
- Cost: High ($10K-$100K+)
- Durability: Permanent (until retrained)
- Metaphor: Rewiring the character's instincts

## Key Insight
You cannot substitute more Level 1 for the absence of Level 2. A 10,000-token system prompt does not equal a well-designed behavioral memory system. They operate on different mechanisms.

Source: ACD Field Guide, Chapter 1
https://github.com/agent-character-design/agent-character-design`,
      },
    ],
  })
);

// ============================================================
// Prompts: Guided workflows
// ============================================================

server.prompt(
  "design_agent_character",
  `Guided workflow for designing an agent's character using ACD methodology.
Walk through: role definition → user analysis → disposition design → Level selection → implementation.`,
  () => ({
    messages: [
      {
        role: "user" as const,
        content: {
          type: "text" as const,
          text: `I want to design a character for an AI agent using the Agent Character Design (ACD) methodology. Please guide me through the process:

1. First, help me define the agent's role and target users
2. Then, identify the key behavioral dispositions (not just traits — actual tendencies-to-behave-in-certain-ways)
3. Assess the interaction context (modality, session type, emotional intensity)
4. Recommend an ACD Level (1 or 2) based on the context
5. Generate the full persona spec using the generate_persona tool

Let's start: What is the agent's primary role?`,
        },
      },
    ],
  })
);

server.prompt(
  "diagnose_character_drift",
  `Diagnose why an agent is experiencing character drift and get targeted fixes.`,
  () => ({
    messages: [
      {
        role: "user" as const,
        content: {
          type: "text" as const,
          text: `My AI agent is experiencing character drift — it starts conversations well but gradually loses its designed personality. Help me diagnose the issue:

1. First, I'll share the agent's current system prompt → use assess_level to diagnose
2. Then, describe the specific drift symptoms I'm seeing
3. Use upgrade_to_level2 to generate a targeted fix

Let's start: Please share your agent's current system prompt.`,
        },
      },
    ],
  })
);

// ============================================================
// Start Server
// ============================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("ACD Persona Generator MCP server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
