from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# For local dev you can use SQLite:
# DATABASE_URL = "sqlite:///./project_q.db"
# For cloud (Railway / Neon) you'll change this to a Postgres URL
DATABASE_URL = "sqlite:///./project_q.db"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()
