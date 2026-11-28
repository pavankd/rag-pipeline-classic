Step1: Indesting a PDF -> Extract Text
Step2: Chunk the Text (Page Tracking)
Step3: Create a Pinecone Index
Step4: Create Embedding and Upsert them in pincone
Step5: User Question -> Semantic Search
Step6: ReRank the results
Step7: Generate Answer
Step8: Create API Endpoints and Test them 


1. project folder
    docs->
       three files
    langchain -> there is a package to read folder
    load document using langchain
    chunk -- recrussive charater text splint langchain
    chunks --> embbiding -> opainai embbing model
    store embbiding to chrome db
    user question --> matching 
