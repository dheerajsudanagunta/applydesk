from providers import stream_model

usage = {}

for chunk in stream_model(
    "gemini",
    "Explain machine learning in three sentences.",
    usage
):
    print(chunk, end="", flush=True)

print("\nToken usage:", usage)