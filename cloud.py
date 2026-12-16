"""Dedicated cloud launcher, isolated from the offline workspace."""

import os
from pathlib import Path
from dotenv import dotenv_values


def configure():
    path = Path(__file__).with_name(".cloud.env")
    if not path.is_file() or path.stat().st_mode & 0o077:
        raise SystemExit(
            "Cloud setup incomplete. Create a private .cloud.env file (mode 600)."
        )
    cfg = dotenv_values(path, interpolate=False)
    for name in ["GROQ_API_KEY", "HINDSIGHT_API_KEY", "HINDSIGHT_BANK"]:
        if not cfg.get(name):
            raise SystemExit("Missing " + name)
        os.environ[name] = cfg[name]
    if (
        cfg.get("GROQ_FREE_CONFIRMED") != "yes"
        or cfg.get("HINDSIGHT_CREDIT_CONFIRMED") != "yes"
    ):
        raise SystemExit("Confirm free tier and credits before using cloud services.")
    os.environ.update(
        PACT_LOCAL_AI="0",
        PACT_DB="cloud.sqlite",
        GROQ_MODEL="openai/gpt-oss-120b",
        HINDSIGHT_URL="https://api.hindsight.ai",
    )


if __name__ == "__main__":
    configure()
    import uvicorn

    uvicorn.run("server:app", host="127.0.0.1", port=8733)
