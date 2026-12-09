import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useParams } from 'react-router-dom';
import { AlertCircle, Compass } from 'lucide-react';
import { fetchPublicEvent } from '../../api/publicApi.js';
import { ClassicTemplate } from '../../components/landing/ClassicTemplate.jsx';
import { RegistrationForm } from '../../components/landing/RegistrationForm.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

/**
 * Public event landing & registration page served at /event/:slug.
 */
export function PublicEventPage() {
  const { slug } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');

  const loadEvent = useCallback(async () => {
    try {
      setLoading(true);
      setNotFound(false);
      setError('');
      const evt = await fetchPublicEvent(slug);
      setEvent(evt);
    } catch (err) {
      if (err.response?.status === 404) {
        setNotFound(true);
      } else {
        setError(
          err.response?.data?.message || 'Unable to load event right now.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <Spinner size="lg" label="Loading event..." />
      </div>
    );
  }

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center px-4">
        <EmptyState
          icon={<Compass className="h-6 w-6" aria-hidden="true" />}
          title="Event Not Found"
          description="This event link may be invalid, unpublished, or removed."
          action={
            <Link to="/">
              <Button size="sm">Go Home</Button>
            </Link>
          }
          className="w-full"
        />
      </main>
    );
  }

  if (error || !event) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center px-4">
        <EmptyState
          icon={<AlertCircle className="h-6 w-6" aria-hidden="true" />}
          title="Unable to Load Event"
          description={error || 'Something went wrong.'}
          action={
            <Button size="sm" onClick={loadEvent}>
              Try Again
            </Button>
          }
          className="w-full"
        />
      </main>
    );
  }

  return (
    <ClassicTemplate
      event={event}
      bannerNotice={
        event.status === 'cancelled'
          ? 'This event has been cancelled by the organizer.'
          : null
      }
      registrationSlot={
        <RegistrationForm event={event} onEventRefresh={loadEvent} />
      }
    />
  );
}
