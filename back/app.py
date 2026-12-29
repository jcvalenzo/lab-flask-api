#!/usr/bin/env python3
"""CRUD sencillo de publicaciones usando JSONPlaceholder como fuente de datos."""

import os

import requests
from flask import Flask, jsonify, request


def create_app():
    app = Flask(__name__)
    app.config["JSONPLACEHOLDER_URL"] = os.getenv(
        "JSONPLACEHOLDER_URL", "https://jsonplaceholder.typicode.com"
    ).rstrip("/")
    app.config["REQUEST_TIMEOUT"] = float(os.getenv("REQUEST_TIMEOUT", "5"))

    def jsonplaceholder(method, path, **kwargs):
        """Realiza una petición y traduce errores externos a respuestas de la API."""
        url = f'{app.config["JSONPLACEHOLDER_URL"]}{path}'

        def external_error(message, status, category, retryable=False):
            return {
                "error": message,
                "category": category,
                "retryable": retryable and method not in {"POST", "PATCH"},
            }, status

        try:
            response = requests.request(
                method, url, timeout=app.config["REQUEST_TIMEOUT"], **kwargs
            )
            response.raise_for_status()
            if response.status_code == 204 or not response.content:
                return None, response.status_code
            return response.json(), response.status_code
        except requests.Timeout:
            return external_error("JSONPlaceholder no respondió a tiempo", 504, "timeout", True)
        except requests.exceptions.JSONDecodeError as error:
            status = error.response.status_code if error.response is not None else 502
            return external_error(
                "No fue posible comunicarse con JSONPlaceholder", status, "invalid_response"
            )
        except requests.RequestException as error:
            status = error.response.status_code if error.response is not None else 502
            if error.response is None:
                is_connection_error = isinstance(error, requests.ConnectionError)
                category = "connection_error" if is_connection_error else "upstream_error"
                retryable = is_connection_error
            elif status == 404:
                category, retryable = "not_found", False
            elif 400 <= status < 500:
                category, retryable = "upstream_client_error", status in {408, 429}
            elif 500 <= status < 600:
                category, retryable = "upstream_server_error", True
            else:
                category, retryable = "upstream_error", False
            return external_error(
                "No fue posible comunicarse con JSONPlaceholder", status, category, retryable
            )
        except ValueError:
            return external_error(
                "JSONPlaceholder devolvió una respuesta inválida", 502, "invalid_response"
            )

    def body_or_error():
        data = request.get_json(silent=True)
        if not isinstance(data, dict) or not data:
            return None, (jsonify(error="Se requiere un objeto JSON no vacío"), 400)
        return data, None

    @app.get("/")
    def index():
        return jsonify(name="lab-flask-api", resource="/posts", source="JSONPlaceholder")

    @app.get("/posts")
    def list_posts():
        params = {key: value for key, value in request.args.items() if key == "userId"}
        data, status = jsonplaceholder("GET", "/posts", params=params)
        return jsonify(data), status

    @app.get("/posts/<int:post_id>")
    def get_post(post_id):
        data, status = jsonplaceholder("GET", f"/posts/{post_id}")
        return jsonify(data), status

    @app.get("/posts/<int:post_id>/comments")
    def get_comments(post_id):
        data, status = jsonplaceholder("GET", f"/posts/{post_id}")
        if status != 200:
            return jsonify(data), status
        data, status = jsonplaceholder("GET", f"/posts/{post_id}/comments")
        return jsonify(data), status

    @app.post("/posts")
    def create_post():
        data, error = body_or_error()
        if error:
            return error
        result, status = jsonplaceholder("POST", "/posts", json=data)
        return jsonify(result), status

    @app.put("/posts/<int:post_id>")
    def replace_post(post_id):
        data, error = body_or_error()
        if error:
            return error
        result, status = jsonplaceholder("PUT", f"/posts/{post_id}", json=data)
        return jsonify(result), status

    @app.patch("/posts/<int:post_id>")
    def update_post(post_id):
        data, error = body_or_error()
        if error:
            return error
        result, status = jsonplaceholder("PATCH", f"/posts/{post_id}", json=data)
        return jsonify(result), status

    @app.delete("/posts/<int:post_id>")
    def delete_post(post_id):
        data, status = jsonplaceholder("DELETE", f"/posts/{post_id}")
        if data is not None:
            return jsonify(data), status
        return "", status

    return app


app = create_app()


if __name__ == "__main__":
    app.run(
        host=os.getenv("FLASK_HOST", "127.0.0.1"),
        port=int(os.getenv("FLASK_PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG", "false").lower() == "true",
    )
