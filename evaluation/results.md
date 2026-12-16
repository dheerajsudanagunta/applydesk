# Session 2 — LLM Benchmark Results

## Project: Apply Desk

**Evaluation date:** December 15, 2026

### Objective

Evaluate two large language models for resume and job description matching using streaming, structured JSON output, schema validation, and automatic retry.

### Benchmark Results

| Metric | Gemini Flash | Claude Haiku 5.5 |
|---|---:|---:|
| Total tasks | 10 | 10 |
| Successful tasks | 10 | 10 |
| Success rate | 100% | 100% |
| First-attempt valid JSON rate | 70% | 80% |
| Final valid JSON rate | 100% | 100% |
| Average latency | 4.1953 s | 0.8544 s |
| Validation retries | 3 | 2 |
| Total API attempts | 13 | 12 |
| Input tokens | 2,953 | 3,643 |
| Output tokens | 3,340 | 891 |
| Total tokens | 6,293 | 4,534 |
| Estimated API cost | $0.014740 | $0.000810 |

### Pricing

| Model | Input / 1M tokens | Output / 1M tokens |
|---|---:|---:|
| Gemini Flash | $0.75 | $3.75 |
| Claude Haiku 5.5 | $0.10 | $0.50 |

Total estimated benchmark cost: **$0.015550**

Costs are estimated using standard paid-tier pricing and recorded token consumption, including validation retries.

### Key Findings

- Both models achieved 100% task success.
- Both models achieved 100% final JSON validity after retries.
- Claude achieved 79.63% lower average latency.
- Claude consumed 27.95% fewer total tokens.
- Claude achieved 94.51% lower estimated API cost.
- The retry mechanism successfully recovered all five initially invalid responses.

### Conclusion

Claude Haiku 5.5 performed better in latency, first-attempt JSON validity, token consumption, and estimated cost on this baseline dataset. Both models achieved identical final task success rates.

The evaluation demonstrates the value of JSON schema validation and automatic retries in building reliable LLM-powered applications.

### Limitations

The evaluation used ten baseline tasks per model. Results are specific to this dataset and execution environment. Estimated costs are based on standard API pricing rather than actual billing charges.