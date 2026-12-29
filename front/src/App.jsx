import React, { useEffect, useRef, useState } from "react";
import { apiRequest } from "./api.js";
import PostForm from "./PostForm.jsx";

const initialState = { status: "loading" };

function isPost(post) {
  return post !== null && typeof post === "object"
    && typeof post.id === "number"
    && typeof post.userId === "number"
    && typeof post.title === "string"
    && typeof post.body === "string";
}

export default function App() {
  const [state, setState] = useState(initialState);
  const [filter, setFilter] = useState("");
  const [queryId, setQueryId] = useState("");
  const [query, setQuery] = useState(null);
  const [operation, setOperation] = useState(null);
  const [deleteId, setDeleteId] = useState("");
  const listVersion = useRef(0);
  const queryVersion = useRef(0);

  async function loadPosts(userId = "", signal) {
    const version = ++listVersion.current;
    setState({ status: "loading" });
    const params = userId === "" ? "" : `?${new URLSearchParams({ userId })}`;
    try {
      const result = await apiRequest(`/posts${params}`, { signal });
      if (version !== listVersion.current) return;
      if (result.status === "loaded" && (!Array.isArray(result.data) || !result.data.every(isPost))) {
        setState({ status: "error", message: "La API devolvió una respuesta inválida.", retryable: false });
      } else {
        setState({ ...result, retry: () => loadPosts(userId) });
      }
    } catch (error) {
      if (error.name === "AbortError") return;
      throw error;
    }
  }

  async function runQuery(path) {
    const version = ++queryVersion.current;
    setQuery({ status: "loading" });
    const result = await apiRequest(path);
    if (version !== queryVersion.current) return;
    setQuery({ ...result, comments: path.endsWith("/comments"), retry: () => runQuery(path) });
  }

  async function runOperation(path, options) {
    setOperation({ status: "loading", method: options.method });
    const result = await apiRequest(path, options);
    setOperation({ ...result, method: options.method, retry: () => runOperation(path, options) });
  }

  useEffect(() => {
    const controller = new AbortController();
    loadPosts("", controller.signal);
    return () => {
      controller.abort();
      listVersion.current += 1;
      queryVersion.current += 1;
    };
  }, []);

  return (
    <main className="container py-4">
      <header className="mb-4">
        <h1>Laboratorio de publicaciones</h1>
        <p className="text-body-secondary">
          JSONPlaceholder simula las escrituras: los cambios no se guardan.
        </p>
      </header>

      <section aria-labelledby="posts-heading" className="mb-5">
        <h2 id="posts-heading" className="h4">Publicaciones</h2>
        <form className="row g-2 align-items-end mb-3" onSubmit={(event) => {
          event.preventDefault();
          loadPosts(filter === "" ? "" : String(Number(filter)));
        }}>
          <div className="col-sm-4">
            <label className="form-label" htmlFor="filter-user">Filtrar por ID de usuario</label>
            <input id="filter-user" className="form-control" type="number" min="0"
              max="9007199254740991" step="1" value={filter}
              onChange={(event) => setFilter(event.target.value)} />
          </div>
          <div className="col-auto">
            <button type="submit" className="btn btn-outline-primary">Filtrar publicaciones</button>
          </div>
        </form>
        {state.status === "loading" && <p role="status">Cargando publicaciones...</p>}
        {state.status === "error" && <ErrorNotice state={state} />}
        {state.status === "loaded" && (
          state.data.length === 0 ? <p>No hay publicaciones.</p> : (
            <div className="table-responsive" role="region" aria-label="Tabla de publicaciones" tabIndex="0">
              <table className="table table-striped table-hover align-middle">
                <thead>
                  <tr><th scope="col">ID</th><th scope="col">Usuario</th><th scope="col">Título</th><th scope="col">Contenido</th></tr>
                </thead>
                <tbody>
                  {state.data.map((post) => (
                    <tr key={post.id}>
                      <td>{post.id}</td>
                      <td>{post.userId}</td>
                      <td>{post.title}</td>
                      <td>{post.body}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </section>

      <section aria-labelledby="query-heading" className="mb-5">
        <h2 id="query-heading" className="h4">Consultar por ID</h2>
        <form className="row g-2 align-items-end mb-3" onSubmit={(event) => {
          event.preventDefault();
          const suffix = event.nativeEvent.submitter?.value === "comments" ? "/comments" : "";
          runQuery(`/posts/${Number(queryId)}${suffix}`);
        }}>
          <div className="col-sm-4">
            <label className="form-label" htmlFor="query-id">ID de publicación para consulta</label>
            <input id="query-id" className="form-control" type="number" min="0"
              max="9007199254740991" step="1" required value={queryId}
              onChange={(event) => setQueryId(event.target.value)} />
          </div>
          <div className="col-auto">
            <button className="btn btn-outline-primary" type="submit" value="post">Consultar publicación</button>
          </div>
          <div className="col-auto">
            <button className="btn btn-outline-primary" type="submit" value="comments">Consultar comentarios</button>
          </div>
        </form>
        {query && (
          <section aria-label="Resultado de consulta" aria-live="polite">
            {query.status === "loading" && <p role="status">Consultando...</p>}
            {query.status === "error" && <ErrorNotice state={query} />}
            {query.status === "loaded" && (
              query.comments && Array.isArray(query.data) && query.data.length === 0
                ? <p>No hay comentarios.</p>
                : <JsonResult data={query.data} />
            )}
          </section>
        )}
      </section>

      <section aria-labelledby="operations-heading">
        <h2 id="operations-heading" className="h4">Operaciones simuladas</h2>
        <div className="row g-3">
          {[
            { method: "POST", name: "Crear publicación" },
            { method: "PUT", name: "Reemplazar publicación" },
            { method: "PATCH", name: "Actualizar parcialmente" },
          ].map(({ method, name }) => (
            <div className="col-lg-4" key={method}>
              <PostForm method={method} name={name} onSubmit={runOperation}
                pending={operation?.status === "loading"}>
                {operation?.method === method && <OperationResult state={operation} />}
              </PostForm>
            </div>
          ))}
        </div>
        <form aria-label="Eliminar publicación" className="card my-3" onSubmit={(event) => {
          event.preventDefault();
          if (window.confirm("¿Deseas eliminar esta publicación? La operación es simulada.")) {
            runOperation(`/posts/${Number(deleteId)}`, { method: "DELETE" });
          }
        }}>
          <div className="card-body">
            <h3 className="h5">Eliminar publicación</h3>
            <label className="form-label" htmlFor="delete-id">ID de publicación</label>
            <input id="delete-id" className="form-control mb-3" type="number" min="0"
              max="9007199254740991" step="1" required value={deleteId}
              onChange={(event) => setDeleteId(event.target.value)} />
            <button className="btn btn-outline-danger" type="submit"
              disabled={operation?.status === "loading"}>Eliminar publicación</button>
            {operation?.method === "DELETE" && <OperationResult state={operation} />}
          </div>
        </form>
      </section>
    </main>
  );
}

function ErrorNotice({ state }) {
  return (
    <div>
      <div role="alert" className="alert alert-danger">
        {state.notFound && <p>No se encontró el recurso.</p>}
        <p className="mb-0">{state.message}</p>
      </div>
      {state.retryable && <button type="button" className="btn btn-outline-primary" onClick={state.retry}>Reintentar</button>}
    </div>
  );
}

function OperationResult({ state }) {
  return (
    <section aria-label="Resultado de operación" aria-live="polite" className="mt-3">
      {state.status === "loading" && <p role="status">Enviando operación...</p>}
      {state.status === "error" && <ErrorNotice state={state} />}
      {state.status === "loaded" && (
        <div className="alert alert-success">
          <p>Operación simulada: los cambios no se guardan.</p>
          {state.data !== null && <JsonResult data={state.data} />}
        </div>
      )}
    </section>
  );
}

function JsonResult({ data }) {
  return (
    <pre className="text-break bg-body-tertiary p-3 rounded" style={{ whiteSpace: "pre-wrap" }}>
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
