
import json
from unittest.mock import patch

from fastapi.testclient import TestClient
from main import app


prompts = []


def mock_model(model, prompt, usage):

    prompts.append(prompt)

    usage["input"] = 10
    usage["output"] = 5

    if len(prompts) == 1:

        yield json.dumps({
            "matched_skills": ["Python"],
            "missing_skills": "Docker"
        })

    else:

        yield json.dumps({
            "matched_skills": ["Python"],
            "missing_skills": ["Docker"]
        })


client = TestClient(app)

with patch("main.stream_model", mock_model):

    response = client.post(
        "/analyze",
        json={
            "resume": "Python experience",
            "job_description": "Python and Docker",
            "model": "gemini"
        }
    )

    events = [
        json.loads(line[6:])
        for line in response.text.splitlines()
        if line.startswith("data: ")
    ]

    for event in events:
        print(event)

    assert len(prompts) == 2
    assert "Validation error" in prompts[1]
    assert events[-1]["type"] == "result"
    assert events[-1]["retries"] == 1

    print("Retry test passed")