from langgraph.graph import StateGraph, START, END
from typing import TypedDict
from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI

# loading env api key etc
load_dotenv()

# choosing the model
model = ChatGoogleGenerativeAI(model="gemini-2.5-flash")

# creating state
class ChatState(TypedDict):
    query: str 
    result: str  


# node fnx
def chat(state: ChatState):
    query = state["query"]

    # system prompt
    SYS_PROMPT = f"You are an helpful AI Assistant. You have to answer the query of user in 1 word to 100 words based on the query requirements - \n \n  User query : \n{query}"
    
    # invoking the model
    response = model.invoke(SYS_PROMPT)

    return {"result": response.text} 



    
# creating graph
graph = StateGraph(ChatState)

# creating node
graph.add_node("chat", chat)

# creating edges
graph.add_edge(START, "chat")
graph.add_edge("chat", END)


# compiling the graph
workflow = graph.compile()


def answer_query(query: str) -> str:
    result = workflow.invoke({"query": query  })   
    return result["result"]