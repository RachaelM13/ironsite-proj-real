import requests
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import base64
from fastapi.responses import JSONResponse
import json
import os

# Configure FastAPI
app = FastAPI()

# Allow frontend to access backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Base URL for your existing API (Cloudflare tunnel)
API_BASE_URL = "http://cabinet-nursery-anti-kind.trycloudflare.com"

SAVE_PATH = "annotated.png"  # where you want to write the annotated output

@app.get("/load_model")
def load_model():
    """
    Calls the existing API to load the model and build the vector database.
    """
    try:
        response = requests.get(f"{API_BASE_URL}/load_model", timeout=60)
        response.raise_for_status()
        return response.json()
    except requests.RequestException as e:
        return {"error": f"Failed to load model: {str(e)}"}

@app.post("/process")
async def process_prompt(
    text: str = Form(...),
    picture: UploadFile = File(...),
):
    """
    Sends image + text to upstream API and returns JSON:
      - annotated_image (base64)
      - python_object (bounding boxes)
    """
    try:
        # Read uploaded image bytes
        image_bytes = await picture.read()

        # Prepare payload for upstream API
        files = {"picture": (picture.filename, image_bytes, picture.content_type)}
        data = {"text": text}

        # ---- Send to upstream API ----
        response = requests.post(f"{API_BASE_URL}/process", data=data, files=files, timeout=120)
        response.raise_for_status()

        # Parse upstream JSON
        result = response.json()

        # ---- Extract fields ----
        b64_image = result.get("annotated_image")
        bounding_boxes = result.get("bounding_boxes")

        if not b64_image:
            # Fallback: try to see if upstream returned output containing base64
            output = result.get("output", {})
            b64_image = output.get("annotated_image")

        if not b64_image:
            return JSONResponse(
                status_code=500,
                content={"error": "annotated_image missing in upstream response", "raw": result}
            )

        # ---- Decode base64 -> PNG bytes for saving to disk ----
        png_bytes = base64.b64decode(b64_image)

        # ---- Save annotated image to disk ----
        with open(SAVE_PATH, "wb") as f:
            f.write(png_bytes)

        # ---- Return JSON for frontend ----
        return JSONResponse({
            "annotated_image": b64_image,
            "bounding_boxes": bounding_boxes
        })

    except requests.RequestException as e:
        return JSONResponse(
            status_code=500,
            content={"error": f"Failed to process prompt: {str(e)}"}
        )

@app.get("/ping")
def ping():
    return {"status": "online"}
