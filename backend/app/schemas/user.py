from datetime import datetime

from pydantic import BaseModel, ConfigDict


class UserCreate(BaseModel):
    model_config = ConfigDict(extra='forbid')
    username: str
    email: str
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    id: int
    username: str
    email: str | None
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str


class AuthExchangeRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    account: str
    password: str

class AuthExchangeResponse(Token):
    created: bool


class PasswordRecoveryRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    account: str

class PasswordRecoveryConfirm(PasswordRecoveryRequest):
    code: str
    new_password: str

class PasswordRecoveryAccepted(BaseModel):
    message: str
