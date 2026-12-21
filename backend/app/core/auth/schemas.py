from pydantic import BaseModel, Field

from app.core.users.schemas import UserProfile


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=60)
    password: str = Field(..., min_length=4, max_length=128)


class GoogleLoginRequest(BaseModel):
    credential: str = Field(..., min_length=20)


class AuthConfigResponse(BaseModel):
    google_client_id: str | None = None
    google_only: bool = False


class RefreshRequest(BaseModel):
    refresh_token: str = Field(..., min_length=16)


class LogoutRequest(BaseModel):
    refresh_token: str = Field(..., min_length=16)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserProfile
