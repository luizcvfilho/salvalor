import psycopg
from fastapi import FastAPI, HTTPException

from app import auth, budget_api, category_api, category_rule_api, database, fixed_expense_api, goal_api, investment_api, manual_api, net_worth_api, pluggy_preview, receivable_api, simulator_api, tag_api

app = FastAPI(
    title="SalValor API",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)
app.include_router(auth.router)
app.include_router(budget_api.router)
app.include_router(fixed_expense_api.router)
app.include_router(pluggy_preview.router)
app.include_router(category_api.router)
app.include_router(category_rule_api.router)
app.include_router(tag_api.router)
app.include_router(manual_api.router)
app.include_router(investment_api.router)
app.include_router(goal_api.router)
app.include_router(net_worth_api.router)
app.include_router(receivable_api.router)
app.include_router(simulator_api.router)


@app.get("/api/health", include_in_schema=False)
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/ready", include_in_schema=False)
def readiness() -> dict[str, str]:
    try:
        with database.connect() as connection:
            connection.execute("SELECT 1")
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Database unavailable") from None

    return {"status": "ready"}
