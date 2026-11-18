from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.user import Token, UserCreate, UserLogin, UserResponse, AuthExchangeRequest, AuthExchangeResponse
from app.auth.service import authenticate_or_create, find_user, check_password, grant_registration_quota
from app.auth.identifiers import normalize_account
from app.config import settings
from app.utils.security import (
    create_access_token,
    get_current_user,
    get_password_hash,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    # Check if username already exists
    existing_user = db.query(User).filter(User.username == user_in.username).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered",
        )

    # Check if email already exists
    existing_email = db.query(User).filter(User.email == user_in.email).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    # Create new user
    hashed_password = get_password_hash(user_in.password)
    db_user = User(
        username=user_in.username,
        email=user_in.email,
        email_normalized=user_in.email.strip().lower(),
        hashed_password=hashed_password,
    )
    db.add(db_user)
    db.flush()
    from app.billing.ledger import grant
    from app.config import settings
    if settings.FREE_GRANT_UNITS:
        grant(db,db_user.id,f'register:{settings.FREE_GRANT_POLICY_VERSION}',settings.FREE_GRANT_UNITS,'FREE',datetime.now(timezone.utc)+timedelta(days=settings.FREE_GRANT_DAYS))
    db.commit()
    db.refresh(db_user)
    return db_user


@router.post("/login", response_model=Token)
def login(user_in: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == user_in.username).first()
    if not user or not user.is_active or not verify_password(user_in.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(data={"sub": user.username, "ver": user.auth_version})
    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post('/exchange', response_model=AuthExchangeResponse)
def exchange(body: AuthExchangeRequest, db: Session = Depends(get_db)):
    if not settings.UNIFIED_AUTH_ENABLED:
        raise HTTPException(503, {'code':'NEW_AUTH_DISABLED','message':'统一认证暂未开放','retryable':False})
    result = authenticate_or_create(db, body.account, body.password)
    db.commit()
    return AuthExchangeResponse(access_token=create_access_token({'sub':result.user.username,'ver':result.user.auth_version}),
                                token_type='bearer', created=result.created)


from app.auth.delivery import get_recovery_delivery, RecoveryDelivery
from app.auth.recovery import request_recovery, confirm_recovery
from app.schemas.user import PasswordRecoveryRequest, PasswordRecoveryConfirm, PasswordRecoveryAccepted
from fastapi import Response

@router.post('/password-recovery/request', response_model=PasswordRecoveryAccepted, status_code=202,
    responses={429:{'description':'Account-scoped recovery rate limit','headers':{'Retry-After':{'description':'Seconds until this identifier may retry','schema':{'type':'string'}}}}})
def recovery_request(body: PasswordRecoveryRequest, db: Session=Depends(get_db), delivery: RecoveryDelivery=Depends(get_recovery_delivery)):
    request_recovery(db,body.account,delivery)
    return {'message':'若账号存在且可用，验证码将发送至相应联系方式'}

@router.post('/password-recovery/confirm', status_code=204)
def recovery_confirm(body: PasswordRecoveryConfirm, db: Session=Depends(get_db)):
    confirm_recovery(db,body.account,body.code,body.new_password)
    return Response(status_code=204)
