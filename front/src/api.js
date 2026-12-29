export async function apiRequest(path, { method = "GET", data, signal } = {}) {
  const canRetry = method !== "POST" && method !== "PATCH";
  let response;
  try {
    response = await fetch(path, {
      method,
      signal,
      ...(data === undefined ? {} : {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    return { status: "error", message: "No fue posible conectar con la API.", retryable: canRetry };
  }

  let result = null;
  if (response.status !== 204 && response.status !== 205) {
    try {
      if (method === "DELETE" && response.ok) {
        const content = await response.text();
        result = content === "" ? null : JSON.parse(content);
      } else {
        result = await response.json();
      }
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      return { status: "error", message: "La API devolvió una respuesta inválida.", retryable: false };
    }
  }

  if (!response.ok) {
    return {
      status: "error",
      message: typeof result?.error === "string" ? result.error : "La API devolvió un error.",
      notFound: result?.category === "not_found",
      retryable: canRetry && result?.retryable === true,
    };
  }
  return { status: "loaded", data: result };
}
