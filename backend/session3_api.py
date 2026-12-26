import json
from typing import Literal
from fastapi import HTTPException, Request
from pydantic import BaseModel
from providers import stream_model

class Turn(BaseModel):
    model: Literal['gemini','claude']
    instructions: str
    contents: list[dict]

def attach_agent(app):
    @app.post('/session3/turn')
    def agent_turn(data: Turn,request: Request):
        allowed=next((m.kwargs.get('allow_origins',[]) for m in app.user_middleware if m.cls.__name__=='CORSMiddleware'),[])
        if request.headers.get('origin') not in allowed:
            raise HTTPException(403,'Check your Chrome extension ID in backend/main.py.')
        prompt=data.instructions+'\nTranscript in chronological order. Respond to the last user entry only.\n'+json.dumps(data.contents)
        if len(prompt)>60000 or len(data.contents)>13:
            raise HTTPException(400,'Shorten the question and retry.')
        try:
            answer=''.join(stream_model(data.model,prompt,{'input':0,'output':0}))
        except Exception as exc:
            raise HTTPException(502,'Check provider key, model and quota in backend/.env. '+type(exc).__name__) from None
        return {'reply':answer}
