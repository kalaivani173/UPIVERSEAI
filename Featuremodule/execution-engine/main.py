"""
NPCI Change Execution Engine — FastAPI + WebSocket on port 7000
"""
import asyncio, json, os
from typing import Optional
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
import executor
import llm_cache

load_dotenv(override=True)

app = FastAPI(title="NPCI Change Execution Engine", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])


class ConnectionManager:
    def __init__(self):
        self.connections: list[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.connections.append(ws)

    def disconnect(self, ws: WebSocket):
        if ws in self.connections:
            self.connections.remove(ws)

    async def broadcast(self, data: dict):
        msg = json.dumps(data)
        dead = []
        for ws in self.connections:
            try:
                await ws.send_text(msg)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


manager = ConnectionManager()
executor.set_broadcast(manager.broadcast)


class ChangeRequest(BaseModel):
    changeRequestId: str
    featureName: str
    featureDescription: Optional[str] = ""
    xsdSchema: Optional[str] = ""
    canvas: Optional[dict] = {}
    apiSpecs: Optional[str] = ""
    messageDumps: Optional[str] = ""


@app.post("/apply-change")
async def apply_change(cr: ChangeRequest):
    if executor.state["status"] == "running":
        return {"error": "Pipeline already running"}
    asyncio.create_task(executor.run_pipeline(cr.model_dump()))
    return {"started": True, "changeRequestId": cr.changeRequestId}


@app.get("/status")
async def get_status():
    return executor.state


@app.post("/reset")
async def reset():
    executor.state.update({
        "status": "idle", "currentStep": None, "retryCount": 0,
        "steps": [], "testSummary": None, "diffs": [], "logs": [],
    })
    return {"reset": True}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await manager.connect(ws)
    await ws.send_text(json.dumps({"type": "state", "data": executor.state}))
    try:
        while True:
            try:
                await asyncio.wait_for(ws.receive_text(), timeout=30)
            except asyncio.TimeoutError:
                await ws.send_text(json.dumps({"type": "ping"}))
    except WebSocketDisconnect:
        manager.disconnect(ws)
    except Exception:
        manager.disconnect(ws)


@app.get("/cache/stats")
async def get_cache_stats():
    return llm_cache.stats()


@app.post("/cache/clear")
async def clear_cache():
    n = llm_cache.clear_all()
    return {"cleared": n, "message": f"Deleted {n} cached LLM response(s)"}


@app.post("/cache/toggle")
async def toggle_cache(enabled: bool):
    llm_cache.CACHE_ENABLED = enabled
    return {"enabled": llm_cache.CACHE_ENABLED}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=int(os.getenv("PORT", 7000)), reload=True)
