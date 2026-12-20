
import logging
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from assistant import (
    AssistantAnswer,
    AssistantRequest,
    AssistantUnavailable,
    SpeechRequest,
    assistant_limiter,
    assistant_service,
    speech_limiter,
)
from config import SERVICE_DISTRICT, SERVICE_TALUK, settings
from database import get_db, test_connection
from models import Farmer
from rate_limit import login_limiter
from schemas import FarmerCreate, FarmerLogin, FarmerResponse, LoginResponse
from security import (
    create_access_token,
    get_current_farmer,
    hash_password,
    verify_password,
)

from crop_yield import MAX_AREA, YieldBaseline, YieldDataUnavailable, yield_baseline_service
from drought import DroughtDataUnavailable, DroughtIndex, drought_service
from soil import AreaSoil, SoilDataUnavailable, area_soil_service
from weather import Forecast, WeatherUnavailable, weather_service

logger = logging.getLogger("apex_orbitalx")

# Create FastAPI application
app = FastAPI(
    title="Apex OrbitalX API",
    description="Agricultural Decision Support System for Sindhanur Taluk",
    version="1.0.0"
)

# Allow the React frontend to call the API.
# Bearer tokens travel in a header (not cookies), so credentials are off.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


# Home endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to Apex OrbitalX",
        "status": "Backend is running"
    }


# Health check endpoint
@app.get("/api/health")
def health():
    return {
        "status": "working",
        "project": "Apex OrbitalX"
    }


# Database diagnostics: development only, and never returns raw errors
# (they can contain host names, user names or other internal details).
@app.get("/api/database-check")
def database_check():
    if not settings.is_development:
        raise HTTPException(status_code=404, detail="Not Found")

    try:
        db_name = test_connection()
    except Exception:
        logger.exception("Database connection check failed")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "error",
                "message": "Database connection failed. See server logs."
            },
        )

    return {
        "status": "connected",
        "database": db_name,
        "message": "PostgreSQL connection successful"
    }


@app.post("/api/farmers", response_model=FarmerResponse, status_code=201)
def register_farmer(
    farmer: FarmerCreate,
    db: Session = Depends(get_db)
):
    # farmer.phone is already normalised to 10 digits by the schema
    existing_farmer = db.query(Farmer).filter(
        Farmer.phone == farmer.phone
    ).first()

    if existing_farmer:
        raise HTTPException(
            status_code=409,
            detail="Phone number is already registered"
        )

    new_farmer = Farmer(
        full_name=farmer.full_name,
        phone=farmer.phone,
        password_hash=hash_password(farmer.password),
        village=farmer.village,
        # Service area is fixed by the server, never chosen by the client.
        taluk=SERVICE_TALUK,
        district=SERVICE_DISTRICT
    )

    try:
        db.add(new_farmer)
        db.commit()
        db.refresh(new_farmer)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Could not register this phone number"
        )

    return new_farmer


@app.post("/api/login", response_model=LoginResponse)
def farmer_login(
    credentials: FarmerLogin,
    request: Request,
    db: Session = Depends(get_db)
):
    client_ip = request.client.host if request.client else "unknown"

    # 1. Refuse early (without doing any password work) if this phone
    #    number or this client has failed too many times recently.
    retry_after = login_limiter.retry_after(client_ip, credentials.phone)
    if retry_after is not None:
        minutes = max(1, round(retry_after / 60))
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed login attempts. Please try again in about {minutes} minute(s).",
            headers={"Retry-After": str(retry_after)},
        )

    # 2. Find farmer using the normalised phone number
    farmer = db.query(Farmer).filter(
        Farmer.phone == credentials.phone
    ).first()

    # 3. Verify the password. verify_password does the same Argon2 work
    #    even when the farmer does not exist (prevents timing leaks).
    if not verify_password(
        credentials.password,
        farmer.password_hash if farmer else None
    ):
        login_limiter.record_failure(client_ip, credentials.phone)
        raise HTTPException(
            status_code=401,
            detail="Invalid phone number or password"
        )

    # 4. Success: clear failures for this phone and issue a JWT
    login_limiter.reset_phone(credentials.phone)
    access_token, expires_in = create_access_token(farmer.farmer_id)

    return LoginResponse(
        access_token=access_token,
        expires_in=expires_in,
        farmer=FarmerResponse.model_validate(farmer),
    )


