from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from collections import defaultdict


app = FastAPI()


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


ASSIGNED_KEY = "ak_3xkcxcl962uizk3ckvn30o58"

YOUR_EMAIL = "21f3003256@ds.study.iitm.ac.in"


@app.post("/analytics")
async def analytics(
    request: Request,
    x_api_key: str | None = Header(default=None, alias="X-API-Key")
):

    if x_api_key != ASSIGNED_KEY:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized"
        )

    data = await request.json()

    events = data.get("events", [])

    total_events = len(events)

    users = set()

    revenue = 0.0

    user_totals = defaultdict(float)


    for event in events:

        user = event.get("user")

        amount = float(event.get("amount", 0))


        if user:
            users.add(user)


        if amount > 0:

            revenue += amount

            if user:
                user_totals[user] += amount


    top_user = (
        max(user_totals, key=user_totals.get)
        if user_totals
        else ""
    )


    return {
        "email": YOUR_EMAIL,
        "total_events": total_events,
        "unique_users": len(users),
        "revenue": revenue,
        "top_user": top_user
    }
