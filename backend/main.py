from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

try:
    from backend.chatbot import answer_query
except ModuleNotFoundError:
    from chatbot import answer_query

app = FastAPI()


# Allow frontend requests (from file:// or localhost)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def status():
    return {"message" : "i am ChatGO & I am ALIVE."}

# checking status of my app, is it dead or alive ?
@app.get("/status")
def status():
    return {"message" : "i am Healthy!"}

# "I expect the user to send me data containing query and optional user_id."
class ChatRequest(BaseModel):
    query: str
    user_id: str = "root"


@app.post("/chat")
# FastAPI understands that it needs to receive the request body, validate it using ChatRequest
def chat_endpoint(request: ChatRequest):

    # Pass both the user's query and user_id so Mem0 stores/retrieves per-user memory
    response = answer_query(request.query, user_id=request.user_id)
    
    return {
        "response" : response
        }


