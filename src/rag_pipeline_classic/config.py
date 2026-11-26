import os
from dotenv import load_dotenv

load_dotenv()

#API Keys
PINECONE_API_KEY= os.getenv("PINECONE_API_KEY","")
OPENAI_API_KEY= os.getenv("OPENAI_API_KEY","")




#Chunking Settings
CHUNK_SIZE: int=512 # Characters
CHUNK_OVERLAP: int=64 #overlap