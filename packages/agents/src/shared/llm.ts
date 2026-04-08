import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

export async function callLLM(system: string, user: string): Promise<string> {
  const response = await getClient().messages.create({
    model: "claude-opus-4-6",
    max_tokens: 8192,
    temperature: 0.2,
    system,
    messages: [
      {
        role: "user",
        content: user,
      },
    ],
  });

  const block = response.content[0];

  if (block.type !== "text") {
    throw new Error("Unexpected response format from Claude");
  }

  return block.text;
}
