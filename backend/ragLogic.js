import fs from "node:fs/promises";
import path from "node:path";
import pdf from "pdf-parse";
import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { VectorStore } from "./vectorStore.js";

const provider = (process.env.AI_PROVIDER || "openai").toLowerCase();
let openaiClient = null;
let geminiClient = null;
const vectorStore = new VectorStore();
let initialized = false;
const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://localhost:11434";
const MAJOR_DOMAINS = [
  {
    key: "programming-fundamentals",
    label: "Programming Fundamentals",
    keywords: [
      "programming",
      "c",
      "c++",
      "java",
      "python",
      "oop",
      "object oriented",
      "debugging",
      "data structures",
      "algorithms",
      "array",
      "linked list",
      "stack",
      "queue",
      "tree",
      "graph",
      "recursion",
      "time complexity",
      "html",
      "css",
      "javascript",
      "react",
      "node",
      "api",
      "flexbox",
      "grid",
      "animation",
      "transition",
      "responsive",
      "accessibility",
      "ux",
      "git",
      "github",
      "version control",
      "deployment",
    ],
  },
  {
    key: "artificial-intelligence-and-emerging-tech",
    label: "Artificial Intelligence & Emerging Tech",
    keywords: [
      "ai",
      "artificial intelligence",
      "machine learning",
      "deep learning",
      "nlp",
      "computer vision",
      "supervised",
      "unsupervised",
      "regression",
      "classification",
      "model training",
      "prompt engineering",
      "prompt",
      "productivity",
      "cybersecurity",
      "password",
      "phishing",
      "data privacy",
    ],
  },
  {
    key: "student-and-academic-domains",
    label: "Student & Academic Domains",
    keywords: [
      "college",
      "admission",
      "courses",
      "departments",
      "fee",
      "hostel",
      "campus",
      "study",
      "exam",
      "notes",
      "note taking",
      "time management",
      "mathematics",
      "physics",
      "computer science theory",
    ],
  },
  {
    key: "career-and-professional-guidance",
    label: "Career & Professional Guidance",
    keywords: [
      "interview",
      "hr",
      "technical interview",
      "behavioral",
      "group discussion",
      "resume",
      "portfolio",
      "linkedin",
      "career",
      "skills",
      "internship",
      "job",
    ],
  },
  {
    key: "health-and-lifestyle",
    label: "Health & Lifestyle",
    keywords: [
      "health",
      "healthy habits",
      "exercise",
      "nutrition",
      "sleep",
      "mental wellness",
      "stress",
      "mindfulness",
      "productivity habits",
    ],
  },
  {
    key: "finance-and-daily-life",
    label: "Finance & Daily Life",
    keywords: [
      "personal finance",
      "saving",
      "budgeting",
      "investing",
      "digital payment",
      "money",
      "daily life",
      "goal setting",
      "time organization",
    ],
  },
  {
    key: "entertainment-and-hobbies",
    label: "Entertainment & Hobbies",
    keywords: [
      "gaming",
      "game strategies",
      "pc performance",
      "gaming setup",
      "movies",
      "entertainment",
      "shows",
      "genre",
      "music",
      "playlist",
      "artist",
      "hobby",
    ],
  },
  {
    key: "travel-and-local-guidance",
    label: "Travel & Local Guidance",
    keywords: [
      "travel",
      "packing",
      "budget travel",
      "travel safety",
      "nearby places",
      "local transport",
      "food recommendations",
      "trip",
    ],
  },
  {
    key: "general",
    label: "General",
    keywords: [],
  },
];

const DOMAIN_LABELS = Object.fromEntries(
  MAJOR_DOMAINS.map((domain) => [domain.key, domain.label])
);

const DOMAIN_KEYWORDS = Object.fromEntries(
  MAJOR_DOMAINS.map((domain) => [domain.key, domain.keywords || []])
);

const DOMAIN_SYNONYMS = {
  "programming-fundamentals": [
    "dsa",
    "data structure",
    "algorithm",
    "coding",
    "debug",
    "web development",
    "frontend",
    "backend",
    "api",
    "react",
    "javascript",
    "python",
    "java",
    "c++",
    "c language",
    "git",
    "github",
  ],
  "artificial-intelligence-and-emerging-tech": [
    "llm",
    "genai",
    "artificial intelligence",
    "machine learning",
    "deep learning",
    "nlp",
    "computer vision",
    "prompt",
    "cybersecurity",
  ],
  "student-and-academic-domains": [
    "student",
    "college",
    "admission",
    "exam",
    "study",
    "notes",
    "mathematics",
    "physics",
  ],
  "career-and-professional-guidance": [
    "career",
    "interview",
    "resume",
    "portfolio",
    "linkedin",
    "internship",
    "job",
  ],
  "health-and-lifestyle": [
    "health",
    "exercise",
    "nutrition",
    "sleep",
    "stress",
    "wellness",
    "mindfulness",
  ],
  "finance-and-daily-life": [
    "finance",
    "budget",
    "saving",
    "invest",
    "payment",
    "productivity",
    "goals",
  ],
  "entertainment-and-hobbies": [
    "game",
    "gaming",
    "movie",
    "show",
    "music",
    "playlist",
    "hobby",
  ],
  "travel-and-local-guidance": [
    "travel",
    "trip",
    "packing",
    "local",
    "transport",
    "nearby",
    "food",
  ],
};

