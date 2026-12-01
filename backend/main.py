from fastapi import FastAPI
from pydantic import BaseModel 
from fastapi.middleware.cors import CORSMiddleware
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

# "I expect the user to send me data containing a field called query, and its value must be a string."
class ChatRequest(BaseModel):
    query : str 


@app.post("/chat")
# FastAPI understands that it needs to receive the request body, validate it using ChatRequest
def chat_endpoint(request: ChatRequest):

    # request = ChatRequest(query="Explain LangGraph") is Now you can access its attributes using dot notation:
    # request.query
    response = answer_query(request.query)
    
    return {
        "response" : response
        }


