import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui/Feedback';

export default function NotFoundPage() {
  return (
    <EmptyState icon={Compass} title="Page not found" className="min-h-[70vh]">
      <p>That page doesn&apos;t exist or was moved.</p>
      <Link to="/dashboard" className="text-fg underline-offset-4 hover:underline">Back to dashboard</Link>
    </EmptyState>
  );
}
