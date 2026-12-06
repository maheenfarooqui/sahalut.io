import Field, { controlClass } from "./Field";

export default function Select({ label, error, hint, className, id, children, ref, ...props }) {
  return (
    <Field label={label} error={error} hint={hint} id={id} className={className}>
      {(aria) => (
        <select ref={ref} {...aria} {...props} className={controlClass(error, "h-11")}>
          {children}
        </select>
      )}
    </Field>
  );
}
