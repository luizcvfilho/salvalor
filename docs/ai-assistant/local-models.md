# Local models and evaluation

## Initial benchmark

Run a quantized Qwen3.5 4B locally through Ollama. Compare the 9B variant if the smaller model struggles with pt-BR, schema compliance or tool selection. The published model files are approximately 3.3–4 GB and 6.6–7.6 GB, respectively. Collect actual RAM or VRAM usage because context length, concurrency and other services also consume memory. Inference costs are local compute, energy and maintenance. [Ollama model sizes](https://ollama.com/library/qwen3.5) · [Ollama local FAQ](https://docs.ollama.com/faq)

Start with short context, streaming for interactive responses where useful, and one live inference request at a time. Benchmark with the database, frontend and backend running on the target server. Record the model build, quantization, device, startup time, time to first token, total response time, memory use and tool correctness. Exercise the reports during the test. Compare CPU-only and GPU acceleration when the available hardware permits.

Keep inference on a private Compose network with local-only mode enabled and no automatic cloud fallback. Download model files through a controlled setup step. Check runtime cache settings before using sensitive financial data. If the host cannot support interactive latency, keep deterministic summaries available and benchmark inference on another private machine if one is available. [Local-only configuration](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features) · [Context length](https://docs.ollama.com/context-length)

## Model allocation

Use one text model for conversation, explanation and ambiguous classification cases. Run scheduled requests at lower priority. Evaluate a separate lightweight classifier if measured batch volume, accuracy or latency justifies it. For [receipt capture](receipt-capture.md), test a vision-capable candidate separately. The same installed model may serve that workflow if the benchmark supports it.

## Training decision

Start with a pretrained model, concise pt-BR examples, typed tools and structured outputs. Financial facts arrive from live tool calls. In-app corrections can improve personal rules and, with a defined data policy, contribute to an evaluation set. Use synthetic fixtures first. Keep external channel content out of training and evaluation datasets.

Consider fine-tuning or a lightweight supervised classifier only after identifying a repeatable error, collecting suitable labeled examples and testing prompt and tool improvements. Evaluate changes on held-out later months and measure regressions in tool use and factual accuracy. Roll back any model that fails the release checks. [Structured outputs](https://docs.ollama.com/capabilities/structured-outputs)

## Acceptance and open inputs

- Verify that sums and periods in chat agree with the report fixture, that missing data is identified, and that category outputs are allowed values or abstentions.
- Measure tool selection, argument accuracy, unsupported claims, result coverage, resource use and latency. Track false matches separately in classification and recurrence tests.
- Include date-boundary, pt-BR currency, partial data and model timeout cases. Compare fallback behavior with the model offline.
- Record the target server hardware and agree on latency and throughput targets before choosing a production model. Pin the selected version after the pilot.
