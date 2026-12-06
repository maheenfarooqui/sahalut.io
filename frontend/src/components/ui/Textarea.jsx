import Field, { controlClass } from "./Field";

export default function Textarea({ label, error, hint, className, id, rows = 4, ref, ...props }) {
  return (
    <Field label={label} error={error} hint={hint} id={id} className={className}>
      {(aria) => <textarea ref={ref} rows={rows} {...aria} {...props} className={controlClass(error, "py-2.5")} />}
    </Field>
  );
}
