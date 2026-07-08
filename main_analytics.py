from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from collections import defaultdict


app = FastAPI()


# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Assigned API key
ASSIGNED_KEY = "ak_3xkcxcl962uizk3ckvn30o58"


# Replace this with your login email
YOUR_EMAIL = "21f3003256@ds.study.iitm.ac.in"


@app.post("/analytics")
async def analytics(
    request: Request,
    x_api_key: str | None = Header(default=None, alias="X-API-Key")
):

    # Check API key
    if x_api_key != ASSIGNED_KEY:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized"
        )


    data = await request.json()

    events = data.get("events", [])


    total_events = len(events)

    unique_users = set()

    revenue = 0.0

    user_revenue = defaultdict(float)


    for event in events:

        user = event.get("user")

        amount = float(event.get("amount", 0))


        if user:
            unique_users.add(user)


        # Only positive amounts count
        if amount > 0:

            revenue += amount

            if user:
                user_revenue[user] += amount



    if user_revenue:
        top_user = max(
            user_revenue,
            key=user_revenue.get
        )
    else:
        top_user = ""


    return {
        "email": YOUR_EMAIL,
        "total_events": total_events,
        "unique_users": len(unique_users),
        "revenue": revenue,
        "top_user": top_user
    }
