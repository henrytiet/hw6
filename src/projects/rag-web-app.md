---
title: Retrieval-Augmented Generation Web App
summary: An internship project at FPT Software. A Flask web app with a RAG pipeline that lets an LLM answer questions from its own document store.
order: 3
role: Software Engineering Intern, FPT Software
dates: Sep 2024 – Dec 2024
tools:
  - Flask
  - Azure OpenAI
  - Milvus
---

During my software engineering internship at FPT Software, I built a web app that answers questions using a company's own documents instead of only what a language model already knows.

## What I built

- A Flask web app that people use to ask questions
- A Retrieval-Augmented Generation (RAG) pipeline that runs alongside Azure OpenAI
- A Milvus vector database that stores the documents, so the pipeline can find the passages relevant to each question and pass them to the model
