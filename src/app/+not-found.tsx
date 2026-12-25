import { Redirect } from 'expo-router';

/** A link that leads nowhere starts at the beginning, not on the router's own error page. */
export default function NotFound() {
  return <Redirect href="/" />;
}
