# Apply Desk

Apply Desk is a Chrome extension for comparing a resume with a job posting and filling supported application fields. It offers a local role comparison and a separate, manually started AI comparison with Gemini Flash or Claude Haiku.

## Load the extension

1. Clone or download and extract this repository.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the repository folder containing `manifest.json`.
4. Open a job posting and click the Apply Desk extension icon.

| In the popup | What you can do |
| --- | --- |
| **Role match** | Switch the base resume (PDF, DOC, DOCX, or TXT). Review or edit the job description, or import selected page text, then click **Compare resume**. |
| **Tailor** | Copy the tailoring prompt for the current role. |
| **Profile** and **Fill** | Save application details in your browser profile and fill supported fields. Review the form before submitting. |
| **AI Resume Match** | Paste the resume and job description into the two AI input boxes, select a model, and click **Analyze with AI**. The selected provider receives the pasted text through the local backend. |

## Run AI Resume Match

Load the extension first. In [backend/main.py](backend/main.py), check that the extension origin in `allow_origins` matches `chrome-extension://` followed by the ID shown on your Chrome extensions page.

From the repository root, create a virtual environment in the backend folder:

```sh
cd backend
python -m venv .venv
```

Activate it with `.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` in Bash on Linux or macOS. Install the dependencies with `python -m pip install -r requirements.txt`.

Set the variables for each provider you want to use in your shell or a local `backend/.env` file. Use a model ID available to your provider account. Keep API keys out of Git.

| Popup selection | API key variable | Model ID variable |
| --- | --- | --- |
| Gemini Flash | `GEMINI_API_KEY` | `GEMINI_MODEL` |
| Claude Haiku | `ANTHROPIC_API_KEY` | `ANTHROPIC_MODEL` |

Start the server from the backend folder and keep the terminal open during AI comparisons:

```sh
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/` to check for `{"status":"running"}`. In the popup, start an AI match to watch the response arrive. The backend validates the completed JSON with Pydantic. If validation fails, it sends the previous response and the validation error back to the model for one retry. A valid result includes matched and missing skills, a match score, latency, and token counts. Press **Ctrl+C** to stop the server.

## Session 2 benchmark

The December 15, 2026 evaluation recorded ten baseline tasks per model. First-attempt validity measures how often the initial response passed schema validation. Final validity includes the allowed retry.

| Recorded metric | Gemini Flash | Claude Haiku 5.5 |
| --- | ---: | ---: |
| Successful tasks | 10/10 (100%) | 10/10 (100%) |
| First-attempt valid JSON | 70% | 80% |
| Final valid JSON | 100% | 100% |
| Average latency | 4.1953 s | 0.8544 s |
| Validation retries | 3 | 2 |
| Total API attempts | 13 | 12 |
| Input tokens | 2,953 | 3,643 |
| Output tokens | 3,340 | 891 |
| Total tokens | 6,293 | 4,534 |
| Input / output price used per million tokens | $0.75 / $3.75 | $0.10 / $0.50 |
| Estimated cost including retries | $0.014740 | $0.000810 |

Both models produced valid JSON for all ten tasks after retries. Claude Haiku had lower average latency and estimated cost in this run. The combined estimated cost was **$0.015550**. These measurements describe this dataset and environment. Schema validity alone does not measure whether the model classified each skill correctly.
