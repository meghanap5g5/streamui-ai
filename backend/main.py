import os
import json
import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from openai import AsyncOpenAI

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize the OpenAI Client
client = AsyncOpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

class ChatRequest(BaseModel):
    message: str

async def stream_openai_tokens(user_message: str):
    try:
        # 1. Ask OpenAI to stream the response
        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": "You are a helpful, brilliant AI assistant."},
                {"role": "user", "content": user_message}
            ],
            stream=True  # <--- This is the magic flag!
        )

        # 2. Catch each word chunk as it arrives from OpenAI's servers
        async for chunk in response:
            token = chunk.choices[0].delta.content
            if token:
                # 3. Pack the word and instantly send it forward over the network
                yield f"data: {json.dumps({'text': token})}\n\n"
                await asyncio.sleep(0.01) # Small pause to keep the stream smooth

    except Exception as e:
        yield f"data: {json.dumps({'error': str(e)})}\n\n"

@app.post("/api/chat")
async def chat_endpoint(request: ChatRequest):
    return StreamingResponse(
        stream_openai_tokens(request.message), 
        media_type="text/event-stream"
    )