const getOpenAIClient = () => {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is missing for OpenAI provider.");
  }
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
};

const getGeminiClient = () => {
  if (!process.env.GOOGLE_API_KEY) {
    throw new Error("GOOGLE_API_KEY is missing for Gemini provider.");
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
  }
  return geminiClient;
};

const ollamaRequest = async (endpoint, payload) => {
  const response = await fetch(`${OLLAMA_HOST}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ollama request failed: ${response.status} ${errorText}`);
  }

  return response.json();
};

const chunkText = (text, chunkSize = 600, overlap = 80) => {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];

  const chunks = [];
  let start = 0;
  while (start < clean.length) {
    const end = Math.min(start + chunkSize, clean.length);
    chunks.push(clean.slice(start, end));
    start += chunkSize - overlap;
  }
  return chunks;
};

const getEmbedding = async (input) => {
  if (provider === "gemini") {
    const modelName = process.env.EMBEDDING_MODEL || "text-embedding-004";
    const embeddingModel = getGeminiClient().getGenerativeModel({ model: modelName });
    const result = await embeddingModel.embedContent(input);
    return result.embedding.values;
  }

  if (provider === "ollama") {
    const modelName = process.env.EMBEDDING_MODEL || "nomic-embed-text";
    const result = await ollamaRequest("/api/embeddings", {
      model: modelName,
      prompt: input,
    });
    return result.embedding;
  }

  const modelName = process.env.EMBEDDING_MODEL || "text-embedding-3-small";
  const response = await getOpenAIClient().embeddings.create({ model: modelName, input });
  return response.data[0].embedding;
};

const generateAnswerFromContext = async (question, context) => {
  const prompt = `You are a domain-specific assistant. Answer only from provided context. If context is insufficient, say what is missing briefly.\n\nQuestion: ${question}\n\nRetrieved context:\n${context}`;

  if (provider === "gemini") {
    const modelName = process.env.LLM_MODEL || "gemini-1.5-flash";
    const model = getGeminiClient().getGenerativeModel({ model: modelName });
    const response = await model.generateContent(prompt);
    return response.response.text().trim();
  }

  if (provider === "ollama") {
    const modelName = process.env.LLM_MODEL || "qwen2.5";
    const response = await ollamaRequest("/api/chat", {
      model: modelName,
      messages: [
        {
          role: "system",
          content:
            "You are a domain-specific assistant. Answer only from provided context. If context is insufficient, say what is missing briefly.",
        },
        {
          role: "user",
          content: `Question: ${question}\n\nRetrieved context:\n${context}`,
        },
      ],
      stream: false,
    });

    return response?.message?.content?.trim() || "No answer generated.";
  }

  const modelName = process.env.LLM_MODEL || "gpt-4o-mini";
  const completion = await getOpenAIClient().chat.completions.create({
    model: modelName,
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content:
          "You are a domain-specific assistant. Answer only from provided context. If context is insufficient, say what is missing briefly.",
      },
      {
        role: "user",
        content: `Question: ${question}\n\nRetrieved context:\n${context}`,
      },
    ],
  });

  return completion.choices[0]?.message?.content?.trim() || "No answer generated.";
};

const parsePdfIfExists = async (filePath) => {
  try {
    const buffer = await fs.readFile(filePath);
    const parsed = await pdf(buffer);
    return parsed.text || "";
  } catch {
    return "";
  }
};

const normalizeDomainKey = (value) => {
  if (!value || typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase().replace(/\s+/g, "-");
  const domainExists = MAJOR_DOMAINS.some((domain) => domain.key === normalized);
  return domainExists ? normalized : null;
};

const countPhraseMatches = (text, phrase) => {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`\\b${escaped}\\b`, "g");
  const matches = text.match(regex);
  return matches ? matches.length : 0;
};

