import React, { useState } from "react";

const fields = [
  { key: "userId", label: "ID de usuario", type: "number" },
  { key: "title", label: "Título", type: "text" },
  { key: "body", label: "Contenido", type: "textarea" },
];

export default function PostForm({ method, name, onSubmit, pending, children }) {
  const [values, setValues] = useState({ id: "", userId: "", title: "", body: "" });
  const [selected, setSelected] = useState({ userId: false, title: false, body: false });
  const [error, setError] = useState("");
  const partial = method === "PATCH";
  const prefix = method.toLowerCase();

  function submit(event) {
    event.preventDefault();
    const included = fields.filter(({ key }) => !partial || selected[key]);
    if (included.length === 0) {
      setError("Selecciona al menos un campo para actualizar.");
      return;
    }
    if (!partial && (!values.title.trim() || !values.body.trim())) {
      setError("El título y el contenido no pueden estar vacíos.");
      return;
    }
    setError("");
    const data = Object.fromEntries(included.map(({ key }) => [
      key, key === "userId" ? Number(values[key]) : values[key],
    ]));
    const path = method === "POST" ? "/posts" : `/posts/${Number(values.id)}`;
    onSubmit(path, { method, data });
  }

  return (
    <form aria-label={name} onSubmit={submit} className="card h-100">
      <div className="card-body">
        <h3 className="h5 card-title">{name}</h3>
        {method !== "POST" && (
          <div className="mb-3">
            <label className="form-label" htmlFor={`${prefix}-id`}>ID de publicación</label>
            <input id={`${prefix}-id`} className="form-control" type="number" min="0"
              max="9007199254740991" step="1" required value={values.id}
              onChange={(event) => setValues({ ...values, id: event.target.value })} />
          </div>
        )}
        {fields.map(({ key, label, type }) => {
          const enabled = !partial || selected[key];
          const inputProps = {
            id: `${prefix}-${key}`,
            className: "form-control",
            value: values[key],
            disabled: !enabled,
            required: enabled && (!partial || key === "userId"),
            onChange: (event) => setValues({ ...values, [key]: event.target.value }),
          };
          return (
            <div className="mb-3" key={key}>
              {partial && (
                <div className="form-check">
                  <input id={`${prefix}-select-${key}`} className="form-check-input" type="checkbox"
                    checked={selected[key]}
                    onChange={(event) => setSelected({ ...selected, [key]: event.target.checked })} />
                  <label className="form-check-label" htmlFor={`${prefix}-select-${key}`}>
                    Modificar {label.toLowerCase()}
                  </label>
                </div>
              )}
              <label className="form-label" htmlFor={inputProps.id}>{label}</label>
              {type === "textarea" ? <textarea {...inputProps} rows="3" /> : (
                <input {...inputProps} type={type}
                  {...(type === "number" ? { min: "0", max: "9007199254740991", step: "1" } : {})} />
              )}
            </div>
          );
        })}
        {error && <p role="alert" className="alert alert-danger">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={pending}>{name}</button>
        {children}
      </div>
    </form>
  );
}
