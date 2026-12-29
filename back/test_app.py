from unittest.mock import Mock, call

import pytest
import requests

from app import create_app


@pytest.fixture
def client():
    app = create_app()
    app.config.update(TESTING=True)
    return app.test_client()


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/posts/1"),
        ("POST", "/posts"),
        ("PUT", "/posts/1"),
        ("PATCH", "/posts/1"),
        ("DELETE", "/posts/1"),
    ],
)
@pytest.mark.parametrize(
    ("failure", "upstream_status", "status", "category", "retryable", "message"),
    [
        ("http", 404, 404, "not_found", False, "No fue posible comunicarse con JSONPlaceholder"),
        ("http", 400, 400, "upstream_client_error", False, "No fue posible comunicarse con JSONPlaceholder"),
        ("http", 408, 408, "upstream_client_error", True, "No fue posible comunicarse con JSONPlaceholder"),
        ("http", 429, 429, "upstream_client_error", True, "No fue posible comunicarse con JSONPlaceholder"),
        ("http", 500, 500, "upstream_server_error", True, "No fue posible comunicarse con JSONPlaceholder"),
        ("timeout", None, 504, "timeout", True, "JSONPlaceholder no respondió a tiempo"),
        ("connection", None, 502, "connection_error", True, "No fue posible comunicarse con JSONPlaceholder"),
        ("invalid_json", 200, 502, "invalid_response", False, "No fue posible comunicarse con JSONPlaceholder"),
        ("other", None, 502, "upstream_error", False, "No fue posible comunicarse con JSONPlaceholder"),
    ],
)
def test_external_errors(
    client, monkeypatch, method, path, failure, upstream_status, status, category, retryable, message
):
    def request_stub(*args, **kwargs):
        if failure == "timeout":
            raise requests.Timeout()
        if failure == "connection":
            raise requests.ConnectionError()
        if failure == "other":
            raise requests.RequestException()
        response = requests.Response()
        response.status_code = upstream_status
        response.url = "https://example.test/posts"
        response._content = b"not json" if failure == "invalid_json" else b"{}"
        return response

    monkeypatch.setattr(requests, "request", request_stub)
    kwargs = {"json": {"title": "test"}} if method in {"POST", "PUT", "PATCH"} else {}
    response = client.open(path, method=method, **kwargs)

    assert response.status_code == status
    assert response.get_json() == {
        "error": message,
        "category": category,
        "retryable": retryable and method not in {"POST", "PATCH"},
    }


def test_invalid_json_value_error_preserves_message(client, monkeypatch):
    response = requests.Response()
    response.status_code = 200
    response._content = b"invalid"

    def invalid_json():
        raise ValueError("invalid JSON")

    monkeypatch.setattr(response, "json", invalid_json)
    monkeypatch.setattr(requests, "request", lambda *args, **kwargs: response)

    result = client.get("/posts")

    assert result.status_code == 502
    assert result.get_json() == {
        "error": "JSONPlaceholder devolvió una respuesta inválida",
        "category": "invalid_response",
        "retryable": False,
    }


def test_unexpected_error_with_response_preserves_status(client, monkeypatch):
    response = requests.Response()
    response.status_code = 302

    def request_stub(*args, **kwargs):
        raise requests.RequestException(response=response)

    monkeypatch.setattr(requests, "request", request_stub)

    result = client.get("/posts")

    assert result.status_code == 302
    assert result.get_json() == {
        "error": "No fue posible comunicarse con JSONPlaceholder",
        "category": "upstream_error",
        "retryable": False,
    }


def upstream_response(status, content):
    response = requests.Response()
    response.status_code = status
    response.url = "https://example.test/"
    response._content = content
    return response


@pytest.mark.parametrize(
    ("content", "expected"),
    [
        (b'[{"id": 3, "postId": 4, "body": "comment"}]', [{"id": 3, "postId": 4, "body": "comment"}]),
        (b"[]", []),
    ],
)
def test_get_comments(client, monkeypatch, content, expected):
    request_mock = Mock(
        side_effect=[upstream_response(200, b'{"id": 4}'), upstream_response(200, content)]
    )
    monkeypatch.setattr(requests, "request", request_mock)

    result = client.get("/posts/4/comments")

    assert result.status_code == 200
    assert result.get_json() == expected
    url = client.application.config["JSONPLACEHOLDER_URL"]
    timeout = client.application.config["REQUEST_TIMEOUT"]
    assert request_mock.call_args_list == [
        call("GET", f"{url}/posts/4", timeout=timeout),
        call("GET", f"{url}/posts/4/comments", timeout=timeout),
    ]


def test_get_comments_for_missing_post(client, monkeypatch):
    request_mock = Mock(return_value=upstream_response(404, b"{}"))
    monkeypatch.setattr(requests, "request", request_mock)

    result = client.get("/posts/999/comments")

    assert result.status_code == 404
    assert result.get_json() == {
        "error": "No fue posible comunicarse con JSONPlaceholder",
        "category": "not_found",
        "retryable": False,
    }
    request_mock.assert_called_once_with(
        "GET",
        f'{client.application.config["JSONPLACEHOLDER_URL"]}/posts/999',
        timeout=client.application.config["REQUEST_TIMEOUT"],
    )


@pytest.mark.parametrize("stage", ["post", "comments"])
@pytest.mark.parametrize(
    ("failure", "status", "category", "retryable", "message"),
    [
        ("server", 500, "upstream_server_error", True, "No fue posible comunicarse con JSONPlaceholder"),
        ("timeout", 504, "timeout", True, "JSONPlaceholder no respondió a tiempo"),
        ("invalid_json", 502, "invalid_response", False, "No fue posible comunicarse con JSONPlaceholder"),
    ],
)
def test_get_comments_external_error(
    client, monkeypatch, stage, failure, status, category, retryable, message
):
    if failure == "server":
        upstream_failure = upstream_response(500, b"{}")
    elif failure == "timeout":
        upstream_failure = requests.Timeout()
    else:
        upstream_failure = upstream_response(200, b"invalid json")
    responses = [upstream_failure]
    if stage == "comments":
        responses.insert(0, upstream_response(200, b'{"id": 4}'))
    request_mock = Mock(side_effect=responses)
    monkeypatch.setattr(requests, "request", request_mock)

    result = client.get("/posts/4/comments")

    assert result.status_code == status
    assert result.get_json() == {
        "error": message,
        "category": category,
        "retryable": retryable,
    }
    assert request_mock.call_count == (1 if stage == "post" else 2)
