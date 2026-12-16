import requests

payload = {
    "resume": "Experience in Python and SQL",
    "job_description": "Python, SQL and Docker required",
    "model": "gemini"
}

with requests.post(
    "http://127.0.0.1:8000/analyze",
    json=payload,
    stream=True,
    timeout=120
) as response:

    response.raise_for_status()

    for line in response.iter_lines():

        if line:
            print(line.decode("utf-8"), flush=True)