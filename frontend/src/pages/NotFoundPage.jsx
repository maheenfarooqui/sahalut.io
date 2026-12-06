import Button from "../components/ui/Button";
import Logo from "../components/layout/Logo";

export default function NotFoundPage() {
  return (
    <div className="grid min-h-screen place-items-center bg-mist-100 p-6 text-center">
      <div>
        <Logo className="mb-8" />
        <p className="text-7xl font-extrabold text-navy-800">404</p>
        <h1 className="mt-3 text-2xl font-extrabold text-navy-900">This page does not exist</h1>
        <p className="mt-2 text-muted">The link may be broken or the page may have moved.</p>
        <Button to="/" className="mt-7">
          Go to homepage
        </Button>
      </div>
    </div>
  );
}
