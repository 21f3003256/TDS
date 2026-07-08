from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from typing import List
import os
import yaml


app = FastAPI()


# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Load .env file
load_dotenv()


# Layer 1: Defaults
config = {
    "port": 8000,
    "workers": 1,
    "debug": False,
    "log_level": "info",
    "api_key": "default-secret-000"
}


# Layer 2: YAML
with open("config.development.yaml", "r") as file:
    yaml_config = yaml.safe_load(file)

config.update(yaml_config)


# Type conversion functions

def convert_value(key, value):

    if key in ["port", "workers"]:
        return int(value)

    if key == "debug":
        return str(value).lower() in [
            "true",
            "1",
            "yes",
            "on"
        ]

    return str(value)



# Layer 3: .env
for key, value in os.environ.items():

    if key.startswith("APP_"):

        config_key = key.replace("APP_", "").lower()

        if config_key == "num_workers":
            config_key = "workers"

        config[config_key] = convert_value(
            config_key,
            value
        )


# Layer 4: OS environment variables
# (same APP_* variables override .env)

for key, value in os.environ.items():

    if key.startswith("APP_"):

        config_key = key.replace("APP_", "").lower()

        if config_key == "num_workers":
            config_key = "workers"

        config[config_key] = convert_value(
            config_key,
            value
        )



@app.get("/effective-config")
def effective_config(
    set: List[str] = Query(default=[])
):

    final_config = config.copy()


    # Layer 5: CLI overrides
    for item in set:

        if "=" in item:

            key, value = item.split("=", 1)

            final_config[key] = convert_value(
                key,
                value
            )


    # Hide secret
    final_config["api_key"] = "****"


    return final_config
