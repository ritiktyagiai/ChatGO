
from langgraph.graph import StateGraph, START, END
from typing import TypedDict
from dotenv import load_dotenv

from langchain_google_genai import ChatGoogleGenerativeAI
from mem0 import MemoryClient

import os

# Loading environment variables
load_dotenv()

# Choosing the model
model = ChatGoogleGenerativeAI(model="gemini-2.5-flash")

# Initializing Mem0 client
memory = MemoryClient(
    api_key=os.getenv("MEM0_API_KEY")
)


# Creating state
class ChatState(TypedDict):
    query: str
    result: str
    user_id: str
    memories: list


# NODE 1: Retrieve memories
def retrieve_memory(state: ChatState):

    query = (state["query"] or "").strip()
    user_id = state["user_id"]

    if not query:
        return {"memories": []}

    # Searching relevant memories for this user
    try:
        response = memory.search(
            query,
            filters={"user_id": user_id}
        )
        memories = response.get("results", [])
    except Exception as exc:
        print(f"[Mem0] Failed to retrieve memories for {user_id}: {exc}", flush=True)
        memories = []

    return {
        "memories": memories
    }


# NODE 2: Chat node
def chat(state: ChatState):

    query = state["query"]

    # Extracting memory text
    memories = state.get("memories", [])

    memory_context = "\n".join(
        [f"- {item['memory']}" for item in memories if item.get("memory")]
    ) or "None"

    # System prompt
    SYS_PROMPT = f"""
    You are a helpful AI Assistant.

    Answer the user's query in 1 to 100 words
    based on the query requirements.

    Relevant information about the user:
    {memory_context}

    Use this information only when relevant.
    Do not assume anything that is not provided.

    User query:
    {query}
    """

    # Invoking Gemini
    response = model.invoke(SYS_PROMPT)

    return {
        "result": str(response.text)
    }


# NODE 3: Save memories
def save_memory(state: ChatState):

    query = str(state["query"] or "").strip()
    result = str(state["result"] or "").strip()
    user_id = state["user_id"]

    if not query or not result:
        return {}

    # Adding conversation to Mem0
    try:
        memory.add(
            messages=[
                {
                    "role": "user",
                    "content": query
                },
                {
                    "role": "assistant",
                    "content": result
                }
            ],
            user_id=user_id
        )
    except Exception as exc:
        print(f"[Mem0] Failed to save memory for {user_id}: {exc}", flush=True)

    return {}


# Creating graph
graph = StateGraph(ChatState)

# Creating nodes
graph.add_node("retrieve_memory", retrieve_memory)
graph.add_node("chat", chat)
graph.add_node("save_memory", save_memory)

# Creating edges
graph.add_edge(START, "retrieve_memory")
graph.add_edge("retrieve_memory", "chat")
graph.add_edge("chat", "save_memory")
graph.add_edge("save_memory", END)

# Compiling graph
workflow = graph.compile()


# Main function
def answer_query(query: str, user_id: str = "root") -> str:

    result = workflow.invoke({
        "query": query,
        "user_id": user_id,
        "memories": [],
        "result": ""
    })

    return result["result"]



