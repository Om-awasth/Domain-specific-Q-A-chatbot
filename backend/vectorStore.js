import fs from "node:fs/promises";
import path from "node:path";

const maybeLoadFaiss = async () => {
  try {
    const mod = await import("faiss-node");
    return mod?.default ?? mod;
  } catch {
    return null;
  }
};

const cosineSimilarity = (a, b) => {
  const dot = a.reduce((sum, value, index) => sum + value * b[index], 0);
  const normA = Math.sqrt(a.reduce((sum, value) => sum + value * value, 0));
  const normB = Math.sqrt(b.reduce((sum, value) => sum + value * value, 0));
  return dot / (normA * normB + 1e-10);
};

export class VectorStore {
  constructor() {
    this.documents = [];
    this.faissIndex = null;
    this.useFaiss = false;
  }

  async initialize() {
    const Faiss = await maybeLoadFaiss();
    if (Faiss) {
      this.useFaiss = true;
      this.Faiss = Faiss;
      console.log("FAISS backend detected.");
    } else {
      this.useFaiss = false;
      console.log("FAISS not available. Using cosine similarity fallback.");
    }
  }

  async loadDocuments(filePath) {
    const absolutePath = path.resolve(filePath);
    const raw = await fs.readFile(absolutePath, "utf-8");
    this.documents = JSON.parse(raw).map((item) => ({
      ...item,
      embedding: [],
    }));
    return this.documents;
  }

  setEmbeddings(embeddings) {
    if (embeddings.length !== this.documents.length) {
      throw new Error("Embedding count does not match document count.");
    }

    this.documents = this.documents.map((doc, index) => ({
      ...doc,
      embedding: embeddings[index],
    }));

    if (this.useFaiss) {
      const dims = embeddings[0]?.length;
      if (!dims) return;

      const { IndexFlatL2 } = this.Faiss;
      this.faissIndex = new IndexFlatL2(dims);
      embeddings.forEach((vector) => this.faissIndex.add(vector));
    }
  }

  search(queryEmbedding, topK = 4, filterFn = null) {
    if (!this.documents.length) return [];

    const candidateDocuments = typeof filterFn === "function"
      ? this.documents.filter(filterFn)
      : this.documents;

    if (!candidateDocuments.length) return [];

    if (filterFn) {
      return candidateDocuments
        .map((doc) => ({
          ...doc,
          score: cosineSimilarity(queryEmbedding, doc.embedding),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
    }

    if (this.useFaiss && this.faissIndex) {
      const { labels } = this.faissIndex.search(queryEmbedding, topK);
      return labels
        .filter((idx) => idx >= 0)
        .map((idx) => this.documents[idx])
        .filter(Boolean);
    }

    return candidateDocuments
      .map((doc) => ({
        ...doc,
        score: cosineSimilarity(queryEmbedding, doc.embedding),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}
