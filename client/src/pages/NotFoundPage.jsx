import { Link } from 'react-router';
import { MapPin } from 'lucide-react';
import { EmptyState } from '../components/common/StateViews';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="container-page py-20">
      <EmptyState
        icon={MapPin}
        title="We couldn't find that page"
        description="The link may be broken or the page may have moved."
        action={<Link to="/" className="btn-primary">Go to home page</Link>}
      />
    </div>
  );
}
