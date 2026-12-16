
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class AnalysisRequest(BaseModel):

    resume: str = Field(min_length=1)
    job_description: str = Field(min_length=1)
    model: Literal["gemini", "claude"]


class AnalysisResult(BaseModel):

    model_config = ConfigDict(
        strict=True,
        extra="forbid"
    )

    matched_skills: list[str]
    missing_skills: list[str]
