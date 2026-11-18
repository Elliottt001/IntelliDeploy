from dataclasses import dataclass
from datetime import datetime,timedelta,timezone
from uuid import uuid4
from fastapi import HTTPException
from sqlalchemy import select,func,or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.auth.identifiers import normalize_account,validate_new_password
from app.models.user import User
from app.config import settings
from app.billing.ledger import grant
from app.utils.security import get_password_hash,verify_password

@dataclass(frozen=True)
class AuthenticationResult:
    user: User
    created: bool

def rejected():
    return HTTPException(401,'账号或密码错误，或账号不可用',headers={'WWW-Authenticate':'Bearer'})

def find_user(session,identity,*,lock=False):
    column={'email':User.email_normalized,'phone':User.phone_e164,'username':User.username}[identity.kind]
    condition=column==identity.value
    if identity.kind=='email':
        condition=or_(condition,func.lower(func.trim(User.email))==identity.value)
    query=select(User).where(condition)
    if lock: query=query.with_for_update()
    users=list(session.scalars(query))
    if len(users)>1: raise HTTPException(409,'账号标识存在冲突，请联系管理员')
    return users[0] if users else None

def check_password(user,password):
    if user is None or not user.is_active or not verify_password(password,user.hashed_password):
        raise rejected()

def grant_registration_quota(session,user):
    if settings.FREE_GRANT_UNITS:
        grant(session,user.id,f'register:{settings.FREE_GRANT_POLICY_VERSION}',settings.FREE_GRANT_UNITS,
              'FREE',datetime.now(timezone.utc)+timedelta(days=settings.FREE_GRANT_DAYS))

def authenticate_or_create(session:Session,account:str,password:str)->AuthenticationResult:
    try: identity=normalize_account(account)
    except ValueError as exc: raise HTTPException(422,str(exc)) from None
    user=find_user(session,identity,lock=True)
    if user:
        check_password(user,password)
        return AuthenticationResult(user,False)
    if identity.kind=='username': raise rejected()
    try: validate_new_password(password)
    except ValueError as exc: raise HTTPException(422,str(exc)) from None
    try:
        with session.begin_nested():
            user=User(username='u_'+uuid4().hex,email=identity.value if identity.kind=='email' else None,
                      email_normalized=identity.value if identity.kind=='email' else None,
                      phone_e164=identity.value if identity.kind=='phone' else None,
                      hashed_password=get_password_hash(password))
            session.add(user);session.flush();grant_registration_quota(session,user)
    except IntegrityError:
        user=find_user(session,identity,lock=True)
        check_password(user,password)
        return AuthenticationResult(user,False)
    return AuthenticationResult(user,True)
