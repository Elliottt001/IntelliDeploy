from sqlalchemy import Column,String,Integer,DateTime,ForeignKey
from app.database import Base

class PasswordRecoveryChallenge(Base):
    __tablename__='password_recovery_challenges'
    id=Column(String(32),primary_key=True)
    user_id=Column(Integer,ForeignKey('users.id'),nullable=True)
    account_digest=Column(String(64),nullable=False,index=True)
    channel=Column(String(8),nullable=False)
    code_digest=Column(String(64),nullable=False)
    expires_at=Column(DateTime(timezone=True),nullable=False)
    attempts=Column(Integer,nullable=False,default=0)
    consumed_at=Column(DateTime(timezone=True))
    created_at=Column(DateTime(timezone=True),nullable=False)
