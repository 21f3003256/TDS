from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from uuid import uuid4
import time

EMAIL = "21f3003256@ds.study.iitm.ac.in"
ALLOWED_ORIGIN = "https://dash-130vaw.example.com"

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[ALLOWED_ORIGIN],
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)

class RequestTimingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        request_id = str(uuid4())
        response: Response = await call_next(request)
        duration = time.perf_counter() - start
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Process-Time"] = f"{duration:.6f}"
        return response

app.add_middleware(RequestTimingMiddleware)

@app.get("/stats")
async def stats(values: str):
    nums = [int(x) for x in values.split(",") if x.strip() != ""]
    count = len(nums)
    total = sum(nums)
    mn = min(nums)
    mx = max(nums)
    mean = total / count if count else 0.0

    return {
        "email": EMAIL,
        "count": count,
        "sum": total,
        "min": mn,
        "max": mx,
        "mean": mean,
    }