@app.get("/api/farmers/me", response_model=FarmerResponse)
def get_my_profile(
    current_farmer: Farmer = Depends(get_current_farmer)
):
    return current_farmer


# Phase 3: live weather for Sindhanur, fetched and cached by the backend.
# Logged-in farmers only (keeps the upstream API from being used through us).
# The location is fixed; the endpoint takes no parameters.
@app.get("/api/weather/forecast", response_model=Forecast)
def get_weather_forecast(
    response: Response,
    current_farmer: Farmer = Depends(get_current_farmer),
):
    try:
        forecast = weather_service.get_forecast()
    except WeatherUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"Retry-After": "60"},
        ) from exc
    # Personal (auth) response: browsers may reuse it briefly, shared caches may not.
    response.headers["Cache-Control"] = "private, max-age=300"
    return forecast


# Phase 3 Step 5: provisional SPI drought index for Sindhanur (historical only).
# The SPI is computed offline by analysis/run_spi_pipeline.py; this endpoint only
# serves the validated, precomputed result. Statistical index, not an ML model,
# not a forecast, and not validated for farmer warnings. No parameters: the
# location is fixed to Sindhanur Taluk.
@app.get("/api/drought/spi", response_model=DroughtIndex)
def get_drought_spi(
    response: Response,
    current_farmer: Farmer = Depends(get_current_farmer),
):
    try:
        index = drought_service.get()
    except DroughtDataUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"Retry-After": "300"},
        ) from exc
    response.headers["Cache-Control"] = "private, max-age=3600"
    return index


# Historical-average yields of Raichur DISTRICT (plain averages, not machine
# learning, not a forecast, not Sindhanur-specific). Computed offline by
# analysis/yield_baseline.py. With an area, adds land x historical yield.
@app.get("/api/yield/baseline", response_model=YieldBaseline)
def get_yield_baseline(
    response: Response,
    area: Annotated[float | None, Query(gt=0, le=MAX_AREA, allow_inf_nan=False)] = None,
    unit: Literal["acres", "hectares"] = "acres",
    current_farmer: Farmer = Depends(get_current_farmer),
):
    try:
        baseline = yield_baseline_service.get(area, unit)
    except YieldDataUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"Retry-After": "300"},
        ) from exc
    # no-cache: newly added crop records must show at once, not after an old copy expires
    response.headers["Cache-Control"] = "private, no-cache"
    return baseline


# Usual soil around Sindhanur: modelled estimates (ISRIC SoilGrids), not a soil
# test of the farmer's field. No parameters: the location is fixed.
@app.get("/api/soil/area", response_model=AreaSoil)
def get_area_soil(
    response: Response,
    current_farmer: Farmer = Depends(get_current_farmer),
):
    try:
        soil = area_soil_service.get()
    except SoilDataUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"Retry-After": "300"},
        ) from exc
    response.headers["Cache-Control"] = "private, max-age=3600"
    return soil


# Farm assistant: the farmer's question answered by Google Gemini from the facts
# the app already shows. Every answer is checked in assistant.py. Nothing is stored.
@app.post("/api/assistant", response_model=AssistantAnswer)
def ask_assistant(
    question: AssistantRequest,
    response: Response,
    current_farmer: Farmer = Depends(get_current_farmer),
):
    wait = assistant_limiter.take(current_farmer.farmer_id)
    if wait is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many questions for now. Please try again later.",
            headers={"Retry-After": str(wait)},
        )
    try:
        answer = assistant_service.answer(question)
    except AssistantUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"Retry-After": "30"},
        ) from exc
    response.headers["Cache-Control"] = "no-store"
    return answer


# The same answer read aloud, for devices without a Hindi or Kannada voice.
@app.post("/api/assistant/speech", response_class=Response)
def speak_answer(
    speech: SpeechRequest,
    current_farmer: Farmer = Depends(get_current_farmer),
):
    wait = speech_limiter.take(current_farmer.farmer_id)
    if wait is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many questions for now. Please try again later.",
            headers={"Retry-After": str(wait)},
        )
    try:
        audio = assistant_service.speech(speech.text)
    except AssistantUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"Retry-After": "30"},
        ) from exc
    return Response(audio, media_type="audio/wav", headers={"Cache-Control": "no-store"})
