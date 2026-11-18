import hashlib,hmac,secrets
from math import ceil
from uuid import uuid4
from datetime import datetime,timedelta,timezone
from fastapi import HTTPException
from sqlalchemy import select,text,func
from app.auth.identifiers import normalize_account,validate_new_password,NormalizedAccount
from app.auth.models import PasswordRecoveryChallenge as Challenge
from app.auth.service import find_user
from app.models.user import User
from app.utils.security import get_password_hash
from app.config import settings

def digest(value):
    return hmac.new(settings.SECRET_KEY.encode(),value.encode(),hashlib.sha256).hexdigest()

def lock_account(session,key):
    # PostgreSQL transaction lock also serializes requests for absent accounts.
    session.execute(text('SELECT pg_advisory_xact_lock(:key)'),{'key':int(key[:15],16)})

def resolve(session,raw):
    try: identity=normalize_account(raw)
    except ValueError: raise HTTPException(422,'账号格式无效') from None
    user=find_user(session,identity)
    if identity.kind=='username' and user:
        identity=NormalizedAccount('email',user.email_normalized or (user.email or '').strip().lower()) if user.email else NormalizedAccount('phone',user.phone_e164 or '')
    channel='sms' if identity.kind=='phone' else 'email'
    return identity,user,channel

def request_recovery(session,raw,delivery):
    identity,user,channel=resolve(session,raw)
    if not delivery.available_for(channel): raise HTTPException(503,'密码恢复服务尚未配置，请稍后再试')
    key=digest('account:'+identity.value);lock_account(session,key)
    now=datetime.now(timezone.utc)
    latest=session.scalar(select(Challenge).where(Challenge.account_digest==key).order_by(Challenge.created_at.desc()).limit(1))
    count=session.scalar(select(func.count()).select_from(Challenge).where(Challenge.account_digest==key,Challenge.created_at>now-timedelta(hours=1)))
    retry_seconds=max(0,ceil((latest.created_at+timedelta(seconds=60)-now).total_seconds())) if latest else 0
    if count>=5:
        oldest=session.scalar(select(func.min(Challenge.created_at)).where(Challenge.account_digest==key,Challenge.created_at>now-timedelta(hours=1)))
        if oldest: retry_seconds=max(retry_seconds,ceil((oldest+timedelta(hours=1)-now).total_seconds()))
    if retry_seconds:
        raise HTTPException(429,'请求过于频繁，请稍后再试',headers={'Retry-After':str(retry_seconds)})
    code=f'{secrets.randbelow(100_000_000):08d}'
    challenge=Challenge(id=uuid4().hex,user_id=user.id if user and user.is_active else None,
                        account_digest=key,channel=channel,created_at=now,expires_at=now+timedelta(minutes=10),attempts=0)
    challenge.code_digest=digest(challenge.id+':'+code)
    session.add(challenge);session.flush()
    if challenge.user_id:
        try: delivery.send(channel=channel,destination=identity.value,code=code,expires_minutes=10)
        except Exception:
            session.rollback()
            raise HTTPException(503,'密码恢复服务暂时不可用，请稍后再试') from None
    session.commit()

def confirm_recovery(session,raw,code,password):
    identity,_,_=resolve(session,raw)
    key=digest('account:'+identity.value);lock_account(session,key)
    now=datetime.now(timezone.utc)
    challenge=session.scalar(select(Challenge).where(Challenge.account_digest==key).order_by(Challenge.created_at.desc()).limit(1).with_for_update())
    error=HTTPException(400,'验证码无效、已过期或已使用')
    if not challenge or challenge.consumed_at or challenge.expires_at<=now or challenge.attempts>=5: raise error
    challenge.attempts+=1
    if not hmac.compare_digest(challenge.code_digest,digest(challenge.id+':'+code)):
        session.commit();raise error
    try: validate_new_password(password)
    except ValueError as exc:
        session.commit();raise HTTPException(422,str(exc)) from None
    user=session.scalar(select(User).where(User.id==challenge.user_id).with_for_update()) if challenge.user_id else None
    if not user or not user.is_active:
        session.commit();raise error
    user.hashed_password=get_password_hash(password);user.auth_version+=1
    challenge.consumed_at=now
    session.commit()
