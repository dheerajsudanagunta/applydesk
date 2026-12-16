from schemas import AnalysisResult

response = """
{
    "matched_skills": ["Python", "SQL"],
    "missing_skills": "Docker"
}
"""

result = AnalysisResult.model_validate_json(response)

print("Validation successful")
print(result)