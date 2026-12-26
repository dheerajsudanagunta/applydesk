# Apply Desk Session 3

Use the existing Session 2 FastAPI setup and backend/.env. For the add-on ZIP, copy both folders into the repository root, merging backend. Run `python session3/install.py` once from the root. A checkout with the popup button and registered endpoint already included needs no installation script.

1. Reload the original extension at chrome://extensions. If installing for the first time load the repository root. Match the extension ID to the chrome-extension:// origin in backend/main.py. Keep the allowed origin specific to your extension.
2. From backend run `.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000` in PowerShell. Check /docs for POST /session3/turn. Use the existing Gemini or Claude settings. Each model call may incur charges.
3. Open Apply Desk on a webpage → Open Session 3 agent. Choose a configured provider. Run the first fictional example. Expand the calls to review inputs and results. Download its log before changing examples. Repeat for examples 2 and 3.
4. Move example-1.json, example-2.json and example-3.json to session3/logs. From the repository root run `python session3/prepare.py`. Review the generated table and files for personal details before publishing. Never commit backend/.env or .venv.
5. For real jobs, check View or edit job description and Switch base resume in the original popup before opening the agent. Choose Current posting + saved base resume. Review the text, especially for postings over 30,000 characters.

## How it works

The browser sends the complete ordered transcript to /session3/turn on each call. FastAPI passes the transcript as JSON in the prompt through the Session 2 stream_model function. It collects one complete JSON action per turn. The extension validates the choice, runs local JavaScript and appends the result to the next request. The two reading tools can run in either order. Scoring requires both results. The final call supplies a suggestion. Invalid actions get corrective feedback within a seven-call limit.

All three examples use the following tools. Each takes an empty object because it reads the current form snapshot or prior results. Schemas and errors are in loop.mjs.
- extract_job_skills returns recognized posting skills and reports when no supported skills are found.
- read_resume_skills resolves known aliases and reports missing resume text.
- calculate_skill_match compares the lists, reports missing prerequisites and rounds the fraction of matched job skills to a percentage.

The fictional examples check partial coverage (Python and SQL, Docker missing, 67%), aliases (K8s and Amazon Web Services, 100%) and Java versus JavaScript (0%). Mention matching can miss skills or count negated statements. It does not measure proficiency. For optional simulated tests run `cd session3` then `node test.mjs` with Node 20+.

## Recorded runs

| Example | Model | Calls | Tools in execution order | Coverage |
|---|---|---:|---|---:|
| [Data engineer](logs/example-1.json) | gemini | 4 | extract_job_skills → read_resume_skills → calculate_skill_match | 67% |
| [Platform engineer](logs/example-2.json) | gemini | 4 | extract_job_skills → read_resume_skills → calculate_skill_match | 100% |
| [Java developer](logs/example-3.json) | gemini | 4 | extract_job_skills → read_resume_skills → calculate_skill_match | 0% |
