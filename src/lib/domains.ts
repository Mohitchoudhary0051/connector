import type { Domain } from "@/types/database";

export function slugifyDomain(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const DOMAIN_SYNONYMS: Record<string, string[]> = {
  "web development": ["frontend", "backend", "fullstack", "full stack", "web dev", "react", "nextjs"],
  "app development": ["mobile", "android", "ios", "flutter", "react native", "app dev"],
  "ai/ml": ["ai", "ml", "machine learning", "deep learning", "artificial intelligence", "llm", "nlp", "cv"],
  "data science": ["analytics", "data analysis", "statistics", "bi", "pandas"],
  "cybersecurity": ["security", "ctf", "hacking", "infosec", "pentest", "appsec"],
  "embedded systems": ["embedded", "firmware", "microcontroller", "stm32", "esp32", "rtos", "pcb"],
  "iot": ["internet of things", "sensors", "mqtt", "smart"],
  "robotics": ["robot", "ros", "drone", "mechatronics", "automation"],
  "vlsi": ["verilog", "systemverilog", "fpga", "asic", "rtl", "chip"],
  "core electronics": ["electronics", "analog", "ece", "circuits", "signals"],
  "core mechanical": ["mechanical", "mech", "cad", "cam", "thermo", "fea", "solidworks"],
  "civil/structural": ["civil", "structural", "autocad", "revit", "geotech", "construction"],
  "electrical/power": ["electrical", "eee", "power", "ev", "grid", "control systems"],
  "competitive programming": ["cp", "dsa", "leetcode", "codeforces", "icpc", "algorithms"],
  "gate prep": ["gate", "psu", "mtech"],
  "placement prep": ["placement", "interview", "internship", "resume", "aptitude"],
  "higher studies/gre": ["gre", "ms", "phd", "sop", "lor", "toefl", "ielts", "abroad"],
  "research": ["papers", "ieee", "acm", "thesis", "publication"],
};

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function isExactDuplicateDomain(input: string, domains: Domain[]): Domain | null {
  const normalized = input.trim().toLowerCase();
  if (!normalized) return null;
  return domains.find((d) => d.name.trim().toLowerCase() === normalized) ?? null;
}

export function findSimilarDomains(input: string, domains: Domain[]): Domain[] {
  const normalized = input.trim().toLowerCase();
  if (normalized.length < 2) return [];

  const tokens = normalized.split(/[\s/&,-]+/).filter((t) => t.length >= 2);
  const scored: Array<{ domain: Domain; score: number }> = [];

  for (const domain of domains) {
    const target = domain.name.trim().toLowerCase();
    if (target === normalized) continue;

    let score = 0;

    if (target.includes(normalized) || normalized.includes(target)) {
      score += 5;
    }

    const targetTokens = target.split(/[\s/&,-]+/).filter(Boolean);
    for (const tok of tokens) {
      if (targetTokens.some((tt) => tt.includes(tok) || tok.includes(tt))) {
        score += 3;
      }
    }

    const synonyms = DOMAIN_SYNONYMS[target] ?? [];
    for (const syn of synonyms) {
      if (syn.includes(normalized) || normalized.includes(syn)) {
        score += 4;
      } else if (tokens.some((tok) => syn === tok || syn.includes(tok))) {
        score += 2;
      }
    }

    if (
      Math.abs(target.length - normalized.length) <= 4 &&
      levenshtein(target, normalized) <= 3
    ) {
      score += 4;
    }

    if (score > 0) {
      scored.push({ domain, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((item) => item.domain);
}

