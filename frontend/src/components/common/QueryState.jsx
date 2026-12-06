import Alert from "../ui/Alert";
import Button from "../ui/Button";
import { getErrorMessage } from "../../lib/api";

export function QueryError({ error, onRetry }) {
  return (
    <div className="space-y-3">
      <Alert>{getErrorMessage(error, "Could not load this data.")}</Alert>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
