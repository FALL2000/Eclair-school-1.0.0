from typing import Annotated
from fastapi import APIRouter, Depends, Response, Cookie, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel import Session

from common.dependencies import get_db
from repositories.administration.user_repository import UserRepository
from services.authentication.auth_service import AuthService
from config.settings import get_settings

router = APIRouter()
settings = get_settings()
SECURE_REFRESH_COOKIE = settings.app_env.strip().lower() not in {"dev", "development", "local"}


def get_auth_service(db: Session = Depends(get_db)):
    user_repo = UserRepository(db)
    return AuthService(user_repo)


@router.post(
    "/login",
    summary="Se connecter et obtenir l'access token (refresh token en HttpOnly cookie)",
    response_model=None,
    status_code=200
)
def login(
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    response: Response,
    auth_service: Annotated[AuthService, Depends(get_auth_service)]
):
    """
    Connecte l'utilisateur, renvoie l'access token dans le corps et stocke le refresh token dans un cookie HttpOnly sécurisé.
    """
    result = auth_service.login(form_data)

    # Placer le refresh_token dans un cookie HttpOnly sécurisé
    refresh_token = result.pop("refresh_token", None)
    if refresh_token:
        response.set_cookie(
            key="refreshToken",
            value=refresh_token,
            httponly=True,
            secure=SECURE_REFRESH_COOKIE,
            samesite="lax",
            max_age=7 * 24 * 60 * 60  # 7 jours
        )

    return result


@router.post(
    "/refresh",
    summary="Renouveler l'Access Token via le cookie HttpOnly Refresh Token",
    response_model=None,
    status_code=200,
    responses={
        401: {"description": "Refresh token manquant."}
    }
)
def refresh_access_token(
    auth_service: Annotated[AuthService, Depends(get_auth_service)],
    refresh_token: Annotated[str | None, Cookie(alias="refreshToken")] = None
):
    """
    Renouvellement de l'access token en lisant le cookie HttpOnly refreshToken.
    """
    if not refresh_token:
        raise HTTPException(
            status_code=401,
            detail={"error_code": "REFRESH_TOKEN_MISSING",
                    "message": "Refresh token manquant."}
        )
    return auth_service.refresh_token(refresh_token)


@router.post(
    "/logout",
    summary="Déconnexion (suppression du cookie HttpOnly)",
    status_code=200
)
def logout(response: Response):
    """
    Supprime le cookie HttpOnly contenant le refresh token.
    """
    response.delete_cookie(
        key="refreshToken",
        httponly=True,
        secure=SECURE_REFRESH_COOKIE,
        samesite="lax"
    )
    return {"message": "Déconnexion réussie"}
