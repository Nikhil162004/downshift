// Tiny OpenAI-compatible mock for local verification of the intake flow.
// Usage: node scripts/mock-llm.mjs [port] [mode: valid|garbage|slow]
import http from "node:http";

const port = Number(process.argv[2] ?? 3999);
const mode = process.argv[3] ?? "valid";

const VALID = {
  lines: [
    {
      name: "Support bot",
      model: "gpt-6.3-astra",
      requestsPerMonth: 40000,
      avgInputTokens: 2500,
      avgOutputTokens: 300,
      task: "chat",
      quality: "good-enough",
      cacheableShare: 0.7,
      batchableShare: 0,
      inferredFields: ["avgInputTokens", "avgOutputTokens", "cacheableShare"],
    },
    {
      name: "Nightly ticket tagging",
      model: "gpt-6.1-terra",
      requestsPerMonth: 200000,
      avgInputTokens: 600,
      avgOutputTokens: 50,
      task: "classification",
      quality: "cheapest",
      cacheableShare: 0,
      batchableShare: 1,
      inferredFields: ["avgInputTokens", "avgOutputTokens", "batchableShare"],
    },
  ],
  questions: ["Roughly how many tokens is the system prompt?"],
};

const server = http.createServer((req, res) => {
  if (req.method !== "POST" || !req.url.endsWith("/chat/completions")) {
    res.writeHead(404).end();
    return;
  }
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const content =
      mode === "garbage"
        ? "Sure! Here's my best guess: the workload has 40000 requests and uses GPT."
        : JSON.stringify(VALID);
    const respond = () => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          id: "mock",
          choices: [{ message: { role: "assistant", content } }],
          usage: { prompt_tokens: 1200, completion_tokens: 420 },
        }),
      );
    };
    if (mode === "slow") setTimeout(respond, 25_000);
    else respond();
  });
});

server.listen(port, "0.0.0.0", () => console.log(`mock LLM on :${port} mode=${mode}`));
