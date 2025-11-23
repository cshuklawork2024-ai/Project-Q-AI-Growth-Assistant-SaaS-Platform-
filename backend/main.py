from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers_auth import router as auth_router
from .routers_workspaces import router as ws_router
from .routers_chat import router as chat_router
from .routers_datasets import router as ds_router

from .database import Base, engine
from . import models  # make sure models are imported so tables are known


app = FastAPI(title="Project Q SaaS")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth_router)
app.include_router(ws_router)
app.include_router(chat_router)
app.include_router(ds_router)


@app.on_event("startup")
def startup_event():
    # Create all tables based on models
    Base.metadata.create_all(bind=engine)


@app.get("/")
def root():
    return {"project": "Project Q SaaS", "status": "ok"}