const detectDomainFromQuestion = (question) => {
  const text = (question || "").toLowerCase();
  const scoreByDomain = new Map();

  MAJOR_DOMAINS.filter((domain) => domain.key !== "general").forEach(({ key }) => {
    const keywords = DOMAIN_KEYWORDS[key] || [];
    const synonyms = DOMAIN_SYNONYMS[key] || [];
    const allTerms = [...keywords, ...synonyms].filter((term) => term.length >= 3 || term === "ai");

    const score = allTerms.reduce((sum, term) => {
      const matches = countPhraseMatches(text, term.toLowerCase());
      return sum + matches;
    }, 0);

    if (score > 0) {
      scoreByDomain.set(key, score);
    }
  });

  if (!scoreByDomain.size) {
    return { domain: null, confidence: 0 };
  }

  const ranked = [...scoreByDomain.entries()].sort((a, b) => b[1] - a[1]);
  const [bestDomain, bestScore] = ranked[0];
  const secondScore = ranked[1]?.[1] || 0;
  const confidence = bestScore - secondScore;

  return { domain: bestDomain, confidence };
};

const inferDomainFromText = (text) => {
  const value = (text || "").toLowerCase();
  let bestDomain = null;
  let bestScore = 0;

  Object.entries(DOMAIN_KEYWORDS).forEach(([domain, keywords]) => {
    const score = keywords.reduce(
      (sum, keyword) => (value.includes(keyword) ? sum + 1 : sum),
      0
    );
    if (score > bestScore) {
      bestDomain = domain;
      bestScore = score;
    }
  });

  return bestDomain || "general";
};

const detectDomainFromMatches = (matches) => {
  if (!matches.length) return "general";

  const scoresByDomain = new Map();
  matches.forEach((match) => {
    const domain = match.domain || "general";
    const nextScore = (scoresByDomain.get(domain) || 0) + (match.score || 0);
    scoresByDomain.set(domain, nextScore);
  });

  const ranked = [...scoresByDomain.entries()].sort((a, b) => b[1] - a[1]);
  return ranked[0]?.[0] || "general";
};

const inferDocumentDomain = (doc) => {
  const explicit = normalizeDomainKey(doc?.domain);
  if (explicit) return explicit;
  return inferDomainFromText(`${doc?.title || ""} ${doc?.content || ""}`);
};

const buildKnowledgeBase = async () => {
  const jsonPath = path.resolve("./data/knowledge.json");
  const docs = (await vectorStore.loadDocuments(jsonPath)).map((doc) => ({
    ...doc,
    domain: inferDocumentDomain(doc),
  }));

  const optionalPdfPath = path.resolve("./data/knowledge.pdf");
  const pdfText = await parsePdfIfExists(optionalPdfPath);
  const pdfChunks = chunkText(pdfText).map((content, index) => ({
    id: `pdf-${index + 1}`,
    title: "PDF Knowledge",
    content,
    domain: "general",
  }));

  const allDocs = [...docs, ...pdfChunks];
  const embeddings = await Promise.all(allDocs.map((doc) => getEmbedding(doc.content)));

  vectorStore.documents = allDocs;
  vectorStore.setEmbeddings(embeddings);
};

export const initializeRag = async () => {
  if (initialized) return;
  await vectorStore.initialize();
  await buildKnowledgeBase();
  initialized = true;
};

export const getAvailableDomains = async () => {
  return MAJOR_DOMAINS.filter((domain) => domain.key !== "general").map(
    ({ key, label }) => ({ key, label })
  );
};

export const answerQuestion = async (question, selectedDomain = null) => {
  if (!initialized) {
    await initializeRag();
  }

  const queryEmbedding = await getEmbedding(question);
  const preferredDomain = normalizeDomainKey(selectedDomain);
  let resolvedDomain = preferredDomain;
  let matches;

  if (preferredDomain) {
    matches = vectorStore.search(
      queryEmbedding,
      4,
      (doc) => (doc.domain || "general") === preferredDomain
    );
  } else {
    const questionDetection = detectDomainFromQuestion(question);
    const globalMatches = vectorStore.search(queryEmbedding, 8);

    if (questionDetection.domain && questionDetection.confidence >= 1) {
      resolvedDomain = questionDetection.domain;
    } else {
      resolvedDomain = detectDomainFromMatches(globalMatches);
    }

    matches = vectorStore.search(
      queryEmbedding,
      4,
      (doc) => (doc.domain || "general") === resolvedDomain
    );

    if (!matches.length) {
      matches = globalMatches.slice(0, 4);
      if (!resolvedDomain || resolvedDomain === "general") {
        resolvedDomain = detectDomainFromMatches(matches);
      }
    }
  }

  const context = matches
    .map((match, index) => `Context ${index + 1} (${match.title}): ${match.content}`)
    .join("\n\n");

  const answer = await generateAnswerFromContext(question, context);

  return {
    answer,
    sources: matches.map((m) => ({ id: m.id, title: m.title })),
    domain: resolvedDomain,
    domainLabel: DOMAIN_LABELS[resolvedDomain] || resolvedDomain,
    domainSelectionMode: preferredDomain ? "selected" : "auto-detected",
  };
};
