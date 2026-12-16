
import json
import time
import csv
import requests

from pathlib import Path


folder = Path(__file__).parent

tests = json.loads(
    (folder / "test_cases.json").read_text(
        encoding="utf-8"
    )
)

models = ["gemini", "claude"]

rows = []


def normalize(items):

    aliases = {
        "amazon web services": "aws",
        "machine learning": "ml"
    }

    return {
        aliases.get(
            x.strip().lower(),
            x.strip().lower()
        )
        for x in items
    }


for model in models:

    print("\nTesting model:", model)

    for test in tests:

        start = time.perf_counter()

        result = {}

        payload = {
            "resume": test["resume"],
            "job_description": test["jd"],
            "model": model
        }

        try:

            with requests.post(
                "http://127.0.0.1:8000/analyze",
                json=payload,
                stream=True,
                timeout=120
            ) as response:

                response.raise_for_status()

                for line in response.iter_lines():

                    if line.startswith(b"data: "):

                        event = json.loads(line[6:])

                        if event["type"] in [
                            "result", "error"
                        ]:
                            result = event

        except requests.RequestException as error:

            print("Request failed:", error)

        latency = time.perf_counter() - start

        data = result.get("data", {})

        success = (
            result.get("type") == "result"

            and normalize(
                data.get("matched_skills", [])
            ) == normalize(test["matched"])

            and normalize(
                data.get("missing_skills", [])
            ) == normalize(test["missing"])
        )

        row = {
            "model": model,
            "test_id": test["id"],
            "success": int(success),
            "first_valid": int(
                result.get("first_attempt_valid", False)
            ),
            "final_valid": int(
                result.get("final_valid", False)
            ),
            "latency": round(latency, 3),
            "input_tokens": result.get("input_tokens"),
            "output_tokens": result.get("output_tokens"),
            "retries": result.get("retries")
        }

        rows.append(row)

        print(row, flush=True)


with (folder / "results.csv").open(
    "w",
    newline="",
    encoding="utf-8"
) as file:

    writer = csv.DictWriter(
        file,
        fieldnames=rows[0].keys()
    )

    writer.writeheader()
    writer.writerows(rows)


for model in models:

    group = [
        row for row in rows
        if row["model"] == model
    ]

    count = len(group)

    print("\nRESULTS:", model)

    print("Total tests:", count)

    print(
        "Successful tests:",
        sum(r["success"] for r in group)
    )

    print(
        "Success rate:",
        sum(r["success"] for r in group) / count * 100
    )

    print(
        "First-attempt valid JSON rate:",
        sum(r["first_valid"] for r in group) / count * 100
    )

    print(
        "Final valid JSON rate:",
        sum(r["final_valid"] for r in group) / count * 100
    )

    print(
        "Average latency:",
        sum(r["latency"] for r in group) / count
    )

    print(
        "Known input tokens:",
        sum(r["input_tokens"] or 0 for r in group)
    )

    print(
        "Known output tokens:",
        sum(r["output_tokens"] or 0 for r in group)
    )

    print(
        "Missing usage records:",
        sum(
            r["input_tokens"] is None
            or r["output_tokens"] is None
            for r in group
        )
    )
