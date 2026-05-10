from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from website_tester.crew import WebsiteTester

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


class WebsiteRequest(BaseModel):
    webpage: str


@app.post("/test-website")
def test_website(data: WebsiteRequest):

    inputs = {
        "webpage": data.webpage
    }

    try:
        result = WebsiteTester().crew().kickoff(inputs=inputs)

        return {
            "status": "success",
            "result": str(result)
        }

    except Exception as e:

        return {
            "status": "error",
            "message": str(e)
        }