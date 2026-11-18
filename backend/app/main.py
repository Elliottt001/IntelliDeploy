from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4

from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import settings
from app.database import engine
from app.routers.auth import router as auth_router
from app.apps.router import router as apps_router
from app.jobs.router import router as jobs_router
from app.billing.router import router as billing_router
from app.billing.catalog import router as catalog_router
from app.capabilities.router import router as capabilities_router
from app.runtime.router import router as runtime_router
from app.community.router import router as community_router
from app.evaluation.router import router as evaluation_router
from app.core.health import router as health_router


def check_schema():
    config=Config(str(Path(__file__).resolve().parents[1]/'alembic.ini'))
    heads=set(ScriptDirectory.from_config(config).get_heads())
    with engine.connect() as connection:
        current=set(MigrationContext.configure(connection).get_current_heads())
    if current!=heads or len(heads)!=1:
        raise RuntimeError('Database schema is behind; run alembic upgrade head')


@asynccontextmanager
async def lifespan(_app):
    from app.core.logging import configure_logging
    configure_logging('api')
    from app.core.health import validate_production_configuration
    validate_production_configuration()
    check_schema()
    yield


app=FastAPI(title='IntelliDeploy API',lifespan=lifespan)
app.add_middleware(CORSMiddleware,allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,allow_methods=['GET','POST','PUT','DELETE','OPTIONS'],
    allow_headers=['Authorization','Content-Type','Idempotency-Key','Last-Event-ID'],expose_headers=['Retry-After'])
app.include_router(auth_router)
app.include_router(apps_router)
app.include_router(jobs_router)
app.include_router(billing_router)
app.include_router(catalog_router)
app.include_router(capabilities_router)
app.include_router(runtime_router)
app.include_router(community_router)
app.include_router(evaluation_router)
app.include_router(health_router)


@app.middleware('http')
async def correlate(request,call_next):
    import logging, time
    started=time.monotonic()
    request.state.request_id=str(uuid4())
    response=await call_next(request)
    response.headers['X-Request-ID']=request.state.request_id
    logging.getLogger('app.http').info('request',extra={'event':'http_request','request_id':request.state.request_id,
        'status_code':response.status_code,'duration_ms':int((time.monotonic()-started)*1000),'error_code':getattr(request.state,'error_code',None)})
    return response


@app.exception_handler(StarletteHTTPException)
async def http_error(request: Request,exc):
    detail=exc.detail if isinstance(exc.detail,dict) and 'code' in exc.detail else {
        'code':{401:'UNAUTHORIZED',403:'FORBIDDEN',404:'NOT_FOUND',409:'CONFLICT',402:'QUOTA_INSUFFICIENT',503:'UNAVAILABLE'}.get(exc.status_code,'REQUEST_FAILED'),
        'message':str(exc.detail),'retryable':exc.status_code==503}
    request.state.error_code=detail['code']
    return JSONResponse(status_code=exc.status_code,content={'error':detail,'request_id':request.state.request_id},headers=exc.headers)


@app.exception_handler(RequestValidationError)
async def validation_error(request,exc):
    return JSONResponse(status_code=422,content={'error':{'code':'INVALID_REQUEST','message':'请求参数不符合要求','retryable':False},'request_id':request.state.request_id})


@app.get('/')
def root():
    return {'message':'IntelliDeploy API is running'}
