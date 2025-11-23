from pydantic import BaseModel, EmailStr
from typing import Optional, List

# Auth

class UserCreate(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int
    email: EmailStr
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

# Workspaces

class WorkspaceBase(BaseModel):
    name: str

class WorkspaceOut(WorkspaceBase):
    id: int
    class Config:
        from_attributes = True

# Chat

class ChatRequest(BaseModel):
    workspace_id: int
    message: str
    top_k: int = 3

class ChatResponse(BaseModel):
    summary: str
    actions: list
