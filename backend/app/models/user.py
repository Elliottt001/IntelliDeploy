from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, String

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=True)
    email_normalized = Column(String, unique=True, index=True, nullable=True)
    phone_e164 = Column(String(16), unique=True, index=True, nullable=True)
    email_verified = Column(Boolean, nullable=False, default=False, server_default="false")
    phone_verified = Column(Boolean, nullable=False, default=False, server_default="false")
    auth_version = Column(Integer, nullable=False, default=0, server_default="0")
    hashed_password = Column(String, nullable=False)
    kubeconfig = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    is_developer = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
