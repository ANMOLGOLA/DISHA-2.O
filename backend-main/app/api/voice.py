"""Sarathi Hindi/Hinglish voice assistant API endpoint."""

from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.deps import get_current_user, get_effective_mode, get_sarathi_service
from app.schemas.auth import UserPublic
from app.schemas.voice import SarathiVoiceQueryRequest, SarathiVoiceQueryResponse
from app.services.fleet_service import VehicleNotFoundError
from app.services.routing_service import InvalidRouteRequestError, PlaceNotFoundError
from app.services.sarathi_service import VehicleAccessDeniedError
from app.services.sarvam_service import SarvamServiceError

router = APIRouter(tags=["voice"])


@router.post("/voice/query", response_model=SarathiVoiceQueryResponse)
async def query_sarathi_voice(
    payload: SarathiVoiceQueryRequest,
    request: Request,
    current_user: UserPublic = Depends(get_current_user),
) -> SarathiVoiceQueryResponse:
    """Transcribe a short Hindi/Hinglish question, answer from DISHA services, and speak in Hindi."""
    service = get_sarathi_service(request)
    mode = get_effective_mode(request)
    try:
        return await service.handle_voice_query(
            payload=payload,
            mode=mode,
            current_user=current_user,
        )
    except VehicleAccessDeniedError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except (PlaceNotFoundError, VehicleNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InvalidRouteRequestError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except SarvamServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
