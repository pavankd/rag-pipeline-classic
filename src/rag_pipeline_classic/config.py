import os
from dotenv import load_dotenv

load_dotenv()

#API Keys
PINECONE_API_KEY= os.getenv("PINECONE_API_KEY","")
OPENAI_API_KEY= os.getenv("OPENAI_API_KEY","")




#Chunking Settings
CHUNK_SIZE: int=512 # Characters
CHUNK_OVERLAP: int=64 #overlap

# Pinecone Settings
PINECONE_INDEX_NAME: str = "myragchatbot"
PINECONE_NAMESPACE: str = "mydocuments"
PINECONE_CLOUD: str = "aws" # aws, gcp, azure
PINECONE_REGION: str = "us-east-1" # us-east-1, us-west-2, eu-west-1, ap-southeast-1
PINECONE_EMBEDDING_MODEL: str = "multilingual-e5-large" # text-embedding-3-small, text-embedding-3-large   
PINECONE_RERANKING_MODEL: str = "bge-reranker-v2-m3" 

# Retrieval Settings
TOP_K: int=10
RERANK_TOP_N:int = 5

#Generation settings
OPENAI_MODEL:str= "gpt-4o-mini"
MAX_TOKENS:int = 1024
TEMPERATURE: float = 0.2

# FAST API 
FTA_TITLE:str="RAG Classic Chatbot"
FTA_DESC:str="A Classic RAG Chatbot"
FTA_VERSION:str="0.1.0"