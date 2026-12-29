import json
import sys
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit

import requests
from flask import request

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "back"))
from app import create_app


def upstream_request(method, url, **kwargs):
    scenario = request.headers.get("X-Test-Scenario", "posts")
    if scenario == "timeout":
        raise requests.Timeout()

    response = requests.Response()
    response.url = url
    response.status_code = {"server": 500, "not_found": 404}.get(scenario, 200)
    if scenario == "invalid_json":
        response._content = b"invalid json"
    elif scenario in {"server", "not_found"}:
        response._content = b"{}"
    else:
        post = {"id": 1, "userId": 2, "title": "Primera", "body": "Contenido"}
        path = urlsplit(url).path
        if method == "GET" and path == "/posts":
            user_id = kwargs.get("params", {}).get("userId")
            if scenario == "long":
                post["title"] = "L" * 300
            data = [] if scenario == "empty" or user_id not in {None, "2"} else [post]
        elif method == "GET" and path == "/posts/1":
            data = post
        elif method == "GET" and path == "/posts/1/comments":
            data = [] if scenario == "empty_comments" else [
                {"id": 3, "postId": 1, "name": "Comentario", "email": "a@example.test", "body": "Texto"}
            ]
        elif method == "POST" and path == "/posts":
            response.status_code = 201
            data = {**kwargs["json"], "id": 101}
        elif method == "PUT" and path == "/posts/1":
            data = {**kwargs["json"], "id": 1}
        elif method == "PATCH" and path == "/posts/1":
            data = {**post, **kwargs["json"]}
        elif method == "DELETE" and path == "/posts/1":
            response.status_code = 200 if scenario == "delete_empty" else 204
            response._content = b""
            return response
        else:
            raise AssertionError(f"Unexpected upstream request: {method} {path}")
        response._content = json.dumps(data).encode()
    return response


if __name__ == "__main__":
    with patch("requests.request", side_effect=upstream_request):
        create_app().run(host="127.0.0.1", port=53109, use_reloader=False)
